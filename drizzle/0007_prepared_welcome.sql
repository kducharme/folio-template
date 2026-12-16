ALTER TABLE "invites" ADD COLUMN "prepared_welcome" jsonb;--> statement-breakpoint
ALTER TABLE "invites" ADD COLUMN "prepared_at" timestamp with time zone;