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
