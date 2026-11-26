/**
 * Tests for lib/billing/stripe.ts — the webhook signature check.
 */
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verifyStripeSignature } from "@/lib/billing/stripe";

describe("verifyStripeSignature", () => {
  const payload = '{"id":"evt_1"}';
  const sign = (t: number) => createHmac("sha256", "whsec_test").update(`${t}.${payload}`).digest("hex");
  beforeEach(() => {
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
  });
  afterEach(() => {
    delete process.env.STRIPE_WEBHOOK_SECRET;
  });

  it("accepts a fresh, correct signature", () => {
    const t = Math.floor(Date.now() / 1000);
    expect(verifyStripeSignature(payload, `t=${t},v1=${sign(t)}`)).toBe(true);
  });
  it("rejects a wrong or stale signature", () => {
    const t = Math.floor(Date.now() / 1000);
    expect(verifyStripeSignature(payload, `t=${t},v1=${"0".repeat(64)}`)).toBe(false);
    expect(verifyStripeSignature(payload, `t=${t - 1000},v1=${sign(t - 1000)}`)).toBe(false);
    expect(verifyStripeSignature(payload, null)).toBe(false);
  });
});
