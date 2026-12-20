'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * The Masterclass staff panel (the same one as in HighLevel), full height inside the admin shell. It signs in
 * through this app: when the panel asks its parent for "user data", we fetch a 60-second signed assertion from
 * /api/masterclass/staff-assertion and post it back to the panel's origin only. Messages from anything other than
 * our own iframe at the panel's origin are ignored.
 */
const PANEL_ORIGIN = 'https://masterclass-staff.maxxedout.com';
const PANEL_URL = `${PANEL_ORIGIN}/?host=university#/`; // opens on the overview (picker defaults to the next webinar)

export function MasterclassPanel() {
  const frameRef = useRef<HTMLIFrameElement>(null);
  // The iframe renders only after the listener is attached, so the panel's first request is never missed.
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const onMessage = async (event: MessageEvent) => {
      const frame = frameRef.current;
      if (!frame || event.origin !== PANEL_ORIGIN || event.source !== frame.contentWindow) return;
      if (!event.data || typeof event.data !== 'object' || event.data.message !== 'REQUEST_USER_DATA') return;
      try {
        const res = await fetch('/api/masterclass/staff-assertion', { method: 'POST', cache: 'no-store', credentials: 'same-origin' });
        if (res.status === 401) {
          setProblem('Your University sign-in ended. Sign in again, then reopen Webinar.');
          return;
        }
        const body = (await res.json().catch(() => null)) as { assertion?: unknown; error?: unknown } | null;
        if (!res.ok || typeof body?.assertion !== 'string') {
          setProblem(typeof body?.error === 'string' ? body.error : 'Masterclass could not sign you in. Reload the page.');
          return;
        }
        frame.contentWindow?.postMessage({ message: 'REQUEST_USER_DATA_RESPONSE', payload: body.assertion }, PANEL_ORIGIN);
        setProblem(null);
      } catch {
        setProblem('No connection. Check your internet, then reload the page.');
      }
    };
    window.addEventListener('message', onMessage);
    setReady(true);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <div className="relative flex h-[calc(100dvh-4rem)] flex-col bg-slate-50">
      {problem && (
        <div role="alert" className="flex-none border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          {problem}
        </div>
      )}
      {ready ? (
        <iframe
          ref={frameRef}
          src={PANEL_URL}
          title="Masterclass"
          allow="clipboard-write"
          referrerPolicy="strict-origin"
          className="block w-full flex-1 border-0"
        />
      ) : (
        <div className="flex flex-1 items-center justify-center text-sm text-gray-500">Loading Masterclass…</div>
      )}
    </div>
  );
}
