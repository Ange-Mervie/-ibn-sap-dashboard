import { getSession } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";

export const instant = false;

export default async function Page() {
  const session = await getSession();
  if (!session) return <p>Non authentifié</p>;
  const locale = await getLocale();
  const fr = locale === "fr";

  const consultants = await db
    .select()
    .from(users)
    .where(eq(users.role, "consultant"));

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold mb-4">{fr ? "Mon équipe" : "My team"}</h1>
      <p className="mb-4 text-sm text-slate-600">
        {fr
          ? "Liste des consultants avec leurs domaines d'activité."
          : "List of consultants with their areas of activity."}
      </p>
      <table className="w-full border text-sm">
        <thead>
          <tr className="bg-slate-50">
            <th className="border px-3 py-2 text-left">{fr ? "Nom" : "Name"}</th>
            <th className="border px-3 py-2 text-left">{fr ? "Email" : "Email"}</th>
            <th className="border px-3 py-2 text-left">{fr ? "Rôle" : "Role"}</th>
            <th className="border px-3 py-2 text-left">{fr ? "Domaine d'activité" : "Area of activity"}</th>
            <th className="border px-3 py-2 text-left">{fr ? "Statut" : "Status"}</th>
          </tr>
        </thead>
        <tbody>
          {consultants.map((c) => (
            <tr key={c.id} className="border-t hover:bg-slate-50">
              <td className="border px-3 py-2 font-medium">{c.name}</td>
              <td className="border px-3 py-2 text-slate-600">{c.email}</td>
              <td className="border px-3 py-2">
                <span className="ibn-badge bg-blue-50 text-blue-700">{c.role}</span>
              </td>
              <td className="border px-3 py-2">
                {c.domain ? (
                  <span className="text-slate-700">{c.domain}</span>
                ) : (
                  <span className="text-amber-600 text-sm">{fr ? "Non renseigné" : "Not set"}</span>
                )}
              </td>
              <td className="border px-3 py-2">
                <span className={`ibn-badge ${c.active ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                  {c.active ? (fr ? "Actif" : "Active") : fr ? "Inactif" : "Inactive"}
                </span>
              </td>
            </tr>
          ))}
          {consultants.length === 0 && (
            <tr>
              <td colSpan={5} className="border px-3 py-8 text-center text-slate-500">
                {fr ? "Aucun consultant trouvé." : "No consultant found."}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
