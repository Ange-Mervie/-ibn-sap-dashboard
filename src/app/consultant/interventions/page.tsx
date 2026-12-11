import { getSession } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { db } from "@/db";
import { tickets } from "@/db/schema";
import { eq } from "drizzle-orm";

export const instant = false;

export default async function Page() {
  const session = await getSession();
  if (!session) return <p>Non authentifié</p>;
  const locale = await getLocale();
  const fr = locale === "fr";

  const assigned = await db.select().from(tickets).where(eq(tickets.assignee, session.email));

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold mb-4">{fr ? "Mes interventions" : "My interventions"}</h1>
      <table className="w-full border text-sm">
        <thead>
          <tr>
            <th>{fr ? "Réf" : "Ref"}</th>
            <th>{fr ? "Objet" : "Subject"}</th>
            <th>{fr ? "Statut" : "Status"}</th>
            <th>{fr ? "Priorité" : "Priority"}</th>
            <th>{fr ? "Date interv." : "Intervention date"}</th>
            <th>{fr ? "Paiement" : "Payment"}</th>
          </tr>
        </thead>
        <tbody>
          {assigned.map((t) => (
            <tr key={t.id} className="border-t">
              <td>{t.id}</td>
              <td>{t.description.slice(0, 40)}</td>
              <td>{t.status}</td>
              <td>{t.priority}</td>
              <td>{t.openDate ? String(t.openDate) : "—"}</td>
              <td>{t.payment || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-xs text-slate-500">
        {fr
          ? "Enregistrement d'intervention à compléter via le formulaire dédié."
          : "Intervention recording to be completed via the dedicated form."}
      </p>
    </div>
  );
}
