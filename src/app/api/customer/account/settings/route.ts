import type { NextRequest } from "next/server";
import {
  getCustomerAccount,
  updateMarketingPreferences,
} from "@/modules/customers/account";
import { jsonBody, settingsBody, withCustomer } from "@/modules/customers/http";
import { apiError } from "@/modules/identity/auth-http";
import type { MarketingChannel } from "@/modules/customers/account";

export function GET(request: NextRequest) {
  return withCustomer(
    request,
    false,
    "customer.account.read_self",
    async (session, tenant) =>
      (await getCustomerAccount(session, tenant)).settings,
  );
}

export async function PATCH(request: NextRequest) {
  const raw = await jsonBody(request);
  const parsed = settingsBody.safeParse(raw);
  if (!parsed.success)
    return apiError(400, "VALIDATION_ERROR", "Invalid account settings");
  const marketing: Partial<Record<MarketingChannel, boolean>> = {};
  if (parsed.data.marketing.email !== undefined)
    marketing.EMAIL = parsed.data.marketing.email;
  if (parsed.data.marketing.sms !== undefined)
    marketing.SMS = parsed.data.marketing.sms;
  if (parsed.data.marketing.whatsapp !== undefined)
    marketing.WHATSAPP = parsed.data.marketing.whatsapp;
  return withCustomer(
    request,
    true,
    "customer.consent.update_self",
    (session, tenant) => updateMarketingPreferences(session, tenant, marketing),
  );
}
