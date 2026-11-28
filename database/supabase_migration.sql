-- eDNA Explorer — PostgreSQL / Supabase Migration & Row Level Security (RLS)
-- Compatible with both Cloud SQL PostgreSQL and Supabase PostgreSQL.

CREATE TABLE IF NOT EXISTS user_profiles (
  id SERIAL PRIMARY KEY,
  firebase_uid TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  institution TEXT,
  research_field TEXT,
  country TEXT,
  role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS user_profiles_email_idx ON user_profiles (email);

CREATE TABLE IF NOT EXISTS datasets (
  id SERIAL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES user_profiles(firebase_uid) ON DELETE CASCADE,
  dataset_name TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_format TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  sample_id TEXT NOT NULL,
  sample_location TEXT NOT NULL,
  sample_type TEXT NOT NULL,
  environmental_source TEXT NOT NULL,
  collection_date TEXT NOT NULL,
  dna_marker TEXT NOT NULL,
  description TEXT,
  upload_status TEXT NOT NULL DEFAULT 'Uploaded',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS datasets_user_id_idx ON datasets (user_id);
CREATE INDEX IF NOT EXISTS datasets_sample_id_idx ON datasets (sample_id);

CREATE TABLE IF NOT EXISTS dna_sequences (
  id SERIAL PRIMARY KEY,
  dataset_id INTEGER NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  sequence_identifier TEXT NOT NULL,
  sequence_data TEXT NOT NULL,
  sequence_length INTEGER NOT NULL DEFAULT 0,
  gc_content REAL NOT NULL DEFAULT 0,
  quality_metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS dna_sequences_dataset_id_idx ON dna_sequences (dataset_id);

CREATE TABLE IF NOT EXISTS analysis_jobs (
  id SERIAL PRIMARY KEY,
  dataset_id INTEGER NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES user_profiles(firebase_uid) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'Uploaded',
  analysis_method TEXT NOT NULL,
  reference_database TEXT NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  ai_summary TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  error_message TEXT
);

CREATE INDEX IF NOT EXISTS analysis_jobs_user_id_idx ON analysis_jobs (user_id);
CREATE INDEX IF NOT EXISTS analysis_jobs_dataset_id_idx ON analysis_jobs (dataset_id);

CREATE TABLE IF NOT EXISTS taxonomy_results (
  id SERIAL PRIMARY KEY,
  analysis_id INTEGER NOT NULL REFERENCES analysis_jobs(id) ON DELETE CASCADE,
  sequence_id TEXT NOT NULL,
  organism_name TEXT NOT NULL,
  scientific_name TEXT NOT NULL,
  domain TEXT NOT NULL,
  kingdom TEXT NOT NULL,
  phylum TEXT NOT NULL,
  class TEXT NOT NULL,
  "order" TEXT NOT NULL,
  family TEXT NOT NULL,
  genus TEXT NOT NULL,
  species TEXT NOT NULL,
  taxonomic_rank TEXT NOT NULL,
  sequence_identity REAL NOT NULL DEFAULT 0,
  query_coverage REAL NOT NULL DEFAULT 0,
  e_value TEXT,
  read_count INTEGER NOT NULL DEFAULT 1,
  confidence_status TEXT NOT NULL,
  reference_database TEXT NOT NULL,
  reference_accession TEXT NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS taxonomy_results_analysis_id_idx ON taxonomy_results (analysis_id);

CREATE TABLE IF NOT EXISTS biodiversity_metrics (
  id SERIAL PRIMARY KEY,
  analysis_id INTEGER NOT NULL REFERENCES analysis_jobs(id) ON DELETE CASCADE,
  sample_id TEXT NOT NULL,
  species_richness INTEGER NOT NULL DEFAULT 0,
  shannon_index REAL NOT NULL DEFAULT 0,
  simpson_index REAL NOT NULL DEFAULT 0,
  pielou_evenness REAL NOT NULL DEFAULT 0,
  total_sequences INTEGER NOT NULL DEFAULT 0,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS biodiversity_metrics_analysis_id_idx ON biodiversity_metrics (analysis_id);

CREATE TABLE IF NOT EXISTS reports (
  id SERIAL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES user_profiles(firebase_uid) ON DELETE CASCADE,
  analysis_id INTEGER NOT NULL REFERENCES analysis_jobs(id) ON DELETE CASCADE,
  report_name TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  ai_interpretation TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS reports_user_id_idx ON reports (user_id);

CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  admin_uid TEXT NOT NULL,
  admin_email TEXT,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS audit_logs_created_at_idx ON audit_logs (created_at);

CREATE TABLE IF NOT EXISTS reference_databases (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  supported_markers TEXT NOT NULL,
  endpoint_url TEXT NOT NULL,
  version TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Available',
  description TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS system_settings (
  id SERIAL PRIMARY KEY,
  max_file_size_mb INTEGER NOT NULL DEFAULT 25,
  allowed_formats TEXT NOT NULL DEFAULT 'fasta,fa,fastq,fq,csv,tsv',
  rate_limit_per_min INTEGER NOT NULL DEFAULT 60,
  maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security (for Supabase PostgreSQL deployments)
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE datasets ENABLE ROW LEVEL SECURITY;
ALTER TABLE dna_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE analysis_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE taxonomy_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE biodiversity_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies (assuming request.jwt.claim.sub carries verified Firebase UID)
CREATE POLICY "Users read own profile" ON user_profiles
  FOR SELECT USING (firebase_uid = current_setting('request.jwt.claim.sub', true));

CREATE POLICY "Users manage own datasets" ON datasets
  FOR ALL USING (user_id = current_setting('request.jwt.claim.sub', true));

CREATE POLICY "Users read own sequences" ON dna_sequences
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM datasets d
      WHERE d.id = dna_sequences.dataset_id
      AND d.user_id = current_setting('request.jwt.claim.sub', true)
    )
  );

CREATE POLICY "Users manage own analysis jobs" ON analysis_jobs
  FOR ALL USING (user_id = current_setting('request.jwt.claim.sub', true));

CREATE POLICY "Users read own taxonomy results" ON taxonomy_results
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM analysis_jobs a
      WHERE a.id = taxonomy_results.analysis_id
      AND a.user_id = current_setting('request.jwt.claim.sub', true)
    )
  );

CREATE POLICY "Users read own biodiversity metrics" ON biodiversity_metrics
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM analysis_jobs a
      WHERE a.id = biodiversity_metrics.analysis_id
      AND a.user_id = current_setting('request.jwt.claim.sub', true)
    )
  );

CREATE POLICY "Users manage own reports" ON reports
  FOR ALL USING (user_id = current_setting('request.jwt.claim.sub', true));
