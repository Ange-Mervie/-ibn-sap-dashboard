// GET : consulter un ticket (avec historique + commentaires)
// PATCH : modifier un ticket (écrit ticket_events) — AGENT, ADMIN, MANAGER
// DELETE : supprimer un ticket — ADMIN uniquement
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { tickets, ticketEvents, ticketComments, ticketAssignees, type Ticket } from "@/db/schema";
import { jsonError } from "@/lib/db";
import { getSession, canWrite, canManage, canAdmin } from "@/lib/auth";
import { canReadTicket, canWriteTickets, canAssignTickets, canChangeStatus } from "@/lib/access";
import { validateTicketPatch } from "@/lib/validate";
import { notifyManagers, notifyConsultant } from "@/lib/notifications";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const session = await getSession();
  if (!session) return jsonError(401, "Non authentifié. Veuillez vous connecter.");

  const { id } = await params;

  const [ticket] = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, id))
    .limit(1);

  if (!ticket) {
    return jsonError(404, `Ticket introuvable : ${id}`);
  }
  if (!canReadTicket(session.role, ticket.assignee, session.email)) {
    return jsonError(403, "Accès refusé. Ce ticket n'est pas assigné à ce consultant.");
  }

  const events = await db
    .select()
    .from(ticketEvents)
    .where(eq(ticketEvents.ticketId, id));

  const comments = await db
    .select()
    .from(ticketComments)
    .where(eq(ticketComments.ticketId, id));

  return Response.json({ ticket, events, comments });
}

export async function PATCH(req: Request, { params }: Ctx) {
  const session = await getSession();
  if (!session) return jsonError(401, "Non authentifié. Veuillez vous connecter.");
  
  const { id } = await params;
  const existingResult = await db.select().from(tickets).where(eq(tickets.id, id)).limit(1);
  const existing = existingResult[0];
  if (!existing) return jsonError(404, `Ticket introuvable : ${id}`);

  // Vérifier permissions selon l'action
  let body: unknown;
  try { body = await req.json(); } catch { return jsonError(400, "Corps JSON invalide."); }
  const raw = body as Record<string, unknown>;

  const isAssignment = "assignee" in raw || "instructions" in raw || "deadline" in raw;
  const isStatusChange = "status" in raw;

  if (isAssignment && !(session.role === "admin" || session.role === "manager")) {
    return jsonError(403, "Seul le manager ou l'admin peut affecter un ticket.");
  }
  if (isStatusChange && !canChangeStatus(session.role, existing.assignee, session.email)) {
    return jsonError(403, "Vous n'avez pas le droit de changer ce statut.");
  }

  const { data, errors } = validateTicketPatch(body);
  if (!data) return jsonError(400, "Données invalides.", errors);

  const changes: { field: string; oldValue: string; newValue: string }[] = [
    { field: "status", oldValue: existing.status, newValue: data.status ?? existing.status },
    { field: "priority", oldValue: existing.priority, newValue: data.priority ?? existing.priority },
    { field: "assignee", oldValue: existing.assignee, newValue: data.assignee ?? existing.assignee },
    { field: "module", oldValue: existing.module, newValue: data.module ?? existing.module },
    { field: "description", oldValue: existing.description, newValue: data.description ?? existing.description },
    { field: "title", oldValue: existing.title ?? "", newValue: data.title ?? existing.title ?? "" },
    { field: "instructions", oldValue: existing.instructions ?? "", newValue: data.instructions ?? existing.instructions ?? "" },
    { field: "deadline", oldValue: existing.deadline ? String(existing.deadline) : "", newValue: data.deadline ?? (existing.deadline ? String(existing.deadline) : "") },
  ];
  const filtered = changes.filter((c) => (c.oldValue ?? "") !== (c.newValue ?? ""));

  await db.transaction(async (tx) => {
    const updateData: Partial<Ticket> = {};
    if ("status" in data) updateData.status = data.status as Ticket["status"];
    if ("priority" in data) updateData.priority = data.priority as Ticket["priority"];
    if ("assignee" in data) updateData.assignee = data.assignee;
    if ("module" in data) updateData.module = data.module;
    if ("description" in data) updateData.description = data.description;
    if ("title" in data) updateData.title = data.title;
    if ("instructions" in data) updateData.instructions = data.instructions;
    if ("deadline" in data) updateData.deadline = data.deadline ? new Date(data.deadline + "T00:00:00") : null;

    // Si affectation par manager
    if (isAssignment && (session.role === "admin" || session.role === "manager")) {
      updateData.assignedBy = session.email;
      updateData.assignedAt = new Date();
      if (!updateData.status || updateData.status === "Not Started") {
        updateData.status = "In Progress"; // "Affecté" - on mappe côté UI
      }
    }

    if (Object.keys(updateData).length > 0) {
      await tx.update(tickets).set(updateData).where(eq(tickets.id, id));
    }

    // Enregistrer dans ticket_assignees si nouvel assignee
    if ("assignee" in data && data.assignee && data.assignee !== existing.assignee) {
      await tx.insert(ticketAssignees).values({
        ticketId: id,
        consultantEmail: data.assignee,
        assignedBy: session.email,
        assignedAt: new Date(),
      }).onDuplicateKeyUpdate({ set: { assignedAt: new Date() } });
    }

    // Historique
    for (const change of filtered) {
      await tx.insert(ticketEvents).values({
        ticketId: id,
        field: change.field,
        oldValue: change.oldValue,
        newValue: change.newValue,
        changedBy: session.name,
      });
    }
  });

  // Notifications
  if ("assignee" in data && data.assignee && data.assignee !== existing.assignee) {
    await notifyConsultant(data.assignee, "ticket_assigned", {
      ticketId: id,
      title: existing.title,
      instructions: data.instructions ?? existing.instructions,
    });
    await notifyManagers(id, "ticket_assigned", { ticketId: id, assignee: data.assignee });
  }
  if ("status" in data && data.status !== existing.status) {
    await notifyManagers(id, "ticket_status_changed", { 
      ticketId: id, 
      oldStatus: existing.status, 
      newStatus: data.status 
    });
    if (data.status === "Closed" && existing.assignee) {
      await notifyConsultant(existing.assignee, "ticket_validated", { ticketId: id });
    }
  }

  const [updated] = await db.select().from(tickets).where(eq(tickets.id, id)).limit(1);
  revalidatePath("/");
  revalidatePath(`/tickets/${id}`);
  return Response.json({ ticket: updated });
}

export async function DELETE(req: Request, { params }: Ctx) {
  const session = await getSession();
  if (!session) return jsonError(401, "Non authentifié. Veuillez vous connecter.");
  if (!canAdmin(session.role)) return jsonError(403, "Accès refusé. Seuls les administrateurs peuvent supprimer des tickets.");

  const { id } = await params;

  const rows = await db
    .select({ id: tickets.id })
    .from(tickets)
    .where(eq(tickets.id, id))
    .limit(1);

  if (rows.length === 0) {
    return jsonError(404, `Ticket introuvable : ${id}`);
  }

  await db.delete(ticketComments).where(eq(ticketComments.ticketId, id));
  await db.delete(ticketEvents).where(eq(ticketEvents.ticketId, id));
  await db.delete(ticketAssignees).where(eq(ticketAssignees.ticketId, id));
  await db.delete(tickets).where(eq(tickets.id, id));

  revalidatePath("/");
  return Response.json({ deleted: id });
}
