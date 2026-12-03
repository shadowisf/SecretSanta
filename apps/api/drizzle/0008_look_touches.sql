ALTER TABLE `looks` ADD `touches` text DEFAULT '{"tilt":true,"giftTilt":true,"tape":true,"seam":true,"dashed":true}' NOT NULL;--> statement-breakpoint
-- Themes that had "handmade touches" off get every touch off; the rest keep them all.
UPDATE `looks` SET `touches` = '{"tilt":false,"giftTilt":false,"tape":false,"seam":false,"dashed":false}' WHERE `handmade` = 0;
--> statement-breakpoint
UPDATE `looks` SET `name` = 'DIY with Love (Christmas)' WHERE `id` = 'diy' AND `name` = 'DIY with Love';
