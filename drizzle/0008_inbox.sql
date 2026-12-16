CREATE TABLE "inbox_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visitor_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"preview" text NOT NULL,
	"kind" text DEFAULT 'default' NOT NULL,
	"status" text DEFAULT 'unread' NOT NULL,
	"position" integer NOT NULL,
	"reason" text,
	"source" text DEFAULT 'default' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"opened_at" timestamp with time zone,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "chat_threads" ADD COLUMN "inbox_item_id" uuid;--> statement-breakpoint
ALTER TABLE "invites" ADD COLUMN "demo" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "visitors" ADD COLUMN "inbox_zero_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "inbox_items" ADD CONSTRAINT "inbox_items_visitor_id_visitors_id_fk" FOREIGN KEY ("visitor_id") REFERENCES "public"."visitors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "inbox_items_visitor_slug_idx" ON "inbox_items" USING btree ("visitor_id","slug");--> statement-breakpoint
CREATE INDEX "inbox_items_visitor_idx" ON "inbox_items" USING btree ("visitor_id","position");--> statement-breakpoint
ALTER TABLE "chat_threads" ADD CONSTRAINT "chat_threads_inbox_item_id_inbox_items_id_fk" FOREIGN KEY ("inbox_item_id") REFERENCES "public"."inbox_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_threads" ADD CONSTRAINT "chat_threads_inbox_item_id_unique" UNIQUE("inbox_item_id");