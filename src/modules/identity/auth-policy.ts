import type { AppEnv } from "@/shared/config/env";

export function isPasswordAuthenticationAllowed(input: {
  isDemoUser: boolean;
  membershipType: "CUSTOMER" | "STAFF" | undefined;
  demoMode: boolean;
}): boolean {
  if (!input.membershipType) return false;
  if (input.membershipType === "STAFF") {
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
