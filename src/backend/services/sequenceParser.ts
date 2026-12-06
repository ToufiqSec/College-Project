export interface ParsedSequence {
  sequenceIdentifier: string;
  sequenceData: string;
  sequenceLength: number;
  gcContent: number;
  qualityMetadata: {
    meanPhredScore?: number;
    ambiguousBaseRatio: number;
    qcPassed: boolean;
    readCount: number;
    sourceTaxonHint?: string;
    sourceAccessionHint?: string;
  };
}

export interface SequenceParseResult {
  format: string;
  sequences: ParsedSequence[];
  totalSequences: number;
  qcPassedCount: number;
  meanLength: number;
  meanGcContent: number;
}

const VALID_IUPAC_DNA = /^[ACGTRYSWKMBDHVNUacgtryswkmbdhvnu-]+$/;
const MAX_SEQUENCES_PER_FILE = 10000;

function computeSequenceStats(seq: string) {
  const clean = seq.replace(/[\s\r\n]/g, '').toUpperCase();
  const len = clean.length;
  if (len === 0) {
    return { clean, len: 0, gc: 0, nRatio: 1, valid: false };
  }
  if (!VALID_IUPAC_DNA.test(clean)) {
    return { clean, len, gc: 0, nRatio: 1, valid: false };
  }
  let gcCount = 0;
  let nCount = 0;
  for (let i = 0; i < len; i++) {
    const ch = clean[i];
    if (ch === 'G' || ch === 'C') gcCount++;
    if (ch === 'N' || ch === '-') nCount++;
  }
  const gc = Number(((gcCount / len) * 100).toFixed(2));
  const nRatio = Number((nCount / len).toFixed(4));
  return { clean, len, gc, nRatio, valid: true };
}

function parseFasta(text: string): ParsedSequence[] {
  const lines = text.split(/\r?\n/);
  const sequences: ParsedSequence[] = [];
  let currentId = '';
  let buffer: string[] = [];

  const flush = () => {
    if (!currentId && buffer.length === 0) return;
    const rawSeq = buffer.join('');
    const stats = computeSequenceStats(rawSeq);
    if (!stats.valid || stats.len < 20) {
      throw new Error(
        `Invalid nucleotide sequence under header "${currentId || 'unknown'}". Sequences must contain valid IUPAC bases and at least 20 bp.`
      );
    }
    sequences.push({
      sequenceIdentifier: currentId.slice(0, 120),
      sequenceData: stats.clean,
      sequenceLength: stats.len,
      gcContent: stats.gc,
      qualityMetadata: {
        ambiguousBaseRatio: stats.nRatio,
        qcPassed: stats.len >= 50 && stats.nRatio <= 0.1,
        readCount: 1,
      },
    });
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('>')) {
      flush();
      currentId = trimmed.slice(1).split(/\s+/)[0] || `SEQ_${sequences.length + 1}`;
      buffer = [];
    } else {
      if (!currentId) {
        throw new Error('Invalid FASTA format: sequence data encountered before ">" header line.');
      }
      buffer.push(trimmed);
    }
  }
  flush();

  if (sequences.length === 0) {
    throw new Error('No valid FASTA sequences were found in the uploaded file.');
  }
  if (sequences.length > MAX_SEQUENCES_PER_FILE) {
    throw new Error(
      `Dataset contains ${sequences.length} sequences, exceeding the per-file limit of ${MAX_SEQUENCES_PER_FILE}. Split large files into smaller batches.`
    );
  }
  return sequences;
}

function parseFastq(text: string): ParsedSequence[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 4 || lines.length % 4 !== 0) {
    throw new Error('Invalid FASTQ format: records must consist of 4-line blocks (@id, sequence, +, quality).');
  }

  const sequences: ParsedSequence[] = [];
  for (let i = 0; i < lines.length; i += 4) {
    const header = lines[i].trim();
    const seqLine = lines[i + 1].trim();
    const plusLine = lines[i + 2].trim();
    const qualLine = lines[i + 3].trim();

    if (!header.startsWith('@') || !plusLine.startsWith('+')) {
      throw new Error(`Malformed FASTQ record near line ${i + 1}.`);
    }
    if (seqLine.length !== qualLine.length) {
      throw new Error(`FASTQ sequence/quality length mismatch at record ${header}.`);
    }

    const stats = computeSequenceStats(seqLine);
    if (!stats.valid || stats.len < 20) {
      throw new Error(`Invalid nucleotide characters or short read (<20 bp) in FASTQ record ${header}.`);
    }

    let phredSum = 0;
    for (let j = 0; j < qualLine.length; j++) {
      phredSum += Math.max(0, qualLine.charCodeAt(j) - 33);
    }
    const meanPhred = Number((phredSum / qualLine.length).toFixed(2));

    sequences.push({
      sequenceIdentifier: header.slice(1).split(/\s+/)[0].slice(0, 120),
      sequenceData: stats.clean,
      sequenceLength: stats.len,
      gcContent: stats.gc,
      qualityMetadata: {
        meanPhredScore: meanPhred,
        ambiguousBaseRatio: stats.nRatio,
        qcPassed: stats.len >= 50 && meanPhred >= 20 && stats.nRatio <= 0.1,
        readCount: 1,
      },
    });
  }

  if (sequences.length > MAX_SEQUENCES_PER_FILE) {
    throw new Error(
      `Dataset contains ${sequences.length} sequences, exceeding the per-file limit of ${MAX_SEQUENCES_PER_FILE}. Split large files into smaller batches.`
    );
  }
  return sequences;
}

