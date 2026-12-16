export interface OtpDelivery {
  readonly phoneNumber: string;
  readonly code: string;
  readonly expiresAt: Date;
}

export interface OtpProvider {
  sendVerificationCode(
    delivery: OtpDelivery,
  ): Promise<{ readonly developmentCode?: string }>;
}

export class OtpProviderUnavailableError extends Error {
  constructor() {
    super("Verification service is unavailable");
    this.name = "OtpProviderUnavailableError";
  }
}
