-- Extend existing tenant memberships without changing CUSTOMER/STAFF records.
ALTER TYPE "membership_type" RENAME TO "membership_role";
ALTER TYPE "membership_role" ADD VALUE 'OWNER';
ALTER TYPE "membership_role" ADD VALUE 'MANAGER';
ALTER TABLE "tenant_memberships" RENAME COLUMN "type" TO "role";

CREATE TYPE "membership_audit_event_type" AS ENUM (
    'MEMBERSHIP_ACTIVATED',
    'MEMBERSHIP_DEACTIVATED',
    'MEMBERSHIP_ROLE_CHANGED'
);

CREATE TABLE "membership_audit_events" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "target_user_id" UUID NOT NULL,
    "event_type" "membership_audit_event_type" NOT NULL,
    "previous_role" "membership_role" NOT NULL,
    "new_role" "membership_role" NOT NULL,
    "previous_active" BOOLEAN NOT NULL,
    "new_active" BOOLEAN NOT NULL,
    "correlation_id" UUID NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "membership_audit_events_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "membership_audit_events_transition_check" CHECK (
        ("event_type" = 'MEMBERSHIP_ACTIVATED' AND NOT "previous_active" AND "new_active" AND "previous_role" = "new_role")
        OR ("event_type" = 'MEMBERSHIP_DEACTIVATED' AND "previous_active" AND NOT "new_active" AND "previous_role" = "new_role")
        OR ("event_type" = 'MEMBERSHIP_ROLE_CHANGED' AND "previous_role" <> "new_role" AND "previous_active" = "new_active")
    ),
    CONSTRAINT "membership_audit_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "membership_audit_events_tenant_id_actor_user_id_fkey" FOREIGN KEY ("tenant_id", "actor_user_id") REFERENCES "tenant_memberships"("tenant_id", "user_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "membership_audit_events_tenant_id_target_user_id_fkey" FOREIGN KEY ("tenant_id", "target_user_id") REFERENCES "tenant_memberships"("tenant_id", "user_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "membership_audit_events_tenant_id_target_user_id_occurred_a_idx"
    ON "membership_audit_events"("tenant_id", "target_user_id", "occurred_at");
CREATE INDEX "membership_audit_events_tenant_id_actor_user_id_occurred_at_idx"
    ON "membership_audit_events"("tenant_id", "actor_user_id", "occurred_at");

CREATE FUNCTION prevent_membership_audit_event_mutation() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'membership audit events are append-only' USING ERRCODE = 'check_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "membership_audit_events_append_only"
BEFORE UPDATE OR DELETE ON "membership_audit_events"
FOR EACH ROW EXECUTE FUNCTION prevent_membership_audit_event_mutation();

CREATE TRIGGER "membership_audit_events_no_truncate"
BEFORE TRUNCATE ON "membership_audit_events"
FOR EACH STATEMENT EXECUTE FUNCTION prevent_membership_audit_event_mutation();
