"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, Pencil, Trash2, Boxes, History } from "lucide-react";
import { formatPaise, formatDateTime, rupeesToPaise, paiseToRupees } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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

type Product = {
  id: string;
  name: string;
  slug: string;
  description: string;
  priceInPaise: number;
  stock: number;
  categoryId: string;
  imageUrl?: string | null;
  isActive: boolean;
  category: { name: string };
  _count: { orderItems: number };
};

type Category = { id: string; name: string };

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  // Add/Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [priceRs, setPriceRs] = useState("100");
  const [stock, setStock] = useState("10");
  const [categoryId, setCategoryId] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  // Stock Adjust Modal
  const [stockModalProduct, setStockModalProduct] = useState<Product | null>(null);
  const [delta, setDelta] = useState("5");
  const [reason, setReason] = useState("Restock from farm");

  // Stock Movement History Modal
  const [historyProduct, setHistoryProduct] = useState<string | null>(null);
  const [movements, setMovements] = useState<
    Array<{ id: string; delta: number; reason: string; createdAt: string }>
  >([]);

  const openHistory = async (p: Product) => {
    setHistoryProduct(p.name);
    setMovements([]);
    const res = await fetch(`/api/admin/products/${p.id}`);
    if (res.ok) {
      const data = await res.json();
      setMovements(data.product?.stockMovements ?? []);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        fetch("/api/admin/products"),
        fetch("/api/categories"),
      ]);
      const prodData = await prodRes.json();
      const catData = await catRes.json();
      setProducts(prodData.products ?? []);
      setCategories(catData.categories ?? []);
      if (catData.categories?.length && !categoryId) {
        setCategoryId(catData.categories[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [categoryId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openAdd = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setPriceRs("100");
    setStock("10");
    setImageUrl("");
    if (categories.length) setCategoryId(categories[0].id);
    setFormOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setDescription(p.description);
    setPriceRs(String(paiseToRupees(p.priceInPaise)));
    setStock(String(p.stock));
    setCategoryId(p.categoryId);
    setImageUrl(p.imageUrl ?? "");
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name,
      description,
      priceInPaise: rupeesToPaise(Number(priceRs)),
      stock: Number(stock),
      categoryId,
      imageUrl: imageUrl.trim() || "",
    };

    const res = await fetch(
      editing ? `/api/admin/products/${editing.id}` : "/api/admin/products",
      {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Failed to save product");
      return;
    }

    toast.success(editing ? "Product updated" : "Product created");
    setFormOpen(false);
    loadData();
  };

  const handleDelete = async (p: Product) => {
    if (!confirm(`Delete "${p.name}"? (Soft-deleted if it has existing orders)`)) return;
    const res = await fetch(`/api/admin/products/${p.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Delete failed");
      return;
    }
    toast.success(data.message);
    loadData();
  };

  const handleStockAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockModalProduct) return;

    const res = await fetch(`/api/admin/products/${stockModalProduct.id}/stock`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ delta: Number(delta), reason }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Failed to adjust stock");
      return;
    }
    toast.success(`Stock updated to ${data.product.stock}`);
    setStockModalProduct(null);
    loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Products & Inventory</h1>
          <p className="text-sm text-gray-500">
            Manage catalog, pricing, and audited stock movements.
          </p>
        </div>
        <Button onClick={openAdd} className="bg-green-600 hover:bg-green-700 text-white gap-2">
          <Plus className="h-4 w-4" />
          Add Product
        </Button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Stock</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-gray-400">
                  Loading products...
                </TableCell>
              </TableRow>
            ) : (
              products.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell className="text-sm text-gray-500">{p.category.name}</TableCell>
                  <TableCell>{formatPaise(p.priceInPaise)}</TableCell>
                  <TableCell>
                    <Badge
                      variant={p.stock === 0 ? "destructive" : "outline"}
                      className={
                        p.stock > 0 && p.stock <= 5
                          ? "bg-orange-50 text-orange-700 border-orange-200"
                          : ""
                      }
                    >
                      {p.stock}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={p.isActive ? "default" : "secondary"}>
                      {p.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right space-x-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setStockModalProduct(p);
                        setDelta("5");
                        setReason("Restock from farm");
                      }}
                      title="Adjust stock"
                    >
                      <Boxes className="h-4 w-4 text-green-700" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openHistory(p)}
                      title="Stock movement history"
                    >
                      <History className="h-4 w-4 text-blue-600" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => openEdit(p)} title="Edit">
                      <Pencil className="h-4 w-4 text-gray-600" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(p)}
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Product" : "Add Product"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full h-10 rounded-md border border-input px-3 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Price (₹)</Label>
                <Input
                  type="number"
                  step="0.01"
                  required
                  min="1"
                  value={priceRs}
                  onChange={(e) => setPriceRs(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Stock</Label>
                <Input
                  type="number"
                  required
                  min="0"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Image URL (optional)</Label>
              <Input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <textarea
                required
                minLength={10}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-md border border-input px-3 py-2 text-sm"
              />
            </div>
            <Button type="submit" className="w-full bg-green-600 hover:bg-green-700 text-white">
              {editing ? "Save Changes" : "Create Product"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Stock Adjust Dialog */}
      <Dialog
        open={Boolean(stockModalProduct)}
        onOpenChange={(open) => !open && setStockModalProduct(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adjust Stock: {stockModalProduct?.name}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleStockAdjust} className="space-y-4">
            <p className="text-sm text-gray-500">
              Current stock: <strong>{stockModalProduct?.stock}</strong>
            </p>
            <div className="space-y-1.5">
              <Label>Delta (use negative to subtract)</Label>
              <Input
                type="number"
                required
                value={delta}
                onChange={(e) => setDelta(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Reason (logged in StockMovement)</Label>
              <Input
                required
                minLength={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full bg-green-600 hover:bg-green-700 text-white">
              Apply Stock Adjustment
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      {/* Stock Movement History Dialog */}
      <Dialog
        open={Boolean(historyProduct)}
        onOpenChange={(open) => !open && setHistoryProduct(null)}
      >
        <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Stock Audit Log: {historyProduct}</DialogTitle>
          </DialogHeader>
          {movements.length === 0 ? (
            <p className="text-sm text-gray-500 py-4">No stock movements recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {movements.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between text-sm border-b pb-2 last:border-0"
                >
                  <div>
                    <p className="font-medium text-gray-800">{m.reason}</p>
                    <p className="text-xs text-gray-400">{formatDateTime(m.createdAt)}</p>
                  </div>
                  <Badge
                    className={
                      m.delta > 0
                        ? "bg-green-100 text-green-800"
                        : "bg-red-100 text-red-800"
                    }
                  >
                    {m.delta > 0 ? `+${m.delta}` : m.delta}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
