CREATE TABLE `rsvps` (
	`round_id` text NOT NULL,
	`person_id` text NOT NULL,
	`joining` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`round_id`, `person_id`),
	FOREIGN KEY (`round_id`) REFERENCES `rounds`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `rsvps_person` ON `rsvps` (`person_id`);--> statement-breakpoint
ALTER TABLE `rounds` ADD `draw_date` text;