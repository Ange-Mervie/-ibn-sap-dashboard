import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import AppShell from "./AppShell";

export const instant = false;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");

  const locale = await getLocale();

  return (
    <AppShell
      user={{ name: session.name, email: session.email, role: session.role }}
      locale={locale}
    >
      {children}
    </AppShell>
  );
}
