# Ticket Workflow Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor the ticket management module to implement the IBN Group workflow: Admin creates tickets → Manager receives and assigns to consultants → Consultants process and track tickets. Includes i18n, Gmail notifications, comment relocation, and detail page reorganization.

**Architecture:** Incremental schema migration (Drizzle), API route updates with role-based permissions, frontend page restructure with i18n, notification system (in-app + optional Gmail), test scenarios verified manually.

**Tech Stack:** Next.js 16, React 19, Drizzle ORM (MySQL), Tailwind CSS, TypeScript, next-auth style JWT cookies, Gmail API (optional).

## Global Constraints

- Node >= 22.12.0, npm >= 10
- MySQL 8.3 (InnoDB, utf8mb4) - existing database
- No Prisma - Drizzle only
- i18n: FR/EN for ALL user-facing text (keys in `src/lib/i18n.ts`)
- Auth: JWT in httpOnly cookie `ibn_session`, roles: admin, manager, consultant
- Permissions: `src/lib/access.ts` and `src/lib/auth.ts` are source of truth
- No hardcoded French text in components - use `t(locale, key)`
- Existing accounts preserved: admin (administrateur@gmail.com), manager, consultant
- Build must pass: `npm run build`, `npm run db:check`

---

### Task 1: Database Schema Migration

**Files:**
- Modify: `src/db/schema.ts`
- Create: migration file via `npm run db:generate`

**Interfaces:**
- Consumes: existing `tickets`, `users` tables
- Produces: new columns on `tickets`, new table `ticket_assignees`

- [ ] **Step 1: Add new columns to `tickets` table**

```typescript
// In src/db/schema.ts, modify the tickets table (around line 143-169)
export const tickets = mysqlTable(
  "tickets",
  {
    id: varchar("id", { length: 32 }).primaryKey(),
    title: varchar("title", { length: 255 }).notNull().default(""), // NEW
    description: text("description").notNull(),
    status: mysqlEnum("status", STATUTS).notNull().default("Not Started"),
    priority: mysqlEnum("priority", PRIORITES).notNull().default("Medium"),
    module: varchar("module", { length: 50 }).notNull().default(""), // réutilisé pour catégorie
    raisedBy: varchar("raised_by", { length: 100 }).notNull(),
    email: varchar("email", { length: 150 }).notNull().default(""),
    assignee: varchar("assignee", { length: 100 }).notNull().default(""), // consultant principal
    createdBy: varchar("created_by", { length: 100 }).notNull().default(""), // admin créateur
    openDate: date("open_date"),
    closeDate: date("close_date"),
    payment: varchar("payment", { length: 50 }).notNull().default(""),
    comments: text("comments"),
    source: mysqlEnum("source", SOURCES).notNull().default("form"),
    gmailMessageId: varchar("gmail_message_id", { length: 100 }),
    gmailThreadId: varchar("gmail_thread_id", { length: 100 }).notNull().default(""),
    // NEW fields:
    assignedBy: varchar("assigned_by", { length: 100 }).notNull().default(""), // manager qui a affecté
    assignedAt: timestamp("assigned_at"),
    instructions: text("instructions").notNull().default(""), // consignes manager
    deadline: date("deadline"), // échéance manager
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (t) => [
    uniqueIndex("tickets_gmail_msg_uid").on(t.gmailMessageId),
    index("tickets_status").on(t.status),
    index("tickets_priority").on(t.priority),
    index("tickets_assignee").on(t.assignee), // NEW
    index("tickets_created_by").on(t.createdBy), // NEW
  ]
);
```

- [ ] **Step 2: Add `ticket_assignees` table (many-to-many)**

```typescript
// Add after tickets table, before ticketComments
export const ticketAssignees = mysqlTable(
  "ticket_assignees",
  {
    id: int("id").autoincrement().primaryKey(),
    ticketId: varchar("ticket_id", { length: 32 })
      .notNull()
      .references(() => tickets.id),
    consultantEmail: varchar("consultant_email", { length: 150 })
      .notNull()
      .references(() => users.email),
    assignedBy: varchar("assigned_by", { length: 150 }).notNull(), // manager email
    assignedAt: timestamp("assigned_at").notNull().defaultNow(),
  },
  (t) => [
    index("ticket_assignees_ticket").on(t.ticketId),
    index("ticket_assignees_consultant").on(t.consultantEmail),
    uniqueIndex("ticket_assignees_unique").on(t.ticketId, t.consultantEmail),
  ]
);

export type TicketAssignee = typeof ticketAssignees.$inferSelect;
export type NewTicketAssignee = typeof ticketAssignees.$inferInsert;
```

- [ ] **Step 3: Add notification types to `notifications` table**

```typescript
// Modify existing notifications table (around line 274)
export const notifications = mysqlTable('notifications', { 
  id: int('id').autoincrement().primaryKey(), 
  userId: int('user_id').notNull(), 
  type: varchar('type', { length: 50 }).notNull(), // NEW: ticket_created, ticket_assigned, ticket_status_changed, ticket_completed, ticket_validated, comment_added
  message: text('message').notNull(), 
  read: boolean('read').notNull().default(false), 
  createdAt: timestamp('created_at').notNull().defaultNow(),
  // NEW: lien vers le ticket concerné
  ticketId: varchar('ticket_id', { length: 32 }).references(() => tickets.id),
});
```

- [ ] **Step 4: Generate and apply migration**

```bash
npm run db:generate
npm run db:migrate
npm run db:check
```
Expected: `check-db: OK (104 tickets, 8 contrôles)` + new columns visible.

- [ ] **Step 5: Commit**

```bash
git add src/db/schema.ts drizzle/
git commit -m "feat(db): add ticket workflow fields and assignees table"
```

---

### Task 2: Update i18n Messages (FR/EN)

**Files:**
- Modify: `src/lib/i18n.ts`

**Interfaces:**
- Consumes: none (leaf task)
- Produces: new message keys used by all frontend components

- [ ] **Step 1: Add FR keys (after line 91)**

