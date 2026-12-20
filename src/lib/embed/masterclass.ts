/**
 * Counts from the Masterclass platform (maxxed-masterclass, Cloudflare Worker): GET /stats on its hooks host,
 * bearer MASTERCLASS_STATS_TOKEN. Counts and titles only (no registrant details). Null when the token is not
 * set or the platform does not answer, so the dashboard falls back to the old webinar app.
 */

const DEFAULT_URL = 'https://masterclass-hooks.maxxedout.com/stats';

export type MasterclassStats = {
  generatedAt: string;
  summary: {
    upcomingSessions: number;
    upcomingRegistered: number;
    upcomingVip: number;
    registered: number;
    vipPaid: number;
    revenueCents: number;
    attended: number;
  };
  upcoming: Array<{
    webinarTitle: string;
    label: string;
    startsAt: string;
    status: string;
    registered: number;
    vip: number;
    free: number;
    attended: number;
    noShow: number;
  }>;
  webinars: Array<{
    id: string;
    title: string;
    slug: string;
    status: string;
    registered: number;
    vip: number;
    vipPaid: number;
    revenueCents: number;
    attended: number;
    noShow: number;
    nextSessionAt: string | null;
    lastSessionAt: string | null;
  }>;
};

/** `fresh`: skip the 60 s cache (the admin Webinar page); the dashboard embed keeps the cache. */
export async function getMasterclassStats(options: { fresh?: boolean } = {}): Promise<MasterclassStats | null> {
  const token = process.env.MASTERCLASS_STATS_TOKEN;
  if (!token) return null;
  try {
    const res = await fetch(process.env.MASTERCLASS_STATS_URL || DEFAULT_URL, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      ...(options.fresh ? { cache: 'no-store' as const } : { next: { revalidate: 60 } }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as MasterclassStats;
    // Any unexpected shape: null, so the dashboard keeps the old card instead of throwing.
    const ok = json && typeof json === 'object' && json.summary && typeof json.summary === 'object'
      && Array.isArray(json.upcoming) && Array.isArray(json.webinars)
      && json.upcoming.every((row) => row && typeof row.webinarTitle === 'string' && typeof row.label === 'string'
        && typeof row.startsAt === 'string' && Number.isFinite(row.registered) && Number.isFinite(row.vip))
      && json.webinars.every((row) => row && typeof row.title === 'string');
    return ok ? json : null;
  } catch {
    return null;
  }
}
