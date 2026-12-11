import { desc } from "drizzle-orm";
import { db } from "@/db";
import { workPayments } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { canReadPayments } from "@/lib/access";
import { redirect } from "next/navigation";
import { PAYMENT_STATUSES } from "@/db/schema";

export const instant = false;

function labelPaiement(p: string, fr: boolean): string {
  switch (p) {
    case "paid":
      return fr ? "Payé" : "Paid";
    case "partial":
      return fr ? "Partiellement payé" : "Partially paid";
    case "pending":
      return fr ? "En attente" : "Pending";
    case "to_pay":
      return fr ? "À payer" : "To pay";
    case "not_billable":
      return fr ? "Non facturable" : "Not billable";
    default:
      return p;
  }
}

export default async function ManagerPaiementsPage() {
  const session = await getSession();
  if (!session) redirect("/login?from=%2Fmanager%2Fpaiements");
  if (!canReadPayments(session.role)) redirect("/login?from=%2Fmanager%2Fpaiements");
  const locale = await getLocale();
  const fr = locale === "fr";

  const payments = await db.select().from(workPayments).orderBy(desc(workPayments.createdAt));
  const totalDue = payments.reduce((s, p) => s + (p.amountPlanned || 0), 0);
  const totalPaid = payments.reduce((s, p) => s + (p.amountPaid || 0), 0);
  const totalRemaining = payments.reduce((s, p) => s + (p.balance || 0), 0);
  const validated = payments.filter((p) => p.validationStatus === "validated");

  return (
    <div className="min-h-screen bg-zinc-50">
      <div className="mx-auto max-w-[1500px] px-4 py-6">
        <div className="mb-4">
          <h1 className="text-xl font-bold text-zinc-900">{fr ? "Paiements des consultants" : "Consultant payments"}</h1>
          <p className="mt-1 text-sm text-zinc-500">
            {fr
              ? `Suivi des rémunérations des interventions validées — ${payments.length} enregistrement(s).`
              : `Remuneration tracking for validated interventions — ${payments.length} record(s).`}
          </p>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-zinc-500">{fr ? "Interventions validées" : "Validated interventions"}</p>
            <p className="mt-2 text-2xl font-bold text-zinc-900">{validated.length}</p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-zinc-500">{fr ? "Montant total dû" : "Total amount due"}</p>
            <p className="mt-2 text-2xl font-bold text-zinc-900">{totalDue}</p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-zinc-500">{fr ? "Montant total payé" : "Total amount paid"}</p>
            <p className="mt-2 text-2xl font-bold text-zinc-900">{totalPaid}</p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-zinc-500">{fr ? "Montant restant à payer" : "Remaining amount"}</p>
            <p className="mt-2 text-2xl font-bold text-zinc-900">{totalRemaining}</p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-left text-xs text-zinc-600">
              <tr>
                <th className="px-3 py-3 font-semibold">{fr ? "Ticket" : "Ticket"}</th>
                <th className="px-3 py-3 font-semibold">{fr ? "Agent" : "Agent"}</th>
                <th className="px-3 py-3 font-semibold">{fr ? "Nature" : "Nature"}</th>
                <th className="px-3 py-3 font-semibold">{fr ? "Dû" : "Due"}</th>
                <th className="px-3 py-3 font-semibold">{fr ? "Payé" : "Paid"}</th>
                <th className="px-3 py-3 font-semibold">{fr ? "Solde" : "Balance"}</th>
                <th className="px-3 py-3 font-semibold">{fr ? "Statut paiement" : "Payment status"}</th>
                <th className="px-3 py-3 font-semibold">{fr ? "État" : "State"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {payments.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-zinc-500">
                    {fr ? "Aucun paiement enregistré." : "No payment recorded."}
                  </td>
                </tr>
              )}
              {payments.map((p) => (
                <tr key={p.id} className="border-t">
                  <td className="px-3 py-2.5 font-mono text-xs">{p.ticketId}</td>
                  <td className="px-3 py-2.5 text-zinc-700">{p.agentId}</td>
                  <td className="px-3 py-2.5 text-zinc-600">{p.nature || "—"}</td>
                  <td className="px-3 py-2.5 text-zinc-700">{p.amountPlanned ?? 0}</td>
                  <td className="px-3 py-2.5 text-zinc-700">{p.amountPaid ?? 0}</td>
                  <td className="px-3 py-2.5 text-zinc-700">{p.balance ?? 0}</td>
                  <td className="px-3 py-2.5 text-zinc-700">{labelPaiement(String(p.paymentStatus), fr)}</td>
                  <td className="px-3 py-2.5 text-zinc-600">{p.validationStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-zinc-400">{fr ? "Statuts" : "Statuses"} : {PAYMENT_STATUSES.join(", ")}.</p>
      </div>
    </div>
  );
}
