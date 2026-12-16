'use client';

import { useAnimatedCanvas, makeStarfield, drawStarfield } from '@/lib/useCanvas';
import { rgbString, wavelengthToRgb } from '@/lib/physics/blackbody';
import {
  EYE_PUPIL_M,
  collectingAreaM2,
  effectiveResolutionArcsec,
  isBinaryResolved,
  lightGatheringRatio,
  limitingMagnitude,
  rayleighLimitArcsec,
  wavelengthBandName,
  type OpticsParams,
} from '@/lib/physics/optics';
import { Badge } from './Badge';

const STARS = makeStarfield(72, 83);
const PHOTONS = Array.from({ length: 48 }, (_, i) => ({
  lane: ((i * 29) % 100) / 100 - 0.5, // -0.5..+0.5 across mirror width
  phase: ((i * 43) % 100) / 100,
  speed: 0.32 + ((i * 17) % 10) / 40,
}));

function bandTint(wavelengthNm: number): string {
  if (wavelengthNm >= 380 && wavelengthNm <= 750) {
    return rgbString(wavelengthToRgb(wavelengthNm));
  }
  if (wavelengthNm < 380) return '#A78BFA'; // UV violet
  return '#F97316'; // Near-IR warm amber-orange
}

function drawHexagon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function TelescopeOpticsStage({ params }: { params: OpticsParams }) {
  const canvasRef = useAnimatedCanvas((ctx, w, h, _dt, t, reducedMotion) => {
    const D = Math.max(0.05, Math.min(10, params.aperture));
    const lambda = Math.max(200, Math.min(4000, params.wavelength));
    const sep = Math.max(0.04, Math.min(2.0, params.separation));
    const seeing = Math.max(0, Math.min(2.0, params.seeing));

    const area = collectingAreaM2(D);
    const eyeX = lightGatheringRatio(D, EYE_PUPIL_M);
    const diffArc = rayleighLimitArcsec(lambda, D);
    const effArc = effectiveResolutionArcsec(lambda, D, seeing);
    const resolved = isBinaryResolved(sep, lambda, D, seeing);
    const limMag = limitingMagnitude(D);
    const tint = bandTint(lambda);

    ctx.fillStyle = '#070A14';
    ctx.fillRect(0, 0, w, h);
    drawStarfield(ctx, STARS, w, h, t, reducedMotion);

    const compact = w < 520;
    const stacked = h > w * 0.92 || w < 560;
    const topPad = compact ? 66 : 56;
    const bottomPad = 12;
    const usableH = h - topPad - bottomPad;

    // =========================================================================
    // PANEL 1: PRIMARY MIRROR LIGHT BUCKET (TOP when stacked, LEFT when wide)
    // =========================================================================
    const bucketX = 10;
    const bucketY = topPad + 4;
    const bucketW = stacked ? w - 20 : w * 0.5 - 14;
    const bucketH = stacked ? usableH * 0.46 : usableH - 8;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(bucketX, bucketY, bucketW, bucketH, 16);
    ctx.fill();
    ctx.stroke();

    const mcx = bucketX + bucketW * 0.5;
    const mcy = bucketY + bucketH * 0.54;
    const maxMirrorR = Math.min(bucketW * 0.34, bucketH * 0.34);
    // Log-scaled radius so 0.05 m -> 10 m shows clear, continuous growth
    const logFrac = (Math.log10(D) - Math.log10(0.05)) / (Math.log10(10) - Math.log10(0.05));
    const mirrorR = Math.max(12, maxMirrorR * (0.24 + 0.76 * logFrac));

    // Incoming starlight photon stream falling onto the mirror (density scales with D²)
    const activePhotons = Math.max(4, Math.min(PHOTONS.length, Math.round(6 + logFrac * (PHOTONS.length - 6))));
    for (let i = 0; i < activePhotons; i++) {
      const p = PHOTONS[i];
      const px = mcx + p.lane * mirrorR * 1.75;
      const travel = reducedMotion ? p.phase : (p.phase + t * p.speed) % 1;
      const py = bucketY + 24 + travel * (mcy - bucketY - 24);
      ctx.strokeStyle = tint;
      ctx.globalAlpha = 0.22 + 0.35 * (1 - Math.abs(p.lane));
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(px, py - 8);
      ctx.lineTo(px, py);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Primary mirror disk (gold hexagonal segments for JWST/Keck class D >= 4 m, coated silver-blue below)
    const isSegmented = D >= 4.0;
    const mirrorGrad = ctx.createRadialGradient(mcx - mirrorR * 0.3, mcy - mirrorR * 0.3, 2, mcx, mcy, mirrorR);
    if (isSegmented) {
      mirrorGrad.addColorStop(0, '#FEF08A');
      mirrorGrad.addColorStop(0.65, '#D97706');
      mirrorGrad.addColorStop(1, '#78350F');
    } else {
      mirrorGrad.addColorStop(0, '#E0F2FE');
      mirrorGrad.addColorStop(0.6, '#60A5FA');
      mirrorGrad.addColorStop(1, '#1E293B');
    }

    ctx.fillStyle = mirrorGrad;
    ctx.beginPath();
    ctx.arc(mcx, mcy, mirrorR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isSegmented ? 'rgba(253,224,71,0.85)' : 'rgba(147,197,253,0.8)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    if (isSegmented) {
      // Draw subtle hexagonal mirror tiles clipped inside the aperture
      ctx.save();
      ctx.beginPath();
      ctx.arc(mcx, mcy, mirrorR - 1, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.lineWidth = 1;
      const hexR = Math.max(8, mirrorR * 0.28);
      const dx = hexR * Math.sqrt(3);
      const dy = hexR * 1.5;
      for (let row = -3; row <= 3; row++) {
        for (let col = -3; col <= 3; col++) {
          const hx = mcx + col * dx + (row % 2 !== 0 ? dx / 2 : 0);
          const hy = mcy + row * dy;
          drawHexagon(ctx, hx, hy, hexR);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Secondary mirror spider shadow (reflectors D >= 0.15 m)
    if (D >= 0.15) {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) {
        const ang = (Math.PI / 2) * i + Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(mcx, mcy);
        ctx.lineTo(mcx + Math.cos(ang) * mirrorR, mcy + Math.sin(ang) * mirrorR);
        ctx.stroke();
      }
      ctx.fillStyle = '#0B1120';
      ctx.beginPath();
      ctx.arc(mcx, mcy, Math.max(3, mirrorR * 0.16), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#C7D2FE';
    ctx.font = '700 10px ui-sans-serif, system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(`LIGHT BUCKET · D = ${D.toFixed(2)} m`, mcx, bucketY + 17);

    ctx.fillStyle = 'rgba(203,213,225,0.88)';
    ctx.font = '500 10px ui-monospace, monospace';
    const eyeStr = eyeX >= 1e5 ? `${(eyeX / 1e6).toFixed(2)}M×` : `${Math.round(eyeX).toLocaleString()}×`;
    ctx.fillText(
      `Area ${area < 0.1 ? area.toFixed(3) : area.toFixed(2)} m² · ${eyeStr} eye · mag ${limMag.toFixed(1)}`,
      mcx,
      bucketY + bucketH - 8,
    );

    // =========================================================================
    // PANEL 2: EYEPIECE BINARY STAR AIRY DISKS (BOTTOM when stacked, RIGHT when wide)
    // =========================================================================
    const eyeX0 = stacked ? 10 : bucketX + bucketW + 8;
    const eyeY0 = stacked ? bucketY + bucketH + 8 : topPad + 4;
    const eyeW = stacked ? w - 20 : w - eyeX0 - 10;
    const eyeH = h - eyeY0 - 10;

    ctx.fillStyle = 'rgba(8, 12, 24, 0.9)';
    ctx.strokeStyle = resolved ? 'rgba(52, 211, 153, 0.55)' : 'rgba(251, 113, 133, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(eyeX0, eyeY0, eyeW, eyeH, 16);
    ctx.fill();
    ctx.stroke();

    const ecx = eyeX0 + eyeW * 0.5;
    const ecy = eyeY0 + eyeH * 0.5;
    const fovArcsec = Math.max(2.2, sep * 2.2);
    const pxPerArcsec = (Math.min(eyeW, eyeH) * 0.42) / (fovArcsec * 0.5);

    // Subtle eyepiece reticle circle
    const retR = Math.min(eyeW, eyeH) * 0.38;
    ctx.strokeStyle = 'rgba(148,163,184,0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ecx, ecy, retR, 0, Math.PI * 2);
    ctx.stroke();

    // Draw two binary stars separated by `sep` arcsec with Airy disk PSF radius ∝ effArc
    const halfSepPx = Math.min(retR * 0.65, (sep * pxPerArcsec) / 2);
    const psfRadiusPx = Math.max(4.5, Math.min(retR * 0.92, effArc * pxPerArcsec * 0.58));
    const jitter = seeing > 0.05 && !reducedMotion ? Math.sin(t * 11) * Math.min(2.2, seeing * 1.1) : 0;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(eyeX0 + 2, eyeY0 + 2, eyeW - 4, eyeH - 4, 14);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';

    for (const sign of [-1, 1]) {
      const sx = ecx + sign * halfSepPx + jitter * sign * 0.35;
      const sy = ecy + jitter * 0.25;

      // Central Airy disk / seeing halo
      const coreGrad = ctx.createRadialGradient(sx, sy, 0, sx, sy, psfRadiusPx * 1.45);
      coreGrad.addColorStop(0, '#FFFFFF');
      coreGrad.addColorStop(0.28, tint);
      coreGrad.addColorStop(0.68, seeing > 0.2 ? 'rgba(148,163,184,0.22)' : 'rgba(129,140,248,0.16)');
      coreGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, psfRadiusPx * 1.45, 0, Math.PI * 2);
      ctx.fill();

      // First Airy diffraction ring (crisp in space, washed out when atmospheric seeing dominates)
      if (seeing < diffArc * 1.4) {
        ctx.strokeStyle = tint;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(sx, sy, psfRadiusPx * 1.32, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();

    // Scale indicator & status footer
    ctx.fillStyle = resolved ? '#6EE7B7' : '#FDA4AF';
    ctx.font = '700 10px ui-sans-serif, system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(
      resolved ? `BINARY SPLIT · RESOLVED (${sep.toFixed(2)}")` : `BINARY BLENDED · UNRESOLVED (${sep.toFixed(2)}")`,
      ecx,
      eyeY0 + 17,
    );

    ctx.fillStyle = 'rgba(203,213,225,0.86)';
    ctx.font = '500 10px ui-monospace, monospace';
    ctx.fillText(
      `θ_diff ${diffArc < 0.1 ? diffArc.toFixed(3) : diffArc.toFixed(2)}" · Eff ${effArc < 0.1 ? effArc.toFixed(3) : effArc.toFixed(2)}" (${seeing <= 0.02 ? 'Space' : `Seeing ${seeing.toFixed(1)}"`})`,
      ecx,
      eyeY0 + eyeH - 8,
    );
  });

  const diffArc = rayleighLimitArcsec(params.wavelength, params.aperture);
  const effArc = effectiveResolutionArcsec(params.wavelength, params.aperture, params.seeing);
  const resolved = isBinaryResolved(params.separation, params.wavelength, params.aperture, params.seeing);
  const eyeX = lightGatheringRatio(params.aperture, EYE_PUPIL_M);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-card-line bg-[#070A14]">
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex flex-wrap items-center justify-between gap-1.5">
        <Badge
          label="Resolution"
          value={resolved ? `Resolved · ${effArc < 0.1 ? effArc.toFixed(3) : effArc.toFixed(2)}"` : `Blurred · ${effArc < 0.1 ? effArc.toFixed(3) : effArc.toFixed(2)}"`}
          tone={resolved ? 'default' : 'coral'}
        />
        <Badge
          label="Diffraction"
          value={`${diffArc < 0.1 ? diffArc.toFixed(3) : diffArc.toFixed(2)}" (${wavelengthBandName(params.wavelength)})`}
          tone="gold"
        />
        <Badge
          label="Light Power"
          value={eyeX >= 1e5 ? `${(eyeX / 1e6).toFixed(2)}M× eye` : `${Math.round(eyeX).toLocaleString()}× eye`}
          tone="violet"
        />
      </div>
    </div>
  );
}
