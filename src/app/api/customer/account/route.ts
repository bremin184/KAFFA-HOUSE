import type { NextRequest } from "next/server";
import { getCustomerAccount } from "@/modules/customers/account";
import { withCustomer } from "@/modules/customers/http";

export function GET(request: NextRequest) {
  return withCustomer(
    request,
    false,
    "customer.account.read_self",
    getCustomerAccount,
  );
}
