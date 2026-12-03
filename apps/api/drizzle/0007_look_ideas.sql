ALTER TABLE `looks` ADD `ideas_title` text DEFAULT 'Gift ideas' NOT NULL;--> statement-breakpoint
ALTER TABLE `looks` ADD `ideas_intro` text DEFAULT 'A few ideas to get you started:' NOT NULL;--> statement-breakpoint
ALTER TABLE `looks` ADD `ideas` text DEFAULT '[]' NOT NULL;
--> statement-breakpoint
-- Each starting theme gets gift ideas that fit it (only DIY with Love is about making things).
UPDATE `looks` SET `ideas_title` = 'Gift ideas', `ideas_intro` = 'A few ideas to get you started:', `ideas` = '["Favorite snacks bundle", "Cozy pair of socks", "Scented candle", "Little desk plant", "Fancy hot chocolate", "Notebook and a nice pen", "Mini puzzle or card game", "Hand cream and lip balm", "Coffee or tea sampler", "Cute keychain"]' WHERE `id` = 'default';
--> statement-breakpoint
UPDATE `looks` SET `ideas_title` = 'Make it by hand', `ideas_intro` = 'A few DIY ideas to get you started:', `ideas` = '["Hand-painted mug", "Knitted coaster set", "Pressed-flower bookmark", "Homemade candle", "Photo zine of the office", "Embroidered keychain", "Jar of homemade cookies", "Hand-bound mini notebook"]' WHERE `id` = 'diy';
--> statement-breakpoint
UPDATE `looks` SET `ideas_title` = 'Classic Christmas', `ideas_intro` = 'Timeless picks for the season:', `ideas` = '["Christmas tree ornament", "Box of chocolates", "Holiday mug", "Candy canes and cocoa", "Christmas crackers", "Festive socks", "Mini nutcracker", "Pine-scented candle", "Gingerbread cookies", "Christmas card with a treat"]' WHERE `id` = 'classic';
--> statement-breakpoint
UPDATE `looks` SET `ideas_title` = 'Stay warm', `ideas_intro` = 'Cozy picks for chilly days:', `ideas` = '["Fuzzy socks", "Hot chocolate sachets", "Lip balm", "Rich hand cream", "Herbal tea sampler", "Reusable hand warmer", "Snowflake mug", "Bag of marshmallows", "Snow globe keychain"]' WHERE `id` = 'winter';
--> statement-breakpoint
UPDATE `looks` SET `ideas_title` = 'A cozy night in', `ideas_intro` = 'For a slow, snug evening:', `ideas` = '["Scented candle", "Herbal tea", "Fuzzy socks", "Sheet face masks", "Movie-night snacks", "Bath salts", "Sleep mask", "Hot cocoa mix", "Mini jigsaw puzzle"]' WHERE `id` = 'cozy-night';
--> statement-breakpoint
UPDATE `looks` SET `ideas_title` = 'Something sweet', `ideas_intro` = 'Treats fresh from the bakery:', `ideas` = '["Gingerbread cookies", "Cookie decorating kit", "Festive cookie cutters", "Holiday sprinkles", "Hot chocolate bomb", "Gingerbread-scented candle", "Baking spice blend", "Mini cupcake liners set"]' WHERE `id` = 'gingerbread';
--> statement-breakpoint
UPDATE `looks` SET `ideas_title` = 'Sweet treats', `ideas_intro` = 'Ideas from the candy shop:', `ideas` = '["Candy canes", "Jar of mixed sweets", "Peppermint bark", "Bag of gummy bears", "Lollipop bouquet", "Chocolate coins", "Peppermint lip balm", "Candy-striped socks", "Sour candy mix"]' WHERE `id` = 'candy-cane';
--> statement-breakpoint
UPDATE `looks` SET `ideas_title` = 'Little lights', `ideas_intro` = 'Gifts that glow:', `ideas` = '["Fairy lights", "LED tea lights", "Glow-in-the-dark stars", "Mini night light", "Clip-on reading light", "Galaxy sticker sheet", "Glow sticks", "Mini moon lamp"]' WHERE `id` = 'northern-lights';
--> statement-breakpoint
UPDATE `looks` SET `ideas_title` = 'A touch of gold', `ideas_intro` = 'Small luxuries that shine:', `ideas` = '["Gold-foil chocolates", "Luxe hand cream", "Golden keychain", "Gold-edged notebook", "Gold hair clips", "Candle in a gold tin", "Fancy loose-leaf tea", "Gold gel pen set", "Shimmery nail polish"]' WHERE `id` = 'golden';
