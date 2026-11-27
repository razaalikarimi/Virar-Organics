/**
 * Signed Razorpay Webhook Idempotency Simulation (Problem 2)
 *
 * Usage:
 *   1. Ensure Next.js server is running and RAZORPAY_WEBHOOK_SECRET is set in .env
 *   2. Pass a real razorpayOrderId from a PENDING Razorpay order in DB (or uses a dummy one):
 *      `npx tsx scripts/simulate-webhook.ts order_rzp_test_123`
 *
 * Sends the EXACT SAME signed webhook payload twice with the same x-razorpay-event-id.
 * Asserts both return HTTP 200 and the second delivery is skipped ("already processed").
 */

import crypto from "crypto";

const BASE_URL = process.env.APP_URL || "http://localhost:3000";
const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || "test_webhook_secret";
const rzpOrderId = process.argv[2] || "order_seed_001";

async function main() {
  const eventId = `evt_sim_${Date.now()}`;
  const payload = {
    event: "payment.captured",
    payload: {
      payment: {
        entity: {
          id: `pay_sim_${Date.now()}`,
          order_id: rzpOrderId,
          amount: 95000,
          currency: "INR",
        },
      },
    },
  };

  const rawBody = JSON.stringify(payload);
  const signature = crypto
    .createHmac("sha256", WEBHOOK_SECRET)
    .update(rawBody)
    .digest("hex");

  console.log(`📨 Sending webhook #1 (eventId=${eventId})...`);
  const res1 = await fetch(`${BASE_URL}/api/webhooks/razorpay`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-razorpay-signature": signature,
      "x-razorpay-event-id": eventId,
    },
    body: rawBody,
  });
  console.log(`   Status: ${res1.status}`, await res1.json());

  console.log(`📨 Sending webhook #2 (SAME eventId=${eventId})...`);
  const res2 = await fetch(`${BASE_URL}/api/webhooks/razorpay`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-razorpay-signature": signature,
      "x-razorpay-event-id": eventId,
    },
    body: rawBody,
  });
  const json2 = await res2.json();
  console.log(`   Status: ${res2.status}`, json2);

  if (res1.status !== 200 || res2.status !== 200 || json2.message !== "already processed") {
    throw new Error("Idempotency check failed!");
  }

  console.log("\n🎉 PASS: Duplicate webhook was safely skipped with 200 OK.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
