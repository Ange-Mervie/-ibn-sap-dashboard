"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/lib/locale-context";

const DECISIONS = [
  { value: "validated", fr: "Travail validé", en: "Work approved" },
  { value: "to_correct", fr: "Travail à corriger", en: "Work to correct" },
  { value: "rejected", fr: "Travail rejeté", en: "Work rejected" },
] as const;

const TXT = {
  fr: {
    savedError: "Erreur lors de l'enregistrement de l'évaluation.",
    serverError: "Impossible de joindre le serveur.",
    done: (decision: string) => `Évaluation enregistrée — décision : ${decision}`,
    quality: "Qualité du travail (1-5)",
    deadline: "Respect des délais",
    respected: "Respecté",
    notRespected: "Non respecté",
    relevance: "Pertinence de la solution (1-5)",
    autonomy: "Niveau d'autonomie (1-5)",
    observations: "Observations",
    decision: "Décision",
    saving: "Enregistrement…",
    submit: "Enregistrer l'évaluation",
  },
  en: {
    savedError: "Error while saving the evaluation.",
    serverError: "Unable to reach the server.",
    done: (decision: string) => `Evaluation saved — decision: ${decision}`,
    quality: "Work quality (1-5)",
    deadline: "Deadline compliance",
    respected: "Respected",
    notRespected: "Not respected",
    relevance: "Relevance of the solution (1-5)",
    autonomy: "Level of autonomy (1-5)",
    observations: "Observations",
    decision: "Decision",
    saving: "Saving…",
    submit: "Save evaluation",
  },
} as const;

export default function EvaluationForm({ ticketId, reportId, agentId }: { ticketId: string; reportId: string; agentId: string }) {
  const router = useRouter();
  const locale = useLocale();
  const tx = TXT[locale];
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [decision, setDecision] = useState("validated");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const body = {
      ticketId,
      reportId,
      agentId,
      quality: Number(fd.get("quality") || 3),
      deadlineRespect: fd.get("deadlineRespect") === "true",
      solutionRelevance: Number(fd.get("solutionRelevance") || 3),
      autonomy: Number(fd.get("autonomy") || 3),
      observations: String(fd.get("observations") || ""),
      decision: String(fd.get("decision") || "validated"),
    };
    try {
      const res = await fetch("/api/evaluations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setDecision(String(fd.get("decision") || "validated"));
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
    const selected = DECISIONS.find((d) => d.value === decision);
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800" data-evaluation-success>
        {tx.done(selected ? selected[locale] : decision)}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" data-evaluation-form>
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label htmlFor="quality" className="mb-2 block text-sm font-medium">{tx.quality}</label>
          <select id="quality" name="quality" defaultValue={3} className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm">
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="deadlineRespect" className="mb-2 block text-sm font-medium">{tx.deadline}</label>
          <select id="deadlineRespect" name="deadlineRespect" defaultValue="true" className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm">
            <option value="true">{tx.respected}</option>
            <option value="false">{tx.notRespected}</option>
          </select>
        </div>
        <div>
          <label htmlFor="solutionRelevance" className="mb-2 block text-sm font-medium">{tx.relevance}</label>
          <select id="solutionRelevance" name="solutionRelevance" defaultValue={3} className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm">
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="autonomy" className="mb-2 block text-sm font-medium">{tx.autonomy}</label>
          <select id="autonomy" name="autonomy" defaultValue={3} className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm">
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="observations" className="mb-2 block text-sm font-medium">{tx.observations}</label>
        <textarea id="observations" name="observations" rows={3} maxLength={5000} className="w-full rounded-lg border border-zinc-300 px-3 py-3 text-sm" />
      </div>

      <div>
        <label htmlFor="decision" className="mb-2 block text-sm font-medium">{tx.decision}</label>
        <select id="decision" name="decision" defaultValue="validated" className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm">
          {DECISIONS.map((d) => (
            <option key={d.value} value={d.value}>{d[locale]}</option>
          ))}
        </select>
      </div>

      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

      <button type="submit" disabled={saving} className="rounded-lg bg-zinc-900 px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-50">
        {saving ? tx.saving : tx.submit}
      </button>
    </form>
  );
}
