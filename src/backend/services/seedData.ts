import { count } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { referenceDatabases, systemSettings } from '../../db/schema.ts';

let seeded = false;
let seedInFlight: Promise<void> | null = null;

export async function ensureDefaultConfigSeeded(): Promise<void> {
  if (seeded) return;
  if (seedInFlight) return seedInFlight;

  seedInFlight = (async () => {
    try {
      const dbCount = await db.select({ value: count() }).from(referenceDatabases);
      if ((dbCount[0]?.value || 0) === 0) {
        await db
          .insert(referenceDatabases)
          .values([
            {
              name: 'NCBI GenBank',
              supportedMarkers: '16S,18S,COI,ITS,Other',
              endpointUrl: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/',
              version: 'GenBank Release 264',
              status: 'Available',
              description:
                'Comprehensive NIH nucleotide sequence repository supporting multi-marker eukaryotic and prokaryotic queries.',
            },
            {
              name: 'NCBI BLAST',
              supportedMarkers: '16S,18S,COI,ITS,Other',
              endpointUrl: 'https://blast.ncbi.nlm.nih.gov/Blast.cgi',
              version: 'BLAST+ 2.16 / core_nt',
              status: 'Available',
              description:
                'Basic Local Alignment Search Tool for live nucleotide sequence similarity searches against core_nt.',
            },
            {
              name: 'BOLD Systems',
              supportedMarkers: 'COI',
              endpointUrl: 'https://v3.boldsystems.org/index.php/API_Public/',
              version: 'BOLD v4 Curated COI',
              status: 'Available',
              description:
                'Barcode of Life Data System specializing in curated animal COI barcode reference records.',
            },
            {
              name: 'SILVA',
              supportedMarkers: '16S,18S',
              endpointUrl: 'https://www.arb-silva.de/',
              version: 'SILVA SSU Ref NR99 v138.2',
              status: 'Available',
              description:
                'Quality-checked and aligned small subunit ribosomal RNA (16S/18S) database for Bacteria, Archaea, and Eukarya.',
            },
            {
              name: 'UNITE',
              supportedMarkers: 'ITS',
              endpointUrl: 'https://unite.ut.ee/',
              version: 'UNITE v10.0',
              status: 'Available',
              description:
                'Curated fungal nuclear ribosomal Internal Transcribed Spacer (ITS) reference database.',
            },
          ])
          .onConflictDoNothing();
      }

      const settingsCount = await db.select({ value: count() }).from(systemSettings);
      if ((settingsCount[0]?.value || 0) === 0) {
        await db.insert(systemSettings).values({
          maxFileSizeMb: 25,
          allowedFormats: 'fasta,fa,fastq,fq,csv,tsv',
          rateLimitPerMin: 60,
          maintenanceMode: false,
        });
      }

      seeded = true;
    } catch (err) {
      console.error('Non-fatal seeding error:', err);
    } finally {
      seedInFlight = null;
    }
  })();

  return seedInFlight;
}
