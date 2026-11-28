# eDNA Explorer — Database, Authentication & Integration Setup Guide

## 1. Active Runtime Stack (Pre-Provisioned)
- **PostgreSQL (Cloud SQL)**: Managed PostgreSQL provisioned via Drizzle ORM (`src/db/schema.ts`, `src/db/index.ts`) using runtime `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, and `SQL_DB_NAME`.
- **Firebase Authentication & Cloud Firestore**: Configured via `firebase-applet-config.json` and secured by `firestore.rules`.
- **Gemini Scientific Interpretation**: Server-side `@google/genai` (`gemini-4-hydrogen`) invoked exclusively from `/api/gemini/*` using `process.env.GEMINI_API_KEY`.

## 2. Optional Email/Password Provider Activation in Firebase Console
Google Sign-In is enabled automatically. To use Email/Password registration, Email Verification, and Password Reset:
1. Open the Firebase Console for project `turing-karma-2q7xb`.
2. Navigate to **Authentication -> Sign-in method**.
3. Enable **Email/Password** and save.

## 3. Optional External Supabase PostgreSQL & Storage Mirror
If deploying outside AI Studio with a dedicated Supabase project:
1. Run `database/supabase_migration.sql` in the Supabase SQL Editor to create all tables and Row Level Security (RLS) policies.
2. Create private Storage buckets named `edna-datasets` and `edna-reports`.
3. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in server-side environment secrets (never expose in `VITE_*` variables).
4. Set `NCBI_CONTACT_EMAIL` in server-side environment secrets for higher-rate NCBI BLAST web queries.
