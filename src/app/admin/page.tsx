// Page /admin — Gestion des utilisateurs (ADMIN uniquement)
// Server Component : charge les utilisateurs, vérifie le rôle admin
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSession } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { db } from "@/db";
import { users } from "@/db/schema";
import UserManagementTable from "@/components/UserManagementTable";

export const metadata = {
  title: "Administration — Suivi des incidents SAP",
  description: "Gestion des utilisateurs et des accès",
};

export const instant = false;

export default async function AdminPage() {
  const session = await getSession();
  if (!session || session.role !== "admin") redirect("/");
  const locale = await getLocale();
  const fr = locale === "fr";

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-zinc-900">
          {fr ? "Administration — Gestion des utilisateurs" : "Administration — User management"}
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          {fr ? "IBN Group SARL · Rôle : Administrateur" : "IBN Group SARL · Role: Administrator"} · {session.name}
        </p>
      </div>
      <Suspense fallback={<UsersLoading locale={locale} />}>
        <UsersContent currentUserId={session.sub} locale={locale} />
      </Suspense>
    </div>
  );
}

  async function UsersContent({ currentUserId, locale }: { currentUserId: number; locale: "fr" | "en" }) {
  let userList;
  try {
    userList = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        active: users.active,
        domain: users.domain,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(users.createdAt);
  } catch {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
        {locale === "fr"
          ? "Impossible de charger la liste des utilisateurs. Vérifiez la connexion à la base de données puis actualisez la page."
          : "Unable to load the user list. Check the database connection and refresh the page."}
      </div>
    );
  }

  return <UserManagementTable users={userList} currentUserId={currentUserId} />;
}

function UsersLoading({ locale }: { locale: "fr" | "en" }) {
  return (
    <div role="status" aria-live="polite" className="rounded-xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
      <span className="mx-auto block h-7 w-7 animate-spin rounded-full border-4 border-zinc-200 border-t-blue-600" />
      <p className="mt-3 text-sm text-zinc-600">
        {locale === "fr" ? "Chargement des comptes utilisateurs…" : "Loading user accounts…"}
      </p>
    </div>
  );
}