```typescript
    // ... existing keys ...
    myTeam: "Mon équipe",
    open: "Ouverts",
    closed: "Clôturés",
    dataPeriod: "Période",
    // NEW keys for ticket workflow:
    ticketTitle: "Titre du ticket",
    ticketCategory: "Catégorie",
    ticketPriority: "Priorité",
    ticketDescription: "Description",
    ticketClient: "Client / Service",
    ticketOpenDate: "Date d'ouverture",
    ticketDeadline: "Échéance",
    ticketInstructions: "Consignes de travail",
    ticketAssignee: "Consultant affecté",
    ticketAssignedBy: "Affecté par",
    ticketAssignedAt: "Date d'affectation",
    ticketCreatedBy: "Créé par",
    ticketStatus: "Statut",
    ticketStatusPending: "En attente d'affectation",
    ticketStatusAssigned: "Affecté",
    ticketStatusInProgress: "En cours",
    ticketStatusCompleted: "Terminé",
    ticketStatusClosed: "Clôturé",
    ticketStatusOnHold: "En attente",
    ticketStatusBlocked: "Bloqué",
    ticketStatusWaitingCustomer: "En attente client",
    createTicket: "Créer un ticket",
    assignTicket: "Affecter le ticket",
    reassignTicket: "Réaffecter le ticket",
    selectConsultant: "Sélectionner un consultant",
    addInstructions: "Ajouter des consignes",
    setDeadline: "Définir une échéance",
    assign: "Affecter",
    saveChanges: "Enregistrer les modifications",
    cancel: "Annuler",
    comments: "Commentaires",
    addComment: "Ajouter un commentaire",
    commentPlaceholder: "Ajoutez un commentaire sur l'avancement...",
    noComments: "Aucun commentaire pour le moment.",
    commentAuthor: "Auteur",
    history: "Historique",
    noHistory: "Aucun changement enregistré.",
    fieldStatus: "Statut",
    fieldPriority: "Priorité",
    fieldAssignee: "Responsable",
    fieldModule: "Module SAP",
    fieldDescription: "Description",
    fieldComment: "Commentaire",
    changedBy: "Modifié par",
    oldValue: "Ancienne valeur",
    newValue: "Nouvelle valeur",
    initialValueEmpty: "Valeur initiale vide",
    emptyValue: "Valeur vide",
    ticketDetails: "Détails du ticket",
    generalInfo: "Informations générales",
    requesterInfo: "Informations sur le demandeur",
    assignmentInfo: "Affectation",
    managerActions: "Actions du manager",
    ticketHistory: "Historique du ticket",
    createdBy: "Créé par",
    onDate: "Le",
    assignedTo: "Affecté à",
    byManager: "par",
    instructionsLabel: "Consignes",
    deadlineLabel: "Échéance",
    statusChanged: "Statut changé",
    commentAdded: "Commentaire ajouté",
    ticketCreatedNotif: "Nouveau ticket créé",
    ticketAssignedNotif: "Ticket affecté",
    ticketCompletedNotif: "Ticket terminé",
    ticketValidatedNotif: "Ticket validé",
    correctionRequestedNotif: "Correction demandée",
  },
  en: {
    // ... existing keys ...
    myTeam: "My team",
    open: "Open",
    closed: "Closed",
    dataPeriod: "Period",
    // NEW keys:
    ticketTitle: "Ticket Title",
    ticketCategory: "Category",
    ticketPriority: "Priority",
    ticketDescription: "Description",
    ticketClient: "Client / Service",
    ticketOpenDate: "Opening Date",
    ticketDeadline: "Deadline",
    ticketInstructions: "Work Instructions",
    ticketAssignee: "Assigned Consultant",
    ticketAssignedBy: "Assigned By",
    ticketAssignedAt: "Assignment Date",
    ticketCreatedBy: "Created By",
    ticketStatus: "Status",
    ticketStatusPending: "Pending Assignment",
    ticketStatusAssigned: "Assigned",
    ticketStatusInProgress: "In Progress",
    ticketStatusCompleted: "Completed",
    ticketStatusClosed: "Closed",
    ticketStatusOnHold: "On Hold",
    ticketStatusBlocked: "Blocked",
    ticketStatusWaitingCustomer: "Waiting for Customer",
    createTicket: "Create Ticket",
    assignTicket: "Assign Ticket",
    reassignTicket: "Reassign Ticket",
    selectConsultant: "Select Consultant",
    addInstructions: "Add Instructions",
    setDeadline: "Set Deadline",
    assign: "Assign",
    saveChanges: "Save Changes",
    cancel: "Cancel",
    comments: "Comments",
    addComment: "Add Comment",
    commentPlaceholder: "Add a comment on progress...",
    noComments: "No comments yet.",
    commentAuthor: "Author",
    history: "History",
    noHistory: "No changes recorded.",
    fieldStatus: "Status",
    fieldPriority: "Priority",
    fieldAssignee: "Assignee",
    fieldModule: "SAP Module",
    fieldDescription: "Description",
    fieldComment: "Comment",
    changedBy: "Changed By",
    oldValue: "Old Value",
    newValue: "New Value",
    initialValueEmpty: "Initial value empty",
    emptyValue: "Empty value",
    ticketDetails: "Ticket Details",
    generalInfo: "General Information",
    requesterInfo: "Requester Information",
    assignmentInfo: "Assignment",
    managerActions: "Manager Actions",
    ticketHistory: "Ticket History",
    createdBy: "Created By",
    onDate: "On",
    assignedTo: "Assigned To",
    byManager: "by",
    instructionsLabel: "Instructions",
    deadlineLabel: "Deadline",
    statusChanged: "Status Changed",
    commentAdded: "Comment Added",
    ticketCreatedNotif: "New Ticket Created",
    ticketAssignedNotif: "Ticket Assigned",
    ticketCompletedNotif: "Ticket Completed",
    ticketValidatedNotif: "Ticket Validated",
    correctionRequestedNotif: "Correction Requested",
  },
```

- [ ] **Step 2: Run build to verify**

```bash
npm run build
```
Expected: TypeScript passes, no missing key errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/i18n.ts
git commit -m "feat(i18n): add ticket workflow translations FR/EN"
```

---

### Task 3: Update Permissions (access.ts + auth.ts)

**Files:**
- Modify: `src/lib/access.ts`
- Modify: `src/lib/auth.ts`

**Interfaces:**
- Consumes: new schema fields
- Produces: permission functions used by API routes and UI

- [ ] **Step 1: Add new permission functions in `access.ts`**

```typescript
// Add after canCreateReports (line 56)
export function canAssignTickets(role: WorkspaceRole): boolean {
  return role === "admin" || role === "manager";
}

export function canChangeStatus(role: WorkspaceRole, assignee: string, email: string): boolean {
  // Admin/Manager: toujours
  if (role === "admin" || role === "manager") return true;
  // Consultant: seulement ses tickets, et seulement En cours -> Terminé
  return role === "consultant" && sameIdentity(assignee, email);
}

export function canViewAssignees(role: WorkspaceRole): boolean {
  return role === "admin" || role === "manager";
}

export function canAddComment(role: WorkspaceRole, assignee: string, email: string): boolean {
  // Consultant sur ses tickets, Manager/Admin pour supervision
  return role === "admin" || role === "manager" || (role === "consultant" && sameIdentity(assignee, email));
}
```

- [ ] **Step 2: Update `canWrite` in `auth.ts` (line 202) - Admin only for creation**

```typescript
export function canWrite(role: Role | undefined): boolean {
  return role === "admin"; // Seul l'admin crée les tickets
}
```

- [ ] **Step 3: Run build**

```bash
npm run build
```

- [ ] **Step 4: Commit**

```bash
git add src/lib/access.ts src/lib/auth.ts
git commit -m "feat(auth): update permissions for ticket workflow"
```

---

### Task 4: Update Validation (validate.ts)

**Files:**
- Modify: `src/lib/validate.ts`

**Interfaces:**
- Consumes: new i18n keys, new schema fields
- Produces: validation used by API routes

- [ ] **Step 1: Update `TicketWrite` type and validation**

```typescript
// Replace TicketWrite type (lines 5-16)
export type TicketWrite = {
  title: string;           // NEW: obligatoire
  description: string;
  status: string;
  priority: string;
  module: string;          // catégorie (SAP, Odoo, Informatique, etc.)
  raisedBy: string;
  email: string;
  assignee: string;        // consultant principal
  openDate: string | null;
  closeDate: string | null;
  payment: string;
  // NEW fields for creation:
  assignedBy: string;      // manager (rempli côté serveur)
  assignedAt: string | null;
  instructions: string;    // consignes manager
  deadline: string | null; // échéance
};

// Update validateTicketInput (line 88)
export function validateTicketInput(raw: unknown): { data: TicketWrite | null; errors: string[] } {
  if (!raw || typeof raw !== "object") {
    return { data: null, errors: ["Corps de requête invalide (JSON attendu)."] };
  }
  const rec = raw as Record<string, unknown>;
  const errors = commonErrors(rec);
  if (!asString(rec.title)) errors.push("Le titre est obligatoire.");        // NEW
  if (!asString(rec.description)) errors.push("La description est obligatoire.");
  if (!asString(rec.raisedBy)) errors.push("Le demandeur est obligatoire.");
  if (!asString(rec.module)) errors.push("La catégorie est obligatoire.");  // NEW
  return { data: errors.length ? null : normalize(rec), errors };
}

