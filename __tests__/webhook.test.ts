import { describe, it, expect, vi, beforeEach } from "vitest";
import crypto from "crypto";

// Ensure webhook secret is set before importing route/razorpay helpers
process.env.RAZORPAY_WEBHOOK_SECRET = "test_webhook_secret";
process.env.RAZORPAY_KEY_ID = "rzp_test_key";
process.env.RAZORPAY_KEY_SECRET = "test_key_secret";

const mockWebhookCreate = vi.fn();
const mockOrderFindUnique = vi.fn();
const mockOrderUpdateMany = vi.fn();
const mockOrderUpdate = vi.fn();

vi.mock("@/lib/prisma", () => ({
  default: {
    webhookEvent: { create: (...args: unknown[]) => mockWebhookCreate(...args) },
    order: {
      findUnique: (...args: unknown[]) => mockOrderFindUnique(...args),
      updateMany: (...args: unknown[]) => mockOrderUpdateMany(...args),
      update: (...args: unknown[]) => mockOrderUpdate(...args),
    },
  },
}));

import { POST as webhookPOST } from "@/app/api/webhooks/razorpay/route";
import { NextRequest } from "next/server";

function signBody(rawBody: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
}

describe("Razorpay Webhook Idempotency (Problem 2)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid HMAC signature with 400", async () => {
    const body = JSON.stringify({ event: "payment.captured", payload: {} });
    const req = new NextRequest("http://localhost/api/webhooks/razorpay", {
      method: "POST",
      headers: {
        "x-razorpay-signature": "0000",
        "x-razorpay-event-id": "evt_bad",
      },
      body,
    });

    const res = await webhookPOST(req);
    expect(res.status).toBe(400);
    expect(mockWebhookCreate).not.toHaveBeenCalled();
  });

  it("processes a valid payment.captured event once and skips duplicate eventId with 200", async () => {
    const payload = {
      event: "payment.captured",
      payload: {
        payment: {
          entity: { id: "pay_123", order_id: "order_rzp_123" },
        },
      },
    };
    const rawBody = JSON.stringify(payload);
    const sig = signBody(rawBody, "test_webhook_secret");

    // 1st delivery succeeds
    mockWebhookCreate.mockResolvedValueOnce({ id: "we_1" });
    mockOrderFindUnique.mockResolvedValueOnce({ id: "ord_internal_1" });
    mockOrderUpdateMany.mockResolvedValueOnce({ count: 1 });

    const req1 = new NextRequest("http://localhost/api/webhooks/razorpay", {
      method: "POST",
      headers: {
        "x-razorpay-signature": sig,
        "x-razorpay-event-id": "evt_unique_1",
      },
      body: rawBody,
    });

    const res1 = await webhookPOST(req1);
    expect(res1.status).toBe(200);
    expect(mockOrderUpdateMany).toHaveBeenCalledWith({
      where: { id: "ord_internal_1", status: "PENDING" },
      data: {
        status: "PAID",
        paymentStatus: "PAID",
        razorpayPaymentId: "pay_123",
      },
    });

    // 2nd delivery (duplicate eventId -> Prisma P2002) returns 200 and skips markOrderPaid
    mockWebhookCreate.mockRejectedValueOnce({ code: "P2002" });
    const req2 = new NextRequest("http://localhost/api/webhooks/razorpay", {
      method: "POST",
      headers: {
        "x-razorpay-signature": sig,
        "x-razorpay-event-id": "evt_unique_1",
      },
      body: rawBody,
    });

    const res2 = await webhookPOST(req2);
    expect(res2.status).toBe(200);
    const json2 = await res2.json();
    expect(json2.message).toBe("already processed");
    expect(mockOrderUpdateMany).toHaveBeenCalledTimes(1);
  });
});
