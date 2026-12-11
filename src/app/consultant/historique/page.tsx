import { getSession } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { db } from "@/db";
import { ticketEvents } from "@/db/schema";

export const instant = false;

export default async function Page() {
  const session = await getSession();
  if (!session) return <p>Non authentifié</p>;
  const locale = await getLocale();
  const fr = locale === "fr";

  const events = await db.select().from(ticketEvents);
  const mine = events.filter((e) => e.changedBy === session.name);

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold mb-4">{fr ? "Mon historique" : "My history"}</h1>
      <table className="w-full border text-sm">
        <thead>
          <tr>
            <th>{fr ? "Ticket" : "Ticket"}</th>
            <th>{fr ? "Champ" : "Field"}</th>
            <th>{fr ? "Ancien" : "Old"}</th>
            <th>{fr ? "Nouveau" : "New"}</th>
            <th>{fr ? "Auteur" : "Author"}</th>
          </tr>
        </thead>
        <tbody>
          {mine.map((e) => (
            <tr key={e.id} className="border-t">
              <td>{e.ticketId}</td>
              <td>{e.field}</td>
              <td>{e.oldValue}</td>
              <td>{e.newValue}</td>
              <td>{e.changedBy}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
