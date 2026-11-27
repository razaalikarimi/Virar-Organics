"use client";

import { useEffect, useState, useCallback } from "react";
import { MessageSquarePlus, Phone, Calendar } from "lucide-react";
import { formatDate, formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

type Lead = {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  productName: string;
  quantity: number;
  message?: string | null;
  status: "NEW" | "CONTACTED" | "CONVERTED" | "LOST";
  followUpDate?: string | null;
  createdAt: string;
  notes?: Array<{ id: string; note: string; createdAt: string; author?: { name: string } }>;
};

const LEAD_BADGE: Record<string, string> = {
  NEW: "bg-blue-100 text-blue-800 border-blue-200",
  CONTACTED: "bg-yellow-100 text-yellow-800 border-yellow-200",
  CONVERTED: "bg-green-100 text-green-800 border-green-200",
  LOST: "bg-gray-100 text-gray-700 border-gray-200",
};

export default function AdminLeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);

  // Lead detail & notes modal
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [noteText, setNoteText] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");

  const loadLeads = useCallback(async () => {
    setLoading(true);
    try {
      const qs = statusFilter !== "ALL" ? `?status=${statusFilter}` : "";
      const res = await fetch(`/api/leads${qs}`);
      const data = await res.json();
      setLeads(data.leads ?? []);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  const openLeadDetail = async (id: string) => {
    const res = await fetch(`/api/leads/${id}`);
    const data = await res.json();
    if (res.ok && data.lead) {
      setSelectedLead(data.lead);
      setNoteText("");
      setFollowUpDate(
        data.lead.followUpDate
          ? new Date(data.lead.followUpDate).toISOString().slice(0, 10)
          : ""
      );
    }
  };

  const handleStatusChange = async (leadId: string, status: string) => {
    const res = await fetch(`/api/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast.success(`Lead status updated to ${status}`);
      if (selectedLead?.id === leadId) {
        openLeadDetail(leadId);
      }
      loadLeads();
    } else {
      toast.error("Failed to update status");
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead) return;

    const res = await fetch(`/api/leads/${selectedLead.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        note: noteText,
        followUpDate: followUpDate ? new Date(`${followUpDate}T10:00:00+05:30`).toISOString() : null,
      }),
    });

    if (res.ok) {
      toast.success("Note & follow-up saved");
      setNoteText("");
      openLeadDetail(selectedLead.id);
      loadLeads();
    } else {
      toast.error("Failed to save note");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">CRM Leads</h1>
          <p className="text-sm text-gray-500">
            Track bulk order enquiries, log call notes, and schedule follow-ups.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {["ALL", "NEW", "CONTACTED", "CONVERTED", "LOST"].map((s) => (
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
              <TableHead>Lead</TableHead>
              <TableHead>Product & Qty</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Follow-up</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-gray-400">
                  Loading leads...
                </TableCell>
              </TableRow>
            ) : leads.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-gray-400">
                  No leads found.
                </TableCell>
              </TableRow>
            ) : (
              leads.map((lead) => (
                <TableRow key={lead.id}>
                  <TableCell>
                    <div className="font-medium text-gray-900">{lead.name}</div>
                    <div className="text-xs text-gray-500 flex items-center gap-1">
                      <Phone className="h-3 w-3" /> {lead.phone}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm font-medium">{lead.productName}</div>
                    <div className="text-xs text-gray-500">Qty: {lead.quantity}</div>
                  </TableCell>
                  <TableCell>
                    <Badge className={LEAD_BADGE[lead.status] ?? ""}>{lead.status}</Badge>
                  </TableCell>
                  <TableCell className="text-sm text-gray-600">
                    {lead.followUpDate ? (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-gray-400" />
                        {formatDate(lead.followUpDate)}
                      </span>
                    ) : (
                      <span className="text-gray-400 text-xs">Not set</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openLeadDetail(lead.id)}
                      className="gap-1.5 text-xs"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                      Notes & Status
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Lead Detail + Notes Timeline Dialog */}
      <Dialog
        open={Boolean(selectedLead)}
        onOpenChange={(open) => !open && setSelectedLead(null)}
      >
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedLead?.name} — Lead Details</DialogTitle>
          </DialogHeader>

          {selectedLead && (
            <div className="space-y-5">
              <div className="p-3 rounded-lg bg-gray-50 text-sm space-y-1">
                <p>
                  <strong>Product:</strong> {selectedLead.productName} (Qty: {selectedLead.quantity})
                </p>
                <p>
                  <strong>Phone:</strong> {selectedLead.phone}{" "}
                  {selectedLead.email && `• ${selectedLead.email}`}
                </p>
                {selectedLead.message && (
                  <p className="text-gray-600 italic">"{selectedLead.message}"</p>
                )}
              </div>

              {/* Status selector */}
              <div className="space-y-1.5">
                <Label>Lead Status</Label>
                <div className="flex flex-wrap gap-2">
                  {(["NEW", "CONTACTED", "CONVERTED", "LOST"] as const).map((s) => (
                    <Button
                      key={s}
                      type="button"
                      size="sm"
                      variant={selectedLead.status === s ? "default" : "outline"}
                      className={
                        selectedLead.status === s ? "bg-green-600 hover:bg-green-700 text-white" : ""
                      }
                      onClick={() => handleStatusChange(selectedLead.id, s)}
                    >
                      {s}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Notes Timeline */}
              <div className="space-y-2">
                <Label>Notes Timeline</Label>
                {selectedLead.notes && selectedLead.notes.length > 0 ? (
                  <div className="space-y-2 max-h-44 overflow-y-auto border rounded-lg p-3 bg-white">
                    {selectedLead.notes.map((n) => (
                      <div key={n.id} className="text-sm border-b last:border-0 pb-2 last:pb-0">
                        <p className="text-gray-800">{n.note}</p>
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          {n.author?.name ?? "Staff"} • {formatDateTime(n.createdAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400">No notes yet.</p>
                )}
              </div>

              {/* Add Note + Follow-up */}
              <form onSubmit={handleAddNote} className="space-y-3 border-t pt-4">
                <div className="space-y-1.5">
                  <Label>Add Call / Follow-up Note</Label>
                  <textarea
                    required
                    rows={2}
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="e.g. Spoke with customer, sending bulk rate card..."
                    className="w-full rounded-md border border-input px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Next Follow-up Date (optional)</Label>
                  <Input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full bg-green-600 hover:bg-green-700 text-white">
                  Save Note & Follow-up
                </Button>
              </form>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
