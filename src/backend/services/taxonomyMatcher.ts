export interface CandidateTaxonomyRow {
  sequenceId: string;
  organismName: string;
  scientificName: string;
  domain: string;
  kingdom: string;
  phylum: string;
  className: string;
  orderName: string;
  family: string;
  genus: string;
  species: string;
  taxonomicRank: string;
  sequenceIdentity: number;
  queryCoverage: number;
  eValue: string | null;
  readCount: number;
  confidenceStatus: string;
  referenceDatabase: string;
  referenceAccession: string;
  isDemo: boolean;
}

const MARKER_DATABASE_MAP: Record<string, string[]> = {
  '16S': ['SILVA', 'NCBI GenBank', 'NCBI BLAST'],
  '18S': ['SILVA', 'NCBI GenBank', 'NCBI BLAST'],
  COI: ['BOLD Systems', 'NCBI GenBank', 'NCBI BLAST'],
  ITS: ['UNITE', 'NCBI GenBank', 'NCBI BLAST'],
  Other: ['NCBI GenBank', 'NCBI BLAST', 'SILVA', 'BOLD Systems', 'UNITE'],
};

export function validateMarkerDatabaseCompatibility(
  dnaMarker: string,
  referenceDatabase: string
): { valid: boolean; reason?: string } {
  const allowed = MARKER_DATABASE_MAP[dnaMarker] || MARKER_DATABASE_MAP.Other;
  if (!allowed.includes(referenceDatabase)) {
    return {
      valid: false,
      reason: `Reference database "${referenceDatabase}" is not recommended for DNA marker "${dnaMarker}". Recommended databases: ${allowed.join(', ')}.`,
    };
  }
  return { valid: true };
}

/**
 * Attempts a real NCBI BLAST (blastn) query against the public NCBI BLAST API
 * using a hardcoded HTTPS endpoint (no user-supplied URLs).
 * Returns null if NCBI BLAST times out, queues beyond window, or is unreachable,
 * so the caller honestly marks the sequence as "Analysis Pending".
 */
