"use client";

import { useEffect, useState, useCallback } from "react";
import { formatPaise, formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";

type Order = {
  id: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  totalAmountPaise: number;
  createdAt: string;
  user: { name: string; email: string };
  orderItems: Array<{ nameSnapshot: string; quantity: number }>;
};

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  PENDING: ["PAID", "CANCELLED"],
  PAID: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

const STATUS_BADGE: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-800 border-yellow-200",
  PAID: "bg-blue-100 text-blue-800 border-blue-200",
  SHIPPED: "bg-purple-100 text-purple-800 border-purple-200",
  DELIVERED: "bg-green-100 text-green-800 border-green-200",
  CANCELLED: "bg-red-100 text-red-800 border-red-200",
};

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const qs = statusFilter !== "ALL" ? `?status=${statusFilter}` : "";
      const res = await fetch(`/api/orders${qs}`);
      const data = await res.json();
      setOrders(data.orders ?? []);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleTransition = async (orderId: string, nextStatus: string) => {
    if (
      nextStatus === "CANCELLED" &&
      !confirm("Cancel this order and restore stock to inventory?")
    ) {
      return;
    }

    const res = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Failed to update order");
      return;
    }
    toast.success(data.message || `Order marked as ${nextStatus}`);
    loadOrders();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Orders</h1>
          <p className="text-sm text-gray-500">
            Valid status transitions only. Cancelling restores stock once atomically.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {["ALL", "PENDING", "PAID", "SHIPPED", "DELIVERED", "CANCELLED"].map((s) => (
            <Button
              key={s}
              size="sm"
              variant={statusFilter === s ? "default" : "outline"}
              className={statusFilter === s ? "bg-green-600 hover:bg-green-700 text-white" : ""}
              onClick={() => setStatusFilter(s)}
            >
              {s}
            </Button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order ID</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Items</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Transition</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-gray-400">
                  Loading orders...
                </TableCell>
              </TableRow>
            ) : orders.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-gray-400">
                  No orders found.
                </TableCell>
              </TableRow>
            ) : (
              orders.map((o) => {
                const transitions = ALLOWED_TRANSITIONS[o.status] ?? [];
                return (
                  <TableRow key={o.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      #{o.id.slice(-8).toUpperCase()}
                      <div className="text-[11px] font-normal text-gray-400">
                        {formatDateTime(o.createdAt)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm font-medium">{o.user?.name ?? "Customer"}</div>
                      <div className="text-xs text-gray-400">{o.user?.email}</div>
                    </TableCell>
                    <TableCell className="text-xs text-gray-600 max-w-xs truncate">
                      {o.orderItems.map((i) => `${i.nameSnapshot} × ${i.quantity}`).join(", ")}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">
                        {o.paymentMethod} ({o.paymentStatus})
                      </Badge>
                    </TableCell>
                    <TableCell className="font-semibold">
                      {formatPaise(o.totalAmountPaise)}
                    </TableCell>
                    <TableCell>
                      <Badge className={STATUS_BADGE[o.status] ?? ""}>{o.status}</Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-1.5 whitespace-nowrap">
                      {transitions.length === 0 ? (
                        <span className="text-xs text-gray-400">Final</span>
                      ) : (
                        transitions.map((next) => (
                          <Button
                            key={next}
                            size="sm"
                            variant={next === "CANCELLED" ? "destructive" : "outline"}
                            onClick={() => handleTransition(o.id, next)}
                            className="text-xs h-7"
                          >
                            Mark {next}
                          </Button>
                        ))
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
