// Page /emails — état Gmail + candidats de synchronisation (staging).
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { emailMessages } from "@/db/schema";
import { getGmailToken } from "@/lib/gmail/tokens";
import { gmailConfigStatus } from "@/lib/gmail/config";
import { lastSync } from "@/lib/gmail/sync";
import { SyncControls } from "@/components/SyncControls";
import { EmailCandidates } from "@/components/EmailCandidates";
import { canManage, getSession } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { redirect } from "next/navigation";

// Route bloquante : les données dynamiques (DB, params) ne peuvent pas être prérendues.
export const instant = false;

export default async function EmailsPage() {
  const session = await getSession();
  if (!session) redirect("/login?from=%2Femails");
  if (!canManage(session.role)) redirect("/");
  const locale = await getLocale();
  const fr = locale === "fr";

  const status = gmailConfigStatus();
  const last = await lastSync();
  const token = await getGmailToken();
  const pending = await db
    .select()
    .from(emailMessages)
    .where(eq(emailMessages.status, "pending"));

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-4">
        <h1 className="text-xl font-bold text-zinc-900">{fr ? "Gmail — candidats d'incident" : "Gmail — incident candidates"}</h1>
        <p className="mt-1 text-sm text-zinc-500">
          {fr
            ? "Synchronisation Gmail → staging. La création de ticket reste une action humaine."
            : "Gmail synchronization → staging. Ticket creation remains a human action."}
        </p>
      </div>

      <SyncControls configured={status.configured} lastSync={last} accessToken={token?.accessToken ?? undefined} />

      <EmailCandidates messages={pending} canCreateTicket={session.role === "admin" || session.role === "consultant"} />
    </main>
  );
}
