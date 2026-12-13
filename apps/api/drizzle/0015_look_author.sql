-- Added without a default, then filled in: every theme so far was made by Santa (the Super
-- Admin). New themes always get their author set by the app.
ALTER TABLE `looks` ADD `author` text;
--> statement-breakpoint
UPDATE `looks` SET `author` = 'Santa' WHERE `author` IS NULL;