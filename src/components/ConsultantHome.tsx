"use client";

import { useMemo } from "react";
import { AlertTriangle, CheckCircle2, Clock, Hourglass } from "lucide-react";
import { isOpen, ageDays } from "@/lib/issues";
import KpiCard from "./KpiCard";
import SectionHeader from "./SectionHeader";
import { useLocale } from "@/lib/locale-context";
import type { HomeProps } from "./homeProps";

const OVERDUE_AFTER_DAYS = 30;

const TXT = {
  fr: {
    hello: (name: string) => `Bonjour, ${name}`,
    subtitle: "Votre espace de travail : vos tickets assignés, vos urgences et vos interventions.",
    assigned: "Mes tickets assignés",
    assignedSub: "Tickets ouverts sur mon périmètre",
    urgent: "Urgents",
    urgentSub: "Critical / High en cours",
    inProgress: "En cours",
    inProgressSub: "Statut In Progress",
    done: "Terminés",
    doneSub: "Statut Closed",
    late: "En retard",
    lateSub: (n: number) => `Ouverts de plus de ${n} jours`,
  },
  en: {
    hello: (name: string) => `Hello, ${name}`,
    subtitle: "Your workspace: assigned tickets, urgent items and interventions.",
    assigned: "My assigned tickets",
    assignedSub: "Open tickets in my scope",
    urgent: "Urgent",
    urgentSub: "Critical / High in progress",
    inProgress: "In progress",
    inProgressSub: "In Progress status",
    done: "Completed",
    doneSub: "Closed status",
    late: "Overdue",
    lateSub: (n: number) => `Open for more than ${n} days`,
  },
} as const;

export default function ConsultantHome(props: HomeProps) {
  const { user, issues } = props;
  const tx = TXT[useLocale()];
  const firstName = (user.name || user.email || "Consultant").split(" ")[0];

  const open = useMemo(() => issues.filter((i) => isOpen(i)), [issues]);
  const urgent = open.filter((i) => i.priority === "Critical" || i.priority === "High");
  const inProgress = open.filter((i) => i.status === "In Progress");
  const closed = issues.filter((i) => !isOpen(i));
  const overdue = open.filter((i) => { const a = ageDays(i); return a !== null && a >= OVERDUE_AFTER_DAYS; });

  return (
    <>
      <SectionHeader
        title={tx.hello(firstName)}
        subtitle={tx.subtitle}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label={tx.assigned} value={issues.length} sub={tx.assignedSub} icon={<Clock size={15} />} color="text-blue-600" />
        <KpiCard label={tx.urgent} value={urgent.length} sub={tx.urgentSub} icon={<AlertTriangle size={15} />} color="text-red-600" />
        <KpiCard label={tx.inProgress} value={inProgress.length} sub={tx.inProgressSub} icon={<Clock size={15} />} color="text-orange-600" />
        <KpiCard label={tx.done} value={closed.length} sub={tx.doneSub} icon={<CheckCircle2 size={15} />} color="text-green-600" />
        <KpiCard label={tx.late} value={overdue.length} sub={tx.lateSub(OVERDUE_AFTER_DAYS)} icon={<Hourglass size={15} />} color="text-amber-600" />
      </div>
    </>
  );
}
