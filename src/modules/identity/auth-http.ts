import "server-only";
import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getTenantContext } from "@/modules/tenancy/server-tenant-context";
import type { TenantContext } from "@/modules/tenancy/tenant-context";
import { TenantContextUnavailableError } from "@/modules/tenancy/tenant-context";
import { getEnv } from "@/shared/config/env";
import { findAuthenticatedSession, getAuthCookieNames } from "./session";
import { keyedHash, safeHexEqual } from "./security";
import { getSessionSecret } from "./auth-secrets";
import type { AuthenticatedSession } from "./session";
import { OtpProviderUnavailableError } from "./otp-provider";
import { authCookieConfiguration } from "./auth-policy";

export function apiError(
  status: number,
  code: string,
  message: string,
  fieldErrors?: Record<string, string[]>,
): NextResponse {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(fieldErrors ? { fieldErrors } : {}),
        correlationId: randomUUID(),
      },
    },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function readJsonBody(request: Request): Promise<unknown | null> {
  if (
    !/^application\/json(?:\s*;|$)/i.test(
      request.headers.get("content-type") ?? "",
    )
  ) {
    return null;
  }
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 8_192) return null;
  try {
    const text = await request.text();
    if (text.length > 8_192) return null;
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

export async function requestTenant(): Promise<
  { context: TenantContext } | { response: NextResponse }
> {
  const resolution = await getTenantContext();
  if (resolution.kind === "not-found") {
    return { response: apiError(404, "TENANT_CONTEXT_INVALID", "Not found") };
  }
  if (resolution.kind === "unavailable") {
    return {
      response: apiError(503, "INTERNAL_ERROR", "Service unavailable"),
    };
  }
  return { context: resolution.context };
}

export function responseForUnexpectedError(error: unknown): NextResponse {
  if (error instanceof TenantContextUnavailableError) {
    return apiError(503, "INTERNAL_ERROR", "Service unavailable");
  }
  if (error instanceof OtpProviderUnavailableError) {
    return apiError(503, "INTERNAL_ERROR", "Verification service unavailable");
  }
  return apiError(500, "INTERNAL_ERROR", "Request could not be completed");
}

export function setSessionCookies(
  response: NextResponse,
  credentials: { token: string; csrfToken: string; expiresAt: Date },
): void {
  const env = getEnv();
  const { secure } = authCookieConfiguration(env);
  const names = getAuthCookieNames();
  response.cookies.set(names.session, credentials.token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: credentials.expiresAt,
  });
  response.cookies.set(names.csrf, credentials.csrfToken, {
    httpOnly: false,
    secure,
    sameSite: "strict",
    path: "/",
    expires: credentials.expiresAt,
  });
  response.headers.set("Cache-Control", "no-store");
}

export function clearSessionCookies(response: NextResponse): void {
  const env = getEnv();
  const { secure } = authCookieConfiguration(env);
  for (const name of Object.values(getAuthCookieNames())) {
    response.cookies.set(name, "", {
      httpOnly: name.endsWith("session"),
      secure,
      sameSite: name.endsWith("csrf") ? "strict" : "lax",
      path: "/",
      maxAge: 0,
      expires: new Date(0),
    });
  }
  response.headers.set("Cache-Control", "no-store");
}

export async function requestSession(
  request: NextRequest,
  tenant: TenantContext,
): Promise<AuthenticatedSession | null> {
  const cookie = request.cookies.get(getAuthCookieNames().session)?.value;
  return findAuthenticatedSession(cookie, tenant);
}

export function hasValidCsrfToken(
  request: NextRequest,
  session: AuthenticatedSession,
): boolean {
  const names = getAuthCookieNames();
  const cookieToken = request.cookies.get(names.csrf)?.value;
  const headerToken = request.headers.get("x-csrf-token");
  if (!cookieToken || !headerToken || cookieToken !== headerToken) return false;
  return safeHexEqual(
    session.csrfTokenHash,
    keyedHash(`csrf:${headerToken}`, getSessionSecret()),
  );
}

export function getSessionToken(request: NextRequest): string | undefined {
  return request.cookies.get(getAuthCookieNames().session)?.value;
}
