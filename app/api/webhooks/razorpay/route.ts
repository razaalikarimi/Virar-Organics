import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { verifyWebhookSignature } from "@/lib/razorpay";
import { markOrderPaid } from "@/lib/services/order.service";
import { restoreOrderStock } from "@/lib/services/stock.service";
import { apiSuccess } from "@/lib/utils";

/**
 * Razorpay Webhook Handler.
 *
 * Problem 2 — Three-layer idempotency:
 * (a) WebhookEvent table with UNIQUE eventId — first insert wins, duplicate throws.
 * (b) markOrderPaid uses conditional UPDATE WHERE status='PENDING' — if 0 rows, skip.
 * (c) razorpayPaymentId UNIQUE column — DB-level guard if both webhook + client race.
 *
 * We MUST read the RAW body for signature verification (after parsing JSON the bytes change).
 * Next.js route handlers give us access to the raw body via req.text().
 */
export async function POST(req: NextRequest) {
  // Read raw body BEFORE parsing (signature is computed on raw bytes)
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  const eventId = req.headers.get("x-razorpay-event-id") ?? "";

  // 1. Verify webhook signature
  const isValid = verifyWebhookSignature(rawBody, signature);
  if (!isValid) {
    console.error("[webhook] invalid signature");
    return new Response("Invalid signature", { status: 400 });
  }

  let payload: { event: string; payload: { payment?: { entity: { id: string; order_id: string } }; order?: { entity: { id: string } } } };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  const eventType = payload.event;

  // 2. Idempotency layer (a): store event ID — if duplicate, return 200 immediately
  try {
    await prisma.webhookEvent.create({
      data: {
        eventId,
        eventType,
        payload: payload as object,
      },
    });
  } catch (e: unknown) {
    // Unique constraint violation = duplicate event (Razorpay retries on our 5xx)
    if (
      typeof e === "object" &&
      e !== null &&
      "code" in e &&
      (e as { code: string }).code === "P2002"
    ) {
      console.log(`[webhook] duplicate event ${eventId}, skipping`);
      return apiSuccess({ message: "already processed" }); // 200 stops Razorpay retrying
    }
    console.error("[webhook] error storing event:", e);
    return new Response("Internal error", { status: 500 });
  }

  // 3. Handle specific event types
  try {
    if (eventType === "payment.captured" || eventType === "order.paid") {
      const paymentEntity = payload.payload.payment?.entity;
      if (!paymentEntity) {
        return apiSuccess({ message: "no payment entity" });
      }

      const { id: razorpayPaymentId, order_id: razorpayOrderId } = paymentEntity;

      // Find our internal order
      const order = await prisma.order.findUnique({
        where: { razorpayOrderId },
        select: { id: true },
      });

      if (!order) {
        console.warn(`[webhook] order not found for razorpayOrderId: ${razorpayOrderId}`);
        return apiSuccess({ message: "order not found" });
      }

      // Idempotency layer (b): conditional update WHERE status='PENDING'
      const marked = await markOrderPaid(order.id, razorpayPaymentId);
      console.log(`[webhook] order ${order.id} paid: ${marked ? "freshly marked" : "already processed"}`);
    } else if (eventType === "payment.failed") {
      const paymentEntity = payload.payload.payment?.entity;
      if (!paymentEntity) return apiSuccess({ message: "no payment entity" });

      const { order_id: razorpayOrderId } = paymentEntity;
      const order = await prisma.order.findUnique({
        where: { razorpayOrderId },
        select: { id: true, status: true },
      });

      if (order && order.status === "PENDING") {
        // Update payment status and restore stock (once)
        await prisma.order.update({
          where: { id: order.id },
          data: { paymentStatus: "FAILED" },
        });
        await restoreOrderStock(order.id);
        console.log(`[webhook] payment failed, stock restored for order: ${order.id}`);
      }
    }
  } catch (e) {
    console.error(`[webhook] error handling event ${eventType}:`, e);
    // Return 500 so Razorpay retries — but we already stored the eventId so
    // the next retry will hit the duplicate check and return 200 without re-processing.
    return new Response("Processing error", { status: 500 });
  }

  // Always return 200 for valid events so Razorpay doesn't keep retrying
  return apiSuccess({ message: "ok" });
}
