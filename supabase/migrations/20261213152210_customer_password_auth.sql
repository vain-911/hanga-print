-- Add password and recovery credentials without changing customer IDs or existing order ownership.
CREATE TABLE "customer_auth_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"attempts" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);


ALTER TABLE "customers" ADD COLUMN "password_hash" text;

ALTER TABLE "customers" ADD COLUMN "recovery_digest" text;

ALTER TABLE "customers" ADD COLUMN "session_version" integer DEFAULT 0 NOT NULL;

ALTER TABLE "otp_codes" ADD COLUMN "purpose" text;

CREATE INDEX "order_items_design_idx" ON "order_items" USING btree ("design_id");
ALTER TABLE public.customer_auth_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.customer_auth_limits FROM PUBLIC, anon, authenticated;