// Update normalize (line 72)
function normalize(raw: Record<string, unknown>): TicketWrite {
  return {
    title: asString(raw.title),                              // NEW
    description: asString(raw.description),
    status: asString(raw.status) || "Not Started",
    priority: asString(raw.priority) || "Medium",
    module: asString(raw.module),
    raisedBy: asString(raw.raisedBy),
    email: asString(raw.email),
    assignee: asString(raw.assignee),
    openDate: asString(raw.openDate) || null,
    closeDate: asString(raw.closeDate) || null,
    payment: asString(raw.payment),
    assignedBy: "",                                          // NEW: rempli côté serveur
    assignedAt: null,                                        // NEW
    instructions: asString(raw.instructions) || "",          // NEW
    deadline: asString(raw.deadline) || null,                // NEW
  };
}
```

- [ ] **Step 2: Add MODULES categories to issues.ts**

```typescript
// In src/lib/issues.ts, replace MODULES (lines 20-34)
export const MODULES = [
  "SAP",
  "Odoo",
  "Informatique",
  "Développement",
  "Réseau",
  "Bank",
  "Bank Treso",
  "FI_AA",
  "FI_AP",
  "FI_AR",
  "FI_FM",
  "HCM",
  "MM_CONTRACT",
  "MM_INVENTORY",
  "MM_PROCUREMENT",
  "BLANK",
  "CLOTURE",
  "BASIS",
] as const;
```

- [ ] **Step 3: Run build**

```bash
npm run build
```

- [ ] **Step 4: Commit**

```bash
git add src/lib/validate.ts src/lib/issues.ts
git commit -m "feat(validate): update ticket validation for new workflow"
```

---

### Task 5: API Routes - Ticket Creation (Admin Only)

**Files:**
- Modify: `src/app/api/tickets/route.ts`

**Interfaces:**
- Consumes: updated validation, permissions, schema
- Produces: POST /api/tickets with notification

- [ ] **Step 1: Update POST to enforce admin role and set initial status**

```typescript
// In src/app/api/tickets/route.ts, replace POST function (lines 34-99)
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return jsonError(401, "Non authentifié. Veuillez vous connecter.");
  if (session.role !== "admin") return jsonError(403, "Seul l'administrateur peut créer des tickets.");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "Corps JSON invalide.");
  }

  const { data, errors } = validateTicketInput(body);
  if (!data) return jsonError(400, "Données invalides.", errors);

  const year = new Date().getFullYear();

  try {
    const ticket = await db.transaction(async (tx): Promise<Ticket> => {
      await tx.insert(ticketCounters).ignore().values({ year, lastSeq: 0 });
      await tx
        .update(ticketCounters)
        .set({ lastSeq: sql`${ticketCounters.lastSeq} + 1` })
        .where(eq(ticketCounters.year, year));
      const counters = await tx.select().from(ticketCounters).where(eq(ticketCounters.year, year));
      const id = `SAP-${year}-${String(counters[0]?.lastSeq ?? 1).padStart(4, "0")}`;

      const [row] = await tx
        .insert(tickets)
        .values({
          id,
          title: data.title,                    // NEW
          description: data.description,
          status: "Not Started",                // "En attente d'affectation"
          priority: data.priority as Ticket["priority"],
          module: data.module,
          raisedBy: data.raisedBy,
          email: data.email,
          assignee: "",                         // vide à la création
          createdBy: session.email,             // admin créateur
          openDate: data.openDate ? new Date(data.openDate + "T00:00:00") : new Date(),
          closeDate: data.closeDate ? new Date(data.closeDate + "T00:00:00") : null,
          payment: data.payment,
          source: "form",
          assignedBy: "",                       // NEW
          assignedAt: null,                     // NEW
          instructions: data.instructions,      // NEW
          deadline: data.deadline ? new Date(data.deadline + "T00:00:00") : null, // NEW
        })
        .execute();
      if (row.affectedRows === 0) throw new Error("insertion sans effet");

      await tx.insert(ticketEvents).values({
        ticketId: id,
        field: "creation",
        oldValue: "",
        newValue: id,
        changedBy: session.name,
      });

      const [saved] = await tx.select().from(tickets).where(eq(tickets.id, id));
      if (!saved) throw new Error("ticket relu introuvable après insertion");
      return saved;
    });

    // Notification aux managers
    await notifyManagers(ticket.id, "ticket_created", {
      ticketId: ticket.id,
      title: ticket.title,
      priority: ticket.priority,
    });

    revalidatePath("/");
    return Response.json({ ticket }, { status: 201 });
  } catch (err) {
    return jsonError(500, `Échec de la création : ${err instanceof Error ? err.message : "erreur inconnue"}`);
  }
}
```

- [ ] **Step 2: Run build**

```bash
npm run build
```

- [ ] **Step 3: Commit**

```bash
git add src/app/api/tickets/route.ts
git commit -m "feat(api): admin-only ticket creation with notification"
```

---

### Task 6: API Routes - Ticket Detail & Update (Manager Assignment)

**Files:**
- Modify: `src/app/api/tickets/[id]/route.ts`

**Interfaces:**
- Consumes: permissions, validation, notification system
- Produces: PATCH with assignment logic

- [ ] **Step 1: Update PATCH to handle assignment by manager**

```typescript
// In src/app/api/tickets/[id]/route.ts, replace PATCH function (lines 47-123)
export async function PATCH(req: Request, { params }: Ctx) {
  const session = await getSession();
  if (!session) return jsonError(401, "Non authentifié. Veuillez vous connecter.");
  
  const { id } = await params;
  const [existing] = await db.select().from(tickets).where(eq(tickets.id, id)).limit(1);
  if (!existing[0]) return jsonError(404, `Ticket introuvable : ${id}`);

  // Vérifier permissions selon l'action
  let body: unknown;
  try { body = await req.json(); } catch { return jsonError(400, "Corps JSON invalide."); }
  const raw = body as Record<string, unknown>;

  const isAssignment = "assignee" in raw || "instructions" in raw || "deadline" in raw;
  const isStatusChange = "status" in raw;

  if (isAssignment && !(session.role === "admin" || session.role === "manager")) {
    return jsonError(403, "Seul le manager ou l'admin peut affecter un ticket.");
  }
  if (isStatusChange && !canChangeStatus(session.role, existing[0].assignee, session.email)) {
    return jsonError(403, "Vous n'avez pas le droit de changer ce statut.");
  }

  const { data, errors } = validateTicketPatch(body);
  if (!data) return jsonError(400, "Données invalides.", errors);

  const changes: { field: string; oldValue: string; newValue: string }[] = [
    { field: "status", oldValue: existing[0].status, newValue: data.status ?? existing[0].status },
    { field: "priority", oldValue: existing[0].priority, newValue: data.priority ?? existing[0].priority },
    { field: "assignee", oldValue: existing[0].assignee, newValue: data.assignee ?? existing[0].assignee },
    { field: "module", oldValue: existing[0].module, newValue: data.module ?? existing[0].module },
    { field: "description", oldValue: existing[0].description, newValue: data.description ?? existing[0].description },
    { field: "title", oldValue: existing[0].title ?? "", newValue: data.title ?? existing[0].title ?? "" },
    { field: "instructions", oldValue: existing[0].instructions ?? "", newValue: data.instructions ?? existing[0].instructions ?? "" },
    { field: "deadline", oldValue: existing[0].deadline ? String(existing[0].deadline) : "", newValue: data.deadline ?? (existing[0].deadline ? String(existing[0].deadline) : "") },
  ];
  const filtered = changes.filter((c) => (c.oldValue ?? "") !== (c.newValue ?? ""));

  await db.transaction(async (tx) => {
    const updateData: Partial<Ticket> = {};
    if ("status" in data) updateData.status = data.status as Ticket["status"];
    if ("priority" in data) updateData.priority = data.priority as Ticket["priority"];
    if ("assignee" in data) updateData.assignee = data.assignee;
    if ("module" in data) updateData.module = data.module;
    if ("description" in data) updateData.description = data.description;
    if ("title" in data) updateData.title = data.title;
    if ("instructions" in data) updateData.instructions = data.instructions;
    if ("deadline" in data) updateData.deadline = data.deadline ? new Date(data.deadline + "T00:00:00") : null;

    // Si affectation par manager
    if (isAssignment && (session.role === "admin" || session.role === "manager")) {
      updateData.assignedBy = session.email;
      updateData.assignedAt = new Date();
      if (!updateData.status || updateData.status === "Not Started") {
        updateData.status = "In Progress"; // "Affecté" - on mappe côté UI
      }
    }

    if (Object.keys(updateData).length > 0) {
      await tx.update(tickets).set(updateData).where(eq(tickets.id, id));
    }

    // Enregistrer dans ticket_assignees si nouvel assignee
    if ("assignee" in data && data.assignee && data.assignee !== existing[0].assignee) {
      await tx.insert(ticketAssignees).values({
        ticketId: id,
        consultantEmail: data.assignee,
        assignedBy: session.email,
        assignedAt: new Date(),
      }).onDuplicateKeyUpdate({ set: { assignedAt: new Date() } });
    }

    // Historique
    for (const change of filtered) {
      await tx.insert(ticketEvents).values({
        ticketId: id,
        field: change.field,
        oldValue: change.oldValue,
        newValue: change.newValue,
        changedBy: session.name,
      });
    }
  });

  // Notifications
  if ("assignee" in data && data.assignee && data.assignee !== existing[0].assignee) {
    await notifyConsultant(data.assignee, "ticket_assigned", {
      ticketId: id,
      title: existing[0].title,
      instructions: data.instructions ?? existing[0].instructions,
    });
    await notifyManagers(id, "ticket_assigned", { ticketId: id, assignee: data.assignee });
  }
  if ("status" in data && data.status !== existing[0].status) {
    await notifyManagers(id, "ticket_status_changed", { 
      ticketId: id, 
      oldStatus: existing[0].status, 
      newStatus: data.status 
    });
    if (data.status === "Closed" && existing[0].assignee) {
      await notifyConsultant(existing[0].assignee, "ticket_validated", { ticketId: id });
    }
  }

  const [updated] = await db.select().from(tickets).where(eq(tickets.id, id)).limit(1);
  revalidatePath("/");
  revalidatePath(`/tickets/${id}`);
  return Response.json({ ticket: updated });
}
```

- [ ] **Step 2: Run build**

```bash
npm run build
```

- [ ] **Step 3: Commit**

```bash
git add src/app/api/tickets/[id]/route.ts
git commit -m "feat(api): ticket assignment by manager with notifications"
```

---

### Task 7: API Routes - Comments (Consultant Only)

**Files:**
- Modify: `src/app/api/tickets/[id]/comments/route.ts`

**Interfaces:**
- Consumes: permissions, notification
- Produces: POST comment by consultant

- [ ] **Step 1: Restrict comments to consultant on their tickets**

```typescript
// In src/app/api/tickets/[id]/comments/route.ts, replace POST (lines 13-47)
export async function POST(req: Request, { params }: Ctx) {
  const session = await getSession();
  if (!session) return jsonError(401, "Non authentifié. Veuillez vous connecter.");
  
  const { id } = await params;
  const [ticket] = await db.select({ id: tickets.id, assignee: tickets.assignee, title: tickets.title }).from(tickets).where(eq(tickets.id, id));
  if (!ticket) return jsonError(404, `Ticket introuvable : ${id}`);

  // Seul le consultant affecté peut ajouter des commentaires
  if (session.role !== "consultant" || !sameIdentity(ticket.assignee, session.email)) {
    return jsonError(403, "Seul le consultant affecté peut commenter ce ticket.");
  }

  let body: unknown;
  try { body = await req.json(); } catch { return jsonError(400, "Corps JSON invalide."); }

  const author = session.name;
  const message = String((body as { body?: unknown })?.body ?? "").trim();
  if (!author || !message) return jsonError(400, "Le nom et le commentaire sont obligatoires.");

  await db.transaction(async (tx) => {
    await tx.insert(ticketComments).values({ ticketId: id, author, body: message });
    await tx.insert(ticketEvents).values({
      ticketId: id,
      field: "commentaire",
      oldValue: "",
      newValue: `Commentaire ajouté par ${author}`,
      changedBy: author,
    });
  });

  // Notification au manager
  await notifyManagers(id, "comment_added", { ticketId: id, author, message });

  revalidatePath("/");
  revalidatePath(`/tickets/${id}`);
  return Response.json({ ok: true }, { status: 201 });
}
```

- [ ] **Step 2: Run build**

```bash
npm run build
```

- [ ] **Step 3: Commit**

```bash
git add src/app/api/tickets/[id]/comments/route.ts
git commit -m "feat(api): consultant-only comments with manager notification"
```

---

### Task 8: Notification System (In-App + Gmail)

**Files:**
- Create: `src/lib/notifications.ts`
- Modify: `src/lib/gmail/sync.ts` (export Gmail config)

**Interfaces:**
- Consumes: existing `notifications` table, Gmail OAuth tokens
- Produces: `sendNotification()` function used by API routes

- [ ] **Step 1: Create notification module**

```typescript
// src/lib/notifications.ts
import { db } from "@/db";
import { notifications, users } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { isGmailConfigured, getGmailTokens, sendGmailEmail } from "./gmail/client";

