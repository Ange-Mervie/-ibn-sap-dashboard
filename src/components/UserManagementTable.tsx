"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/lib/locale-context";

const ROLES = ["admin", "manager", "consultant"] as const;
type Role = (typeof ROLES)[number];

type ManagedUser = {
  id: number;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  domain: string;
  createdAt: Date | string;
};

const TXT = {
  fr: {
    roles: { admin: "Administrateur", manager: "Manager", consultant: "Consultant" },
    createTitle: "Créer un utilisateur",
    createSubtitle: "Le mot de passe doit comporter au moins 8 caractères.",
    fullName: "Nom complet",
    email: "Adresse e-mail",
    domain: "Domaine d'activité",
    domainPlaceholder: "Ex: Finance, Logistique, RH...",
    password: "Mot de passe",
    role: "Rôle",
    creating: "Création…",
    create: "Créer le compte",
    accounts: (n: number) => `Comptes utilisateurs (${n})`,
    activeAdmins: (n: number) => `Administrateurs actifs : ${n}. Au moins un doit rester actif.`,
    user: "Utilisateur",
    domainCol: "Domaine",
    roleCol: "Rôle",
    state: "État",
    createdOn: "Créé le",
    actions: "Actions",
    you: " (vous)",
    notSet: "Non renseigné",
    active: "Actif",
    disabled: "Désactivé",
    deactivate: "Désactiver",
    activate: "Activer",
    resetPwd: "Mot de passe",
    delete: "Supprimer",
    noUsers: "Aucun compte utilisateur.",
    opRefused: (code: number) => `Opération refusée (HTTP ${code}).`,
    createConfirm: (email: string) => `Créer un compte administrateur pour ${email} ?`,
    createError: "Impossible de créer le compte.",
    selfEdit: "Vous ne pouvez pas modifier votre propre compte depuis cette page.",
    lastAdmin: "Impossible de désactiver ou rétrograder le dernier administrateur actif.",
    deactivateConfirm: (name: string) => `Désactiver le compte de ${name} ?`,
    roleConfirm: (role: string, name: string) => `Attribuer le rôle ${role} à ${name} ?`,
    updateError: "Impossible de modifier ce compte.",
    resetPrompt: (name: string) => `Nouveau mot de passe pour ${name} (8 caractères min.) :`,
    resetShort: "Le mot de passe doit contenir au moins 8 caractères.",
    resetDone: (name: string) => `Mot de passe de ${name} mis à jour.`,
    selfDelete: "Vous ne pouvez pas supprimer votre propre compte.",
    lastAdminDelete: "Impossible de supprimer le dernier administrateur actif.",
    deleteConfirm: (name: string, email: string) => `Supprimer définitivement le compte de ${name} (${email}) ?`,
    deleteError: "Impossible de supprimer ce compte.",
    roleAria: (name: string) => `Rôle de ${name}`,
  },
  en: {
    roles: { admin: "Administrator", manager: "Manager", consultant: "Consultant" },
    createTitle: "Create a user",
    createSubtitle: "The password must contain at least 8 characters.",
    fullName: "Full name",
    email: "Email address",
    domain: "Area of activity",
    domainPlaceholder: "E.g. Finance, Logistics, HR...",
    password: "Password",
    role: "Role",
    creating: "Creating…",
    create: "Create account",
    accounts: (n: number) => `User accounts (${n})`,
    activeAdmins: (n: number) => `Active administrators: ${n}. At least one must remain active.`,
    user: "User",
    domainCol: "Domain",
    roleCol: "Role",
    state: "State",
    createdOn: "Created",
    actions: "Actions",
    you: " (you)",
    notSet: "Not set",
    active: "Active",
    disabled: "Disabled",
    deactivate: "Deactivate",
    activate: "Activate",
    resetPwd: "Password",
    delete: "Delete",
    noUsers: "No user account.",
    opRefused: (code: number) => `Operation refused (HTTP ${code}).`,
    createConfirm: (email: string) => `Create an administrator account for ${email}?`,
    createError: "Unable to create the account.",
    selfEdit: "You cannot modify your own account from this page.",
    lastAdmin: "The last active administrator cannot be deactivated or demoted.",
    deactivateConfirm: (name: string) => `Deactivate the account of ${name}?`,
    roleConfirm: (role: string, name: string) => `Assign the ${role} role to ${name}?`,
    updateError: "Unable to modify this account.",
    resetPrompt: (name: string) => `New password for ${name} (min. 8 chars):`,
    resetShort: "The password must contain at least 8 characters.",
    resetDone: (name: string) => `Password updated for ${name}.`,
    selfDelete: "You cannot delete your own account.",
    lastAdminDelete: "The last active administrator cannot be deleted.",
    deleteConfirm: (name: string, email: string) => `Permanently delete the account of ${name} (${email})?`,
    deleteError: "Unable to delete this account.",
    roleAria: (name: string) => `Role of ${name}`,
  },
} as const;

