import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Info } from 'lucide-react';
import { EmptySectionState } from '../../layouts/DashboardLayout';
import { apiRequest } from '../../services/apiClient';
import { BiodiversityMetricsRecord, TaxonomyResultRecord } from '../../types/edna';

interface BiodiversityViewProps {
  onNavigate: (to: string) => void;
}

const CHART_COLORS = ['#115E3B', '#059669', '#0D9488', '#34D399', '#64748B', '#0F172A'];

export function BiodiversityView({ onNavigate }: BiodiversityViewProps) {
  const [metrics, setMetrics] = useState<
    Array<BiodiversityMetricsRecord & { datasetName?: string }>
  >([]);
  const [taxonomy, setTaxonomy] = useState<TaxonomyResultRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await apiRequest<{
          metrics: Array<BiodiversityMetricsRecord & { datasetName?: string }>;
          taxonomy: TaxonomyResultRecord[];
        }>('/api/biodiversity');
        setMetrics(res.metrics);
        setTaxonomy(res.taxonomy);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load biodiversity metrics.');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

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

  if (metrics.length === 0) {
    return (
      <EmptySectionState
        title="No biodiversity metrics computed"
        description="Complete at least one DNA analysis to calculate Species Richness, Shannon Diversity, Simpson Index, and Pielou Evenness."
        actionLabel="Run Analysis"
        onAction={() => onNavigate('/dashboard/analysis')}
      />
    );
  }

  const resolvedTaxa = taxonomy.filter((t) => t.confidenceStatus !== 'Analysis Pending');
  const phylumCounts = new Map<string, number>();
  for (const t of resolvedTaxa) {
    const key = t.phylum || 'Unassigned';
    phylumCounts.set(key, (phylumCounts.get(key) || 0) + (t.readCount || 1));
  }
  const phylumData = Array.from(phylumCounts.entries()).map(([name, value]) => ({
    name,
    value,
  }));

  const sourceCounts = new Map<string, { source: string; avgShannon: number; count: number }>();
  for (const m of metrics) {
    const src = m.environmentalSource || 'Unknown';
    const cur = sourceCounts.get(src) || { source: src, avgShannon: 0, count: 0 };
    cur.avgShannon += m.shannonIndex;
    cur.count += 1;
    sourceCounts.set(src, cur);
  }
  const envComparison = Array.from(sourceCounts.values()).map((s) => ({
    source: s.source,
    avgShannon: Number((s.avgShannon / s.count).toFixed(3)),
  }));

  const sampleChartData = metrics.map((m) => ({
    sample: m.isDemo ? `${m.sampleId} (DEMO)` : m.sampleId,
    shannon: m.shannonIndex,
    simpson: m.simpsonIndex,
    pielou: m.pielouEvenness,
    richness: m.speciesRichness,
  }));

  const totalUniqueTaxa = new Set(resolvedTaxa.map((t) => t.scientificName)).size;
  const meanShannon =
    metrics.reduce((sum, m) => sum + m.shannonIndex, 0) / Math.max(1, metrics.length);
  const meanSimpson =
    metrics.reduce((sum, m) => sum + m.simpsonIndex, 0) / Math.max(1, metrics.length);
  const meanPielou =
    metrics.reduce((sum, m) => sum + m.pielouEvenness, 0) / Math.max(1, metrics.length);

  return (
    <div className="space-y-6">
      {/* Methodological Disclaimer */}
      <div className="bg-[#F2F8F4] border border-[#115E3B]/20 rounded-xl p-4 flex items-start gap-3 text-xs text-slate-700">
        <Info className="w-4 h-4 text-[#115E3B] shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-slate-900">
            Methodological Assumptions &amp; Limitations:
          </span>{' '}
          Raw eDNA sequencing read counts reflect relative amplicon proportions influenced by PCR
          primer efficiency, mitochondrial/rRNA copy number variation, shedding rates, and
          environmental DNA decay. They should not be interpreted as direct organism headcounts or
          absolute biomass without calibration curves.
        </div>
      </div>

      {/* Aggregate Indicator Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Total Detected Taxa</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {totalUniqueTaxa}
          </div>
          <div className="text-xs text-slate-500 mt-1">Distinct resolved scientific names</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Mean Shannon Index (H&apos;)</div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#115E3B] tabular-nums">
            {meanShannon.toFixed(4)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Richness + evenness entropy</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Mean Simpson Index (1 - D)</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {meanSimpson.toFixed(4)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Dominance sensitivity (0 to 1)</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Mean Pielou Evenness (J&apos;)</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {meanPielou.toFixed(4)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Relative uniformity (0 to 1)</div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Diversity Index Comparison Across Samples
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Shannon (H&apos;), Simpson (1 - D), and Pielou Evenness (J&apos;)
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sampleChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="sample" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="shannon" name="Shannon (H')" fill="#115E3B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="simpson" name="Simpson (1-D)" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pielou" name="Pielou (J')" fill="#64748B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Taxonomic Distribution (Relative Amplicon Share)
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Grouped by Phylum for resolved/demo taxonomic hits
          </p>
          {phylumData.length === 0 ? (
            <div className="h-72 flex items-center justify-center text-sm text-slate-500">
              All sequences are currently Analysis Pending.
            </div>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={phylumData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={2}
                  >
                    {phylumData.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Location & Environmental Source Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Species Richness Trend Across Samples
          </h3>
          <p className="text-xs text-slate-500 mb-4">Distinct taxa count per sample</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sampleChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="sample" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="richness"
                  name="Species Richness (S)"
                  stroke="#115E3B"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Environmental Source Comparison
          </h3>
          <p className="text-xs text-slate-500 mb-4">Mean Shannon Index by sampling medium</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={envComparison}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="source" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="avgShannon" name="Mean Shannon (H')" fill="#0D9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Per-Sample Metrics Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Sample-Level Biodiversity Ledger
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAF9] border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Sample ID</th>
                <th className="py-3 px-4">Location &amp; Source</th>
                <th className="py-3 px-4 text-right">Richness (S)</th>
                <th className="py-3 px-4 text-right">Shannon (H&apos;)</th>
                <th className="py-3 px-4 text-right">Simpson (1-D)</th>
                <th className="py-3 px-4 text-right">Pielou (J&apos;)</th>
                <th className="py-3 px-4 text-right">Total Reads</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums text-xs">
              {metrics.map((m) => (
                <tr key={m.id}>
                  <td className="py-3 px-4 font-semibold text-slate-900">
                    {m.isDemo ? '[DEMO] ' : ''}
                    {m.sampleId}
                  </td>
                  <td className="py-3 px-4 font-sans text-slate-600">
                    {m.sampleLocation} · {m.environmentalSource} ({m.dnaMarker})
                  </td>
                  <td className="py-3 px-4 text-right">{m.speciesRichness}</td>
                  <td className="py-3 px-4 text-right">{m.shannonIndex.toFixed(4)}</td>
                  <td className="py-3 px-4 text-right">{m.simpsonIndex.toFixed(4)}</td>
                  <td className="py-3 px-4 text-right">{m.pielouEvenness.toFixed(4)}</td>
                  <td className="py-3 px-4 text-right">{m.totalSequences}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
