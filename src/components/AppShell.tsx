"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Mail, Menu, PlusCircle } from "lucide-react";
import { t, type Locale } from "@/lib/i18n";
import { LocaleProvider } from "@/lib/locale-context";
import { navItems } from "@/lib/nav";
import Sidebar from "./Sidebar";
import SessionControls from "./SessionControls";

type SessionUser = { name: string; email: string; role: string };

export default function AppShell({
  user,
  locale = "fr",
  children,
}: {
  user: SessionUser;
  locale?: Locale;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [navOpen, setNavOpen] = useState(false);

  const items = navItems(user.role, locale);
  const active =
    items.find((i) => !i.href.includes("#") && i.href === pathname)?.id ??
    (pathname === "/" ? "overview" : "");

  const roleLabel = t(locale, (`role_${user.role}` as "role_admin"));
  const canCreateTickets = user.role === "admin" || user.role === "manager";
  const canAccessGmail = user.role === "admin";

  function handleNavSelect(id: string, href: string) {
    setNavOpen(false);
    router.push(href);
  }

  return (
    <LocaleProvider locale={locale}>
    <div className="min-h-screen bg-[var(--ibn-bg)]">
      <Sidebar
        items={items}
        active={active}
        onSelect={handleNavSelect}
        user={user}
        onLogout={async () => {
          await fetch("/api/auth/logout", { method: "POST" });
          router.replace("/login");
          router.refresh();
        }}
        open={navOpen}
        onOpenChange={setNavOpen}
        locale={locale}
      />

      <div className="lg:pl-[260px]">
        <header className="sticky top-0 z-30 border-b border-[var(--ibn-border)] bg-white/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 lg:px-8">
            <button
              type="button"
              onClick={() => setNavOpen(true)}
              aria-label={t(locale, "openMenu")}
              className="ibn-btn ibn-btn-ghost px-2 lg:hidden"
            >
              <Menu size={18} />
            </button>

            <div className="min-w-0">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ibn-text-faint)]">
                {roleLabel}
              </p>
              <p className="truncate text-[16px] font-semibold tracking-tight text-[var(--ibn-text-strong)]">
                {t(locale, "appName")}
              </p>
            </div>

            <div className="ml-auto flex items-center gap-1.5">
              {canCreateTickets && (
                <Link href="/tickets/nouveau" className="ibn-btn ibn-btn-primary hidden sm:inline-flex">
                  <PlusCircle size={15} /> {t(locale, "newTicket")}
                </Link>
              )}
              {canAccessGmail && (
                <Link href="/emails" className="ibn-btn ibn-btn-ghost hidden md:inline-flex" aria-label={t(locale, "gmail")}>
                  <Mail size={16} />
                </Link>
              )}

              <SessionControls user={user} locale={locale} />
            </div>
          </div>
        </header>

        {children}
      </div>
    </div>
    </LocaleProvider>
  );
}
