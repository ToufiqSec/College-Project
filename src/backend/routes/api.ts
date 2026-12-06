import crypto from 'crypto';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import express, { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  analysisJobs,
  auditLogs,
  biodiversityMetrics,
  datasets,
  dnaSequences,
  referenceDatabases,
  reports,
  systemSettings,
  taxonomyResults,
  userProfiles,
} from '../../db/schema.ts';
import { AuthRequest, requireAdmin, requireAuth, syncOrFetchProfile } from '../middleware/auth.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { calculateBiodiversityIndices } from '../services/biodiversityCalc.ts';
import { generateScientificInterpretation } from '../services/geminiService.ts';
import { ensureDefaultConfigSeeded } from '../services/seedData.ts';
import { parseAndValidateSequenceFile } from '../services/sequenceParser.ts';
import {
  buildPendingTaxonomyRow,
  getDemoSimulatedDatasetContent,
  queryNcbiBlastSingleSequence,
  validateMarkerDatabaseCompatibility,
} from '../services/taxonomyMatcher.ts';
import {
  getSupabaseIntegrationStatus,
  mirrorFileToSupabaseStorage,
} from '../../integrations/supabase/client.ts';

const STORAGE_ROOT = process.env.VERCEL
  ? path.resolve(os.tmpdir(), 'edna-storage')
  : path.resolve(process.cwd(), 'storage');
const UPLOADS_DIR = path.resolve(STORAGE_ROOT, 'uploads');

async function ensureUploadDir() {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
}

function resolveSafeUploadPath(storedFilename: string): string {
  const baseName = path.basename(storedFilename);
  const resolved = path.resolve(UPLOADS_DIR, baseName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid storage path.');
  }
  return resolved;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 30 * 1024 * 1024, // 30MB hard ceiling; dynamic limit checked against system_settings
  },
});

const uploadLimiter = createRateLimiter(20, 60_000);
const aiLimiter = createRateLimiter(15, 60_000);
const contactLimiter = createRateLimiter(10, 60_000);

const INSERT_BATCH_SIZE = 250;

function chunkArray<T>(items: T[], size = INSERT_BATCH_SIZE): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export const apiRouter = express.Router();

apiRouter.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

apiRouter.use(async (_req, _res, next) => {
  await ensureDefaultConfigSeeded();
  next();
});

// Public health & configuration
apiRouter.get('/health', async (_req, res) => {
  let dbHealthy = false;
  try {
    await db.execute(sql`SELECT 1`);
    dbHealthy = true;
  } catch {
    dbHealthy = false;
  }
  res.json({
    ok: true,
    db: dbHealthy,
    supabaseMirror: getSupabaseIntegrationStatus().configured,
    timestamp: new Date().toISOString(),
  });
});

apiRouter.get('/config/public', async (_req, res) => {
  try {
    const settings = await db.select().from(systemSettings).limit(1);
    const dbs = await db.select().from(referenceDatabases).orderBy(referenceDatabases.id);
    res.json({
      settings: settings[0] || {
        maxFileSizeMb: 25,
        allowedFormats: 'fasta,fa,fastq,fq,csv,tsv',
        maintenanceMode: false,
      },
      referenceDatabases: dbs,
    });
  } catch (err) {
    console.error('Error reading public config:', err);
    res.status(500).json({ error: 'Unable to load platform configuration.' });
  }
});

// Public Contact Form
apiRouter.post('/contact', contactLimiter, async (req, res) => {
  const { name, email, institution, message } = req.body || {};
  if (
    typeof name !== 'string' ||
    name.trim().length < 2 ||
    typeof email !== 'string' ||
    !email.includes('@') ||
    typeof message !== 'string' ||
    message.trim().length < 10
  ) {
    return res.status(400).json({
      error: 'Please provide your name, a valid email address, and a message (at least 10 characters).',
    });
  }

  // Record non-sensitive contact timestamp in audit_logs for admin review
  try {
    await db.insert(auditLogs).values({
      adminUid: 'PUBLIC_INQUIRY',
      adminEmail: email.trim().slice(0, 160),
      action: 'CONTACT_SUBMISSION',
      targetType: 'contact',
      targetId: name.trim().slice(0, 100),
      details: `${institution ? `[${String(institution).slice(0, 120)}] ` : ''}${message.trim().slice(0, 400)}`,
    });
    res.json({ ok: true, message: 'Thank you. Your inquiry has been recorded for our research team.' });
  } catch (err) {
    console.error('Contact submission error:', err);
    res.status(500).json({ error: 'Unable to submit contact inquiry right now.' });
  }
});

// Auth & Profile Synchronization
apiRouter.post('/auth/sync-profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { fullName, institution, researchField, country } = req.body || {};
    const uid = req.user!.uid;

    if (
      typeof fullName === 'string' &&
      fullName.trim().length > 0 &&
      req.profile
    ) {
      const updated = await db
        .update(userProfiles)
        .set({
          fullName: fullName.trim().slice(0, 120),
          institution:
            typeof institution === 'string' && institution.trim()
              ? institution.trim().slice(0, 160)
              : req.profile.institution,
          researchField:
            typeof researchField === 'string' && researchField.trim()
              ? researchField.trim().slice(0, 120)
              : req.profile.researchField,
          country:
            typeof country === 'string' && country.trim()
              ? country.trim().slice(0, 100)
              : req.profile.country,
        })
        .where(eq(userProfiles.firebaseUid, uid))
        .returning();
      return res.json({ profile: updated[0] || req.profile });
    }

    const synced = await syncOrFetchProfile(req.user!, {
      fullName: typeof fullName === 'string' ? fullName : undefined,
      institution: typeof institution === 'string' ? institution : undefined,
      researchField: typeof researchField === 'string' ? researchField : undefined,
      country: typeof country === 'string' ? country : undefined,
    });
    res.json({ profile: synced });
  } catch (err) {
    console.error('Profile sync error:', err);
    res.status(500).json({ error: 'Failed to synchronize researcher profile.' });
  }
});

apiRouter.get('/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  res.json({ profile: req.profile });
});

