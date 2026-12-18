import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DisabledStaffInvitationDeliveryAdapter,
  LocalMailpitStaffInvitationDeliveryAdapter,
  StaffInvitationDeliveryUnavailableError,
  getStaffInvitationDeliveryAdapter,
} from "../../src/modules/identity/invitation-delivery";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("staff invitation delivery adapters", () => {
  it("uses only the loopback Mailpit sink in local development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("CI", "");
    const fetchMock = vi.fn<typeof fetch>(
      async () => new Response(null, { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const adapter = getStaffInvitationDeliveryAdapter();
    expect(adapter).toBeInstanceOf(LocalMailpitStaffInvitationDeliveryAdapter);

    await adapter.deliver({
      invitationId: "c27587b6-4cf4-4e9e-a4c5-e0faefcb3883",
      tenantHostname: "kaffa.localhost",
      recipient: "fictional@example.test",
      role: "STAFF",
      token: "fixture-only-token",
      expiresAt: new Date("2027-01-01T00:00:00.000Z"),
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "http://127.0.0.1:8025/api/v1/send",
    );
    const request = fetchMock.mock.calls[0]?.[1];
    expect(request?.method).toBe("POST");
    expect(JSON.parse(String(request?.body)).To[0].Email).toBe(
      "fictional@example.test",
    );
  });

  it.each(["test", "production"])(
    "does not select a delivery sink in %s",
    (environment) => {
      vi.stubEnv("NODE_ENV", environment);
      vi.stubEnv("CI", "");
      expect(getStaffInvitationDeliveryAdapter()).toBeInstanceOf(
        DisabledStaffInvitationDeliveryAdapter,
      );
    },
  );

  it("fails closed and hides sink errors", async () => {
    const fetchMock = vi.fn<typeof fetch>(
      async () => new Response(null, { status: 503 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const adapter = new LocalMailpitStaffInvitationDeliveryAdapter();
    await expect(
      adapter.deliver({
        invitationId: "c27587b6-4cf4-4e9e-a4c5-e0faefcb3883",
        tenantHostname: "kaffa.localhost",
        recipient: "fictional@example.test",
        role: "STAFF",
        token: "fixture-only-token",
        expiresAt: new Date("2027-01-01T00:00:00.000Z"),
      }),
    ).rejects.toBeInstanceOf(StaffInvitationDeliveryUnavailableError);
  });
});
