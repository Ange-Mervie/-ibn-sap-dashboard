// src/lib/notifications.ts
import { db } from "@/db";
import { notifications, users } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { isGmailConfigured, getGmailTokens } from "./gmail/sync";
import { sendGmailEmail } from "./gmail/client";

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
    .select({ email: users.email, name: users.name, active: users.active })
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