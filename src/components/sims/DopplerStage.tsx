'use client';

import { useRef } from 'react';
import { useAnimatedCanvas, makeStarfield, drawStarfield } from '@/lib/useCanvas';
import { rgbString, wavelengthToRgb } from '@/lib/physics/blackbody';
import {
  BALMER_LINES,
  C_KMS,
  H_ALPHA_NM,
  deltaLambdaNm,
  dopplerZ,
  hubbleDistanceMpc,
  motionLabel,
  observedWavelengthNm,
  type DopplerParams,
} from '@/lib/physics/doppler';
import { Badge } from './Badge';

const STARS = makeStarfield(70, 19);
const L_MIN = 380;
const L_MAX = 780;

const RAINBOW_STRIP: string[] = [];
for (let l = L_MIN; l <= L_MAX; l++) {
  RAINBOW_STRIP.push(rgbString(wavelengthToRgb(Math.min(750, Math.max(380, l))), l > 750 ? 0.4 : 1));
}

export function DopplerStage({ params }: { params: DopplerParams }) {
  const shownV = useRef(params.velocity);

  const canvasRef = useAnimatedCanvas((ctx, w, h, dt, t, reducedMotion) => {
    const ease = reducedMotion ? 1 : 1 - Math.exp(-dt * 10);
    shownV.current = Math.abs(params.velocity - shownV.current) < 5 ? params.velocity : shownV.current + (params.velocity - shownV.current) * ease;
    const v = shownV.current;
    const beta = Math.max(-0.35, Math.min(0.45, v / C_KMS));
    const z = dopplerZ(v);

    ctx.fillStyle = '#080B15';
    ctx.fillRect(0, 0, w, h);
    drawStarfield(ctx, STARS, w, h * 0.56, t, reducedMotion);

    // ---------- Top Panel: Wavefront Emitter & Observer ----------
    const stripH = Math.max(18, Math.min(26, h * 0.085));
    const restY = h - stripH * 2 - 42;
    const obsY = h - stripH - 22;
    const waveTop = 52;
    const waveH = Math.max(h * 0.42, restY - waveTop - 20);
    const cy = waveTop + waveH * 0.5;
    const observerX = 38;
    const sourceX = w * 0.58;

    // Animated wavefront rings emitted from the moving source
    const ringCount = 7;
    const maxR = Math.min(w * 0.44, waveH * 0.48);
    const phaseBase = reducedMotion ? 0.35 : (t * 0.55) % 1;
    // Visual compression factor scaled so Doppler stretch is unmistakable
    const driftFactor = beta * 2.1;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, waveTop - 6, w, waveH + 14);
    ctx.clip();

    for (let i = 0; i < ringCount; i++) {
      const age = (i + phaseBase) / ringCount; // 0..1
      const r = age * maxR;
      // Source moves right when receding (+v) and left when approaching (-v)
      const emitX = sourceX - driftFactor * r;
      const alpha = (1 - age) * 0.65;
      const strokeCol =
        v > 200
          ? `rgba(251,113,133,${alpha})`
          : v < -200
            ? `rgba(96,165,250,${alpha})`
            : `rgba(253,230,138,${alpha})`;
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(emitX, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Observer marker on the left
    ctx.fillStyle = 'rgba(15,23,42,0.9)';
    ctx.strokeStyle = 'rgba(129,140,248,0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(observerX, cy, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#C7D2FE';
    ctx.beginPath();
    ctx.arc(observerX + 3, cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '600 10px ui-sans-serif, system-ui';
    ctx.fillStyle = 'rgba(199,210,254,0.85)';
    ctx.textAlign = 'center';
    ctx.fillText('EARTH', observerX, cy + 25);

    // Source galaxy/star core + velocity arrow
    const glowColor = v > 200 ? [251, 113, 133] : v < -200 ? [96, 165, 250] : [253, 230, 138];
    const g = ctx.createRadialGradient(sourceX, cy, 0, sourceX, cy, 24);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.35, rgbString(glowColor as [number, number, number], 0.9));
    g.addColorStop(1, rgbString(glowColor as [number, number, number], 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sourceX, cy, 24, 0, Math.PI * 2);
    ctx.fill();

    // Velocity vector arrow
    if (Math.abs(v) >= 200) {
      const dir = v > 0 ? 1 : -1;
      const len = 18 + Math.min(48, (Math.abs(v) / 45000) * 48);
      const ax0 = sourceX + dir * 16;
      const ax1 = ax0 + dir * len;
      ctx.strokeStyle = dir > 0 ? '#FB7185' : '#60A5FA';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(ax0, cy);
      ctx.lineTo(ax1, cy);
      ctx.stroke();
      ctx.fillStyle = dir > 0 ? '#FB7185' : '#60A5FA';
      ctx.beginPath();
      ctx.moveTo(ax1 + dir * 6, cy);
      ctx.lineTo(ax1 - dir * 3, cy - 4.5);
      ctx.lineTo(ax1 - dir * 3, cy + 4.5);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(226,232,240,0.85)';
    ctx.font = '600 10px ui-sans-serif, system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(v > 500 ? 'RECEDING GALAXY' : v < -500 ? 'APPROACHING' : 'STATIONARY SOURCE', sourceX, cy + 28);
    ctx.restore();

    // ---------- Bottom Panel: Rest vs Observed Hydrogen Balmer Spectra ----------
    const padL = 22;
    const padR = 22;
    const pw = w - padL - padR;
    const xOfNm = (nm: number) => padL + ((nm - L_MIN) / (L_MAX - L_MIN)) * pw;

    const drawRainbow = (y: number) => {
      const stepW = pw / (L_MAX - L_MIN);
      for (let l = L_MIN; l <= L_MAX; l++) {
        ctx.fillStyle = RAINBOW_STRIP[l - L_MIN];
        ctx.fillRect(xOfNm(l), y, stepW + 0.7, stripH);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(padL, y, pw, stripH);
    };

    // Strip headers
    ctx.font = '600 10px ui-sans-serif, system-ui';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(148,163,184,0.85)';
    ctx.fillText('LAB REST SPECTRUM (Hydrogen Balmer lines)', padL, restY - 5);
    ctx.fillStyle = v > 200 ? '#FECDD3' : v < -200 ? '#BFDBFE' : '#E2E8F0';
    ctx.fillText(
      `OBSERVED SPECTRUM  (Δλ for Hα = ${deltaLambdaNm(H_ALPHA_NM, v) >= 0 ? '+' : ''}${deltaLambdaNm(H_ALPHA_NM, v).toFixed(1)} nm)`,
      padL,
      obsY - 5,
    );

    drawRainbow(restY);
    drawRainbow(obsY);

    // Draw rest lines, observed shifted lines, and shift connectors
    for (const line of BALMER_LINES) {
      const rx = xOfNm(line.restNm);
      const obsNm = observedWavelengthNm(line.restNm, v);
      const ox = xOfNm(obsNm);

      // Rest absorption line
      ctx.fillStyle = 'rgba(6,8,16,0.92)';
      ctx.fillRect(rx - 1.2, restY, 2.4, stripH);

      // Observed absorption line (if within visible+near-IR window)
      if (obsNm >= L_MIN && obsNm <= L_MAX) {
        ctx.fillStyle = 'rgba(6,8,16,0.95)';
        ctx.fillRect(ox - 1.5, obsY, 3, stripH);

        // Connector from rest to observed
        if (Math.abs(ox - rx) > 1.5) {
          ctx.strokeStyle = v > 0 ? 'rgba(251,113,133,0.8)' : 'rgba(96,165,250,0.8)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(rx, restY + stripH);
          ctx.lineTo(ox, obsY);
          ctx.stroke();
        }
      }

      // Highlight H-alpha label
      if (line.label === 'Hα') {
        ctx.font = '700 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FDE68A';
        ctx.fillText(`Hα ${line.restNm.toFixed(0)}`, rx, restY - 5);
      }
    }

    // Wavelength axis ticks
    ctx.fillStyle = 'rgba(148,163,184,0.75)';
    ctx.font = '500 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    for (const nm of [400, 500, 600, 656, 700, 750]) {
      ctx.fillText(`${nm} nm`, xOfNm(nm), h - 6);
    }

    void z;
  });

  const z = dopplerZ(params.velocity);
  const obsHa = observedWavelengthNm(H_ALPHA_NM, params.velocity);
  const dMpc = hubbleDistanceMpc(params.velocity);
  const label = motionLabel(params.velocity);

  return (
    <div className="absolute inset-0">
      <canvas
        ref={canvasRef}
        className="h-full w-full touch-none"
        aria-label={`Doppler shift simulator: ${label}, radial velocity ${Math.round(params.velocity)} km/s, Hydrogen-alpha observed at ${obsHa.toFixed(1)} nm, redshift z equals ${z.toFixed(4)}`}
      />
      <div className="pointer-events-none absolute left-2 top-2 flex flex-wrap gap-1.5">
        <Badge
          label="Shift"
          value={params.velocity > 50 ? 'Redshift' : params.velocity < -50 ? 'Blueshift' : 'At rest'}
          tone={params.velocity > 50 ? 'coral' : params.velocity < -50 ? 'violet' : 'gold'}
        />
        <Badge label="Hα obs" value={`${obsHa.toFixed(1)} nm`} tone="gold" />
        <Badge label="z" value={`${z >= 0 ? '+' : ''}${z.toFixed(4)}`} />
        {dMpc > 0 && <Badge label="Hubble d" value={`${Math.round(dMpc)} Mpc`} tone="violet" />}
      </div>
    </div>
  );
}
