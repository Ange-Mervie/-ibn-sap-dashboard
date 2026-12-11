"use client";

import { useMemo } from "react";
import { AlertTriangle, CheckCircle2, Clock, Layers } from "lucide-react";
import type { Issue } from "@/lib/issues";
import { isOpen, ageDays, resolutionDays, countBy, PRIORITIES } from "@/lib/issues";
import { Panel, ChartBox, StatusPie, CountBars, HorizontalBars, TimelineBars, PRIORITY_COLORS } from "./Charts";
import KpiCard from "./KpiCard";
import { monthlyTimeline } from "./Overview";
import { useLocale } from "@/lib/locale-context";
import type { HomeProps } from "./homeProps";

const TXT = {
  fr: {
    totalTickets: "Total tickets",
    allTickets: "Tous les tickets",
    among: (n: number) => `sur ${n} au total`,
    closed: "Clôturés",
    closedSub: "Statut Closed",
    open: "Ouverts",
    openSub: "Tous statuts non clôturés",
    criticalHigh: "Critical + High",
    criticalHighSub: "Priorités critiques et haute criticité",
    byStatus: "Répartition par statut (cliquez pour filtrer)",
    byPriority: "Tickets par priorité (cliquez pour filtrer)",
    byModule: "Incidents par module SAP (cliquez pour filtrer)",
    timeline: "Évolution mensuelle : ouverts vs clôturés (cliquez un mois pour filtrer)",
    noDate: "Aucune donnée de date pour ces filtres.",
    recentIncidents: "Incidents récents",
    ref: "Réf",
    description: "Description",
    priority: "Priorité",
    status: "Statut",
    module: "Module",
    openedOn: "Ouvert le",
    missing: "Information absente",
    recentActivity: "Dernières activités",
    noActivity: "Aucune activité récente.",
  },
  en: {
    totalTickets: "Total tickets",
    allTickets: "All tickets",
    among: (n: number) => `of ${n} total`,
    closed: "Closed",
    closedSub: "Closed status",
    open: "Open",
    openSub: "All non-closed statuses",
    criticalHigh: "Critical + High",
    criticalHighSub: "Critical and high priority",
    byStatus: "Breakdown by status (click to filter)",
    byPriority: "Tickets by priority (click to filter)",
    byModule: "Incidents by SAP module (click to filter)",
    timeline: "Monthly trend: open vs closed (click a month to filter)",
    noDate: "No date data for these filters.",
    recentIncidents: "Recent incidents",
    ref: "Ref",
    description: "Description",
    priority: "Priority",
    status: "Status",
    module: "Module",
    openedOn: "Opened",
    missing: "Missing information",
    recentActivity: "Latest activity",
    noActivity: "No recent activity.",
  },
} as const;

