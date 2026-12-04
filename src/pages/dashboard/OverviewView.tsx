import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowRight,
  Database,
  Dna,
  FileText,
  FlaskConical,
  Loader2,
  Microscope,
} from 'lucide-react';
import { AnimatedCounter } from '../../components/MotionPrimitives';
import { apiRequest } from '../../services/apiClient';
import { DashboardOverviewResponse } from '../../types/edna';

interface OverviewViewProps {
  onNavigate: (to: string) => void;
}

export function OverviewView({ onNavigate }: OverviewViewProps) {
  const [data, setData] = useState<DashboardOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadingDemo, setLoadingDemo] = useState(false);

  const fetchOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<DashboardOverviewResponse>('/api/dashboard/overview');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchOverview();
  }, []);

  const handleLoadDemo = async () => {
    setLoadingDemo(true);
    try {
      await apiRequest('/api/datasets/demo', { method: 'POST' });
      await fetchOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load demo dataset.');
    } finally {
      setLoadingDemo(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-sm text-rose-800">
        {error || 'Dashboard data unavailable.'}
      </div>
    );
  }

  const chartData = data.biodiversitySummary.map((m) => ({
    sample: m.isDemo ? `${m.sampleId} (DEMO)` : m.sampleId,
    shannon: m.shannonIndex,
    richness: m.speciesRichness,
  }));

  return (
    <div className="space-y-6">
      {/* Welcome & Demo Action Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Welcome back, {data.profile.fullName}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            {data.profile.institution || 'Independent eDNA Researcher'} ·{' '}
            {data.profile.researchField || 'Biodiversity & Taxonomy'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={loadingDemo}
            onClick={handleLoadDemo}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#115E3B] bg-[#EAF4EE] border border-[#115E3B]/20 rounded-lg hover:bg-[#DCEEE3] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loadingDemo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FlaskConical className="w-3.5 h-3.5" />}
            <span>Load Sample Demo Dataset (DEMO DATA)</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/dashboard/upload')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#115E3B] rounded-lg hover:bg-[#0D4A2E] transition-colors cursor-pointer"
          >
            <span>New Upload</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Overview KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 hover:border-[#115E3B]/40 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Uploaded Datasets</span>
            <Database className="w-4 h-4 text-[#115E3B]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#0B1F3A]">
            <AnimatedCounter value={data.stats.totalDatasets} />
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 hover:border-[#115E3B]/40 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Completed Analyses</span>
            <Dna className="w-4 h-4 text-[#0D9488]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#0B1F3A]">
            <AnimatedCounter value={data.stats.completedAnalyses} />
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 hover:border-[#115E3B]/40 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Identified Taxa</span>
            <Microscope className="w-4 h-4 text-[#115E3B]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#0B1F3A]">
            <AnimatedCounter value={data.stats.identifiedTaxa} />
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 hover:border-[#115E3B]/40 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Biodiversity Reports</span>
            <FileText className="w-4 h-4 text-[#0D9488]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#0B1F3A]">
            <AnimatedCounter value={data.stats.biodiversityReports} />
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 hover:border-[#115E3B]/40 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Recent Activities</span>
            <Activity className="w-4 h-4 text-[#115E3B]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#115E3B]">
            <AnimatedCounter value={data.recentAnalyses.length + data.recentDatasets.length} />
          </div>
        </div>
      </div>

      {/* Biodiversity Summary Chart + Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Biodiversity Summary Across Samples
              </h3>
              <p className="text-xs text-slate-500">
                Shannon Diversity Index (H&apos;) and Species Richness (S) per analyzed sample
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/biodiversity')}
              className="text-xs font-medium text-[#115E3B] hover:underline cursor-pointer"
            >
              Full Assessment
            </button>
          </div>

          {chartData.length === 0 ? (
            <div className="h-60 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 rounded-lg p-6">
              <p className="text-sm text-slate-600 mb-3">
                No completed biodiversity analyses yet. Upload a sequence dataset or load the labeled
                DEMO DATA estuary survey above.
              </p>
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="sample" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#115E3B' }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#059669' }} />
                  <Tooltip />
                  <Bar yAxisId="left" dataKey="shannon" name="Shannon Index (H')" fill="#115E3B" radius={[4, 4, 0, 0]} />
                  <Bar yAxisId="right" dataKey="richness" name="Species Richness (S)" fill="#34D399" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Notifications & Status */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-3">
            Workspace Notifications
          </h3>
          <div className="space-y-3 text-xs text-slate-600 flex-1">
            <div className="p-3 bg-[#F7FAF8] border border-slate-200 rounded-lg">
              <div className="font-semibold text-slate-900 mb-0.5">Scientific Integrity Policy</div>
              Real uploads run strict IUPAC/Phred QC and marker-specific database checks. Simulated
              datasets are isolated and explicitly labeled DEMO DATA.
            </div>
            {data.recentAnalyses.slice(0, 3).map((job) => (
              <div key={job.id} className="p-3 border border-slate-200 rounded-lg">
                <div className="font-semibold text-slate-900 truncate">
                  {job.isDemo ? '[DEMO DATA] ' : ''}
                  {job.datasetName || `Analysis #${job.id}`}
                </div>
                <div className="text-slate-500 mt-0.5">
                  {job.status} · {job.referenceDatabase} · {new Date(job.startedAt).toLocaleDateString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Uploads & Recent Analyses Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Recent Dataset Uploads
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/datasets')}
              className="text-xs font-medium text-[#115E3B] hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>
          {data.recentDatasets.length === 0 ? (
            <p className="text-sm text-slate-500">No datasets uploaded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentDatasets.map((ds) => (
                <div key={ds.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">
                      {ds.isDemo ? '[DEMO DATA] ' : ''}
                      {ds.datasetName}
                    </div>
                    <div className="text-xs text-slate-500 font-mono">
                      {ds.sampleId} · {ds.dnaMarker} · {ds.fileFormat.toUpperCase()}
                    </div>
                  </div>
                  <span className="text-xs font-medium text-[#115E3B] shrink-0">
                    {ds.uploadStatus}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Recent Analysis History
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/analysis')}
              className="text-xs font-medium text-[#115E3B] hover:underline cursor-pointer"
            >
              Run Analysis
            </button>
          </div>
          {data.recentAnalyses.length === 0 ? (
            <p className="text-sm text-slate-500">No analyses executed yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentAnalyses.map((job) => (
                <div key={job.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">
                      {job.isDemo ? '[DEMO DATA] ' : ''}
                      {job.datasetName || `Job #${job.id}`}
                    </div>
                    <div className="text-xs text-slate-500">
                      {job.referenceDatabase} · {job.dnaMarker || 'eDNA'}
                    </div>
                  </div>
                  <span className="text-xs font-mono text-slate-700 shrink-0">{job.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
