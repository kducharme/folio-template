CREATE TABLE "visitor_contexts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invite_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"inputs" jsonb NOT NULL,
	"research" jsonb,
	"doc" jsonb,
	"quality" jsonb,
	"cost" jsonb,
	"run_id" text,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"approved_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "invites" ADD COLUMN "job_posting_url" text;--> statement-breakpoint
ALTER TABLE "invites" ADD COLUMN "company_url" text;--> statement-breakpoint
ALTER TABLE "invites" ADD COLUMN "interviewers" jsonb;--> statement-breakpoint
ALTER TABLE "visitor_contexts" ADD CONSTRAINT "visitor_contexts_invite_id_invites_id_fk" FOREIGN KEY ("invite_id") REFERENCES "public"."invites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "visitor_contexts_invite_idx" ON "visitor_contexts" USING btree ("invite_id","version");