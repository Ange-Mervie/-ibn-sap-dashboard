import { getSession } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { db } from "@/db";
import { tickets } from "@/db/schema";

export const instant = false;

const ECHEANCE_CUTOFF = new Date(Date.now() - 7 * 86400000);

export default async function Page() {
  const session = await getSession();
  if (!session) return <p>Non authentifié</p>;
  const locale = await getLocale();
  const fr = locale === "fr";

  const all = await db.select().from(tickets);
  const mine = all.filter((t) => t.assignee === session.email || t.createdBy === session.email);
  const open = mine.filter((t) => t.status !== "Closed");
  const late = open.filter((t) => t.openDate && new Date(t.openDate) < ECHEANCE_CUTOFF);

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold mb-4">{fr ? "Mes échéances" : "My deadlines"}</h1>
      <div className="mb-3 text-sm text-amber-700 font-medium">
        {fr ? "En retard" : "Overdue"} : {late.length} / {open.length} {fr ? "ouverts" : "open"}
      </div>
      <table className="w-full border text-sm">
        <thead>
          <tr>
            <th>{fr ? "Réf" : "Ref"}</th>
            <th>{fr ? "Objet" : "Subject"}</th>
            <th>{fr ? "Statut" : "Status"}</th>
            <th>{fr ? "Priorité" : "Priority"}</th>
            <th>{fr ? "Ouverture" : "Opening"}</th>
          </tr>
        </thead>
        <tbody>
          {mine.map((t) => (
            <tr key={t.id} className="border-t">
              <td>{t.id}</td>
              <td>{t.description.slice(0, 40)}</td>
              <td>{t.status}</td>
              <td>{t.priority}</td>
              <td>{String(t.openDate) || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
