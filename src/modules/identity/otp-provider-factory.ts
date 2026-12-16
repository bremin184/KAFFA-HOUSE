import type { AppEnv } from "@/shared/config/env";
import { AfricasTalkingOtpProvider } from "./africas-talking-otp-provider";
import { ConsoleOtpProvider } from "./console-otp-provider";
import { OtpProviderUnavailableError, type OtpProvider } from "./otp-provider";

export function createOtpProvider(env: AppEnv): OtpProvider {
  if (env.OTP_PROVIDER === "console") {
    if (env.NODE_ENV === "production") {
      throw new OtpProviderUnavailableError();
    }
    return new ConsoleOtpProvider();
  }
  if (!env.AT_USERNAME || !env.AT_API_KEY) {
    throw new OtpProviderUnavailableError();
  }
  if (env.NODE_ENV === "production" && env.AT_USERNAME === "sandbox") {
    throw new OtpProviderUnavailableError();
  }
  return new AfricasTalkingOtpProvider(env.AT_USERNAME, env.AT_API_KEY);
}
