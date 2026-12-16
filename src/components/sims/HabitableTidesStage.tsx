'use client';

import { useRef } from 'react';
import { useAnimatedCanvas, makeStarfield, drawStarfield } from '@/lib/useCanvas';
import { kelvinToRgb, rgbString } from '@/lib/physics/blackbody';
import {
  approxStarTempK,
  climateZone,
  equilibriumTempK,
  hzInnerAu,
  hzOuterAu,
  isInsideRocheLimit,
  relativeTidalForce,
  rocheLimitRadii,
  stellarFluxEarth,
  surfaceTempK,
  type HabitableTidesParams,
} from '@/lib/physics/habitableTides';
import { Badge } from './Badge';

const STARS = makeStarfield(78, 71);
const RING_SHARDS = Array.from({ length: 42 }, (_, i) => ({
  angle: (i / 42) * Math.PI * 2,
  radialJitter: ((i * 37) % 100) / 100 - 0.5,
  size: 1.1 + ((i * 19) % 10) / 8,
  speed: 0.75 + ((i * 23) % 10) / 25,
}));

/** Map AU logarithmically into pixel radius so 0.04 AU..6 AU all read cleanly on one orbital map. */
function auToRadius(au: number, minPx: number, maxPx: number): number {
  const logMin = Math.log10(0.03);
  const logMax = Math.log10(6.0);
  const clamped = Math.max(0.03, Math.min(6.0, au));
  const frac = (Math.log10(clamped) - logMin) / (logMax - logMin);
  return minPx + frac * (maxPx - minPx);
}

