"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/lib/locale-context";

const PAYMENT_STATUSES = ["not_billable", "to_pay", "pending", "partial", "paid"] as const;

const PAYMENT_LABELS: Record<(typeof PAYMENT_STATUSES)[number], { fr: string; en: string }> = {
  not_billable: { fr: "Non facturable", en: "Not billable" },
  to_pay: { fr: "À payer", en: "To pay" },
  pending: { fr: "En attente de paiement", en: "Pending payment" },
  partial: { fr: "Partiellement payé", en: "Partially paid" },
  paid: { fr: "Payé", en: "Paid" },
};

const TXT = {
  fr: {
    savedError: "Erreur lors de l'enregistrement du paiement.",
    serverError: "Impossible de joindre le serveur.",
    done: (status: string) => `Paiement enregistré (statut : ${status}).`,
    nature: "Nature du travail",
    amountPlanned: "Montant prévu",
    amountPaid: "Montant déjà payé",
    status: "Statut du paiement",
    interventionDate: "Date d'intervention",
    paymentDate: "Date de paiement",
    mode: "Mode de paiement",
    ref: "Référence de transaction",
    proof: "Justificatif",
    comment: "Commentaire",
    saving: "Enregistrement…",
    submit: "Enregistrer le paiement",
  },
  en: {
    savedError: "Error while saving the payment.",
    serverError: "Unable to reach the server.",
    done: (status: string) => `Payment saved (status: ${status}).`,
    nature: "Nature of work",
    amountPlanned: "Planned amount",
    amountPaid: "Amount already paid",
    status: "Payment status",
    interventionDate: "Intervention date",
    paymentDate: "Payment date",
    mode: "Payment method",
    ref: "Transaction reference",
    proof: "Proof",
    comment: "Comment",
    saving: "Saving…",
    submit: "Save payment",
  },
} as const;

export default function PaymentForm({ ticketId, agentId }: { ticketId: string; agentId: string }) {
  const router = useRouter();
  const locale = useLocale();
  const tx = TXT[locale];
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState("to_pay");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const body = {
      ticketId,
      agentId,
      nature: String(fd.get("nature") || ""),
      amountPlanned: Number(fd.get("amountPlanned") || 0),
      amountPaid: Number(fd.get("amountPaid") || 0),
      interventionDate: String(fd.get("interventionDate") || ""),
      paymentStatus: String(fd.get("paymentStatus") || "to_pay"),
      paymentDate: String(fd.get("paymentDate") || ""),
      paymentMode: String(fd.get("paymentMode") || ""),
      transactionRef: String(fd.get("transactionRef") || ""),
      proof: String(fd.get("proof") || ""),
      comment: String(fd.get("comment") || ""),
    };
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setPaymentStatus(String(fd.get("paymentStatus") || "to_pay"));
        setDone(true);
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? tx.savedError);
      }
    } catch {
      setError(tx.serverError);
    } finally {
      setSaving(false);
    }
  }

  if (done) {
    const key = PAYMENT_STATUSES.find((s) => s === paymentStatus);
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800" data-payment-success>
        {tx.done(key ? PAYMENT_LABELS[key][locale] : paymentStatus)}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" data-payment-form>
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label htmlFor="nature" className="mb-2 block text-sm font-medium">{tx.nature}</label>
          <input id="nature" name="nature" className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="amountPlanned" className="mb-2 block text-sm font-medium">{tx.amountPlanned}</label>
          <input id="amountPlanned" name="amountPlanned" type="number" min={0} defaultValue={0} className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="amountPaid" className="mb-2 block text-sm font-medium">{tx.amountPaid}</label>
          <input id="amountPaid" name="amountPaid" type="number" min={0} defaultValue={0} className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="paymentStatus" className="mb-2 block text-sm font-medium">{tx.status}</label>
          <select id="paymentStatus" name="paymentStatus" defaultValue="to_pay" className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm">
            {PAYMENT_STATUSES.map((s) => (
              <option key={s} value={s}>{PAYMENT_LABELS[s][locale]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="interventionDate" className="mb-2 block text-sm font-medium">{tx.interventionDate}</label>
          <input id="interventionDate" name="interventionDate" type="date" className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="paymentDate" className="mb-2 block text-sm font-medium">{tx.paymentDate}</label>
          <input id="paymentDate" name="paymentDate" type="date" className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="paymentMode" className="mb-2 block text-sm font-medium">{tx.mode}</label>
          <input id="paymentMode" name="paymentMode" className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="transactionRef" className="mb-2 block text-sm font-medium">{tx.ref}</label>
          <input id="transactionRef" name="transactionRef" className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm" />
        </div>
      </div>

      <div>
        <label htmlFor="proof" className="mb-2 block text-sm font-medium">{tx.proof}</label>
        <textarea id="proof" name="proof" rows={2} className="w-full rounded-lg border border-zinc-300 px-3 py-3 text-sm" />
      </div>

      <div>
        <label htmlFor="comment" className="mb-2 block text-sm font-medium">{tx.comment}</label>
        <textarea id="comment" name="comment" rows={2} className="w-full rounded-lg border border-zinc-300 px-3 py-3 text-sm" />
      </div>

      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

      <button type="submit" disabled={saving} className="rounded-lg bg-zinc-900 px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-50">
        {saving ? tx.saving : tx.submit}
      </button>
    </form>
  );
}