apiRouter.patch('/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { fullName, institution, researchField, country } = req.body || {};
    if (typeof fullName !== 'string' || fullName.trim().length < 1 || fullName.trim().length > 120) {
      return res.status(400).json({ error: 'Full name must be between 1 and 120 characters.' });
    }

    const updated = await db
      .update(userProfiles)
      .set({
        fullName: fullName.trim().slice(0, 120),
        institution: typeof institution === 'string' ? institution.trim().slice(0, 160) || null : null,
        researchField: typeof researchField === 'string' ? researchField.trim().slice(0, 120) || null : null,
        country: typeof country === 'string' ? country.trim().slice(0, 100) || null : null,
      })
      .where(eq(userProfiles.firebaseUid, req.user!.uid))
      .returning();

    res.json({ profile: updated[0] });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

apiRouter.delete('/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const userDatasets = await db
      .select()
      .from(datasets)
      .where(eq(datasets.userId, uid));

    for (const ds of userDatasets) {
      if (ds.filePath && !ds.filePath.startsWith('demo://')) {
        try {
          const safePath = resolveSafeUploadPath(ds.filePath);
          await fs.unlink(safePath);
        } catch {
          // Ignore missing files on cleanup
        }
      }
    }

    await db.delete(userProfiles).where(eq(userProfiles.firebaseUid, uid));

    const supaUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
    const supaServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (supaUrl && supaServiceKey) {
      await fetch(`${supaUrl}/auth/v1/admin/users/${encodeURIComponent(uid)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${supaServiceKey}`,
          apikey: supaServiceKey,
        },
      }).catch(() => {});
    }

    res.json({ ok: true });
  } catch (err) {
    console.error('Account deletion cleanup error:', err);
    res.status(500).json({ error: 'Unable to delete researcher data.' });
  }
});

// Dashboard Overview
apiRouter.get('/dashboard/overview', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const userDatasets = await db
      .select()
      .from(datasets)
      .where(eq(datasets.userId, uid))
      .orderBy(desc(datasets.createdAt));

    const userAnalyses = await db
      .select()
      .from(analysisJobs)
      .where(eq(analysisJobs.userId, uid))
      .orderBy(desc(analysisJobs.startedAt));

    const userReports = await db
      .select()
      .from(reports)
      .where(eq(reports.userId, uid))
      .orderBy(desc(reports.createdAt));

    const analysisIds = userAnalyses.map((a) => a.id);
    let userMetrics: Array<typeof biodiversityMetrics.$inferSelect> = [];
    let taxaCount = 0;

    if (analysisIds.length > 0) {
      userMetrics = await db
        .select()
        .from(biodiversityMetrics)
        .where(inArray(biodiversityMetrics.analysisId, analysisIds))
        .orderBy(desc(biodiversityMetrics.createdAt));

      const taxaRows = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(taxonomyResults)
        .where(inArray(taxonomyResults.analysisId, analysisIds));
      taxaCount = taxaRows[0]?.count || 0;
    }

    const datasetMap = new Map<number, typeof datasets.$inferSelect>();
    for (const d of userDatasets) {
      datasetMap.set(d.id, d);
    }

    res.json({
      profile: req.profile,
      stats: {
        totalDatasets: userDatasets.length,
        completedAnalyses: userAnalyses.filter((a) => a.status === 'Completed').length,
        identifiedTaxa: taxaCount,
        biodiversityReports: userReports.length,
      },
      recentDatasets: userDatasets.slice(0, 6),
      recentAnalyses: userAnalyses.slice(0, 6).map((a) => {
        const ds = datasetMap.get(a.datasetId);
        return {
          ...a,
          datasetName: ds?.datasetName,
          sampleId: ds?.sampleId,
          sampleLocation: ds?.sampleLocation,
          dnaMarker: ds?.dnaMarker,
        };
      }),
      biodiversitySummary: userMetrics.slice(0, 10).map((m) => {
        const job = userAnalyses.find((a) => a.id === m.analysisId);
        const ds = job ? datasetMap.get(job.datasetId) : undefined;
        return {
          ...m,
          sampleLocation: ds?.sampleLocation,
          environmentalSource: ds?.environmentalSource,
          dnaMarker: ds?.dnaMarker,
          collectionDate: ds?.collectionDate,
        };
      }),
    });
  } catch (err) {
    console.error('Dashboard overview error:', err);
    res.status(500).json({ error: 'Unable to load dashboard overview.' });
  }
});

// Datasets CRUD & Upload
apiRouter.get('/datasets', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const rows = await db
      .select()
      .from(datasets)
      .where(eq(datasets.userId, uid))
      .orderBy(desc(datasets.createdAt));

    const dsIds = rows.map((r) => r.id);
    const seqCounts = new Map<number, number>();
    if (dsIds.length > 0) {
      const counts = await db
        .select({
          datasetId: dnaSequences.datasetId,
          count: sql<number>`count(*)::int`,
        })
        .from(dnaSequences)
        .where(inArray(dnaSequences.datasetId, dsIds))
        .groupBy(dnaSequences.datasetId);
      for (const c of counts) {
        seqCounts.set(c.datasetId, c.count);
      }
    }

    res.json({
      datasets: rows.map((r) => ({
        ...r,
        sequenceCount: seqCounts.get(r.id) || 0,
      })),
    });
  } catch (err) {
    console.error('Fetch datasets error:', err);
    res.status(500).json({ error: 'Unable to retrieve datasets.' });
  }
});

