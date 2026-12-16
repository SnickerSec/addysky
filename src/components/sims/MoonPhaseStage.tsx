'use client';

import { useRef } from 'react';
import { useAnimatedCanvas, makeStarfield, drawStarfield } from '@/lib/useCanvas';
import {
  eclipseStatus,
  moonCycleDay,
  moonIlluminationPct,
  moonPhaseNameFromAngle,
  type MoonEclipseParams,
} from '@/lib/physics/skyGeometry';
import { Badge } from './Badge';

const STARS = makeStarfield(75, 43);

export function MoonPhaseStage({ params }: { params: MoonEclipseParams }) {
  const shownAngle = useRef(params.moonAngle);
  const shownTilt = useRef(params.nodeTilt);

  const canvasRef = useAnimatedCanvas((ctx, w, h, dt, t, reducedMotion) => {
    const ease = reducedMotion ? 1 : 1 - Math.exp(-dt * 10);
    const deltaA = ((params.moonAngle - shownAngle.current + 540) % 360) - 180;
    if (Math.abs(deltaA) < 0.2 || reducedMotion) shownAngle.current = params.moonAngle;
    else shownAngle.current = (shownAngle.current + deltaA * ease + 360) % 360;
    shownTilt.current =
      Math.abs(params.nodeTilt - shownTilt.current) < 0.05
        ? params.nodeTilt
        : shownTilt.current + (params.nodeTilt - shownTilt.current) * ease;

    const angle = shownAngle.current;
    const tilt = shownTilt.current;
    const eclipse = eclipseStatus(angle, tilt);

    ctx.fillStyle = '#080B15';
    ctx.fillRect(0, 0, w, h);
    drawStarfield(ctx, STARS, w, h, t, reducedMotion);

    const topPad = 56;
    const bottomStripH = 44;
    const areaH = h - topPad - bottomStripH;

    // ---------- Sunlight Rays Entering from Right ----------
    ctx.strokeStyle = 'rgba(253,230,138,0.18)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) {
      const y = topPad + 18 + (i / 5) * (areaH - 36);
      ctx.beginPath();
      ctx.moveTo(w - 6, y);
      ctx.lineTo(w - 42, y);
      ctx.stroke();
      ctx.fillStyle = 'rgba(253,230,138,0.35)';
      ctx.beginPath();
      ctx.moveTo(w - 46, y);
      ctx.lineTo(w - 39, y - 3);
      ctx.lineTo(w - 39, y + 3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(253,230,138,0.75)';
    ctx.font = '600 10px ui-sans-serif, system-ui';
    ctx.textAlign = 'right';
    ctx.fillText('SUNLIGHT →', w - 8, topPad + 12);

    // ---------- Main Left/Center: Top-Down Earth-Moon Orbit ----------
    const cx = w * 0.4;
    const cy = topPad + areaH * 0.52;
    const orbitR = Math.min(w * 0.25, areaH * 0.42);
    const earthR = Math.max(13, Math.min(18, orbitR * 0.22));
    const moonR = Math.max(7, Math.min(10, orbitR * 0.12));

    // Earth's shadow cone extending to the LEFT (away from Sun on right)
    const shadowGrad = ctx.createLinearGradient(cx, cy, cx - orbitR * 1.45, cy);
    shadowGrad.addColorStop(0, 'rgba(2,6,23,0.85)');
    shadowGrad.addColorStop(1, 'rgba(2,6,23,0.18)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy - earthR);
    ctx.lineTo(cx - orbitR * 1.45, cy - earthR * 0.42);
    ctx.lineTo(cx - orbitR * 1.45, cy + earthR * 0.42);
    ctx.lineTo(cx, cy + earthR);
    ctx.closePath();
    ctx.fill();

    // Moon orbit circle
    ctx.strokeStyle = 'rgba(148,163,184,0.28)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, orbitR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Earth at center (right half lit, left half night)
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(cx, cy, earthR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(cx, cy, earthR, -Math.PI / 2, Math.PI / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(125,211,252,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, earthR, 0, Math.PI * 2);
    ctx.stroke();

    // Moon position: 0° = right (between Earth & Sun = New Moon), counter-clockwise as viewed from North
    const rad = (-angle * Math.PI) / 180;
    const mx = cx + Math.cos(rad) * orbitR;
    const my = cy + Math.sin(rad) * orbitR;

    // Moon's small shadow cone extending left
    ctx.fillStyle = 'rgba(2,6,23,0.62)';
    ctx.beginPath();
    ctx.moveTo(mx, my - moonR * 0.9);
    ctx.lineTo(mx - orbitR * 0.95, my - moonR * 0.18);
    ctx.lineTo(mx - orbitR * 0.95, my + moonR * 0.18);
    ctx.lineTo(mx, my + moonR * 0.9);
    ctx.closePath();
    ctx.fill();

    // Always-half-lit Moon (right half faces Sun, except during Total Lunar Eclipse!)
    ctx.fillStyle = eclipse === 'Total Lunar Eclipse' ? '#7F1D1D' : '#1E293B';
    ctx.beginPath();
    ctx.arc(mx, my, moonR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = eclipse === 'Total Lunar Eclipse' ? '#DC2626' : '#FDE68A';
    ctx.beginPath();
    ctx.arc(mx, my, moonR, -Math.PI / 2, Math.PI / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(mx, my, moonR + 2, 0, Math.PI * 2);
    ctx.stroke();

    // ---------- Right Inset: View from Earth ----------
    const boxW = Math.min(132, w * 0.3);
    const boxH = Math.min(142, areaH * 0.78);
    const boxX = w - boxW - 14;
    const boxY = topPad + 24;

    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.strokeStyle = eclipse !== 'None' ? 'rgba(251,191,36,0.65)' : 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(203,213,225,0.85)';
    ctx.font = '600 10px ui-sans-serif, system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('VIEW FROM EARTH', boxX + boxW / 2, boxY + 16);

    const diskCx = boxX + boxW / 2;
    const diskCy = boxY + boxH * 0.54;
    const diskR = Math.min(boxW, boxH) * 0.28;

    if (eclipse === 'Total Solar Eclipse' || eclipse === 'Partial Solar Eclipse') {
      // Solar corona glow behind dark lunar disk!
      const cor = ctx.createRadialGradient(diskCx, diskCy, diskR * 0.85, diskCx, diskCy, diskR * 1.9);
      cor.addColorStop(0, '#FFFBEB');
      cor.addColorStop(0.4, 'rgba(251,191,36,0.75)');
      cor.addColorStop(1, 'rgba(251,191,36,0)');
      ctx.fillStyle = cor;
      ctx.beginPath();
      ctx.arc(diskCx, diskCy, diskR * 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Sun disk
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(diskCx, diskCy, diskR, 0, Math.PI * 2);
      ctx.fill();

      // Dark Moon overlapping the Sun (offset slightly if partial)
      const off = eclipse === 'Partial Solar Eclipse' ? diskR * 0.55 : 0;
      ctx.fillStyle = '#080B15';
      ctx.beginPath();
      ctx.arc(diskCx + off, diskCy - off * 0.4, diskR * 0.98, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Render Moon phase disk as seen from Northern Hemisphere
      const phaseFrac = ((angle % 360) + 360) % 360 / 360;
      const cosP = Math.cos(phaseFrac * 2 * Math.PI);
      const litColor = eclipse === 'Total Lunar Eclipse' ? '#DC2626' : eclipse === 'Partial Lunar Eclipse' ? '#F59E0B' : '#FDE68A';

      ctx.save();
      ctx.beginPath();
      ctx.arc(diskCx, diskCy, diskR, 0, Math.PI * 2);
      ctx.fillStyle = '#141928';
      ctx.fill();
      ctx.clip();

      if (phaseFrac > 0.01 && phaseFrac < 0.99) {
        const waxing = phaseFrac < 0.5;
        ctx.fillStyle = litColor;
        ctx.beginPath();
        if (Math.abs(phaseFrac - 0.5) < 0.015) {
          ctx.arc(diskCx, diskCy, diskR, 0, Math.PI * 2);
        } else {
          // Outer lit semicircle
          ctx.arc(diskCx, diskCy, diskR, -Math.PI / 2, Math.PI / 2, !waxing);
          // Elliptical terminator returning from bottom to top
          const termRx = Math.abs(cosP) * diskR;
          const bulgeLeft = (waxing && cosP < 0) || (!waxing && cosP > 0);
          ctx.ellipse(diskCx, diskCy, termRx, diskR, 0, Math.PI / 2, -Math.PI / 2, !bulgeLeft);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(diskCx, diskCy, diskR, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = eclipse !== 'None' ? '#FDE68A' : 'rgba(203,213,225,0.85)';
    ctx.font = '600 10px ui-sans-serif, system-ui';
    ctx.fillText(eclipse !== 'None' ? eclipse.replace(' Eclipse', '') : moonPhaseNameFromAngle(angle), diskCx, boxY + boxH - 10);

    // ---------- Bottom Strip: Edge-On Ecliptic Alignment Bar ----------
    const barY = h - 22;
    const barX0 = 20;
    const barX1 = w - 20;
    ctx.strokeStyle = 'rgba(251,191,36,0.35)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(barX0, barY);
    ctx.lineTo(barX1, barY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(148,163,184,0.75)';
    ctx.font = '500 10px ui-sans-serif, system-ui';
    ctx.textAlign = 'left';
    ctx.fillText('Ecliptic plane (0° = shadow line)', barX0, barY - 8);
    // Moon vertical offset dot
    const dotX = (barX0 + barX1) * 0.68;
    const dotY = barY - (tilt / 5) * 14;
    ctx.fillStyle = Math.abs(tilt) <= 1 ? '#FBBF24' : '#94A3B8';
    ctx.beginPath();
    ctx.arc(dotX, dotY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'right';
    ctx.fillStyle = Math.abs(tilt) <= 1 ? '#FDE68A' : 'rgba(148,163,184,0.8)';
    ctx.fillText(`Moon offset: ${tilt >= 0 ? '+' : ''}${tilt.toFixed(1)}°`, barX1, barY - 8);
  });

  const phaseName = moonPhaseNameFromAngle(params.moonAngle);
  const lit = moonIlluminationPct(params.moonAngle);
  const day = moonCycleDay(params.moonAngle);
  const eclipse = eclipseStatus(params.moonAngle, params.nodeTilt);

  return (
    <div className="absolute inset-0">
      <canvas
        ref={canvasRef}
        className="h-full w-full touch-none"
        aria-label={`Moon phases and eclipses simulator showing ${phaseName}, ${lit} percent illuminated, cycle day ${day.toFixed(1)}, eclipse status ${eclipse}`}
      />
      <div className="pointer-events-none absolute left-2 top-2 flex flex-wrap gap-1.5">
        <Badge label="Phase" value={phaseName} tone="gold" />
        <Badge label="Lit" value={`${lit}%`} tone="violet" />
        <Badge label="Day" value={day.toFixed(1)} />
        {eclipse !== 'None' && <Badge label="Event" value={eclipse} tone="coral" />}
      </div>
    </div>
  );
}
