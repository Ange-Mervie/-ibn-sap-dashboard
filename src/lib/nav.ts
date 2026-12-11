import {
  BarChart3,
  CalendarClock,
  ChartNoAxesCombined,
  ClipboardList,
  FolderKanban,
  LayoutDashboard,
  Mail,
  ReceiptText,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { t, type Locale } from "./i18n";

export type NavSection = "overview" | "tracking" | "analysis";

export type NavItem = {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  group: string;
  section?: NavSection;
};

const SECTION_ITEMS = (locale: Locale): NavItem[] => [
  { id: "overview", label: t(locale, "overview"), href: "/#overview", icon: LayoutDashboard, group: t(locale, "main"), section: "overview" },
  { id: "tracking", label: t(locale, "tracking"), href: "/#tracking", icon: ClipboardList, group: t(locale, "main"), section: "tracking" },
  { id: "analysis", label: t(locale, "analysis"), href: "/#analysis", icon: ChartNoAxesCombined, group: t(locale, "main"), section: "analysis" },
];

export function navItems(role: string, locale: Locale): NavItem[] {
  if (role === "admin") {
    return [
      ...SECTION_ITEMS(locale),
      { id: "tickets", label: t(locale, "tickets"), href: "/admin/tickets", icon: FolderKanban, group: t(locale, "management") },
      { id: "users", label: t(locale, "users"), href: "/admin", icon: Users, group: t(locale, "management") },
      { id: "reports", label: t(locale, "reports"), href: "/admin/reports", icon: ReceiptText, group: t(locale, "management") },
      { id: "payments", label: t(locale, "payments"), href: "/admin/payments", icon: Wallet, group: t(locale, "management") },
      { id: "assignation", label: t(locale, "assignation"), href: "/manager/assignation", icon: UserCog, group: t(locale, "management") },
      { id: "emails", label: t(locale, "emails"), href: "/emails", icon: Mail, group: t(locale, "account") },
    ];
  }

  if (role === "manager") {
    return [
      ...SECTION_ITEMS(locale).filter((item) => item.id !== "tracking"),
      { id: "agents", label: t(locale, "agentTracking"), href: "/manager/consultants", icon: Users, group: t(locale, "supervision") },
      { id: "paiements", label: t(locale, "agentPayments"), href: "/manager/paiements", icon: BarChart3, group: t(locale, "supervision") },
      { id: "retards", label: t(locale, "retards"), href: "/manager/retards", icon: CalendarClock, group: t(locale, "supervision") },
      { id: "assignation", label: t(locale, "assignation"), href: "/manager/assignation", icon: UserCog, group: t(locale, "supervision") },
      { id: "emails", label: t(locale, "emails"), href: "/emails", icon: Mail, group: t(locale, "account") },
    ];
  }

  return [
    { id: "mes-tickets", label: t(locale, "myTickets"), href: "/consultant/mes-tickets", icon: ClipboardList, group: t(locale, "work") },
    { id: "echeances", label: t(locale, "myDeadlines"), href: "/consultant/echeances", icon: CalendarClock, group: t(locale, "work") },
    { id: "historique", label: t(locale, "myHistory"), href: "/consultant/historique", icon: ChartNoAxesCombined, group: t(locale, "work") },
    { id: "interventions", label: t(locale, "myReports"), href: "/consultant/interventions", icon: ReceiptText, group: t(locale, "work") },
    { id: "remuneration", label: t(locale, "myPay"), href: "/consultant/remuneration", icon: Wallet, group: t(locale, "work") },
    { id: "equipe", label: t(locale, "myTeam"), href: "/consultant/equipe", icon: Users, group: t(locale, "team") },
  ];
}