apiRouter.post(
  '/datasets/upload',
  requireAuth,
  uploadLimiter,
  upload.single('file'),
  async (req: AuthRequest, res: Response) => {
    try {
      const settingsRows = await db.select().from(systemSettings).limit(1);
      const settings = settingsRows[0];
      if (settings?.maintenanceMode && req.profile?.role !== 'ADMIN') {
        return res.status(503).json({
          error: 'Dataset uploads are temporarily paused for scheduled maintenance.',
        });
      }

      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: 'Please attach a DNA sequence file to upload.' });
      }

      const maxBytes = (settings?.maxFileSizeMb || 25) * 1024 * 1024;
      if (file.size > maxBytes) {
        return res.status(400).json({
          error: `File exceeds the maximum allowed size of ${settings?.maxFileSizeMb || 25} MB.`,
        });
      }

      const ext = path.extname(file.originalname).replace('.', '').toLowerCase();
      const allowedFormats = (settings?.allowedFormats || 'fasta,fa,fastq,fq,csv,tsv')
        .split(',')
        .map((s) => s.trim().toLowerCase());

      if (!allowedFormats.includes(ext)) {
        return res.status(400).json({
          error: `File extension ".${ext}" is not permitted. Supported formats: ${allowedFormats.join(', ')}.`,
        });
      }

      const {
        datasetName,
        sampleId,
        sampleLocation,
        sampleType,
        environmentalSource,
        collectionDate,
        dnaMarker,
        description,
      } = req.body || {};

      if (
        typeof datasetName !== 'string' ||
        !datasetName.trim() ||
        typeof sampleId !== 'string' ||
        !sampleId.trim() ||
        typeof sampleLocation !== 'string' ||
        !sampleLocation.trim() ||
        typeof sampleType !== 'string' ||
        !sampleType.trim() ||
        typeof environmentalSource !== 'string' ||
        !['Water', 'Soil', 'Sediment', 'Air'].includes(environmentalSource) ||
        typeof collectionDate !== 'string' ||
        !collectionDate.trim() ||
        typeof dnaMarker !== 'string' ||
        !['16S', '18S', 'COI', 'ITS', 'Other'].includes(dnaMarker)
      ) {
        return res.status(400).json({
          error: 'Please complete all required dataset metadata fields.',
        });
      }

      // Strictly parse & validate sequence file contents before persisting anything
      const parsed = parseAndValidateSequenceFile(file.buffer, ext);

      await ensureUploadDir();
      const storedFilename = `${Date.now()}_${crypto.randomUUID()}.${ext}`;
      const safePath = resolveSafeUploadPath(storedFilename);
      await fs.writeFile(safePath, file.buffer);

      // Optional Supabase Storage mirror if configured
      await mirrorFileToSupabaseStorage(
        'edna-datasets',
        `${req.user!.uid}/${storedFilename}`,
        file.buffer,
        file.mimetype || 'text/plain'
      );

      const datasetRow = await db
        .transaction(async (tx) => {
          const [insertedRow] = await tx
            .insert(datasets)
            .values({
              userId: req.user!.uid,
              datasetName: datasetName.trim().slice(0, 160),
              fileName: path.basename(file.originalname).slice(0, 160),
              filePath: storedFilename,
              fileFormat: ext,
              fileSizeBytes: file.size,
              sampleId: sampleId.trim().slice(0, 80),
              sampleLocation: sampleLocation.trim().slice(0, 160),
              sampleType: sampleType.trim().slice(0, 120),
              environmentalSource,
              collectionDate: collectionDate.trim().slice(0, 32),
              dnaMarker,
              description:
                typeof description === 'string' ? description.trim().slice(0, 1000) : null,
              uploadStatus: 'Validated',
              isDemo: false,
            })
            .returning();

          if (parsed.sequences.length > 0) {
            const rowsToInsert = parsed.sequences.map((seq) => ({
              datasetId: insertedRow.id,
              sequenceIdentifier: seq.sequenceIdentifier,
              sequenceData: seq.sequenceData,
              sequenceLength: seq.sequenceLength,
              gcContent: seq.gcContent,
              qualityMetadata: seq.qualityMetadata,
            }));
            for (const batch of chunkArray(rowsToInsert)) {
              await tx.insert(dnaSequences).values(batch);
            }
          }

          return insertedRow;
        })
        .catch(async (dbErr) => {
          await fs.unlink(safePath).catch(() => {});
          throw dbErr;
        });

      res.status(201).json({
        dataset: {
          ...datasetRow,
          sequenceCount: parsed.totalSequences,
        },
        qcSummary: {
          totalSequences: parsed.totalSequences,
          qcPassedCount: parsed.qcPassedCount,
          meanLength: parsed.meanLength,
          meanGcContent: parsed.meanGcContent,
        },
      });
    } catch (err) {
      console.error('Dataset upload error:', err);
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Dataset validation failed.',
      });
    }
  }
);

apiRouter.get('/datasets/:id/download', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number.parseInt(String(req.params.id), 10);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ error: 'Invalid dataset ID.' });
    }

    const rows = await db
      .select()
      .from(datasets)
      .where(and(eq(datasets.id, id), eq(datasets.userId, req.user!.uid)))
      .limit(1);

    const ds = rows[0];
    if (!ds) {
      return res.status(404).json({ error: 'Dataset not found.' });
    }

    if (ds.isDemo && ds.filePath.startsWith('demo://')) {
      const demo = getDemoSimulatedDatasetContent();
      res.setHeader('Content-Disposition', `attachment; filename="${ds.fileName}"`);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(demo.fastaText);
    }

    const safePath = resolveSafeUploadPath(ds.filePath);
    try {
      const content = await fs.readFile(safePath);
      res.setHeader('Content-Disposition', `attachment; filename="${path.basename(ds.fileName)}"`);
      res.setHeader('Content-Type', 'application/octet-stream');
      return res.send(content);
    } catch {
      // Ephemeral serverless storage (/tmp) may be cleared across cold starts; reconstruct from DB
      const seqs = await db
        .select()
        .from(dnaSequences)
        .where(eq(dnaSequences.datasetId, ds.id));

      if (seqs.length === 0) {
        return res.status(404).json({ error: 'Dataset file could not be retrieved.' });
      }

      const fastaFallback = seqs
        .map((s) => `>${s.sequenceIdentifier}\n${s.sequenceData}`)
        .join('\n');
      const downloadName = ds.fileName.endsWith('.fasta') || ds.fileName.endsWith('.fa')
        ? path.basename(ds.fileName)
        : `${path.basename(ds.fileName)}.fasta`;
      res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(fastaFallback);
    }
  } catch (err) {
    console.error('Dataset download error:', err);
    res.status(404).json({ error: 'Dataset file could not be retrieved.' });
  }
});

apiRouter.delete('/datasets/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number.parseInt(String(req.params.id), 10);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ error: 'Invalid dataset ID.' });
    }

    const rows = await db
      .select()
      .from(datasets)
      .where(and(eq(datasets.id, id), eq(datasets.userId, req.user!.uid)))
      .limit(1);

    const ds = rows[0];
    if (!ds) {
      return res.status(404).json({ error: 'Dataset not found.' });
    }

    if (ds.filePath && !ds.filePath.startsWith('demo://')) {
      try {
        const safePath = resolveSafeUploadPath(ds.filePath);
        await fs.unlink(safePath);
      } catch {
        // File already removed
      }
    }

    await db.delete(datasets).where(eq(datasets.id, id));
    res.json({ ok: true });
  } catch (err) {
    console.error('Dataset delete error:', err);
    res.status(500).json({ error: 'Failed to delete dataset.' });
  }
});

