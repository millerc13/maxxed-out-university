import Link from 'next/link';
import type { Metadata } from 'next';
import { requireCapability } from '@/lib/admin';
import { getMasterclassRoster } from '@/lib/masterclass-registrants';
import { MasterclassRegistrants, type RegistrantRowView } from '@/components/webinar-admin/MasterclassRegistrants';
import { IconCalendar, IconCheck, IconTicket, IconUsers } from '@/components/webinar-admin/Icons';

/**
 * Masterclass registrants — read-only list for the current Masterclass webinar (masterclass.maxxedout.com), from
 * the platform's GET /registrants (server-side bearer, no-store). Same gate as the rest of /admin/webinar.
 */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Masterclass registrants', robots: { index: false, follow: false } };

const STAFF_PANEL_URL =
  'https://app.gohighlevel.com/v2/location/ZTzlr9OKa82mgQ8vn680/custom-page-link/6b1c66f891e17b47548f5c2f';

const signedUp = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

function daysUntil(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(ms)) return '';
  if (ms <= 0) return 'happening now';
  const h = Math.floor(ms / 3_600_000);
  if (h < 24) return h < 1 ? 'in under an hour' : `in ${h} hour${h === 1 ? '' : 's'}`;
  const d = Math.ceil(ms / 86_400_000);
  return `in ${d} day${d === 1 ? '' : 's'}`;
}

function Notice({ children }: { children: React.ReactNode }) {
  return <div className="card mt-6 border-l-4 border-l-amber-500 p-5 text-sm text-ink-body">{children}</div>;
}

export default async function MasterclassRegistrantsPage({
  searchParams,
}: {
  searchParams: Promise<{ webinar?: string | string[] }>;
}) {
  await requireCapability('webinar:manage');
  const { webinar: webinarParam } = await searchParams;
  const webinarId = typeof webinarParam === 'string' && webinarParam.trim() ? webinarParam.trim().slice(0, 100) : undefined;
  const result = await getMasterclassRoster(webinarId);

  const back = (
    <Link href="/admin/webinar" className="inline-flex items-center gap-1 text-sm font-semibold text-ink-muted transition hover:text-brand">
      ← Webinar
    </Link>
  );

  if (!result.ok) {
    return (
      <div className="webinar-admin">
        {back}
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">Masterclass registrants</h1>
        {result.reason === 'off' && <Notice>The registrant list isn&apos;t connected yet.</Notice>}
        {result.reason === 'not_found' && <Notice>That webinar wasn&apos;t found. <Link href="/admin/webinar/masterclass" className="font-semibold text-brand hover:underline">Show the current one</Link>.</Notice>}
        {result.reason === 'error' && <Notice>The masterclass platform didn&apos;t answer. Refresh in a minute.</Notice>}
      </div>
    );
  }

  const { roster } = result;
  const webinar = roster.webinar;
  if (!webinar) {
    return (
      <div className="webinar-admin">
        {back}
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">Masterclass registrants</h1>
        <Notice>No masterclass webinars yet.</Notice>
      </div>
    );
  }

  // Default to the next upcoming date (a class that started up to 3 hours ago still counts), else all dates.
  const cutoff = Date.now() - 3 * 3_600_000;
  const focus =
    roster.sessions.find((s) => (s.status === 'scheduled' || s.status === 'live') && new Date(s.startsAt).getTime() >= cutoff) ?? null;
  const rows: RegistrantRowView[] = roster.registrants.map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email,
    sessionId: r.sessionId,
    sessionLabel: r.sessionLabel,
    ticket: r.ticket,
    vipStatus: r.vipStatus,
    attendance: r.attendance,
    registeredLabel: Number.isFinite(new Date(r.registeredAt).getTime()) ? signedUp.format(new Date(r.registeredAt)) : '—',
  }));

  const scoped = focus ? roster.registrants.filter((r) => r.sessionId === focus.id) : roster.registrants;
  const registered = focus ? focus.registered : roster.total;
  const vip = focus ? focus.vip : scoped.filter((r) => r.ticket === 'vip').length;
  const attended = focus ? focus.attended : scoped.filter((r) => r.attendance === 'attended').length;
  const tiles = [
    { label: 'Registered', value: registered, icon: IconUsers, tone: 'brand' },
    { label: 'Free', value: Math.max(0, registered - vip), icon: IconTicket, tone: 'brand' },
    { label: 'VIP', value: vip, icon: IconTicket, tone: 'gold' },
    { label: 'Attended', value: attended, icon: IconCheck, tone: 'emerald' },
  ];

  return (
    <div className="webinar-admin">
      {back}
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">Masterclass</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{webinar.title}</h1>
          {focus ? (
            <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-muted">
              <IconCalendar className="h-4 w-4 text-brand" />
              <span>
                <b className="text-ink">{focus.label}</b> · {daysUntil(focus.startsAt)}
              </span>
            </p>
          ) : (
            <p className="mt-1 text-sm text-ink-muted">No upcoming date · showing every date</p>
          )}
        </div>
        <a
          href={STAFF_PANEL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-lg border border-brand/30 px-4 py-2.5 text-sm font-bold text-brand transition hover:bg-brand-tint"
        >
          Manage in HighLevel ↗
        </a>
      </div>

      {roster.webinars.length > 1 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {roster.webinars.map((w) => (
            <Link
              key={w.id}
              href={`/admin/webinar/masterclass?webinar=${encodeURIComponent(w.id)}`}
              className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                w.id === webinar.id ? 'bg-brand text-white' : 'border border-black/10 text-ink-body hover:border-brand hover:text-brand dark:border-white/15'
              }`}
            >
              {w.title}
            </Link>
          ))}
        </div>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="card flex items-center gap-3 p-4">
            <span
              className={`flex h-10 w-10 flex-none items-center justify-center rounded-xl ${
                t.tone === 'emerald'
                  ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400'
                  : t.tone === 'gold'
                    ? 'bg-gold/15 text-amber-600 dark:text-gold'
                    : 'bg-brand-tint text-brand'
              }`}
            >
              <t.icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-2xl font-extrabold tabular-nums text-ink">{t.value}</p>
              <p className="text-xs font-semibold uppercase leading-tight tracking-wide text-ink-muted">{t.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="card mt-5 p-4 sm:p-5">
        <MasterclassRegistrants
          rows={rows}
          sessions={roster.sessions.map((s) => ({ id: s.id, label: s.label, registered: s.registered }))}
          defaultSessionId={focus?.id ?? ''}
          truncated={roster.total > roster.registrants.length}
        />
      </div>
      <p className="mt-3 text-xs text-ink-muted">
        Live from masterclass.maxxedout.com. To cancel, grant VIP or fix attendance, use Manage in HighLevel.
      </p>
    </div>
  );
}
