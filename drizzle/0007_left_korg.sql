CREATE TABLE `ticket_assignees` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ticket_id` varchar(32) NOT NULL,
	`consultant_email` varchar(150) NOT NULL,
	`assigned_by` varchar(150) NOT NULL,
	`assigned_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ticket_assignees_id` PRIMARY KEY(`id`),
	CONSTRAINT `ticket_assignees_unique` UNIQUE(`ticket_id`,`consultant_email`)
);
--> statement-breakpoint
ALTER TABLE `tickets` ADD `title` varchar(255) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `tickets` ADD `assigned_by` varchar(100) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `tickets` ADD `assigned_at` timestamp;--> statement-breakpoint
ALTER TABLE `tickets` ADD `instructions` text DEFAULT ('') NOT NULL;--> statement-breakpoint
ALTER TABLE `tickets` ADD `deadline` date;--> statement-breakpoint
ALTER TABLE `ticket_assignees` ADD CONSTRAINT `ticket_assignees_ticket_id_tickets_id_fk` FOREIGN KEY (`ticket_id`) REFERENCES `tickets`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ticket_assignees` ADD CONSTRAINT `ticket_assignees_consultant_email_users_email_fk` FOREIGN KEY (`consultant_email`) REFERENCES `users`(`email`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `ticket_assignees_ticket` ON `ticket_assignees` (`ticket_id`);--> statement-breakpoint
CREATE INDEX `ticket_assignees_consultant` ON `ticket_assignees` (`consultant_email`);--> statement-breakpoint
CREATE INDEX `notifications_user` ON `notifications` (`user_id`);--> statement-breakpoint
CREATE INDEX `notifications_read` ON `notifications` (`read`);--> statement-breakpoint
CREATE INDEX `tickets_assignee` ON `tickets` (`assignee`);--> statement-breakpoint
CREATE INDEX `tickets_created_by` ON `tickets` (`created_by`);