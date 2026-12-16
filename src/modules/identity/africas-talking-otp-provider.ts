import type { OtpDelivery, OtpProvider } from "./otp-provider";
import { OtpProviderUnavailableError } from "./otp-provider";

const RESPONSE_LIMIT = 16_384;

function hasAcceptedRecipient(body: unknown): boolean {
  if (!body || typeof body !== "object") return false;
  const messageData = (body as { SMSMessageData?: unknown }).SMSMessageData;
  if (!messageData || typeof messageData !== "object") return false;
  const recipients = (messageData as { Recipients?: unknown }).Recipients;
  if (!Array.isArray(recipients) || recipients.length !== 1) return false;
  const recipient = recipients[0] as { status?: unknown };
  return recipient?.status === "Success";
}

/** Send one OTP through the fixed Africa's Talking SMS endpoint. */
export class AfricasTalkingOtpProvider implements OtpProvider {
  constructor(
    private readonly username: string,
    private readonly apiKey: string,
    private readonly fetchImplementation: typeof fetch = fetch,
  ) {}

  async sendVerificationCode(
    delivery: OtpDelivery,
  ): Promise<{ readonly developmentCode?: string }> {
    const sandbox = this.username === "sandbox";
    const endpoint = sandbox
      ? "https://api.sandbox.africastalking.com/version1/messaging"
      : "https://content.africastalking.com/version1/messaging";
    const body = new URLSearchParams({
      username: this.username,
      to: delivery.phoneNumber,
      message: `Your Kaffa House verification code is ${delivery.code}. It expires in 5 minutes.`,
    });

    try {
      const response = await this.fetchImplementation(endpoint, {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
          apikey: this.apiKey,
        },
        body,
      });
      if (response.status !== 201) throw new OtpProviderUnavailableError();
      const payload = await response.text();
      if (payload.length > RESPONSE_LIMIT) {
        throw new OtpProviderUnavailableError();
      }
      let decoded: unknown;
      try {
        decoded = JSON.parse(payload) as unknown;
      } catch {
        throw new OtpProviderUnavailableError();
      }
      if (!hasAcceptedRecipient(decoded)) {
        throw new OtpProviderUnavailableError();
      }
      return {};
    } catch {
      // Do not include provider responses, phone numbers, or OTPs in errors.
      throw new OtpProviderUnavailableError();
    }
  }
}