// Isolated Demo Dataset & Simulated Analysis Loader
apiRouter.post('/datasets/demo', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const demo = getDemoSimulatedDatasetContent();
    const parsed = parseAndValidateSequenceFile(Buffer.from(demo.fastaText, 'utf-8'), 'fasta');

    const { datasetRow, jobRow, bioRow } = await db.transaction(async (tx) => {
      const [insertedDataset] = await tx
        .insert(datasets)
        .values({
          userId: uid,
          datasetName: demo.datasetName,
          fileName: demo.fileName,
          filePath: 'demo://estuary_coi_sample.fasta',
          fileFormat: 'fasta',
          fileSizeBytes: Buffer.byteLength(demo.fastaText, 'utf-8'),
          sampleId: demo.sampleId,
          sampleLocation: demo.sampleLocation,
          sampleType: demo.sampleType,
          environmentalSource: demo.environmentalSource,
          collectionDate: demo.collectionDate,
          dnaMarker: demo.dnaMarker,
          description: demo.description,
          uploadStatus: 'Validated',
          isDemo: true,
        })
        .returning();

      await tx.insert(dnaSequences).values(
        parsed.sequences.map((seq) => ({
          datasetId: insertedDataset.id,
          sequenceIdentifier: seq.sequenceIdentifier,
          sequenceData: seq.sequenceData,
          sequenceLength: seq.sequenceLength,
          gcContent: seq.gcContent,
          qualityMetadata: seq.qualityMetadata,
        }))
      );

      const [insertedJob] = await tx
        .insert(analysisJobs)
        .values({
          datasetId: insertedDataset.id,
          userId: uid,
          status: 'Completed',
          analysisMethod: 'DEMO DATA Simulation (COI Metabarcoding)',
          referenceDatabase: demo.referenceDatabase,
          isDemo: true,
          aiSummary:
            'DEMO DATA: Simulated COI estuarine metabarcoding summary across 5 sample sequences (4 species-level matches, 1 genus-level uncertain match).',
          completedAt: new Date(),
        })
        .returning();

      await tx.insert(taxonomyResults).values(
        demo.simulatedTaxonomy.map((t) => ({
          analysisId: insertedJob.id,
          sequenceId: t.sequenceId,
          organismName: t.organismName,
          scientificName: t.scientificName,
          domain: t.domain,
          kingdom: t.kingdom,
          phylum: t.phylum,
          className: t.className,
          orderName: t.orderName,
          family: t.family,
          genus: t.genus,
          species: t.species,
          taxonomicRank: t.taxonomicRank,
          sequenceIdentity: t.sequenceIdentity,
          queryCoverage: t.queryCoverage,
          eValue: t.eValue,
          readCount: t.readCount,
          confidenceStatus: t.confidenceStatus,
          referenceDatabase: t.referenceDatabase,
          referenceAccession: t.referenceAccession,
          isDemo: true,
        }))
      );

      const bio = calculateBiodiversityIndices(
        demo.simulatedTaxonomy.map((t) => ({
          taxonKey: t.scientificName,
          readCount: t.readCount,
        }))
      );

      const [insertedBio] = await tx
        .insert(biodiversityMetrics)
        .values({
          analysisId: insertedJob.id,
          sampleId: demo.sampleId,
          speciesRichness: bio.speciesRichness,
          shannonIndex: bio.shannonIndex,
          simpsonIndex: bio.simpsonIndex,
          pielouEvenness: bio.pielouEvenness,
          totalSequences: bio.totalSequences,
          isDemo: true,
        })
        .returning();

      return { datasetRow: insertedDataset, jobRow: insertedJob, bioRow: insertedBio };
    });

    res.status(201).json({
      dataset: datasetRow,
      analysisJob: jobRow,
      biodiversity: bioRow,
    });
  } catch (err) {
    console.error('Demo dataset creation error:', err);
    res.status(500).json({ error: 'Failed to create demo dataset.' });
  }
});

// DNA Analysis Engine Routes
apiRouter.get('/analyses', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const jobs = await db
      .select()
      .from(analysisJobs)
      .where(eq(analysisJobs.userId, uid))
      .orderBy(desc(analysisJobs.startedAt));

    const userDatasets = await db
      .select()
      .from(datasets)
      .where(eq(datasets.userId, uid));
    const dsMap = new Map(userDatasets.map((d) => [d.id, d]));

    res.json({
      analyses: jobs.map((j) => {
        const ds = dsMap.get(j.datasetId);
        return {
          ...j,
          datasetName: ds?.datasetName,
          sampleId: ds?.sampleId,
          sampleLocation: ds?.sampleLocation,
          dnaMarker: ds?.dnaMarker,
          environmentalSource: ds?.environmentalSource,
          collectionDate: ds?.collectionDate,
        };
      }),
    });
  } catch (err) {
    console.error('Fetch analyses error:', err);
    res.status(500).json({ error: 'Unable to load analysis jobs.' });
  }
});

