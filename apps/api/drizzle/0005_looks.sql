CREATE TABLE `looks` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`blurb` text DEFAULT '' NOT NULL,
	`colors` text NOT NULL,
	`heading_font` text NOT NULL,
	`body_font` text NOT NULL,
	`object` text NOT NULL,
	`patterns` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `looks` (`id`, `name`, `blurb`, `colors`, `heading_font`, `body_font`, `object`, `patterns`, `created_at`) VALUES ('default', 'Default', 'Clean and neutral: warm white, festive red and green.', '{"page":"#f4f1ec","card":"#ffffff","primary":"#d0393f","secondary":"#1f6f50","highlight":"#f2b33d","text":"#24211e"}', 'nunito', 'nunito', 'parcel', 'mixed', 0);
--> statement-breakpoint
INSERT INTO `looks` (`id`, `name`, `blurb`, `colors`, `heading_font`, `body_font`, `object`, `patterns`, `created_at`) VALUES ('diy', 'DIY with Love', 'Kraft paper, berry red, pine green and mustard.', '{"page":"#d9b98c","card":"#fdf6ec","primary":"#c8414b","secondary":"#2f5d50","highlight":"#e2a73b","text":"#3b2f2a"}', 'caveat', 'nunito', 'parcel', 'craft', 1);
--> statement-breakpoint
INSERT INTO `looks` (`id`, `name`, `blurb`, `colors`, `heading_font`, `body_font`, `object`, `patterns`, `created_at`) VALUES ('classic', 'Classic Christmas', 'Deep red and evergreen on warm parchment, with gold.', '{"page":"#efe3cf","card":"#fffaf1","primary":"#b3122a","secondary":"#145a3a","highlight":"#c9a227","text":"#2b1d16"}', 'mountains', 'lora', 'bag', 'plaid', 2);
--> statement-breakpoint
INSERT INTO `looks` (`id`, `name`, `blurb`, `colors`, `heading_font`, `body_font`, `object`, `patterns`, `created_at`) VALUES ('winter', 'Winter Wonderland', 'Icy blues and silver on snowy white.', '{"page":"#dce9f2","card":"#f8fbfd","primary":"#2f6db3","secondary":"#4f7c8a","highlight":"#9fb6c8","text":"#1f2d3a"}', 'dancing', 'quicksand', 'snowy-tin', 'snow', 3);
--> statement-breakpoint
INSERT INTO `looks` (`id`, `name`, `blurb`, `colors`, `heading_font`, `body_font`, `object`, `patterns`, `created_at`) VALUES ('cozy-night', 'Cozy Night', 'Dark: midnight navy, cranberry and candlelight gold.', '{"page":"#151b2e","card":"#1f2740","primary":"#d9566e","secondary":"#3c8c78","highlight":"#f0b54a","text":"#f3e9d6"}', 'kalam', 'nunito', 'tin', 'plaid', 4);
--> statement-breakpoint
INSERT INTO `looks` (`id`, `name`, `blurb`, `colors`, `heading_font`, `body_font`, `object`, `patterns`, `created_at`) VALUES ('gingerbread', 'Gingerbread House', 'Baked brown with icing white, candy pink and gumdrop green.', '{"page":"#c98d5a","card":"#fff6ea","primary":"#d24e6e","secondary":"#6b8f3a","highlight":"#f2c14e","text":"#3a2416"}', 'sniglet', 'baloo', 'house', 'icing', 5);
--> statement-breakpoint
INSERT INTO `looks` (`id`, `name`, `blurb`, `colors`, `heading_font`, `body_font`, `object`, `patterns`, `created_at`) VALUES ('candy-cane', 'Candy Cane', 'Peppermint pink and white, bright red and mint.', '{"page":"#fbe9ec","card":"#ffffff","primary":"#d7263d","secondary":"#2a9d8f","highlight":"#f4a261","text":"#2d1b1f"}', 'fredoka', 'fredoka', 'jar', 'candy', 6);
--> statement-breakpoint
INSERT INTO `looks` (`id`, `name`, `blurb`, `colors`, `heading_font`, `body_font`, `object`, `patterns`, `created_at`) VALUES ('northern-lights', 'Northern Lights', 'Dark: deep arctic teal with violet and aurora green.', '{"page":"#0e1f2b","card":"#16303f","primary":"#7b5cd6","secondary":"#1f8f72","highlight":"#7fd6e8","text":"#e6f4f1"}', 'comfortaa', 'quicksand', 'lantern', 'aurora', 7);
--> statement-breakpoint
INSERT INTO `looks` (`id`, `name`, `blurb`, `colors`, `heading_font`, `body_font`, `object`, `patterns`, `created_at`) VALUES ('golden', 'Golden Glow', 'Champagne and ivory with warm gold and olive.', '{"page":"#f3e6c8","card":"#fffdf6","primary":"#b07d2c","secondary":"#5e6b3d","highlight":"#d4af37","text":"#33291a"}', 'playfair', 'lora', 'chest', 'elegant', 8);
