import React, { useState } from 'react';
import { Palette } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { THEME_PRESETS, useTheme } from '../contexts/ThemeContext';

export function ThemeSwitcher({ showDensity = false }: { showDensity?: boolean }) {
  const { preset, setPresetId, compactMode, setCompactMode } = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Customize color theme"
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
      >
        <span
          className="w-3 h-3 rounded-full shrink-0"
          style={{ backgroundColor: preset.swatch }}
        />
        <Palette className="w-3.5 h-3.5 text-slate-500" />
        <span className="hidden sm:inline">Theme</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full mt-2 w-56 bg-white border border-slate-200 rounded-xl shadow-lg p-3 z-50 space-y-3"
          >
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Color Theme
            </div>
            <div className="space-y-1">
              {THEME_PRESETS.map((item) => {
                const active = item.id === preset.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setPresetId(item.id);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded-lg transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-100 font-semibold text-slate-900'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/10"
                        style={{
                          background: `linear-gradient(135deg, ${item.primary}, ${item.secondary})`,
                        }}
                      />
                      <span>{item.label}</span>
                    </span>
                    {active && <span className="text-[10px] text-emerald-700 font-mono">Active</span>}
                  </button>
                );
              })}
            </div>

            {showDensity && (
              <div className="pt-2 border-t border-slate-100">
                <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
                  <span>Compact Spacing</span>
                  <input
                    type="checkbox"
                    checked={compactMode}
                    onChange={(e) => setCompactMode(e.target.checked)}
                    className="rounded border-slate-300 text-[#115E3B]"
                  />
                </label>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
