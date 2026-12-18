import type { AppEnv } from "@/shared/config/env";
import type { MembershipRole } from "./permissions";

export function isPasswordAuthenticationAllowed(input: {
  isDemoUser: boolean;
  membershipRole: MembershipRole | undefined;
  demoMode: boolean;
}): boolean {
  if (!input.membershipRole) return false;
  if (input.membershipRole !== "CUSTOMER") {
    return !input.isDemoUser || input.demoMode;
  }
  return input.isDemoUser && input.demoMode;
}

export function authCookieConfiguration(
  env: Pick<AppEnv, "NODE_ENV" | "APP_BASE_URL">,
): { secure: boolean; sessionName: string; csrfName: string } {
  const secure =
    env.NODE_ENV === "production" ||
    new URL(env.APP_BASE_URL).protocol === "https:";
  return secure
    ? {
        secure,
        sessionName: "__Host-kh_session",
        csrfName: "__Host-kh_csrf",
      }
    : { secure, sessionName: "kh_session", csrfName: "kh_csrf" };
}
