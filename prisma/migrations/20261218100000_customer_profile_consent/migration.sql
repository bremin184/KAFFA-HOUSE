CREATE TYPE "consent_purpose" AS ENUM ('MARKETING_COMMUNICATIONS');
CREATE TYPE "consent_channel" AS ENUM ('EMAIL', 'SMS', 'WHATSAPP');

CREATE TABLE "customer_profiles" (
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "display_name" VARCHAR(80),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "customer_profiles_pkey" PRIMARY KEY ("tenant_id", "user_id"),
    CONSTRAINT "customer_profiles_tenant_id_user_id_fkey" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "tenant_memberships"("tenant_id", "user_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "customer_profiles_display_name_check" CHECK ("display_name" IS NULL OR length(btrim("display_name")) BETWEEN 1 AND 80)
);

CREATE TABLE "customer_consent_events" (
    "sequence" BIGSERIAL NOT NULL,
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "purpose" "consent_purpose" NOT NULL,
    "channel" "consent_channel" NOT NULL,
    "granted" BOOLEAN NOT NULL,
    "policy_version" VARCHAR(64) NOT NULL,
    "recorded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "customer_consent_events_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "customer_consent_events_sequence_key" UNIQUE ("sequence"),
    CONSTRAINT "customer_consent_events_tenant_id_user_id_fkey" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "tenant_memberships"("tenant_id", "user_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "customer_consent_events_policy_version_check" CHECK (length(btrim("policy_version")) BETWEEN 1 AND 64)
);

CREATE INDEX "customer_consent_events_tenant_id_user_id_purpose_channel_sequence_idx" ON "customer_consent_events"("tenant_id", "user_id", "purpose", "channel", "sequence");

CREATE FUNCTION prevent_customer_consent_event_mutation() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'customer consent events are append-only' USING ERRCODE = 'check_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "customer_consent_events_append_only"
BEFORE UPDATE OR DELETE ON "customer_consent_events"
FOR EACH ROW EXECUTE FUNCTION prevent_customer_consent_event_mutation();
