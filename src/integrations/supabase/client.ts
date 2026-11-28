/**
 * Optional external Supabase integration interface.
 * In AI Studio runtime, PostgreSQL is served directly via Cloud SQL (src/db/index.ts),
 * and datasets/reports are stored in confined server-side storage directories.
 * When SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are configured on the server,
 * this module provides the REST integration interface for Supabase Storage mirroring.
 */

export interface SupabaseConfigStatus {
  configured: boolean;
  url: string | null;
  storageBuckets: string[];
}

export function getSupabaseIntegrationStatus(): SupabaseConfigStatus {
  const url = process.env.SUPABASE_URL?.trim() || null;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null;
  return {
    configured: Boolean(url && serviceKey),
    url,
    storageBuckets: ['edna-datasets', 'edna-reports'],
  };
}

export async function mirrorFileToSupabaseStorage(
  bucket: 'edna-datasets' | 'edna-reports',
  objectPath: string,
  content: Buffer,
  contentType: string
): Promise<{ mirrored: boolean; path: string }> {
  const url = process.env.SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceKey) {
    return { mirrored: false, path: objectPath };
  }

  try {
    const cleanUrl = url.replace(/\/+$/, '');
    const targetUrl = `${cleanUrl}/storage/v1/object/${bucket}/${encodeURIComponent(objectPath)}`;
    const response = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        'Content-Type': contentType,
        'x-upsert': 'true',
      },
      body: new Uint8Array(content),
    });
    return { mirrored: response.ok, path: `${bucket}/${objectPath}` };
  } catch {
    return { mirrored: false, path: objectPath };
  }
}
