import type { Role } from "@/db/schema";

export type WorkspaceRole = Role;

export function sameIdentity(value: string | null | undefined, email: string): boolean {
  return Boolean(
    value?.trim() &&
      email.trim() &&
      value.trim().toLowerCase() === email.trim().toLowerCase()
  );
}

export function canManageUsers(role: WorkspaceRole): boolean {
  return role === "admin";
}

export function canCreateTickets(role: WorkspaceRole): boolean {
  return role === "admin" || role === "manager";
}

export function canDeleteTickets(role: WorkspaceRole): boolean {
  return role === "admin";
}

export function canReadReports(
  role: WorkspaceRole,
  status: string,
  owner: string,
  email: string
): boolean {
  if (role === "admin" || role === "manager") return true;
  return role === "consultant" && sameIdentity(owner, email);
}

export function canReadEvaluations(role: WorkspaceRole, owner: string, email: string): boolean {
  return role === "admin" || role === "manager" || (role === "consultant" && sameIdentity(owner, email));
}

export function canReadPayments(role: WorkspaceRole): boolean {
  return role === "admin" || role === "manager";
}

export function canWriteTickets(role: WorkspaceRole, assignee: string, email: string): boolean {
  return role === "admin" || role === "manager" || (role === "consultant" && sameIdentity(assignee, email));
}

export function canWriteComments(role: WorkspaceRole, assignee: string, email: string): boolean {
  return role === "admin" || role === "manager" || (role === "consultant" && sameIdentity(assignee, email));
}

export function canReadTicket(role: WorkspaceRole, assignee: string, email: string): boolean {
  return role !== "consultant" || sameIdentity(assignee, email);
}

export function canCreateReports(role: WorkspaceRole, assignee: string, email: string): boolean {
  return role === "admin" || (role === "consultant" && sameIdentity(assignee, email));
}

export function canAssignTickets(role: WorkspaceRole): boolean {
  return role === "admin" || role === "manager";
}

export function canChangeStatus(role: WorkspaceRole, assignee: string, email: string): boolean {
  // Admin/Manager: always
  if (role === "admin" || role === "manager") return true;
  // Consultant: only their tickets, and only In Progress -> Completed
  return role === "consultant" && sameIdentity(assignee, email);
}

export function canViewAssignees(role: WorkspaceRole): boolean {
  return role === "admin" || role === "manager";
}

export function canAddComment(role: WorkspaceRole, assignee: string, email: string): boolean {
  // Consultant on their tickets, Manager/Admin for supervision
  return role === "admin" || role === "manager" || (role === "consultant" && sameIdentity(assignee, email));
}
