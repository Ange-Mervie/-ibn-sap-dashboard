import { getSession } from "@/lib/auth";
import { getLocale } from "@/lib/locale";

export const instant = false;

export default async function Page() {
  const session = await getSession();
  if (!session) return <p>Non authentifié</p>;
  const locale = await getLocale();
  const fr = locale === "fr";

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold mb-4">{fr ? "Ma rémunération" : "My remuneration"}</h1>
      <p className="text-sm text-slate-500">
        {fr
          ? "Aucun paiement configuré pour le moment. Les montants apparaîtront ici après validation et enregistrement des paiements."
          : "No payment configured yet. Amounts will appear here after validation and payment recording."}
      </p>
    </div>
  );
}
