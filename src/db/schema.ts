// ============================================================
// Schéma Drizzle ORM — MySQL 8.3 (InnoDB, utf8mb4)
// Tables : users, tickets, ticket_comments, ticket_events,
//          email_messages, sync_runs, gmail_tokens, ticket_counters
// ============================================================
import {
  mysqlTable,
  mysqlEnum,
  varchar,
  text,
  int,
  boolean,
  timestamp,
  date,
  uniqueIndex,
  index,
} from "drizzle-orm/mysql-core";

// --- listes de référence (alignées sur le classeur + issues.ts) ---
export const STATUTS = [
  "Not Started",
  "In Progress",
  "On Hold",
  "Blocked",
  "Closed",
  "waiting for Customer",
] as const;
export const PRIORITES = ["Critical", "High", "Medium", "Low"] as const;
export const SOURCES = ["excel", "form", "email"] as const;
export const EMAIL_STATUSES = ["pending", "converted", "linked", "ignored"] as const;
export const SYNC_OUTCOMES = ["ok", "error", "not_configured"] as const;

// --- suivi des paiements (Partie 8) ---
export const PAYMENT_STATUSES = [
  "not_billable",
  "to_pay",
  "pending",
  "partial",
  "paid",
] as const;

export const workPayments = mysqlTable(
  "work_payments",
  {
    id: int("id").autoincrement().primaryKey(),
    ticketId: varchar("ticket_id", { length: 32 })
      .notNull()
      .references(() => tickets.id),
    agentId: varchar("agent_id", { length: 100 }).notNull(),
    nature: varchar("nature", { length: 255 }).notNull().default(""),
    amountPlanned: int("amount_planned").notNull().default(0),
    amountPaid: int("amount_paid").notNull().default(0),
    balance: int("balance").notNull().default(0),
    interventionDate: date("intervention_date"),
    validationStatus: mysqlEnum("validation_status", ["draft", "submitted", "under_review", "to_correct", "validated", "rejected"]).notNull().default("draft"),
    paymentStatus: mysqlEnum("payment_status", PAYMENT_STATUSES).notNull().default("to_pay"),
    paymentDate: date("payment_date"),
    paymentMode: varchar("payment_mode", { length: 50 }).notNull().default(""),
    transactionRef: varchar("transaction_ref", { length: 100 }).notNull().default(""),
    proof: text("proof").notNull().default(""),
    comment: text("comment").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (t) => [
    index("work_payments_ticket").on(t.ticketId),
    index("work_payments_agent").on(t.agentId),
  ]
);

export type WorkPayment = typeof workPayments.$inferSelect;
export type NewWorkPayment = typeof workPayments.$inferInsert;

// --- évaluations de travail (Partie 7) ---
export const EVALUATION_DECISIONS = ["validated", "to_correct", "rejected"] as const;

export const workEvaluations = mysqlTable(
  "work_evaluations",
  {
    id: int("id").autoincrement().primaryKey(),
    ticketId: varchar("ticket_id", { length: 32 })
      .notNull()
      .references(() => tickets.id),
    reportId: int("report_id").notNull(),
    agentId: varchar("agent_id", { length: 100 }).notNull(),
    quality: int("quality").notNull().default(3),
    deadlineRespect: boolean("deadline_respect").notNull().default(true),
    solutionRelevance: int("solution_relevance").notNull().default(3),
    autonomy: int("autonomy").notNull().default(3),
    observations: text("observations").notNull().default(""),
    decision: mysqlEnum("decision", EVALUATION_DECISIONS).notNull(),
    evaluatedBy: varchar("evaluated_by", { length: 100 }).notNull(),
    evaluatedAt: timestamp("evaluated_at").notNull().defaultNow(),
  },
  (t) => [
    index("work_evaluations_ticket").on(t.ticketId),
    index("work_evaluations_agent").on(t.agentId),
  ]
);

export type WorkEvaluation = typeof workEvaluations.$inferSelect;
export type NewWorkEvaluation = typeof workEvaluations.$inferInsert;

// --- comptes rendus d'intervention (Partie 6) ---
export const REPORT_STATUSES = [
  "draft",
  "submitted",
  "under_review",
  "to_correct",
  "validated",
  "rejected",
] as const;

// --- rôles utilisateurs ---
export const ROLES = ["admin", "consultant", "manager"] as const;
export type Role = (typeof ROLES)[number];

// --- utilisateurs (authentification RBAC) ---
export const users = mysqlTable(
  "users",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 100 }).notNull(),
    email: varchar("email", { length: 150 }).notNull(),
    // Mot de passe stocké uniquement sous forme de hash scrypt — jamais en clair
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    role: mysqlEnum("role", ROLES).notNull().default("consultant"),
    active: boolean("active").notNull().default(true),
    domain: varchar("domain", { length: 100 }).notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (t) => [
    uniqueIndex("users_email_uid").on(t.email),
    index("users_role").on(t.role),
  ]
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

