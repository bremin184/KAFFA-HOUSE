import type { NextRequest } from "next/server";
import {
  getCustomerAccount,
  MARKETING_DISCLOSURE_STATUS,
  MARKETING_POLICY_VERSION,
  updateMarketingPreferences,
  type MarketingChannel,
} from "@/modules/customers/account";
import { jsonBody, settingsBody, withCustomer } from "@/modules/customers/http";
import { apiError } from "@/modules/identity/auth-http";

export function GET(request: NextRequest) {
  return withCustomer(
    request,
    false,
    "customer.account.read_self",
    async (session, tenant) => ({
      purpose: "MARKETING_COMMUNICATIONS" as const,
      disclosureVersion: MARKETING_POLICY_VERSION,
      disclosureStatus: MARKETING_DISCLOSURE_STATUS,
      history: (await getCustomerAccount(session, tenant)).consentHistory,
    }),
  );
}

export async function POST(request: NextRequest) {
  const raw = await jsonBody(request);
  const parsed = settingsBody.safeParse(raw);
  if (!parsed.success)
    return apiError(400, "VALIDATION_ERROR", "Invalid consent update");
  const preferences: Partial<Record<MarketingChannel, boolean>> = {};
  if (parsed.data.marketing.email !== undefined)
    preferences.EMAIL = parsed.data.marketing.email;
  if (parsed.data.marketing.sms !== undefined)
    preferences.SMS = parsed.data.marketing.sms;
  if (parsed.data.marketing.whatsapp !== undefined)
    preferences.WHATSAPP = parsed.data.marketing.whatsapp;
  return withCustomer(
    request,
    true,
    "customer.consent.update_self",
    async (session, tenant) => ({
      purpose: "MARKETING_COMMUNICATIONS" as const,
      disclosureVersion: MARKETING_POLICY_VERSION,
      disclosureStatus: MARKETING_DISCLOSURE_STATUS,
      ...(await updateMarketingPreferences(session, tenant, preferences)),
    }),
  );
}
