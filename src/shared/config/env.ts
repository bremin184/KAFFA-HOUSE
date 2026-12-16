import { z } from "zod";

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    APP_BASE_URL: z.string().url().default("http://localhost:3000"),
    DEMO_MODE: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    DEMO_HOSTS: z.string().default(""),
    DATABASE_URL: z.string().optional(),
    DIRECT_URL: z.string().optional(),
    SESSION_SECRET: z.string().optional(),
    QR_SIGNING_KEY_CURRENT: z.string().optional(),
    QR_SIGNING_KEY_PREVIOUS: z.string().optional(),
    OTP_PROVIDER: z.enum(["console", "africastalking"]).default("console"),
    AT_USERNAME: z.string().optional(),
    AT_API_KEY: z.string().optional(),
    STORAGE_DRIVER: z.enum(["local"]).default("local"),
    UPLOAD_DIR: z.string().default("./uploads"),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  })
  .superRefine((env, context) => {
    if (env.DEMO_MODE && env.DEMO_HOSTS.trim().length === 0) {
      context.addIssue({
        code: "custom",
        message: "DEMO_HOSTS must be set when DEMO_MODE=true",
        path: ["DEMO_HOSTS"],
      });
    }

    if (env.NODE_ENV === "production") {
      for (const key of [
        "DATABASE_URL",
        "SESSION_SECRET",
        "QR_SIGNING_KEY_CURRENT",
      ] as const) {
        const value = env[key];
        if (!value || (key !== "DATABASE_URL" && value.length < 32)) {
          context.addIssue({
            code: "custom",
            message: `${key} is required${key === "DATABASE_URL" ? "" : " and must contain at least 32 characters"} in production`,
            path: [key],
          });
        }
      }
    }

    if (
      env.OTP_PROVIDER === "africastalking" &&
      (!env.AT_USERNAME || !env.AT_API_KEY)
    ) {
      context.addIssue({
        code: "custom",
        message:
          "AT_USERNAME and AT_API_KEY are required for OTP_PROVIDER=africastalking",
        path: ["OTP_PROVIDER"],
      });
    }
  });

export type AppEnv = z.infer<typeof envSchema>;

export function getEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  return envSchema.parse(source);
}
