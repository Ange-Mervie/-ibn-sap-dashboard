import { getSession } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { db } from "@/db";
import { tickets } from "@/db/schema";

export const instant = false;

export default async function Page() {
  const session = await getSession();
  if (!session) return <p>Non authentifié</p>;
  const locale = await getLocale();
  const fr = locale === "fr";

  const all = await db.select().from(tickets);
  const assigned = all.filter((t) => t.assignee === session.email);

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-xl font-bold">{fr ? "Mes tickets" : "My tickets"}</h1>
      <section>
        <h2 className="font-semibold mb-2">
          {fr ? "Tickets qui me sont affectés" : "Tickets assigned to me"} ({assigned.length})
        </h2>
        <table className="w-full border text-sm">
          <thead>
            <tr>
              <th>{fr ? "Réf" : "Ref"}</th>
              <th>{fr ? "Objet" : "Subject"}</th>
              <th>{fr ? "Statut" : "Status"}</th>
              <th>{fr ? "Priorité" : "Priority"}</th>
            </tr>
          </thead>
          <tbody>
            {assigned.map((t) => (
              <tr key={t.id} className="border-t">
                <td>{t.id}</td>
                <td>{t.description.slice(0, 40)}</td>
                <td>{t.status}</td>
                <td>{t.priority}</td>
              </tr>
            ))}
            {assigned.length === 0 && (
              <tr>
                <td colSpan={4} className="text-center py-6 text-slate-500">
                  {fr ? "Aucun ticket affecté." : "No assigned ticket."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
