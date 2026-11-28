CREATE TYPE "public"."crew_role" AS ENUM('admin', 'member');--> statement-breakpoint
ALTER TABLE "group_member" ADD COLUMN "role" "crew_role" DEFAULT 'member' NOT NULL;--> statement-breakpoint
UPDATE "group_member" SET "role" = 'admin' FROM "group" WHERE "group"."id" = "group_member"."group_id" AND "group"."created_by" = "group_member"."user_id";