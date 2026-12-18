import type { NextRequest } from "next/server";
import {
  getCustomerAccount,
  updateCustomerProfile,
} from "@/modules/customers/account";
import { jsonBody, profileBody, withCustomer } from "@/modules/customers/http";
import { apiError } from "@/modules/identity/auth-http";

export function GET(request: NextRequest) {
  return withCustomer(
    request,
    false,
    "customer.account.read_self",
    async (session, tenant) =>
      (await getCustomerAccount(session, tenant)).profile,
  );
}

export async function PATCH(request: NextRequest) {
  const raw = await jsonBody(request);
  const parsed = profileBody.safeParse(raw);
  if (!parsed.success)
    return apiError(400, "VALIDATION_ERROR", "Invalid profile update");
  return withCustomer(
    request,
    true,
    "customer.profile.update_self",
    (session, tenant) =>
      updateCustomerProfile(session, tenant, parsed.data.displayName),
  );
}