export default function AdminHome(props: HomeProps) {
  const { issues, total, charts, filters, onToggle, onToggleMonth } = props;
  const tx = TXT[useLocale()];

  const stats = useMemo(() => {
    const closed = issues.filter((i) => !isOpen(i));
    const open = issues.filter((i) => isOpen(i));
    const delays = issues.map(resolutionDays).filter((x): x is number => x !== null);
    const avg = delays.length ? delays.reduce((a, b) => a + b, 0) / delays.length : null;
    const overdue = open.filter((i) => {
      const a = ageDays(i);
      return a !== null && a >= 30;
    });
    return { closed, open, delays, avg, overdue };
  }, [issues]);

  const timeline = useMemo(() => monthlyTimeline(issues), [issues]);

  const recent = useMemo(() => {
    const list = [...issues];
    const key = (i: Issue) => i.closeDate || i.openDate || "";
    list.sort((a, b) => key(b).localeCompare(key(a)));
    return list.slice(0, 8);
  }, [issues]);

  const recentTable = useMemo(() => {
    const list = [...issues];
    list.sort((a, b) => (b.openDate || "").localeCompare(a.openDate || ""));
    return list.slice(0, 10);
  }, [issues]);

  return (
    <>
      {/* KPI — une seule ligne */}
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard label={tx.totalTickets} value={issues.length} sub={issues.length === total ? tx.allTickets : tx.among(total)} icon={<Layers size={15} />} color="text-zinc-900" />
        <KpiCard label={tx.closed} value={stats.closed.length} sub={tx.closedSub} icon={<CheckCircle2 size={15} />} color="text-green-600" />
        <KpiCard label={tx.open} value={stats.open.length} sub={tx.openSub} icon={<Clock size={15} />} color="text-blue-600" />
        <KpiCard label={tx.criticalHigh} value={issues.filter((i) => i.priority === "Critical" || i.priority === "High").length} sub={tx.criticalHighSub} icon={<AlertTriangle size={15} />} color="text-red-600" />
      </div>

      {/* Graphiques — grille cohérente */}
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title={tx.byStatus}>
          <ChartBox id="status" data={countBy(charts.status, "status")}>
            <StatusPie data={countBy(charts.status, "status")} active={filters.status} onSelect={onToggle} />
          </ChartBox>
        </Panel>
        <Panel title={tx.byPriority}>
          <ChartBox id="priority" data={countBy(charts.priority, "priority")}>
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
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title={tx.byModule}>
          <ChartBox id="module" data={countBy(charts.module, "module")}>
            <HorizontalBars data={countBy(charts.module, "module")} color="#2563eb" dim="module" active={filters.module} onSelect={onToggle} />
          </ChartBox>
        </Panel>
        <Panel title={tx.timeline}>
          <ChartBox id="timeline" data={timeline.map((t) => ({ name: t.month, value: t.ouverts }))} emptyMsg={tx.noDate}>
            <TimelineBars data={timeline} active={{ from: filters.from, to: filters.to }} onSelectMonth={onToggleMonth} />
          </ChartBox>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Tableau des incidents récents */}
        <Panel title={tx.recentIncidents}>
          <div className="table-scroll overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-zinc-200 text-left text-xs text-zinc-500">
                <tr>
                  <th className="px-3 py-2 font-medium">{tx.ref}</th>
                  <th className="px-3 py-2 font-medium">{tx.description}</th>
                  <th className="px-3 py-2 font-medium">{tx.priority}</th>
                  <th className="px-3 py-2 font-medium">{tx.status}</th>
                  <th className="px-3 py-2 font-medium">{tx.module}</th>
                  <th className="px-3 py-2 font-medium">{tx.openedOn}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {recentTable.map((i) => (
                  <tr key={i.id} className="hover:bg-zinc-50">
                    <td className="px-3 py-2 font-mono text-xs">{i.id}</td>
                    <td className="max-w-xs truncate px-3 py-2" title={i.description}>{i.description}</td>
                    <td className="px-3 py-2">
                      <span className="font-medium" style={{ color: PRIORITY_COLORS[i.priority] }}>{i.priority}</span>
                    </td>
                    <td className="px-3 py-2 text-zinc-600">{i.status}</td>
                    <td className="px-3 py-2 text-zinc-600">{i.module || "—"}</td>
                    <td className="px-3 py-2 text-zinc-600">{i.openDate || tx.missing}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        {/* Activités récentes */}
        <Panel title={tx.recentActivity}>
          <ul className="space-y-2">
            {recent.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-sm">
                <span className="font-semibold text-zinc-900">{i.id}</span>
                <span className="min-w-0 flex-1 text-zinc-600">{i.description}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${i.priority === "Critical" ? "bg-red-100 text-red-700" : "bg-orange-100 text-orange-700"}`}>
                  {i.priority}
                </span>
                <span className="text-xs text-zinc-500">{i.status}</span>
                <span className="text-xs text-zinc-500">{i.module || "—"}</span>
              </li>
            ))}
            {recent.length === 0 && <p className="py-6 text-center text-sm text-zinc-400">{tx.noActivity}</p>}
          </ul>
        </Panel>
      </div>
    </>
  );
}
