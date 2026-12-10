import { getSession } from "@/lib/auth";
import { db } from "@/db";
import { tickets } from "@/db/schema";
export const instant = false;

const ECHEANCE_CUTOFF = new Date(Date.now() - 7 * 86400000);

export default async function Page() {
  const session = await getSession();
  if (!session) return <p>Non authentifié</p>;
  const all = await db.select().from(tickets);
  const mine = all.filter((t) => t.assignee === session.email || t.createdBy === session.email);
  const open = mine.filter((t) => t.status !== "Closed");
  const late = open.filter((t) => t.openDate && new Date(t.openDate) < ECHEANCE_CUTOFF);
  return (
    <div className="p-6">
      <h1 className="text-xl font-bold mb-4">Mes échéances</h1>
      <div className="mb-3 text-sm text-amber-700 font-medium">En retard : {late.length} / {open.length} ouverts</div>
      <table className="w-full border text-sm">
        <thead><tr><th>Réf</th><th>Objet</th><th>Statut</th><th>Priorité</th><th>Ouverture</th></tr></thead>
        <tbody>
          {mine.map((t) => (
            <tr key={t.id} className="border-t"><td>{t.id}</td><td>{t.description.slice(0,40)}</td><td>{t.status}</td><td>{t.priority}</td><td>{String(t.openDate) || "—"}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