export function HabitableTidesStage({ params }: { params: HabitableTidesParams }) {
  const orbitPhase = useRef(0.6);
  const moonPhase = useRef(0.3);

  const canvasRef = useAnimatedCanvas((ctx, w, h, dt, t, reducedMotion) => {
    const L = Math.max(0.01, params.starLuminosity);
    const a = Math.max(0.04, params.planetDistance);
    const A = Math.max(0.05, Math.min(0.85, params.albedo));
    const dMoon = Math.max(1.5, params.moonDistance);

    if (!reducedMotion) {
      // Kepler-inspired angular speed (capped for pleasant visual motion)
      const omegaPlanet = Math.min(1.6, Math.max(0.22, 0.55 / Math.pow(a, 0.75)));
      orbitPhase.current = (orbitPhase.current + dt * omegaPlanet) % (Math.PI * 2);
      const omegaMoon = Math.min(2.6, Math.max(0.45, 3.2 / Math.pow(dMoon, 0.85)));
      moonPhase.current = (moonPhase.current + dt * omegaMoon) % (Math.PI * 2);
    }

    const rIn = hzInnerAu(L);
    const rOut = hzOuterAu(L);
    const tEq = equilibriumTempK(L, a, A);
    const tSurf = surfaceTempK(L, a, A);
    const zone = climateZone(L, a, A);
    const roche = rocheLimitRadii();
    const shattered = isInsideRocheLimit(dMoon);
    const tideFactor = relativeTidalForce(dMoon, 6);

    ctx.fillStyle = '#070A14';
    ctx.fillRect(0, 0, w, h);
    drawStarfield(ctx, STARS, w, h, t, reducedMotion);

    const compact = w < 520;
    const stacked = h > w * 0.92 || w < 560;
    const topPad = compact ? 66 : 56;
    const bottomPad = 14;
    const usableH = h - topPad - bottomPad;

    // =========================================================================
    // HABITABLE ZONE & PLANETARY ORBIT (TOP when stacked, LEFT when landscape)
    // =========================================================================
    const orbitAreaW = stacked ? w : w * 0.58;
    const orbitAreaH = stacked ? usableH * 0.54 : usableH;
    const cx = orbitAreaW * 0.5;
    const cy = topPad + orbitAreaH * 0.48;
    const maxMapR = Math.min(orbitAreaW * 0.42, orbitAreaH * 0.41);
    const minMapR = Math.max(14, maxMapR * 0.16);

    // Subtle distance reference rings (0.2 AU, 1 AU, 3 AU)
    ctx.strokeStyle = 'rgba(148,163,184,0.14)';
    ctx.lineWidth = 1;
    for (const refAu of [0.2, 1.0, 3.0]) {
      const rr = auToRadius(refAu, minMapR, maxMapR);
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(148,163,184,0.52)';
      ctx.font = '500 9px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${refAu} AU`, cx, cy - rr - 3);
    }

    // Habitable Zone annulus (emerald Goldilocks band)
    const rInPx = auToRadius(rIn, minMapR, maxMapR);
    const rOutPx = auToRadius(rOut, minMapR, maxMapR);
    const hzGrad = ctx.createRadialGradient(cx, cy, rInPx, cx, cy, Math.max(rInPx + 2, rOutPx));
    hzGrad.addColorStop(0, 'rgba(52, 211, 153, 0.28)');
    hzGrad.addColorStop(0.5, 'rgba(52, 211, 153, 0.19)');
    hzGrad.addColorStop(1, 'rgba(56, 189, 248, 0.22)');
    ctx.fillStyle = hzGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, rOutPx, 0, Math.PI * 2);
    ctx.arc(cx, cy, rInPx, 0, Math.PI * 2, true);
    ctx.fill();

    ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, rInPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, rOutPx, 0, Math.PI * 2);
    ctx.stroke();

    // Host star colored by luminosity-derived effective temperature
    const starTemp = approxStarTempK(L);
    const sColor = rgbString(kelvinToRgb(starTemp));
    const starR = Math.max(7, Math.min(18, 10 + Math.log10(L) * 3.2));
    const starGlow = ctx.createRadialGradient(cx, cy, starR * 0.2, cx, cy, starR * 3.1);
    starGlow.addColorStop(0, '#FFFFFF');
    starGlow.addColorStop(0.28, sColor);
    starGlow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = starGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, starR * 3.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = sColor;
    ctx.beginPath();
    ctx.arc(cx, cy, starR, 0, Math.PI * 2);
    ctx.fill();

    // Planet orbit circle + planet dot
    const planetOrbitR = auToRadius(a, minMapR, maxMapR);
    ctx.strokeStyle =
      zone === 'habitable'
        ? 'rgba(52, 211, 153, 0.75)'
        : zone === 'scorched'
          ? 'rgba(251, 113, 133, 0.72)'
          : 'rgba(125, 211, 252, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, planetOrbitR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const px = cx + Math.cos(orbitPhase.current) * planetOrbitR;
    const py = cy + Math.sin(orbitPhase.current) * planetOrbitR;
    const planetColor = zone === 'habitable' ? '#38BDF8' : zone === 'scorched' ? '#FB7185' : '#BAE6FD';
    const planetGlow = ctx.createRadialGradient(px, py, 2, px, py, 14);
    planetGlow.addColorStop(0, planetColor);
    planetGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = planetGlow;
    ctx.beginPath();
    ctx.arc(px, py, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = planetColor;
    ctx.beginPath();
    ctx.arc(px, py, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = 'rgba(203,213,225,0.85)';
    ctx.font = '600 10px ui-sans-serif, system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(
      `HABITABLE ZONE (${rIn.toFixed(2)}–${rOut.toFixed(2)} AU)`,
      cx,
      stacked ? topPad + orbitAreaH - 6 : h - 10,
    );

    // =========================================================================
    // PLANET SURFACE, TIDAL BULGE & ROCHE LIMIT (BOTTOM when stacked, RIGHT when landscape)
    // =========================================================================
    const panelX = stacked ? 10 : orbitAreaW + 4;
    const panelW = stacked ? w - 20 : w - panelX - 10;
    const panelY = stacked ? topPad + orbitAreaH + 4 : topPad + 6;
    const panelH = h - panelY - 10;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.strokeStyle = shattered ? 'rgba(251, 113, 133, 0.55)' : 'rgba(129, 140, 248, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(panelX, panelY, panelW, panelH, 16);
    ctx.fill();
    ctx.stroke();

    const tcx = panelX + panelW * 0.5;
    const tcy = panelY + panelH * 0.5;
    const insetMaxR = Math.min(panelW * 0.42, panelH * 0.36);
    const bodyR = Math.max(14, Math.min(24, insetMaxR * 0.32));
    // Map moon distance [1.8..12 R⊕] to [bodyR * 1.45 .. insetMaxR]
    const moonDistToPx = (rp: number) => {
      const frac = Math.max(0, Math.min(1, (rp - 1.5) / (12.0 - 1.5)));
      return bodyR * 1.42 + frac * (insetMaxR - bodyR * 1.42);
    };

    const rochePx = moonDistToPx(roche);
    const moonPx = moonDistToPx(dMoon);

    // Roche Limit circle
    ctx.strokeStyle = shattered ? 'rgba(251, 113, 133, 0.9)' : 'rgba(251, 113, 133, 0.5)';
    ctx.lineWidth = shattered ? 1.8 : 1.2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(tcx, tcy, rochePx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Tidal ocean bulge ellipse aligned toward the Moon (twin high-tide bulges!)
    const bulgeBoost = shattered ? 0.12 : Math.min(0.58, 0.07 + 0.14 * Math.pow(tideFactor, 0.38));
    ctx.save();
    ctx.translate(tcx, tcy);
    ctx.rotate(moonPhase.current);
    const oceanColor =
      zone === 'habitable'
        ? 'rgba(56, 189, 248, 0.42)'
        : zone === 'scorched'
          ? 'rgba(251, 146, 60, 0.35)'
          : 'rgba(186, 230, 253, 0.34)';
    ctx.fillStyle = oceanColor;
    ctx.strokeStyle =
      zone === 'habitable'
        ? 'rgba(125, 211, 252, 0.85)'
        : zone === 'scorched'
          ? 'rgba(251, 146, 60, 0.8)'
          : 'rgba(224, 242, 254, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, bodyR * (1 + bulgeBoost), bodyR * (1 - bulgeBoost * 0.22), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Solid planetary core / surface disk tinted by climate & albedo
    const surfGrad = ctx.createRadialGradient(tcx - bodyR * 0.3, tcy - bodyR * 0.3, 2, tcx, tcy, bodyR);
    if (zone === 'habitable') {
      surfGrad.addColorStop(0, '#34D399');
      surfGrad.addColorStop(0.55, '#0284C7');
      surfGrad.addColorStop(1, '#0F172A');
    } else if (zone === 'scorched') {
      surfGrad.addColorStop(0, '#FDE047');
      surfGrad.addColorStop(0.5, '#EA580C');
      surfGrad.addColorStop(1, '#450A0A');
    } else {
      surfGrad.addColorStop(0, '#F8FAFC');
      surfGrad.addColorStop(0.55, '#93C5FD');
      surfGrad.addColorStop(1, '#1E3A5F');
    }
    ctx.fillStyle = surfGrad;
    ctx.beginPath();
    ctx.arc(tcx, tcy, bodyR, 0, Math.PI * 2);
    ctx.fill();

    // Albedo glare sheen (brighter mirror sheen at higher Bond albedo)
    ctx.fillStyle = `rgba(255,255,255,${(A * 0.42).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(tcx - bodyR * 0.28, tcy - bodyR * 0.28, bodyR * 0.55, 0, Math.PI * 2);
    ctx.fill();

    // Either intact orbiting Moon OR shredded planetary ring debris inside Roche limit
    if (shattered) {
      for (const shard of RING_SHARDS) {
        const ang = shard.angle + (reducedMotion ? 0 : t * shard.speed * 0.9);
        const rr = moonPx + shard.radialJitter * 10;
        const sx = tcx + Math.cos(ang) * rr;
        const sy = tcy + Math.sin(ang) * rr;
        ctx.fillStyle = shard.radialJitter > 0 ? '#FDE68A' : '#CBD5E1';
        ctx.beginPath();
        ctx.arc(sx, sy, shard.size, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Moon orbit path
      ctx.strokeStyle = 'rgba(226,232,240,0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(tcx, tcy, moonPx, 0, Math.PI * 2);
      ctx.stroke();

      const mx = tcx + Math.cos(moonPhase.current) * moonPx;
      const my = tcy + Math.sin(moonPhase.current) * moonPx;
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.arc(mx, my, Math.max(5, bodyR * 0.28), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Inset header & footer labels
    ctx.fillStyle = shattered ? '#FDA4AF' : '#C7D2FE';
    ctx.font = '700 10px ui-sans-serif, system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(shattered ? 'ROCHE DISRUPTION · RINGS!' : 'TIDAL BULGE & ROCHE LIMIT', tcx, panelY + 18);

    ctx.fillStyle = 'rgba(203,213,225,0.85)';
    ctx.font = '500 10px ui-monospace, monospace';
    ctx.fillText(
      `T_eq ${Math.round(tEq)} K · Surf ${Math.round(tSurf - 273.15) >= 0 ? '+' : ''}${Math.round(tSurf - 273.15)}°C`,
      tcx,
      panelY + panelH - 22,
    );
    ctx.fillStyle = shattered ? '#FDA4AF' : '#94A3B8';
    ctx.fillText(
      shattered ? `d < ${roche.toFixed(2)} R⊕ (Ring system)` : `Tides: ${tideFactor.toFixed(1)}× · Roche ${roche.toFixed(2)} R⊕`,
      tcx,
      panelY + panelH - 8,
    );
  });

  const zone = climateZone(params.starLuminosity, params.planetDistance, params.albedo);
  const tEq = Math.round(equilibriumTempK(params.starLuminosity, params.planetDistance, params.albedo));
  const flux = stellarFluxEarth(params.starLuminosity, params.planetDistance);
  const shattered = isInsideRocheLimit(params.moonDistance);
  const tideRatio = relativeTidalForce(params.moonDistance, 6);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-card-line bg-[#070A14]">
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex flex-wrap items-center justify-between gap-1.5">
        <Badge
          label="Climate"
          value={`${zone === 'habitable' ? 'Habitable' : zone === 'scorched' ? 'Scorched' : 'Frozen'} · ${tEq} K`}
          tone={zone === 'habitable' ? 'default' : zone === 'scorched' ? 'coral' : 'violet'}
        />
        <Badge
          label="Flux"
          value={`${flux >= 10 ? flux.toFixed(0) : flux.toFixed(2)} S⊕`}
          tone="gold"
        />
        <Badge
          label={shattered ? 'Roche Limit' : 'Tidal Force'}
          value={shattered ? 'Shredded → Rings' : `${tideRatio >= 10 ? tideRatio.toFixed(0) : tideRatio.toFixed(1)}×`}
          tone={shattered ? 'coral' : 'violet'}
        />
      </div>
    </div>
  );
}
