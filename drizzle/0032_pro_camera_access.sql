ALTER TABLE "user" ADD COLUMN "camera_access" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "group" ADD COLUMN "pro_source" text;--> statement-breakpoint
ALTER TABLE "group" ADD COLUMN "stripe_customer_id" text;--> statement-breakpoint
ALTER TABLE "group" ADD COLUMN "stripe_subscription_id" text;--> statement-breakpoint
UPDATE "group" SET "pro_until" = '2027-03-01 00:00:00', "pro_source" = 'founding' WHERE "plan" = 'founding';