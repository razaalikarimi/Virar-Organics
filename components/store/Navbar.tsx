"use client";

import Link from "next/link";
import { ShoppingCart, Leaf, Menu, X, LogOut, User as UserIcon } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useCart } from "@/lib/cart-context";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence } from "framer-motion";

export function Navbar() {
  const { user, logout } = useAuth();
  const { totalItems } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/60 border-b border-green-100 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 font-bold text-xl text-green-700">
            <Leaf className="h-6 w-6 text-green-500" />
            <span>Virar Organics</span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <Link href="/" className="text-gray-600 hover:text-green-700 transition-colors">
              Shop
            </Link>
            <Link href="/enquiry" className="text-gray-600 hover:text-green-700 transition-colors">
              Bulk Order
            </Link>
            {user?.role !== "CUSTOMER" && user && (
              <Link href="/admin" prefetch={false} className="text-gray-600 hover:text-green-700 transition-colors">
                Admin
              </Link>
            )}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-3">
            {/* Cart */}
            <Link href="/cart" className="relative p-2 rounded-full hover:bg-green-50 transition-colors">
              <ShoppingCart className="h-5 w-5 text-gray-700" />
              {totalItems > 0 && (
                <Badge className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 bg-green-600 text-white text-xs rounded-full">
                  {totalItems}
                </Badge>
              )}
            </Link>

            {/* Auth */}
            {user ? (
              <div className="hidden md:flex items-center gap-2">
                <Link href="/orders" prefetch={false}>
                  <Button variant="ghost" size="sm" className="gap-1 text-gray-700">
                    <UserIcon className="h-4 w-4" />
                    {user.name.split(" ")[0]}
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={logout}
                  className="text-gray-500 hover:text-red-600"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="hidden md:flex items-center gap-2">
                <Link href="/login">
                  <Button variant="ghost" size="sm">Login</Button>
                </Link>
                <Link href="/signup">
                  <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white">
                    Sign Up
                  </Button>
                </Link>
              </div>
            )}

            {/* Mobile menu toggle */}
            <button
              className="md:hidden p-2 rounded"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Toggle menu"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="md:hidden border-t border-green-100 overflow-hidden"
          >
            <div className="px-4 py-4 space-y-3 bg-white">
              <Link href="/" className="block text-gray-700 hover:text-green-700" onClick={() => setMenuOpen(false)}>Shop</Link>
              <Link href="/enquiry" className="block text-gray-700 hover:text-green-700" onClick={() => setMenuOpen(false)}>Bulk Order</Link>
              {user ? (
                <>
                  <Link href="/orders" className="block text-gray-700" onClick={() => setMenuOpen(false)}>My Orders</Link>
                  {user.role !== "CUSTOMER" && (
                    <Link href="/admin" className="block text-gray-700" onClick={() => setMenuOpen(false)}>Admin</Link>
                  )}
                  <button onClick={logout} className="text-red-600 text-sm">Logout</button>
                </>
              ) : (
                <>
                  <Link href="/login" className="block text-gray-700" onClick={() => setMenuOpen(false)}>Login</Link>
                  <Link href="/signup" className="block text-gray-700" onClick={() => setMenuOpen(false)}>Sign Up</Link>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
