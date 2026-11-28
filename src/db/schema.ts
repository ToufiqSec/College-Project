import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

// 1. user_profiles
export const userProfiles = pgTable(
  'user_profiles',
  {
    id: serial('id').primaryKey(),
    firebaseUid: text('firebase_uid').notNull().unique(),
    fullName: text('full_name').notNull(),
    email: text('email').notNull(),
    institution: text('institution'),
    researchField: text('research_field'),
    country: text('country'),
    role: text('role').notNull().default('USER'),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('user_profiles_email_idx').on(table.email)]
);

// 2. datasets
export const datasets = pgTable(
  'datasets',
  {
    id: serial('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => userProfiles.firebaseUid, { onDelete: 'cascade' }),
    datasetName: text('dataset_name').notNull(),
    fileName: text('file_name').notNull(),
    filePath: text('file_path').notNull(),
    fileFormat: text('file_format').notNull(),
    fileSizeBytes: integer('file_size_bytes').notNull().default(0),
    sampleId: text('sample_id').notNull(),
    sampleLocation: text('sample_location').notNull(),
    sampleType: text('sample_type').notNull(),
    environmentalSource: text('environmental_source').notNull(),
    collectionDate: text('collection_date').notNull(),
    dnaMarker: text('dna_marker').notNull(),
    description: text('description'),
    uploadStatus: text('upload_status').notNull().default('Uploaded'),
    isDemo: boolean('is_demo').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('datasets_user_id_idx').on(table.userId),
    index('datasets_sample_id_idx').on(table.sampleId),
  ]
);

// 3. dna_sequences
export const dnaSequences = pgTable(
  'dna_sequences',
  {
    id: serial('id').primaryKey(),
    datasetId: integer('dataset_id')
      .notNull()
      .references(() => datasets.id, { onDelete: 'cascade' }),
    sequenceIdentifier: text('sequence_identifier').notNull(),
    sequenceData: text('sequence_data').notNull(),
    sequenceLength: integer('sequence_length').notNull().default(0),
    gcContent: real('gc_content').notNull().default(0),
    qualityMetadata: jsonb('quality_metadata'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('dna_sequences_dataset_id_idx').on(table.datasetId)]
);

// 4. analysis_jobs
export const analysisJobs = pgTable(
  'analysis_jobs',
  {
    id: serial('id').primaryKey(),
    datasetId: integer('dataset_id')
      .notNull()
      .references(() => datasets.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => userProfiles.firebaseUid, { onDelete: 'cascade' }),
    status: text('status').notNull().default('Uploaded'),
    analysisMethod: text('analysis_method').notNull(),
    referenceDatabase: text('reference_database').notNull(),
    isDemo: boolean('is_demo').notNull().default(false),
    aiSummary: text('ai_summary'),
    startedAt: timestamp('started_at').defaultNow().notNull(),
    completedAt: timestamp('completed_at'),
    errorMessage: text('error_message'),
  },
  (table) => [
    index('analysis_jobs_user_id_idx').on(table.userId),
    index('analysis_jobs_dataset_id_idx').on(table.datasetId),
  ]
);

// 5. taxonomy_results
export const taxonomyResults = pgTable(
  'taxonomy_results',
  {
    id: serial('id').primaryKey(),
    analysisId: integer('analysis_id')
      .notNull()
      .references(() => analysisJobs.id, { onDelete: 'cascade' }),
    sequenceId: text('sequence_id').notNull(),
    organismName: text('organism_name').notNull(),
    scientificName: text('scientific_name').notNull(),
    domain: text('domain').notNull(),
    kingdom: text('kingdom').notNull(),
    phylum: text('phylum').notNull(),
    className: text('class').notNull(),
    orderName: text('order').notNull(),
    family: text('family').notNull(),
    genus: text('genus').notNull(),
    species: text('species').notNull(),
    taxonomicRank: text('taxonomic_rank').notNull(),
    sequenceIdentity: real('sequence_identity').notNull().default(0),
    queryCoverage: real('query_coverage').notNull().default(0),
    eValue: text('e_value'),
    readCount: integer('read_count').notNull().default(1),
    confidenceStatus: text('confidence_status').notNull(),
    referenceDatabase: text('reference_database').notNull(),
    referenceAccession: text('reference_accession').notNull(),
    isDemo: boolean('is_demo').notNull().default(false),
  },
  (table) => [index('taxonomy_results_analysis_id_idx').on(table.analysisId)]
);

// 6. biodiversity_metrics
export const biodiversityMetrics = pgTable(
  'biodiversity_metrics',
  {
    id: serial('id').primaryKey(),
    analysisId: integer('analysis_id')
      .notNull()
      .references(() => analysisJobs.id, { onDelete: 'cascade' }),
    sampleId: text('sample_id').notNull(),
    speciesRichness: integer('species_richness').notNull().default(0),
    shannonIndex: real('shannon_index').notNull().default(0),
    simpsonIndex: real('simpson_index').notNull().default(0),
    pielouEvenness: real('pielou_evenness').notNull().default(0),
    totalSequences: integer('total_sequences').notNull().default(0),
    isDemo: boolean('is_demo').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('biodiversity_metrics_analysis_id_idx').on(table.analysisId)]
);

// 7. reports
export const reports = pgTable(
  'reports',
  {
    id: serial('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => userProfiles.firebaseUid, { onDelete: 'cascade' }),
    analysisId: integer('analysis_id')
      .notNull()
      .references(() => analysisJobs.id, { onDelete: 'cascade' }),
    reportName: text('report_name').notNull(),
    storagePath: text('storage_path').notNull(),
    aiInterpretation: text('ai_interpretation'),
    isDemo: boolean('is_demo').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('reports_user_id_idx').on(table.userId)]
);

// 8. audit_logs
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    adminUid: text('admin_uid').notNull(),
    adminEmail: text('admin_email'),
    action: text('action').notNull(),
    targetType: text('target_type').notNull(),
    targetId: text('target_id').notNull(),
    details: text('details'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('audit_logs_created_at_idx').on(table.createdAt)]
);

// 9. reference_databases (Admin scientific DB config)
export const referenceDatabases = pgTable('reference_databases', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  supportedMarkers: text('supported_markers').notNull(),
  endpointUrl: text('endpoint_url').notNull(),
  version: text('version').notNull(),
  status: text('status').notNull().default('Available'),
  description: text('description').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 10. system_settings (Admin platform settings)
export const systemSettings = pgTable('system_settings', {
  id: serial('id').primaryKey(),
  maxFileSizeMb: integer('max_file_size_mb').notNull().default(25),
  allowedFormats: text('allowed_formats').notNull().default('fasta,fa,fastq,fq,csv,tsv'),
  rateLimitPerMin: integer('rate_limit_per_min').notNull().default(60),
  maintenanceMode: boolean('maintenance_mode').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Relations
export const userProfilesRelations = relations(userProfiles, ({ many }) => ({
  datasets: many(datasets),
  analysisJobs: many(analysisJobs),
  reports: many(reports),
}));

export const datasetsRelations = relations(datasets, ({ one, many }) => ({
  owner: one(userProfiles, {
    fields: [datasets.userId],
    references: [userProfiles.firebaseUid],
  }),
  sequences: many(dnaSequences),
  analysisJobs: many(analysisJobs),
}));

export const analysisJobsRelations = relations(analysisJobs, ({ one, many }) => ({
  dataset: one(datasets, {
    fields: [analysisJobs.datasetId],
    references: [datasets.id],
  }),
  owner: one(userProfiles, {
    fields: [analysisJobs.userId],
    references: [userProfiles.firebaseUid],
  }),
  taxonomyResults: many(taxonomyResults),
  biodiversityMetrics: many(biodiversityMetrics),
  reports: many(reports),
}));
