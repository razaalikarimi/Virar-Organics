"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Send, Leaf } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";

type ProductOption = {
  id: string;
  name: string;
};

export default function BulkEnquiryPage() {
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [customProductName, setCustomProductName] = useState("");
  const [quantity, setQuantity] = useState(10);
  const [message, setMessage] = useState("");
  const [honeypot, setHoneypot] = useState(""); // hidden anti-bot field

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/products?limit=50")
      .then((r) => r.json())
      .then((data) => setProducts(data.products ?? []))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const chosen = products.find((p) => p.id === selectedProductId);
    const productName = chosen ? chosen.name : customProductName.trim();
    if (!productName) {
      setError("Please select or enter a product name");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          email: email.trim() || undefined,
          productId: chosen ? chosen.id : undefined,
          productName,
          quantity: Number(quantity),
          message: message.trim() || undefined,
          honeypot,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to submit enquiry");
        return;
      }

      setSubmitted(true);
      toast.success("Enquiry submitted! Our sales team will reach out shortly.");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <CheckCircle2 className="h-14 w-14 text-green-600 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-gray-900">Enquiry Received!</h1>
        <p className="text-gray-600 mt-2">
          Thank you, <span className="font-medium">{name}</span>. Your bulk order enquiry
          has been logged in our CRM and our sales team will contact you on{" "}
          <span className="font-medium">{phone}</span>.
        </p>
        <Button
          className="mt-6 bg-green-600 hover:bg-green-700 text-white"
          onClick={() => {
            setSubmitted(false);
            setName("");
            setPhone("");
            setEmail("");
            setMessage("");
          }}
        >
          Submit Another Enquiry
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 text-green-700 text-sm font-medium mb-1">
            <Leaf className="h-4 w-4" />
            Wholesale & Events
          </div>
          <CardTitle className="text-2xl">Bulk Order Enquiry</CardTitle>
          <CardDescription>
            Ordering for a restaurant, wedding, or retail store? Get custom wholesale pricing.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-md bg-red-50 border border-red-200 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* Honeypot field — invisible to humans, bots auto-fill it */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="website">Website</label>
              <input
                id="website"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">Your Name *</Label>
                <Input
                  id="name"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Priya Sharma"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Mobile Number (10 digits) *</Label>
                <Input
                  id="phone"
                  required
                  pattern="[6-9][0-9]{9}"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">Email (optional)</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="priya@example.com"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="product">Product *</Label>
                <select
                  id="product"
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">-- Custom / Other Product --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="quantity">Estimated Quantity (units/kg) *</Label>
                <Input
                  id="quantity"
                  type="number"
                  required
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                />
              </div>
            </div>

            {!selectedProductId && (
              <div className="space-y-1.5">
                <Label htmlFor="customProductName">Specify Product Name *</Label>
                <Input
                  id="customProductName"
                  required
                  value={customProductName}
                  onChange={(e) => setCustomProductName(e.target.value)}
                  placeholder="e.g., Organic Jaggery Powder 25kg"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="message">Message / Delivery Timeline</Label>
              <textarea
                id="message"
                rows={3}
                maxLength={1000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us your delivery location, packaging preference, or timeline..."
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full bg-green-600 hover:bg-green-700 text-white gap-2"
            >
              <Send className="h-4 w-4" />
              {submitting ? "Submitting..." : "Submit Bulk Enquiry"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