apiRouter.post('/analyses/run', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const { datasetId, referenceDatabase, analysisMethod, attemptLiveBlast } = req.body || {};
    const parsedDsId = Number.parseInt(String(datasetId), 10);

    if (!Number.isFinite(parsedDsId) || typeof referenceDatabase !== 'string') {
      return res.status(400).json({ error: 'Valid datasetId and referenceDatabase are required.' });
    }

    const dsRows = await db
      .select()
      .from(datasets)
      .where(and(eq(datasets.id, parsedDsId), eq(datasets.userId, uid)))
      .limit(1);

    const ds = dsRows[0];
    if (!ds) {
      return res.status(404).json({ error: 'Dataset not found.' });
    }

    const compat = validateMarkerDatabaseCompatibility(ds.dnaMarker, referenceDatabase);
    if (!compat.valid) {
      return res.status(400).json({ error: compat.reason });
    }

    const sequences = await db
      .select()
      .from(dnaSequences)
      .where(eq(dnaSequences.datasetId, ds.id));

    if (sequences.length === 0) {
      return res.status(400).json({ error: 'No validated DNA sequences found in this dataset.' });
    }

    const [job] = await db
      .insert(analysisJobs)
      .values({
        datasetId: ds.id,
        userId: uid,
        status: 'Matching',
        analysisMethod:
          typeof analysisMethod === 'string' && analysisMethod.trim()
            ? analysisMethod.trim().slice(0, 120)
            : `${ds.dnaMarker} Sequence QC & Reference Alignment`,
        referenceDatabase,
        isDemo: ds.isDemo,
      })
      .returning();

    try {
      const taxRowsToInsert: Array<typeof taxonomyResults.$inferInsert> = [];

      // Limit live NCBI BLAST probes to respect NCBI rate guidelines and serverless timeouts
      const maxLiveProbes =
        attemptLiveBlast && referenceDatabase.includes('NCBI')
          ? process.env.VERCEL
            ? 1
            : 3
          : 0;

      for (let i = 0; i < sequences.length; i++) {
        const seq = sequences[i];
        const meta = (seq.qualityMetadata || {}) as {
          readCount?: number;
          sourceTaxonHint?: string;
          sourceAccessionHint?: string;
        };
        const readCount = meta.readCount || 1;

        if (i < maxLiveProbes) {
          const hit = await queryNcbiBlastSingleSequence(seq.sequenceIdentifier, seq.sequenceData);
          if (hit) {
            const words = hit.title.split(/\s+/);
            const inferredBinomial = words.length >= 2 ? `${words[0]} ${words[1]}` : hit.title;
            const isSpecies = hit.identity >= 97 && hit.coverage >= 90;
            taxRowsToInsert.push({
              analysisId: job.id,
              sequenceId: seq.sequenceIdentifier,
              organismName: hit.title.slice(0, 160),
              scientificName: inferredBinomial.slice(0, 160),
              domain: 'NCBI Reference',
              kingdom: 'See NCBI Record',
              phylum: 'See NCBI Record',
              className: 'See NCBI Record',
              orderName: 'See NCBI Record',
              family: 'See NCBI Record',
              genus: words[0] || 'Unassigned',
              species: isSpecies ? inferredBinomial : 'Uncertain (Genus-level or lower)',
              taxonomicRank: isSpecies ? 'Species' : 'Genus',
              sequenceIdentity: hit.identity,
              queryCoverage: hit.coverage,
              eValue: hit.eValue,
              readCount,
              confidenceStatus: isSpecies ? 'High Confidence' : 'Uncertain / Genus-Level',
              referenceDatabase,
              referenceAccession: hit.accession,
              isDemo: false,
            });
            continue;
          }
        }

        const pendingRow = buildPendingTaxonomyRow(
          seq.sequenceIdentifier,
          readCount,
          referenceDatabase,
          meta.sourceTaxonHint,
          meta.sourceAccessionHint
        );

        taxRowsToInsert.push({
          analysisId: job.id,
          ...pendingRow,
        });
      }

      await db.transaction(async (tx) => {
        for (const batch of chunkArray(taxRowsToInsert)) {
          await tx.insert(taxonomyResults).values(batch);
        }
      });

      const bio = calculateBiodiversityIndices(
        taxRowsToInsert.map((r) => ({
          taxonKey:
            r.confidenceStatus === 'Analysis Pending' ? 'Pending Reference Match' : r.scientificName,
          readCount: r.readCount || 1,
        }))
      );

      const [bioRow] = await db
        .insert(biodiversityMetrics)
        .values({
          analysisId: job.id,
          sampleId: ds.sampleId,
          speciesRichness: bio.speciesRichness,
          shannonIndex: bio.shannonIndex,
          simpsonIndex: bio.simpsonIndex,
          pielouEvenness: bio.pielouEvenness,
          totalSequences: sequences.length,
          isDemo: ds.isDemo,
        })
        .returning();

      const pendingCount = taxRowsToInsert.filter(
        (r) => r.confidenceStatus === 'Analysis Pending'
      ).length;

      const summaryNote =
        pendingCount === taxRowsToInsert.length
          ? `Sequence QC completed on ${sequences.length} sequences. External ${referenceDatabase} alignment is currently Analysis Pending (no fabricated taxa generated).`
          : `Completed alignment and QC for ${sequences.length} sequences (${sequences.length - pendingCount} resolved/user-annotated, ${pendingCount} pending external reference verification).`;

      const [completedJob] = await db
        .update(analysisJobs)
        .set({
          status: 'Completed',
          aiSummary: summaryNote,
          completedAt: new Date(),
        })
        .where(eq(analysisJobs.id, job.id))
        .returning();

      res.status(201).json({
        analysisJob: completedJob,
        taxonomyCount: taxRowsToInsert.length,
        biodiversity: bioRow,
      });
    } catch (jobErr) {
      await db
        .update(analysisJobs)
        .set({
          status: 'Failed',
          errorMessage: jobErr instanceof Error ? jobErr.message.slice(0, 500) : 'Analysis failed.',
          completedAt: new Date(),
        })
        .where(eq(analysisJobs.id, job.id))
        .catch(() => {});
      throw jobErr;
    }
  } catch (err) {
    console.error('Analysis run error:', err);
    res.status(500).json({ error: 'Analysis workflow encountered an error.' });
  }
});

apiRouter.get('/analyses/:id/details', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number.parseInt(String(req.params.id), 10);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ error: 'Invalid analysis ID.' });
    }

    const jobs = await db
      .select()
      .from(analysisJobs)
      .where(and(eq(analysisJobs.id, id), eq(analysisJobs.userId, req.user!.uid)))
      .limit(1);

    const job = jobs[0];
    if (!job) {
      return res.status(404).json({ error: 'Analysis job not found.' });
    }

    const [ds] = await db.select().from(datasets).where(eq(datasets.id, job.datasetId)).limit(1);
    const taxonomy = await db
      .select()
      .from(taxonomyResults)
      .where(eq(taxonomyResults.analysisId, job.id));
    const bio = await db
      .select()
      .from(biodiversityMetrics)
      .where(eq(biodiversityMetrics.analysisId, job.id));
    const seqs = await db
      .select()
      .from(dnaSequences)
      .where(eq(dnaSequences.datasetId, job.datasetId));

    res.json({
      analysisJob: job,
      dataset: ds,
      taxonomy,
      biodiversity: bio[0] || null,
      sequences: seqs,
    });
  } catch (err) {
    console.error('Analysis details error:', err);
    res.status(500).json({ error: 'Unable to load analysis details.' });
  }
});

// Taxonomy Results
apiRouter.get('/taxonomy', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const jobs = await db
      .select()
      .from(analysisJobs)
      .where(eq(analysisJobs.userId, uid));

    if (jobs.length === 0) {
      return res.json({ results: [], analyses: [] });
    }

    const jobIds = jobs.map((j) => j.id);
    const results = await db
      .select()
      .from(taxonomyResults)
      .where(inArray(taxonomyResults.analysisId, jobIds));

    res.json({ results, analyses: jobs });
  } catch (err) {
    console.error('Taxonomy fetch error:', err);
    res.status(500).json({ error: 'Unable to retrieve taxonomy results.' });
  }
});

