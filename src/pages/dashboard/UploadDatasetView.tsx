import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileCode2, Loader2, Upload } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest, getFreshIdToken } from '../../services/apiClient';
import { DnaMarker, EnvironmentalSource } from '../../types/edna';

interface UploadDatasetViewProps {
  onNavigate: (to: string) => void;
}

const DEFAULT_ACCEPTED_EXTENSIONS = ['fasta', 'fa', 'fastq', 'fq', 'csv', 'tsv'];

export function UploadDatasetView({ onNavigate }: UploadDatasetViewProps) {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [maxFileSizeMb, setMaxFileSizeMb] = useState(25);
  const [acceptedExtensions, setAcceptedExtensions] = useState<string[]>(DEFAULT_ACCEPTED_EXTENSIONS);

  const [datasetName, setDatasetName] = useState('');
  const [sampleId, setSampleId] = useState('');
  const [sampleLocation, setSampleLocation] = useState('');
  const [sampleType, setSampleType] = useState('Filtered Water');
  const [environmentalSource, setEnvironmentalSource] = useState<EnvironmentalSource>('Water');
  const [collectionDate, setCollectionDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [dnaMarker, setDnaMarker] = useState<DnaMarker>('COI');
  const [description, setDescription] = useState('');

  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    message: string;
    totalSequences: number;
    qcPassedCount: number;
    meanLength: number;
    meanGcContent: number;
  } | null>(null);

  useEffect(() => {
    void apiRequest<{ settings?: { maxFileSizeMb?: number; allowedFormats?: string } }>(
      '/api/config/public',
      {},
      false
    )
      .then((res) => {
        if (res.settings?.maxFileSizeMb) {
          setMaxFileSizeMb(res.settings.maxFileSizeMb);
        }
        if (res.settings?.allowedFormats) {
          const exts = res.settings.allowedFormats
            .split(',')
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean);
          if (exts.length > 0) setAcceptedExtensions(exts);
        }
      })
      .catch(() => {});

    if (user?.uid) {
      try {
        const raw = localStorage.getItem(`edna_user_settings_${user.uid}`);
        if (raw) {
          const parsed = JSON.parse(raw) as { defaultMarker?: DnaMarker };
          if (parsed.defaultMarker) setDnaMarker(parsed.defaultMarker);
        }
      } catch {
        // Ignore storage errors
      }
    }
  }, [user?.uid]);

  const validateAndAddFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    const valid: File[] = [];
    for (const file of Array.from(files)) {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      if (!acceptedExtensions.includes(ext)) {
        setError(
          `File "${file.name}" has unsupported format ".${ext}". Allowed: ${acceptedExtensions.map((e) => `.${e}`).join(', ')}.`
        );
        return;
      }
      if (file.size > maxFileSizeMb * 1024 * 1024) {
        setError(`File "${file.name}" exceeds the ${maxFileSizeMb} MB upload limit.`);
        return;
      }
      valid.push(file);
    }
    setSelectedFiles(valid);
    if (!datasetName && valid[0]) {
      setDatasetName(valid[0].name.replace(/\.[^.]+$/, ''));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessInfo(null);

    if (selectedFiles.length === 0) {
      setError('Please select at least one FASTA, FASTQ, CSV, or TSV file.');
      return;
    }

    setUploading(true);
    setProgress(10);

    try {
      const token = await getFreshIdToken();
      let totalSeqs = 0;
      let passedSeqs = 0;
      let lastMeanLen = 0;
      let lastGc = 0;

      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];
        const formData = new FormData();
        formData.append('file', file);
        formData.append(
          'datasetName',
          selectedFiles.length > 1 ? `${datasetName} (${i + 1})` : datasetName
        );
        formData.append(
          'sampleId',
          selectedFiles.length > 1 ? `${sampleId}-${i + 1}` : sampleId
        );
        formData.append('sampleLocation', sampleLocation);
        formData.append('sampleType', sampleType);
        formData.append('environmentalSource', environmentalSource);
        formData.append('collectionDate', collectionDate);
        formData.append('dnaMarker', dnaMarker);
        formData.append('description', description);

        try {
          const result = await new Promise<{
            qcSummary: {
              totalSequences: number;
              qcPassedCount: number;
              meanLength: number;
              meanGcContent: number;
            };
          }>((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open('POST', '/api/datasets/upload');
            xhr.setRequestHeader('Authorization', `Bearer ${token}`);
            xhr.upload.onprogress = (ev) => {
              if (ev.lengthComputable) {
                const pct = Math.round(((i + ev.loaded / ev.total) / selectedFiles.length) * 90);
                setProgress(Math.max(10, pct));
              }
            };
            xhr.onload = () => {
              try {
                const data = JSON.parse(xhr.responseText);
                if (xhr.status >= 200 && xhr.status < 300) {
                  resolve(data);
                } else {
                  reject(new Error(data.error || `Upload failed (${xhr.status})`));
                }
              } catch {
                reject(new Error('Invalid server response during upload.'));
              }
            };
            xhr.onerror = () => reject(new Error('Network error during dataset upload.'));
            xhr.send(formData);
          });

          totalSeqs += result.qcSummary.totalSequences;
          passedSeqs += result.qcSummary.qcPassedCount;
          lastMeanLen = result.qcSummary.meanLength;
          lastGc = result.qcSummary.meanGcContent;
        } catch (fileErr) {
          setSelectedFiles((prev) => prev.slice(i));
          throw fileErr;
        }
      }

      setProgress(100);
      setSuccessInfo({
        message: `Uploaded and validated ${selectedFiles.length} dataset file(s) successfully.`,
        totalSequences: totalSeqs,
        qcPassedCount: passedSeqs,
        meanLength: lastMeanLen,
        meanGcContent: lastGc,
      });
      setSelectedFiles([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Dataset upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="font-display text-lg font-bold text-slate-900 mb-1">
          Upload Environmental DNA Dataset
        </h2>
        <p className="text-sm text-slate-600 mb-6">
          Files are strictly validated for sequence format, IUPAC nucleotide integrity, and quality
          metadata before entering your research repository.
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Drag and Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              validateAndAddFiles(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
              dragActive
                ? 'border-[#115E3B] bg-[#F2F8F4]'
                : 'border-slate-300 bg-[#F8FAF9] hover:border-[#115E3B]/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={acceptedExtensions.map((e) => `.${e}`).join(',')}
              onChange={(e) => {
                validateAndAddFiles(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />
            <Upload className="w-8 h-8 text-[#115E3B] mx-auto mb-3" />
            <div className="text-sm font-semibold text-slate-900">
              Drag and drop DNA sequence files here, or click to browse
            </div>
            <div className="text-xs text-slate-500 mt-1 font-mono">
              Supported: {acceptedExtensions.map((e) => `.${e}`).join(', ')} · Multiple files supported · Max {maxFileSizeMb} MB
            </div>
          </div>

          {selectedFiles.length > 0 && (
            <div className="bg-[#F7FAF8] border border-slate-200 rounded-lg p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-700">Selected Files</div>
              {selectedFiles.map((f) => (
                <div
                  key={f.name}
                  className="flex items-center justify-between text-xs text-slate-700 font-mono"
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <FileCode2 className="w-4 h-4 text-[#115E3B] shrink-0" />
                    {f.name}
                  </span>
                  <span>{(f.size / 1024).toFixed(1)} KB</span>
                </div>
              ))}
            </div>
          )}

          {/* Metadata Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Dataset Name *
              </label>
              <input
                type="text"
                required
                value={datasetName}
                onChange={(e) => setDatasetName(e.target.value)}
                placeholder="Estuary Surface Water Survey 2026"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#115E3B]/20 focus:border-[#115E3B]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Sample ID *
              </label>
              <input
                type="text"
                required
                value={sampleId}
                onChange={(e) => setSampleId(e.target.value)}
                placeholder="EST-2026-S04"
                className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#115E3B]/20 focus:border-[#115E3B]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Sample Location *
              </label>
              <input
                type="text"
                required
                value={sampleLocation}
                onChange={(e) => setSampleLocation(e.target.value)}
                placeholder="Chilika Lagoon North Basin"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#115E3B]/20 focus:border-[#115E3B]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Sample Type *
              </label>
              <input
                type="text"
                required
                value={sampleType}
                onChange={(e) => setSampleType(e.target.value)}
                placeholder="0.45 um Sterivex Filter"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#115E3B]/20 focus:border-[#115E3B]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Collection Date *
              </label>
              <input
                type="date"
                required
                value={collectionDate}
                onChange={(e) => setCollectionDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#115E3B]/20 focus:border-[#115E3B]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Environmental Source *
              </label>
              <select
                value={environmentalSource}
                onChange={(e) => setEnvironmentalSource(e.target.value as EnvironmentalSource)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#115E3B]/20 focus:border-[#115E3B]"
              >
                <option value="Water">Water</option>
                <option value="Soil">Soil</option>
                <option value="Sediment">Sediment</option>
                <option value="Air">Air</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                DNA Marker *
              </label>
              <select
                value={dnaMarker}
                onChange={(e) => setDnaMarker(e.target.value as DnaMarker)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#115E3B]/20 focus:border-[#115E3B]"
              >
                <option value="16S">16S rRNA (Prokaryotes / Microbiome)</option>
                <option value="18S">18S rRNA (Microeukaryotes)</option>
                <option value="COI">COI (Metazoan Barcoding)</option>
                <option value="ITS">ITS (Fungi / Plants)</option>
                <option value="Other">Other Marker</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Description & Field Notes
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Sampling depth, salinity, filtration volume, or primer pair notes..."
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#115E3B]/20 focus:border-[#115E3B]"
            />
          </div>

          {uploading && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-slate-600 font-mono">
                <span>Validating and uploading sequence dataset...</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#115E3B] transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 p-3.5 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successInfo && (
            <div className="p-4 bg-[#F2F8F4] border border-[#115E3B]/20 rounded-lg space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#115E3B]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successInfo.message}</span>
              </div>
              <div className="text-xs text-slate-700 font-mono tabular-nums">
                Sequences Parsed: {successInfo.totalSequences} · QC Passed:{' '}
                {successInfo.qcPassedCount} · Mean Length: {successInfo.meanLength} bp · Mean GC:{' '}
                {successInfo.meanGcContent}%
              </div>
              <div className="pt-1 flex gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard/analysis')}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#115E3B] rounded-lg hover:bg-[#0D4A2E] cursor-pointer"
                >
                  Proceed to DNA Analysis
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard/datasets')}
                  className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  View My Datasets
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={uploading}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#115E3B] rounded-lg hover:bg-[#0D4A2E] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Validate & Upload Dataset</span>
          </button>
        </form>
      </div>
    </div>
  );
}
