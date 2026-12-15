ALTER TABLE "players" ADD COLUMN "appearance" jsonb DEFAULT '{"gender":"unspecified","skinTone":"warm","eyeColor":"brown","hairStyle":"short","hairColor":"darkBrown","headwear":"none","glasses":"none","topStyle":"workShirt","topColor":"green","bottomStyle":"trousers","bottomColor":"brown","shoeStyle":"boots","shoeColor":"brown"}'::jsonb NOT NULL;--> statement-breakpoint
UPDATE "players" SET "appearance" = jsonb_build_object(
  'gender', CASE "presentation" WHEN 'masculine' THEN 'male' WHEN 'feminine' THEN 'female' ELSE 'unspecified' END,
  'skinTone', 'warm',
  'eyeColor', 'brown',
  'hairStyle', 'short',
  'hairColor', 'darkBrown',
  'headwear', 'none',
  'glasses', 'none',
  'topStyle', CASE "outfit" WHEN 'marketday' THEN 'blouse' WHEN 'traveler' THEN 'tunic' ELSE 'workShirt' END,
  'topColor', CASE "outfit" WHEN 'marketday' THEN 'rose' WHEN 'traveler' THEN 'blue' ELSE 'green' END,
  'bottomStyle', CASE "outfit" WHEN 'marketday' THEN 'skirt' ELSE 'trousers' END,
  'bottomColor', 'brown',
  'shoeStyle', CASE "outfit" WHEN 'marketday' THEN 'shoes' ELSE 'boots' END,
  'shoeColor', CASE "outfit" WHEN 'traveler' THEN 'black' ELSE 'brown' END
);--> statement-breakpoint
ALTER TABLE "players" DROP CONSTRAINT "players_presentation_valid";--> statement-breakpoint
ALTER TABLE "players" DROP CONSTRAINT "players_outfit_valid";--> statement-breakpoint
ALTER TABLE "players" DROP COLUMN "presentation";--> statement-breakpoint
ALTER TABLE "players" DROP COLUMN "outfit";--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_appearance_valid" CHECK (
  jsonb_typeof("players"."appearance") = 'object'
  AND "players"."appearance" ?& ARRAY['gender', 'skinTone', 'eyeColor', 'hairStyle', 'hairColor', 'headwear', 'glasses', 'topStyle', 'topColor', 'bottomStyle', 'bottomColor', 'shoeStyle', 'shoeColor']
  AND "players"."appearance"->>'gender' IN ('male', 'female', 'unspecified')
  AND "players"."appearance"->>'skinTone' IN ('porcelain', 'fair', 'warm', 'tan', 'brown', 'deep')
  AND "players"."appearance"->>'eyeColor' IN ('brown', 'hazel', 'green', 'blue', 'gray', 'violet')
  AND "players"."appearance"->>'hairStyle' IN ('short', 'bob', 'long', 'curly', 'ponytail', 'braid')
  AND "players"."appearance"->>'hairColor' IN ('black', 'darkBrown', 'brown', 'auburn', 'blonde', 'silver', 'blue', 'pink')
  AND "players"."appearance"->>'headwear' IN ('none', 'strawHat', 'beret', 'bonnet', 'beanie', 'flowerCrown')
  AND "players"."appearance"->>'glasses' IN ('none', 'round', 'square', 'thin')
  AND "players"."appearance"->>'topStyle' IN ('workShirt', 'blouse', 'tunic', 'overalls', 'vest', 'sweater')
  AND "players"."appearance"->>'topColor' IN ('cream', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'rose')
  AND "players"."appearance"->>'bottomStyle' IN ('trousers', 'shorts', 'skirt')
  AND "players"."appearance"->>'bottomColor' IN ('cream', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'rose')
  AND "players"."appearance"->>'shoeStyle' IN ('boots', 'shoes', 'sandals', 'sneakers')
  AND "players"."appearance"->>'shoeColor' IN ('brown', 'black', 'cream', 'red', 'green', 'blue')
);--> statement-breakpoint