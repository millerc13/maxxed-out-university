/**
 * Registrants from the Masterclass platform (maxxed-masterclass, Cloudflare Worker): GET /registrants on its hooks
 * host, bearer MASTERCLASS_REGISTRANTS_TOKEN (its own token; the counts-only MASTERCLASS_STATS_TOKEN is refused
 * there). Names and emails, so: server components only, never cached (no-store), never logged.
 */

const DEFAULT_URL = 'https://masterclass-hooks.maxxedout.com/registrants';

export type MasterclassRegistrant = {
  id: string;
  name: string | null;
  email: string;
  sessionId: string;
  sessionLabel: string | null;
  ticket: string;
  vipStatus: string;
  attendance: string;
  registeredAt: string;
};

export type MasterclassRoster = {
  generatedAt: string;
  webinars: Array<{ id: string; title: string; slug: string; nextSessionAt: string | null }>;
  webinar: { id: string; title: string; slug: string; status: string; nextSessionAt: string | null } | null;
  sessions: Array<{
    id: string;
    label: string;
    startsAt: string;
    status: string;
    registered: number;
    vip: number;
    attended: number;
  }>;
  registrants: MasterclassRegistrant[];
  total: number;
};

export type MasterclassRosterResult =
  | { ok: true; roster: MasterclassRoster }
  | { ok: false; reason: 'off' | 'not_found' | 'error' };

const isText = (value: unknown): value is string => typeof value === 'string';
const isTextOrNull = (value: unknown) => value === null || typeof value === 'string';

function valid(json: MasterclassRoster): boolean {
  return Boolean(
    json && typeof json === 'object'
      && Array.isArray(json.webinars) && Array.isArray(json.sessions) && Array.isArray(json.registrants)
      && Number.isFinite(json.total)
      && (json.webinar === null || (json.webinar && isText(json.webinar.id) && isText(json.webinar.title)))
      && json.webinars.every((w) => w && isText(w.id) && isText(w.title) && isTextOrNull(w.nextSessionAt))
      && json.sessions.every((s) => s && isText(s.id) && isText(s.label) && isText(s.startsAt)
        && Number.isFinite(s.registered) && Number.isFinite(s.vip))
      && json.registrants.every((r) => r && isText(r.id) && isText(r.email) && isTextOrNull(r.name)
        && isText(r.sessionId) && isText(r.ticket) && isText(r.attendance) && isText(r.registeredAt)),
  );
}

/** One webinar's active registrants (default: the one with the soonest upcoming session). Never throws. */
export async function getMasterclassRoster(webinarId?: string): Promise<MasterclassRosterResult> {
  const token = process.env.MASTERCLASS_REGISTRANTS_TOKEN;
  if (!token) return { ok: false, reason: 'off' };
  const url = new URL(process.env.MASTERCLASS_REGISTRANTS_URL || DEFAULT_URL);
  if (webinarId) url.searchParams.set('webinarId', webinarId);
  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 404 && webinarId) return { ok: false, reason: 'not_found' };
    if (!res.ok) return { ok: false, reason: 'error' };
    const json = (await res.json()) as MasterclassRoster;
    return valid(json) ? { ok: true, roster: json } : { ok: false, reason: 'error' };
  } catch {
    return { ok: false, reason: 'error' };
  }
}
