"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, AlertCircle, Phone, ArrowRight } from "lucide-react";
import { formatDate, getISTStartOfDay } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type Lead = {
  id: string;
  name: string;
  phone: string;
  productName: string;
  quantity: number;
  status: string;
  followUpDate: string;
  notes?: Array<{ note: string }>;
};

export default function FollowUpsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/leads?today=true")
      .then((r) => r.json())
      .then((data) => {
        // Exclude CONVERTED/LOST from active follow-up queue
        const active = (data.leads ?? []).filter(
          (l: Lead) => l.status !== "CONVERTED" && l.status !== "LOST"
        );
        setLeads(active);
      })
      .finally(() => setLoading(false));
  }, []);

  const istStartOfToday = getISTStartOfDay();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Today&apos;s Follow-ups</h1>
          <p className="text-sm text-gray-500">
            Leads scheduled for today or overdue. Overdue follow-ups are highlighted.
          </p>
        </div>
        <Link href="/admin/leads">
          <Button variant="outline" size="sm" className="gap-1.5">
            All Leads <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      {loading ? (
        <p className="text-sm text-gray-400">Loading follow-ups...</p>
      ) : leads.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <CalendarClock className="h-12 w-12 text-green-300 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-gray-800">All caught up!</h2>
          <p className="text-sm text-gray-500 mt-1">
            No pending follow-ups due today or overdue.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {leads.map((lead) => {
            const isOverdue = new Date(lead.followUpDate) < istStartOfToday;
            return (
              <Card
                key={lead.id}
                className={
                  isOverdue
                    ? "border-red-300 bg-red-50/40"
                    : "border-green-200 bg-white"
                }
              >
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-gray-900">{lead.name}</h3>
                        {isOverdue ? (
                          <Badge variant="destructive" className="gap-1 text-[11px]">
                            <AlertCircle className="h-3 w-3" />
                            Overdue
                          </Badge>
                        ) : (
                          <Badge className="bg-green-100 text-green-800 text-[11px]">
                            Due Today
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 flex items-center gap-1 mt-1">
                        <Phone className="h-3 w-3" /> {lead.phone}
                      </p>
                    </div>
                    <Badge variant="outline">{lead.status}</Badge>
                  </div>

                  <div className="text-sm text-gray-700">
                    <strong>{lead.productName}</strong> — Qty: {lead.quantity}
                  </div>

                  {lead.notes?.[0] && (
                    <p className="text-xs text-gray-500 bg-white/80 p-2 rounded border">
                      Last note: {lead.notes[0].note}
                    </p>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t text-xs text-gray-500">
                    <span>Follow-up: {formatDate(lead.followUpDate)}</span>
                    <Link href="/admin/leads" className="text-green-700 font-medium hover:underline">
                      Open in CRM →
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
