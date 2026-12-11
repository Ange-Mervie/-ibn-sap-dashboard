import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { users, tickets, interventionReports } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { redirect } from "next/navigation";

export const instant = false;

export default async function ManagerConsultantsPage() {
  const session = await getSession();
  if (!session) redirect("/login?from=%2Fmanager%2Fconsultants");
  const locale = await getLocale();
  const fr = locale === "fr";

  const agents = await db
    .select({ id: users.id, name: users.name, email: users.email, active: users.active })
    .from(users)
    .where(eq(users.role, "consultant"))
    .orderBy(users.name);

  const nameByEmail = new Map(agents.map((a) => [a.email.toLowerCase(), a.name]));

  const ticketsAll = await db.select().from(tickets).orderBy(desc(tickets.openDate), desc(tickets.id));
  const reports = await db.select().from(interventionReports).orderBy(desc(interventionReports.createdAt));

  const solutionByTicket = new Map<string, string>();
  for (const r of reports) {
    if (solutionByTicket.has(r.ticketId)) continue;
    const solution = r.result?.trim() || r.actions?.trim() || r.description?.trim();
    if (solution) solutionByTicket.set(r.ticketId, solution);
  }

  const rows = ticketsAll
    .filter((t) => nameByEmail.has((t.assignee ?? "").trim().toLowerCase()))
    .map((t) => ({
      id: t.id,
      name: nameByEmail.get((t.assignee ?? "").trim().toLowerCase()) ?? t.assignee,
      email: t.assignee,
      problem: t.title?.trim() || t.description,
      raisedBy: t.raisedBy,
      status: t.status,
      solution: solutionByTicket.get(t.id) ?? "",
    }));

  return (
    <div className="min-h-screen bg-zinc-50">
      <div className="mx-auto max-w-[1500px] px-4 py-6">
        <div className="mb-4">
          <h1 className="text-xl font-bold text-zinc-900">{fr ? "Suivi des consultants" : "Consultant tracking"}</h1>
          <p className="mt-1 text-sm text-zinc-500">
            {fr
              ? `Tickets traités par consultant — ${rows.length} ticket(s).`
              : `Tickets handled by consultant — ${rows.length} ticket(s).`}
          </p>
        </div>
        <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-left text-xs text-zinc-600">
              <tr>
                <th className="px-3 py-3 font-semibold">{fr ? "Nom" : "Name"}</th>
                <th className="px-3 py-3 font-semibold">{fr ? "E-mail" : "Email"}</th>
                <th className="px-3 py-3 font-semibold">{fr ? "Problème" : "Problem"}</th>
                <th className="px-3 py-3 font-semibold">{fr ? "Pour qui" : "For whom"}</th>
                <th className="px-3 py-3 font-semibold">{fr ? "Statut" : "Status"}</th>
                <th className="px-3 py-3 font-semibold">{fr ? "Solution" : "Solution"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-zinc-500">
                    {fr ? "Aucun ticket assigné à un consultant." : "No ticket assigned to a consultant."}
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={r.id} className="border-t align-top">
                  <td className="px-3 py-2.5 font-medium text-zinc-700">
                    <div>{r.name}</div>
                    <div className="font-mono text-[11px] text-zinc-400">#{r.id}</div>
                  </td>
                  <td className="px-3 py-2.5 text-zinc-600">{r.email}</td>
                  <td className="max-w-[320px] px-3 py-2.5 text-zinc-700">
                    <span className="line-clamp-3" title={r.problem}>{r.problem}</span>
                  </td>
                  <td className="px-3 py-2.5 text-zinc-600">{r.raisedBy || "—"}</td>
                  <td className="px-3 py-2.5 text-zinc-700">{r.status}</td>
                  <td className="max-w-[320px] px-3 py-2.5 text-zinc-600">
                    {r.solution ? (
                      <span className="line-clamp-3" title={r.solution}>{r.solution}</span>
                    ) : (
                      <span className="text-zinc-400">{fr ? "Non renseignée" : "Not provided"}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
