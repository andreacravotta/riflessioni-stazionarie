import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  AMPLITUDE,
  HarmonicInfo,
  LayerVisibility,
  REFLECTION_TIME,
  SINGLE_WINDOW_END,
  STRING_LENGTH,
  TimeMode,
  WAVE_SPEED,
  evaluateIncident,
  evaluateReflected,
  evaluateWave,
  formatIt,
  getAntinodePositions,
  getNodePositions,
} from '../physics/waveModel';

interface WaveCanvasProps {
  timeRef: React.MutableRefObject<number>;
  displayTime: number;
  mode: TimeMode;
  info: HarmonicInfo;
  layers: LayerVisibility;
  isPlaying: boolean;
  isSingleComplete: boolean;
  onToggleLayer: (key: keyof LayerVisibility) => void;
  onScrubTime: (newTime: number) => void;
  onReplay: () => void;
}

interface PlotMetrics {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  plotW: number;
  plotH: number;
  midY: number;
  ampScale: number;
}

function computeMetrics(width: number, height: number): PlotMetrics {
  const compact = width < 560;
  const padLeft = compact ? 48 : 70;
  const padRight = compact ? 38 : 60;
  const padTop = compact ? 38 : 46;
  const padBottom = compact ? 46 : 54;
  const plotW = Math.max(120, width - padLeft - padRight);
  const plotH = Math.max(120, height - padTop - padBottom);
  const midY = padTop + plotH / 2;
  // Fit ±2.38A comfortably inside plotH
  const ampScale = plotH / (2 * 2.38 * AMPLITUDE);
  return { width, height, padLeft, padRight, padTop, padBottom, plotW, plotH, midY, ampScale };
}

