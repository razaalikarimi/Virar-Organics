"use client";

import { useEffect, useState, use } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ShoppingCart, Minus, Plus, CheckCircle2 } from "lucide-react";
import { formatPaise } from "@/lib/utils";
import { useCart } from "@/lib/cart-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

type Product = {
  id: string;
  name: string;
  slug: string;
  description: string;
  priceInPaise: number;
  stock: number;
  imageUrl?: string | null;
  category: { name: string; slug: string };
};

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [qty, setQty] = useState(1);
  const { addItem } = useCart();

  useEffect(() => {
    fetch(`/api/products/${slug}`)
      .then(async (res) => {
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        const data = await res.json();
        setProduct(data.product);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10 grid grid-cols-1 md:grid-cols-2 gap-8">
        <Skeleton className="h-96 rounded-xl" />
        <div className="space-y-4">
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-8 w-1/4" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Product not found</h1>
        <p className="text-gray-500 mt-2">
          This product may no longer be available.
        </p>
        <Link href="/">
          <Button className="mt-6 bg-green-600 hover:bg-green-700 text-white">
            Back to Shop
          </Button>
        </Link>
      </div>
    );
  }

  const handleAdd = () => {
    addItem({
      productId: product.id,
      name: product.name,
      priceInPaise: product.priceInPaise,
      quantity: qty,
      stock: product.stock,
      imageUrl: product.imageUrl,
      slug: product.slug,
    });
    toast.success(`Added ${qty} × ${product.name} to cart`);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-green-700 mb-6"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to products
      </Link>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 md:p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Image */}
        <div className="relative h-80 md:h-96 bg-green-50 rounded-xl overflow-hidden">
          {product.imageUrl ? (
            <Image
              src={product.imageUrl}
              alt={product.name}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 50vw"
            />
          ) : (
            <div className="flex items-center justify-center h-full text-7xl">
              🌿
            </div>
          )}
        </div>

        {/* Details */}
        <div className="flex flex-col">
          <p className="text-xs font-semibold text-green-700 uppercase tracking-wider">
            {product.category.name}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mt-1">
            {product.name}
          </h1>

          <div className="flex items-center gap-3 mt-4">
            <span className="text-3xl font-bold text-gray-900">
              {formatPaise(product.priceInPaise)}
            </span>
            {product.stock === 0 ? (
              <Badge variant="destructive">Out of stock</Badge>
            ) : product.stock <= 5 ? (
              <Badge className="bg-orange-100 text-orange-700 border-orange-200">
                Only {product.stock} left
              </Badge>
            ) : (
              <Badge className="bg-green-100 text-green-700 border-green-200">
                In stock ({product.stock} available)
              </Badge>
            )}
          </div>

          <p className="text-gray-600 mt-5 leading-relaxed">{product.description}</p>

          <div className="mt-6 space-y-2 text-xs text-gray-500">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <span>100% Organic, pesticide-free produce</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <span>Need bulk quantities? <Link href="/enquiry" className="text-green-700 underline">Submit a bulk enquiry</Link></span>
            </div>
          </div>

          <div className="mt-auto pt-8 flex items-center gap-4">
            {/* Quantity Selector */}
            <div className="flex items-center border rounded-lg">
              <button
                type="button"
                disabled={product.stock === 0 || qty <= 1}
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="p-2.5 text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                aria-label="Decrease quantity"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="px-4 font-medium text-sm">{product.stock === 0 ? 0 : qty}</span>
              <button
                type="button"
                disabled={product.stock === 0 || qty >= product.stock}
                onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                className="p-2.5 text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                aria-label="Increase quantity"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <Button
              size="lg"
              disabled={product.stock === 0}
              onClick={handleAdd}
              className="flex-1 bg-green-600 hover:bg-green-700 text-white gap-2 disabled:opacity-50"
            >
              <ShoppingCart className="h-4 w-4" />
              {product.stock === 0 ? "Out of Stock" : "Add to Cart"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
