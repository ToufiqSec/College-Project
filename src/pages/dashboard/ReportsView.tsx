import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Loader2, Sparkles, Trash2 } from 'lucide-react';
import { EmptySectionState } from '../../layouts/DashboardLayout';
import { apiRequest } from '../../services/apiClient';
import {
  exportTaxonomyToCsv,
  generateScientificPdfReport,
} from '../../services/reportExportService';
import {
  AnalysisJobRecord,
  BiodiversityMetricsRecord,
  DatasetRecord,
  ReportRecord,
  TaxonomyResultRecord,
} from '../../types/edna';

interface ReportsViewProps {
  onNavigate: (to: string) => void;
}

export function ReportsView({ onNavigate }: ReportsViewProps) {
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [analyses, setAnalyses] = useState<AnalysisJobRecord[]>([]);
  const [selectedAnalysisId, setSelectedAnalysisId] = useState<string>('');
  const [reportName, setReportName] = useState('');
  const [includeAi, setIncludeAi] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [busyReportId, setBusyReportId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [repRes, anRes] = await Promise.all([
        apiRequest<{ reports: ReportRecord[] }>('/api/reports'),
        apiRequest<{ analyses: AnalysisJobRecord[] }>('/api/analyses'),
      ]);
      setReports(repRes.reports);
      setAnalyses(anRes.analyses);
      if (anRes.analyses.length > 0 && !selectedAnalysisId) {
        setSelectedAnalysisId(String(anRes.analyses[0].id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAnalysisId) return;
    setGenerating(true);
    setError(null);
    try {
      const res = await apiRequest<{ report: ReportRecord }>('/api/reports/generate', {
        method: 'POST',
        body: JSON.stringify({
          analysisId: Number(selectedAnalysisId),
          reportName: reportName.trim() || undefined,
          includeAiInterpretation: includeAi,
        }),
      });
      setReports((prev) => [res.report, ...prev]);
      setReportName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate scientific report.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadPdf = async (rep: ReportRecord) => {
    setBusyReportId(rep.id);
    setError(null);
    try {
      const details = await apiRequest<{
        analysisJob: AnalysisJobRecord;
        dataset: DatasetRecord | null;
        taxonomy: TaxonomyResultRecord[];
        biodiversity: BiodiversityMetricsRecord | null;
      }>(`/api/analyses/${rep.analysisId}/details`);

      generateScientificPdfReport({
        reportTitle: rep.reportName,
        dataset: details.dataset,
        analysisJob: details.analysisJob,
        biodiversity: details.biodiversity,
        taxonomy: details.taxonomy,
        aiInterpretation: rep.aiInterpretation || details.analysisJob.aiSummary,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export PDF report.');
    } finally {
      setBusyReportId(null);
    }
  };

  const handleDownloadCsv = async (rep: ReportRecord) => {
    setBusyReportId(rep.id);
    setError(null);
    try {
      const details = await apiRequest<{ taxonomy: TaxonomyResultRecord[] }>(
        `/api/analyses/${rep.analysisId}/details`
      );
      exportTaxonomyToCsv(details.taxonomy, `${rep.reportName.replace(/\s+/g, '_')}.csv`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export CSV.');
    } finally {
      setBusyReportId(null);
    }
  };

  const handleDelete = async (id: number) => {
    setBusyReportId(id);
    setError(null);
    try {
      await apiRequest(`/api/reports/${id}`, { method: 'DELETE' });
      setReports((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete report.');
    } finally {
      setBusyReportId(null);
    }
  };

  if (loading) {
    return <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      {/* Generator Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="font-display text-lg font-bold text-slate-900 mb-1">
          Scientific Report Generator
        </h2>
        <p className="text-sm text-slate-600 mb-5">
          Compile sample metadata, DNA marker diagnostics, taxonomic tables, biodiversity metrics,
          and grounded Gemini AI ecological interpretation into downloadable PDF and CSV reports.
        </p>

        {error && (
          <div className="mb-4 p-3 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
            {error}
          </div>
        )}

        {!error && analyses.length === 0 ? (
          <EmptySectionState
            title="No completed analyses to report"
            description="Run an analysis first to generate a structured biodiversity report."
            actionLabel="Go to DNA Analysis"
            onAction={() => onNavigate('/dashboard/analysis')}
          />
        ) : analyses.length > 0 ? (
          <form onSubmit={handleGenerate} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Source Analysis Job
                </label>
                <select
                  value={selectedAnalysisId}
                  onChange={(e) => setSelectedAnalysisId(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {analyses.map((a) => (
                    <option key={a.id} value={String(a.id)}>
                      {a.isDemo ? '[DEMO DATA] ' : ''}
                      {a.datasetName || `Job #${a.id}`} · {a.dnaMarker} ({a.referenceDatabase})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Report Title (Optional)
                </label>
                <input
                  type="text"
                  value={reportName}
                  onChange={(e) => setReportName(e.target.value)}
                  placeholder="Estuary Biodiversity Assessment Report"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeAi}
                onChange={(e) => setIncludeAi(e.target.checked)}
                className="rounded border-slate-300 text-[#115E3B]"
              />
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#115E3B]" />
                Include Gemini AI scientific interpretation (strictly grounded in analysis results)
              </span>
            </label>

            <div>
              <button
                type="submit"
                disabled={generating}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#115E3B] rounded-lg hover:bg-[#0D4A2E] disabled:opacity-60 cursor-pointer"
              >
                {generating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileText className="w-4 h-4" />
                )}
                <span>{generating ? 'Compiling Report...' : 'Generate Scientific Report'}</span>
              </button>
            </div>
          </form>
        ) : null}
      </div>

      {/* Saved Reports List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Generated Reports ({reports.length})
          </h3>
        </div>
        {reports.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No scientific reports generated yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="font-medium text-slate-900">
                    {rep.isDemo && (
                      <span className="font-mono text-xs font-bold text-amber-800 mr-1.5">
                        [DEMO DATA]
                      </span>
                    )}
                    {rep.reportName}
                  </div>
                  <div className="text-xs text-slate-500 font-mono mt-0.5">
                    Analysis #{rep.analysisId} · Created {new Date(rep.createdAt).toLocaleString()}
                  </div>
                  {rep.aiInterpretation && (
                    <p className="text-xs text-slate-600 mt-2 line-clamp-2">
                      {rep.aiInterpretation}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyReportId === rep.id}
                    onClick={() => void handleDownloadPdf(rep)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#115E3B] rounded-lg hover:bg-[#0D4A2E] disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyReportId === rep.id}
                    onClick={() => void handleDownloadCsv(rep)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyReportId === rep.id}
                    onClick={() => void handleDelete(rep.id)}
                    className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg disabled:opacity-50 cursor-pointer"
                    title="Delete report"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
