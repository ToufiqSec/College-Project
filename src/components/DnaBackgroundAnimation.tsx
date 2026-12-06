import React from 'react';
import { motion } from 'motion/react';
import { useTheme } from '../contexts/ThemeContext';

const BASE_PAIRS = Array.from({ length: 14 }, (_, i) => i);

export function DnaBackgroundAnimation() {
  const { preset } = useTheme();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Rotating / drifting DNA double-helix SVG */}
      <svg
        viewBox="0 0 1200 520"
        fill="none"
        className="absolute -right-20 top-0 h-full w-[900px] max-w-none opacity-25"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="dnaStrandA" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={preset.primary} />
            <stop offset="100%" stopColor={preset.secondary} />
          </linearGradient>
          <linearGradient id="dnaStrandB" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={preset.secondary} />
            <stop offset="100%" stopColor="#0B1F3A" />
          </linearGradient>
        </defs>

        {BASE_PAIRS.map((i) => {
          const x = 110 + i * 74;
          const phase = i * 0.55;
          const yTop = 260 + Math.sin(phase) * 125;
          const yBot = 260 - Math.sin(phase) * 125;
          const yTopAlt = 260 + Math.sin(phase + Math.PI) * 125;
          const yBotAlt = 260 - Math.sin(phase + Math.PI) * 125;

          return (
            <motion.g
              key={i}
              animate={{
                y: [0, -10, 0, 10, 0],
              }}
              transition={{
                duration: 6.5,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: i * 0.18,
              }}
            >
              {/* Base-pair rung */}
              <motion.line
                x1={x}
                x2={x}
                y1={yTop}
                y2={yBot}
                stroke={i % 2 === 0 ? preset.primary : preset.secondary}
                strokeWidth="2"
                strokeDasharray="4 4"
                animate={{
                  y1: [yTop, yTopAlt, yTop],
                  y2: [yBot, yBotAlt, yBot],
                  opacity: [0.35, 0.75, 0.35],
                }}
                transition={{
                  duration: 7,
                  repeat: Infinity,
                  ease: 'easeInOut',
                  delay: i * 0.15,
                }}
              />
              {/* Strand A node */}
              <motion.circle
                cx={x}
                cy={yTop}
                r="6.5"
                fill="url(#dnaStrandA)"
                animate={{
                  cy: [yTop, yTopAlt, yTop],
                  r: [6.5, 4.5, 6.5],
                }}
                transition={{
                  duration: 7,
                  repeat: Infinity,
                  ease: 'easeInOut',
                  delay: i * 0.15,
                }}
              />
              {/* Strand B node */}
              <motion.circle
                cx={x}
                cy={yBot}
                r="6.5"
                fill="url(#dnaStrandB)"
                animate={{
                  cy: [yBot, yBotAlt, yBot],
                  r: [4.5, 6.5, 4.5],
                }}
                transition={{
                  duration: 7,
                  repeat: Infinity,
                  ease: 'easeInOut',
                  delay: i * 0.15,
                }}
              />
            </motion.g>
          );
        })}
      </svg>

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
          animate={{ y: [-6, 8, -6], opacity: [0.15, 0.32, 0.15] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut', delay: nt.delay }}
        >
          {nt.label}
        </motion.span>
      ))}
    </div>
  );
}
