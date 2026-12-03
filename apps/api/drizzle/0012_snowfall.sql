-- "Falling snow" is a new touch: on for the Christmas themes, off for everything else. Only adds
-- the new setting; nothing else about any theme changes.
UPDATE `looks` SET `touches` = json_set(`touches`, '$.snow', json('true')) WHERE `id` IN ('diy', 'classic', 'winter', 'cozy-night', 'gingerbread', 'candy-cane', 'northern-lights', 'golden', 'ugly-sweater', 'north-pole-post', 'woodland-cabin', 'holiday-market') AND json_extract(`touches`, '$.snow') IS NULL;
--> statement-breakpoint
UPDATE `looks` SET `touches` = json_set(`touches`, '$.snow', json('false')) WHERE json_extract(`touches`, '$.snow') IS NULL;
