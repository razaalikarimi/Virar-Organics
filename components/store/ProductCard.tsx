"use client";

import Image from "next/image";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { motion } from "framer-motion";
import { formatPaise } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart-context";
import { toast } from "sonner";

type Product = {
  id: string;
  name: string;
  slug: string;
  priceInPaise: number;
  stock: number;
  imageUrl?: string | null;
  category: { name: string };
};

function StockBadge({ stock }: { stock: number }) {
  if (stock === 0) return <Badge variant="destructive">Out of stock</Badge>;
  if (stock <= 5) return <Badge className="bg-orange-100 text-orange-700 border-orange-200">Only {stock} left</Badge>;
  return <Badge className="bg-green-100 text-green-700 border-green-200">In stock</Badge>;
}

export function ProductCard({ product }: { product: Product }) {
  const { addItem } = useCart();

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault(); // prevent navigating to product page
    addItem({
      productId: product.id,
      name: product.name,
      priceInPaise: product.priceInPaise,
      quantity: 1,
      stock: product.stock,
      imageUrl: product.imageUrl,
      slug: product.slug,
    });
    toast.success("Added to cart", {
      description: product.name,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
    >
      <Link href={`/products/${product.slug}`} className="block group">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md transition-shadow">
          {/* Product Image */}
          <div className="relative h-48 bg-green-50">
            {product.imageUrl ? (
              <Image
                src={product.imageUrl}
                alt={product.name}
                fill
                className="object-cover group-hover:scale-105 transition-transform duration-300"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
              />
            ) : (
              <div className="flex items-center justify-center h-full text-green-200">
                <span className="text-6xl">🌿</span>
              </div>
            )}
            <div className="absolute top-2 left-2">
              <StockBadge stock={product.stock} />
            </div>
          </div>

          {/* Product Info */}
          <div className="p-4">
            <p className="text-xs text-green-600 font-medium uppercase tracking-wide mb-1">
              {product.category.name}
            </p>
            <h3 className="font-semibold text-gray-900 mb-2 line-clamp-2 text-sm">
              {product.name}
            </h3>
            <div className="flex items-center justify-between mt-auto">
              <span className="text-lg font-bold text-gray-900">
                {formatPaise(product.priceInPaise)}
              </span>
              <Button
                size="sm"
                disabled={product.stock === 0}
                onClick={handleAddToCart}
                className="bg-green-600 hover:bg-green-700 text-white disabled:opacity-50 gap-1"
              >
                <ShoppingCart className="h-4 w-4" />
                Add
              </Button>
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

/** Skeleton loader shown while products are fetching. */
export function ProductCardSkeleton() {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden animate-pulse">
      <div className="h-48 bg-gray-100" />
      <div className="p-4 space-y-2">
        <div className="h-3 bg-gray-100 rounded w-1/3" />
        <div className="h-4 bg-gray-100 rounded w-3/4" />
        <div className="h-4 bg-gray-100 rounded w-1/2" />
        <div className="flex justify-between mt-2">
          <div className="h-6 bg-gray-100 rounded w-1/4" />
          <div className="h-8 bg-gray-100 rounded w-1/3" />
        </div>
      </div>
    </div>
  );
}
