import "server-only";
import { getEnv } from "@/shared/config/env";

export function getSessionSecret(): string {
  const secret = getEnv().SESSION_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("Authentication configuration is unavailable");
  }
  return secret;
}
