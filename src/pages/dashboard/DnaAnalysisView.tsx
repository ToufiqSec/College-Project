import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Dna, Loader2, Sparkles } from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import {
  AnalysisJobRecord,
  BiodiversityMetricsRecord,
  DatasetRecord,
  DnaSequenceRecord,
  ReferenceDatabaseName,
  TaxonomyResultRecord,
} from '../../types/edna';

interface DnaAnalysisViewProps {
  onNavigate: (to: string) => void;
}

const MARKER_RECOMMENDATIONS: Record<string, ReferenceDatabaseName[]> = {
  '16S': ['SILVA', 'NCBI GenBank', 'NCBI BLAST'],
  '18S': ['SILVA', 'NCBI GenBank', 'NCBI BLAST'],
  COI: ['BOLD Systems', 'NCBI GenBank', 'NCBI BLAST'],
  ITS: ['UNITE', 'NCBI GenBank', 'NCBI BLAST'],
  Other: ['NCBI GenBank', 'NCBI BLAST', 'SILVA', 'BOLD Systems', 'UNITE'],
};

export function DnaAnalysisView({ onNavigate }: DnaAnalysisViewProps) {
  const [datasets, setDatasets] = useState<DatasetRecord[]>([]);
  const [analyses, setAnalyses] = useState<AnalysisJobRecord[]>([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState<string>('');
  const [referenceDb, setReferenceDb] = useState<ReferenceDatabaseName>('BOLD Systems');
  const [attemptLiveBlast, setAttemptLiveBlast] = useState(false);

  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  const [jobDetails, setJobDetails] = useState<{
    analysisJob: AnalysisJobRecord;
    dataset: DatasetRecord;
    taxonomy: TaxonomyResultRecord[];
    biodiversity: BiodiversityMetricsRecord | null;
    sequences: DnaSequenceRecord[];
  } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const loadData = async (preferredJobId?: number) => {
    setLoading(true);
    try {
      const [dsRes, anRes] = await Promise.all([
        apiRequest<{ datasets: DatasetRecord[] }>('/api/datasets'),
        apiRequest<{ analyses: AnalysisJobRecord[] }>('/api/analyses'),
      ]);
      setDatasets(dsRes.datasets);
      setAnalyses(anRes.analyses);
      if (dsRes.datasets.length > 0 && !selectedDatasetId) {
        let preselectedId: string | null = null;
        try {
          preselectedId = sessionStorage.getItem('edna_selected_dataset_id');
          if (preselectedId) sessionStorage.removeItem('edna_selected_dataset_id');
        } catch {
          // Ignore storage errors
        }
        const chosen =
          (preselectedId && dsRes.datasets.find((d) => String(d.id) === preselectedId)) ||
          dsRes.datasets[0];
        setSelectedDatasetId(String(chosen.id));
        const rec = MARKER_RECOMMENDATIONS[chosen.dnaMarker]?.[0] || 'NCBI GenBank';
        setReferenceDb(rec);
      }
      const targetJobId =
        preferredJobId ?? (anRes.analyses.length > 0 && !selectedJobId ? anRes.analyses[0].id : null);
      if (targetJobId) {
        await loadJobDetails(targetJobId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analysis workspace.');
    } finally {
      setLoading(false);
    }
  };

  const loadJobDetails = async (jobId: number) => {
    setSelectedJobId(jobId);
    try {
      const details = await apiRequest<{
        analysisJob: AnalysisJobRecord;
        dataset: DatasetRecord;
        taxonomy: TaxonomyResultRecord[];
        biodiversity: BiodiversityMetricsRecord | null;
        sequences: DnaSequenceRecord[];
      }>(`/api/analyses/${jobId}/details`);
      setJobDetails(details);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load job details.');
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const selectedDataset = datasets.find((d) => String(d.id) === selectedDatasetId);
  const compatibleDatabases = selectedDataset
    ? MARKER_RECOMMENDATIONS[selectedDataset.dnaMarker] || MARKER_RECOMMENDATIONS.Other
    : (['NCBI GenBank', 'NCBI BLAST', 'BOLD Systems', 'SILVA', 'UNITE'] as ReferenceDatabaseName[]);

  const handleDatasetChange = (idStr: string) => {
    setSelectedDatasetId(idStr);
    const ds = datasets.find((d) => String(d.id) === idStr);
    if (ds) {
      const rec = MARKER_RECOMMENDATIONS[ds.dnaMarker] || ['NCBI GenBank'];
      if (!rec.includes(referenceDb)) {
        setReferenceDb(rec[0]);
      }
    }
  };

  const handleRunAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDatasetId) return;
    setRunning(true);
    setError(null);
    try {
      const res = await apiRequest<{ analysisJob: AnalysisJobRecord }>('/api/analyses/run', {
        method: 'POST',
        body: JSON.stringify({
          datasetId: Number(selectedDatasetId),
          referenceDatabase: referenceDb,
          attemptLiveBlast,
        }),
      });
      await loadData(res.analysisJob.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis workflow failed.');
    } finally {
      setRunning(false);
    }
  };

  const handleGeminiInterpret = async () => {
    if (!jobDetails) return;
    setAiLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ interpretation: string }>('/api/gemini/interpret', {
        method: 'POST',
        body: JSON.stringify({ analysisId: jobDetails.analysisJob.id }),
      });
      setJobDetails({
        ...jobDetails,
        analysisJob: { ...jobDetails.analysisJob, aiSummary: res.interpretation },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI interpretation failed.');
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) {
    return <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      {/* Run New Analysis Panel */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="font-display text-lg font-bold text-slate-900 mb-1">
          DNA Sequence Quality Control &amp; Reference Alignment
        </h2>
        <p className="text-sm text-slate-600 mb-5">
          Select an uploaded dataset and a marker-compatible reference database. Sequence matches
          are never fabricated: unresolved alignments remain marked as Analysis Pending.
        </p>

        {datasets.length === 0 ? (
          <div className="p-5 bg-[#F8FAF9] border border-slate-200 rounded-lg text-sm text-slate-600 flex items-center justify-between gap-4">
            <span>Upload a sequence dataset first to initiate an analysis workflow.</span>
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/upload')}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#115E3B] rounded-lg cursor-pointer"
            >
              Upload Dataset
            </button>
          </div>
        ) : (
          <form onSubmit={handleRunAnalysis} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-5">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Target Dataset
              </label>
              <select
                value={selectedDatasetId}
                onChange={(e) => handleDatasetChange(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {datasets.map((ds) => (
                  <option key={ds.id} value={String(ds.id)}>
                    {ds.isDemo ? '[DEMO] ' : ''}
                    {ds.datasetName} ({ds.dnaMarker})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Reference Database (Marker-Filtered)
              </label>
              <select
                value={referenceDb}
                onChange={(e) => setReferenceDb(e.target.value as ReferenceDatabaseName)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {compatibleDatabases.map((dbName) => (
                  <option key={dbName} value={dbName}>
                    {dbName}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <button
                type="submit"
                disabled={running}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#115E3B] rounded-lg hover:bg-[#0D4A2E] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Dna className="w-4 h-4" />}
                <span>{running ? 'Analyzing...' : 'Run Analysis'}</span>
              </button>
            </div>

            {referenceDb.includes('NCBI') && (
              <div className="md:col-span-12">
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={attemptLiveBlast}
                    onChange={(e) => setAttemptLiveBlast(e.target.checked)}
                    className="rounded border-slate-300 text-[#115E3B]"
                  />
                  <span>
                    Attempt live NCBI BLAST (<code className="font-mono">blastn</code>) probe on
                    representative sequences (adds ~4–9s network query; queued jobs remain marked
                    Analysis Pending).
                  </span>
                </label>
              </div>
            )}
          </form>
        )}

        {error && (
          <div className="mt-4 flex items-start gap-2 p-3 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Analysis Jobs + Details Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-3">
            Analysis Jobs
          </h3>
          {analyses.length === 0 ? (
            <p className="text-sm text-slate-500">No analysis jobs executed yet.</p>
          ) : (
            <div className="space-y-2">
              {analyses.map((job) => (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => void loadJobDetails(job.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                    selectedJobId === job.id
                      ? 'bg-[#EAF4EE] border-[#115E3B]/40'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 truncate">
                      {job.isDemo ? '[DEMO DATA] ' : ''}
                      {job.datasetName || `Job #${job.id}`}
                    </span>
                    <span className="text-[11px] font-mono text-[#115E3B] shrink-0">
                      {job.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {job.referenceDatabase} · {job.dnaMarker || 'eDNA'}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-8 space-y-6">
          {jobDetails ? (
            <>
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs font-mono text-slate-500">
                      {jobDetails.analysisJob.isDemo ? 'DEMO DATA SIMULATION' : 'RESEARCH ANALYSIS'} ·
                      Job #{jobDetails.analysisJob.id}
                    </div>
                    <h3 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                      {jobDetails.dataset?.datasetName}
                    </h3>
                    <div className="text-xs text-slate-600 mt-1">
                      Sample {jobDetails.dataset?.sampleId} · {jobDetails.dataset?.dnaMarker} ·{' '}
                      {jobDetails.analysisJob.referenceDatabase}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={handleGeminiInterpret}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#115E3B] rounded-lg hover:bg-[#0D4A2E] disabled:opacity-60 cursor-pointer"
                  >
                    {aiLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>Interpret Results with Gemini AI</span>
                  </button>
                </div>

                {/* Status Pipeline Stepper */}
                <div className="grid grid-cols-5 gap-2 pt-2">
                  {(['Uploaded', 'Validating', 'Processing', 'Matching', 'Completed'] as const).map(
                    (stage, idx) => {
                      const stages = ['Uploaded', 'Validating', 'Processing', 'Matching', 'Completed'];
                      const currentIdx = stages.indexOf(jobDetails.analysisJob.status);
                      const isFailed = jobDetails.analysisJob.status === 'Failed';
                      const isDone = !isFailed && (currentIdx >= idx || jobDetails.analysisJob.status === 'Completed');
                      return (
                        <div
                          key={stage}
                          className={`p-2 rounded-lg border text-center ${
                            isFailed && idx === stages.length - 1
                              ? 'border-rose-200 bg-rose-50'
                              : isDone
                                ? 'border-[#115E3B]/30 bg-[#F7FAF8]'
                                : 'border-slate-200 bg-white opacity-60'
                          }`}
                        >
                          {isFailed && idx === stages.length - 1 ? (
                            <AlertCircle className="w-3.5 h-3.5 text-rose-600 mx-auto mb-1" />
                          ) : (
                            <CheckCircle2
                              className={`w-3.5 h-3.5 mx-auto mb-1 ${
                                isDone ? 'text-[#115E3B]' : 'text-slate-300'
                              }`}
                            />
                          )}
                          <div className="text-[11px] font-medium text-slate-700">
                            {isFailed && idx === stages.length - 1 ? 'Failed' : stage}
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>

                {jobDetails.analysisJob.errorMessage && (
                  <div className="p-3 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
                    {jobDetails.analysisJob.errorMessage}
                  </div>
                )}

                {jobDetails.analysisJob.aiSummary && (
                  <div className="p-4 bg-[#F7FAF8] border border-slate-200 rounded-lg">
                    <div className="text-xs font-semibold text-[#115E3B] mb-1.5">
                      Scientific Interpretation &amp; Methodological Notes
                    </div>
                    <div className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                      {jobDetails.analysisJob.aiSummary}
                    </div>
                  </div>
                )}
              </div>

              {/* Sequence QC Table */}
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h4 className="font-display text-base font-semibold text-slate-900 mb-3">
                  Extracted Sequence Quality Control ({jobDetails.sequences.length} sequences)
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-4">Sequence ID</th>
                        <th className="py-2 pr-4 text-right">Length (bp)</th>
                        <th className="py-2 pr-4 text-right">GC (%)</th>
                        <th className="py-2 pr-4 text-right">Phred Q</th>
                        <th className="py-2 text-right">QC Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                      {jobDetails.sequences.slice(0, 25).map((seq) => (
                        <tr key={seq.id}>
                          <td className="py-2 pr-4 text-slate-900 font-medium">
                            {seq.sequenceIdentifier}
                          </td>
                          <td className="py-2 pr-4 text-right">{seq.sequenceLength}</td>
                          <td className="py-2 pr-4 text-right">{seq.gcContent.toFixed(2)}%</td>
                          <td className="py-2 pr-4 text-right">
                            {seq.qualityMetadata?.meanPhredScore ?? 'N/A'}
                          </td>
                          <td className="py-2 text-right">
                            {seq.qualityMetadata?.qcPassed ? (
                              <span className="text-[#115E3B]">Passed</span>
                            ) : (
                              <span className="text-amber-700">Flagged</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
              Select an analysis job on the left or run a new analysis to inspect sequence quality
              and scientific interpretation.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
