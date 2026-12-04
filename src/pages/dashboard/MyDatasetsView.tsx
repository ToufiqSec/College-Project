import React, { useEffect, useState } from 'react';
import { Download, FlaskConical, Play, Search, Trash2 } from 'lucide-react';
import { EmptySectionState } from '../../layouts/DashboardLayout';
import { apiRequest, downloadAuthenticatedBlob } from '../../services/apiClient';
import { DatasetRecord } from '../../types/edna';

interface MyDatasetsViewProps {
  onNavigate: (to: string) => void;
}

export function MyDatasetsView({ onNavigate }: MyDatasetsViewProps) {
  const [datasets, setDatasets] = useState<DatasetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [markerFilter, setMarkerFilter] = useState('ALL');
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadDatasets = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ datasets: DatasetRecord[] }>('/api/datasets');
      setDatasets(res.datasets);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch datasets.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDatasets();
  }, []);

  const handleDelete = async (id: number) => {
    setBusyId(id);
    setError(null);
    try {
      await apiRequest(`/api/datasets/${id}`, { method: 'DELETE' });
      setDatasets((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete dataset.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDownload = async (ds: DatasetRecord) => {
    setBusyId(ds.id);
    setError(null);
    try {
      await downloadAuthenticatedBlob(`/api/datasets/${ds.id}/download`, ds.fileName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download dataset file.');
    } finally {
      setBusyId(null);
    }
  };

  const handleLoadDemo = async () => {
    setLoading(true);
    try {
      await apiRequest('/api/datasets/demo', { method: 'POST' });
      await loadDatasets();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load demo dataset.');
      setLoading(false);
    }
  };

  const filtered = datasets.filter((d) => {
    const matchesMarker = markerFilter === 'ALL' || d.dnaMarker === markerFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      d.datasetName.toLowerCase().includes(q) ||
      d.sampleId.toLowerCase().includes(q) ||
      d.sampleLocation.toLowerCase().includes(q);
    return matchesMarker && matchesSearch;
  });

  if (loading) {
    return <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dataset, sample ID, or location..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#115E3B]"
            />
          </div>
          <select
            value={markerFilter}
            onChange={(e) => setMarkerFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">All Markers</option>
            <option value="16S">16S</option>
            <option value="18S">18S</option>
            <option value="COI">COI</option>
            <option value="ITS">ITS</option>
            <option value="Other">Other</option>
          </select>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleLoadDemo}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#115E3B] bg-[#EAF4EE] rounded-lg hover:bg-[#DCEEE3] cursor-pointer"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>Add Demo Dataset</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/dashboard/upload')}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-[#115E3B] rounded-lg hover:bg-[#0D4A2E] cursor-pointer"
          >
            Upload New
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-xl">
          {error}
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptySectionState
          title="No datasets found"
          description="Upload a FASTA, FASTQ, CSV, or TSV environmental DNA dataset to begin sequence quality checks and taxonomic identification."
          actionLabel="Upload First Dataset"
          onAction={() => onNavigate('/dashboard/upload')}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAF9] text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Dataset &amp; Sample</th>
                  <th className="py-3 px-4">Location &amp; Source</th>
                  <th className="py-3 px-4">Marker / Format</th>
                  <th className="py-3 px-4 text-right">Sequences</th>
                  <th className="py-3 px-4 text-right">Size</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((ds) => (
                  <tr key={ds.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900">
                        {ds.isDemo && (
                          <span className="font-mono text-xs font-bold text-amber-800 mr-1.5">
                            [DEMO DATA]
                          </span>
                        )}
                        {ds.datasetName}
                      </div>
                      <div className="text-xs font-mono text-slate-500">
                        {ds.sampleId} · {ds.collectionDate}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-slate-800">{ds.sampleLocation}</div>
                      <div className="text-xs text-slate-500">
                        {ds.environmentalSource} · {ds.sampleType}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-700">
                      {ds.dnaMarker} · .{ds.fileFormat}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800">
                      {ds.sequenceCount ?? 0}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 text-xs">
                      {(ds.fileSizeBytes / 1024).toFixed(1)} KB
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              sessionStorage.setItem('edna_selected_dataset_id', String(ds.id));
                            } catch {
                              // Ignore storage errors
                            }
                            onNavigate('/dashboard/analysis');
                          }}
                          title="Analyze dataset"
                          className="p-1.5 text-[#115E3B] hover:bg-[#EAF4EE] rounded-lg cursor-pointer"
                        >
                          <Play className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === ds.id}
                          onClick={() => void handleDownload(ds)}
                          title="Download original file"
                          className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg disabled:opacity-50 cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === ds.id}
                          onClick={() => void handleDelete(ds.id)}
                          title="Delete dataset"
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
