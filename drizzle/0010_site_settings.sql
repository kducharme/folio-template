CREATE TABLE "site_settings" (
	"id" text PRIMARY KEY DEFAULT 'owner' NOT NULL,
	"portfolio_password_hash" text,
	"admin_password_hash" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
