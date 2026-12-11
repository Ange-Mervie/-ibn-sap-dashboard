"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Hourglass, Layers, Users } from "lucide-react";
import type { Issue } from "@/lib/issues";
import { isOpen, ageDays } from "@/lib/issues";
import { Panel } from "./Charts";
import KpiCard from "./KpiCard";
import SectionHeader from "./SectionHeader";
import { useLocale } from "@/lib/locale-context";
import type { HomeProps } from "./homeProps";
import type { WorkPayment } from "@/db/schema";

const OVERDUE_AFTER_DAYS = 30;

const PAYMENT_LABEL: Record<string, { fr: string; en: string }> = {
  to_pay: { fr: "En attente", en: "Pending" },
  pending: { fr: "À vérifier", en: "To review" },
  partial: { fr: "Partiellement payé", en: "Partially paid" },
  paid: { fr: "Payé", en: "Paid" },
  not_billable: { fr: "Non facturable", en: "Not billable" },
};

const TXT = {
  fr: {
    title: "Supervision — Manager",
    subtitle: (name: string) => `Vue de supervision de l'équipe ${name} : charge, urgences, affectations et retards.`,
    toAssign: "Tickets à affecter",
    toAssignSub: "Ouverts sans assignation",
    critical: "Critiques / à haut risque",
    criticalSub: "Ouverts avec priorité élevée",
    overdue: "En retard",
    overdueSub: (n: number) => `Ouverts de plus de ${n} jours`,
    workload: "Charge max. (consultant)",
    workloadSub: "Tickets ouverts en cours",
    assignPanel: "Tickets à affecter",
    noneAssign: "Aucun ticket à affecter.",
    workloadPanel: "Charge de travail par consultant",
    openTickets: (n: number) => `${n} ticket(s) ouvert(s)`,
    noWorkload: "Aucun consultant avec des tickets.",
    performance: "Performance de l'équipe",
    payments: "Paiements des interventions",
    selectTicket: "Sélectionner un ticket pour le paiement",
    chooseTicket: "Sélectionner un ticket…",
    ticket: "Ticket",
    agent: "Agent",
    workDone: "Travail effectué",
    due: "Montant dû",
    paid: "Montant payé",
    balance: "Solde",
    paymentDate: "Date paiement",
    reference: "Référence",
    completionDate: "Date réalisation",
    status: "Statut",
    proof: "Preuve",
    noPayment: "Aucun paiement enregistré pour ce ticket.",
    selectPrompt: "Sélectionnez un ticket pour consulter les paiements liés aux interventions.",
    noAgentData: "Aucune donnée d'activité par consultant.",
    inProgress: "En cours",
    closed: "Clôturés",
    unassigned: "Non assigné",
  },
  en: {
    title: "Supervision — Manager",
    subtitle: (name: string) => `Team supervision view for ${name}: workload, urgency, assignments and delays.`,
    toAssign: "Tickets to assign",
    toAssignSub: "Open without assignee",
    critical: "Critical / high risk",
    criticalSub: "Open with high priority",
    overdue: "Overdue",
    overdueSub: (n: number) => `Open for more than ${n} days`,
    workload: "Max workload (consultant)",
    workloadSub: "Open tickets in progress",
    assignPanel: "Tickets to assign",
    noneAssign: "No ticket to assign.",
    workloadPanel: "Workload by consultant",
    openTickets: (n: number) => `${n} open ticket(s)`,
    noWorkload: "No consultant with tickets.",
    performance: "Team performance",
    payments: "Intervention payments",
    selectTicket: "Select a ticket for payment",
    chooseTicket: "Select a ticket…",
    ticket: "Ticket",
    agent: "Agent",
    workDone: "Work performed",
    due: "Amount due",
    paid: "Amount paid",
    balance: "Balance",
    paymentDate: "Payment date",
    reference: "Reference",
    completionDate: "Completion date",
    status: "Status",
    proof: "Proof",
    noPayment: "No payment recorded for this ticket.",
    selectPrompt: "Select a ticket to view payments linked to interventions.",
    noAgentData: "No activity data by consultant.",
    inProgress: "In progress",
    closed: "Closed",
    unassigned: "Unassigned",
  },
} as const;

