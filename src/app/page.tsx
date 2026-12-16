import { notFound } from "next/navigation";
import { getTenantContext } from "@/modules/tenancy/server-tenant-context";
import { TenantContextUnavailableError } from "@/modules/tenancy/tenant-context";

export default async function HomePage() {
  const resolution = await getTenantContext();
  if (resolution.kind === "not-found") notFound();
  if (resolution.kind === "unavailable") {
    throw new TenantContextUnavailableError();
  }
  const tenantContext = resolution.context;

  return (
    <main
      key={tenantContext.tenantId}
      className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-16"
    >
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-amber-900">
        Kaffa House · demo
      </p>
      <h1 className="mt-4 max-w-3xl text-5xl font-semibold tracking-tight sm:text-7xl">
        A place for good coffee and good company.
      </h1>
      <p className="mt-6 max-w-xl text-lg leading-8 text-stone-700">
        This fictional café site is the walking skeleton for the Kaffa House
        customer experience platform.
      </p>
    </main>
  );
}