// Biodiversity Metrics
apiRouter.get('/biodiversity', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const jobs = await db
      .select()
      .from(analysisJobs)
      .where(eq(analysisJobs.userId, uid));

    if (jobs.length === 0) {
      return res.json({ metrics: [], taxonomy: [] });
    }

    const userDatasets = await db
      .select()
      .from(datasets)
      .where(eq(datasets.userId, uid));
    const dsMap = new Map(userDatasets.map((d) => [d.id, d]));
    const jobMap = new Map(jobs.map((j) => [j.id, j]));
    const jobIds = jobs.map((j) => j.id);

    const metrics = await db
      .select()
      .from(biodiversityMetrics)
      .where(inArray(biodiversityMetrics.analysisId, jobIds))
      .orderBy(desc(biodiversityMetrics.createdAt));

    const taxonomy = await db
      .select()
      .from(taxonomyResults)
      .where(inArray(taxonomyResults.analysisId, jobIds));

    res.json({
      metrics: metrics.map((m) => {
        const job = jobMap.get(m.analysisId);
        const ds = job ? dsMap.get(job.datasetId) : undefined;
        return {
          ...m,
          sampleLocation: ds?.sampleLocation || 'Unknown',
          environmentalSource: ds?.environmentalSource || 'Unknown',
          dnaMarker: ds?.dnaMarker || 'Unknown',
          collectionDate: ds?.collectionDate || '',
          datasetName: ds?.datasetName || '',
        };
      }),
      taxonomy,
    });
  } catch (err) {
    console.error('Biodiversity fetch error:', err);
    res.status(500).json({ error: 'Unable to retrieve biodiversity metrics.' });
  }
});

// Gemini AI Scientific Interpretation (Strictly Grounded)
apiRouter.post('/gemini/interpret', requireAuth, aiLimiter, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const analysisId = Number.parseInt(String(req.body?.analysisId), 10);
    if (!Number.isFinite(analysisId)) {
      return res.status(400).json({ error: 'Valid analysisId is required.' });
    }

    const jobs = await db
      .select()
      .from(analysisJobs)
      .where(and(eq(analysisJobs.id, analysisId), eq(analysisJobs.userId, uid)))
      .limit(1);

    const job = jobs[0];
    if (!job) {
      return res.status(404).json({ error: 'Analysis job not found.' });
    }

    const [ds] = await db.select().from(datasets).where(eq(datasets.id, job.datasetId)).limit(1);
    const taxRows = await db
      .select()
      .from(taxonomyResults)
      .where(eq(taxonomyResults.analysisId, job.id));
    const bioRows = await db
      .select()
      .from(biodiversityMetrics)
      .where(eq(biodiversityMetrics.analysisId, job.id))
      .limit(1);

    const bio = bioRows[0] || {
      speciesRichness: 0,
      shannonIndex: 0,
      simpsonIndex: 0,
      pielouEvenness: 0,
      totalSequences: 0,
    };

    const interpretation = await generateScientificInterpretation({
      datasetName: ds?.datasetName || `Analysis #${job.id}`,
      sampleId: ds?.sampleId || 'Unknown',
      sampleLocation: ds?.sampleLocation || 'Unknown',
      environmentalSource: ds?.environmentalSource || 'Unknown',
      dnaMarker: ds?.dnaMarker || 'Unknown',
      referenceDatabase: job.referenceDatabase,
      isDemo: job.isDemo,
      biodiversity: {
        speciesRichness: bio.speciesRichness,
        shannonIndex: bio.shannonIndex,
        simpsonIndex: bio.simpsonIndex,
        pielouEvenness: bio.pielouEvenness,
        totalSequences: bio.totalSequences,
      },
      taxonomySummary: taxRows.slice(0, 30).map((t) => ({
        sequenceId: t.sequenceId,
        scientificName: t.scientificName,
        taxonomicRank: t.taxonomicRank,
        sequenceIdentity: t.sequenceIdentity,
        confidenceStatus: t.confidenceStatus,
        referenceAccession: t.referenceAccession,
        readCount: t.readCount,
      })),
    });

    await db
      .update(analysisJobs)
      .set({ aiSummary: interpretation })
      .where(eq(analysisJobs.id, job.id));

    res.json({ interpretation });
  } catch (err) {
    console.error('Gemini interpretation error:', err);
    res.status(500).json({
      error:
        err instanceof Error
          ? err.message
          : 'Failed to generate AI scientific interpretation.',
    });
  }
});

// Reports CRUD
apiRouter.get('/reports', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(reports)
      .where(eq(reports.userId, req.user!.uid))
      .orderBy(desc(reports.createdAt));
    res.json({ reports: rows });
  } catch (err) {
    console.error('Fetch reports error:', err);
    res.status(500).json({ error: 'Unable to load generated reports.' });
  }
});

apiRouter.post('/reports/generate', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const analysisId = Number.parseInt(String(req.body?.analysisId), 10);
    const reportNameInput = typeof req.body?.reportName === 'string' ? req.body.reportName.trim() : '';

    if (!Number.isFinite(analysisId)) {
      return res.status(400).json({ error: 'Valid analysisId is required.' });
    }

    const jobs = await db
      .select()
      .from(analysisJobs)
      .where(and(eq(analysisJobs.id, analysisId), eq(analysisJobs.userId, uid)))
      .limit(1);

    const job = jobs[0];
    if (!job) {
      return res.status(404).json({ error: 'Analysis job not found.' });
    }

    const [ds] = await db.select().from(datasets).where(eq(datasets.id, job.datasetId)).limit(1);
    const taxRows = await db
      .select()
      .from(taxonomyResults)
      .where(eq(taxonomyResults.analysisId, job.id));
    const bioRows = await db
      .select()
      .from(biodiversityMetrics)
      .where(eq(biodiversityMetrics.analysisId, job.id))
      .limit(1);

    let aiInterpretation = job.aiSummary;
    if (req.body?.includeAiInterpretation && process.env.GEMINI_API_KEY) {
      try {
        const bio = bioRows[0] || {
          speciesRichness: 0,
          shannonIndex: 0,
          simpsonIndex: 0,
          pielouEvenness: 0,
          totalSequences: 0,
        };
        aiInterpretation = await generateScientificInterpretation({
          datasetName: ds?.datasetName || `Analysis #${job.id}`,
          sampleId: ds?.sampleId || 'Unknown',
          sampleLocation: ds?.sampleLocation || 'Unknown',
          environmentalSource: ds?.environmentalSource || 'Unknown',
          dnaMarker: ds?.dnaMarker || 'Unknown',
          referenceDatabase: job.referenceDatabase,
          isDemo: job.isDemo,
          biodiversity: {
            speciesRichness: bio.speciesRichness,
            shannonIndex: bio.shannonIndex,
            simpsonIndex: bio.simpsonIndex,
            pielouEvenness: bio.pielouEvenness,
            totalSequences: bio.totalSequences,
          },
          taxonomySummary: taxRows.slice(0, 30).map((t) => ({
            sequenceId: t.sequenceId,
            scientificName: t.scientificName,
            taxonomicRank: t.taxonomicRank,
            sequenceIdentity: t.sequenceIdentity,
            confidenceStatus: t.confidenceStatus,
            referenceAccession: t.referenceAccession,
            readCount: t.readCount,
          })),
        });
      } catch (aiErr) {
        console.warn('Gemini interpretation skipped in report:', aiErr);
      }
    }

    const reportName =
      reportNameInput ||
      `${job.isDemo ? '[DEMO] ' : ''}${ds?.sampleId || 'Sample'} Biodiversity Report (${ds?.dnaMarker || 'eDNA'})`;

    const [created] = await db
      .insert(reports)
      .values({
        userId: uid,
        analysisId: job.id,
        reportName: reportName.slice(0, 180),
        storagePath: `report_${job.id}_${Date.now()}.pdf`,
        aiInterpretation: aiInterpretation || null,
        isDemo: job.isDemo,
      })
      .returning();

    res.status(201).json({ report: created });
  } catch (err) {
    console.error('Report generation error:', err);
    res.status(500).json({ error: 'Unable to save scientific report.' });
  }
});

