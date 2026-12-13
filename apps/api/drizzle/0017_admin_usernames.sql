PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_admins` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`username` text NOT NULL,
	`group_id` text NOT NULL,
	`password_hash` text,
	`password_salt` text,
	`password_key` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`group_id`) REFERENCES `groups`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
-- Existing admins get a username made from their name ("Mia" -> "mia"; "santa" is reserved for
-- the Super Admin), and keep their old password hash so they can still sign in; it's replaced by
-- the new salted hash the first time they do.
INSERT INTO `__new_admins`("id", "name", "username", "group_id", "password_hash", "password_salt", "password_key", "created_at")
SELECT "id", "name",
  CASE WHEN lower(replace(trim("name"), ' ', '')) IN ('', 'santa')
    THEN lower(replace(trim("name"), ' ', '')) || 'admin'
    ELSE lower(replace(trim("name"), ' ', '')) END,
  "group_id", NULL, NULL, "password_key", "created_at" FROM `admins`;--> statement-breakpoint
DROP TABLE `admins`;--> statement-breakpoint
ALTER TABLE `__new_admins` RENAME TO `admins`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `admins_username_unique` ON `admins` (`username`);