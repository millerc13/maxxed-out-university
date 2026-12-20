'use client';

import { useMemo, useState } from 'react';

/**
 * Read-only registrant list for one Masterclass webinar (data from the Masterclass platform, fetched server-side).
 * Search by name or email, filter by date and ticket. Changes (cancel, grant VIP, attendance) happen in the
 * Masterclass staff panel in HighLevel.
 */

export type RegistrantRowView = {
  id: string;
  name: string | null;
  email: string;
  sessionId: string;
  sessionLabel: string | null;
  ticket: string;
  vipStatus: string;
  attendance: string;
  /** Pre-formatted on the server (Eastern time) so server and browser render the same text. */
  registeredLabel: string;
};

export type SessionOption = { id: string; label: string; registered: number };

const input =
  'w-full rounded-lg border border-black/10 bg-surface dark:border-white/15 px-3 py-2 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20';

const TICKET_FILTERS = [
  { value: 'all', label: 'Free + VIP' },
  { value: 'free', label: 'Free only' },
  { value: 'vip', label: 'VIP only' },
  { value: 'attended', label: 'Attended' },
] as const;

function TicketBadge({ row }: { row: RegistrantRowView }) {
  if (row.ticket === 'vip') {
    return (
      <span className="rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:text-gold">
        VIP{row.vipStatus === 'paid' ? ' · paid' : ''}
      </span>
    );
  }
  return <span className="rounded-full bg-brand-tint px-2 py-0.5 text-[10px] font-bold uppercase text-brand">Free</span>;
}

function AttendanceBadge({ attendance }: { attendance: string }) {
  if (attendance === 'attended') {
    return <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">Attended</span>;
  }
  if (attendance === 'no_show') {
    return <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase text-red-600">No-show</span>;
  }
  return null;
}

const Chevron = () => (
  <svg viewBox="0 0 24 24" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m6 9 6 6 6-6" />
  </svg>
);

export function MasterclassRegistrants({
  rows,
  sessions,
  defaultSessionId,
  truncated,
}: {
  rows: RegistrantRowView[];
  sessions: SessionOption[];
  defaultSessionId: string;
  truncated: boolean;
}) {
  const [q, setQ] = useState('');
  const [ticket, setTicket] = useState<(typeof TICKET_FILTERS)[number]['value']>('all');
  const [sessionId, setSessionId] = useState(defaultSessionId);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (sessionId === '' || r.sessionId === sessionId) &&
        (ticket === 'all' || (ticket === 'attended' ? r.attendance === 'attended' : r.ticket === ticket)) &&
        (!term || `${r.name ?? ''} ${r.email}`.toLowerCase().includes(term)),
    );
  }, [rows, q, ticket, sessionId]);

  const inScope = sessionId === '' ? rows : rows.filter((r) => r.sessionId === sessionId);

  return (
    <div>
      <div className="mb-3 space-y-2">
        <input className={input} placeholder="Search name or email…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search registrants" />
        <div className={`grid gap-2 ${sessions.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {sessions.length > 1 && (
            <div className="relative">
              <select className={`${input} appearance-none pr-9`} value={sessionId} onChange={(e) => setSessionId(e.target.value)} aria-label="Filter by date">
                <option value="">All dates</option>
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label} ({s.registered})
                  </option>
                ))}
              </select>
              <Chevron />
            </div>
          )}
          <div className="relative">
            <select className={`${input} appearance-none pr-9`} value={ticket} onChange={(e) => setTicket(e.target.value as typeof ticket)} aria-label="Filter by ticket">
              {TICKET_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </select>
            <Chevron />
          </div>
        </div>
        <p className="text-xs font-semibold text-ink-muted">
          <span className="tabular-nums">{filtered.length}</span> of <span className="tabular-nums">{inScope.length}</span> · newest first
          {truncated && <span className="ml-1">(showing the newest {rows.length.toLocaleString()})</span>}
        </p>
      </div>

      {/* Mobile: cards, no sideways scroll. */}
      <div className="space-y-2 md:hidden">
        {filtered.map((r) => (
          <div key={r.id} className="rounded-xl border border-black/10 bg-surface p-3 dark:border-white/10">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">{r.name || '—'}</p>
                <p className="truncate text-sm text-ink-body">{r.email}</p>
              </div>
              <div className="flex flex-none flex-col items-end gap-1">
                <TicketBadge row={r} />
                <AttendanceBadge attendance={r.attendance} />
              </div>
            </div>
            <p className="mt-2 text-[11px] text-ink-muted">
              Signed up {r.registeredLabel}
              {sessionId === '' && r.sessionLabel ? ` · for ${r.sessionLabel}` : ''}
            </p>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="rounded-xl border border-dashed border-black/15 p-6 text-center text-ink-muted dark:border-white/15">No registrants match.</p>
        )}
      </div>

      {/* Desktop: table. */}
      <div className="hidden overflow-x-auto rounded-xl border border-black/10 md:block">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-canvas text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Email</th>
              <th className="p-3">Ticket</th>
              <th className="p-3">Attendance</th>
              {sessionId === '' && <th className="p-3">Date</th>}
              <th className="p-3">Signed up (ET)</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.id} className="border-t border-black/5 hover:bg-canvas/60">
                <td className="p-3 font-medium text-ink">{r.name || '—'}</td>
                <td className="p-3 text-ink-body">{r.email}</td>
                <td className="p-3"><TicketBadge row={r} /></td>
                <td className="p-3">{r.attendance === 'unknown' ? <span className="text-ink-light">—</span> : <AttendanceBadge attendance={r.attendance} />}</td>
                {sessionId === '' && <td className="p-3 text-xs text-ink-muted">{r.sessionLabel ?? '—'}</td>}
                <td className="p-3 whitespace-nowrap text-xs text-ink-muted">{r.registeredLabel}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={6} className="p-6 text-center text-ink-muted">No registrants match.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