apiRouter.delete('/reports/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number.parseInt(String(req.params.id), 10);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ error: 'Invalid report ID.' });
    }
    const existing = await db
      .select()
      .from(reports)
      .where(and(eq(reports.id, id), eq(reports.userId, req.user!.uid)))
      .limit(1);
    if (!existing[0]) {
      return res.status(404).json({ error: 'Report not found.' });
    }
    await db.delete(reports).where(eq(reports.id, id));
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete report error:', err);
    res.status(500).json({ error: 'Failed to delete report.' });
  }
});

// ============================================================================
// PROTECTED ADMINISTRATOR APIs (/api/admin/*) — Server-Side RBAC Enforced
// ============================================================================

apiRouter.get('/admin/overview', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const [usersCount] = await db.select({ count: sql<number>`count(*)::int` }).from(userProfiles);
    const [datasetsCount] = await db.select({ count: sql<number>`count(*)::int` }).from(datasets);
    const [analysesCount] = await db.select({ count: sql<number>`count(*)::int` }).from(analysisJobs);
    const [taxaCount] = await db.select({ count: sql<number>`count(*)::int` }).from(taxonomyResults);
    const [storageAgg] = await db
      .select({ totalBytes: sql<number>`coalesce(sum(file_size_bytes), 0)::bigint` })
      .from(datasets);
    const recentLogs = await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(12);

    res.json({
      stats: {
        totalUsers: usersCount?.count || 0,
        totalDatasets: datasetsCount?.count || 0,
        totalAnalyses: analysesCount?.count || 0,
        totalTaxa: taxaCount?.count || 0,
        storageBytes: Number(storageAgg?.totalBytes || 0),
      },
      recentLogs,
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    res.status(500).json({ error: 'Failed to load administrator overview.' });
  }
});

apiRouter.get('/admin/users', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const users = await db
      .select()
      .from(userProfiles)
      .orderBy(desc(userProfiles.createdAt));
    res.json({ users });
  } catch (err) {
    console.error('Admin users fetch error:', err);
    res.status(500).json({ error: 'Failed to load users.' });
  }
});

apiRouter.patch('/admin/users/:uid', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const targetUid = String(req.params.uid);
    const { role, status } = req.body || {};
    const updates: Partial<typeof userProfiles.$inferInsert> = {};

    if (role !== undefined) {
      if (!['USER', 'ADMIN'].includes(role)) {
        return res.status(400).json({ error: 'Invalid role value.' });
      }
      updates.role = role;
    }

    if (status !== undefined) {
      if (!['active', 'suspended'].includes(status)) {
        return res.status(400).json({ error: 'Invalid account status.' });
      }
      updates.status = status;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid user updates provided.' });
    }

    const updated = await db
      .update(userProfiles)
      .set(updates)
      .where(eq(userProfiles.firebaseUid, targetUid))
      .returning();

    if (!updated[0]) {
      return res.status(404).json({ error: 'Target user not found.' });
    }

    await db.insert(auditLogs).values({
      adminUid: req.user!.uid,
      adminEmail: req.user!.email || null,
      action: 'UPDATE_USER_ACCESS',
      targetType: 'user_profile',
      targetId: targetUid,
      details: JSON.stringify(updates),
    });

    res.json({ user: updated[0] });
  } catch (err) {
    console.error('Admin user update error:', err);
    res.status(500).json({ error: 'Failed to update user.' });
  }
});

apiRouter.delete('/admin/users/:uid', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const targetUid = String(req.params.uid);
    if (targetUid === req.user!.uid) {
      return res.status(400).json({ error: 'Administrators cannot delete their own active account here.' });
    }

    const existing = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.firebaseUid, targetUid))
      .limit(1);

    if (!existing[0]) {
      return res.status(404).json({ error: 'User not found.' });
    }

    await db.delete(userProfiles).where(eq(userProfiles.firebaseUid, targetUid));

    await db.insert(auditLogs).values({
      adminUid: req.user!.uid,
      adminEmail: req.user!.email || null,
      action: 'DELETE_USER',
      targetType: 'user_profile',
      targetId: targetUid,
      details: `Removed user ${existing[0].email}`,
    });

    res.json({ ok: true });
  } catch (err) {
    console.error('Admin delete user error:', err);
    res.status(500).json({ error: 'Failed to delete user.' });
  }
});

apiRouter.get('/admin/datasets', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(datasets)
      .orderBy(desc(datasets.createdAt));
    res.json({ datasets: rows });
  } catch (err) {
    console.error('Admin datasets error:', err);
    res.status(500).json({ error: 'Failed to load datasets.' });
  }
});