// --- tickets ---
export const tickets = mysqlTable(
  "tickets",
  {
    id: varchar("id", { length: 32 }).primaryKey(),
    title: varchar("title", { length: 255 }).notNull().default(""),
    description: text("description").notNull(),
    status: mysqlEnum("status", STATUTS).notNull().default("Not Started"),
    priority: mysqlEnum("priority", PRIORITES).notNull().default("Medium"),
    module: varchar("module", { length: 50 }).notNull().default(""),
    raisedBy: varchar("raised_by", { length: 100 }).notNull(),
    email: varchar("email", { length: 150 }).notNull().default(""),
    assignee: varchar("assignee", { length: 100 }).notNull().default(""),
    createdBy: varchar("created_by", { length: 100 }).notNull().default(""),
    openDate: date("open_date"),
    closeDate: date("close_date"),
    payment: varchar("payment", { length: 50 }).notNull().default(""),
    comments: text("comments"),
    source: mysqlEnum("source", SOURCES).notNull().default("form"),
    gmailMessageId: varchar("gmail_message_id", { length: 100 }),
    gmailThreadId: varchar("gmail_thread_id", { length: 100 }).notNull().default(""),
    assignedBy: varchar("assigned_by", { length: 100 }).notNull().default(""),
    assignedAt: timestamp("assigned_at"),
    instructions: text("instructions").notNull().default(""),
    deadline: date("deadline"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (t) => [
    uniqueIndex("tickets_gmail_msg_uid").on(t.gmailMessageId),
    index("tickets_status").on(t.status),
    index("tickets_priority").on(t.priority),
    index("tickets_assignee").on(t.assignee),
    index("tickets_created_by").on(t.createdBy),
  ]
);

// --- affectation multiple consultants ---
export const ticketAssignees = mysqlTable(
  "ticket_assignees",
  {
    id: int("id").autoincrement().primaryKey(),
    ticketId: varchar("ticket_id", { length: 32 })
      .notNull()
      .references(() => tickets.id),
    consultantEmail: varchar("consultant_email", { length: 150 })      .notNull()      .references(() => users.email),
    assignedBy: varchar("assigned_by", { length: 150 }).notNull(),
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

// --- commentaires ajoutés dans l'application ---
export const ticketComments = mysqlTable("ticket_comments", {
  id: int("id").autoincrement().primaryKey(),
  ticketId: varchar("ticket_id", { length: 32 })
    .notNull()
    .references(() => tickets.id),
  author: varchar("author", { length: 100 }).notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// --- historique des changements ---
export const ticketEvents = mysqlTable("ticket_events", {
  id: int("id").autoincrement().primaryKey(),
  ticketId: varchar("ticket_id", { length: 32 })
    .notNull()
    .references(() => tickets.id),
  field: varchar("field", { length: 50 }).notNull(),
  oldValue: text("old_value").notNull().default(""),
  newValue: text("new_value").notNull().default(""),
  changedBy: varchar("changed_by", { length: 100 }).notNull().default("application"),
  changedAt: timestamp("changed_at").notNull().defaultNow(),
});

// --- comptes rendus d'intervention (Partie 6) ---
export const interventionReports = mysqlTable(
  "intervention_reports",
  {
    id: int("id").autoincrement().primaryKey(),
    ticketId: varchar("ticket_id", { length: 32 })
      .notNull()
      .references(() => tickets.id),
    agentId: varchar("agent_id", { length: 100 }).notNull(),
    status: mysqlEnum("status", REPORT_STATUSES).notNull().default("draft"),
    interventionDate: date("intervention_date"),
    nature: varchar("nature", { length: 255 }).notNull().default(""),
    description: text("description").notNull().default(""),
    actions: text("actions").notNull().default(""),
    result: text("result").notNull().default(""),
    advancement: varchar("advancement", { length: 100 }).notNull().default(""),
    difficulties: text("difficulties").notNull().default(""),
    remaining: text("remaining").notNull().default(""),
    timeSpent: int("time_spent").notNull().default(0),
    nextAction: varchar("next_action", { length: 255 }).notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (t) => [
    index("intervention_reports_ticket").on(t.ticketId),
    index("intervention_reports_agent").on(t.agentId),
  ]
);

export type InterventionReport = typeof interventionReports.$inferSelect;
export type NewInterventionReport = typeof interventionReports.$inferInsert;

// --- e-mails candidats Gmail (staging) ---
export const emailMessages = mysqlTable("email_messages", {
  gmailMessageId: varchar("gmail_message_id", { length: 100 }).primaryKey(),
  gmailThreadId: varchar("gmail_thread_id", { length: 100 }).notNull().default(""),
  subject: text("subject").notNull().default(""),
  sender: varchar("sender", { length: 200 }).notNull().default(""),
  receivedAt: timestamp("received_at"),
  bodySnippet: text("body_snippet").notNull().default(""),
  matchedRule: varchar("matched_rule", { length: 200 }).notNull().default(""),
  status: mysqlEnum("status", EMAIL_STATUSES).notNull().default("pending"),
  ticketId: varchar("ticket_id", { length: 32 }).references(() => tickets.id),
  syncedAt: timestamp("synced_at").notNull().defaultNow(),
});

// --- journal des synchronisations ---
export const syncRuns = mysqlTable("sync_runs", {
  id: int("id").autoincrement().primaryKey(),
  ranAt: timestamp("ran_at").notNull().defaultNow(),
  outcome: mysqlEnum("outcome", SYNC_OUTCOMES).notNull(),
  fetched: int("fetched").notNull().default(0),
  newMessages: int("new_messages").notNull().default(0),
  detail: text("detail").notNull().default(""),
});

// --- jetons OAuth Gmail (ligne unique id=1) ---
export const gmailTokens = mysqlTable("gmail_tokens", {
  id: int("id").primaryKey(), // toujours 1
  accessToken: text("access_token").notNull().default(""),
  refreshToken: text("refresh_token").notNull().default(""),
  expiry: timestamp("expiry"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// --- compteur atomique des numéros de ticket par année ---
export const ticketCounters = mysqlTable("ticket_counters", {
  year: int("year").primaryKey(),
  lastSeq: int("last_seq").notNull().default(0),
});

export type Ticket = typeof tickets.$inferSelect;
export type NewTicket = typeof tickets.$inferInsert;
export type TicketEvent = typeof ticketEvents.$inferSelect;
export type TicketComment = typeof ticketComments.$inferSelect;
export type EmailMessage = typeof emailMessages.$inferSelect;
export type SyncRun = typeof syncRuns.$inferSelect;

export const notifications = mysqlTable(
  'notifications',
  {
    id: int('id').autoincrement().primaryKey(),
    userId: int('user_id').notNull(),
    type: varchar('type', { length: 50 }).notNull(),
    message: text('message').notNull(),
    read: boolean('read').notNull().default(false),
    ticketId: varchar('ticket_id', { length: 32 }).references(() => tickets.id),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => [
    index('notifications_user').on(t.userId),
    index('notifications_read').on(t.read),
  ]
);
export type Notification = typeof notifications.$inferSelect;


export const deadlineRequests = mysqlTable('deadline_requests', { id: int('id').autoincrement().primaryKey(), ticketId: varchar('ticket_id', { length: 32 }).notNull(), requestedBy: int('requested_by').notNull(), newDueDate: date('new_due_date').notNull(), reason: text('reason').notNull().default(''), status: varchar('status', { length: 20 }).notNull().default('pending'), createdAt: timestamp('created_at').notNull().defaultNow() });
export type DeadlineRequest = typeof deadlineRequests.$inferSelect;


export const attachments = mysqlTable('attachments', { id: int('id').autoincrement().primaryKey(), ticketId: varchar('ticket_id', { length: 32 }).notNull(), uploadedBy: int('uploaded_by').notNull(), fileName: varchar('file_name', { length: 255 }).notNull(), url: text('url').notNull(), createdAt: timestamp('created_at').notNull().defaultNow() });
export type Attachment = typeof attachments.$inferSelect;


export const ticketTags = mysqlTable('ticket_tags', { id: int('id').autoincrement().primaryKey(), ticketId: varchar('ticket_id', { length: 32 }).notNull(), tag: varchar('tag', { length: 50 }).notNull() });
export type TicketTag = typeof ticketTags.$inferSelect;


export const ticketDependencies = mysqlTable('ticket_dependencies', { id: int('id').autoincrement().primaryKey(), ticketId: varchar('ticket_id', { length: 32 }).notNull(), dependsOnId: varchar('depends_on_id', { length: 32 }).notNull() });
export type TicketDependency = typeof ticketDependencies.$inferSelect;


export const recurringTasks = mysqlTable('recurring_tasks', { id: int('id').autoincrement().primaryKey(), templateTicketId: varchar('template_ticket_id', { length: 32 }).notNull(), frequency: varchar('frequency', { length: 20 }).notNull(), nextRun: timestamp('next_run').notNull(), active: boolean('active').notNull().default(true) });
export type RecurringTask = typeof recurringTasks.$inferSelect;


export const taskTemplates = mysqlTable('task_templates', { id: int('id').autoincrement().primaryKey(), name: varchar('name', { length: 150 }).notNull(), title: varchar('title', { length: 255 }).notNull(), nature: varchar('nature', { length: 100 }).notNull().default(''), priority: varchar('priority', { length: 20 }).notNull().default('Medium'), createdAt: timestamp('created_at').notNull().defaultNow() });
export type TaskTemplate = typeof taskTemplates.$inferSelect;