export default function ManagerHome(props: HomeProps) {
  const { issues, user } = props;
  const locale = useLocale();
  const tx = TXT[locale];
  const dateLocale = locale === "fr" ? "fr-FR" : "en-GB";

  const open = useMemo(() => issues.filter((i) => isOpen(i)), [issues]);
  const toAssign = useMemo(() => open.filter((i) => !i.assignee), [open]);
  const critical = useMemo(
    () => open.filter((i) => i.priority === "Critical" || i.priority === "High"),
    [open]
  );
  const overdue = useMemo(
    () => open.filter((i) => { const a = ageDays(i); return a !== null && a >= OVERDUE_AFTER_DAYS; }),
    [open]
  );
  const workload = useMemo(() => {
    const m = new Map<string, { name: string; count: number }>();
    for (const i of open) {
      const key = i.assignee || tx.unassigned;
      const cur = m.get(key) ?? { name: key, count: 0 };
      cur.count += 1;
      m.set(key, cur);
    }
    return [...m.values()].sort((a, b) => b.count - a.count).slice(0, 6);
  }, [open, tx]);

  const topWorkload = workload[0]?.count ?? 0;

  const [payTicketId, setPayTicketId] = useState("");
  const [payments, setPayments] = useState<WorkPayment[]>([]);

  useEffect(() => {
    if (!payTicketId) {
      return;
    }
    let cancelled = false;
    fetch(`/api/payments?ticketId=${encodeURIComponent(payTicketId)}`)
      .then((r) => (r.ok ? r.json() : { payments: [] }))
      .then((d) => {
        if (!cancelled) setPayments((d as { payments?: WorkPayment[] })?.payments ?? []);
      })
      .catch(() => {
        if (!cancelled) setPayments([]);
      });
    return () => {
      cancelled = true;
    };
  }, [payTicketId]);

  return (
    <>
      <SectionHeader
        title={tx.title}
        subtitle={tx.subtitle(user.name)}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard label={tx.toAssign} value={toAssign.length} sub={tx.toAssignSub} icon={<Layers size={15} />} color="text-orange-600" />
        <KpiCard label={tx.critical} value={critical.length} sub={tx.criticalSub} icon={<AlertTriangle size={15} />} color="text-red-600" />
        <KpiCard label={tx.overdue} value={overdue.length} sub={tx.overdueSub(OVERDUE_AFTER_DAYS)} icon={<Hourglass size={15} />} color="text-amber-600" />
        <KpiCard label={tx.workload} value={topWorkload} sub={tx.workloadSub} icon={<Users size={15} />} color="text-blue-600" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title={tx.assignPanel}>
          <ul className="space-y-2">
            {toAssign.slice(0, 10).map((i) => (
              <li key={i.id} className="flex items-center justify-between rounded-lg border border-zinc-200 px-3 py-2 text-sm">
                <span className="font-semibold text-zinc-900">{i.id}</span>
                <span className="min-w-0 flex-1 text-zinc-600">{i.description}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${i.priority === "Critical" ? "bg-red-100 text-red-700" : "bg-orange-100 text-orange-700"}`}>
                  {i.priority}
                </span>
              </li>
            ))}
            {toAssign.length === 0 && <p className="py-6 text-center text-sm text-zinc-400">{tx.noneAssign}</p>}
          </ul>
        </Panel>
        <Panel title={tx.workloadPanel}>
          <ul className="space-y-2">
            {workload.map((w) => (
              <li key={w.name} className="flex items-center justify-between rounded-lg border border-zinc-200 px-3 py-2 text-sm">
                <span className="font-medium text-zinc-800">{w.name}</span>
                <span className="text-zinc-600">{tx.openTickets(w.count)}</span>
              </li>
            ))}
            {workload.length === 0 && <p className="py-6 text-center text-sm text-zinc-400">{tx.noWorkload}</p>}
          </ul>
        </Panel>
      </div>

      <Panel title={tx.performance}>
        <AgentPerformance issues={open} />
      </Panel>

      <Panel title={tx.payments}>
        <div className="mb-4 max-w-md">
          <select
            aria-label={tx.selectTicket}
            value={payTicketId}
            onChange={(e) => setPayTicketId(e.target.value)}
            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-blue-600 focus:outline-none"
          >
            <option value="">{tx.chooseTicket}</option>
            {open.filter((i) => i.assignee).map((i) => (
              <option key={i.id} value={i.id}>
                #{i.id} — {i.description}
              </option>
            ))}
          </select>
        </div>
        {payTicketId ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-zinc-200 text-left text-xs text-zinc-500">
                  <tr>
                    <th className="px-3 py-2 font-medium">{tx.ticket}</th>
                    <th className="px-3 py-2 font-medium">{tx.agent}</th>
                    <th className="px-3 py-2 font-medium">{tx.workDone}</th>
                    <th className="px-3 py-2 font-medium">{tx.due}</th>
                    <th className="px-3 py-2 font-medium">{tx.paid}</th>
                    <th className="px-3 py-2 font-medium">{tx.balance}</th>
                    <th className="px-3 py-2 font-medium">{tx.paymentDate}</th>
                    <th className="px-3 py-2 font-medium">{tx.reference}</th>
                    <th className="px-3 py-2 font-medium">{tx.completionDate}</th>
                    <th className="px-3 py-2 font-medium">{tx.status}</th>
                    <th className="px-3 py-2 font-medium">{tx.proof}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-zinc-50">
                      <td className="px-3 py-2 font-semibold text-zinc-900">#{p.ticketId}</td>
                      <td className="px-3 py-2 text-zinc-600">{p.agentId}</td>
                      <td className="px-3 py-2 text-zinc-600">{p.nature || "—"}</td>
                      <td className="px-3 py-2 text-zinc-600">{p.amountPlanned}</td>
                      <td className="px-3 py-2 text-zinc-600">{p.amountPaid}</td>
                      <td className="px-3 py-2 text-zinc-600">{p.amountPlanned - p.amountPaid}</td>
                      <td className="px-3 py-2 text-zinc-600">{p.paymentDate ? new Date(String(p.paymentDate)).toLocaleDateString(dateLocale) : "—"}</td>
                      <td className="px-3 py-2 text-zinc-600">{p.transactionRef || "—"}</td>
                      <td className="px-3 py-2 text-zinc-600">{p.interventionDate ? new Date(String(p.interventionDate)).toLocaleDateString(dateLocale) : "—"}</td>
                      <td className="px-3 py-2 text-zinc-600">{PAYMENT_LABEL[p.paymentStatus]?.[locale] ?? p.paymentStatus}</td>
                      <td className="px-3 py-2 text-zinc-600">{p.proof || "—"}</td>
                    </tr>
                  ))}
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="px-3 py-6 text-center text-sm text-zinc-400">{tx.noPayment}</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
        ) : (
          <p className="py-6 text-center text-sm text-zinc-400">{tx.selectPrompt}</p>
        )}
      </Panel>
    </>
  );
}

function AgentPerformance({ issues }: { issues: Issue[] }) {
  const tx = TXT[useLocale()];
  const rows = useMemo(() => {
    const map = new Map<string, { assignee: string; open: number; critical: number; closed: number }>();
    for (const i of issues) {
      const key = i.assignee || tx.unassigned;
      const cur = map.get(key) ?? { assignee: key, open: 0, critical: 0, closed: 0 };
      if (isOpen(i)) {
        cur.open += 1;
        if (i.priority === "Critical" || i.priority === "High") cur.critical += 1;
      } else {
        cur.closed += 1;
      }
      map.set(key, cur);
    }
    return [...map.values()].sort((a, b) => b.open - a.open);
  }, [issues, tx]);

  if (rows.length === 0) {
    return <p className="py-6 text-center text-sm text-zinc-400">{tx.noAgentData}</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b border-zinc-200 text-left text-xs text-zinc-500">
          <tr>
            <th className="px-3 py-2 font-medium">{tx.agent}</th>
            <th className="px-3 py-2 font-medium">{tx.inProgress}</th>
            <th className="px-3 py-2 font-medium">{tx.critical}</th>
            <th className="px-3 py-2 font-medium">{tx.closed}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {rows.map((r) => (
            <tr key={r.assignee} className="hover:bg-zinc-50">
              <td className="px-3 py-2 font-medium text-zinc-900">{r.assignee}</td>
              <td className="px-3 py-2 text-zinc-600">{r.open}</td>
              <td className="px-3 py-2 text-zinc-600">{r.critical}</td>
              <td className="px-3 py-2 text-zinc-600">{r.closed}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