function drawWallClamp(
  ctx: CanvasRenderingContext2D,
  xPx: number,
  midY: number,
  side: 'left' | 'right',
  wallHeight: number,
  wallWidth: number,
  label: string,
  mismatch: boolean
) {
  const topY = midY - wallHeight / 2;
  const wallX = side === 'left' ? xPx - wallWidth : xPx;

  ctx.save();
  // Wall backdrop
  ctx.fillStyle = '#EEF1F6';
  ctx.fillRect(wallX, topY, wallWidth, wallHeight);

  // Diagonal architectural hatching
  ctx.beginPath();
  ctx.rect(wallX, topY, wallWidth, wallHeight);
  ctx.clip();
  ctx.strokeStyle = '#C9D2DE';
  ctx.lineWidth = 1;
  const step = 8;
  for (let d = -wallHeight; d < wallWidth + wallHeight; d += step) {
    ctx.beginPath();
    ctx.moveTo(wallX + d, topY);
    ctx.lineTo(wallX + d - wallHeight * 0.5, topY + wallHeight);
    ctx.stroke();
  }
  ctx.restore();

  // Inner vertical rigid face
  ctx.save();
  ctx.strokeStyle = mismatch ? '#B91C1C' : '#334155';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(xPx, topY);
  ctx.lineTo(xPx, topY + wallHeight);
  ctx.stroke();

  // Top & bottom subtle caps
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(wallX, topY);
  ctx.lineTo(wallX + wallWidth, topY);
  ctx.moveTo(wallX, topY + wallHeight);
  ctx.lineTo(wallX + wallWidth, topY + wallHeight);
  ctx.stroke();

  // Machined clamp bracket sitting on wall face
  const clampH = 26;
  const clampW = 10;
  const clampX = side === 'left' ? xPx - clampW : xPx;
  ctx.fillStyle = mismatch ? '#FEE2E2' : '#475569';
  ctx.strokeStyle = mismatch ? '#B91C1C' : '#1E293B';
  ctx.lineWidth = 1.4;
  ctx.fillRect(clampX, midY - clampH / 2, clampW, clampH);
  ctx.strokeRect(clampX, midY - clampH / 2, clampW, clampH);

  // Fixed anchor pin right on (x, 0)
  ctx.beginPath();
  ctx.arc(xPx, midY, 5.2, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = mismatch ? '#B91C1C' : '#0F172A';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(xPx, midY, 2.0, 0, Math.PI * 2);
  ctx.fillStyle = mismatch ? '#B91C1C' : '#0F172A';
  ctx.fill();

  // Position label below wall
  ctx.fillStyle = mismatch ? '#991B1B' : '#0F172A';
  ctx.font = '600 11.5px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(label, xPx, topY + wallHeight + 10);
  ctx.restore();
}

function drawVelocityArrow(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  yPx: number,
  direction: 1 | -1,
  color: string,
  text: string
) {
  const halfLen = 21;
  const startX = centerX - direction * halfLen;
  const endX = centerX + direction * halfLen;
  const head = 6.5;

  ctx.save();
  // Soft white backing pill for vector crispness over grid/curves
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(startX, yPx);
  ctx.lineTo(endX, yPx);
  ctx.stroke();

  // Shaft
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(startX, yPx);
  ctx.lineTo(endX, yPx);
  ctx.stroke();

  // Arrowhead
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(endX + direction * 2, yPx);
  ctx.lineTo(endX - direction * head, yPx - 4.2);
  ctx.lineTo(endX - direction * head, yPx + 4.2);
  ctx.closePath();
  ctx.fill();

  // Text label with white halo
  ctx.font = '600 10.5px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = direction === 1 ? 'bottom' : 'top';
  const textY = direction === 1 ? yPx - 5 : yPx + 6;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.strokeText(text, centerX, textY);
  ctx.fillStyle = color;
  ctx.fillText(text, centerX, textY);
  ctx.restore();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export const WaveCanvas: React.FC<WaveCanvasProps> = ({
  timeRef,
  displayTime,
  mode,
  info,
  layers,
  isPlaying,
  isSingleComplete,
  onToggleLayer,
  onScrubTime,
  onReplay,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef<{ width: number; height: number }>({ width: 880, height: 420 });
  const hoverXRef = useRef<number | null>(null);
  const [isHovering, setIsHovering] = useState(false);

  // Keep latest props in a ref so the 60fps canvas draw loop never tears down on slider drag
  const stateRef = useRef({ mode, info, layers, isPlaying });
  stateRef.current = { mode, info, layers, isPlaying };

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    const updateSize = () => {
      const rect = wrapper.getBoundingClientRect();
      const width = Math.max(280, Math.floor(rect.width));
      const height = Math.max(300, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      sizeRef.current = { width, height };
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(wrapper);

    let rafId = 0;

    const drawFrame = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { width, height } = sizeRef.current;
      const { mode: curMode, info: curInfo, layers: curLayers } = stateRef.current;
      const t = timeRef.current;
      const m = computeMetrics(width, height);
      const compact = width < 560;

      const xToPx = (x: number) => m.padLeft + (x / STRING_LENGTH) * m.plotW;
      const yToPx = (y: number) => m.midY - y * m.ampScale;

      // Clear stage
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);

      // Subtle superposition zone background in single-reflection mode (L/v < t < 2L/v)
      const incFront = curMode === 'single' ? Math.min(STRING_LENGTH, WAVE_SPEED * t) : STRING_LENGTH;
      const hasReflectedWave = curMode === 'continuous' || t > REFLECTION_TIME;
      const refFront =
        curMode === 'single'
          ? Math.max(0, 2 * STRING_LENGTH - WAVE_SPEED * t)
          : 0;

      if (curMode === 'single' && t > REFLECTION_TIME && refFront > 0.002) {
        const rx = xToPx(refFront);
        ctx.fillStyle = 'rgba(49, 46, 129, 0.035)';
        ctx.fillRect(rx, m.padTop, m.padLeft + m.plotW - rx, m.plotH);

        // Subtle reflected-zone label at top
        if (m.padLeft + m.plotW - rx > 108) {
          ctx.save();
          ctx.font = '500 10.5px "DM Sans", sans-serif';
          ctx.fillStyle = '#4338CA';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText('Zona di sovrapposizione', (rx + m.padLeft + m.plotW) / 2, m.padTop + 6);
          ctx.restore();
        }
      }

      // Scientific coordinate grid
      ctx.save();
      const yTicks = [2, 1, -1, -2];
      for (const yt of yTicks) {
        const py = yToPx(yt * AMPLITUDE);
        ctx.strokeStyle = Math.abs(yt) === 2 ? '#E4E9F0' : '#EDF1F6';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(m.padLeft, py);
        ctx.lineTo(m.padLeft + m.plotW, py);
        ctx.stroke();

        // Amplitude tick labels on the left margin
        ctx.fillStyle = Math.abs(yt) === 2 ? '#475569' : '#64748B';
        ctx.font = '500 10.5px "IBM Plex Mono", monospace';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        const sign = yt > 0 ? '+' : '−';
        const mag = Math.abs(yt) === 1 ? 'A' : '2A';
        ctx.fillText(`${sign}${mag}`, m.padLeft - (compact ? 16 : 24), py);
      }

      // Vertical reference grid (L/4, L/2, 3L/4)
      const xFracs = [
        { frac: 0.25, label: 'L/4' },
        { frac: 0.5, label: 'L/2' },
        { frac: 0.75, label: '3L/4' },
      ];
      for (const xf of xFracs) {
        const px = m.padLeft + xf.frac * m.plotW;
        ctx.strokeStyle = '#EEF2F6';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, m.padTop);
        ctx.lineTo(px, m.padTop + m.plotH);
        ctx.stroke();

        // Bottom axis fractional label
        ctx.fillStyle = '#64748B';
        ctx.font = '500 10.5px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(xf.label, px, m.padTop + m.plotH + 10);
      }

      // Fine frame border top & bottom of plot area
      ctx.strokeStyle = '#E5EAF0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(m.padLeft, m.padTop);
      ctx.lineTo(m.padLeft + m.plotW, m.padTop);
      ctx.moveTo(m.padLeft, m.padTop + m.plotH);
      ctx.lineTo(m.padLeft + m.plotW, m.padTop + m.plotH);
      ctx.stroke();
      ctx.restore();

      // Central dashed equilibrium axis (y = 0)
      ctx.save();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(m.padLeft, m.midY);
      ctx.lineTo(m.padLeft + m.plotW, m.midY);
      ctx.stroke();
      ctx.setLineDash([]);
      // Subtle y = 0 label
      ctx.fillStyle = '#475569';
      ctx.font = '600 10.5px "IBM Plex Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('0', m.padLeft - (compact ? 16 : 24), m.midY);
      ctx.restore();

      // Standing-wave envelope & light antinode indicators (only when in resonance & visible)
      if (curLayers.nodesAntinodes && curInfo.isResonant && curInfo.harmonicN !== null) {
        const n = curInfo.harmonicN;
        const envSamples = Math.max(180, Math.round(m.plotW / 2));

        // Upper & lower ±2A |sin(k(x-L))| envelope
        ctx.save();
        ctx.strokeStyle = 'rgba(49, 46, 129, 0.16)';
        ctx.lineWidth = 1.15;
        ctx.setLineDash([3, 4]);
        for (const sign of [1, -1]) {
          ctx.beginPath();
          for (let i = 0; i <= envSamples; i++) {
            const x = (i / envSamples) * STRING_LENGTH;
            const env = sign * 2 * AMPLITUDE * Math.abs(Math.sin(curInfo.k * (x - STRING_LENGTH)));
            const px = xToPx(x);
            const py = yToPx(env);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.setLineDash([]);

        // Antinodes (ventri)
        const antinodes = getAntinodePositions(n);
        antinodes.forEach((ax, idx) => {
          const px = xToPx(ax);
          const overlapped = curMode === 'continuous' || (hasReflectedWave && ax >= refFront);
          const alpha = overlapped ? 0.42 : 0.18;
          const topPy = yToPx(2 * AMPLITUDE);
          const botPy = yToPx(-2 * AMPLITUDE);

          ctx.strokeStyle = `rgba(67, 56, 202, ${alpha})`;
          ctx.lineWidth = 1.25;
          ctx.setLineDash([2, 3]);
          ctx.beginPath();
          ctx.moveTo(px, topPy + 6);
          ctx.lineTo(px, botPy - 6);
          ctx.stroke();
          ctx.setLineDash([]);

          // Tiny vertical double-arrow chevrons at +2A and -2A
          ctx.fillStyle = `rgba(67, 56, 202, ${overlapped ? 0.65 : 0.3})`;
          // Up chevron
          ctx.beginPath();
          ctx.moveTo(px, topPy + 1);
          ctx.lineTo(px - 3.5, topPy + 7);
          ctx.lineTo(px + 3.5, topPy + 7);
          ctx.closePath();
          ctx.fill();
          // Down chevron
          ctx.beginPath();
          ctx.moveTo(px, botPy - 1);
          ctx.lineTo(px - 3.5, botPy - 7);
          ctx.lineTo(px + 3.5, botPy - 7);
          ctx.closePath();
          ctx.fill();

          // Clean 'V' indicator above +2A
          ctx.font = '600 10px "IBM Plex Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillStyle = `rgba(49, 46, 129, ${overlapped ? 0.85 : 0.42})`;
          ctx.fillText(n <= 5 ? `V${idx + 1}` : 'V', px, topPy - 3);
        });
        ctx.restore();
      }

      // Single-reflection moving wavefront hairlines
      if (curMode === 'single' && t > 0.005 && incFront < STRING_LENGTH - 0.002) {
        const fx = xToPx(incFront);
        ctx.save();
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.30)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(fx, m.padTop + 18);
        ctx.lineTo(fx, m.padTop + m.plotH);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '500 10px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#1D4ED8';
        ctx.textAlign = fx > m.padLeft + m.plotW - 55 ? 'right' : 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('x = v·t', fx, m.padTop + 4);
        ctx.restore();
      }

      if (curMode === 'single' && t > REFLECTION_TIME && refFront > 0.004) {
        const rx = xToPx(refFront);
        ctx.save();
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.34)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(rx, m.padTop + 18);
        ctx.lineTo(rx, m.padTop + m.plotH);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '500 10px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#B91C1C';
        ctx.textAlign = rx < m.padLeft + 55 ? 'left' : 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('x = 2L−v·t', rx, m.padTop + 4);
        ctx.restore();
      }

      const samples = Math.max(360, Math.round(m.plotW * 1.25));

      // 1. Incident wave y1(x, t) — thin dashed blue line
      if (curLayers.incident && (curMode === 'continuous' || t > 0.0005)) {
        ctx.save();
        ctx.strokeStyle = '#2563EB';
        ctx.lineWidth = 2.0;
        ctx.setLineDash([8, 5]);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();

        const maxX = curMode === 'single' ? incFront : STRING_LENGTH;
        const count = Math.max(2, Math.round((maxX / STRING_LENGTH) * samples));
        for (let i = 0; i <= count; i++) {
          const x = (i / count) * maxX;
          const y1 = AMPLITUDE * Math.sin(curInfo.k * x - curInfo.omega * t);
          const px = xToPx(x);
          const py = yToPx(y1);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Wavefront marker dot in single-reflection mode before reaching x = L
        if (curMode === 'single' && incFront < STRING_LENGTH - 0.002) {
          ctx.beginPath();
          ctx.arc(xToPx(incFront), m.midY, 4.2, 0, Math.PI * 2);
          ctx.fillStyle = '#2563EB';
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
        }

        // Directional velocity arrow for y1 (moving right →)
        const arrowSpan = curMode === 'single' ? incFront : STRING_LENGTH;
        if (arrowSpan > STRING_LENGTH * 0.14) {
          const margin = STRING_LENGTH * 0.08;
          const rawX =
            curMode === 'single' && incFront < STRING_LENGTH
              ? Math.max(margin, incFront - STRING_LENGTH * 0.1)
              : ((t * WAVE_SPEED * 0.45 + STRING_LENGTH * 0.22) % (STRING_LENGTH - 2 * margin)) +
                margin;
          const yAtArrow = AMPLITUDE * Math.sin(curInfo.k * rawX - curInfo.omega * t);
          const arrowYPx = yToPx(Math.max(yAtArrow, 0.35 * AMPLITUDE)) - 16;
          drawVelocityArrow(
            ctx,
            xToPx(rawX),
            Math.max(m.padTop + 26, arrowYPx),
            1,
            '#2563EB',
            'y₁ · +v'
          );
        }
        ctx.restore();
      }

      // 2. Reflected wave y2(x, t) — thin dashed red line
      if (curLayers.reflected && hasReflectedWave) {
        ctx.save();
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 2.0;
        ctx.setLineDash([8, 5]);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();

        const minX = curMode === 'single' ? refFront : 0;
        const spanX = STRING_LENGTH - minX;
        const count = Math.max(2, Math.round((spanX / STRING_LENGTH) * samples));
        for (let i = 0; i <= count; i++) {
          const x = minX + (i / count) * spanX;
          const y2 = -AMPLITUDE * Math.sin(curInfo.k * (2 * STRING_LENGTH - x) - curInfo.omega * t);
          const px = xToPx(x);
          const py = yToPx(y2);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Wavefront marker dot in single-reflection mode before reaching x = 0
        if (curMode === 'single' && refFront > 0.002) {
          ctx.beginPath();
          ctx.arc(xToPx(refFront), m.midY, 4.2, 0, Math.PI * 2);
          ctx.fillStyle = '#DC2626';
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
        }

        // Directional velocity arrow for y2 (moving left ←)
        if (spanX > STRING_LENGTH * 0.14) {
          const margin = STRING_LENGTH * 0.08;
          const rawX =
            curMode === 'single' && refFront > 0.002
              ? Math.min(STRING_LENGTH - margin, refFront + STRING_LENGTH * 0.1)
              : STRING_LENGTH -
                margin -
                ((t * WAVE_SPEED * 0.45 + STRING_LENGTH * 0.22) % (STRING_LENGTH - 2 * margin));
          const yAtArrow =
            -AMPLITUDE * Math.sin(curInfo.k * (2 * STRING_LENGTH - rawX) - curInfo.omega * t);
          const arrowYPx = yToPx(Math.min(yAtArrow, -0.35 * AMPLITUDE)) + 16;
          drawVelocityArrow(
            ctx,
            xToPx(rawX),
            Math.min(m.padTop + m.plotH - 26, arrowYPx),
            -1,
            '#DC2626',
            'y₂ · −v'
          );
        }
        ctx.restore();
      }

      // 3. Resultant wave y_tot(x, t) = y1 + y2 — thick solid dark indigo-violet line
      if (curLayers.resultant) {
        const buildResultantPath = () => {
          ctx.beginPath();
          for (let i = 0; i <= samples; i++) {
            const x = (i / samples) * STRING_LENGTH;
            const inc = evaluateIncident(x, t, curInfo.k, curInfo.omega, curMode);
            const ref = evaluateReflected(x, t, curInfo.k, curInfo.omega, curMode);
            const yTot = inc.value + ref.value;
            const px = xToPx(x);
            const py = yToPx(yTot);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
        };

        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        // Crisp subtle halo so resultant reads vividly across dashed components
        ctx.strokeStyle = 'rgba(67, 56, 202, 0.16)';
        ctx.lineWidth = 7.5;
        buildResultantPath();
        ctx.stroke();

        // Main string curve (deep violet-ink)
        ctx.strokeStyle = '#2E1065';
        ctx.lineWidth = 3.4;
        buildResultantPath();
        ctx.stroke();
        ctx.restore();
      }

      // Reflection flash ring at x = L right after t = L/v in single reflection mode
      if (curMode === 'single' && t >= REFLECTION_TIME && t <= REFLECTION_TIME + 0.85) {
        const progress = (t - REFLECTION_TIME) / 0.85;
        const alpha = Math.max(0, 1 - progress);
        const rx = xToPx(STRING_LENGTH);

        ctx.save();
        ctx.strokeStyle = `rgba(220, 38, 38, ${alpha * 0.7})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rx, m.midY, 8 + progress * 34, 0, Math.PI * 2);
        ctx.stroke();

        // Phase inversion callout tag
        const tagText = 'Riflessione · Δφ = π';
        ctx.font = '600 10.5px "DM Sans", sans-serif';
        const tw = ctx.measureText(tagText).width + 14;
        const bx = rx - tw - 12;
        const by = m.midY - 38;
        ctx.globalAlpha = Math.min(1, alpha * 1.4);
        ctx.fillStyle = '#FEF2F2';
        ctx.strokeStyle = '#FCA5A5';
        ctx.lineWidth = 1;
        drawRoundedRect(ctx, bx, by, tw, 22, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#991B1B';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tagText, bx + tw / 2, by + 11);
        ctx.restore();
      }

      // Fixed Nodes (N) directly on y = 0 axis when in resonance
      if (curLayers.nodesAntinodes && curInfo.isResonant && curInfo.harmonicN !== null) {
        const nodes = getNodePositions(curInfo.harmonicN);
        ctx.save();
        nodes.forEach((nx, idx) => {
          const isBoundary = idx === 0 || idx === nodes.length - 1;
          if (isBoundary) return; // Boundary nodes sit inside the rigid clamps
          const px = xToPx(nx);
          const overlapped = curMode === 'continuous' || (hasReflectedWave && nx >= refFront);

          // Outer contrast ring
          ctx.beginPath();
          ctx.arc(px, m.midY, 6.2, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = overlapped ? '#047857' : 'rgba(4, 120, 87, 0.4)';
          ctx.stroke();

          // Inner core dot
          ctx.beginPath();
          ctx.arc(px, m.midY, 2.7, 0, Math.PI * 2);
          ctx.fillStyle = overlapped ? '#047857' : 'rgba(4, 120, 87, 0.4)';
          ctx.fill();

          // Micro label 'N' below axis
          ctx.font = '600 10px "IBM Plex Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.strokeStyle = 'rgba(255,255,255,0.92)';
          ctx.lineWidth = 3;
          ctx.strokeText(`N${idx}`, px, m.midY + 9);
          ctx.fillStyle = overlapped ? '#065F46' : 'rgba(6, 95, 70, 0.5)';
          ctx.fillText(`N${idx}`, px, m.midY + 9);
        });
        ctx.restore();
      }

      // Determine whether to flag x = 0 fixed-constraint incompatibility
      const showLeftMismatch =
        !curInfo.isResonant &&
        (curMode === 'continuous' || t >= SINGLE_WINDOW_END - 0.02);

      // Draw rigid machined clamps at x = 0 and x = L
      const wallH = Math.min(m.plotH, 168);
      const wallW = compact ? 12 : 16;
      drawWallClamp(ctx, xToPx(0), m.midY, 'left', wallH, wallW, 'x = 0', showLeftMismatch);
      drawWallClamp(ctx, xToPx(STRING_LENGTH), m.midY, 'right', wallH, wallW, 'x = L', false);

      // Highlight source driving point during single-reflection transient (0 < t < 2L/v)
      if (curMode === 'single' && t > 0.005 && t < SINGLE_WINDOW_END - 0.02 && curLayers.resultant) {
        const y0 = evaluateWave(0, t, curInfo, curMode).yTot;
        const p0x = xToPx(0);
        const p0y = yToPx(y0);
        ctx.save();
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(p0x, m.midY);
        ctx.lineTo(p0x, p0y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(p0x, p0y, 4.4, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#2563EB';
        ctx.stroke();
        ctx.restore();
      }

      // Highlight off-resonance incompatibility bracket & live displacement at x = 0
      if (showLeftMismatch) {
        const p0x = xToPx(0);
        const envTop = yToPx(curInfo.leftBoundaryMaxAmp);
        const envBot = yToPx(-curInfo.leftBoundaryMaxAmp);
        const y0 = evaluateWave(0, t, curInfo, curMode).yTot;
        const p0y = yToPx(y0);

        ctx.save();
        // Faint red envelope bar ±2A|sin(kL)| at x = 0
        ctx.strokeStyle = 'rgba(185, 28, 28, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.moveTo(p0x + 8, envTop);
        ctx.lineTo(p0x + 8, envBot);
        ctx.stroke();
        ctx.setLineDash([]);
        // End caps
        ctx.beginPath();
        ctx.moveTo(p0x + 4, envTop);
        ctx.lineTo(p0x + 12, envTop);
        ctx.moveTo(p0x + 4, envBot);
        ctx.lineTo(p0x + 12, envBot);
        ctx.stroke();

        // Live solid red gap between fixed pin (0,0) and y_tot(0,t)
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(p0x, m.midY);
        ctx.lineTo(p0x, p0y);
        ctx.stroke();

        // Hollow red dot on actual y_tot(0,t)
        ctx.beginPath();
        ctx.arc(p0x, p0y, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = '#FEF2F2';
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = '#DC2626';
        ctx.stroke();

        // Clean incompatibility diagram label
        const warnText = `Δy(0) max = ${formatIt(curInfo.leftBoundaryMaxAmp, 2)} A`;
        ctx.font = '600 10.5px "IBM Plex Mono", monospace';
        const tw = ctx.measureText(warnText).width + 14;
        const bx = p0x + 16;
        const by = m.padTop + 8;
        ctx.fillStyle = '#FEF2F2';
        ctx.strokeStyle = '#F87171';
        ctx.lineWidth = 1;
        drawRoundedRect(ctx, bx, by, tw, 22, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#991B1B';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(warnText, bx + tw / 2, by + 11);
        ctx.restore();
      }

      // Interactive pointer probe: shows exact vertical algebraic sum y_tot = y1 + y2
      const hx = hoverXRef.current;
      if (hx !== null && hx >= 0 && hx <= STRING_LENGTH) {
        const px = xToPx(hx);
        const sample = evaluateWave(hx, t, curInfo, curMode);

        ctx.save();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(px, m.padTop);
        ctx.lineTo(px, m.padTop + m.plotH);
        ctx.stroke();
        ctx.setLineDash([]);

        if (curLayers.incident && sample.hasIncident) {
          ctx.beginPath();
          ctx.arc(px, yToPx(sample.y1), 4.2, 0, Math.PI * 2);
          ctx.fillStyle = '#2563EB';
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        if (curLayers.reflected && sample.hasReflected) {
          ctx.beginPath();
          ctx.arc(px, yToPx(sample.y2), 4.2, 0, Math.PI * 2);
          ctx.fillStyle = '#DC2626';
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        if (curLayers.resultant) {
          ctx.beginPath();
          ctx.arc(px, yToPx(sample.yTot), 5.2, 0, Math.PI * 2);
          ctx.fillStyle = '#2E1065';
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }

        // Floating readout card inside canvas bounds
        const boxW = 152;
        const boxH = 78;
        const preferRight = px + 14 + boxW < m.padLeft + m.plotW;
        const bx = preferRight ? px + 12 : px - boxW - 12;
        const by = m.padTop + m.plotH - boxH - 10;

        ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1;
        drawRoundedRect(ctx, bx, by, boxW, boxH, 6);
        ctx.fill();
        ctx.stroke();

        ctx.font = '600 10.5px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#334155';
        ctx.fillText(`x = ${formatIt(hx / STRING_LENGTH, 2)} L`, bx + 10, by + 8);

        ctx.font = '500 10.5px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#1D4ED8';
        ctx.fillText(`y₁   = ${sample.y1 >= 0 ? '+' : '−'}${formatIt(Math.abs(sample.y1), 2)} A`, bx + 10, by + 26);

        ctx.fillStyle = '#B91C1C';
        ctx.fillText(`y₂   = ${sample.y2 >= 0 ? '+' : '−'}${formatIt(Math.abs(sample.y2), 2)} A`, bx + 10, by + 42);

        ctx.font = '600 10.5px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#2E1065';
        ctx.fillText(`ytot = ${sample.yTot >= 0 ? '+' : '−'}${formatIt(Math.abs(sample.yTot), 2)} A`, bx + 10, by + 58);
        ctx.restore();
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [timeRef]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const m = computeMetrics(sizeRef.current.width, sizeRef.current.height);
    if (localX >= m.padLeft && localX <= m.padLeft + m.plotW) {
      hoverXRef.current = ((localX - m.padLeft) / m.plotW) * STRING_LENGTH;
      if (!isHovering) setIsHovering(true);
    } else {
      hoverXRef.current = null;
      if (isHovering) setIsHovering(false);
    }
  };

  const handlePointerLeave = () => {
    hoverXRef.current = null;
    setIsHovering(false);
  };

  const timeInLv = displayTime / REFLECTION_TIME;
  const interferencePct = Math.round(
    Math.abs(Math.cos(info.k * STRING_LENGTH - info.omega * displayTime)) * 100
  );

  return (
    <section
      aria-label="Area grafica della simulazione"
      className="bg-white border border-[#DCE2EA] rounded-xl overflow-hidden flex flex-col"
    >
      {/* Top inline interactive legend + live tabular clock */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 sm:px-5 py-3 border-b border-[#E7ECF2] bg-[#FAFBFD]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
          <button
            type="button"
            onClick={() => onToggleLayer('incident')}
            className={`inline-flex items-center gap-2 py-0.5 transition-opacity cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#3730A3] rounded ${
              layers.incident ? 'opacity-100 text-[#1E293B]' : 'opacity-40 line-through text-[#64748B]'
            }`}
            title="Mostra o nascondi onda incidente"
          >
            <svg width="24" height="10" viewBox="0 0 24 10" aria-hidden="true">
              <line x1="0" y1="5" x2="18" y2="5" stroke="#2563EB" strokeWidth="2" strokeDasharray="4 3" />
              <polygon points="24,5 17,2 17,8" fill="#2563EB" />
            </svg>
            <span className="font-medium">Incidente y₁</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleLayer('reflected')}
            className={`inline-flex items-center gap-2 py-0.5 transition-opacity cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#3730A3] rounded ${
              layers.reflected ? 'opacity-100 text-[#1E293B]' : 'opacity-40 line-through text-[#64748B]'
            }`}
            title="Mostra o nascondi onda riflessa"
          >
            <svg width="24" height="10" viewBox="0 0 24 10" aria-hidden="true">
              <polygon points="0,5 7,2 7,8" fill="#DC2626" />
              <line x1="6" y1="5" x2="24" y2="5" stroke="#DC2626" strokeWidth="2" strokeDasharray="4 3" />
            </svg>
            <span className="font-medium">Riflessa y₂</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleLayer('resultant')}
            className={`inline-flex items-center gap-2 py-0.5 transition-opacity cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#3730A3] rounded ${
              layers.resultant ? 'opacity-100 text-[#1E293B]' : 'opacity-40 line-through text-[#64748B]'
            }`}
            title="Mostra o nascondi onda risultante"
          >
            <svg width="22" height="10" viewBox="0 0 22 10" aria-hidden="true">
              <line x1="0" y1="5" x2="22" y2="5" stroke="#2E1065" strokeWidth="3.2" strokeLinecap="round" />
            </svg>
            <span className="font-medium">Risultante y_tot</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleLayer('nodesAntinodes')}
            className={`inline-flex items-center gap-2 py-0.5 transition-opacity cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#3730A3] rounded ${
              layers.nodesAntinodes && info.isResonant
                ? 'opacity-100 text-[#1E293B]'
                : layers.nodesAntinodes
                  ? 'opacity-50 text-[#64748B]'
                  : 'opacity-40 line-through text-[#64748B]'
            }`}
            title="Mostra o nascondi nodi e ventri (visibili in risonanza)"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <circle cx="7" cy="7" r="4.8" fill="#FFFFFF" stroke="#047857" strokeWidth="2" />
              <circle cx="7" cy="7" r="2" fill="#047857" />
            </svg>
            <span className="font-medium">Nodi / Ventri</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5 text-xs font-mono tabular-nums text-[#334155] whitespace-nowrap shrink-0">
          <span>
            t = <strong className="font-semibold text-[#0F172A]">{formatIt(displayTime, 2)} s</strong>
          </span>
          <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
          <span className="text-[#526071]">{formatIt(timeInLv, 2)} L/v</span>
        </div>
      </div>

      {/* Main High-DPI HTML5 Vector Canvas */}
      <div
        ref={wrapperRef}
        className="relative w-full h-[320px] sm:h-[380px] xl:h-[430px] select-none touch-pan-y"
      >
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className={`block w-full h-full ${isHovering ? 'cursor-crosshair' : 'cursor-default'}`}
          role="img"
          aria-label="Simulazione vettoriale delle onde incidente, riflessa e risultante su una corda fissata in x = 0 e x = L"
        />
        {!isHovering && (
          <div className="pointer-events-none hidden sm:block absolute bottom-2 right-3 text-[11px] text-[#64748B]">
            Passa il cursore sulla corda per misurare y₁ + y₂
          </div>
        )}
      </div>

      {/* Bottom timeline scrubber (single mode) or interference meter (continuous mode) */}
      <div className="px-4 sm:px-5 py-3 border-t border-[#E7ECF2] bg-[#FAFBFD]">
        {mode === 'single' ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-4 text-xs">
              <label htmlFor="timeline-scrubber" className="font-medium text-[#334155]">
                Linea temporale (0 ≤ t ≤ 2L/v)
              </label>
              <div className="flex items-center gap-3 shrink-0">
                {isSingleComplete ? (
                  <button
                    type="button"
                    onClick={onReplay}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#312E81] hover:text-[#1E1B4B] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Riproduci di nuovo
                  </button>
                ) : (
                  <span className="font-mono tabular-nums text-[#526071] whitespace-nowrap">
                    {Math.round((Math.min(displayTime, SINGLE_WINDOW_END) / SINGLE_WINDOW_END) * 100)}%
                  </span>
                )}
              </div>
            </div>

            <div className="relative pt-0.5">
              {/* Vertical reflection marker at exactly 50% (t = L/v) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1.5 bottom-1.5 w-[2px] -translate-x-1/2 bg-[#DC2626]/45 rounded-full"
              />
              <input
                id="timeline-scrubber"
                type="range"
                min={0}
                max={SINGLE_WINDOW_END}
                step={0.01}
                value={Math.min(displayTime, SINGLE_WINDOW_END)}
                onChange={(e) => onScrubTime(parseFloat(e.target.value))}
                className="lab-slider timeline-slider relative z-10"
              />
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#64748B]">
              <button
                type="button"
                onClick={() => onScrubTime(0)}
                className="hover:text-[#0F172A] transition-colors cursor-pointer whitespace-nowrap"
              >
                0 · Partenza
              </button>
              <button
                type="button"
                onClick={() => onScrubTime(REFLECTION_TIME)}
                className="text-[#B91C1C] hover:text-[#7F1D1D] font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                L/v ({formatIt(REFLECTION_TIME, 1)} s) · Riflessione
              </button>
              <button
                type="button"
                onClick={() => onScrubTime(SINGLE_WINDOW_END)}
                className="hover:text-[#0F172A] transition-colors cursor-pointer whitespace-nowrap"
              >
                2L/v ({formatIt(SINGLE_WINDOW_END, 1)} s) · Arrivo in x = 0
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <span className="font-medium text-[#334155] whitespace-nowrap shrink-0">
                Fattore di sovrapposizione |cos(kL − ωt)|
              </span>
              <svg
                className="flex-1 max-w-[220px] h-1.5 rounded-full overflow-hidden"
                viewBox="0 0 100 6"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <rect x="0" y="0" width="100" height="6" fill="#E2E8F0" />
                <rect x="0" y="0" width={interferencePct} height="6" fill="#312E81" />
              </svg>
              <span className="font-mono tabular-nums text-[#0F172A] font-medium w-10 text-right shrink-0">
                {formatIt(interferencePct / 100, 2)}
              </span>
            </div>
            <div className="text-[11px] text-[#64748B] whitespace-nowrap shrink-0">
              Spazio: Play/Pausa · ←/→: ±Δt · R: Reset
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
