"use client";

import Link from "next/link";
import Image from "next/image";
import { Trash2, Minus, Plus, ShoppingBag, ArrowRight } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { formatPaise } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export default function CartPage() {
  const { items, removeItem, updateQuantity, totalPaise, totalItems } = useCart();

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <ShoppingBag className="h-14 w-14 text-green-300 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-gray-900">Your cart is empty</h1>
        <p className="text-gray-500 mt-2">
          Explore our fresh organic grains, spices, and cold-pressed oils.
        </p>
        <Link href="/">
          <Button className="mt-6 bg-green-600 hover:bg-green-700 text-white">
            Browse Products
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">
        Shopping Cart ({totalItems} {totalItems === 1 ? "item" : "items"})
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Cart Items */}
        <div className="lg:col-span-2 space-y-4">
          {items.map((item) => (
            <Card key={item.productId} className="overflow-hidden">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="relative h-20 w-20 bg-green-50 rounded-lg overflow-hidden shrink-0">
                  {item.imageUrl ? (
                    <Image
                      src={item.imageUrl}
                      alt={item.name}
                      fill
                      className="object-cover"
                      sizes="80px"
                    />
                  ) : (
                    <div className="flex items-center justify-center h-full text-2xl">
                      🌿
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <Link
                    href={`/products/${item.slug}`}
                    className="font-semibold text-gray-900 hover:text-green-700 truncate block"
                  >
                    {item.name}
                  </Link>
                  <p className="text-sm text-gray-500 mt-0.5">
                    {formatPaise(item.priceInPaise)} each
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Max available: {item.stock}
                  </p>
                </div>

                <div className="flex items-center border rounded-lg">
                  <button
                    type="button"
                    disabled={item.quantity <= 1}
                    onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                    className="p-2 text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                    aria-label="Decrease"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="px-3 text-sm font-medium">{item.quantity}</span>
                  <button
                    type="button"
                    disabled={item.quantity >= item.stock}
                    onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                    className="p-2 text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                    aria-label="Increase"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="text-right min-w-[80px]">
                  <p className="font-semibold text-gray-900">
                    {formatPaise(item.priceInPaise * item.quantity)}
                  </p>
                  <button
                    type="button"
                    onClick={() => removeItem(item.productId)}
                    className="text-xs text-red-500 hover:text-red-700 inline-flex items-center gap-1 mt-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Summary */}
        <div>
          <Card>
            <CardContent className="p-6 space-y-4">
              <h2 className="text-lg font-semibold text-gray-900">Order Summary</h2>
              <Separator />
              <div className="flex justify-between text-sm text-gray-600">
                <span>Subtotal</span>
                <span>{formatPaise(totalPaise)}</span>
              </div>
              <div className="flex justify-between text-sm text-gray-600">
                <span>Delivery</span>
                <span className="text-green-600 font-medium">Free</span>
              </div>
              <Separator />
              <div className="flex justify-between font-bold text-lg text-gray-900">
                <span>Total</span>
                <span>{formatPaise(totalPaise)}</span>
              </div>
              <Link href="/checkout" prefetch={false} className="block">
                <Button className="w-full bg-green-600 hover:bg-green-700 text-white gap-2">
                  Proceed to Checkout
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <p className="text-xs text-gray-400 text-center">
                Prices and stock are re-verified on the server at checkout.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
