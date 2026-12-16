import type { OtpDelivery, OtpProvider } from "./otp-provider";

/** Development delivery returns the code to a non-production caller; it never logs it. */
export class ConsoleOtpProvider implements OtpProvider {
  async sendVerificationCode(
    delivery: OtpDelivery,
  ): Promise<{ readonly developmentCode: string }> {
    void delivery.phoneNumber;
    void delivery.expiresAt;
    return { developmentCode: delivery.code };
  }
}
