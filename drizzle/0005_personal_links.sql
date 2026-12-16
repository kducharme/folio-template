ALTER TABLE "invites" ADD COLUMN "role" text;--> statement-breakpoint
ALTER TABLE "invites" ADD COLUMN "slug" text;--> statement-breakpoint
ALTER TABLE "invites" ADD COLUMN "teaser" jsonb;--> statement-breakpoint
ALTER TABLE "invites" ADD COLUMN "link_opens" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "invites" ADD COLUMN "link_opened_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "invites" ADD CONSTRAINT "invites_slug_unique" UNIQUE("slug");