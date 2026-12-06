import React, { useState } from 'react';
import { ExternalLink, Globe2, MapPin } from 'lucide-react';
import { motion } from 'motion/react';
import { useTheme } from '../contexts/ThemeContext';

export interface WorldEdnaMarker {
  id: string;
  name: string;
  agency: string;
  location: string;
  region: string;
  /** SVG coordinates on 1000x500 equirectangular projection */
  x: number;
  y: number;
  url: string;
  scope: string;
}

const WORLD_EDNA_MARKERS: WorldEdnaMarker[] = [
  {
    id: 'usgs',
    name: 'USGS eDNA Science',
    agency: 'U.S. Geological Survey',
    location: 'Reston, Virginia, USA',
    region: 'North America',
    x: 285,
    y: 142,
    url: 'https://www.usgs.gov/mission-areas/ecosystems/edna',
    scope: 'Freshwater & Invasive Species Surveillance',
  },
  {
    id: 'noaa',
    name: 'NOAA Ocean DNA Explorer',
    agency: 'NOAA Omics Program',
    location: 'Silver Spring / Atlantic & Pacific, USA',
    region: 'North America / Global Oceans',
    x: 255,
    y: 162,
    url: 'https://www.oceandnaexplorer.org/',
    scope: 'Marine eDNA Surveys & Omics',
  },
  {
    id: 'obis',
    name: 'OBIS (UNESCO-IOC)',
    agency: 'Ocean Biodiversity Information System',
    location: 'Ostend, Belgium (Global)',
    region: 'Europe & Global Oceans',
    x: 508,
    y: 108,
    url: 'https://www.obis.org/',
    scope: 'Global Marine eDNA & Darwin Core',
  },
  {
    id: 'gbif',
    name: 'GBIF Global Network',
    agency: 'Global Biodiversity Information Facility',
    location: 'Copenhagen, Denmark (Global)',
    region: 'Europe & Global',
    x: 534,
    y: 94,
    url: 'https://www.gbif.org/',
    scope: 'Global Species & Metabarcoding Records',
  },
  {
    id: 'cmlre',
    name: 'CMLRE & IndOBIS',
    agency: 'Ministry of Earth Sciences, Govt. of India',
    location: 'Kochi, Kerala, India',
    region: 'Indian Ocean & South Asia',
    x: 712,
    y: 222,
    url: 'https://www.cmlre.gov.in/',
    scope: 'Marine Living Resources & IndOBIS Node',
  },
  {
    id: 'zsi-bsi',
    name: 'ZSI & BSI National Surveys',
    agency: 'MoEFCC, Govt. of India',
    location: 'Kolkata, West Bengal, India',
    region: 'South Asia',
    x: 745,
    y: 186,
    url: 'https://zsi.gov.in/',
    scope: 'Faunal & Floral DNA Barcoding Inventories',
  },
];

export function GlobalEdnaMap() {
  const { preset } = useTheme();
  const [selected, setSelected] = useState<WorldEdnaMarker>(WORLD_EDNA_MARKERS[4]);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D9488]">
            <Globe2 className="w-3.5 h-3.5" />
            <span>Interactive Worldwide eDNA Network</span>
          </div>
          <h3 className="font-display text-lg font-bold text-[#0B1F3A] mt-0.5">
            Global Government &amp; Biodiversity Monitoring Hubs
          </h3>
        </div>
        <span className="text-xs font-mono text-slate-500">
          Select a marker to inspect regional eDNA coverage
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* World Map SVG */}
        <div className="lg:col-span-8 relative rounded-xl overflow-hidden border border-slate-200 bg-[#0B1F3A]">
          <svg
            viewBox="0 0 1000 460"
            className="w-full h-auto block"
            role="img"
            aria-label="World map showing global eDNA biodiversity monitoring portals"
          >
            {/* Subtle ocean grid */}
            <defs>
              <pattern id="mapGrid" width="50" height="50" patternUnits="userSpaceOnUse">
                <path
                  d="M 50 0 L 0 0 0 50"
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.08)"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="1000" height="460" fill="url(#mapGrid)" />

            {/* Simplified clean continent silhouettes */}
            <g fill="#16355E" stroke="#285082" strokeWidth="1.2">
              {/* North America */}
              <path d="M90,75 L230,55 L325,85 L340,145 L280,195 L235,235 L195,215 L155,165 L110,120 Z" />
              {/* South America */}
              <path d="M250,245 L335,260 L370,320 L330,410 L275,435 L255,360 L235,290 Z" />
              {/* Europe */}
              <path d="M455,75 L560,60 L605,95 L575,135 L490,145 L460,115 Z" />
              {/* Africa */}
              <path d="M460,165 L565,160 L615,220 L585,330 L525,380 L480,310 L445,235 Z" />
              {/* Asia */}
              <path d="M585,65 L790,55 L890,110 L865,190 L795,225 L735,245 L670,210 L610,160 Z" />
              {/* Australia */}
              <path d="M775,295 L875,295 L895,355 L830,385 L770,350 Z" />
            </g>

            {/* Connecting arcs to Indian & Global hubs */}
            <g fill="none" stroke={preset.secondary} strokeWidth="1.2" strokeDasharray="4 4" opacity="0.45">
              <path d="M 712,222 Q 610,120 508,108" />
              <path d="M 508,108 Q 385,80 285,142" />
              <path d="M 745,186 Q 725,205 712,222" />
            </g>

            {/* Interactive Hub Pins */}
            {WORLD_EDNA_MARKERS.map((m) => {
              const isSelected = selected.id === m.id;
              return (
                <g
                  key={m.id}
                  onClick={() => setSelected(m)}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`${m.name} (${m.location})`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelected(m);
                    }
                  }}
                >
                  {isSelected && (
                    <motion.circle
                      cx={m.x}
                      cy={m.y}
                      r={14}
                      fill={preset.secondary}
                      initial={{ scale: 0.8, opacity: 0.45 }}
                      animate={{ scale: [0.9, 1.4, 0.9], opacity: [0.45, 0.15, 0.45] }}
                      transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                    />
                  )}
                  <circle
                    cx={m.x}
                    cy={m.y}
                    r={isSelected ? 7.5 : 5.5}
                    fill={isSelected ? '#34D399' : preset.secondary}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected Hub Details Card */}
        <div className="lg:col-span-4 bg-[#F8FAF9] border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#115E3B] bg-white border border-slate-200 px-2.5 py-1 rounded-full mb-3">
              <MapPin className="w-3 h-3" />
              <span>{selected.region}</span>
            </div>
            <h4 className="font-display text-base font-bold text-[#0B1F3A]">{selected.name}</h4>
            <div className="text-xs font-medium text-slate-600 mt-0.5">{selected.agency}</div>
            <div className="text-xs font-mono text-slate-500 mt-2">{selected.location}</div>
            <p className="text-xs text-slate-600 leading-relaxed mt-3 pt-3 border-t border-slate-200">
              <span className="font-semibold text-slate-800">Focus:</span> {selected.scope}
            </p>
          </div>

          <div className="mt-5 space-y-2.5">
            <a
              href={selected.url}
              target="_blank"
              rel="noopener noreferrer"
              style={{ backgroundColor: preset.primary }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white rounded-lg hover:opacity-90 transition-opacity"
            >
              <span>Open Official Portal</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <div className="flex flex-wrap gap-1.5">
              {WORLD_EDNA_MARKERS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelected(m)}
                  className={`px-2 py-1 text-[10px] font-mono rounded border transition-colors cursor-pointer ${
                    selected.id === m.id
                      ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  {m.id.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
