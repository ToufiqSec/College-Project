import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronRight } from 'lucide-react';
import { EmptySectionState } from '../../layouts/DashboardLayout';
import { apiRequest } from '../../services/apiClient';
import {
  AnalysisJobRecord,
  BiodiversityMetricsRecord,
  DatasetRecord,
  TaxonomyResultRecord,
} from '../../types/edna';

interface VisualisationsViewProps {
  onNavigate: (to: string) => void;
}

const PALETTE = ['#115E3B', '#059669', '#0D9488', '#10B981', '#334155', '#64748B'];

export function VisualisationsView({ onNavigate }: VisualisationsViewProps) {
  const [datasets, setDatasets] = useState<DatasetRecord[]>([]);
  const [analyses, setAnalyses] = useState<AnalysisJobRecord[]>([]);
  const [taxonomy, setTaxonomy] = useState<TaxonomyResultRecord[]>([]);
  const [metrics, setMetrics] = useState<BiodiversityMetricsRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [datasetFilter, setDatasetFilter] = useState('ALL');
  const [sampleFilter, setSampleFilter] = useState('ALL');
  const [locationFilter, setLocationFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [phylumFilter, setPhylumFilter] = useState('ALL');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [dsRes, taxRes, bioRes] = await Promise.all([
          apiRequest<{ datasets: DatasetRecord[] }>('/api/datasets'),
          apiRequest<{ results: TaxonomyResultRecord[]; analyses: AnalysisJobRecord[] }>(
            '/api/taxonomy'
          ),
          apiRequest<{ metrics: BiodiversityMetricsRecord[] }>('/api/biodiversity'),
        ]);
        setDatasets(dsRes.datasets);
        setAnalyses(taxRes.analyses);
        setTaxonomy(taxRes.results);
        setMetrics(bioRes.metrics);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load visualisations.');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const filteredAnalyses = useMemo(() => {
    return analyses.filter((a) => {
      const ds = datasets.find((d) => d.id === a.datasetId);
      if (!ds) return false;
      if (datasetFilter !== 'ALL' && String(ds.id) !== datasetFilter) return false;
      if (sampleFilter !== 'ALL' && ds.sampleId !== sampleFilter) return false;
      if (locationFilter !== 'ALL' && ds.sampleLocation !== locationFilter) return false;
      if (dateFilter && ds.collectionDate !== dateFilter) return false;
      return true;
    });
  }, [analyses, datasets, datasetFilter, sampleFilter, locationFilter, dateFilter]);

  const filteredAnalysisIds = useMemo(
    () => new Set(filteredAnalyses.map((a) => a.id)),
    [filteredAnalyses]
  );

  const filteredTaxonomy = useMemo(() => {
    return taxonomy.filter((t) => {
      if (!filteredAnalysisIds.has(t.analysisId)) return false;
      if (phylumFilter !== 'ALL' && t.phylum !== phylumFilter) return false;
      return true;
    });
  }, [taxonomy, filteredAnalysisIds, phylumFilter]);

  // Build hierarchical tree: Kingdom -> Phylum -> Family -> Genus -> Species
  const tree = useMemo(() => {
    const kingdoms = new Map<string, Map<string, Map<string, Set<string>>>>();
    for (const row of filteredTaxonomy) {
      if (!kingdoms.has(row.kingdom)) kingdoms.set(row.kingdom, new Map());
      const phyla = kingdoms.get(row.kingdom)!;
      if (!phyla.has(row.phylum)) phyla.set(row.phylum, new Map());
      const families = phyla.get(row.phylum)!;
      if (!families.has(row.family)) families.set(row.family, new Set());
      families.get(row.family)!.add(row.scientificName);
    }
    return kingdoms;
  }, [filteredTaxonomy]);

  if (loading) {
    return <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  if (error) {
    return (
      <div className="p-4 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-xl">
        {error}
      </div>
    );
  }

  if (analyses.length === 0) {
    return (
      <EmptySectionState
        title="No visualisations available yet"
        description="Run a DNA analysis on your datasets or load the DEMO DATA survey to explore interactive taxonomic trees and charts."
        actionLabel="Go to DNA Analysis"
        onAction={() => onNavigate('/dashboard/analysis')}
      />
    );
  }

  const uniqueSamples = Array.from(new Set(datasets.map((d) => d.sampleId)));
  const uniqueLocations = Array.from(new Set(datasets.map((d) => d.sampleLocation)));
  const uniquePhyla = Array.from(new Set(taxonomy.map((t) => t.phylum)));

  const speciesDist = filteredTaxonomy.slice(0, 12).map((t) => ({
    name: t.scientificName,
    reads: t.readCount,
    identity: t.sequenceIdentity,
  }));

  const compositionMap = new Map<string, number>();
  for (const t of filteredTaxonomy) {
    compositionMap.set(t.className, (compositionMap.get(t.className) || 0) + t.readCount);
  }
  const compositionData = Array.from(compositionMap.entries()).map(([name, value]) => ({
    name,
    value,
  }));

  const historyData = filteredAnalyses.map((a) => {
    const m = metrics.find((x) => x.analysisId === a.id);
    return {
      date: new Date(a.startedAt).toLocaleDateString(),
      job: `#${a.id}`,
      shannon: m?.shannonIndex || 0,
      richness: m?.speciesRichness || 0,
    };
  });

  return (
    <div className="space-y-6">
      {/* Multi-Criteria Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <select
          value={datasetFilter}
          onChange={(e) => setDatasetFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="ALL">All Datasets</option>
          {datasets.map((d) => (
            <option key={d.id} value={String(d.id)}>
              {d.isDemo ? '[DEMO] ' : ''}
              {d.datasetName}
            </option>
          ))}
        </select>

        <select
          value={sampleFilter}
          onChange={(e) => setSampleFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="ALL">All Sample IDs</option>
          {uniqueSamples.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="ALL">All Locations</option>
          {uniqueLocations.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-mono"
        />

        <select
          value={phylumFilter}
          onChange={(e) => setPhylumFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="ALL">All Taxonomic Groups</option>
          {uniquePhyla.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {/* 1. Taxonomic Hierarchy Tree */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
          Taxonomic Hierarchy Tree
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          Kingdom → Phylum → Family → Species / Genus Assignments
        </p>

        <div className="space-y-4">
          {tree.size === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
              No taxonomic records match the active filters.
            </div>
          ) : (
            Array.from(tree.entries()).map(([kingdom, phyla]) => (
            <div key={kingdom} className="border border-slate-200 rounded-lg p-4 bg-[#F8FAF9]">
              <div className="text-xs font-semibold text-[#115E3B] mb-2">
                Kingdom: {kingdom}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {Array.from(phyla.entries()).map(([phylum, families]) => (
                  <div key={phylum} className="bg-white border border-slate-200 rounded-lg p-3">
                    <div className="text-xs font-semibold text-slate-900 mb-1.5">
                      Phylum: {phylum}
                    </div>
                    <div className="space-y-1.5 text-xs text-slate-600">
                      {Array.from(families.entries()).map(([family, speciesSet]) => (
                        <div key={family}>
                          <div className="inline-flex items-center gap-1 font-medium text-slate-700">
                            <ChevronRight className="w-3 h-3 text-[#115E3B]" />
                            <span>{family}</span>
                          </div>
                          <ul className="pl-4 mt-0.5 space-y-0.5 italic text-slate-600">
                            {Array.from(speciesSet).map((sp) => (
                              <li key={sp}>{sp}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
          )}
        </div>
      </div>

      {/* 2 & 3. Species Distribution + Taxonomic Composition */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Species Read Distribution
          </h3>
          <p className="text-xs text-slate-500 mb-4">Relative sequence read counts per taxon</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={speciesDist} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={150}
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v: string) => (v.length > 20 ? `${v.slice(0, 18)}…` : v)}
                />
                <Tooltip />
                <Bar dataKey="reads" name="Sequence Reads" fill="#115E3B" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Taxonomic Class Composition
          </h3>
          <p className="text-xs text-slate-500 mb-4">Proportional breakdown by taxonomic class</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={compositionData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={88}
                >
                  {compositionData.map((_, i) => (
                    <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 4. Analysis History Graph */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
          Analysis History &amp; Diversity Trajectory
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          Historical Shannon diversity and species richness across completed analyses
        </p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={historyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="job" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Area
                type="monotone"
                dataKey="shannon"
                name="Shannon (H')"
                stroke="#115E3B"
                fill="#115E3B"
                fillOpacity={0.15}
              />
              <Area
                type="monotone"
                dataKey="richness"
                name="Richness (S)"
                stroke="#0D9488"
                fill="#0D9488"
                fillOpacity={0.1}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
