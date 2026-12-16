'use client';

import { useRef } from 'react';
import { useAnimatedCanvas, drawStarfield, makeStarfield } from '@/lib/useCanvas';
import {
  aphelionAu,
  aphelionSpeedKms,
  keplerStateAtMeanAnomaly,
  orbitalPeriodYears,
  orbitShapeLabel,
  perihelionAu,
  perihelionSpeedKms,
  semiMinorAxisAu,
  speedRatioPeriToAph,
  type KeplerOrbitParams,
} from '@/lib/physics/kepler';
import { Badge } from './Badge';

const STARS = makeStarfield(72, 93);

const SOLAR_REF_PLANETS = [
  { name: 'Me', a: 0.387, p: 0.241 },
  { name: 'E', a: 1.0, p: 1.0 },
  { name: 'Ma', a: 1.524, p: 1.881 },
  { name: 'J', a: 5.203, p: 11.86 },
  { name: 'S', a: 9.537, p: 29.46 },
];

export function KeplerStage({ params }: { params: KeplerOrbitParams }) {
  const meanAnomalyRef = useRef(0.35);

  const canvasRef = useAnimatedCanvas((ctx, w, h, dt, t, reducedMotion) => {
    const a = Math.max(0.3, params.semiMajorAxis);
    const e = Math.max(0, Math.min(0.97, params.eccentricity));
    const M = Math.max(0.2, params.starMass);

    const periodYr = orbitalPeriodYears(a, M);
    const q = perihelionAu(a, e);
    const Q = aphelionAu(a, e);
    const b = semiMinorAxisAu(a, e);
    const vp = perihelionSpeedKms(a, e, M);
    const va = aphelionSpeedKms(a, e, M);

    if (!reducedMotion) {
      // Visual mean motion scaled nicely across 0.3..20 AU while remaining slower for larger P
      const meanRate = Math.min(2.1, Math.max(0.42, 1.35 / Math.pow(periodYr, 0.26)));
      meanAnomalyRef.current = (meanAnomalyRef.current + dt * meanRate) % (Math.PI * 2);
    }

    ctx.fillStyle = '#070A14';
    ctx.fillRect(0, 0, w, h);
    drawStarfield(ctx, STARS, w, h, t, reducedMotion);

    const compact = w < 520;
    const stacked = h > w * 0.94 || w < 560;
    const topPad = compact ? 64 : 56;
    const bottomPad = 14;
    const usableH = h - topPad - bottomPad;

    // =========================================================================
    // ELLIPSE & EQUAL-AREA WEDGES (TOP when stacked, LEFT when landscape)
    // =========================================================================
    const orbitAreaW = stacked ? w : w * 0.62;
    const orbitAreaH = stacked ? usableH * 0.58 : usableH;
    const ellipseCenterX = orbitAreaW * 0.5;
    const ellipseCenterY = topPad + orbitAreaH * 0.52;

    const maxHalfW = orbitAreaW * 0.42;
    const maxHalfH = orbitAreaH * 0.40;
    const scale = Math.min(maxHalfW / a, maxHalfH / Math.max(b, a * 0.24));
    const aPx = a * scale;
    const bPx = Math.max(10, b * scale);
    const cPx = a * e * scale;

    // Star sits at right focus (+cPx from ellipse center) so perihelion is on the right (+aPx)
    // Wait: keplerStateAtMeanAnomaly puts star at (0,0) and perihelion at (+q, 0),
    // which means ellipse center is at (-a*e, 0) relative to star!
    // So starScreenX = ellipseCenterX + cPx!
    const starX = ellipseCenterX + cPx;
    const starY = ellipseCenterY;
    const emptyFocusX = ellipseCenterX - cPx;
    const emptyFocusY = ellipseCenterY;

    const toScreen = (xAu: number, yAu: number) => ({
      x: starX + xAu * scale,
      y: starY - yAu * scale,
    });

    // Helper to draw an equal-time sector spanning [mStart, mEnd] centered on the Star focus
    const drawEqualAreaWedge = (mStart: number, mEnd: number, fill: string, stroke: string) => {
      const steps = 28;
      ctx.beginPath();
      ctx.moveTo(starX, starY);
      for (let i = 0; i <= steps; i++) {
        const mAng = mStart + ((mEnd - mStart) * i) / steps;
        const st = keplerStateAtMeanAnomaly(mAng, a, e, M);
        const pt = toScreen(st.xAu, st.yAu);
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    };

    // Two equal-time sectors: Δt = P / 12 (ΔM = π/6) around perihelion (M = 0) and aphelion (M = π)
    const halfDeltaM = Math.PI / 12;
    drawEqualAreaWedge(-halfDeltaM, halfDeltaM, 'rgba(251, 191, 36, 0.22)', 'rgba(251, 191, 36, 0.65)');
    drawEqualAreaWedge(Math.PI - halfDeltaM, Math.PI + halfDeltaM, 'rgba(129, 140, 248, 0.22)', 'rgba(129, 140, 248, 0.65)');

    // Semi-major axis dashed line (aphelion to perihelion)
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ellipseCenterX - aPx, ellipseCenterY);
    ctx.lineTo(ellipseCenterX + aPx, ellipseCenterY);
    ctx.stroke();
    ctx.restore();

    // Orbital ellipse path
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(ellipseCenterX, ellipseCenterY, aPx, bPx, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Empty focus F2 marker (visible when e >= 0.08)
    if (e >= 0.08) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(emptyFocusX, emptyFocusY, 3.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
      ctx.font = '600 9px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('F₂', emptyFocusX, emptyFocusY + 13);
    }

    // Host Star at Focus F1 (size scales gently with starMass)
    const starR = Math.max(7, Math.min(16, 8 + M * 2.1));
    const starGlow = ctx.createRadialGradient(starX, starY, 1, starX, starY, starR * 3.1);
    const starCore = M >= 2.0 ? '#E0F2FE' : M <= 0.5 ? '#FED7AA' : '#FEF3C7';
    const starMid = M >= 2.0 ? 'rgba(96, 165, 250, 0.55)' : M <= 0.5 ? 'rgba(251, 146, 60, 0.55)' : 'rgba(251, 191, 36, 0.55)';
    starGlow.addColorStop(0, '#FFFFFF');
    starGlow.addColorStop(0.28, starCore);
    starGlow.addColorStop(0.55, starMid);
    starGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = starGlow;
    ctx.beginPath();
    ctx.arc(starX, starY, starR * 3.1, 0, Math.PI * 2);
    ctx.fill();

    // Perihelion & Aphelion labels
    ctx.font = '600 9.5px ui-monospace, monospace';
    ctx.fillStyle = '#FDE68A';
    ctx.textAlign = 'center';
    ctx.fillText(`q ${q.toFixed(2)} AU`, Math.min(orbitAreaW - 36, ellipseCenterX + aPx), ellipseCenterY - bPx - 8);
    ctx.fillStyle = '#C7D2FE';
    ctx.fillText(`Q ${Q.toFixed(2)} AU`, Math.max(38, ellipseCenterX - aPx), ellipseCenterY - bPx - 8);

    // Equal-area caption under ellipse
    ctx.fillStyle = 'rgba(148, 163, 184, 0.8)';
    ctx.font = '600 9.5px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('EQUAL AREAS IN EQUAL TIME (Δt = P/12)', ellipseCenterX, ellipseCenterY + bPx + 17);

    // Live orbiting body (Kepler's Equation)
    const body = keplerStateAtMeanAnomaly(meanAnomalyRef.current, a, e, M);
    const bodyPt = toScreen(body.xAu, body.yAu);

    // Radius vector line from star to orbiting body
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(starX, starY);
    ctx.lineTo(bodyPt.x, bodyPt.y);
    ctx.stroke();

    // If high eccentricity (comet-like), render glowing coma + anti-solar ion & dust tails!
    const isComet = e >= 0.6;
    if (isComet) {
      const sunDx = bodyPt.x - starX;
      const sunDy = bodyPt.y - starY;
      const sunDistPx = Math.max(1, Math.hypot(sunDx, sunDy));
      const ux = sunDx / sunDistPx;
      const uy = sunDy / sunDistPx;

      // Tail brightness & length intensify sharply near the Sun (1 / r)
      const tailActivity = Math.max(0.15, Math.min(1, 2.4 / Math.max(0.4, body.rAu)));
      const tailLen = 14 + tailActivity * 46;

      // Blue ion tail (straight anti-solar)
      const ionGrad = ctx.createLinearGradient(bodyPt.x, bodyPt.y, bodyPt.x + ux * tailLen, bodyPt.y + uy * tailLen);
      ionGrad.addColorStop(0, `rgba(125, 211, 252, ${(0.85 * tailActivity).toFixed(2)})`);
      ionGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.strokeStyle = ionGrad;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bodyPt.x, bodyPt.y);
      ctx.lineTo(bodyPt.x + ux * tailLen, bodyPt.y + uy * tailLen);
      ctx.stroke();

      // Golden dust tail (slightly angled behind motion)
      const angleDust = Math.atan2(uy, ux) + 0.18;
      const dustLen = tailLen * 0.78;
      const dustGrad = ctx.createLinearGradient(
        bodyPt.x,
        bodyPt.y,
        bodyPt.x + Math.cos(angleDust) * dustLen,
        bodyPt.y + Math.sin(angleDust) * dustLen,
      );
      dustGrad.addColorStop(0, `rgba(253, 230, 138, ${(0.65 * tailActivity).toFixed(2)})`);
      dustGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.strokeStyle = dustGrad;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(bodyPt.x, bodyPt.y);
      ctx.lineTo(bodyPt.x + Math.cos(angleDust) * dustLen, bodyPt.y + Math.sin(angleDust) * dustLen);
      ctx.stroke();

      // Glowing icy coma
      const coma = ctx.createRadialGradient(bodyPt.x, bodyPt.y, 1, bodyPt.x, bodyPt.y, 10);
      coma.addColorStop(0, '#FFFFFF');
      coma.addColorStop(0.4, 'rgba(186, 230, 253, 0.85)');
      coma.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = coma;
      ctx.beginPath();
      ctx.arc(bodyPt.x, bodyPt.y, 10, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Velocity vector arrow (scales with current orbital speed)
      const ahead = keplerStateAtMeanAnomaly(meanAnomalyRef.current + 0.03, a, e, M);
      const aheadPt = toScreen(ahead.xAu, ahead.yAu);
      const vdx = aheadPt.x - bodyPt.x;
      const vdy = aheadPt.y - bodyPt.y;
      const vMag = Math.max(0.001, Math.hypot(vdx, vdy));
      const arrowLen = Math.max(12, Math.min(44, (body.speedKms / Math.max(10, vp)) * 34));
      const ax = bodyPt.x + (vdx / vMag) * arrowLen;
      const ay = bodyPt.y + (vdy / vMag) * arrowLen;
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bodyPt.x, bodyPt.y);
      ctx.lineTo(ax, ay);
      ctx.stroke();

      // Planet sphere
      const pGrad = ctx.createRadialGradient(bodyPt.x - 2, bodyPt.y - 2, 1, bodyPt.x, bodyPt.y, 6.5);
      pGrad.addColorStop(0, '#E0F2FE');
      pGrad.addColorStop(0.55, '#38BDF8');
      pGrad.addColorStop(1, '#1E3A8A');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(bodyPt.x, bodyPt.y, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // =========================================================================
    // KEPLER III LOG-LOG GRAPH (P² = a³/M) & SPEED METRICS (BOTTOM or RIGHT)
    // =========================================================================
    const panelX = stacked ? 16 : orbitAreaW + 8;
    const panelY = stacked ? topPad + orbitAreaH + 8 : topPad + 6;
    const panelW = stacked ? w - 32 : w - orbitAreaW - 22;
    const panelH = stacked ? usableH - orbitAreaH - 12 : usableH - 12;

    ctx.fillStyle = 'rgba(15, 20, 38, 0.72)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(panelX, panelY, panelW, panelH, 16);
    ctx.fill();
    ctx.stroke();

    const plotPadL = 28;
    const plotPadR = 14;
    const plotTop = panelY + 24;
    const plotH = Math.max(44, panelH * (stacked ? 0.45 : 0.48));
    const plotW = Math.max(80, panelW - plotPadL - plotPadR);
    const plotLeft = panelX + plotPadL;
    const plotBottom = plotTop + plotH;

    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 10px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('KEPLER III · P² = a³ / M (LOG)', plotLeft - 14, panelY + 15);

    // Log-log axes: a in [0.25 .. 25 AU], P in [0.1 .. 150 yr]
    const logAMin = Math.log10(0.25);
    const logAMax = Math.log10(25);
    const logPMin = Math.log10(0.1);
    const logPMax = Math.log10(150);

    const mapA = (au: number) =>
      plotLeft + ((Math.log10(Math.max(0.25, Math.min(25, au))) - logAMin) / (logAMax - logAMin)) * plotW;
    const mapP = (yr: number) =>
      plotBottom - ((Math.log10(Math.max(0.1, Math.min(150, yr))) - logPMin) / (logPMax - logPMin)) * plotH;

    // Axes lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotLeft, plotTop);
    ctx.lineTo(plotLeft, plotBottom);
    ctx.lineTo(plotLeft + plotW, plotBottom);
    ctx.stroke();

    // Solar (1 M☉) reference line
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.beginPath();
    ctx.moveTo(mapA(0.25), mapP(orbitalPeriodYears(0.25, 1)));
    ctx.lineTo(mapA(25), mapP(orbitalPeriodYears(25, 1)));
    ctx.stroke();
    ctx.restore();

    // Active star mass M line
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(mapA(0.25), mapP(orbitalPeriodYears(0.25, M)));
    ctx.lineTo(mapA(25), mapP(orbitalPeriodYears(25, M)));
    ctx.stroke();

    // Solar system reference planets
    for (const rp of SOLAR_REF_PLANETS) {
      const rx = mapA(rp.a);
      const ry = mapP(rp.p);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
      ctx.beginPath();
      ctx.arc(rx, ry, 2.4, 0, Math.PI * 2);
      ctx.fill();
      if (!compact) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
        ctx.font = '600 8.5px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(rp.name, rx + 4, ry + 3);
      }
    }

    // Active orbit dot on P² = a³/M curve
    const curX = mapA(a);
    const curY = mapP(periodYr);
    ctx.fillStyle = '#FBBF24';
    ctx.beginPath();
    ctx.arc(curX, curY, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#070A14';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Metrics below plot
    const infoY = plotBottom + 16;
    const col1 = panelX + 14;
    const col2 = panelX + panelW * 0.52;
    ctx.textAlign = 'left';

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.fillText('PERIHELION SPEED', col1, infoY);
    ctx.fillStyle = '#FDE68A';
    ctx.font = '700 12px ui-monospace, monospace';
    ctx.fillText(`${vp.toFixed(1)} km/s`, col1, infoY + 15);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.fillText('APHELION SPEED', col2, infoY);
    ctx.fillStyle = '#C7D2FE';
    ctx.font = '700 12px ui-monospace, monospace';
    ctx.fillText(`${va.toFixed(1)} km/s`, col2, infoY + 15);

    if (panelH > 155) {
      const row2Y = infoY + 34;
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 10px ui-monospace, monospace';
      ctx.fillText('NOW (v / r)', col1, row2Y);
      ctx.fillStyle = '#34D399';
      ctx.font = '700 12px ui-monospace, monospace';
      ctx.fillText(`${body.speedKms.toFixed(1)} km/s @ ${body.rAu.toFixed(2)} AU`, col1, row2Y + 15);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 10px ui-monospace, monospace';
      ctx.fillText('SPEED RATIO', col2, row2Y);
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '700 12px ui-monospace, monospace';
      ctx.fillText(`${speedRatioPeriToAph(e).toFixed(1)}×`, col2, row2Y + 15);
    }
  });

  const periodYr = orbitalPeriodYears(params.semiMajorAxis, params.starMass);
  const periodStr = periodYr >= 10 ? `${periodYr.toFixed(1)} yr` : `${periodYr.toFixed(2)} yr`;
  const shape = orbitShapeLabel(params.eccentricity);

  return (
    <div className="relative h-full w-full">
      <canvas
        ref={canvasRef}
        className="h-full w-full"
        role="img"
        aria-label={`Kepler elliptical orbit simulator: semi-major axis ${params.semiMajorAxis.toFixed(2)} AU, eccentricity ${params.eccentricity.toFixed(2)}, period ${periodStr}.`}
      />
      <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
        <Badge label="Period" value={periodStr} tone="gold" />
        <Badge label="Orbit" value={shape} tone={params.eccentricity >= 0.65 ? 'coral' : 'violet'} />
        <Badge label="q / Q" value={`${perihelionAu(params.semiMajorAxis, params.eccentricity).toFixed(2)} / ${aphelionAu(params.semiMajorAxis, params.eccentricity).toFixed(2)} AU`} />
      </div>
    </div>
  );
}