export type NotificationType = 
  | "ticket_created"
  | "ticket_assigned"
  | "ticket_status_changed"
  | "ticket_completed"
  | "ticket_validated"
  | "comment_added";

interface NotificationData {
  ticketId: string;
  [key: string]: unknown;
}

const NOTIFICATION_TEMPLATES: Record<NotificationType, { 
  subject: (data: NotificationData) => string;
  message: (data: NotificationData, locale: "fr" | "en") => string;
  inAppMessage: (data: NotificationData, locale: "fr" | "en") => string;
}> = {
  ticket_created: {
    subject: (d) => `Nouveau ticket: ${d.ticketId} - ${d.title}`,
    message: (d, l) => l === "fr" 
      ? `Un nouveau ticket a été créé: ${d.ticketId} (${d.title}). Priorité: ${d.priority}.`
      : `New ticket created: ${d.ticketId} (${d.title}). Priority: ${d.priority}.`,
    inAppMessage: (d, l) => l === "fr"
      ? `Nouveau ticket ${d.ticketId}: ${d.title}`
      : `New ticket ${d.ticketId}: ${d.title}`,
  },
  ticket_assigned: {
    subject: (d) => `Ticket affecté: ${d.ticketId}`,
    message: (d, l) => l === "fr"
      ? `Le ticket ${d.ticketId} vous a été affecté.${d.instructions ? " Consignes: " + d.instructions : ""}`
      : `Ticket ${d.ticketId} assigned to you.${d.instructions ? " Instructions: " + d.instructions : ""}`,
    inAppMessage: (d, l) => l === "fr"
      ? `Ticket ${d.ticketId} affecté`
      : `Ticket ${d.ticketId} assigned`,
  },
  ticket_status_changed: {
    subject: (d) => `Changement de statut: ${d.ticketId}`,
    message: (d, l) => l === "fr"
      ? `Le ticket ${d.ticketId} est passé de "${d.oldStatus}" à "${d.newStatus}".`
      : `Ticket ${d.ticketId} changed from "${d.oldStatus}" to "${d.newStatus}".`,
    inAppMessage: (d, l) => l === "fr"
      ? `Statut ${d.ticketId}: ${d.oldStatus} → ${d.newStatus}`
      : `Status ${d.ticketId}: ${d.oldStatus} → ${d.newStatus}`,
  },
  ticket_completed: {
    subject: (d) => `Ticket terminé: ${d.ticketId}`,
    message: (d, l) => l === "fr"
      ? `Le consultant a marqué le ticket ${d.ticketId} comme terminé.`
      : `Consultant marked ticket ${d.ticketId} as completed.`,
    inAppMessage: (d, l) => l === "fr"
      ? `Ticket ${d.ticketId} terminé`
      : `Ticket ${d.ticketId} completed`,
  },
  ticket_validated: {
    subject: (d) => `Ticket validé: ${d.ticketId}`,
    message: (d, l) => l === "fr"
      ? `Le ticket ${d.ticketId} a été validé et clôturé.`
      : `Ticket ${d.ticketId} has been validated and closed.`,
    inAppMessage: (d, l) => l === "fr"
      ? `Ticket ${d.ticketId} validé`
      : `Ticket ${d.ticketId} validated`,
  },
  comment_added: {
    subject: (d) => `Nouveau commentaire: ${d.ticketId}`,
    message: (d, l) => l === "fr"
      ? `${d.author} a commenté le ticket ${d.ticketId}: ${d.message}`
      : `${d.author} commented on ticket ${d.ticketId}: ${d.message}`,
    inAppMessage: (d, l) => l === "fr"
      ? `Commentaire sur ${d.ticketId} par ${d.author}`
      : `Comment on ${d.ticketId} by ${d.author}`,
  },
};

async function getManagers(): Promise<string[]> {
  const managers = await db
    .select({ email: users.email, name: users.name })
    .from(users)
    .where(eq(users.role, "manager"))
    .then(rows => rows.filter(u => u.active));
  return managers.map(m => m.email);
}

async function createInAppNotification(userEmail: string, type: NotificationType, data: NotificationData, locale: "fr" | "en" = "fr") {
  const user = await db.select({ id: users.id }).from(users).where(eq(users.email, userEmail)).limit(1);
  if (!user[0]) return;
  
  const template = NOTIFICATION_TEMPLATES[type];
  await db.insert(notifications).values({
    userId: user[0].id,
    type,
    message: template.inAppMessage(data, locale),
    read: false,
    ticketId: data.ticketId,
    createdAt: new Date(),
  });
}

export async function sendNotification(
  type: NotificationType,
  recipients: string[],
  data: NotificationData,
  locale: "fr" | "en" = "fr"
): Promise<void> {
  // 1. In-app notifications
  await Promise.all(recipients.map(email => createInAppNotification(email, type, data, locale)));

  // 2. Email via Gmail if configured
  if (!isGmailConfigured()) return;
  
  const tokens = await getGmailTokens();
  if (!tokens?.accessToken) return;

  const template = NOTIFICATION_TEMPLATES[type];
  await Promise.all(recipients.map(async (email) => {
    try {
      await sendGmailEmail({
        accessToken: tokens.accessToken,
        to: email,
        subject: template.subject(data),
        html: `<p>${template.message(data, locale).replace(/\n/g, "<br>")}</p><p><a href="${process.env.NEXT_PUBLIC_APP_URL}/tickets/${data.ticketId}">Voir le ticket</a></p>`,
      });
    } catch (e) {
      console.error(`Failed to send email to ${email}:`, e);
    }
  }));
}

