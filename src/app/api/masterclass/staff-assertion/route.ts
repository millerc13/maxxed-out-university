import { createHmac } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { sessionWithCapability, unauthorized } from '@/lib/api-auth';

/**
 * Signs the current staff member into the Masterclass staff panel framed on /admin/webinar.
 *
 * The panel (masterclass-staff.maxxedout.com, ?host=university) asks this page for "user data"; the page calls this
 * route and hands the panel `mc-univ-v1.<claims>.<hmac>`: HMAC-SHA256 with MASTERCLASS_UNIVERSITY_SSO_SECRET (shared
 * with the Masterclass Worker), valid 60 seconds. The panel trades it for its own 10-minute staff session and asks
 * again before that ends. Claims: University user ID, display name, and whether the user is an ADMIN (Masterclass
 * admin rights). Same gate as the page: signed in with webinar:manage. Never cached, never logged.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PREFIX = 'mc-univ-v1';
const TTL_SECONDS = 60;

export async function POST(req: NextRequest) {
  const session = await sessionWithCapability('webinar:manage');
  if (!session) return unauthorized();

  // Only this site's own pages may ask (the session cookie is SameSite=Lax too).
  const origin = req.headers.get('origin');
  if (!origin || origin !== req.nextUrl.origin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const secret = process.env.MASTERCLASS_UNIVERSITY_SSO_SECRET;
  if (!secret || secret.length < 32) {
    return NextResponse.json({ error: 'Masterclass sign-in is not set up yet.' }, { status: 503 });
  }

  const sub = String(session.user.id);
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(sub)) {
    return NextResponse.json({ error: 'This account cannot sign in to Masterclass.' }, { status: 400 });
  }

  const iat = Math.floor(Date.now() / 1000);
  const claims = {
    sub,
    name: typeof session.user.name === 'string' && session.user.name.trim() ? session.user.name.trim().slice(0, 80) : null,
    admin: session.user.role === 'ADMIN',
    iat,
    exp: iat + TTL_SECONDS,
  };
  const content = `${PREFIX}.${Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url')}`;
  const signature = createHmac('sha256', Buffer.from(secret, 'utf8')).update(content, 'ascii').digest('base64url');

  return NextResponse.json(
    { assertion: `${content}.${signature}` },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
