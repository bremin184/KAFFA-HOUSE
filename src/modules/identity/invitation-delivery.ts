export interface StaffInvitationDelivery {
  readonly invitationId: string;
  readonly tenantHostname: string;
  readonly recipient: string;
  readonly role: "MANAGER" | "STAFF";
  readonly token: string;
  readonly expiresAt: Date;
}

/** A delivery port receives a token only to deliver it; callers must never persist or log it. */
export interface StaffInvitationDeliveryPort {
  deliver(message: StaffInvitationDelivery): Promise<void>;
}

export class StaffInvitationDeliveryUnavailableError extends Error {
  constructor() {
    super("Staff invitation delivery is unavailable");
    this.name = "StaffInvitationDeliveryUnavailableError";
  }
}

/** Production remains disabled until AMB-013 is resolved and a provider is approved. */
export class DisabledStaffInvitationDeliveryAdapter implements StaffInvitationDeliveryPort {
  async deliver(_message: StaffInvitationDelivery): Promise<void> {
    void _message;
    throw new StaffInvitationDeliveryUnavailableError();
  }
}

/**
 * Captures messages only in the private development Mailpit instance. The
 * Mailpit ports are bound to loopback by Compose and have no persistent volume.
 * Production never selects this adapter; production delivery stays gated by
 * AMB-013.
 */
export class LocalMailpitStaffInvitationDeliveryAdapter implements StaffInvitationDeliveryPort {
  async deliver(message: StaffInvitationDelivery): Promise<void> {
    const invitationUrl = new URL(
      `http://${message.tenantHostname}/staff/invitations/accept`,
    );
    invitationUrl.searchParams.set("token", message.token);

    let response: Response;
    try {
      response = await fetch("http://127.0.0.1:8025/api/v1/send", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          From: { Email: "no-reply@kaffa.localhost", Name: "Kaffa House" },
          To: [{ Email: message.recipient }],
          Subject: "Kaffa House staff invitation",
          Text: `You have been invited as ${message.role}. This invitation expires at ${message.expiresAt.toISOString()}. Open ${invitationUrl.toString()} to continue.`,
          HTML: `<p>You have been invited as ${message.role}.</p><p>This invitation expires at ${message.expiresAt.toISOString()}.</p><p><a href="${invitationUrl.toString()}">Continue</a></p>`,
        }),
        signal: AbortSignal.timeout(5_000),
      });
    } catch {
      throw new StaffInvitationDeliveryUnavailableError();
    }
    if (!response.ok) throw new StaffInvitationDeliveryUnavailableError();
  }
}

/** Runtime delivery selection never enables an external provider. */
export function getStaffInvitationDeliveryAdapter(): StaffInvitationDeliveryPort {
  if (process.env.NODE_ENV === "development" && !process.env.CI) {
    return new LocalMailpitStaffInvitationDeliveryAdapter();
  }
  return new DisabledStaffInvitationDeliveryAdapter();
}
