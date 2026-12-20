import type { Metadata } from 'next';
import { requireCapability } from '@/lib/admin';
import { MasterclassPanel } from '@/components/admin/MasterclassPanel';

/**
 * Webinar = the Masterclass staff panel (masterclass.maxxedout.com), the same one staff use inside HighLevel:
 * registrants (with the webinar picker), sessions, messages, reminders, broadcasts, landing pages. Signed in through
 * this app (see MasterclassPanel). University ADMINs get Masterclass admin rights; MARKETING/INSTRUCTOR get staff rights.
 */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Webinar', robots: { index: false, follow: false } };

export default async function WebinarPage() {
  await requireCapability('webinar:manage');
  // Cancel the admin shell's padding so the panel uses the whole screen (phones especially).
  return (
    <div className="-m-4 sm:-m-6 lg:-m-8">
      <MasterclassPanel />
    </div>
  );
}
