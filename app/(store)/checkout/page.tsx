"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Script from "next/script";
import { CreditCard, Truck, ShieldCheck, AlertCircle } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { useAuth } from "@/lib/auth-context";
import { formatPaise } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";

declare global {
  interface Window {
    Razorpay: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (res: unknown) => void) => void;
    };
  }
}

export default function CheckoutPage() {
  const router = useRouter();
  const { items, clearCart } = useCart();
  const { user } = useAuth();

  const [shippingName, setShippingName] = useState("");
  const [shippingPhone, setShippingPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [shippingCity, setShippingCity] = useState("Virar");
  const [shippingPincode, setShippingPincode] = useState("401303");
  const [paymentMethod, setPaymentMethod] = useState<"RAZORPAY" | "COD">("RAZORPAY");

  // Server-validated cart snapshot
  const [serverItems, setServerItems] = useState<
    Array<{
      productId: string;
      name: string;
      priceInPaise: number;
      validQty: number;
      outOfStock: boolean;
    }>
  >([]);
  const [validating, setValidating] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user && !shippingName) {
      setShippingName(user.name);
    }
  }, [user, shippingName]);

  // Re-validate cart against DB prices and live stock on mount
  useEffect(() => {
    if (items.length === 0) {
      setValidating(false);
      return;
    }
    fetch("/api/cart/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        setServerItems(data.items ?? []);
      })
      .catch(() => {})
      .finally(() => setValidating(false));
  }, [items]);

  const serverTotalPaise = serverItems.reduce(
    (sum, i) => sum + i.priceInPaise * i.validQty,
    0
  );

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: serverItems
            .filter((i) => i.validQty > 0)
            .map((i) => ({ productId: i.productId, quantity: i.validQty })),
          paymentMethod,
          shippingName,
          shippingPhone,
          shippingAddress,
          shippingCity,
          shippingPincode,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not place order");
        setSubmitting(false);
        return;
      }

      if (paymentMethod === "COD") {
        clearCart();
        toast.success("Order placed with Cash on Delivery!");
        router.push(`/orders/${data.order.id}`);
        return;
      }

      // Razorpay Checkout flow
      if (!window.Razorpay) {
        setError("Payment gateway failed to load. Please refresh and try again.");
        setSubmitting(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: data.order.totalAmountPaise,
        currency: "INR",
        name: "Virar Organics",
        description: `Order #${data.order.id.slice(-6).toUpperCase()}`,
        order_id: data.order.razorpayOrderId,
        prefill: {
          name: shippingName,
          email: user?.email,
          contact: shippingPhone,
        },
        theme: { color: "#16a34a" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/payment/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
              internalOrderId: data.order.id,
            }),
          });

          if (verifyRes.ok) {
            clearCart();
            toast.success("Payment successful! Order confirmed.");
            router.push(`/orders/${data.order.id}`);
          } else {
            toast.error("Payment verification pending. Check My Orders.");
            router.push(`/orders/${data.order.id}`);
          }
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            toast.info("Payment cancelled. Your reserved order will expire in 15 minutes if unpaid.");
            router.push(`/orders/${data.order.id}`);
          },
        },
      });

      rzp.open();
    } catch {
      setError("Network error during checkout");
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-gray-900">No items to checkout</h1>
        <p className="text-gray-500 mt-2">Add some organic products to your cart first.</p>
        <Button className="mt-6 bg-green-600 hover:bg-green-700 text-white" onClick={() => router.push("/")}>
          Go to Shop
        </Button>
      </div>
    );
  }

  return (
    <>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Checkout</h1>

        <form onSubmit={handleCheckout} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            {error && (
              <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            {/* Delivery Address */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Delivery Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="shippingName">Full Name</Label>
                    <Input
                      id="shippingName"
                      required
                      minLength={2}
                      value={shippingName}
                      onChange={(e) => setShippingName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="shippingPhone">Mobile Number (10 digits)</Label>
                    <Input
                      id="shippingPhone"
                      required
                      pattern="[6-9][0-9]{9}"
                      value={shippingPhone}
                      onChange={(e) => setShippingPhone(e.target.value)}
                      placeholder="9876543210"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="shippingAddress">Street Address</Label>
                  <Input
                    id="shippingAddress"
                    required
                    minLength={5}
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Flat / House No., Building, Landmark"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="shippingCity">City</Label>
                    <Input
                      id="shippingCity"
                      required
                      value={shippingCity}
                      onChange={(e) => setShippingCity(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="shippingPincode">Pincode (6 digits)</Label>
                    <Input
                      id="shippingPincode"
                      required
                      pattern="[0-9]{6}"
                      value={shippingPincode}
                      onChange={(e) => setShippingPincode(e.target.value)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Payment Method */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Payment Method</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("RAZORPAY")}
                  className={`p-4 rounded-xl border-2 text-left transition-all ${
                    paymentMethod === "RAZORPAY"
                      ? "border-green-600 bg-green-50/50"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold text-gray-900">
                    <CreditCard className="h-5 w-5 text-green-600" />
                    Pay Online (Razorpay)
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    UPI, Cards, Netbanking (Test Mode)
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod("COD")}
                  className={`p-4 rounded-xl border-2 text-left transition-all ${
                    paymentMethod === "COD"
                      ? "border-green-600 bg-green-50/50"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold text-gray-900">
                    <Truck className="h-5 w-5 text-green-600" />
                    Cash on Delivery
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Pay in cash or UPI when delivered
                  </p>
                </button>
              </CardContent>
            </Card>
          </div>

          {/* Summary */}
          <div>
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Order Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {validating ? (
                  <p className="text-sm text-gray-500">Verifying live prices & stock...</p>
                ) : (
                  <div className="space-y-2.5 text-sm">
                    {serverItems.map((item) => (
                      <div key={item.productId} className="flex justify-between gap-2">
                        <span className="text-gray-700 truncate">
                          {item.name} × {item.validQty}
                          {item.outOfStock && (
                            <span className="text-red-500 text-xs ml-1">(Out of stock)</span>
                          )}
                        </span>
                        <span className="font-medium shrink-0">
                          {formatPaise(item.priceInPaise * item.validQty)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <Separator />
                <div className="flex justify-between font-bold text-lg text-gray-900">
                  <span>Total</span>
                  <span>{formatPaise(serverTotalPaise)}</span>
                </div>

                <Button
                  type="submit"
                  disabled={submitting || validating || serverTotalPaise === 0}
                  className="w-full bg-green-600 hover:bg-green-700 text-white"
                  size="lg"
                >
                  {submitting
                    ? "Processing..."
                    : paymentMethod === "RAZORPAY"
                    ? `Pay ${formatPaise(serverTotalPaise)}`
                    : "Place COD Order"}
                </Button>

                <div className="flex items-center justify-center gap-1.5 text-xs text-gray-400">
                  <ShieldCheck className="h-4 w-4 text-green-600" />
                  <span>Atomic stock reservation • Server-verified pricing</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </form>
      </div>
    </>
  );
}
