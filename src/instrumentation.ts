import { getEnv } from "@/shared/config/env";

export async function register(): Promise<void> {
  getEnv();
}
