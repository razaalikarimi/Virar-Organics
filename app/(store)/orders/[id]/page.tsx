"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, XCircle, Clock } from "lucide-react";
import { formatPaise, formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";

type OrderDetail = {
  id: string;
  status: "PENDING" | "PAID" | "SHIPPED" | "DELIVERED" | "CANCELLED";
  paymentMethod: string;
  paymentStatus: string;
  totalAmountPaise: number;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingPincode: string;
  razorpayPaymentId?: string | null;
  createdAt: string;
  orderItems: Array<{
    id: string;
    nameSnapshot: string;
    priceAtPurchase: number;
    quantity: number;
  }>;
};

const TIMELINE_STEPS = ["PENDING", "PAID", "SHIPPED", "DELIVERED"] as const;

export default function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/orders/${id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setOrder(data?.order ?? null))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Order not found</h1>
        <Link href="/orders" className="text-green-700 underline mt-4 inline-block">
          Back to My Orders
        </Link>
      </div>
    );
  }

  const isCancelled = order.status === "CANCELLED";
  const currentIdx = TIMELINE_STEPS.indexOf(
    order.status as (typeof TIMELINE_STEPS)[number]
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link
        href="/orders"
        className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-green-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to My Orders
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Order #{order.id.slice(-8).toUpperCase()}
          </h1>
          <p className="text-sm text-gray-500">
            Placed on {formatDateTime(order.createdAt)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline">{order.paymentMethod}</Badge>
          <Badge
            className={
              isCancelled
                ? "bg-red-100 text-red-800"
                : "bg-green-100 text-green-800"
            }
          >
            {order.status}
          </Badge>
        </div>
      </div>

      {/* Status Timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Order Status</CardTitle>
        </CardHeader>
        <CardContent>
          {isCancelled ? (
            <div className="flex items-center gap-3 p-4 rounded-lg bg-red-50 text-red-700">
              <XCircle className="h-6 w-6 shrink-0" />
              <div>
                <p className="font-semibold">Order Cancelled</p>
                <p className="text-xs text-red-600">
                  Reserved items have been returned to inventory.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {TIMELINE_STEPS.map((step, idx) => {
                const completed = idx <= currentIdx;
                return (
                  <div key={step} className="flex flex-col items-center text-center">
                    <div
                      className={`h-9 w-9 rounded-full flex items-center justify-center mb-2 ${
                        completed
                          ? "bg-green-600 text-white"
                          : "bg-gray-100 text-gray-400"
                      }`}
                    >
                      {completed ? (
                        <CheckCircle2 className="h-5 w-5" />
                      ) : (
                        <Clock className="h-4 w-4" />
                      )}
                    </div>
                    <span
                      className={`text-xs font-medium ${
                        completed ? "text-green-800" : "text-gray-400"
                      }`}
                    >
                      {step}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Items */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Items</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {order.orderItems.map((item) => (
              <div key={item.id} className="flex justify-between text-sm">
                <span className="text-gray-700">
                  {item.nameSnapshot} × {item.quantity}
                </span>
                <span className="font-medium">
                  {formatPaise(item.priceAtPurchase * item.quantity)}
                </span>
              </div>
            ))}
            <Separator />
            <div className="flex justify-between font-bold text-gray-900">
              <span>Total</span>
              <span>{formatPaise(order.totalAmountPaise)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Shipping & Payment */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Delivery & Payment</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-gray-600">
            <p className="font-semibold text-gray-900">{order.shippingName}</p>
            <p>{order.shippingPhone}</p>
            <p>{order.shippingAddress}</p>
            <p>
              {order.shippingCity} - {order.shippingPincode}
            </p>
            <Separator className="my-3" />
            <p>
              Payment Status:{" "}
              <span className="font-medium text-gray-900">{order.paymentStatus}</span>
            </p>
            {order.razorpayPaymentId && (
              <p className="text-xs text-gray-400 font-mono">
                Ref: {order.razorpayPaymentId}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
