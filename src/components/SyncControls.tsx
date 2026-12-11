"use client";

import { useState } from "react";
import { RefreshCw, Plug } from "lucide-react";
import type { SyncRun } from "@/db/schema";
import { useLocale } from "@/lib/locale-context";

const TXT = {
  fr: {
    title: "Synchronisation Gmail",
    connect: "Connecter Gmail",
    notConfigured: "Gmail non configuré",
    notConfiguredMsg: "Gmail non configuré : impossible de synchroniser.",
    syncNow: "Synchroniser",
    syncing: "Synchronisation…",
    done: (fetched: number, added: number) => `Synchronisation terminée : ${fetched} message(s) lus, ${added} candidat(s) ajouté(s).`,
    failed: "Échec de la synchronisation Gmail.",
    lastSync: "Dernière sync",
    candidate: "candidat(s)",
    token: "Jeton d'accès présent en base.",
  },
  en: {
    title: "Gmail synchronization",
    connect: "Connect Gmail",
    notConfigured: "Gmail not configured",
    notConfiguredMsg: "Gmail not configured: synchronization is not possible.",
    syncNow: "Sync now",
    syncing: "Syncing…",
    done: (fetched: number, added: number) => `Synchronization complete: ${fetched} message(s) read, ${added} candidate(s) added.`,
    failed: "Gmail synchronization failed.",
    lastSync: "Last sync",
    candidate: "candidate(s)",
    token: "Access token present in the database.",
  },
} as const;

export function SyncControls({
  configured,
  lastSync,
  accessToken,
}: {
  configured: boolean;
  lastSync: SyncRun | null;
  accessToken?: string;
}) {
  const locale = useLocale();
  const tx = TXT[locale];
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function runSync() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/gmail/sync", { method: "POST" });
      const body = await res.json();
      if (res.status === 503) {
        setMsg(body.detail || tx.notConfiguredMsg);
      } else {
        setMsg(tx.done(body.fetched ?? 0, body.newMessages ?? 0));
      }
    } catch {
      setMsg(tx.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      data-gmail-status
      className="mt-6 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <h2 className="mb-4 text-lg font-bold">{tx.title}</h2>
      <div className="flex flex-wrap items-center gap-3">
        {configured ? (
          <a
            href="/api/gmail/auth-url"
            className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plug size={15} /> {tx.connect}
          </a>
        ) : (
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
            {tx.notConfigured}
          </span>
        )}
        <button
          type="button"
          onClick={runSync}
          disabled={busy || !configured}
          className="flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-600 shadow-sm hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RefreshCw size={14} className={busy ? "animate-spin" : ""} /> {busy ? tx.syncing : tx.syncNow}
        </button>
        {lastSync && (
          <span className="text-xs text-zinc-500">
            {tx.lastSync} : {lastSync.ranAt ? new Date(lastSync.ranAt).toLocaleString(locale === "fr" ? "fr-FR" : "en-GB") : "—"} · {lastSync.newMessages} {tx.candidate} ·{" "}
            {lastSync.outcome}
          </span>
        )}
      </div>
      {msg && <p className="mt-3 text-sm text-zinc-700">{msg}</p>}
      {accessToken && <p className="mt-2 text-xs text-zinc-500">{tx.token}</p>}
    </section>
  );
}
