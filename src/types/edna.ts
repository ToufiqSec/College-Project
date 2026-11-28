export type UserRole = 'USER' | 'ADMIN';
export type AccountStatus = 'active' | 'suspended';

export type DnaMarker = '16S' | '18S' | 'COI' | 'ITS' | 'Other';
export type EnvironmentalSource = 'Water' | 'Soil' | 'Sediment' | 'Air';
export type FileFormat = 'fasta' | 'fa' | 'fastq' | 'fq' | 'csv' | 'tsv';

export type ReferenceDatabaseName =
  | 'NCBI GenBank'
  | 'NCBI BLAST'
  | 'BOLD Systems'
  | 'SILVA'
  | 'UNITE';

export type AnalysisStatus =
  | 'Uploaded'
  | 'Validating'
  | 'Processing'
  | 'Matching'
  | 'Completed'
  | 'Failed';

export type ConfidenceStatus =
  | 'High Confidence'
  | 'Moderate Confidence'
  | 'Uncertain / Genus-Level'
  | 'Analysis Pending'
  | 'Demo Data';

export interface UserProfileRecord {
  id: number;
  firebaseUid: string;
  fullName: string;
  email: string;
  institution: string | null;
  researchField: string | null;
  country: string | null;
  role: UserRole;
  status: AccountStatus;
  createdAt: string;
}

export interface UserSettingsDoc {
  uid: string;
  defaultMarker: DnaMarker;
  defaultDatabase: ReferenceDatabaseName;
  emailNotifications: boolean;
  compactTables: boolean;
  updatedAt?: unknown;
}

export interface DatasetRecord {
  id: number;
  userId: string;
  datasetName: string;
  fileName: string;
  filePath: string;
  fileFormat: string;
  fileSizeBytes: number;
  sampleId: string;
  sampleLocation: string;
  sampleType: string;
  environmentalSource: string;
  collectionDate: string;
  dnaMarker: string;
  description: string | null;
  uploadStatus: string;
  isDemo: boolean;
  createdAt: string;
  sequenceCount?: number;
}

export interface DnaSequenceRecord {
  id: number;
  datasetId: number;
  sequenceIdentifier: string;
  sequenceData: string;
  sequenceLength: number;
  gcContent: number;
  qualityMetadata: {
    meanPhredScore?: number;
    ambiguousBaseRatio?: number;
    qcPassed?: boolean;
    readCount?: number;
    sourceTaxonHint?: string;
  } | null;
  createdAt: string;
}

export interface AnalysisJobRecord {
  id: number;
  datasetId: number;
  userId: string;
  status: AnalysisStatus;
  analysisMethod: string;
  referenceDatabase: string;
  isDemo: boolean;
  aiSummary: string | null;
  startedAt: string;
  completedAt: string | null;
  errorMessage: string | null;
  datasetName?: string;
  sampleId?: string;
  sampleLocation?: string;
  dnaMarker?: string;
  environmentalSource?: string;
  collectionDate?: string;
}

export interface TaxonomyResultRecord {
  id: number;
  analysisId: number;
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

export interface BiodiversityMetricsRecord {
  id: number;
  analysisId: number;
  sampleId: string;
  speciesRichness: number;
  shannonIndex: number;
  simpsonIndex: number;
  pielouEvenness: number;
  totalSequences: number;
  isDemo: boolean;
  createdAt: string;
  sampleLocation?: string;
  environmentalSource?: string;
  dnaMarker?: string;
  collectionDate?: string;
}

export interface ReportRecord {
  id: number;
  userId: string;
  analysisId: number;
  reportName: string;
  storagePath: string;
  aiInterpretation: string | null;
  isDemo: boolean;
  createdAt: string;
}

export interface ReferenceDatabaseRecord {
  id: number;
  name: string;
  supportedMarkers: string;
  endpointUrl: string;
  version: string;
  status: string;
  description: string;
  updatedAt: string;
}

export interface SystemSettingsRecord {
  id: number;
  maxFileSizeMb: number;
  allowedFormats: string;
  rateLimitPerMin: number;
  maintenanceMode: boolean;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: number;
  adminUid: string;
  adminEmail: string | null;
  action: string;
  targetType: string;
  targetId: string;
  details: string | null;
  createdAt: string;
}

export interface DashboardOverviewResponse {
  profile: UserProfileRecord;
  stats: {
    totalDatasets: number;
    completedAnalyses: number;
    identifiedTaxa: number;
    biodiversityReports: number;
  };
  recentDatasets: DatasetRecord[];
  recentAnalyses: AnalysisJobRecord[];
  biodiversitySummary: BiodiversityMetricsRecord[];
}