const fieldClass =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600";

export default function UserManagementTable({
  users,
  currentUserId,
}: {
  users: ManagedUser[];
  currentUserId: number;
}) {
  const router = useRouter();
  const locale = useLocale();
  const tx = TXT[locale];
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [domain, setDomain] = useState("");
  const [role, setRole] = useState<Role>("consultant");
  const [busyId, setBusyId] = useState<number | "create" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const activeAdmins = users.filter((user) => user.active && user.role === "admin").length;

  async function send(url: string, method: "POST" | "PATCH" | "DELETE", payload?: unknown) {
    const response = await fetch(url, {
      method,
      headers: payload ? { "Content-Type": "application/json" } : undefined,
      body: payload ? JSON.stringify(payload) : undefined,
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.error ?? tx.opRefused(response.status));
    }
    return result;
  }

  async function createUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (role === "admin" && !window.confirm(tx.createConfirm(email))) return;
    setBusyId("create");
    setError(null);
    setNotice(null);
    try {
      await send("/api/admin/users", "POST", { name, email, password, role, domain });
      setName("");
      setEmail("");
      setPassword("");
      setRole("consultant");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : tx.createError);
    } finally {
      setBusyId(null);
    }
  }

  async function updateUser(user: ManagedUser, updates: { role?: Role; active?: boolean }) {
    if (user.id === currentUserId) {
      setError(tx.selfEdit);
      return;
    }
    if (user.active && user.role === "admin" && activeAdmins <= 1 && (updates.active === false || (updates.role !== undefined && updates.role !== "admin"))) {
      setError(tx.lastAdmin);
      return;
    }
    if (updates.active === false && !window.confirm(tx.deactivateConfirm(user.name))) return;
    if (updates.role !== undefined && !window.confirm(tx.roleConfirm(tx.roles[updates.role], user.name))) return;

    setBusyId(user.id);
    setError(null);
    setNotice(null);
    try {
      await send(`/api/admin/users/${user.id}`, "PATCH", updates);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : tx.updateError);
    } finally {
      setBusyId(null);
    }
  }

  async function resetPassword(user: ManagedUser) {
    const password = window.prompt(tx.resetPrompt(user.name));
    if (password === null) return;
    if (password.length < 8) {
      setError(tx.resetShort);
      return;
    }
    setBusyId(user.id);
    setError(null);
    setNotice(null);
    try {
      await send(`/api/admin/users/${user.id}`, "PATCH", { password });
      setNotice(tx.resetDone(user.name));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : tx.updateError);
    } finally {
      setBusyId(null);
    }
  }

  async function deleteUser(user: ManagedUser) {
    if (user.id === currentUserId) {
      setError(tx.selfDelete);
      return;
    }
    if (user.active && user.role === "admin" && activeAdmins <= 1) {
      setError(tx.lastAdminDelete);
      return;
    }
    if (!window.confirm(tx.deleteConfirm(user.name, user.email))) return;

    setBusyId(user.id);
    setError(null);
    setNotice(null);
    try {
      await send(`/api/admin/users/${user.id}`, "DELETE");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : tx.deleteError);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-bold text-zinc-900">{tx.createTitle}</h2>
        <p className="mt-1 text-sm text-zinc-500">{tx.createSubtitle}</p>
        <form onSubmit={createUser} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <label className="text-sm font-medium text-zinc-700">
            {tx.fullName}
            <input className={`${fieldClass} mt-1`} value={name} onChange={(event) => setName(event.target.value)} minLength={2} required />
          </label>
          <label className="text-sm font-medium text-zinc-700">
            {tx.email}
            <input className={`${fieldClass} mt-1`} type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <label className="text-sm font-medium text-zinc-700">
            {tx.domain}
            <input className={`${fieldClass} mt-1`} value={domain} onChange={(event) => setDomain(event.target.value)} placeholder={tx.domainPlaceholder} />
          </label>
          <label className="text-sm font-medium text-zinc-700">
            {tx.password}
            <input className={`${fieldClass} mt-1`} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} required />
          </label>
          <label className="text-sm font-medium text-zinc-700">
            {tx.role}
            <select className={`${fieldClass} mt-1`} value={role} onChange={(event) => setRole(event.target.value as Role)}>
              {ROLES.map((item) => <option key={item} value={item}>{tx.roles[item]}</option>)}
            </select>
          </label>
          <button type="submit" disabled={busyId !== null} className="self-end rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">
            {busyId === "create" ? tx.creating : tx.create}
          </button>
        </form>
      </section>

      {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</p>}

      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <div className="border-b border-zinc-200 px-5 py-4 sm:px-6">
          <h2 className="text-lg font-bold text-zinc-900">{tx.accounts(users.length)}</h2>
          <p className="mt-1 text-sm text-zinc-500">{tx.activeAdmins(activeAdmins)}</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-5 py-3">{tx.user}</th>
                <th className="px-5 py-3">{tx.domainCol}</th>
                <th className="px-5 py-3">{tx.roleCol}</th>
                <th className="px-5 py-3">{tx.state}</th>
                <th className="px-5 py-3">{tx.createdOn}</th>
                <th className="px-5 py-3">{tx.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {users.map((user) => {
                const isCurrentUser = user.id === currentUserId;
                const isLastActiveAdmin = user.active && user.role === "admin" && activeAdmins <= 1;
                const busy = busyId === user.id;
                return (
                  <tr key={user.id}>
                    <td className="px-5 py-4">
                      <p className="font-medium text-zinc-900">{user.name}{isCurrentUser ? tx.you : ""}</p>
                      <p className="text-zinc-500">{user.email}</p>
                    </td>
                    <td className="px-5 py-4">
                      {user.domain ? (
                        <span className="text-zinc-700">{user.domain}</span>
                      ) : (
                        <span className="text-amber-600 text-sm">{tx.notSet}</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <select aria-label={tx.roleAria(user.name)} disabled={busy || isCurrentUser || isLastActiveAdmin} value={user.role} onChange={(event) => void updateUser(user, { role: event.target.value as Role })} className="rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm disabled:bg-zinc-100 disabled:text-zinc-500">
                        {ROLES.map((item) => <option key={item} value={item}>{tx.roles[item]}</option>)}
                      </select>
                    </td>
                    <td className="px-5 py-4">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${user.active ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-600"}`}>
                        {user.active ? tx.active : tx.disabled}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-zinc-500">{new Date(user.createdAt).toLocaleDateString(locale === "fr" ? "fr-FR" : "en-GB")}</td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <button type="button" disabled={busy || isCurrentUser || isLastActiveAdmin} onClick={() => void updateUser(user, { active: !user.active })} className="rounded-md border border-zinc-300 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40">
                          {user.active ? tx.deactivate : tx.activate}
                        </button>
                        <button type="button" disabled={busy} onClick={() => void resetPassword(user)} className="rounded-md border border-blue-200 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40">
                          {tx.resetPwd}
                        </button>
                        <button type="button" disabled={busy || isCurrentUser || isLastActiveAdmin} onClick={() => void deleteUser(user)} className="rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40">
                          {tx.delete}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {users.length === 0 && <tr><td colSpan={6} className="px-5 py-8 text-center text-zinc-500">{tx.noUsers}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