export async function queryNcbiBlastSingleSequence(
  sequenceId: string,
  sequenceData: string
): Promise<{
  title: string;
  accession: string;
  identity: number;
  coverage: number;
  eValue: string;
} | null> {
  const controller = new AbortController();
  const timeoutMs = process.env.VERCEL ? 5500 : 9000;
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const email = process.env.NCBI_CONTACT_EMAIL?.trim() || 'research@edna-explorer.org';
    const params = new URLSearchParams({
      CMD: 'Put',
      PROGRAM: 'blastn',
      DATABASE: 'core_nt',
      QUERY: `>${sequenceId}\n${sequenceData.slice(0, 600)}`,
      FORMAT_TYPE: 'JSON2',
      HITLIST_SIZE: '1',
      TOOL: 'edna-explorer',
      EMAIL: email,
    });

    const putRes = await fetch('https://blast.ncbi.nlm.nih.gov/Blast.cgi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
      signal: controller.signal,
    });

    if (!putRes.ok) {
      return null;
    }

    const putText = await putRes.text();
    const ridMatch = putText.match(/RID\s*=\s*([A-Z0-9]+)/);
    if (!ridMatch) {
      return null;
    }

    const rid = ridMatch[1];
    // Brief single check after 3.5 seconds; full BLAST jobs often take 20-60s
    await new Promise((resolve) => setTimeout(resolve, 3500));

    const statusParams = new URLSearchParams({
      CMD: 'Get',
      FORMAT_OBJECT: 'SearchInfo',
      RID: rid,
    });

    const statusRes = await fetch(
      `https://blast.ncbi.nlm.nih.gov/Blast.cgi?${statusParams.toString()}`,
      { signal: controller.signal }
    );
    if (!statusRes.ok) {
      return null;
    }
    const statusText = await statusRes.text();
    if (!statusText.includes('Status=READY')) {
      return null;
    }

    const jsonParams = new URLSearchParams({
      CMD: 'Get',
      FORMAT_TYPE: 'JSON2_S',
      RID: rid,
    });
    const resultRes = await fetch(
      `https://blast.ncbi.nlm.nih.gov/Blast.cgi?${jsonParams.toString()}`,
      { signal: controller.signal }
    );
    if (!resultRes.ok) {
      return null;
    }
    const resultJson = (await resultRes.json()) as {
      BlastOutput2?: Array<{
        report?: {
          results?: {
            search?: {
              hits?: Array<{
                description?: Array<{ title?: string; accession?: string }>;
                hsps?: Array<{
                  identity?: number;
                  align_len?: number;
                  evalue?: number;
                }>;
              }>;
            };
          };
        };
      }>;
    };

    const hit = resultJson.BlastOutput2?.[0]?.report?.results?.search?.hits?.[0];
    const desc = hit?.description?.[0];
    const hsp = hit?.hsps?.[0];
    if (!desc || !hsp || !hsp.align_len) {
      return null;
    }

    const identityPct = Number((((hsp.identity || 0) / hsp.align_len) * 100).toFixed(2));
    const coveragePct = Number(
      Math.min(100, (hsp.align_len / Math.max(1, sequenceData.length)) * 100).toFixed(2)
    );

    return {
      title: desc.title || 'NCBI Reference Sequence',
      accession: desc.accession || 'NCBI_UNSPECIFIED',
      identity: identityPct,
      coverage: coveragePct,
      eValue: String(hsp.evalue ?? '0.0'),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export function buildPendingTaxonomyRow(
  sequenceId: string,
  readCount: number,
  referenceDatabase: string,
  sourceTaxonHint?: string,
  sourceAccessionHint?: string
): CandidateTaxonomyRow {
  if (sourceTaxonHint) {
    const parts = sourceTaxonHint.split(/\s+/);
    const genus = parts[0] || 'Unassigned';
    const species = parts.length >= 2 ? `${parts[0]} ${parts[1]}` : 'Unassigned';
    const isSpeciesLevel = parts.length >= 2 && !parts[1].toLowerCase().startsWith('sp.');

    return {
      sequenceId,
      organismName: sourceTaxonHint,
      scientificName: sourceTaxonHint,
      domain: 'Unverified (User CSV)',
      kingdom: 'Pending Verification',
      phylum: 'Pending Verification',
      className: 'Pending Verification',
      orderName: 'Pending Verification',
      family: 'Pending Verification',
      genus,
      species: isSpeciesLevel ? species : 'Genus-level / Unresolved',
      taxonomicRank: isSpeciesLevel ? 'Species (User-Provided)' : 'Genus',
      sequenceIdentity: 0,
      queryCoverage: 0,
      eValue: null,
      readCount,
      confidenceStatus: 'Uncertain / Genus-Level',
      referenceDatabase,
      referenceAccession: sourceAccessionHint || 'User-Provided / Pending',
      isDemo: false,
    };
  }

  return {
    sequenceId,
    organismName: 'Pending Reference Match',
    scientificName: 'Unresolved (Analysis Pending)',
    domain: 'Pending',
    kingdom: 'Pending',
    phylum: 'Pending',
    className: 'Pending',
    orderName: 'Pending',
    family: 'Pending',
    genus: 'Pending',
    species: 'Pending',
    taxonomicRank: 'Unclassified',
    sequenceIdentity: 0,
    queryCoverage: 0,
    eValue: null,
    readCount,
    confidenceStatus: 'Analysis Pending',
    referenceDatabase,
    referenceAccession: 'Connection Pending',
    isDemo: false,
  };
}

export function getDemoSimulatedDatasetContent(): {
  datasetName: string;
  fileName: string;
  sampleId: string;
  sampleLocation: string;
  sampleType: string;
  environmentalSource: string;
  collectionDate: string;
  dnaMarker: string;
  referenceDatabase: string;
  description: string;
  fastaText: string;
  simulatedTaxonomy: Omit<CandidateTaxonomyRow, 'isDemo'>[];
} {
  const fastaText = [
    '>DEMO_SEQ_001_COI_ESTUARY_FISH',
    'CCTCTACCTAATCTTCGGTGCATGAGCTGGAATAGTAGGCACCGCCTTAAGCCTACTAATTCGAGCAGAATTAAGCCAACCCGGCGCCCTTTTGGGCGATGACCAGATTTACAATGTAATCGTTACTGCCCATGCCTTCGTAATAATTTTCTTTATAGTAATACCAATTATAATCGGAGGCTTCGGAAACTGA',
    '>DEMO_SEQ_002_COI_BIVALVE',
    'ACTCTATTTTATTTTAGGTACATGATCTGGGATACTAGGAACATCATTAAGCATTCTAATTCGAGCTGAATTAGGGCACCCTGGAGCACTAATTGGGGATGATCAAATCTATAATGTAATTGTTACTGCCCATGCTTTTGTAATAATCTTTTTTATAGTAATGCCAATTATAATTGGTGGATTTGGAAATTGA',
    '>DEMO_SEQ_003_COI_CRUSTACEAN',
    'ACTTTACTTTATCTTCGGTATATGAGCAGGAATAGTTGGAACCTCCCTAAGAATTTTAATTCGAGCAGAATTAGGACATCCTGGATCTTTAATTGGAGACGATCAAATCTACAATGTTATCGTTACAGCCCATGCATTTATTATAATTTTCTTTATAGTAATGCCAATCATGATTGGAGGATTTGGAAATTGA',
    '>DEMO_SEQ_004_COI_POLYCHAETE',
    'ACTTTACCTTATTTTTGGCATCTGAGCAGGAATAATTGGCACAGCACTAAGTCTTCTTATTCGAGCCGAACTAGGCCAACCTGGAGCTTTAATTGGAGATGATCAGCTATATAATGTTATTGTAACTGCCCACGCTTTCATTATAATTTTCTTTATAGTCATGCCTATTATAATTGGAGGCTTTGGAAACTGA',
    '>DEMO_SEQ_005_COI_AMPHIBIAN_GENUS',
    'TCTCTATCTAGTATTCGGTGCCTGAGCGGGTATAGTAGGCACAGCCTTAAGCCTCCTAATTCGAGCTGAACTTAGTCAACCCGGAACCCTCTTAGGCGACGACCAAATCTATAATGTAATTGTCACCGCACACGCTTTTGTAATAATCTTTTTCATGGTTATACCAATCATGATTGGAGGCTTCGGCAACTGA',
  ].join('\n');

  const simulatedTaxonomy: Omit<CandidateTaxonomyRow, 'isDemo'>[] = [
    {
      sequenceId: 'DEMO_SEQ_001_COI_ESTUARY_FISH',
      organismName: 'Atlantic Silverside (DEMO)',
      scientificName: 'Menidia menidia',
      domain: 'Eukaryota',
      kingdom: 'Animalia',
      phylum: 'Chordata',
      className: 'Actinopterygii',
      orderName: 'Atheriniformes',
      family: 'Atherinopsidae',
      genus: 'Menidia',
      species: 'Menidia menidia',
      taxonomicRank: 'Species',
      sequenceIdentity: 99.12,
      queryCoverage: 98.4,
      eValue: '2.1e-92',
      readCount: 412,
      confidenceStatus: 'Demo Data',
      referenceDatabase: 'BOLD Systems',
      referenceAccession: 'DEMO-BOLD-ACT0192',
    },
    {
      sequenceId: 'DEMO_SEQ_002_COI_BIVALVE',
      organismName: 'Blue Mussel (DEMO)',
      scientificName: 'Mytilus edulis',
      domain: 'Eukaryota',
      kingdom: 'Animalia',
      phylum: 'Mollusca',
      className: 'Bivalvia',
      orderName: 'Mytilida',
      family: 'Mytilidae',
      genus: 'Mytilus',
      species: 'Mytilus edulis',
      taxonomicRank: 'Species',
      sequenceIdentity: 98.65,
      queryCoverage: 97.9,
      eValue: '4.8e-89',
      readCount: 285,
      confidenceStatus: 'Demo Data',
      referenceDatabase: 'BOLD Systems',
      referenceAccession: 'DEMO-BOLD-MOL4410',
    },
    {
      sequenceId: 'DEMO_SEQ_003_COI_CRUSTACEAN',
      organismName: 'Estuarine Mysid Shrimp (DEMO)',
      scientificName: 'Americamysis bahia',
      domain: 'Eukaryota',
      kingdom: 'Animalia',
      phylum: 'Arthropoda',
      className: 'Malacostraca',
      orderName: 'Mysida',
      family: 'Mysidae',
      genus: 'Americamysis',
      species: 'Americamysis bahia',
      taxonomicRank: 'Species',
      sequenceIdentity: 97.8,
      queryCoverage: 96.5,
      eValue: '1.9e-84',
      readCount: 194,
      confidenceStatus: 'Demo Data',
      referenceDatabase: 'BOLD Systems',
      referenceAccession: 'DEMO-BOLD-ART8821',
    },
    {
      sequenceId: 'DEMO_SEQ_004_COI_POLYCHAETE',
      organismName: 'Ragworm Polychaete (DEMO)',
      scientificName: 'Hediste diversicolor',
      domain: 'Eukaryota',
      kingdom: 'Animalia',
      phylum: 'Annelida',
      className: 'Polychaeta',
      orderName: 'Phyllodocida',
      family: 'Nereididae',
      genus: 'Hediste',
      species: 'Hediste diversicolor',
      taxonomicRank: 'Species',
      sequenceIdentity: 96.4,
      queryCoverage: 95.1,
      eValue: '3.2e-76',
      readCount: 118,
      confidenceStatus: 'Demo Data',
      referenceDatabase: 'BOLD Systems',
      referenceAccession: 'DEMO-BOLD-ANN3094',
    },
    {
      sequenceId: 'DEMO_SEQ_005_COI_AMPHIBIAN_GENUS',
      organismName: 'True Frog Genus Assignment (DEMO)',
      scientificName: 'Rana sp.',
      domain: 'Eukaryota',
      kingdom: 'Animalia',
      phylum: 'Chordata',
      className: 'Amphibia',
      orderName: 'Anura',
      family: 'Ranidae',
      genus: 'Rana',
      species: 'Uncertain (Genus-level only)',
      taxonomicRank: 'Genus',
      sequenceIdentity: 91.45,
      queryCoverage: 94.0,
      eValue: '7.4e-61',
      readCount: 46,
      confidenceStatus: 'Demo Data',
      referenceDatabase: 'BOLD Systems',
      referenceAccession: 'DEMO-BOLD-AMP7720',
    },
  ];

  return {
    datasetName: 'DEMO — Coastal Estuary Water eDNA Survey (COI)',
    fileName: 'demo_estuary_coi_sample.fasta',
    sampleId: 'DEMO-EST-2026-01',
    sampleLocation: 'Sundarbans Tidal Creek (Demo Coordinates)',
    sampleType: 'Filtered Surface Water (0.45 um)',
    environmentalSource: 'Water',
    collectionDate: '2026-10-15',
    dnaMarker: 'COI',
    referenceDatabase: 'BOLD Systems',
    description:
      'Simulated demonstration dataset showing COI metabarcoding taxonomy hierarchy, genus-level uncertainty handling, and alpha-diversity metrics. Labeled DEMO DATA.',
    fastaText,
    simulatedTaxonomy,
  };
}
