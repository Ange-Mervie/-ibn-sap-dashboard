// POST /api/tickets/[id]/comments — ajout d'un commentaire sur un ticket.
// Seul le consultant affecté peut commenter.
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { ticketComments, ticketEvents, tickets } from "@/db/schema";
import { jsonError } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { sameIdentity } from "@/lib/access";
import { notifyManagers } from "@/lib/notifications";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Ctx) {
  const session = await getSession();
  if (!session) return jsonError(401, "Non authentifié. Veuillez vous connecter.");
  
  const { id } = await params;
  const [ticket] = await db.select({ id: tickets.id, assignee: tickets.assignee, title: tickets.title }).from(tickets).where(eq(tickets.id, id));
  if (!ticket) return jsonError(404, `Ticket introuvable : ${id}`);

  // Seul le consultant affecté peut ajouter des commentaires
  if (session.role !== "consultant" || !sameIdentity(ticket.assignee, session.email)) {
    return jsonError(403, "Seul le consultant affecté peut commenter ce ticket.");
  }

  let body: unknown;
  try { body = await req.json(); } catch { return jsonError(400, "Corps JSON invalide."); }

  const author = session.name;
  const message = String((body as { body?: unknown })?.body ?? "").trim();
  if (!author || !message) return jsonError(400, "Le nom et le commentaire sont obligatoires.");

  await db.transaction(async (tx) => {
    await tx.insert(ticketComments).values({ ticketId: id, author, body: message });
    await tx.insert(ticketEvents).values({
      ticketId: id,
      field: "commentaire",
      oldValue: "",
      newValue: `Commentaire ajouté par ${author}`,
      changedBy: author,
    });
  });

  // Notification au manager
  await notifyManagers(id, "comment_added", { ticketId: id, author, message });

  revalidatePath("/");
  revalidatePath(`/tickets/${id}`);
  return Response.json({ ok: true }, { status: 201 });
}
