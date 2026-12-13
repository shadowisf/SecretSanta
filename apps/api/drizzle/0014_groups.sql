CREATE TABLE `admins` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`group_id` text NOT NULL,
	`password_key` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`group_id`) REFERENCES `groups`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `admins_password_key_unique` ON `admins` (`password_key`);--> statement-breakpoint
CREATE TABLE `groups` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
DROP INDEX `rounds_one_drawn`;--> statement-breakpoint
-- Added without a default (SQLite can't add a required column to a table with rows), then
-- filled in below; the app always sets it.
ALTER TABLE `rounds` ADD `group_id` text;--> statement-breakpoint
CREATE UNIQUE INDEX `rounds_one_drawn` ON `rounds` (`group_id`,`status`) WHERE status = 'drawn';--> statement-breakpoint
ALTER TABLE `looks` ADD `group_id` text;--> statement-breakpoint
ALTER TABLE `people` ADD `group_id` text;
--> statement-breakpoint
-- Backfill: everyone and everything from before groups belongs to Furchild. (A one-time fill-in,
-- not a default: new people and rounds always get a group chosen for them.)
INSERT OR IGNORE INTO `groups` (`id`, `name`, `created_at`) VALUES ('furchild', 'Furchild', 0);
--> statement-breakpoint
UPDATE `people` SET `group_id` = 'furchild' WHERE `group_id` IS NULL;
--> statement-breakpoint
UPDATE `rounds` SET `group_id` = 'furchild' WHERE `group_id` IS NULL;
--> statement-breakpoint
-- The 21 starting themes stay shared by every group; any theme made since is Furchild's.
UPDATE `looks` SET `group_id` = 'furchild' WHERE `id` NOT IN ('default', 'diy', 'classic', 'winter', 'cozy-night', 'gingerbread', 'candy-cane', 'northern-lights', 'golden', 'ugly-sweater', 'north-pole-post', 'woodland-cabin', 'holiday-market', 'desert-christmas', 'eid-mubarak', 'festival-of-lights', 'lunar-new-year', 'spooky-season', 'sweethearts', 'birthday-bash', 'midnight-countdown');
