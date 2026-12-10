"use client";

import { useEffect, useState } from "react";
import { t, type Locale } from "@/lib/i18n";

type Agent = { id: number; name: string; email: string; role: string; active: boolean };
type Ticket = {
  id: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  module: string;
  raisedBy: string;
  openDate: string;
  closeDate: string;
  assignee: string;
  assigned_by: string;
  assigned_at: string;
  instructions: string;
  deadline: string;
};

export default function AssignationClient({ locale }: { locale: Locale }) {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [ticketsList, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setError(null);
      try {
        const [aRes, tRes] = await Promise.all([
          fetch("/api/agents", { cache: "no-store" }).then((r) => r.json()),
          fetch("/api/tickets", { cache: "no-store" }).then((r) => r.json()),
        ]);
        if (cancelled) return;
        setAgents(aRes?.agents ?? []);
        setTickets(tRes?.tickets ?? []);
      } catch {
        if (!cancelled) setError(t(locale, "errorLoadAssign"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [locale]);

  async function assign(ticketId: string) {
    const agentEmail = selectedAgent[ticketId];
    if (!agentEmail) return;
    setSaving(ticketId);
    setError(null);
    try {
      const res = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignee: agentEmail }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body?.error ?? t(locale, "assignFailed"));
      }
      const aRes = await fetch("/api/agents", { cache: "no-store" });
      const tRes = await fetch("/api/tickets", { cache: "no-store" });
      setAgents((await aRes.json())?.agents ?? []);
      setTickets((await tRes.json())?.tickets ?? []);
    } catch {
      setError(t(locale, "assignFailed"));
    } finally {
      setSaving(null);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-50">
        <div className="mx-auto max-w-[1500px] px-4 py-6">
          <p className="py-10 text-center text-sm text-zinc-400">{t(locale, "loadingTickets")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <div className="mx-auto max-w-[1500px] px-4 py-6">
        <div className="mb-4">
          <h1 className="text-xl font-bold text-zinc-900">{t(locale, "ticketAssignment")}</h1>
          <p className="mt-1 text-sm text-zinc-500">{t(locale, "assignDesc")}</p>
        </div>
        {error ? <p className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

        <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-left text-xs text-zinc-600">
              <tr>
                <th className="px-3 py-3 font-semibold">{t(locale, "ref")}</th>
                <th className="px-3 py-3 font-semibold">{t(locale, "ticketTitle")}</th>
                <th className="px-3 py-3 font-semibold">{t(locale, "ticketPriority")}</th>
                <th className="px-3 py-3 font-semibold">{t(locale, "ticketStatus")}</th>
                <th className="px-3 py-3 font-semibold">{t(locale, "ticketOpenDate")}</th>
                <th className="px-3 py-3 font-semibold">{t(locale, "ticketAssignee")}</th>
                <th className="px-3 py-3 font-semibold">{t(locale, "action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {ticketsList.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-sm text-zinc-500">{t(locale, "noTickets")}</td></tr>
              )}
              {ticketsList.map((ticket) => (
                <tr key={ticket.id} className="border-t">
                  <td className="px-3 py-2.5 font-mono text-xs">{ticket.id}</td>
                  <td className="max-w-[260px] truncate px-3 py-2.5" title={ticket.title || ticket.description}>{ticket.title || ticket.description}</td>
                  <td className="px-3 py-2.5 text-zinc-700">{ticket.priority}</td>
                  <td className="px-3 py-2.5 text-zinc-700">{ticket.status}</td>
                  <td className="px-3 py-2.5 text-zinc-600">{ticket.openDate || "—"}</td>
                  <td className="px-3 py-2.5 text-zinc-700">{ticket.assignee || t(locale, "notAssigned")}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <select
                        value={selectedAgent[ticket.id] ?? ticket.assignee ?? ""}
                        onChange={(e) => setSelectedAgent((s) => ({ ...s, [ticket.id]: e.target.value }))}
                        className="rounded-md border border-zinc-300 px-2 py-1.5 text-sm"
                      >
                        <option value="">{ticket.assignee ? t(locale, "changeConsultant") : t(locale, "selectConsultant")}</option>
                        {agents.filter((a) => a.role === "consultant" && a.active).map((a) => (
                          <option key={a.id} value={a.email}>{a.name} ({a.email})</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => assign(ticket.id)}
                        disabled={!selectedAgent[ticket.id] || saving === ticket.id}
                        className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {saving === ticket.id ? t(locale, "assigning") : t(locale, "assign")}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
