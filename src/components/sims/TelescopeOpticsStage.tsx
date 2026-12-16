'use client';

import { useRef } from 'react';
import { useAnimatedCanvas } from '@/lib/useCanvas';
import {
  binaryIntensityAt,
  diffractionLimitArcsec,
  effectiveResolutionArcsec,
  formatArcsec,
  formatLightPower,
  lightGatheringPower,
  limitingMagnitude,
  resolutionStatus,
  wavelengthBandLabel,
  wavelengthColorRgb,
  type TelescopeOpticsParams,
} from '@/lib/physics/optics';
import { Badge } from './Badge';

interface FieldStar {
  /** Normalized polar offset inside the eyepiece (0.2..0.94). */
  r: number;
  angle: number;
  /** Apparent magnitude (7.0..23.5); fades in once limitingMagnitude exceeds this value. */
  mag: number;
  hue: 'cool' | 'warm' | 'gold' | 'white';
}

// Deterministic background star field so increasing Aperture reveals deeper faint stars
const FIELD_STARS: FieldStar[] = Array.from({ length: 56 }, (_, i) => {
  const s1 = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
  const s2 = Math.sin(i * 78.233 + 1.618) * 24634.6345;
  const s3 = Math.sin(i * 39.425 + 9.213) * 19531.1234;
  const f1 = s1 - Math.floor(s1);
  const f2 = s2 - Math.floor(s2);
  const f3 = s3 - Math.floor(s3);
  const hues: FieldStar['hue'][] = ['cool', 'warm', 'gold', 'white'];
  return {
    r: 0.24 + Math.sqrt(f1) * 0.68,
    angle: f2 * Math.PI * 2,
    mag: 7.2 + f3 * 16.5,
    hue: hues[i % hues.length],
  };
});

function fieldStarColor(hue: FieldStar['hue'], alpha: number): string {
  switch (hue) {
    case 'cool':
      return `rgba(186, 224, 255, ${alpha})`;
    case 'warm':
      return `rgba(255, 205, 175, ${alpha})`;
    case 'gold':
      return `rgba(253, 230, 138, ${alpha})`;
    default:
      return `rgba(241, 245, 249, ${alpha})`;
  }
}