function splitDelimitedRow(row: string, delimiter: ',' | '\t'): string[] {
  if (delimiter === '\t') {
    return row.split('\t').map((c) => c.trim().replace(/^"|"$/g, ''));
  }
  const cols: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < row.length; i++) {
    const ch = row[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

function parseTabular(text: string, delimiter: ',' | '\t'): ParsedSequence[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('CSV/TSV dataset must include a header row and at least one sequence row.');
  }

  const headers = splitDelimitedRow(lines[0], delimiter).map((h) => h.toLowerCase());
  const idIdx = headers.findIndex((h) =>
    ['sequence_id', 'sequence_identifier', 'seq_id', 'asv_id', 'otu_id', 'id'].includes(h)
  );
  const seqIdx = headers.findIndex((h) =>
    ['sequence', 'sequence_data', 'dna_sequence', 'seq'].includes(h)
  );
  const countIdx = headers.findIndex((h) =>
    ['read_count', 'reads', 'count', 'abundance'].includes(h)
  );
  const taxonIdx = headers.findIndex((h) =>
    ['scientific_name', 'taxon', 'taxonomy', 'species'].includes(h)
  );
  const accIdx = headers.findIndex((h) =>
    ['accession', 'reference_accession'].includes(h)
  );

  if (seqIdx === -1) {
    throw new Error(
      'CSV/TSV header must include a "sequence" (or "sequence_data" / "dna_sequence") column.'
    );
  }

  const sequences: ParsedSequence[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitDelimitedRow(lines[i], delimiter);
    const rawSeq = cols[seqIdx] || '';
    const stats = computeSequenceStats(rawSeq);
    if (!stats.valid || stats.len < 20) {
      throw new Error(`Invalid nucleotide sequence on row ${i + 1}.`);
    }

    const seqId = idIdx >= 0 && cols[idIdx] ? cols[idIdx] : `ROW_${i}`;
    const rawCount = countIdx >= 0 ? Number.parseInt(cols[countIdx] || '1', 10) : 1;
    const readCount = Number.isFinite(rawCount) && rawCount > 0 ? rawCount : 1;

    sequences.push({
      sequenceIdentifier: seqId.slice(0, 120),
      sequenceData: stats.clean,
      sequenceLength: stats.len,
      gcContent: stats.gc,
      qualityMetadata: {
        ambiguousBaseRatio: stats.nRatio,
        qcPassed: stats.len >= 50 && stats.nRatio <= 0.1,
        readCount,
        sourceTaxonHint: taxonIdx >= 0 && cols[taxonIdx] ? cols[taxonIdx].slice(0, 160) : undefined,
        sourceAccessionHint: accIdx >= 0 && cols[accIdx] ? cols[accIdx].slice(0, 64) : undefined,
      },
    });
  }

  if (sequences.length > MAX_SEQUENCES_PER_FILE) {
    throw new Error(
      `Dataset contains ${sequences.length} sequences, exceeding the per-file limit of ${MAX_SEQUENCES_PER_FILE}. Split large files into smaller batches.`
    );
  }
  return sequences;
}

export function parseAndValidateSequenceFile(
  buffer: Buffer,
  fileFormat: string
): SequenceParseResult {
  // Check for binary null bytes to reject arbitrary binary uploads
  if (buffer.includes(0)) {
    throw new Error('Uploaded file appears to be binary rather than plain-text sequence data.');
  }

  const text = buffer.toString('utf-8').trim();
  if (!text) {
    throw new Error('Uploaded dataset file is empty.');
  }

  const fmt = fileFormat.toLowerCase();
  let sequences: ParsedSequence[] = [];

  if (fmt === 'fasta' || fmt === 'fa') {
    sequences = parseFasta(text);
  } else if (fmt === 'fastq' || fmt === 'fq') {
    sequences = parseFastq(text);
  } else if (fmt === 'csv') {
    sequences = parseTabular(text, ',');
  } else if (fmt === 'tsv') {
    sequences = parseTabular(text, '\t');
  } else {
    throw new Error(`Unsupported file format ".${fmt}". Allowed formats: FASTA, FASTQ, CSV, TSV.`);
  }

  // Cap stored sequence rows per upload for responsive Postgres persistence
  const capped = sequences.slice(0, 500);
  const totalLength = capped.reduce((sum, s) => sum + s.sequenceLength, 0);
  const totalGc = capped.reduce((sum, s) => sum + s.gcContent, 0);
  const qcPassedCount = capped.filter((s) => s.qualityMetadata.qcPassed).length;

  return {
    format: fmt,
    sequences: capped,
    totalSequences: capped.length,
    qcPassedCount,
    meanLength: Math.round(totalLength / capped.length),
    meanGcContent: Number((totalGc / capped.length).toFixed(2)),
  };
}
