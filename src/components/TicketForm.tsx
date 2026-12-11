"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Send, AlertTriangle } from "lucide-react";
import { STATUSES, PRIORITIES, MODULES } from "@/lib/issues";
import { t, type Locale } from "@/lib/i18n";

const field =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-blue-600 focus:outline-none";
const label = "mb-1 block text-sm font-medium text-zinc-700";

type TicketFormProps = {
  locale: Locale;
};

export default function TicketForm({ locale }: TicketFormProps) {
  const router = useRouter();
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    status: "Not Started",
    priority: "Medium",
    module: "",
    raisedBy: "",
    email: "",
    openDate: "",
    closeDate: "",
    instructions: "",
    deadline: "",
  });

  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrors([]);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const body = await res.json();
      if (res.status === 201 && body.ticket?.id) {
        router.push(`/tickets/${encodeURIComponent(body.ticket.id)}`);
        router.refresh();
        return;
      }
      setErrors(
        Array.isArray(body.errors) && body.errors.length
          ? body.errors
          : [body.error || (locale === "fr" ? `Erreur ${res.status} : enregistrement impossible.` : `Error ${res.status}: saving failed.`)]
      );
    } catch {
      setErrors([locale === "fr" ? "Impossible de contacter le serveur. Réessayez." : "Unable to contact the server. Please try again."]);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form data-ticket-form onSubmit={submit} className="mt-5 rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
      {errors.length > 0 && (
        <div data-create-error className="mb-4 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <ul className="list-inside list-disc space-y-0.5">
            {errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <label className={label} htmlFor="title">
          {t(locale, "ticketTitle")} *
        </label>
        <input
          id="title"
          className={field}
          value={form.title}
          onChange={(e) => set("title")(e.target.value)}
          placeholder={t(locale, "ticketTitle")}
          required
        />
      </div>

      <div className="mt-4">
        <label className={label} htmlFor="description">
          {t(locale, "ticketDescription")} *
        </label>
        <textarea
          id="description"
          rows={4}
          className={field}
          value={form.description}
          onChange={(e) => set("description")(e.target.value)}
          placeholder={locale === "fr" ? "Objet et détails de l'incident…" : "Subject and details of the incident…"}
          required
        />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="module">
            {t(locale, "ticketCategory")} *
          </label>
          <select id="module" className={field} value={form.module} onChange={(e) => set("module")(e.target.value)} required>
            <option value="">{t(locale, "notSpecified")}</option>
            {MODULES.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="priority">{t(locale, "ticketPriority")}</label>
          <select id="priority" className={field} value={form.priority} onChange={(e) => set("priority")(e.target.value)}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="raisedBy">
            {t(locale, "raisedBy")} *
          </label>
          <input
            id="raisedBy"
            className={field}
            value={form.raisedBy}
            onChange={(e) => set("raisedBy")(e.target.value)}
            placeholder={locale === "fr" ? "Nom du demandeur" : "Requester name"}
            required
          />
        </div>
        <div>
          <label className={label} htmlFor="email">{t(locale, "email")}</label>
          <input
            id="email"
            type="email"
            className={field}
            value={form.email}
            onChange={(e) => set("email")(e.target.value)}
            placeholder="prenom.nom@exemple.com"
          />
        </div>
        <div>
          <label className={label} htmlFor="openDate">{t(locale, "ticketOpenDate")}</label>
          <input
            id="openDate"
            type="date"
            className={field}
            value={form.openDate}
            onChange={(e) => set("openDate")(e.target.value)}
          />
        </div>
        <div>
          <label className={label} htmlFor="deadline">{t(locale, "ticketDeadline")}</label>
          <input
            id="deadline"
            type="date"
            className={field}
            value={form.deadline}
            onChange={(e) => set("deadline")(e.target.value)}
          />
        </div>
        <div>
          <label className={label} htmlFor="instructions">{t(locale, "ticketInstructions")}</label>
          <textarea
            id="instructions"
            rows={2}
            className={field}
            value={form.instructions}
            onChange={(e) => set("instructions")(e.target.value)}
            placeholder={locale === "fr" ? "Consignes pour le consultant…" : "Instructions for the consultant…"}
          />
        </div>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
        >
          <Send size={15} /> {saving ? t(locale, "saveChanges") : t(locale, "createTicket")}
        </button>
        <Link
          href="/"
          className="flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-50"
        >
          <ArrowLeft size={15} /> {t(locale, "cancel")}
        </Link>
      </div>
    </form>
  );
}