// Helper pour notifier tous les managers
export async function notifyManagers(
  ticketId: string,
  type: NotificationType,
  data: NotificationData,
  locale: "fr" | "en" = "fr"
): Promise<void> {
  const managers = await getManagers();
  if (managers.length === 0) return;
  await sendNotification(type, managers, { ...data, ticketId }, locale);
}

// Helper pour notifier un consultant
export async function notifyConsultant(
  consultantEmail: string,
  type: NotificationType,
  data: NotificationData,
  locale: "fr" | "en" = "fr"
): Promise<void> {
  await sendNotification(type, [consultantEmail], { ...data, ticketId: data.ticketId }, locale);
}
```

- [ ] **Step 2: Add Gmail send function in `src/lib/gmail/client.ts`**

```typescript
// Add to src/lib/gmail/client.ts
export async function sendGmailEmail({
  accessToken,
  to,
  subject,
  html,
}: {
  accessToken: string;
  to: string;
  subject: string;
  html: string;
}): Promise<void> {
  const raw = [
    `To: ${to}`,
    `Subject: ${subject}`,
    "Content-Type: text/html; charset=utf-8",
    "",
    html,
  ].join("\n");

  const encoded = Buffer.from(raw).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

  const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ raw: encoded }),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(`Gmail API error: ${JSON.stringify(err)}`);
  }
}
```

- [ ] **Step 3: Run build**

```bash
npm run build
```

- [ ] **Step 4: Commit**

```bash
git add src/lib/notifications.ts src/lib/gmail/client.ts
git commit -m "feat(notifications): in-app + Gmail notification system"
```

---

### Task 9: Frontend - Ticket Creation Form (Admin)

**Files:**
- Modify: `src/components/TicketForm.tsx`
- Modify: `src/app/tickets/nouveau/page.tsx`

**Interfaces:**
- Consumes: new i18n keys, validation
- Produces: Admin-only ticket creation form

- [ ] **Step 1: Update TicketForm with new fields**

```tsx
// src/components/TicketForm.tsx - replace entire component
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Send, AlertTriangle } from "lucide-react";
import { STATUSES, PRIORITIES, MODULES } from "@/lib/issues";
import { t, useLocale } from "@/lib/i18n";

const field = "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-blue-600 focus:outline-none";
const label = "mb-1 block text-sm font-medium text-zinc-700";

