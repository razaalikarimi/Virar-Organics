import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { verifyPaymentSignature } from "@/lib/razorpay";
import { markOrderPaid } from "@/lib/services/order.service";
import { razorpayVerifySchema } from "@/lib/validators";
import { requireRole, AuthError } from "@/lib/auth";
import { apiError, apiSuccess } from "@/lib/utils";

/**
 * Client-side payment verification endpoint.
 * Called by the browser after Razorpay Checkout succeeds.
 *
 * Problem 2 (layer b): Uses markOrderPaid which does a conditional update
 * (WHERE status='PENDING'). If the webhook already ran, markOrderPaid returns false
 * and we return success (harmless no-op for the user).
 */
export async function POST(req: NextRequest) {
  let user: Awaited<ReturnType<typeof requireRole>>;
  try {
    user = await requireRole(["CUSTOMER", "ADMIN", "SALES"]);
  } catch (e) {
    if (e instanceof AuthError) return apiError(e.message, e.status);
    return apiError("Authentication error", 401);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid JSON", 400);
  }

  const parsed = razorpayVerifySchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Validation failed", 422, parsed.error.flatten());
  }

  const { razorpayOrderId, razorpayPaymentId, razorpaySignature, internalOrderId } =
    parsed.data;

  // Verify signature (HMAC SHA256) — prevents fake payment confirmations
  const isValid = verifyPaymentSignature(razorpayOrderId, razorpayPaymentId, razorpaySignature);
  if (!isValid) {
    return apiError("Invalid payment signature", 400);
  }

  // Verify the order belongs to this user (prevent other users from verifying)
  const order = await prisma.order.findUnique({
    where: { id: internalOrderId },
    select: { userId: true },
  });

  if (!order || order.userId !== user.userId) {
    return apiError("Order not found", 404);
  }

  // markOrderPaid is idempotent — if webhook already ran, this is a no-op
  await markOrderPaid(internalOrderId, razorpayPaymentId);

  return apiSuccess({ message: "Payment verified successfully" });
}
