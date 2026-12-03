ALTER TABLE `looks` ADD `card` text DEFAULT 'tag' NOT NULL;--> statement-breakpoint
ALTER TABLE `looks` ADD `bullet` text DEFAULT 'button' NOT NULL;--> statement-breakpoint
ALTER TABLE `looks` ADD `handmade` integer DEFAULT true NOT NULL;
--> statement-breakpoint
-- The cleaner looks sit straight with plain edges; the crafty ones keep their handmade touches.
UPDATE `looks` SET `handmade` = false WHERE `id` IN ('default', 'classic', 'winter', 'northern-lights', 'golden');
--> statement-breakpoint
UPDATE `looks` SET `card` = 'card' WHERE `id` = 'default';
--> statement-breakpoint
UPDATE `looks` SET `card` = 'postcard' WHERE `id` = 'classic';
--> statement-breakpoint
UPDATE `looks` SET `card` = 'frosted' WHERE `id` IN ('winter', 'northern-lights');
--> statement-breakpoint
UPDATE `looks` SET `card` = 'letter' WHERE `id` = 'cozy-night';
--> statement-breakpoint
UPDATE `looks` SET `card` = 'cookie' WHERE `id` = 'gingerbread';
--> statement-breakpoint
UPDATE `looks` SET `card` = 'ticket' WHERE `id` = 'candy-cane';
--> statement-breakpoint
UPDATE `looks` SET `card` = 'ornament' WHERE `id` = 'golden';
--> statement-breakpoint
UPDATE `looks` SET `bullet` = 'dot' WHERE `id` = 'default';
--> statement-breakpoint
UPDATE `looks` SET `bullet` = 'star' WHERE `id` IN ('classic', 'northern-lights');
--> statement-breakpoint
UPDATE `looks` SET `bullet` = 'snowflake' WHERE `id` = 'winter';
--> statement-breakpoint
UPDATE `looks` SET `bullet` = 'heart' WHERE `id` = 'cozy-night';
--> statement-breakpoint
UPDATE `looks` SET `bullet` = 'peppermint' WHERE `id` = 'candy-cane';
--> statement-breakpoint
UPDATE `looks` SET `bullet` = 'gem' WHERE `id` = 'golden';
