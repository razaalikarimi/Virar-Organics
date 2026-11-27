"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ShoppingBag, IndianRupee, Users, AlertTriangle } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { formatPaise, formatDateTime } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

type DashboardData = {
  stats: {
    todayOrders: number;
    monthRevenuePaise: number;
    newLeads: number;
  };
  lowStockProducts: Array<{ id: string; name: string; stock: number; slug: string }>;
  recentOrders: Array<{
    id: string;
    status: string;
    paymentMethod: string;
    totalAmountPaise: number;
    createdAt: string;
    user: { name: string };
  }>;
  chart: Array<{ date: string; orders: number; revenue: number }>;
};

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/dashboard")
      .then(async (res) => {
        if (!res.ok) {
          const d = await res.json();
          throw new Error(d.error || "Failed to load dashboard");
        }
        return res.json();
      })
      .then((d) => setData(d))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </div>
        <Skeleton className="h-72 rounded-xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-red-700">
        {error || "Unable to load dashboard"}
      </div>
    );
  }

  const chartData = data.chart.map((c) => ({
    date: c.date.slice(5), // MM-DD
    orders: c.orders,
    revenueRs: Math.round(c.revenue / 100),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
        <p className="text-sm text-gray-500">
          Metrics use IST (Asia/Kolkata) boundaries. Revenue excludes cancelled orders.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Orders Today (IST)</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">
                {data.stats.todayOrders}
              </p>
            </div>
            <div className="p-3 bg-green-100 text-green-700 rounded-xl">
              <ShoppingBag className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Revenue This Month</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">
                {formatPaise(data.stats.monthRevenuePaise)}
              </p>
            </div>
            <div className="p-3 bg-emerald-100 text-emerald-700 rounded-xl">
              <IndianRupee className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">New Bulk Leads</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">
                {data.stats.newLeads}
              </p>
            </div>
            <div className="p-3 bg-blue-100 text-blue-700 rounded-xl">
              <Users className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Chart + Low Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Last 7 Days Revenue (₹)</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {chartData.length === 0 ? (
              <div className="flex items-center justify-center h-full text-sm text-gray-400">
                No orders in the last 7 days
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="revenueRs" name="Revenue (₹)" fill="#16a34a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-orange-500" />
              Low Stock (&lt; 10)
            </CardTitle>
            <Link href="/admin/products" className="text-xs text-green-700 hover:underline">
              Manage
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.lowStockProducts.length === 0 ? (
              <p className="text-sm text-gray-500">All products well-stocked.</p>
            ) : (
              data.lowStockProducts.map((p) => (
                <div key={p.id} className="flex items-center justify-between text-sm">
                  <span className="text-gray-700 truncate pr-2">{p.name}</span>
                  <Badge
                    variant={p.stock === 0 ? "destructive" : "outline"}
                    className={
                      p.stock > 0 ? "bg-orange-50 text-orange-700 border-orange-200" : ""
                    }
                  >
                    {p.stock} left
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Orders */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Recent Orders</CardTitle>
          <Link href="/admin/orders" className="text-xs text-green-700 hover:underline">
            View all
          </Link>
        </CardHeader>
        <CardContent className="space-y-3">
          {data.recentOrders.map((o) => (
            <div
              key={o.id}
              className="flex items-center justify-between text-sm border-b last:border-0 pb-2 last:pb-0"
            >
              <div>
                <span className="font-mono font-medium">#{o.id.slice(-6).toUpperCase()}</span>{" "}
                <span className="text-gray-600">— {o.user.name}</span>
                <p className="text-xs text-gray-400">{formatDateTime(o.createdAt)}</p>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant="outline">{o.status}</Badge>
                <span className="font-semibold">{formatPaise(o.totalAmountPaise)}</span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