export default function TicketForm() {
  const router = useRouter();
  const locale = useLocale();
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    status: "Not Started",
    priority: "Medium",
    module: "",
    raisedBy: "",
    email: "",
    assignee: "",
    openDate: "",
    closeDate: "",
    instructions: "",
    deadline: "",
  });

  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrors([]);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const body = await res.json();
      if (res.status === 201 && body.ticket?.id) {
        router.push(`/tickets/${encodeURIComponent(body.ticket.id)}`);
        router.refresh();
        return;
      }
      setErrors(
        Array.isArray(body.errors) && body.errors.length
          ? body.errors
          : [body.error || `Erreur ${res.status} : enregistrement impossible.`]
      );
    } catch {
      setErrors(["Impossible de contacter le serveur. Réessayez."]);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form data-ticket-form onSubmit={submit} className="mt-5 rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
      {errors.length > 0 && (
        <div data-create-error className="mb-4 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <ul className="list-inside list-disc space-y-0.5">
            {errors.map((err) => <li key={err}>{err}</li>)}
          </ul>
        </div>
      )}

      <div>
        <label className={label} htmlFor="title">{t(locale, "ticketTitle")} *</label>
        <input
          id="title"
          className={field}
          value={form.title}
          onChange={(e) => set("title")(e.target.value)}
          placeholder={t(locale, "ticketTitle")}
          required
        />
      </div>

      <div className="mt-4">
        <label className={label} htmlFor="description">{t(locale, "ticketDescription")} *</label>
        <textarea
          id="description"
          rows={4}
          className={field}
          value={form.description}
          onChange={(e) => set("description")(e.target.value)}
          placeholder="Objet et détails de l'incident…"
          required
        />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="module">{t(locale, "ticketCategory")} *</label>
          <select id="module" className={field} value={form.module} onChange={(e) => set("module")(e.target.value)} required>
            <option value="">{t(locale, "notSpecified")}</option>
            {MODULES.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="priority">{t(locale, "ticketPriority")}</label>
          <select id="priority" className={field} value={form.priority} onChange={(e) => set("priority")(e.target.value)}>
            {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="raisedBy">{t(locale, "raisedBy")} *</label>
          <input
            id="raisedBy"
            className={field}
            value={form.raisedBy}
            onChange={(e) => set("raisedBy")(e.target.value)}
            placeholder="Nom du demandeur"
            required
          />
        </div>
        <div>
          <label className={label} htmlFor="email">{t(locale, "email")}</label>
          <input
            id="email"
            type="email"
            className={field}
            value={form.email}
            onChange={(e) => set("email")(e.target.value)}
            placeholder="prenom.nom@exemple.com"
          />
        </div>
        <div>
          <label className={label} htmlFor="openDate">{t(locale, "ticketOpenDate")}</label>
          <input
            id="openDate"
            type="date"
            className={field}
            value={form.openDate}
            onChange={(e) => set("openDate")(e.target.value)}
          />
        </div>
        <div>
          <label className={label} htmlFor="deadline">{t(locale, "ticketDeadline")}</label>
          <input
            id="deadline"
            type="date"
            className={field}
            value={form.deadline}
            onChange={(e) => set("deadline")(e.target.value)}
          />
        </div>
        <div>
          <label className={label} htmlFor="instructions">{t(locale, "ticketInstructions")}</label>
          <textarea
            id="instructions"
            rows={2}
            className={field}
            value={form.instructions}
            onChange={(e) => set("instructions")(e.target.value)}
            placeholder="Consignes pour le consultant..."
          />
        </div>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
        >
          <Send size={15} /> {saving ? "Enregistrement…" : t(locale, "createTicket")}
        </button>
        <Link
          href="/"
          className="flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-50"
        >
          <ArrowLeft size={15} /> {t(locale, "cancel")}
        </Link>
      </div>
    </form>
  );
}
```

- [ ] **Step 2: Add `useLocale` hook in `src/lib/i18n.ts`**

```typescript
// Add at end of src/lib/i18n.ts
"use client";

import { useCookie } from "next/headers";
import { LOCALE_COOKIE, defaultLocale, type Locale } from "./i18n";

export function useLocale(): Locale {
  const cookie = useCookie(LOCALE_COOKIE);
  return (cookie as Locale) || defaultLocale;
}
```

- [ ] **Step 3: Run build**

```bash
npm run build
```

- [ ] **Step 4: Commit**

```bash
git add src/components/TicketForm.tsx src/lib/i18n.ts
git commit -m "feat(ui): admin ticket creation form with i18n"
```

---

### Task 10: Frontend - Ticket Detail Page (Reorganized)

**Files:**
- Modify: `src/app/tickets/[id]/page.tsx`

**Interfaces:**
- Consumes: i18n, permissions, new schema fields
- Produces: Reorganized detail page without comments section

- [ ] **Step 1: Restructure page with 5 sections, i18n, no comments**

```tsx
// src/app/tickets/[id]/page.tsx - replace entire file
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { eq, desc, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getSession, canManage } from "@/lib/auth";
import { canReadTicket, canWriteTickets, canCreateReports, canChangeStatus, canAddComment } from "@/lib/access";
import SessionControls from "@/components/SessionControls";
import ReportForm from "@/components/ReportForm";
import EvaluationForm from "@/components/EvaluationForm";
import PaymentForm from "@/components/PaymentForm";
import { t, useLocale } from "@/lib/i18n";

import { db } from "@/db";
import {
  tickets,
  ticketEvents,
  ticketComments,
  interventionReports,
  STATUTS,
  PRIORITES,
  ticketAssignees,
} from "@/db/schema";

type PageProps = { params: Promise<{ id: string }> };

export const instant = false;

export default async function TicketDetailPage({ params }: PageProps) {
  const session = await getSession();
  if (!session) redirect(`/login?from=${encodeURIComponent(`/tickets/${(await params).id}`)}`);
  const { id } = await params;
  const locale = await getLocale(); // or useLocale() in client component

  const [ticket] = await db.select().from(tickets).where(eq(tickets.id, id)).limit(1);
  if (!ticket) notFound();
  if (!canReadTicket(session.role, ticket.assignee, session.email)) notFound();

  const canEdit = canWriteTickets(session.role, ticket.assignee, session.email);
  const canAssign = canAssignTickets(session.role);
  const canStatus = canChangeStatus(session.role, ticket.assignee, session.email);
  const canComment = canAddComment(session.role, ticket.assignee, session.email);
  const canCreateReport = canCreateReports(session.role, ticket.assignee, session.email);

  // Fetch data
  const [comments, events, assignees, submittedReports] = await Promise.all([
    db.select().from(ticketComments).where(eq(ticketComments.ticketId, id)).orderBy(desc(ticketComments.createdAt)),
    db.select().from(ticketEvents).where(eq(ticketEvents.ticketId, id)).orderBy(desc(ticketEvents.changedAt)),
    db.select().from(ticketAssignees).where(eq(ticketAssignees.ticketId, id)),
    db.select().from(interventionReports).where(and(eq(interventionReports.ticketId, id), eq(interventionReports.status, "submitted"))).orderBy(desc(interventionReports.createdAt)),
  ]);

  // Server actions (update, comment)...
  // [keep existing updateTicket, addComment actions but restrict comment to consultant]

  const dateLabel = (value: Date | string | null | undefined) => {
    if (!value) return "—";
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString(locale === "fr" ? "fr-FR" : "en-US");
  };

  const statusLabel = (status: string) => {
    const map: Record<string, string> = {
      "Not Started": t(locale, "ticketStatusPending"),
      "In Progress": t(locale, "ticketStatusInProgress"),
      "On Hold": t(locale, "ticketStatusOnHold"),
      "Blocked": t(locale, "ticketStatusBlocked"),
      "waiting for Customer": t(locale, "ticketStatusWaitingCustomer"),
      "Closed": t(locale, "ticketStatusClosed"),
    };
    return map[status] || status;
  };

  return (
    <main className="min-h-screen bg-zinc-50 p-4 text-zinc-900 sm:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/" className="text-sm font-medium text-blue-700 hover:underline">
              ← {t(locale, "cancel")}
            </Link>
            <h1 className="mt-3 text-2xl font-bold">{t(locale, "ticketDetails")} {ticket.id}</h1>
            <p className="mt-1 text-sm text-zinc-500">
              {canEdit ? t(locale, "generalInfo") : t(locale, "generalInfo")}
            </p>
          </div>
          <SessionControls user={{ name: session.name, email: session.email, role: session.role }} />
          <span className="rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-800">
            {statusLabel(ticket.status)}
          </span>
        </div>

        {/* 1. Informations Générales */}
        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-5 text-lg font-bold">{t(locale, "generalInfo")}</h2>
          <form action={updateTicket} className="space-y-5">
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label htmlFor="title" className="mb-2 block text-sm font-medium">{t(locale, "ticketTitle")}</label>
                <input id="title" name="title" defaultValue={ticket.title} readOnly={!canEdit} required className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-3 text-sm" />
              </div>
              <div>
                <label htmlFor="category" className="mb-2 block text-sm font-medium">{t(locale, "ticketCategory")}</label>
                <select id="category" name="module" defaultValue={ticket.module} disabled={!canEdit} className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-3 text-sm">
                  <option value="">{t(locale, "notSpecified")}</option>
                  {MODULES.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="status" className="mb-2 block text-sm font-medium">{t(locale, "ticketStatus")}</label>
                <select id="status" name="status" defaultValue={ticket.status} disabled={!canStatus} required className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-3 text-sm">
                  {STATUTS.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="priority" className="mb-2 block text-sm font-medium">{t(locale, "ticketPriority")}</label>
                <select id="priority" name="priority" defaultValue={ticket.priority} disabled={!canEdit} required className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-3 text-sm">
                  {PRIORITES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="description" className="mb-2 block text-sm font-medium">{t(locale, "ticketDescription")}</label>
              <textarea id="description" name="description" defaultValue={ticket.description} readOnly={!canEdit} required rows={5} className="w-full rounded-lg border border-zinc-300 px-3 py-3 text-sm" />
            </div>
            <div className="flex flex-wrap gap-3 border-t border-zinc-100 pt-5">
              {(canEdit || canStatus) && <button type="submit" className="rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800">{t(locale, "saveChanges")}</button>}
              <Link href="/" className="rounded-lg border border-zinc-300 px-5 py-3 text-sm font-medium hover:bg-zinc-100">{t(locale, "cancel")}</Link>
            </div>
          </form>
        </section>

        {/* 2. Informations Demandeur */}
        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-5 text-lg font-bold">{t(locale, "requesterInfo")}</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div><p className="text-sm text-zinc-500">{t(locale, "ticketCreatedBy")}</p><p className="mt-1 font-medium">{ticket.createdBy || "—"}</p></div>
            <div><p className="text-sm text-zinc-500">{t(locale, "ticketOpenDate")}</p><p className="mt-1 font-medium">{dateLabel(ticket.openDate)}</p></div>
            <div><p className="text-sm text-zinc-500">{t(locale, "ticketClient")}</p><p className="mt-1 font-medium">{ticket.raisedBy || "—"}</p></div>
            <div><p className="text-sm text-zinc-500">{t(locale, "email")}</p><p className="mt-1 break-words font-medium">{ticket.email || "—"}</p></div>
            <div><p className="text-sm text-zinc-500">{t(locale, "dataPeriod")}</p><p className="mt-1 font-medium">{dateLabel(ticket.createdAt)}</p></div>
          </div>
        </section>

        {/* 3. Affectation */}
        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-5 text-lg font-bold">{t(locale, "assignmentInfo")}</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div><p className="text-sm text-zinc-500">{t(locale, "ticketAssignee")}</p><p className="mt-1 font-medium">{ticket.assignee || t(locale, "notSpecified")}</p></div>
            <div><p className="text-sm text-zinc-500">{t(locale, "ticketAssignedBy")}</p><p className="mt-1 font-medium">{ticket.assignedBy || "—"}</p></div>
            <div><p className="text-sm text-zinc-500">{t(locale, "ticketAssignedAt")}</p><p className="mt-1 font-medium">{dateLabel(ticket.assignedAt)}</p></div>
            <div className="sm:col-span-2"><p className="text-sm text-zinc-500">{t(locale, "instructionsLabel")}</p><p className="mt-1 font-medium whitespace-pre-wrap">{ticket.instructions || "—"}</p></div>
            <div><p className="text-sm text-zinc-500">{t(locale, "deadlineLabel")}</p><p className="mt-1 font-medium">{dateLabel(ticket.deadline)}</p></div>
          </div>
          
          {/* Actions Manager: Affecter/Réaffecter */}
          {(canAssign || session.role === "admin") && (
            <form action={assignTicket} className="mt-6 space-y-4">
              <h3 className="text-md font-semibold">{t(locale, ticket.assignee ? "reassignTicket" : "assignTicket")}</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium">{t(locale, "selectConsultant")}</label>
                  <select name="assignee" className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-3 text-sm" required>
                    <option value="">{t(locale, "selectConsultant")}</option>
                    {/* consultants list from API */}
                  </select>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium">{t(locale, "deadlineLabel")}</label>
                  <input name="deadline" type="date" className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-3 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-2 block text-sm font-medium">{t(locale, "instructionsLabel")}</label>
                  <textarea name="instructions" rows={3} className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-3 text-sm" placeholder={t(locale, "addInstructions")} />
                </div>
              </div>
              <button type="submit" className="rounded-lg bg-green-700 px-5 py-3 text-sm font-semibold text-white hover:bg-green-800">{t(locale, "assign")}</button>
            </form>
          )}
        </section>

        {/* 4. Actions Manager (if manager) - Report, Evaluation, Payment kept */}

        {/* 5. Historique */}
        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-5 text-lg font-bold">{t(locale, "ticketHistory")}</h2>
          {events.length === 0 ? (
            <p className="text-sm text-zinc-500">{t(locale, "noHistory")}</p>
          ) : (
            <div className="space-y-4">
              {events.map((event) => (
                <article key={event.id} className="border-l-2 border-blue-200 pl-4">
                  <div className="flex flex-wrap justify-between gap-2">
                    <p className="font-semibold">{getFieldLabel(event.field, locale)}</p>
                    <p className="text-xs text-zinc-500">{dateLabel(event.changedAt)}</p>
                  </div>
                  <p className="mt-1 break-words text-sm text-zinc-600">
                    {event.oldValue ? event.oldValue : t(locale, "initialValueEmpty")}
                    {" → "}
                    {event.newValue || t(locale, "emptyValue")}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">{t(locale, "changedBy")} {event.changedBy || "application"}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function getFieldLabel(field: string, locale: "fr" | "en"): string {
  const map: Record<string, { fr: string; en: string }> = {
    status: { fr: "Statut", en: "Status" },
    priority: { fr: "Priorité", en: "Priority" },
    assignee: { fr: "Responsable", en: "Assignee" },
    module: { fr: "Module SAP", en: "SAP Module" },
    description: { fr: "Description", en: "Description" },
    title: { fr: "Titre", en: "Title" },
    instructions: { fr: "Consignes", en: "Instructions" },
    deadline: { fr: "Échéance", en: "Deadline" },
    commentaire: { fr: "Commentaire", en: "Comment" },
    creation: { fr: "Création", en: "Creation" },
  };
  return map[field]?.[locale] || field;
}
```

- [ ] **Step 2: Run build**

```bash
npm run build
```

- [ ] **Step 3: Commit**

```bash
git add src/app/tickets/[id]/page.tsx
git commit -m "feat(ui): reorganized ticket detail page with i18n"
```

---

### Task 11: Frontend - Consultant Dashboard (Mes Tickets)

**Files:**
- Modify: `src/app/consultant/mes-tickets/page.tsx`
- Modify: `src/app/consultant/equipe/page.tsx` (keep)

**Interfaces:**
- Consumes: i18n, new statuses
- Produces: Consultant ticket list with proper statuses

- [ ] **Step 1: Update mes-tickets with status filters and i18n**

```tsx
// src/app/consultant/mes-tickets/page.tsx
import { getSession } from "@/lib/auth";
import { db } from "@/db";
import { tickets } from "@/db/schema";
import { t, useLocale } from "@/lib/i18n";
import Link from "next/link";

export const instant = false;

export default async function Page() {
  const session = await getSession();
  if (!session) return <p>Non authentifié</p>;
  const locale = await getLocale();

  const all = await db.select().from(tickets);
  const created = all.filter((t) => t.createdBy === session.email);
  const assigned = all.filter((t) => t.assignee === session.email);
  const pending = assigned.filter((t) => t.status === "Not Started");
  const inProgress = assigned.filter((t) => t.status === "In Progress");
  const completed = assigned.filter((t) => t.status === "Closed");

  const statusLabel = (s: string) => {
    const map: Record<string, { fr: string; en: string }> = {
      "Not Started": { fr: "En attente", en: "Pending" },
      "In Progress": { fr: "En cours", en: "In Progress" },
      "Closed": { fr: "Terminé", en: "Completed" },
      "On Hold": { fr: "En attente", en: "On Hold" },
      "Blocked": { fr: "Bloqué", en: "Blocked" },
      "waiting for Customer": { fr: "En attente client", en: "Waiting for Customer" },
    };
    return map[s]?.[locale] || s;
  };

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-xl font-bold">{t(locale, "myTickets")}</h1>
      
      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="ibn-card p-4"><p className="text-sm text-zinc-500">{t(locale, "myTickets")}</p><p className="text-2xl font-bold">{assigned.length}</p></div>
        <div className="ibn-card p-4"><p className="text-sm text-zinc-500">{t(locale, "open")}</p><p className="text-2xl font-bold text-blue-600">{pending.length + inProgress.length}</p></div>
        <div className="ibn-card p-4"><p className="text-sm text-zinc-500">{t(locale, "inProgress")}</p><p className="text-2xl font-bold text-orange-600">{inProgress.length}</p></div>
        <div className="ibn-card p-4"><p className="text-sm text-zinc-500">{t(locale, "closed")}</p><p className="text-2xl font-bold text-green-600">{completed.length}</p></div>
      </div>

      {/* Onglets par statut */}
      <div className="space-y-6">
        {[
          { key: "pending", label: t(locale, "ticketStatusPending"), tickets: pending },
          { key: "inProgress", label: t(locale, "ticketStatusInProgress"), tickets: inProgress },
          { key: "completed", label: t(locale, "ticketStatusCompleted"), tickets: completed },
        ].map(({ key, label, tickets: ts }) => (
          <section key={key}>
            <h2 className="font-semibold mb-2">{label} ({ts.length})</h2>
            <table className="w-full border text-sm">
              <thead><tr><th>{t(locale, "ticketDetails")}</th><th>{t(locale, "ticketDescription")}</th><th>{t(locale, "ticketStatus")}</th><th>{t(locale, "ticketPriority")}</th><th>{t(locale, "ticketCategory")}</th><th>{t(locale, "ticketDeadline")}</th></tr></thead>
              <tbody>
                {ts.map((t) => (
                  <tr key={t.id} className="border-t">
                    <td><Link href={`/tickets/${t.id}`} className="font-mono text-blue-600 hover:underline">{t.id}</Link></td>
                    <td className="max-w-[300px] truncate">{t.description}</td>
                    <td><span className="ibn-badge bg-blue-50 text-blue-700">{statusLabel(t.status)}</span></td>
                    <td>{t.priority}</td>
                    <td>{t.module || "—"}</td>
                    <td>{t.deadline ? dateLabel(t.deadline) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Run build**

```bash
npm run build
```

- [ ] **Step 3: Commit**

```bash
git add src/app/consultant/mes-tickets/page.tsx
git commit -m "feat(ui): consultant dashboard with status tabs"
```

---

### Task 12: Frontend - Manager Assignment Page

**Files:**
- Modify: `src/app/manager/assignation/page.tsx`

**Interfaces:**
- Consumes: i18n, new assignment fields
- Produces: Manager assignment page with instructions, deadline, history

- [ ] **Step 1: Update assignation page with full workflow**

```tsx
// src/app/manager/assignation/page.tsx - replace with enhanced version
"use client";

import { useEffect, useState } from "react";
import { t, useLocale } from "@/lib/i18n";
import Link from "next/link";

type Agent = { id: number; name: string; email: string; role: string; active: boolean };
type Ticket = {
  id: string; title: string; description: string; status: string; priority: string;
  module: string; raisedBy: string; openDate: string; closeDate: string;
  assignee: string; assignedBy: string; assignedAt: string; instructions: string; deadline: string;
};

export default function ManagerAssignationPage() {
  const locale = useLocale();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<Record<string, string>>({});
  const [selectedDeadline, setSelectedDeadline] = useState<Record<string, string>>({});
  const [selectedInstructions, setSelectedInstructions] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setError(null);
      try {
        const [aRes, tRes] = await Promise.all([
          fetch("/api/agents", { cache: "no-store" }).then((r) => r.json()),
          fetch("/api/tickets", { cache: "no-store" }).then((r) => r.json()),
        ]);
        if (cancelled) return;
        setAgents(aRes?.agents ?? []);
        setTickets(tRes?.tickets ?? []);
      } catch {
        if (!cancelled) setError(t(locale, "loadingError"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  async function assign(ticketId: string) {
    const agentEmail = selectedAgent[ticketId];
    if (!agentEmail) return;
    setSaving(ticketId);
    setError(null);
    try {
      const res = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignee: agentEmail,
          instructions: selectedInstructions[ticketId] || "",
          deadline: selectedDeadline[ticketId] || null,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body?.error || t(locale, "assignError"));
      }
      const [aRes, tRes] = await Promise.all([
        fetch("/api/agents", { cache: "no-store" }),
        fetch("/api/tickets", { cache: "no-store" }),
      ]);
      setAgents((await aRes.json())?.agents ?? []);
      setTickets((await tRes.json())?.tickets ?? []);
    } catch {
      setError(t(locale, "assignError"));
    } finally {
      setSaving(null);
    }
  }

  if (loading) return <div className="min-h-screen bg-zinc-50"><div className="mx-auto max-w-[1500px] px-4 py-6"><p className="py-10 text-center text-sm text-zinc-400">{t(locale, "loading")}</p></div></div>;

  const pendingTickets = tickets.filter(t => t.status === "Not Started" || !t.assignee);
  const assignedTickets = tickets.filter(t => t.assignee && t.status !== "Closed");

  return (
    <div className="min-h-screen bg-zinc-50">
      <div className="mx-auto max-w-[1500px] px-4 py-6">
        <div className="mb-4">
          <h1 className="text-xl font-bold text-zinc-900">{t(locale, "assignTicket")}</h1>
          <p className="mt-1 text-sm text-zinc-500">{t(locale, "assignDesc")}</p>
        </div>
        {error && <p className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        {/* Tickets en attente d'affectation */}
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-semibold">{t(locale, "ticketStatusPending")} ({pendingTickets.length})</h2>
          {pendingTickets.length === 0 ? (
            <p className="text-sm text-zinc-500">{t(locale, "noPendingTickets")}</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white shadow-sm">
              <table className="w-full text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-left text-xs text-zinc-600">
                  <tr>
                    <th className="px-3 py-3 font-semibold">{t(locale, "ticketDetails")}</th>
                    <th className="px-3 py-3 font-semibold">{t(locale, "ticketTitle")}</th>
                    <th className="px-3 py-3 font-semibold">{t(locale, "ticketPriority")}</th>
                    <th className="px-3 py-3 font-semibold">{t(locale, "ticketCategory")}</th>
                    <th className="px-3 py-3 font-semibold">{t(locale, "ticketOpenDate")}</th>
                    <th className="px-3 py-3 font-semibold">{t(locale, "assignTicket")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {pendingTickets.map((t) => (
                    <tr key={t.id} className="border-t">
                      <td className="px-3 py-2.5 font-mono text-xs">{t.id}</td>
                      <td className="max-w-[300px] truncate px-3 py-2.5">{t.title || t.description.slice(0, 50)}</td>
                      <td className="px-3 py-2.5">{t.priority}</td>
                      <td className="px-3 py-2.5">{t.module || "—"}</td>
                      <td className="px-3 py-2.5">{t.openDate || "—"}</td>
                      <td className="px-3 py-2.5">
                        <div className="space-y-2">
                          <select value={selectedAgent[t.id] || ""} onChange={(e) => setSelectedAgent(s => ({ ...s, [t.id]: e.target.value }))} className="w-full rounded-md border border-zinc-300 px-2 py-1.5 text-sm">
                            <option value="">{t(locale, "selectConsultant")}</option>
                            {agents.map((a) => <option key={a.id} value={a.email}>{a.name} ({a.email})</option>)}
                          </select>
                          <input type="date" value={selectedDeadline[t.id] || ""} onChange={(e) => setSelectedDeadline(s => ({ ...s, [t.id]: e.target.value }))} className="w-full rounded-md border border-zinc-300 px-2 py-1.5 text-sm" placeholder={t(locale, "setDeadline")} />
                          <textarea value={selectedInstructions[t.id] || ""} onChange={(e) => setSelectedInstructions(s => ({ ...s, [t.id]: e.target.value }))} rows={2} className="w-full rounded-md border border-zinc-300 px-2 py-1.5 text-sm" placeholder={t(locale, "addInstructions")} />
                          <button onClick={() => assign(t.id)} disabled={!selectedAgent[t.id] || saving === t.id} className="w-full rounded-md bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40">
                            {saving === t.id ? t(locale, "assigning") : t(locale, "assign")}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

        {/* Tickets affectés - Historique affectations */}
        <section>
          <h2 className="mb-3 text-lg font-semibold">{t(locale, "ticketStatusAssigned")} ({assignedTickets.length})</h2>
          <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-left text-xs text-zinc-600">
                <tr>
                  <th className="px-3 py-3 font-semibold">{t(locale, "ticketDetails")}</th>
                  <th className="px-3 py-3 font-semibold">{t(locale, "ticketTitle")}</th>
                  <th className="px-3 py-3 font-semibold">{t(locale, "ticketAssignee")}</th>
                  <th className="px-3 py-3 font-semibold">{t(locale, "ticketAssignedBy")}</th>
                  <th className="px-3 py-3 font-semibold">{t(locale, "ticketAssignedAt")}</th>
                  <th className="px-3 py-3 font-semibold">{t(locale, "ticketDeadline")}</th>
                  <th className="px-3 py-3 font-semibold">{t(locale, "ticketStatus")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {assignedTickets.map((t) => (
                  <tr key={t.id} className="border-t">
                    <td className="px-3 py-2.5 font-mono text-xs">{t.id}</td>
                    <td className="max-w-[300px] truncate px-3 py-2.5">{t.title || t.description.slice(0, 50)}</td>
                    <td className="px-3 py-2.5">{t.assignee}</td>
                    <td className="px-3 py-2.5">{t.assignedBy || "—"}</td>
                    <td className="px-3 py-2.5">{t.assignedAt ? new Date(t.assignedAt).toLocaleString(locale === "fr" ? "fr-FR" : "en-US") : "—"}</td>
                    <td className="px-3 py-2.5">{t.deadline ? new Date(t.deadline).toLocaleDateString(locale === "fr" ? "fr-FR" : "en-US") : "—"}</td>
                    <td className="px-3 py-2.5">{t.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Add missing i18n keys for this page**

```typescript
// In src/lib/i18n.ts, add to both fr/en:
assignDesc: "Tickets en attente ou déjà affectés, sélectionnez un consultant pour affecter.",
loading: "Chargement…",
loadingError: "Impossible de charger les données de l'assignation.",
assignError: "Échec de l'affectation.",
noPendingTickets: "Aucun ticket en attente d'affectation.",
assigning: "Affectation…",
```

- [ ] **Step 3: Run build**

```bash
npm run build
```

- [ ] **Step 4: Commit**

```bash
git add src/app/manager/assignation/page.tsx src/lib/i18n.ts
git commit -m "feat(ui): manager assignment page with workflow"
```

---

### Task 13: Database Migration & Test Data

**Files:**
- Migration already applied in Task 1
- Scripts: verify test accounts exist

**Interfaces:**
- Consumes: migrated schema
- Produces: verified test accounts

- [ ] **Step 1: Verify existing accounts**

```bash
# Check admin exists
npx tsx -e "
import { loadEnv } from './scripts/env.mjs';
loadEnv();
import { db } from './src/db';
import { users } from './src/db/schema';
import { eq } from 'drizzle-orm';
const admins = await db.select().from(users).where(eq(users.role, 'admin'));
console.log('Admins:', admins);
const managers = await db.select().from(users).where(eq(users.role, 'manager'));
console.log('Managers:', managers);
const consultants = await db.select().from(users).where(eq(users.role, 'consultant'));
console.log('Consultants:', consultants);
"
```

- [ ] **Step 2: Create missing test accounts if needed**

```bash
# If missing, create via script
npx tsx scripts/create-admin.ts
# Then create manager/consultant manually or via admin UI
```

- [ ] **Step 3: Verify db:check**

```bash
npm run db:check
```

- [ ] **Step 4: Commit**

```bash
git commit -m "chore: verify test accounts" --allow-empty
```

---

### Task 14: End-to-End Test & Verification

**Files:** None (manual testing)

**Interfaces:** All previous tasks

- [ ] **Step 1: Start dev server**

```bash
$env:PORT=3001; npm run dev
```

- [ ] **Step 2: TEST 1 - Admin**
  1. Login: `administrateur@gmail.com` / password
  2. Go to `/tickets/nouveau`
  3. Create ticket: Title "Vérification du système SAP FI", Description detailed, Category "SAP", Priority "High"
  4. Verify: ticket created, appears in manager dashboard, notification sent

- [ ] **Step 3: TEST 2 - Manager**
  1. Logout, login manager
  2. Go to `/manager/assignation`
  3. Find ticket, verify details
  4. Modify if needed
  5. Assign to consultant, add instructions "Vérifier la configuration du module SAP FI...", set deadline
  6. Verify: consultant notified, ticket status "Affecté"

- [ ] **Step 4: TEST 3 - Consultant**
  1. Login consultant
  2. Verify ticket in "Mes tickets" → "En attente"
  3. Open ticket, read instructions
  4. Add comment: "Analyse commencée..."
  5. Change status to "En cours"
  6. Add second comment
  7. Change status to "Closed" (Terminé)

- [ ] **Step 5: TEST 4 - Manager Validation**
  1. Login manager
  2. See ticket "Terminé", read comments
  3. Validate/Close
  4. Verify final status "Clôturé", history complete

- [ ] **Step 6: Verify i18n**
  1. Switch language to English (top-right)
  2. Verify ALL text translated on all pages

- [ ] **Step 7: Verify Gmail Notifications**
  1. Check email received for each event (if configured)
  2. Check in-app notifications (bell icon)

- [ ] **Step 8: Run final build**

```bash
npm run build
npm run db:check
```

- [ ] **Step 9: Final commit**

```bash
git add -A
git commit -m "feat: complete ticket workflow refactor - admin/manager/consultant with i18n, notifications, reorganized detail page"
```

---

## Plan Complete

**Saved to:** `docs/superpowers/plans/2026-12-09-ticket-workflow-refactor.md`

**Total Tasks:** 14
**Estimated Time:** 4-6 hours

**Execution Options:**

1. **Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks
2. **Inline Execution** - Execute tasks in this session using executing-plans, batch with checkpoints

**Which approach?**