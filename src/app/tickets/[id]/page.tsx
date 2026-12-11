
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { eq, desc, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import {
  canReadTicket,
  canWriteTickets,
  canCreateReports,
  canChangeStatus,
  canAssignTickets,
} from "@/lib/access";
import SessionControls from "@/components/SessionControls";
import ReportForm from "@/components/ReportForm";
import EvaluationForm from "@/components/EvaluationForm";
import PaymentForm from "@/components/PaymentForm";
import { t } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

import { db } from "@/db";
import {
  tickets,
  ticketEvents,
  interventionReports,
  ticketAssignees,
  STATUTS,
  PRIORITES,
} from "@/db/schema";

type PageProps = {
  params: Promise<{ id: string }>;
};

// Route bloquante : les données dynamiques (params DB) ne peuvent pas être prérendues.
export const instant = false;

export default async function TicketDetailPage({ params }: PageProps) {
  const session = await getSession();
  if (!session) redirect(`/login?from=${encodeURIComponent(`/tickets/${(await params).id}`)}`);
  const { id } = await params;
  const locale = await getLocale();

  const [ticket] = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, id))
    .limit(1);

  if (!ticket) {
    notFound();
  }
  if (!canReadTicket(session.role, ticket.assignee, session.email)) notFound();

  const canEdit = canWriteTickets(session.role, ticket.assignee, session.email);
  const canAssign = canAssignTickets(session.role);
  const canStatus = canChangeStatus(session.role, ticket.assignee, session.email);
  const canCreateReport = canCreateReports(session.role, ticket.assignee, session.email);

  const [events, assignees, submittedReports] = await Promise.all([
    db.select().from(ticketEvents).where(eq(ticketEvents.ticketId, id)).orderBy(desc(ticketEvents.changedAt)),
    db.select().from(ticketAssignees).where(eq(ticketAssignees.ticketId, id)),
    db.select().from(interventionReports).where(and(eq(interventionReports.ticketId, id), eq(interventionReports.status, "submitted"))).orderBy(desc(interventionReports.createdAt)),
  ]);

  async function updateTicket(formData: FormData) {
    "use server";

    const currentSession = await getSession();
    if (!currentSession) redirect(`/login?from=${encodeURIComponent(`/tickets/${id}`)}`);
    if (!canWriteTickets(currentSession.role, ticket.assignee, currentSession.email)) redirect("/");

    const status = String(formData.get("status") ?? "");
    const priority = String(formData.get("priority") ?? "");
    const moduleValue = String(formData.get("module") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    const title = String(formData.get("title") ?? "").trim();

    if (!STATUTS.includes(status as (typeof STATUTS)[number]) || !PRIORITES.includes(priority as (typeof PRIORITES)[number]) || !description) {
      throw new Error("Informations invalides. Vérifie la description, le statut et la priorité.");
    }

    const [current] = await db.select().from(tickets).where(eq(tickets.id, id)).limit(1);
    if (!current) notFound();
    if (!canWriteTickets(currentSession.role, current.assignee, currentSession.email)) redirect("/");

    const changes = [
      { field: "status", oldValue: current.status, newValue: status },
      { field: "priority", oldValue: current.priority, newValue: priority },
      { field: "assignee", oldValue: current.assignee, newValue: "" },
      { field: "module", oldValue: current.module, newValue: moduleValue },
      { field: "description", oldValue: current.description, newValue: description },
      { field: "title", oldValue: current.title ?? "", newValue: title },
    ].filter((change) => change.oldValue !== change.newValue);

    await db.transaction(async (tx) => {
      await tx
        .update(tickets)
        .set({
          status: status as typeof current.status,
          priority: priority as typeof current.priority,
          module: moduleValue,
          description,
          title,
        })
        .where(eq(tickets.id, id));

      for (const change of changes) {
        await tx.insert(ticketEvents).values({
          ticketId: id,
          field: change.field,
          oldValue: change.oldValue,
          newValue: change.newValue,
          changedBy: currentSession.name,
        });
      }
    });

    revalidatePath("/");
    revalidatePath(`/tickets/${id}`);
  }

  const dateLabel = (value: Date | string | null | undefined) => {
    if (!value) return "—";
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString(locale === "fr" ? "fr-FR" : "en-US");
  };

  const statusLabel = (status: string) => {
    const map: Record<string, string> = {
      "Not Started": t(locale, "ticketStatusPending"),
      "In Progress": t(locale, "ticketStatusInProgress"),
      "On Hold": t(locale, "ticketStatusOnHold"),
      "Blocked": t(locale, "ticketStatusBlocked"),
      "waiting for Customer": t(locale, "ticketStatusWaitingCustomer"),
      "Closed": t(locale, "ticketStatusClosed"),
    };
    return map[status] || status;
  };

  return (
    <main className="min-h-screen bg-zinc-50 p-4 text-zinc-900 sm:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/" className="text-sm font-medium text-blue-700 hover:underline">
              ← {t(locale, "cancel")}
            </Link>
            <h1 className="mt-3 text-2xl font-bold">{t(locale, "ticketDetails")} {ticket.id}</h1>
            <p className="mt-1 text-sm text-zinc-500">
              {t(locale, "generalInfo")}
            </p>
          </div>
          <SessionControls user={{ name: session.name, email: session.email, role: session.role }} />
          <span className="rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-800">
            {statusLabel(ticket.status)}
          </span>
        </div>

        {/* 1. Informations Générales */}
        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-5 text-lg font-bold">{t(locale, "generalInfo")}</h2>
          <form action={updateTicket} className="space-y-5">
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label htmlFor="title" className="mb-2 block text-sm font-medium">
                  {t(locale, "ticketTitle")}
                </label>
                <input
                  id="title"
                  name="title"
                  defaultValue={ticket.title}
                  readOnly={!canEdit}
                  required
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="module" className="mb-2 block text-sm font-medium">
                  {t(locale, "ticketCategory")}
                </label>
                <select id="module" name="module" defaultValue={ticket.module} disabled={!canEdit} className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-3 text-sm">
                  <option value="">{t(locale, "notSpecified")}</option>
                  {["SAP", "Odoo", "Informatique", "Développement", "Réseau", "Bank", "Bank Treso", "FI_AA", "FI_AP", "FI_AR", "FI_FM", "HCM", "MM_CONTRACT", "MM_INVENTORY", "MM_PROCUREMENT", "BLANK", "CLOTURE", "BASIS"].map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="status" className="mb-2 block text-sm font-medium">
                  {t(locale, "ticketStatus")}
                </label>
                <select id="status" name="status" defaultValue={ticket.status} disabled={!canStatus} required className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-3 text-sm">
                  {STATUTS.map((s) => (
                    <option key={s} value={s}>{statusLabel(s)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="priority" className="mb-2 block text-sm font-medium">
                  {t(locale, "ticketPriority")}
                </label>
                <select id="priority" name="priority" defaultValue={ticket.priority} disabled={!canEdit} required className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-3 text-sm">
                  {PRIORITES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="description" className="mb-2 block text-sm font-medium">
                {t(locale, "ticketDescription")}
              </label>
              <textarea id="description" name="description" defaultValue={ticket.description} readOnly={!canEdit} required rows={5} className="w-full rounded-lg border border-zinc-300 px-3 py-3 text-sm" />
            </div>
            <div className="flex flex-wrap gap-3 border-t border-zinc-100 pt-5">
              {(canEdit || canStatus) && (
                <button type="submit" className="rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800">
                  {t(locale, "saveChanges")}
                </button>
              )}
              <Link href="/" className="rounded-lg border border-zinc-300 px-5 py-3 text-sm font-medium hover:bg-zinc-100">
                {t(locale, "cancel")}
              </Link>
            </div>
          </form>
        </section>

        {/* 2. Informations Demandeur */}
        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-5 text-lg font-bold">{t(locale, "requesterInfo")}</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <p className="text-sm text-zinc-500">{t(locale, "ticketCreatedBy")}</p>
              <p className="mt-1 font-medium">{ticket.createdBy || "—"}</p>
            </div>
            <div>
              <p className="text-sm text-zinc-500">{t(locale, "ticketOpenDate")}</p>
              <p className="mt-1 font-medium">{dateLabel(ticket.openDate)}</p>
            </div>
            <div>
              <p className="text-sm text-zinc-500">{t(locale, "ticketClient")}</p>
              <p className="mt-1 font-medium">{ticket.raisedBy || "—"}</p>
            </div>
            <div>
              <p className="text-sm text-zinc-500">{t(locale, "email")}</p>
              <p className="mt-1 break-words font-medium">{ticket.email || "—"}</p>
            </div>
          </div>
        </section>

        {/* 3. Affectation */}
        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-5 text-lg font-bold">{t(locale, "assignmentInfo")}</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <p className="text-sm text-zinc-500">{t(locale, "ticketAssignee")}</p>
              <p className="mt-1 font-medium">{ticket.assignee || "—"}</p>
            </div>
            <div>
              <p className="text-sm text-zinc-500">{t(locale, "ticketAssignedBy")}</p>
              <p className="mt-1 font-medium">{ticket.assignedBy || "—"}</p>
            </div>
            <div>
              <p className="text-sm text-zinc-500">{t(locale, "ticketAssignedAt")}</p>
              <p className="mt-1 font-medium">{dateLabel(ticket.assignedAt)}</p>
            </div>
            <div>
              <p className="text-sm text-zinc-500">{t(locale, "instructionsLabel")}</p>
              <p className="mt-1 font-medium whitespace-pre-wrap">{ticket.instructions || "—"}</p>
            </div>
            <div>
              <p className="text-sm text-zinc-500">{t(locale, "deadlineLabel")}</p>
              <p className="mt-1 font-medium">{dateLabel(ticket.deadline)}</p>
            </div>
            <div>
              <p className="text-sm text-zinc-500">{t(locale, "ticketCreatedBy")}</p>
              <p className="mt-1 font-medium">{ticket.createdBy || "—"}</p>
            </div>
          </div>
        </section>

        {/* 4. Actions du manager */}
        {canAssign && (
          <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="mb-5 text-lg font-bold">{t(locale, "managerActions")}</h2>
            <p className="mb-4 text-sm text-zinc-500">
              {t(locale, "assignTicket")}
            </p>
            <form action={updateTicket} className="space-y-4">
              <div>
                <label htmlFor="status" className="mb-2 block text-sm font-medium">
                  {t(locale, "ticketStatus")}
                </label>
                <select id="status" name="status" defaultValue={ticket.status} required className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-3 text-sm">
                  {STATUTS.map((s) => (
                    <option key={s} value={s}>{statusLabel(s)}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-3">
                <button type="submit" className="flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700">
                  {t(locale, "saveChanges")}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* 5. Historique du ticket */}
        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-5 text-lg font-bold">{t(locale, "ticketHistory")}</h2>

          {events.length === 0 ? (
            <p className="text-sm text-zinc-500">{t(locale, "noHistory")}</p>
          ) : (
            <div className="space-y-4">
              {events.map((event) => (
                <article key={event.id} className="border-l-2 border-blue-200 pl-4">
                  <div className="flex flex-wrap justify-between gap-2">
                    <p className="font-semibold">{event.field}</p>
                    <p className="text-xs text-zinc-500">{dateLabel(event.changedAt)}</p>
                  </div>
                  <p className="mt-1 break-words text-sm text-zinc-600">
                    {event.oldValue ? event.oldValue : t(locale, "initialValueEmpty")}
                    {" → "}
                    {event.newValue || t(locale, "emptyValue")}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    {t(locale, "changedBy")} : {event.changedBy || "application"}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        {canCreateReport && (
          <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="mb-5 text-lg font-bold">{locale === "fr" ? "Compte rendu d'intervention" : "Intervention report"}</h2>
            <p className="mb-4 text-sm text-zinc-500">
              {locale === "fr"
                ? "Déclarez l'intervention réalisée sur ce ticket. Le compte rendu est enregistré puis, après soumission, transmis au manager pour validation."
                : "Report the intervention performed on this ticket. The report is recorded and, once submitted, sent to the manager for validation."}
            </p>
            <ReportForm ticketId={ticket.id} agentEmail={session.email} />
          </section>
        )}

        {canAssign && submittedReports[0] && (
          <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="mb-5 text-lg font-bold">{locale === "fr" ? "Évaluation du travail" : "Work evaluation"}</h2>
            <EvaluationForm ticketId={ticket.id} reportId={String(submittedReports[0].id)} agentId={submittedReports[0].agentId} />
          </section>
        )}

        {canAssign && submittedReports[0] && (
          <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="mb-5 text-lg font-bold">{locale === "fr" ? "Suivi des paiements" : "Payment tracking"}</h2>
            <PaymentForm ticketId={ticket.id} agentId={submittedReports[0].agentId} />
          </section>
        )}
      </div>
    </main>
  );
}
