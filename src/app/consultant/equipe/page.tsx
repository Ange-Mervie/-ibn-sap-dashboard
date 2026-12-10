import { getSession } from "@/lib/auth";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";

export const instant = false;

export default async function Page() {
  const session = await getSession();
  if (!session) return <p>Non authentifié</p>;

  const consultants = await db
    .select()
    .from(users)
    .where(eq(users.role, "consultant"));

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold mb-4">Mon équipe</h1>
      <p className="mb-4 text-sm text-slate-600">
        Liste des consultants avec leurs domaines d&apos;activité.
      </p>
      <table className="w-full border text-sm">
        <thead>
          <tr className="bg-slate-50">
            <th className="border px-3 py-2 text-left">Nom</th>
            <th className="border px-3 py-2 text-left">Email</th>
            <th className="border px-3 py-2 text-left">Rôle</th>
            <th className="border px-3 py-2 text-left">Domaine d&apos;activité</th>
            <th className="border px-3 py-2 text-left">Statut</th>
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
                  <span className="text-amber-600 text-sm">Non renseigné</span>
                )}
              </td>
              <td className="border px-3 py-2">
                <span className={`ibn-badge ${c.active ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                  {c.active ? "Actif" : "Inactif"}
                </span>
              </td>
            </tr>
          ))}
          {consultants.length === 0 && (
            <tr>
              <td colSpan={5} className="border px-3 py-8 text-center text-slate-500">
                Aucun consultant trouvé.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}