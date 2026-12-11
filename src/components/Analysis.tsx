"use client";

import { useMemo } from "react";
import type { Issue, Filters, DimKey } from "@/lib/issues";
import { isOpen, ageDays, resolutionDays, countBy, PRIORITIES } from "@/lib/issues";
import { useLocale } from "@/lib/locale-context";
import { Panel, ChartBox, CountBars, HorizontalBars, StatusPie, PAYMENT_COLORS, PRIORITY_COLORS } from "./Charts";
import SectionHeader from "./SectionHeader";

const DELAY_BUCKETS = [
  { label: { fr: "0-3 j", en: "0-3 d" }, min: 0, max: 3 },
  { label: { fr: "4-7 j", en: "4-7 d" }, min: 4, max: 7 },
  { label: { fr: "8-14 j", en: "8-14 d" }, min: 8, max: 14 },
  { label: { fr: "15-30 j", en: "15-30 d" }, min: 15, max: 30 },
  { label: { fr: "> 30 j", en: "> 30 d" }, min: 31, max: Infinity },
];

const TXT = {
  fr: {
    headerTitle: "Analyse et performance",
    headerSubtitle: "Délais, ancienneté, paiement et répartition des incidents",
    avgDelay: "Délai moyen de résolution",
    days: "jours",
    notComputable: "Non calculable",
    validDates: (a: number, b: number) => `${a}/${b} tickets avec dates valides`,
    maxDelay: "Délai maximal observé",
    amongClosed: "Parmi les tickets clôturés",
    oldestOpen: "Ouverts les plus anciens",
    ticketNo: "Ticket n°",
    blockedWaiting: "Bloqués / en attente",
    blockedList: "Blocked, On Hold, waiting for Customer",
    resolutionTitle: "Délais de résolution (uniquement tickets avec dates valides)",
    noDelay: "Aucun délai calculable : dates de clôture manquantes ou invalides.",
    paymentTitle: "Statuts de paiement (cliquez pour filtrer)",
    paymentNote: "INVOICED ≠ PAID : facturé ne signifie pas payé.",
    notSpecified: "Non renseigné",
    oldestTitle: "Tickets les plus anciens encore ouverts",
    noOpen: "Aucun ticket ouvert pour ces filtres.",
    blockedTitle: "Tickets bloqués ou en attente",
    noBlocked: "Aucun ticket bloqué ou en attente.",
    openSince: "ouvert le",
    moduleNotSet: "module non renseigné",
    priorityTitle: "Répartition des priorités (cliquez pour filtrer)",
    moduleTitle: "Incidents par module SAP (cliquez pour filtrer)",
    managerAgeing: "Ancienneté des incidents (récents / à surveiller / en retard)",
    managerAgent: "Tickets en cours par consultant responsable",
    consultantStatus: "Mes tickets par statut",
    consultantPeriod: "Mes interventions réalisées par période",
    ageingLess30: "Moins de 30 j",
    ageing30to90: "De 30 à 90 j",
    ageingMore90: "Plus de 90 j",
    unassigned: "Non assigné",
  },
  en: {
    headerTitle: "Analysis & performance",
    headerSubtitle: "Delays, ageing, payment and incident distribution",
    avgDelay: "Average resolution time",
    days: "days",
    notComputable: "Not computable",
    validDates: (a: number, b: number) => `${a}/${b} tickets with valid dates`,
    maxDelay: "Maximum observed delay",
    amongClosed: "Among closed tickets",
    oldestOpen: "Oldest open tickets",
    ticketNo: "Ticket #",
    blockedWaiting: "Blocked / waiting",
    blockedList: "Blocked, On Hold, waiting for Customer",
    resolutionTitle: "Resolution times (valid dates only)",
    noDelay: "No computable delay: missing or invalid closing dates.",
    paymentTitle: "Payment statuses (click to filter)",
    paymentNote: "INVOICED ≠ PAID: invoiced does not mean paid.",
    notSpecified: "Not specified",
    oldestTitle: "Oldest tickets still open",
    noOpen: "No open ticket for these filters.",
    blockedTitle: "Blocked or waiting tickets",
    noBlocked: "No blocked or waiting ticket.",
    openSince: "opened on",
    moduleNotSet: "module not set",
    priorityTitle: "Priority breakdown (click to filter)",
    moduleTitle: "Incidents by SAP module (click to filter)",
    managerAgeing: "Incident ageing (recent / watch / overdue)",
    managerAgent: "Open tickets by responsible consultant",
    consultantStatus: "My tickets by status",
    consultantPeriod: "My completed interventions by period",
    ageingLess30: "Less than 30 d",
    ageing30to90: "30 to 90 d",
    ageingMore90: "More than 90 d",
    unassigned: "Unassigned",
  },
} as const;

