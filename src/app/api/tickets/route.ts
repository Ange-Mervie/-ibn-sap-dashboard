// GET : liste des tickets (ADMIN / MANAGER : tous · AGENT : les siens)
// POST : création d'un ticket dans MySQL (ADMIN ONLY).
// Numéro lisible SAP-YYYY-NNNN généré via la table ticket_counters (sans collision).
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { tickets, ticketCounters, ticketEvents, type Ticket } from "@/db/schema";
import { jsonError } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { validateTicketInput } from "@/lib/validate";
import { notifyManagers } from "@/lib/notifications";

// GET /api/tickets — liste des tickets accessibles à la session.
export async function GET() {
  const session = await getSession();
  if (!session) return jsonError(401, "Non authentifié. Veuillez vous connecter.");

  if (session.role === "admin" || session.role === "manager") {
    const rows = await db.select().from(tickets).orderBy(tickets.id);
    return Response.json({ tickets: rows });
  }

  if (session.role === "consultant") {
    const rows = await db
      .select()
      .from(tickets)
      .where(eq(tickets.assignee, session.email))
      .orderBy(tickets.id);
    return Response.json({ tickets: rows });
  }

  return jsonError(403, "Accès refusé. Rôle non autorisé à consulter les tickets.");
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return jsonError(401, "Non authentifié. Veuillez vous connecter.");
  if (session.role !== "admin") return jsonError(403, "Seul l'administrateur peut créer des tickets.");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "Corps JSON invalide.");
  }

  const { data, errors } = validateTicketInput(body);
  if (!data) return jsonError(400, "Données invalides.", errors);

  const year = new Date().getFullYear();

  try {
    const ticket = await db.transaction(async (tx): Promise<Ticket> => {
      await tx.insert(ticketCounters).ignore().values({ year, lastSeq: 0 });
      await tx
        .update(ticketCounters)
        .set({ lastSeq: sql`${ticketCounters.lastSeq} + 1` })
        .where(eq(ticketCounters.year, year));
      const counters = await tx.select().from(ticketCounters).where(eq(ticketCounters.year, year));
      const id = `SAP-${year}-${String(counters[0]?.lastSeq ?? 1).padStart(4, "0")}`;

      const [row] = await tx
        .insert(tickets)
        .values({
          id,
          title: data.title,                    // NEW
          description: data.description,
          status: "Not Started",                // "En attente d'affectation"
          priority: data.priority as Ticket["priority"],
          module: data.module,
          raisedBy: data.raisedBy,
          email: data.email,
          assignee: "",                         // vide à la création
          createdBy: session.email,             // admin créateur
          openDate: data.openDate ? new Date(data.openDate + "T00:00:00") : new Date(),
          closeDate: data.closeDate ? new Date(data.closeDate + "T00:00:00") : null,
          payment: data.payment,
          source: "form",
          assignedBy: "",                       // NEW
          assignedAt: null,                     // NEW
          instructions: data.instructions,      // NEW
          deadline: data.deadline ? new Date(data.deadline + "T00:00:00") : null, // NEW
        })
        .execute();
      if (row.affectedRows === 0) throw new Error("insertion sans effet");

      await tx.insert(ticketEvents).values({
        ticketId: id,
        field: "creation",
        oldValue: "",
        newValue: id,
        changedBy: session.name,
      });

      const [saved] = await tx.select().from(tickets).where(eq(tickets.id, id));
      if (!saved) throw new Error("ticket relu introuvable après insertion");
      return saved;
    });

    // Notification aux managers
    await notifyManagers(ticket.id, "ticket_created", {
      ticketId: ticket.id,
      title: ticket.title,
      priority: ticket.priority,
    });

    revalidatePath("/");
    return Response.json({ ticket }, { status: 201 });
  } catch (err) {
    return jsonError(500, `Échec de la création : ${err instanceof Error ? err.message : "erreur inconnue"}`);
  }
}


