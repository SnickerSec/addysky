'use client';

import { useRef } from 'react';
import { useAnimatedCanvas, makeStarfield, drawStarfield } from '@/lib/useCanvas';
import {
  beamIntensityPct,
  daylightHours,
  noonSunAltitudeDeg,
  orbitSeasonLabel,
  solarDeclinationDeg,
  type SeasonsParams,
} from '@/lib/physics/skyGeometry';
import { Badge } from './Badge';

const STARS = makeStarfield(75, 29);

export function SeasonsStage({ params }: { params: SeasonsParams }) {
  const shownAngle = useRef(params.orbitAngle);
  const shownTilt = useRef(params.axialTilt);

  const canvasRef = useAnimatedCanvas((ctx, w, h, dt, t, reducedMotion) => {
    const ease = reducedMotion ? 1 : 1 - Math.exp(-dt * 10);
    // Smooth shortest-arc angular interpolation
    let deltaA = ((params.orbitAngle - shownAngle.current + 540) % 360) - 180;
    if (Math.abs(deltaA) < 0.2 || reducedMotion) shownAngle.current = params.orbitAngle;
    else shownAngle.current = (shownAngle.current + deltaA * ease + 360) % 360;
    shownTilt.current =
      Math.abs(params.axialTilt - shownTilt.current) < 0.1
        ? params.axialTilt
        : shownTilt.current + (params.axialTilt - shownTilt.current) * ease;

    const angle = shownAngle.current;
    const tilt = shownTilt.current;
    const lat = params.latitude;
    const decl = solarDeclinationDeg(angle, tilt);
    const noonAlt = noonSunAltitudeDeg(lat, tilt, angle);

    ctx.fillStyle = '#080B15';
    ctx.fillRect(0, 0, w, h);
    drawStarfield(ctx, STARS, w, h, t, reducedMotion);

    const topPad = 56;
    const stacked = h > w * 0.92;

    // ---------- Orbit Panel: Earth's Orbit with Fixed Tilted Axis ----------
    const orbitW = stacked ? w : w * 0.56;
    const orbitH = stacked ? (h - topPad) * 0.52 : h - topPad;
    const ocx = orbitW * 0.5;
    const ocy = topPad + orbitH * 0.52;
    const rx = Math.min(orbitW * 0.32, orbitH * 0.38);
    const ry = rx * 0.56;

    // Orbit ring
    ctx.strokeStyle = 'rgba(129,140,248,0.35)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.ellipse(ocx, ocy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Season landmarks around orbit:
    // 90° (Jun Solstice) sits on the LEFT so the rightward-leaning North Pole tilts TOWARD the Sun!
    // 270° (Dec Solstice) sits on the RIGHT so the rightward-leaning North Pole tilts AWAY from the Sun!
    const radOf = (deg: number) => ((deg + 90) * Math.PI) / 180;
    const labels: Array<{ deg: number; text: string }> = [
      { deg: 90, text: 'JUN' },
      { deg: 180, text: 'SEP' },
      { deg: 270, text: 'DEC' },
      { deg: 0, text: 'MAR' },
    ];
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.fillStyle = 'rgba(148,163,184,0.78)';
    ctx.textAlign = 'center';
    for (const lb of labels) {
      const a = radOf(lb.deg);
      const lx = ocx + Math.cos(a) * (rx + 28);
      const ly = ocy + Math.sin(a) * (ry + 16);
      ctx.fillText(lb.text, lx, ly + 3);
    }

    // Glowing Sun at center
    const sunR = Math.max(13, Math.min(20, rx * 0.22));
    const sg = ctx.createRadialGradient(ocx, ocy, 0, ocx, ocy, sunR * 2.6);
    sg.addColorStop(0, '#FFFBEB');
    sg.addColorStop(0.35, 'rgba(251,191,36,0.95)');
    sg.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(ocx, ocy, sunR * 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Earth position on orbit
    const ea = radOf(angle);
    const ex = ocx + Math.cos(ea) * rx;
    const ey = ocy + Math.sin(ea) * ry;
    const er = Math.max(10, Math.min(14, rx * 0.14));

    // Sunlight line from Sun to Earth
    ctx.strokeStyle = 'rgba(253,230,138,0.3)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(ocx, ocy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Earth globe (day/night shading oriented toward Sun)
    const sunDir = Math.atan2(ocy - ey, ocx - ex);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 0, er, 0, Math.PI * 2);
    ctx.fill();

    // Lit hemisphere facing the Sun
    ctx.save();
    ctx.rotate(sunDir);
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, 0, er, -Math.PI / 2, Math.PI / 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Fixed tilted rotation axis (always leans to the RIGHT by `tilt` degrees — toward Polaris!)
    const tiltRad = (tilt * Math.PI) / 180;
    const ax = Math.sin(tiltRad) * (er + 9);
    const ay = -Math.cos(tiltRad) * (er + 9);
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-ax, -ay);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.fillStyle = '#FDE68A';
    ctx.font = '700 9px ui-sans-serif, system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('N', ax * 1.22, ay * 1.22 + 3);
    ctx.restore();

    // ---------- Sunlight Beam Panel: Close-Up Angle at Observer Latitude ----------
    const panelX = stacked ? 14 : orbitW + 6;
    const panelW = stacked ? w - 28 : w - panelX - 12;
    const panelY = stacked ? topPad + orbitH + 6 : topPad + 8;
    const panelH = h - panelY - 14;

    ctx.fillStyle = 'rgba(15,23,42,0.72)';
    ctx.strokeStyle = 'rgba(148,163,184,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(panelX, panelY, panelW, panelH, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(203,213,225,0.85)';
    ctx.font = '600 10px ui-sans-serif, system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(`NOON SUNLIGHT AT ${Math.round(lat)}°N`, panelX + panelW / 2, panelY + 18);

    // Flat ground patch representing observer's local horizon
    const groundY = panelY + panelH - 34;
    const groundCx = panelX + panelW * 0.5;
    const beamHalfW = Math.min(22, panelW * 0.14);
    const altRad = Math.max(8, noonAlt) * (Math.PI / 180);
    // Footprint width on the ground expands as 1 / sin(altitude)
    const footprintHalf = Math.min(panelW * 0.42, beamHalfW / Math.sin(altRad));
    const rayLen = Math.min(panelH - 64, panelW * 0.72);
    const dx = Math.cos(altRad) * rayLen;
    const dy = -Math.sin(altRad) * rayLen;

    // Sunlight beam polygon hitting the ground patch
    const beamGrad = ctx.createLinearGradient(groundCx + dx, groundY + dy, groundCx, groundY);
    beamGrad.addColorStop(0, 'rgba(251,191,36,0.45)');
    beamGrad.addColorStop(1, 'rgba(251,191,36,0.12)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(groundCx - footprintHalf, groundY);
    ctx.lineTo(groundCx + footprintHalf, groundY);
    ctx.lineTo(groundCx + footprintHalf + dx, groundY + dy);
    ctx.lineTo(groundCx - footprintHalf + dx, groundY + dy);
    ctx.closePath();
    ctx.fill();

    // Parallel ray arrows
    ctx.strokeStyle = 'rgba(253,230,138,0.8)';
    ctx.lineWidth = 1.4;
    for (const frac of [-0.6, 0, 0.6]) {
      const gx = groundCx + frac * footprintHalf;
      ctx.beginPath();
      ctx.moveTo(gx + dx * 0.85, groundY + dy * 0.85);
      ctx.lineTo(gx, groundY);
      ctx.stroke();
    }

    // Horizon line & highlighted lit ground patch
    ctx.strokeStyle = 'rgba(148,163,184,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(panelX + 14, groundY);
    ctx.lineTo(panelX + panelW - 14, groundY);
    ctx.stroke();

    ctx.strokeStyle = noonAlt >= 60 ? '#FBBF24' : noonAlt >= 35 ? '#38BDF8' : '#818CF8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(groundCx - footprintHalf, groundY);
    ctx.lineTo(groundCx + footprintHalf, groundY);
    ctx.stroke();

    // Caption below ground
    ctx.fillStyle = 'rgba(226,232,240,0.85)';
    ctx.font = '500 10px ui-monospace, monospace';
    ctx.fillText(`Declination δ = ${decl >= 0 ? '+' : ''}${decl.toFixed(1)}°`, groundCx, groundY + 18);
  });

  const season = orbitSeasonLabel(params.orbitAngle);
  const alt = noonSunAltitudeDeg(params.latitude, params.axialTilt, params.orbitAngle);
  const hrs = daylightHours(params.latitude, params.axialTilt, params.orbitAngle);
  const intensity = beamIntensityPct(params.latitude, params.axialTilt, params.orbitAngle);

  return (
    <div className="absolute inset-0">
      <canvas
        ref={canvasRef}
        className="h-full w-full touch-none"
        aria-label={`Seasons simulator showing ${season} at ${Math.round(params.latitude)} degrees north, noon Sun altitude ${alt.toFixed(1)} degrees, ${hrs.toFixed(1)} hours of daylight`}
      />
      <div className="pointer-events-none absolute left-2 top-2 flex flex-wrap gap-1.5">
        <Badge label="Season" value={season} tone="gold" />
        <Badge label="Noon Sun" value={`${alt.toFixed(1)}°`} tone="violet" />
        <Badge label="Daylight" value={`${hrs.toFixed(1)}h`} />
        <Badge label="Beam" value={`${intensity}%`} />
      </div>
    </div>
  );
}
