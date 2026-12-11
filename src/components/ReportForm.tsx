"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/lib/locale-context";

const TXT = {
  fr: {
    saved: "Compte rendu d'intervention enregistré et soumis au manager pour validation.",
    savedError: "Erreur lors de l'enregistrement du compte rendu.",
    serverError: "Impossible de joindre le serveur.",
    dateLabel: "Date de l'intervention *",
    nature: "Nature du travail *",
    timeSpent: "Temps passé (minutes)",
    advancement: "État d'avancement *",
    description: "Description détaillée du travail réalisé *",
    actions: "Actions effectuées *",
    result: "Résultat obtenu *",
    difficulties: "Difficultés rencontrées",
    remaining: "Travail restant à effectuer *",
    nextAction: "Prochaine action prévue *",
    saving: "Enregistrement…",
    submit: "Soumettre le compte rendu",
  },
  en: {
    saved: "Intervention report recorded and submitted to the manager for validation.",
    savedError: "Error while saving the report.",
    serverError: "Unable to reach the server.",
    dateLabel: "Intervention date *",
    nature: "Nature of work *",
    timeSpent: "Time spent (minutes)",
    advancement: "Progress status *",
    description: "Detailed description of the work performed *",
    actions: "Actions performed *",
    result: "Result obtained *",
    difficulties: "Difficulties encountered",
    remaining: "Remaining work to be done *",
    nextAction: "Next planned action *",
    saving: "Saving…",
    submit: "Submit report",
  },
} as const;

export default function ReportForm({ ticketId, agentEmail }: { ticketId: string; agentEmail: string }) {
  const router = useRouter();
  const locale = useLocale();
  const tx = TXT[locale];
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const body = {
      interventionDate: String(fd.get("interventionDate") ?? ""),
      nature: String(fd.get("nature") ?? ""),
      description: String(fd.get("description") ?? ""),
      actions: String(fd.get("actions") ?? ""),
      result: String(fd.get("result") ?? ""),
      advancement: String(fd.get("advancement") ?? ""),
      difficulties: String(fd.get("difficulties") ?? ""),
      remaining: String(fd.get("remaining") ?? ""),
      timeSpent: Number(fd.get("timeSpent") || 0),
      nextAction: String(fd.get("nextAction") ?? ""),
      status: "submitted",
      agentId: agentEmail,
    };
    try {
      const res = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}/reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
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
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800" data-report-success>
        {tx.saved}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" data-report-form>
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label htmlFor="interventionDate" className="mb-2 block text-sm font-medium">{tx.dateLabel}</label>
          <input id="interventionDate" name="interventionDate" type="date" required className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="nature" className="mb-2 block text-sm font-medium">{tx.nature}</label>
          <input id="nature" name="nature" required maxLength={255} className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="timeSpent" className="mb-2 block text-sm font-medium">{tx.timeSpent}</label>
          <input id="timeSpent" name="timeSpent" type="number" min={0} defaultValue={0} className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="advancement" className="mb-2 block text-sm font-medium">{tx.advancement}</label>
          <input id="advancement" name="advancement" required maxLength={100} className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm" />
        </div>
      </div>

      <div>
        <label htmlFor="description" className="mb-2 block text-sm font-medium">{tx.description}</label>
        <textarea id="description" name="description" required rows={4} maxLength={10000} className="w-full rounded-lg border border-zinc-300 px-3 py-3 text-sm" />
      </div>

      <div>
        <label htmlFor="actions" className="mb-2 block text-sm font-medium">{tx.actions}</label>
        <textarea id="actions" name="actions" required rows={3} maxLength={10000} className="w-full rounded-lg border border-zinc-300 px-3 py-3 text-sm" />
      </div>

      <div>
        <label htmlFor="result" className="mb-2 block text-sm font-medium">{tx.result}</label>
        <textarea id="result" name="result" required rows={3} maxLength={10000} className="w-full rounded-lg border border-zinc-300 px-3 py-3 text-sm" />
      </div>

      <div>
        <label htmlFor="difficulties" className="mb-2 block text-sm font-medium">{tx.difficulties}</label>
        <textarea id="difficulties" name="difficulties" rows={2} maxLength={5000} className="w-full rounded-lg border border-zinc-300 px-3 py-3 text-sm" />
      </div>

      <div>
        <label htmlFor="remaining" className="mb-2 block text-sm font-medium">{tx.remaining}</label>
        <textarea id="remaining" name="remaining" required rows={3} maxLength={10000} className="w-full rounded-lg border border-zinc-300 px-3 py-3 text-sm" />
      </div>

      <div>
        <label htmlFor="nextAction" className="mb-2 block text-sm font-medium">{tx.nextAction}</label>
        <input id="nextAction" name="nextAction" required maxLength={255} className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm" />
      </div>

      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

      <button type="submit" disabled={saving} className="rounded-lg bg-zinc-900 px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-50">
        {saving ? tx.saving : tx.submit}
      </button>
    </form>
  );
}
