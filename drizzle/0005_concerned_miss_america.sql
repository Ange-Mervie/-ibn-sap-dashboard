CREATE TABLE `attachments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ticket_id` varchar(32) NOT NULL,
	`uploaded_by` int NOT NULL,
	`file_name` varchar(255) NOT NULL,
	`url` text NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `attachments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deadline_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ticket_id` varchar(32) NOT NULL,
	`requested_by` int NOT NULL,
	`new_due_date` date NOT NULL,
	`reason` text NOT NULL DEFAULT (''),
	`status` varchar(20) NOT NULL DEFAULT 'pending',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `deadline_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_id` int NOT NULL,
	`type` varchar(50) NOT NULL,
	`message` text NOT NULL,
	`read` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `recurring_tasks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`template_ticket_id` varchar(32) NOT NULL,
	`frequency` varchar(20) NOT NULL,
	`next_run` timestamp NOT NULL,
	`active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `recurring_tasks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `task_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(150) NOT NULL,
	`title` varchar(255) NOT NULL,
	`nature` varchar(100) NOT NULL DEFAULT '',
	`priority` varchar(20) NOT NULL DEFAULT 'Medium',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `task_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ticket_dependencies` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ticket_id` varchar(32) NOT NULL,
	`depends_on_id` varchar(32) NOT NULL,
	CONSTRAINT `ticket_dependencies_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ticket_tags` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ticket_id` varchar(32) NOT NULL,
	`tag` varchar(50) NOT NULL,
	CONSTRAINT `ticket_tags_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` enum('admin','consultant','manager') NOT NULL DEFAULT 'consultant';--> statement-breakpoint
ALTER TABLE `tickets` ADD `created_by` varchar(100) DEFAULT '' NOT NULL;