export function TelescopeOpticsStage({ params }: { params: TelescopeOpticsParams }) {
  const shimmerPhase = useRef(0);

  const canvasRef = useAnimatedCanvas((ctx, w, h, dt, _t, reducedMotion) => {
    const D = Math.max(0.05, params.aperture);
    const lam = Math.max(0.38, params.wavelengthUm);
    const sep = Math.max(0.01, params.separation);
    const see = Math.max(0, params.seeing);

    if (!reducedMotion) {
      shimmerPhase.current = (shimmerPhase.current + dt * 3.4) % (Math.PI * 20);
    }

    const diff = diffractionLimitArcsec(D, lam);
    const eff = effectiveResolutionArcsec(D, lam, see);
    const status = resolutionStatus(sep, eff);
    const lgp = lightGatheringPower(D);
    const limMag = limitingMagnitude(D);
    const [cr, cg, cb] = wavelengthColorRgb(lam);

    ctx.fillStyle = '#070A14';
    ctx.fillRect(0, 0, w, h);

    const compact = w < 520;
    const stacked = h > w * 0.94 || w < 560;
    const topPad = compact ? 64 : 56;
    const bottomPad = 14;
    const usableH = h - topPad - bottomPad;

    // =========================================================================
    // EYEPIECE VIEW (TOP when stacked, LEFT when landscape)
    // =========================================================================
    const eyeAreaW = stacked ? w : w * 0.56;
    const eyeAreaH = stacked ? usableH * 0.58 : usableH;
    const cx = eyeAreaW * 0.5;
    const cy = topPad + eyeAreaH * 0.5;
    const eyeR = Math.max(54, Math.min(eyeAreaW * 0.43, eyeAreaH * 0.44));

    // Dynamic field-of-view window scales cleanly around the binary separation & blur
    const fovArcsec = Math.max(sep * 3.6, eff * 3.2, 0.12);
    const pxPerArcsec = (eyeR * 1.55) / fovArcsec;

    // Outer brass/slate eyepiece housing bezel
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, eyeR + 4, 0, Math.PI * 2);
    ctx.strokeStyle =
      status === 'resolved'
        ? 'rgba(52, 211, 153, 0.48)'
        : status === 'marginal'
          ? 'rgba(251, 191, 36, 0.5)'
          : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Clip inside circular eyepiece
    ctx.beginPath();
    ctx.arc(cx, cy, eyeR, 0, Math.PI * 2);
    ctx.clip();

    // Deep sky eyepiece backdrop (slightly warmer skyglow when seeing > 0)
    const skyGlow = Math.min(0.14, see * 0.06);
    const bgGrad = ctx.createRadialGradient(cx, cy, eyeR * 0.1, cx, cy, eyeR);
    bgGrad.addColorStop(0, `rgba(${12 + Math.round(skyGlow * 80)}, ${18 + Math.round(skyGlow * 90)}, ${36 + Math.round(skyGlow * 120)}, 1)`);
    bgGrad.addColorStop(1, '#04060D');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(cx - eyeR, cy - eyeR, eyeR * 2, eyeR * 2);

    // Subtle field stars emerging with aperture light-gathering (limiting magnitude)
    const jitterAmp = !reducedMotion && see > 0 ? Math.min(2.6, see * pxPerArcsec * 0.12) : 0;
    for (let i = 0; i < FIELD_STARS.length; i++) {
      const fs = FIELD_STARS[i];
      const vis = Math.max(0, Math.min(1, (limMag - fs.mag) / 2.2));
      if (vis <= 0.02) continue;
      const sx = cx + Math.cos(fs.angle) * fs.r * eyeR;
      const sy = cy + Math.sin(fs.angle) * fs.r * eyeR;
      const twinkle = !reducedMotion && see > 0 ? 0.78 + 0.22 * Math.sin(shimmerPhase.current * 1.3 + i * 2.1) : 1;
      const starR = 0.75 + vis * 1.45 + Math.min(1.4, see * 0.5);
      ctx.fillStyle = fieldStarColor(fs.hue, Number((vis * 0.85 * twinkle).toFixed(3)));
      ctx.beginPath();
      ctx.arc(sx, sy, starR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle reticle crosshair
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - eyeR, cy);
    ctx.lineTo(cx - eyeR * 0.22, cy);
    ctx.moveTo(cx + eyeR * 0.22, cy);
    ctx.lineTo(cx + eyeR, cy);
    ctx.moveTo(cx, cy - eyeR);
    ctx.lineTo(cx, cy - eyeR * 0.22);
    ctx.moveTo(cx, cy + eyeR * 0.22);
    ctx.lineTo(cx, cy + eyeR);
    ctx.stroke();

    // Render the two target binary stars with additive blending so overlapping blurs brighten naturally
    const halfSepPx = Math.min(eyeR * 0.52, (sep / 2) * pxPerArcsec);
    const coreRadiusPx = Math.max(4, Math.min(eyeR * 0.58, eff * 0.78 * pxPerArcsec));
    const diffDominates = diff / Math.max(0.001, eff) >= 0.45;
    const airRingRadiusPx = Math.max(coreRadiusPx * 1.35, diff * 1.42 * pxPerArcsec);

    // Brightness boost from aperture light gathering (clamped smoothly for pleasing HDR glow)
    const brightnessGain = Math.max(0.55, Math.min(1.18, 0.55 + Math.log10(Math.max(10, lgp)) * 0.11));

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) {
      const jx = jitterAmp * Math.sin(shimmerPhase.current * (side < 0 ? 1.7 : 2.1) + side);
      const jy = jitterAmp * Math.cos(shimmerPhase.current * (side < 0 ? 2.3 : 1.5) - side);
      const sx = cx + side * halfSepPx + jx;
      const sy = cy + jy;

      // Soft atmospheric / PSF halo
      const haloR = coreRadiusPx * (see > 0 ? 2.1 : 1.55);
      const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, haloR);
      halo.addColorStop(0, `rgba(255, 255, 255, ${(0.95 * brightnessGain).toFixed(3)})`);
      halo.addColorStop(0.26, `rgba(${cr}, ${cg}, ${cb}, ${(0.82 * brightnessGain).toFixed(3)})`);
      halo.addColorStop(0.62, `rgba(${cr}, ${cg}, ${cb}, ${(0.22 * brightnessGain).toFixed(3)})`);
      halo.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sx, sy, haloR, 0, Math.PI * 2);
      ctx.fill();

      // First Airy diffraction ring (crisp when diffraction-limited / in space!)
      if (diffDominates && airRingRadiusPx < eyeR * 0.9) {
        const ringAlpha = Math.min(0.45, (diff / Math.max(0.001, eff)) * 0.4 * brightnessGain);
        ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, ${ringAlpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(1, Math.min(2.6, coreRadiusPx * 0.14));
        ctx.beginPath();
        ctx.arc(sx, sy, airRingRadiusPx, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Scale bar & environment tag inside bottom of eyepiece
    const scaleBarArcsec = fovArcsec * 0.28;
    const scaleBarPx = Math.max(24, Math.min(eyeR * 0.65, scaleBarArcsec * pxPerArcsec));
    const sbY = cy + eyeR - 18;
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - scaleBarPx / 2, sbY);
    ctx.lineTo(cx + scaleBarPx / 2, sbY);
    ctx.moveTo(cx - scaleBarPx / 2, sbY - 3);
    ctx.lineTo(cx - scaleBarPx / 2, sbY + 3);
    ctx.moveTo(cx + scaleBarPx / 2, sbY - 3);
    ctx.lineTo(cx + scaleBarPx / 2, sbY + 3);
    ctx.stroke();

    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(formatArcsec(scaleBarArcsec), cx, sbY - 6);

    // Top-inside eyepiece label
    ctx.fillStyle = see === 0 ? 'rgba(129, 140, 248, 0.92)' : 'rgba(251, 191, 36, 0.85)';
    ctx.font = '700 10px ui-monospace, monospace';
    ctx.fillText(see === 0 ? 'SPACE · ZERO SEEING' : `ATMOSPHERE · ${see.toFixed(2)}″ SEEING`, cx, cy - eyeR + 18);

    ctx.restore(); // end eyepiece clip

    // =========================================================================
    // RAYLEIGH CROSS-SECTION PLOT & OPTICS METRICS (BOTTOM or RIGHT)
    // =========================================================================
    const panelX = stacked ? 16 : eyeAreaW + 10;
    const panelY = stacked ? topPad + eyeAreaH + 8 : topPad + 6;
    const panelW = stacked ? w - 32 : w - eyeAreaW - 24;
    const panelH = stacked ? usableH - eyeAreaH - 12 : usableH - 12;

    // Panel container
    ctx.fillStyle = 'rgba(15, 20, 38, 0.72)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(panelX, panelY, panelW, panelH, 16);
    ctx.fill();
    ctx.stroke();

    // 1D Brightness Profile Graph (top 54% of side panel)
    const plotPadX = 14;
    const plotTop = panelY + 24;
    const plotH = Math.max(44, panelH * (stacked ? 0.48 : 0.46));
    const plotW = Math.max(80, panelW - plotPadX * 2);
    const plotLeft = panelX + plotPadX;
    const plotBottom = plotTop + plotH;

    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 10px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('BRIGHTNESS PROFILE (RAYLEIGH TEST)', plotLeft, panelY + 15);

    // Baseline
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotLeft, plotBottom);
    ctx.lineTo(plotLeft + plotW, plotBottom);
    ctx.stroke();

    // Draw curve across [-halfSpan, +halfSpan]
    const halfSpan = Math.max(sep * 1.6, eff * 1.9, 0.06);
    const samples = 96;
    let peakVal = 0.01;
    const ys: number[] = [];
    for (let i = 0; i <= samples; i++) {
      const frac = i / samples;
      const xArc = (frac * 2 - 1) * halfSpan;
      const val = binaryIntensityAt(xArc, sep, diff, see);
      ys.push(val);
      if (val > peakVal) peakVal = val;
    }

    // Filled area under profile
    ctx.beginPath();
    ctx.moveTo(plotLeft, plotBottom);
    for (let i = 0; i <= samples; i++) {
      const px = plotLeft + (i / samples) * plotW;
      const py = plotBottom - (ys[i] / peakVal) * (plotH - 6);
      ctx.lineTo(px, py);
    }
    ctx.lineTo(plotLeft + plotW, plotBottom);
    ctx.closePath();
    const fillGrad = ctx.createLinearGradient(0, plotTop, 0, plotBottom);
    fillGrad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, 0.38)`);
    fillGrad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0.02)`);
    ctx.fillStyle = fillGrad;
    ctx.fill();

    // Curve stroke
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const px = plotLeft + (i / samples) * plotW;
      const py = plotBottom - (ys[i] / peakVal) * (plotH - 6);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle =
      status === 'resolved' ? '#34D399' : status === 'marginal' ? '#FBBF24' : `rgb(${cr}, ${cg}, ${cb})`;
    ctx.lineWidth = 2;
    ctx.stroke();

    // True star position dashed ticks
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    for (const side of [-1, 1]) {
      const frac = 0.5 + (side * (sep / 2)) / (halfSpan * 2);
      if (frac > 0.03 && frac < 0.97) {
        const tx = plotLeft + frac * plotW;
        ctx.beginPath();
        ctx.moveTo(tx, plotTop);
        ctx.lineTo(tx, plotBottom);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Metrics summary below plot
    const infoY = plotBottom + 16;
    const colMid = plotLeft + plotW * 0.52;
    ctx.textAlign = 'left';

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.fillText('DIFFRACTION (1.22λ/D)', plotLeft, infoY);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '700 12px ui-monospace, monospace';
    ctx.fillText(formatArcsec(diff), plotLeft, infoY + 15);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.fillText('EFFECTIVE BLUR', colMid, infoY);
    ctx.fillStyle = see > diff * 1.4 ? '#FBBF24' : '#34D399';
    ctx.font = '700 12px ui-monospace, monospace';
    ctx.fillText(formatArcsec(eff), colMid, infoY + 15);

    if (panelH > 155) {
      const row2Y = infoY + 34;
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 10px ui-monospace, monospace';
      ctx.fillText('LIGHT VS EYE (D²)', plotLeft, row2Y);
      ctx.fillStyle = '#FDE68A';
      ctx.font = '700 12px ui-monospace, monospace';
      ctx.fillText(`${formatLightPower(lgp)} · mag ${limMag.toFixed(1)}`, plotLeft, row2Y + 15);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 10px ui-monospace, monospace';
      ctx.fillText('BAND', colMid, row2Y);
      ctx.fillStyle = `rgb(${cr}, ${cg}, ${cb})`;
      ctx.font = '700 11px ui-monospace, monospace';
      ctx.fillText(wavelengthBandLabel(lam), colMid, row2Y + 15);
    }
  });

  const diff = diffractionLimitArcsec(params.aperture, params.wavelengthUm);
  const eff = effectiveResolutionArcsec(params.aperture, params.wavelengthUm, params.seeing);
  const status = resolutionStatus(params.separation, eff);
  const lgp = lightGatheringPower(params.aperture);

  const badgeTone = status === 'resolved' ? 'default' : status === 'marginal' ? 'gold' : 'coral';
  const badgeText =
    status === 'resolved' ? 'Resolved' : status === 'marginal' ? 'Rayleigh Limit' : 'Blended';

  return (
    <div className="relative h-full w-full">
      <canvas
        ref={canvasRef}
        className="h-full w-full"
        role="img"
        aria-label={`Telescope optics eyepiece view: ${params.aperture.toFixed(2)} m mirror at ${params.wavelengthUm.toFixed(2)} micrometers, binary pair ${badgeText.toLowerCase()}.`}
      />
      <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
        <Badge label="Status" value={badgeText} tone={badgeTone} />
        <Badge label="Light" value={formatLightPower(lgp)} tone="gold" />
        <Badge label="Blur θ" value={formatArcsec(eff)} tone={params.seeing > diff * 1.4 ? 'coral' : 'violet'} />
      </div>
    </div>
  );
}
