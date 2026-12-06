import React, { useEffect, useRef } from 'react';
import { useTheme } from '../contexts/ThemeContext';

const BASE_PAIRS: Array<[string, string]> = [
  ['A', 'T'],
  ['G', 'C'],
  ['T', 'A'],
  ['C', 'G'],
];

export function DnaBackgroundAnimation() {
  const { preset } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let phase = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const drawFrame = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w === 0 || h === 0) return;

      ctx.clearRect(0, 0, w, h);

      const isMobile = w < 640;
      const centerX = isMobile ? w * 0.55 : w * 0.68;
      const centerY = h * 0.48;
      const helixLen = Math.min(w * 0.9, 860);
      const amplitude = isMobile ? 44 : 68;
      const tilt = -0.26;
      const steps = isMobile ? 64 : 120;
      const rungCount = isMobile ? 12 : 18;

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(tilt);

      const halfLen = helixLen / 2;
      const rungs: Array<{
        x: number;
        y1: number;
        y2: number;
        depth: number;
        idx: number;
        pair: [string, string];
      }> = [];

      for (let i = 0; i < rungCount; i++) {
        const t = (i + 0.5) / rungCount;
        const x = -halfLen + t * helixLen;
        const angle = t * Math.PI * 4.2 + phase;
        const y1 = Math.sin(angle) * amplitude;
        const y2 = Math.sin(angle + Math.PI) * amplitude;
        const depth = Math.cos(angle);
        rungs.push({
          x,
          y1,
          y2,
          depth,
          idx: i,
          pair: BASE_PAIRS[i % BASE_PAIRS.length],
        });
      }

      // 1. Complementary base-pair rungs (A-T / G-C)
      for (const r of rungs) {
        const alpha = 0.14 + Math.abs(r.depth) * 0.16;
        ctx.beginPath();
        ctx.moveTo(r.x, r.y1);
        ctx.lineTo(r.x, r.y2);
        ctx.strokeStyle = r.idx % 2 === 0 ? preset.primary : preset.secondary;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // 2. Backbone Strand A
      ctx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const x = -halfLen + t * helixLen;
        const y = Math.sin(t * Math.PI * 4.2 + phase) * amplitude;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = preset.primary;
      ctx.globalAlpha = 0.26;
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // 3. Backbone Strand B
      ctx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const x = -halfLen + t * helixLen;
        const y = Math.sin(t * Math.PI * 4.2 + phase + Math.PI) * amplitude;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = preset.secondary;
      ctx.globalAlpha = 0.24;
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // 4. Nucleotide nodes & legible complementary A-T / G-C labels on desktop
      ctx.font = '600 9px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (const r of rungs) {
        const radiusA = 4 + r.depth * 1.6;
        const radiusB = 4 - r.depth * 1.6;

        ctx.beginPath();
        ctx.arc(r.x, r.y1, Math.max(2.2, radiusA), 0, Math.PI * 2);
        ctx.fillStyle = preset.primary;
        ctx.globalAlpha = r.depth >= 0 ? 0.36 : 0.16;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(r.x, r.y2, Math.max(2.2, radiusB), 0, Math.PI * 2);
        ctx.fillStyle = preset.secondary;
        ctx.globalAlpha = r.depth < 0 ? 0.36 : 0.16;
        ctx.fill();

        if (!isMobile && Math.abs(r.y1 - r.y2) > 48 && r.idx % 3 === 0) {
          ctx.globalAlpha = 0.28;
          ctx.fillStyle = '#0B1F3A';
          const offset1 = r.y1 < r.y2 ? -12 : 12;
          const offset2 = r.y1 < r.y2 ? 12 : -12;
          ctx.fillText(r.pair[0], r.x, r.y1 + offset1);
          ctx.fillText(r.pair[1], r.x, r.y2 + offset2);
        }
      }

      ctx.restore();
    };

    const tick = () => {
      drawFrame();
      if (!reducedMotion) {
        phase += 0.015;
        rafId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [preset.primary, preset.secondary]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
}
