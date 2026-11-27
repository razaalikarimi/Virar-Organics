"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Users,
  CalendarClock,
  Leaf,
  LogOut,
  ExternalLink,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout, loading } = useAuth();

  const navItems = [
    ...(user?.role === "ADMIN"
      ? [
          { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
          { href: "/admin/products", label: "Products", icon: Package },
          { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
        ]
      : []),
    { href: "/admin/leads", label: "CRM Leads", icon: Users },
    { href: "/admin/follow-ups", label: "Today's Follow-ups", icon: CalendarClock },
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-gray-50">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-gray-200 flex flex-col shrink-0">
        <div className="h-16 px-5 flex items-center justify-between border-b border-gray-100">
          <Link href="/" className="flex items-center gap-2 font-bold text-green-700">
            <Leaf className="h-5 w-5 text-green-600" />
            <span>Virar Admin</span>
          </Link>
          {user && (
            <Badge className="bg-green-100 text-green-800 text-[10px]">
              {user.role}
            </Badge>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-1 flex md:flex-col overflow-x-auto gap-1 md:gap-0">
          {!loading &&
            navItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                    active
                      ? "bg-green-50 text-green-800"
                      : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
        </nav>

        <div className="p-3 border-t border-gray-100 hidden md:flex flex-col gap-2">
          {user && (
            <div className="px-2 py-1 text-xs text-gray-500 truncate">
              Signed in as <span className="font-medium text-gray-800">{user.name}</span>
            </div>
          )}
          <div className="flex gap-2">
            <Link href="/" className="flex-1">
              <Button variant="outline" size="sm" className="w-full gap-1.5 text-xs">
                <ExternalLink className="h-3.5 w-3.5" />
                Store
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              onClick={logout}
              className="text-red-600 hover:text-red-700 hover:bg-red-50"
              aria-label="Logout"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-x-hidden">{children}</main>
    </div>
  );
}