export default function Analysis({
  issues,
  charts,
  filters,
  onToggle,
  role,
}: {
  issues: Issue[];
  // Données par graphique (chaque dimension exclue de son propre filtre)
  charts: { priority: Issue[]; module: Issue[]; payment: Issue[] };
  filters: Filters;
  onToggle: (dim: DimKey, value: string) => void;
  role?: string;
}) {
  const locale = useLocale();
  const tx = TXT[locale];
  const isManager = role === "manager";
  const isConsultant = role === "consultant";
  const open = useMemo(() => issues.filter(isOpen), [issues]);

  // Délais de résolution (uniquement calculables)
  const delays = useMemo(
    () => issues.map(resolutionDays).filter((x): x is number => x !== null),
    [issues]
  );
  const avg = delays.length ? delays.reduce((a, b) => a + b, 0) / delays.length : null;
  const max = delays.length ? Math.max(...delays) : null;

  const delayBuckets = useMemo(
    () =>
      DELAY_BUCKETS.map((b) => ({
        name: b.label[locale],
        value: delays.filter((d) => d >= b.min && d <= b.max).length,
      })),
    [delays, locale]
  );

  // Tickets les plus anciens encore ouverts
  const oldestOpen = useMemo(
    () =>
      [...open]
        .filter((i) => ageDays(i) !== null)
        .sort((a, b) => (ageDays(b) ?? 0) - (ageDays(a) ?? 0))
        .slice(0, 8),
    [open]
  );

  // Bloqués / en attente
  const blocked = useMemo(
    () => open.filter((i) => ["Blocked", "On Hold", "waiting for Customer"].includes(i.status)),
    [open]
  );

  const managerAgeing = useMemo(() => {
    const buckets = [
      { name: tx.ageingLess30, value: 0 },
      { name: tx.ageing30to90, value: 0 },
      { name: tx.ageingMore90, value: 0 },
    ];
    for (const i of open) {
      const a = ageDays(i);
      if (a === null) continue;
      if (a < 30) buckets[0].value += 1;
      else if (a < 90) buckets[1].value += 1;
      else buckets[2].value += 1;
    }
    return buckets;
  }, [open, tx]);

  const managerByAgent = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of open) {
      const key = i.assignee || tx.unassigned;
      m.set(key, (m.get(key) ?? 0) + 1);
    }
    return [...m.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  }, [open, tx]);

  const agentByStatus = useMemo(() => countBy(issues, "status"), [issues]);
  const agentMonthlyClosed = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of issues) {
      if (!i.closeDate) continue;
      const k = i.closeDate.slice(0, 7);
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return [...m.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [issues]);


  // Paiement (NE PAS confondre avec le statut de résolution)
  const paymentData = useMemo(() => {
    const withPay = countBy(charts.payment, "payment");
    return withPay.map((p) => ({
      name: p.name === "(non renseigné)" ? tx.notSpecified : p.name,
      value: p.value,
    }));
  }, [charts.payment, tx]);

  return (
    <div>
      <SectionHeader
        title={tx.headerTitle}
        subtitle={tx.headerSubtitle}
      />

      {/* KPI secondaires */}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Panel>
          <p className="text-xs text-zinc-500">{tx.avgDelay}</p>
          <p className="mt-1 text-xl font-bold text-zinc-900">{avg !== null ? `${avg.toFixed(1)} ${tx.days}` : tx.notComputable}</p>
          <p className="mt-1 text-[11px] text-zinc-400">{tx.validDates(delays.length, issues.length)}</p>
        </Panel>
        <Panel>
          <p className="text-xs text-zinc-500">{tx.maxDelay}</p>
          <p className="mt-1 text-xl font-bold text-zinc-900">{max !== null ? `${max} ${tx.days}` : "—"}</p>
          <p className="mt-1 text-[11px] text-zinc-400">{tx.amongClosed}</p>
        </Panel>
        <Panel>
          <p className="text-xs text-zinc-500">{tx.oldestOpen}</p>
          <p className="mt-1 text-xl font-bold text-red-600">{oldestOpen.length ? `${ageDays(oldestOpen[0])} ${tx.days}` : "—"}</p>
          <p className="mt-1 text-[11px] text-zinc-400">{tx.ticketNo} {oldestOpen[0]?.id || "—"}</p>
        </Panel>
        <Panel>
          <p className="text-xs text-zinc-500">{tx.blockedWaiting}</p>
          <p className="mt-1 text-xl font-bold text-orange-600">{blocked.length}</p>
          <p className="mt-1 text-[11px] text-zinc-400">{tx.blockedList}</p>
        </Panel>
      </div>

      {/* Graphiques */}
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title={tx.resolutionTitle}>
          {delays.length ? (
            <CountBars data={delayBuckets} color="#2563eb" />
          ) : (
            <p className="py-10 text-center text-sm text-zinc-400">
              {tx.noDelay}
            </p>
          )}
        </Panel>

        <Panel title={tx.paymentTitle}>
          <ChartBox id="a-payment" data={paymentData}>
            <CountBars
              data={paymentData}
              color={(n) => PAYMENT_COLORS[n] || "#cbd5e1"}
              order={["PAID", "INVOICED", "NOT INVOICED", tx.notSpecified]}
              dim="payment"
              active={filters.payment}
              onSelect={onToggle}
            />
          </ChartBox>
          <p className="mt-2 text-xs text-zinc-400">
            {tx.paymentNote}
          </p>
        </Panel>
      </div>

      {!isManager ? (
        <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel title={tx.oldestTitle}>
          {oldestOpen.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-400">{tx.noOpen}</p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {oldestOpen.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-800" title={i.description}>
                      #{i.id} — {i.description}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {i.status} · {i.priority} · {i.module || tx.moduleNotSet} · {tx.openSince} {i.openDate}
                    </p>
                  </div>
                  <span className="shrink-0 rounded bg-red-50 px-2 py-1 text-xs font-semibold text-red-700">
                    {ageDays(i)} {locale === "fr" ? "j" : "d"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={tx.blockedTitle}>
          {blocked.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-400">{tx.noBlocked}</p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {blocked.slice(0, 8).map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-800" title={i.description}>
                      n° {i.id} — {i.description}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {i.status} · {i.priority} · ouvert le {i.openDate}
                    </p>
                  </div>
                  <span className="shrink-0 rounded bg-orange-50 px-2 py-1 text-xs font-semibold text-orange-700">
                    {ageDays(i) !== null ? `${ageDays(i)} j` : "—"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        </div>
      ) : null}

      {/* Repartition par priorite / module — cliquables et synchronisés */}
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title={tx.priorityTitle}>
          <ChartBox id="a-priority" data={countBy(charts.priority, "priority")}>
            <CountBars
              data={countBy(charts.priority, "priority")}
              color={(n) => PRIORITY_COLORS[n] || "#94a3b8"}
              order={[...PRIORITIES]}
              dim="priority"
              active={filters.priority}
              onSelect={onToggle}
            />
          </ChartBox>
        </Panel>
        <Panel title={tx.moduleTitle}>
          <ChartBox id="a-module" data={countBy(charts.module, "module")}>
            <HorizontalBars
              data={countBy(charts.module, "module")}
              color="#2563eb"
              dim="module"
              active={filters.module}
              onSelect={onToggle}
            />
          </ChartBox>
        </Panel>
      </div>

      {isManager ? (
        <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel title={tx.managerAgeing}>
            <CountBars data={managerAgeing} color="#2563eb" />
          </Panel>
          <Panel title={tx.managerAgent}>
            <HorizontalBars data={managerByAgent} color="#2563eb" />
          </Panel>
        </div>
      ) : null}

      {isConsultant ? (
        <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel title={tx.consultantStatus}>
            <StatusPie data={agentByStatus} />
          </Panel>
          <Panel title={tx.consultantPeriod}>
            <CountBars data={agentMonthlyClosed} color="#2563eb" />
          </Panel>
        </div>
      ) : null}
    </div>
  );
}
