CREATE TYPE "staff_invitation_status" AS ENUM (
    'PENDING_DELIVERY',
    'DELIVERED',
    'REVOKED',
    'EXPIRED',
    'DELIVERY_FAILED',
    'SUPERSEDED',
    'ACCEPTED'
);

CREATE TYPE "staff_invitation_audit_event_type" AS ENUM (
    'INVITATION_CREATED',
    'INVITATION_DELIVERED',
    'INVITATION_DELIVERY_FAILED',
    'INVITATION_RESENT',
    'INVITATION_REVOKED',
    'INVITATION_EXPIRED',
    'INVITATION_ACCEPTED'
);

CREATE TYPE "invitation_audit_actor_type" AS ENUM ('USER', 'SYSTEM');

CREATE TABLE "staff_invitations" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "normalized_email" VARCHAR(320) NOT NULL,
    "role" "membership_role" NOT NULL,
    "token_digest" CHAR(64) NOT NULL,
    "status" "staff_invitation_status" NOT NULL DEFAULT 'PENDING_DELIVERY',
    "invited_by_user_id" UUID NOT NULL,
    "issued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "delivered_at" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),
    "expired_at" TIMESTAMPTZ(3),
    "delivery_failed_at" TIMESTAMPTZ(3),
    "superseded_at" TIMESTAMPTZ(3),
    "accepted_at" TIMESTAMPTZ(3),
    "accepted_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "staff_invitations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "staff_invitations_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "staff_invitations_email_normalized_check" CHECK (
        "normalized_email" = lower(btrim("normalized_email"))
        AND length("normalized_email") BETWEEN 3 AND 320
        AND "normalized_email" ~ '^[^[:space:]@]+@[^[:space:]@]+$'
    ),
    CONSTRAINT "staff_invitations_role_check" CHECK ("role" IN ('MANAGER', 'STAFF')),
    CONSTRAINT "staff_invitations_digest_check" CHECK ("token_digest" ~ '^[a-f0-9]{64}$'),
    CONSTRAINT "staff_invitations_expiry_check" CHECK ("expires_at" > "issued_at"),
    CONSTRAINT "staff_invitations_terminal_state_check" CHECK (
        ("status" = 'PENDING_DELIVERY' AND "delivered_at" IS NULL AND "revoked_at" IS NULL AND "expired_at" IS NULL AND "delivery_failed_at" IS NULL AND "superseded_at" IS NULL AND "accepted_at" IS NULL AND "accepted_user_id" IS NULL)
        OR ("status" = 'DELIVERED' AND "delivered_at" IS NOT NULL AND "revoked_at" IS NULL AND "expired_at" IS NULL AND "delivery_failed_at" IS NULL AND "superseded_at" IS NULL AND "accepted_at" IS NULL AND "accepted_user_id" IS NULL)
        OR ("status" = 'REVOKED' AND "revoked_at" IS NOT NULL AND "expired_at" IS NULL AND "delivery_failed_at" IS NULL AND "superseded_at" IS NULL AND "accepted_at" IS NULL AND "accepted_user_id" IS NULL)
        OR ("status" = 'EXPIRED' AND "expired_at" IS NOT NULL AND "revoked_at" IS NULL AND "delivery_failed_at" IS NULL AND "superseded_at" IS NULL AND "accepted_at" IS NULL AND "accepted_user_id" IS NULL)
        OR ("status" = 'DELIVERY_FAILED' AND "delivery_failed_at" IS NOT NULL AND "revoked_at" IS NULL AND "expired_at" IS NULL AND "superseded_at" IS NULL AND "accepted_at" IS NULL AND "accepted_user_id" IS NULL)
        OR ("status" = 'SUPERSEDED' AND "superseded_at" IS NOT NULL AND "revoked_at" IS NULL AND "expired_at" IS NULL AND "delivery_failed_at" IS NULL AND "accepted_at" IS NULL AND "accepted_user_id" IS NULL)
        OR ("status" = 'ACCEPTED' AND "delivered_at" IS NOT NULL AND "accepted_at" IS NOT NULL AND "accepted_user_id" IS NOT NULL AND "revoked_at" IS NULL AND "expired_at" IS NULL AND "delivery_failed_at" IS NULL AND "superseded_at" IS NULL)
    ),
    CONSTRAINT "staff_invitations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "staff_invitations_tenant_id_invited_by_user_id_fkey" FOREIGN KEY ("tenant_id", "invited_by_user_id") REFERENCES "tenant_memberships"("tenant_id", "user_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "staff_invitations_tenant_id_accepted_user_id_fkey" FOREIGN KEY ("tenant_id", "accepted_user_id") REFERENCES "tenant_memberships"("tenant_id", "user_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "staff_invitations_token_digest_key" ON "staff_invitations"("token_digest");
CREATE UNIQUE INDEX "staff_invitations_one_active_email_key"
    ON "staff_invitations"("tenant_id", "normalized_email")
    WHERE "status" IN ('PENDING_DELIVERY', 'DELIVERED');
CREATE INDEX "staff_invitations_tenant_id_status_issued_at_idx"
    ON "staff_invitations"("tenant_id", "status", "issued_at");
CREATE INDEX "staff_invitations_tenant_id_normalized_email_issued_at_idx"
    ON "staff_invitations"("tenant_id", "normalized_email", "issued_at");

CREATE TABLE "staff_invitation_audit_events" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "actor_type" "invitation_audit_actor_type" NOT NULL DEFAULT 'USER',
    "actor_user_id" UUID,
    "invitation_id" UUID NOT NULL,
    "related_invitation_id" UUID,
    "target_user_id" UUID,
    "event_type" "staff_invitation_audit_event_type" NOT NULL,
    "previous_status" "staff_invitation_status",
    "new_status" "staff_invitation_status" NOT NULL,
    "correlation_id" UUID NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_invitation_audit_events_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "staff_invitation_audit_actor_check" CHECK (
        ("actor_type" = 'USER' AND "actor_user_id" IS NOT NULL)
        OR ("actor_type" = 'SYSTEM' AND "actor_user_id" IS NULL)
    ),
    CONSTRAINT "staff_invitation_audit_events_transition_check" CHECK (
        ("event_type" = 'INVITATION_CREATED' AND "previous_status" IS NULL AND "new_status" = 'PENDING_DELIVERY' AND "related_invitation_id" IS NULL AND "target_user_id" IS NULL)
        OR ("event_type" = 'INVITATION_DELIVERED' AND "previous_status" = 'PENDING_DELIVERY' AND "new_status" = 'DELIVERED' AND "related_invitation_id" IS NULL AND "target_user_id" IS NULL)
        OR ("event_type" = 'INVITATION_DELIVERY_FAILED' AND "previous_status" = 'PENDING_DELIVERY' AND "new_status" = 'DELIVERY_FAILED' AND "related_invitation_id" IS NULL AND "target_user_id" IS NULL)
        OR ("event_type" = 'INVITATION_RESENT' AND "previous_status" IN ('PENDING_DELIVERY', 'DELIVERED') AND "new_status" = 'SUPERSEDED' AND "related_invitation_id" IS NOT NULL AND "related_invitation_id" <> "invitation_id" AND "target_user_id" IS NULL)
        OR ("event_type" = 'INVITATION_REVOKED' AND "previous_status" IN ('PENDING_DELIVERY', 'DELIVERED') AND "new_status" = 'REVOKED' AND "related_invitation_id" IS NULL AND "target_user_id" IS NULL)
        OR ("event_type" = 'INVITATION_EXPIRED' AND "previous_status" IN ('PENDING_DELIVERY', 'DELIVERED') AND "new_status" = 'EXPIRED' AND "related_invitation_id" IS NULL AND "target_user_id" IS NULL)
        OR ("event_type" = 'INVITATION_ACCEPTED' AND "previous_status" = 'DELIVERED' AND "new_status" = 'ACCEPTED' AND "related_invitation_id" IS NULL AND "target_user_id" IS NOT NULL)
    ),
    CONSTRAINT "staff_invitation_audit_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "staff_invitation_audit_events_tenant_id_actor_user_id_fkey" FOREIGN KEY ("tenant_id", "actor_user_id") REFERENCES "tenant_memberships"("tenant_id", "user_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "staff_invitation_audit_events_tenant_id_target_user_id_fkey" FOREIGN KEY ("tenant_id", "target_user_id") REFERENCES "tenant_memberships"("tenant_id", "user_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "staff_invitation_audit_events_tenant_id_invitation_id_fkey" FOREIGN KEY ("tenant_id", "invitation_id") REFERENCES "staff_invitations"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "staff_invitation_audit_events_tenant_id_related_invitation_fkey" FOREIGN KEY ("tenant_id", "related_invitation_id") REFERENCES "staff_invitations"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "staff_invitation_audit_events_tenant_id_invitation_id_occur_idx"
    ON "staff_invitation_audit_events"("tenant_id", "invitation_id", "occurred_at");
CREATE INDEX "staff_invitation_audit_events_tenant_id_actor_user_id_occur_idx"
    ON "staff_invitation_audit_events"("tenant_id", "actor_user_id", "occurred_at");

CREATE FUNCTION prevent_staff_invitation_audit_event_mutation() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'staff invitation audit events are append-only' USING ERRCODE = 'check_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "staff_invitation_audit_events_append_only"
BEFORE UPDATE OR DELETE ON "staff_invitation_audit_events"
FOR EACH ROW EXECUTE FUNCTION prevent_staff_invitation_audit_event_mutation();

CREATE TRIGGER "staff_invitation_audit_events_no_truncate"
BEFORE TRUNCATE ON "staff_invitation_audit_events"
FOR EACH STATEMENT EXECUTE FUNCTION prevent_staff_invitation_audit_event_mutation();
