import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { useTheme } from '../contexts/ThemeContext';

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

      // Position the double helix diagonally across the right/center background
      const centerX = w < 640 ? w * 0.55 : w * 0.68;
      const centerY = h * 0.48;
      const helixLen = Math.min(w * 0.9, 860);
      const amplitude = w < 640 ? 48 : 68;
      const tilt = -0.28; // Slight scientific diagonal tilt
      const steps = 120;
      const rungCount = 20;

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(tilt);

      const halfLen = helixLen / 2;

      // Draw back-half base-pair rungs first, then strands, then front-half nodes
      const rungs: Array<{
        x: number;
        y1: number;
        y2: number;
        depth: number;
        idx: number;
      }> = [];

      for (let i = 0; i < rungCount; i++) {
        const t = (i + 0.5) / rungCount;
        const x = -halfLen + t * helixLen;
        const angle = t * Math.PI * 4.2 + phase;
        const y1 = Math.sin(angle) * amplitude;
        const y2 = Math.sin(angle + Math.PI) * amplitude;
        const depth = Math.cos(angle);
        rungs.push({ x, y1, y2, depth, idx: i });
      }

      // 1. Base-pair rungs
      for (const r of rungs) {
        const alpha = 0.14 + Math.abs(r.depth) * 0.18;
        ctx.beginPath();
        ctx.moveTo(r.x, r.y1);
        ctx.lineTo(r.x, r.y2);
        ctx.strokeStyle = r.idx % 2 === 0 ? preset.primary : preset.secondary;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 1.6;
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
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 3;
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
      ctx.globalAlpha = 0.26;
      ctx.lineWidth = 3;
      ctx.stroke();

      // 4. Nucleotide spheres with 3D depth sizing
      for (const r of rungs) {
        const radiusA = 4.2 + r.depth * 1.8;
        const radiusB = 4.2 - r.depth * 1.8;

        ctx.beginPath();
        ctx.arc(r.x, r.y1, Math.max(2.2, radiusA), 0, Math.PI * 2);
        ctx.fillStyle = preset.primary;
        ctx.globalAlpha = r.depth >= 0 ? 0.38 : 0.18;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(r.x, r.y2, Math.max(2.2, radiusB), 0, Math.PI * 2);
        ctx.fillStyle = preset.secondary;
        ctx.globalAlpha = r.depth < 0 ? 0.38 : 0.18;
        ctx.fill();
      }

      ctx.restore();
    };

    const tick = () => {
      drawFrame();
      if (!reducedMotion) {
        phase += 0.018;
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

      {/* Subtle floating nucleotide letters (A, T, G, C) */}
      {(
        [
          { label: 'A', left: '8%', top: '16%', delay: 0 },
          { label: 'T', left: '18%', top: '72%', delay: 1.2 },
          { label: 'G', left: '44%', top: '14%', delay: 0.6 },
          { label: 'C', left: '52%', top: '76%', delay: 1.8 },
        ] as const
      ).map((nt) => (
        <motion.span
          key={nt.label}
          className="absolute font-mono text-xs font-bold tracking-widest opacity-20"
          style={{ left: nt.left, top: nt.top, color: preset.primary }}
          initial={{ y: 0, opacity: 0.2 }}
          animate={{ y: [-6, 8, -6], opacity: [0.15, 0.32, 0.15] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut', delay: nt.delay }}
        >
          {nt.label}
        </motion.span>
      ))}
    </div>
  );
}
