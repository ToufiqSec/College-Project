import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, Download, Eye, Search, X } from 'lucide-react';
import { EmptySectionState } from '../../layouts/DashboardLayout';
import { apiRequest } from '../../services/apiClient';
import { exportTaxonomyToCsv } from '../../services/reportExportService';
import { AnalysisJobRecord, TaxonomyResultRecord } from '../../types/edna';

interface TaxonomyResultsViewProps {
  onNavigate: (to: string) => void;
}

export function TaxonomyResultsView({ onNavigate }: TaxonomyResultsViewProps) {
  const [results, setResults] = useState<TaxonomyResultRecord[]>([]);
  const [analyses, setAnalyses] = useState<AnalysisJobRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [confidenceFilter, setConfidenceFilter] = useState('ALL');
  const [rankFilter, setRankFilter] = useState('ALL');
  const [analysisFilter, setAnalysisFilter] = useState('ALL');
  const [sortField, setSortField] = useState<'sequenceIdentity' | 'readCount' | 'scientificName'>(
    'sequenceIdentity'
  );
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedRow, setSelectedRow] = useState<TaxonomyResultRecord | null>(null);

  const pageSize = 10;

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await apiRequest<{
          results: TaxonomyResultRecord[];
          analyses: AnalysisJobRecord[];
        }>('/api/taxonomy');
        setResults(res.results);
        setAnalyses(res.analyses);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load taxonomy results.');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return results
      .filter((r) => {
        if (confidenceFilter !== 'ALL' && r.confidenceStatus !== confidenceFilter) return false;
        if (rankFilter !== 'ALL' && r.taxonomicRank !== rankFilter) return false;
        if (analysisFilter !== 'ALL' && String(r.analysisId) !== analysisFilter) return false;
        if (!q) return true;
        return (
          r.scientificName.toLowerCase().includes(q) ||
          r.organismName.toLowerCase().includes(q) ||
          r.sequenceId.toLowerCase().includes(q) ||
          r.referenceAccession.toLowerCase().includes(q) ||
          r.phylum.toLowerCase().includes(q) ||
          r.genus.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortField === 'scientificName') {
          return sortAsc
            ? a.scientificName.localeCompare(b.scientificName)
            : b.scientificName.localeCompare(a.scientificName);
        }
        const diff = (a[sortField] || 0) - (b[sortField] || 0);
        return sortAsc ? diff : -diff;
      });
  }, [results, search, confidenceFilter, rankFilter, analysisFilter, sortField, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const toggleSort = (field: 'sequenceIdentity' | 'readCount' | 'scientificName') => {
    if (sortField === field) {
      setSortAsc((v) => !v);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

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

  if (results.length === 0) {
    return (
      <EmptySectionState
        title="No taxonomy results yet"
        description="Run a DNA analysis on an uploaded dataset (or load the labeled DEMO DATA survey) to inspect taxonomic assignments."
        actionLabel="Go to DNA Analysis"
        onAction={() => onNavigate('/dashboard/analysis')}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Filter & Export Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative min-w-[210px] flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search taxon, sequence ID, accession..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <select
            value={analysisFilter}
            onChange={(e) => {
              setAnalysisFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">All Analyses</option>
            {analyses.map((a) => (
              <option key={a.id} value={String(a.id)}>
                {a.isDemo ? '[DEMO] ' : ''}Job #{a.id} ({a.referenceDatabase})
              </option>
            ))}
          </select>

          <select
            value={confidenceFilter}
            onChange={(e) => {
              setConfidenceFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">All Confidence Levels</option>
            <option value="High Confidence">High Confidence</option>
            <option value="Uncertain / Genus-Level">Uncertain / Genus-Level</option>
            <option value="Analysis Pending">Analysis Pending</option>
            <option value="Demo Data">Demo Data</option>
          </select>

          <select
            value={rankFilter}
            onChange={(e) => {
              setRankFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">All Ranks</option>
            <option value="Species">Species-Level</option>
            <option value="Genus">Genus-Level</option>
            <option value="Unclassified">Unclassified / Pending</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => exportTaxonomyToCsv(filtered)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#115E3B] rounded-lg hover:bg-[#0D4A2E] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV ({filtered.length})</span>
        </button>
      </div>

      {/* Results Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAF9] text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Sequence ID</th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('scientificName')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    <span>Taxon / Organism</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4">Rank &amp; Hierarchy</th>
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('sequenceIdentity')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    <span>Identity</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right">Coverage</th>
                <th className="py-3 px-4 text-right">E-Value</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 px-4 text-center text-sm text-slate-500">
                    No taxonomy records match the current search or filters.
                  </td>
                </tr>
              ) : (
                paged.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono text-xs text-slate-700">{row.sequenceId}</td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900 italic">
                      {row.scientificName}
                    </div>
                    <div className="text-xs text-slate-500">{row.organismName}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    <div className="font-medium text-slate-800">{row.taxonomicRank}</div>
                    <div>
                      {row.phylum} · {row.family} · {row.genus}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <div className="text-slate-800">{row.referenceDatabase}</div>
                    <div className="font-mono text-slate-500">{row.referenceAccession}</div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                    {row.sequenceIdentity > 0 ? `${row.sequenceIdentity.toFixed(2)}%` : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                    {row.queryCoverage > 0 ? `${row.queryCoverage.toFixed(1)}%` : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600">
                    {row.eValue || '—'}
                  </td>
                  <td className="py-3 px-4 text-xs font-medium">
                    <span
                      className={
                        row.confidenceStatus === 'High Confidence'
                          ? 'text-[#115E3B]'
                          : row.confidenceStatus === 'Demo Data'
                          ? 'text-amber-800 font-mono'
                          : 'text-slate-600'
                      }
                    >
                      {row.confidenceStatus}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedRow(row)}
                      className="p-1.5 text-[#115E3B] hover:bg-[#EAF4EE] rounded-lg cursor-pointer"
                      title="Inspect full 8-rank classification"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span className="font-mono tabular-nums">
            {filtered.length === 0
              ? 'Showing 0 of 0'
              : `Showing ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, filtered.length)} of ${filtered.length}`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1 border border-slate-300 rounded disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <span className="font-mono">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1 border border-slate-300 rounded disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Detailed 8-Rank Organism Modal */}
      {selectedRow && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-slate-500">
                  {selectedRow.isDemo ? 'DEMO DATA · ' : ''}
                  {selectedRow.sequenceId}
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900 italic mt-0.5">
                  {selectedRow.scientificName}
                </h3>
                <p className="text-sm text-slate-600">{selectedRow.organismName}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm border-y border-slate-200 py-4">
              {(
                [
                  ['Domain', selectedRow.domain],
                  ['Kingdom', selectedRow.kingdom],
                  ['Phylum', selectedRow.phylum],
                  ['Class', selectedRow.className],
                  ['Order', selectedRow.orderName],
                  ['Family', selectedRow.family],
                  ['Genus', selectedRow.genus],
                  ['Species', selectedRow.species],
                ] as const
              ).map(([rank, val]) => (
                <div key={rank}>
                  <div className="text-xs text-slate-500">{rank}</div>
                  <div className="font-medium text-slate-900">{val}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
              <div className="p-2.5 bg-[#F8FAF9] border border-slate-200 rounded-lg">
                <div className="text-slate-500">Identity</div>
                <div className="text-sm font-semibold text-slate-900 mt-0.5">
                  {selectedRow.sequenceIdentity}%
                </div>
              </div>
              <div className="p-2.5 bg-[#F8FAF9] border border-slate-200 rounded-lg">
                <div className="text-slate-500">Coverage</div>
                <div className="text-sm font-semibold text-slate-900 mt-0.5">
                  {selectedRow.queryCoverage}%
                </div>
              </div>
              <div className="p-2.5 bg-[#F8FAF9] border border-slate-200 rounded-lg">
                <div className="text-slate-500">E-Value</div>
                <div className="text-sm font-semibold text-slate-900 mt-0.5">
                  {selectedRow.eValue || 'N/A'}
                </div>
              </div>
              <div className="p-2.5 bg-[#F8FAF9] border border-slate-200 rounded-lg">
                <div className="text-slate-500">Read Count</div>
                <div className="text-sm font-semibold text-slate-900 mt-0.5">
                  {selectedRow.readCount}
                </div>
              </div>
            </div>

            <div className="text-xs text-slate-600 bg-[#F7FAF8] border border-slate-200 rounded-lg p-3">
              Reference: <span className="font-semibold">{selectedRow.referenceDatabase}</span> ·
              Accession: <span className="font-mono">{selectedRow.referenceAccession}</span> ·
              Status: <span className="font-semibold">{selectedRow.confidenceStatus}</span>
            </div>

            {selectedRow.scientificName &&
              !selectedRow.scientificName.toLowerCase().includes('pending') && (
                <div className="pt-2 border-t border-slate-100">
                  <div className="text-xs font-medium text-slate-500 mb-2">
                    External Taxonomic &amp; Occurrence Lookups
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`https://www.gbif.org/species/search?q=${encodeURIComponent(selectedRow.scientificName)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 text-xs font-medium text-[#0B1F3A] bg-slate-100 hover:bg-[#EAF4EE] hover:text-[#115E3B] rounded-lg transition-colors"
                    >
                      Search GBIF ↗
                    </a>
                    <a
                      href={`https://obis.org/search/?q=${encodeURIComponent(selectedRow.scientificName)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 text-xs font-medium text-[#0B1F3A] bg-slate-100 hover:bg-[#EAF4EE] hover:text-[#115E3B] rounded-lg transition-colors"
                    >
                      Search OBIS ↗
                    </a>
                    <a
                      href={`https://www.ncbi.nlm.nih.gov/Taxonomy/Browser/wwwtax.cgi?name=${encodeURIComponent(selectedRow.scientificName)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 text-xs font-medium text-[#0B1F3A] bg-slate-100 hover:bg-[#EAF4EE] hover:text-[#115E3B] rounded-lg transition-colors"
                    >
                      NCBI Taxonomy ↗
                    </a>
                  </div>
                </div>
              )}
          </div>
        </div>
      )}
    </div>
  );
}
