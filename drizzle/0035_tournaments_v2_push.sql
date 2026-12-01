CREATE TYPE "public"."rotation_sit_outs" AS ENUM('even', 'random');--> statement-breakpoint
CREATE TYPE "public"."tournament_match_status" AS ENUM('queued', 'called', 'playing', 'entered', 'confirmed');--> statement-breakpoint
CREATE TYPE "public"."tournament_organiser_role" AS ENUM('owner', 'co');--> statement-breakpoint
CREATE TYPE "public"."tournament_planning" AS ENUM('fixed_rounds', 'next_free_mat');--> statement-breakpoint
CREATE TYPE "public"."tournament_rank_by" AS ENUM('wins', 'points');--> statement-breakpoint
CREATE TYPE "public"."tournament_score_entry" AS ENUM('organisers', 'players', 'everyone');--> statement-breakpoint
CREATE TYPE "public"."tournament_shot_logging" AS ENUM('off', 'optional', 'required');--> statement-breakpoint
CREATE TYPE "public"."tournament_team_names" AS ENUM('off', 'organisers', 'teams');--> statement-breakpoint
ALTER TYPE "public"."tournament_bracket" ADD VALUE 'poule';--> statement-breakpoint
ALTER TYPE "public"."tournament_bracket" ADD VALUE 'third_place';--> statement-breakpoint
ALTER TYPE "public"."tournament_format" ADD VALUE 'poules_ko';--> statement-breakpoint
ALTER TYPE "public"."tournament_status" ADD VALUE 'paused';--> statement-breakpoint
CREATE TABLE "push_sent" (
	"key" text PRIMARY KEY NOT NULL,
	"sent_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tournament_break" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tournament_id" uuid NOT NULL,
	"starts_at" timestamp NOT NULL,
	"duration_min" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tournament_follow" (
	"user_id" uuid NOT NULL,
	"entrant_id" uuid NOT NULL,
	"notify" boolean DEFAULT true NOT NULL,
	CONSTRAINT "tournament_follow_user_id_entrant_id_pk" PRIMARY KEY("user_id","entrant_id")
);
--> statement-breakpoint
CREATE TABLE "tournament_match_edit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"match_id" uuid NOT NULL,
	"by" uuid,
	"at" timestamp DEFAULT now() NOT NULL,
	"before" jsonb,
	"after" jsonb
);
--> statement-breakpoint
CREATE TABLE "tournament_organiser" (
	"tournament_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" "tournament_organiser_role" DEFAULT 'co' NOT NULL,
	CONSTRAINT "tournament_organiser_tournament_id_user_id_pk" PRIMARY KEY("tournament_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "tournament_poule" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tournament_id" uuid NOT NULL,
	"label" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "tournament_poule_tournament_id_label_unique" UNIQUE("tournament_id","label")
);
--> statement-breakpoint
CREATE TABLE "user_badge" (
	"user_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"badge_id" text NOT NULL,
	"unlocked_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "user_badge_user_id_group_id_badge_id_pk" PRIMARY KEY("user_id","group_id","badge_id")
);
--> statement-breakpoint
ALTER TABLE "rotation" ALTER COLUMN "tiebreaks" SET DEFAULT 'wins,played,h2h,mama';--> statement-breakpoint
ALTER TABLE "app_push_token" ADD COLUMN "muted" text[] DEFAULT '{crew}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "push_subscription" ADD COLUMN "muted" text[] DEFAULT '{crew}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "rotation" ADD COLUMN "sit_outs" "rotation_sit_outs" DEFAULT 'even' NOT NULL;--> statement-breakpoint
ALTER TABLE "rotation" ADD COLUMN "ended_early_at" timestamp;--> statement-breakpoint
ALTER TABLE "tournament_entrant" ADD COLUMN "name" text;--> statement-breakpoint
ALTER TABLE "tournament_entrant" ADD COLUMN "poule_id" uuid;--> statement-breakpoint
ALTER TABLE "tournament_entrant" ADD COLUMN "sort" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "tournament_match" ADD COLUMN "poule_id" uuid;--> statement-breakpoint
ALTER TABLE "tournament_match" ADD COLUMN "status" "tournament_match_status" DEFAULT 'queued' NOT NULL;--> statement-breakpoint
ALTER TABLE "tournament_match" ADD COLUMN "mat" integer;--> statement-breakpoint
ALTER TABLE "tournament_match" ADD COLUMN "queue_pos" integer;--> statement-breakpoint
ALTER TABLE "tournament_match" ADD COLUMN "called_at" timestamp;--> statement-breakpoint
ALTER TABLE "tournament_match" ADD COLUMN "started_at" timestamp;--> statement-breakpoint
ALTER TABLE "tournament_match" ADD COLUMN "ended_at" timestamp;--> statement-breakpoint
ALTER TABLE "tournament_match" ADD COLUMN "mamas_a" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "tournament_match" ADD COLUMN "mamas_b" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "tournament_match" ADD COLUMN "entered_by" uuid;--> statement-breakpoint
ALTER TABLE "tournament_match" ADD COLUMN "confirmed_by" uuid;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "mats" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "planning" "tournament_planning" DEFAULT 'next_free_mat' NOT NULL;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "poule_count" integer;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "teams_through" integer DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "third_place" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "final_best_of" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "rank_by" "tournament_rank_by" DEFAULT 'wins' NOT NULL;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "points_win" integer DEFAULT 3 NOT NULL;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "points_loss" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "mama_bonus" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "mama_bonus_max" integer DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "tiebreaks" text DEFAULT 'h2h,mamas,played' NOT NULL;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "score_entry" "tournament_score_entry" DEFAULT 'everyone' NOT NULL;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "shot_logging" "tournament_shot_logging" DEFAULT 'optional' NOT NULL;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "team_names" "tournament_team_names" DEFAULT 'organisers' NOT NULL;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "rules" jsonb;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "time_limit_min" integer;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "public_slug" text;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "counts_for_elo" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "tv_rotate_sec" integer DEFAULT 20;--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "paused_at" timestamp;--> statement-breakpoint
ALTER TABLE "tournament_break" ADD CONSTRAINT "tournament_break_tournament_id_tournament_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournament"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tournament_follow" ADD CONSTRAINT "tournament_follow_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tournament_follow" ADD CONSTRAINT "tournament_follow_entrant_id_tournament_entrant_id_fk" FOREIGN KEY ("entrant_id") REFERENCES "public"."tournament_entrant"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tournament_match_edit" ADD CONSTRAINT "tournament_match_edit_match_id_tournament_match_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."tournament_match"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tournament_match_edit" ADD CONSTRAINT "tournament_match_edit_by_user_id_fk" FOREIGN KEY ("by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tournament_organiser" ADD CONSTRAINT "tournament_organiser_tournament_id_tournament_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournament"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tournament_organiser" ADD CONSTRAINT "tournament_organiser_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tournament_poule" ADD CONSTRAINT "tournament_poule_tournament_id_tournament_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournament"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_badge" ADD CONSTRAINT "user_badge_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_badge" ADD CONSTRAINT "user_badge_group_id_group_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."group"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tournament_entrant" ADD CONSTRAINT "tournament_entrant_poule_id_tournament_poule_id_fk" FOREIGN KEY ("poule_id") REFERENCES "public"."tournament_poule"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tournament_match" ADD CONSTRAINT "tournament_match_poule_id_tournament_poule_id_fk" FOREIGN KEY ("poule_id") REFERENCES "public"."tournament_poule"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tournament_match" ADD CONSTRAINT "tournament_match_entered_by_user_id_fk" FOREIGN KEY ("entered_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tournament_match" ADD CONSTRAINT "tournament_match_confirmed_by_user_id_fk" FOREIGN KEY ("confirmed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tournament" ADD CONSTRAINT "tournament_public_slug_unique" UNIQUE("public_slug");