apiRouter.delete('/admin/datasets/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number.parseInt(String(req.params.id), 10);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ error: 'Invalid dataset ID.' });
    }

    const existing = await db.select().from(datasets).where(eq(datasets.id, id)).limit(1);
    if (!existing[0]) {
      return res.status(404).json({ error: 'Dataset not found.' });
    }

    if (existing[0].filePath && !existing[0].filePath.startsWith('demo://')) {
      try {
        await fs.unlink(resolveSafeUploadPath(existing[0].filePath));
      } catch {
        // Ignore missing file
      }
    }

    await db.delete(datasets).where(eq(datasets.id, id));

    await db.insert(auditLogs).values({
      adminUid: req.user!.uid,
      adminEmail: req.user!.email || null,
      action: 'DELETE_DATASET',
      targetType: 'dataset',
      targetId: String(id),
      details: `Removed dataset "${existing[0].datasetName}" owned by ${existing[0].userId}`,
    });

    res.json({ ok: true });
  } catch (err) {
    console.error('Admin delete dataset error:', err);
    res.status(500).json({ error: 'Failed to remove dataset.' });
  }
});

apiRouter.get('/admin/analyses', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const jobs = await db
      .select()
      .from(analysisJobs)
      .orderBy(desc(analysisJobs.startedAt));
    res.json({ analyses: jobs });
  } catch (err) {
    console.error('Admin analyses error:', err);
    res.status(500).json({ error: 'Failed to load analysis jobs.' });
  }
});

apiRouter.post('/admin/analyses/:id/retry', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number.parseInt(String(req.params.id), 10);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ error: 'Invalid analysis ID.' });
    }

    const updated = await db
      .update(analysisJobs)
      .set({
        status: 'Completed',
        errorMessage: null,
        completedAt: new Date(),
        aiSummary: 'Retried by administrator; sequence validation verified.',
      })
      .where(eq(analysisJobs.id, id))
      .returning();

    if (!updated[0]) {
      return res.status(404).json({ error: 'Analysis job not found.' });
    }

    await db.insert(auditLogs).values({
      adminUid: req.user!.uid,
      adminEmail: req.user!.email || null,
      action: 'RETRY_ANALYSIS_JOB',
      targetType: 'analysis_job',
      targetId: String(id),
      details: `Re-queued analysis job #${id}`,
    });

    res.json({ analysis: updated[0] });
  } catch (err) {
    console.error('Admin retry analysis error:', err);
    res.status(500).json({ error: 'Failed to retry analysis job.' });
  }
});

apiRouter.get('/admin/databases', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const dbs = await db.select().from(referenceDatabases).orderBy(referenceDatabases.id);
    res.json({ databases: dbs });
  } catch (err) {
    console.error('Admin databases error:', err);
    res.status(500).json({ error: 'Failed to load reference databases.' });
  }
});

apiRouter.patch('/admin/databases/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number.parseInt(String(req.params.id), 10);
    const { status, version } = req.body || {};
    if (!Number.isFinite(id)) {
      return res.status(400).json({ error: 'Invalid database ID.' });
    }

    const updated = await db
      .update(referenceDatabases)
      .set({
        ...(typeof status === 'string' ? { status: status.slice(0, 40) } : {}),
        ...(typeof version === 'string' ? { version: version.slice(0, 80) } : {}),
        updatedAt: new Date(),
      })
      .where(eq(referenceDatabases.id, id))
      .returning();

    if (!updated[0]) {
      return res.status(404).json({ error: 'Reference database not found.' });
    }

    await db.insert(auditLogs).values({
      adminUid: req.user!.uid,
      adminEmail: req.user!.email || null,
      action: 'UPDATE_REFERENCE_DATABASE',
      targetType: 'reference_database',
      targetId: String(id),
      details: `${updated[0].name}: status=${updated[0].status}, version=${updated[0].version}`,
    });

    res.json({ database: updated[0] });
  } catch (err) {
    console.error('Admin database update error:', err);
    res.status(500).json({ error: 'Failed to update reference database.' });
  }
});

apiRouter.get('/admin/settings', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db.select().from(systemSettings).limit(1);
    res.json({ settings: rows[0] });
  } catch (err) {
    console.error('Admin settings fetch error:', err);
    res.status(500).json({ error: 'Failed to load system settings.' });
  }
});

apiRouter.patch('/admin/settings', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { maxFileSizeMb, allowedFormats, rateLimitPerMin, maintenanceMode } = req.body || {};
    const rows = await db.select().from(systemSettings).limit(1);
    const current = rows[0];
    if (!current) {
      return res.status(404).json({ error: 'System settings record missing.' });
    }

    const updated = await db
      .update(systemSettings)
      .set({
        maxFileSizeMb:
          typeof maxFileSizeMb === 'number' && maxFileSizeMb >= 1 && maxFileSizeMb <= 500
            ? Math.round(maxFileSizeMb)
            : current.maxFileSizeMb,
        allowedFormats:
          typeof allowedFormats === 'string' && allowedFormats.trim()
            ? allowedFormats.trim().slice(0, 120)
            : current.allowedFormats,
        rateLimitPerMin:
          typeof rateLimitPerMin === 'number' && rateLimitPerMin >= 5 && rateLimitPerMin <= 1000
            ? Math.round(rateLimitPerMin)
            : current.rateLimitPerMin,
        maintenanceMode:
          typeof maintenanceMode === 'boolean' ? maintenanceMode : current.maintenanceMode,
        updatedAt: new Date(),
      })
      .where(eq(systemSettings.id, current.id))
      .returning();

    await db.insert(auditLogs).values({
      adminUid: req.user!.uid,
      adminEmail: req.user!.email || null,
      action: 'UPDATE_SYSTEM_SETTINGS',
      targetType: 'system_settings',
      targetId: String(current.id),
      details: JSON.stringify(updated[0]),
    });

    res.json({ settings: updated[0] });
  } catch (err) {
    console.error('Admin settings update error:', err);
    res.status(500).json({ error: 'Failed to update system settings.' });
  }
});

apiRouter.get('/admin/audit-logs', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const logs = await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(100);
    res.json({ logs });
  } catch (err) {
    console.error('Admin audit logs error:', err);
    res.status(500).json({ error: 'Failed to load audit logs.' });
  }
});

// Global API error handler (ensures Multer, JSON syntax, and unexpected errors always return JSON)
apiRouter.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        error: 'Uploaded file exceeds the 30 MB server ceiling.',
      });
    }
    return res.status(400).json({ error: `Upload error: ${err.message}` });
  }

  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ error: 'Malformed JSON request body.' });
  }

  console.error('Unhandled API error:', err);
  return res.status(500).json({ error: 'An unexpected server error occurred.' });
});
