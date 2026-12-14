"use client";

import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, PencilSimple, Trash, SlidersHorizontal } from "@phosphor-icons/react";
import { toast } from "sonner";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatCurrency } from "@/lib/utils";

interface ProductRow {
  productId: number;
  name: string;
  description: string;
  category: string;
  price: number;
  image: string | null;
  availability: boolean;
}

interface SettingsRes {
  settings: {
    workspaceName: string;
    defaultHourlyRate: string;
    currency: string;
  };
}

export default function AdminProductsPage() {
  const queryClient = useQueryClient();

  const { data: productsRes, isLoading } = useQuery({
    queryKey: ["admin", "products"],
    queryFn: () => apiFetch<{ products: ProductRow[] }>("/api/products"),
  });

  const { data: settingsRes } = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: () => apiFetch<SettingsRes>("/api/settings"),
  });

  const [hourlyRate, setHourlyRate] = useState("30.00");
  const [savingRate, setSavingRate] = useState(false);

  useEffect(() => {
    if (settingsRes?.settings?.defaultHourlyRate) {
      setHourlyRate(settingsRes.settings.defaultHourlyRate);
    }
  }, [settingsRes]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("مشروبات ساخنة");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [availability, setAvailability] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);

  function openCreate() {
    setEditing(null);
    setName("");
    setCategory("مشروبات ساخنة");
    setDescription("");
    setPrice("");
    setAvailability(true);
    setModalOpen(true);
  }

  function openEdit(p: ProductRow) {
    setEditing(p);
    setName(p.name);
    setCategory(p.category);
    setDescription(p.description);
    setPrice(String(p.price));
    setAvailability(p.availability);
    setModalOpen(true);
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setSavingProduct(true);
    try {
      const payload = {
        name,
        category,
        description,
        price: Number(price),
        availability,
      };
      if (editing) {
        await apiFetch(`/api/products/${editing.productId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        toast.success(`تم تحديث الصنف "${name}".`);
      } else {
        await apiFetch("/api/products", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success(`تمت إضافة "${name}" إلى القائمة.`);
      }
      setModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "تعذر حفظ المنتج.");
    } finally {
      setSavingProduct(false);
    }
  }

  async function toggleAvailability(p: ProductRow) {
    try {
      await apiFetch(`/api/products/${p.productId}`, {
        method: "PATCH",
        body: JSON.stringify({ availability: !p.availability }),
      });
      toast.success(
        `تم تعديل حالة "${p.name}" إلى: ${!p.availability ? "متاح" : "غير متاح"}.`
      );
      queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "تعذر تحديث التوفر.");
    }
  }

  async function handleDelete(p: ProductRow) {
    try {
      const res = await apiFetch<{ deleted: boolean; disabled?: boolean; message?: string }>(
        `/api/products/${p.productId}`,
        { method: "DELETE" }
      );
      toast.success(res.message || `تم حذف "${p.name}".`);
      queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "تعذر حذف المنتج.");
    }
  }

  async function handleSaveRate(e: React.FormEvent) {
    e.preventDefault();
    setSavingRate(true);
    try {
      await apiFetch("/api/settings", {
        method: "PATCH",
        body: JSON.stringify({ defaultHourlyRate: Number(hourlyRate) }),
      });
      toast.success(
        `تم تحديث سعر الساعة الافتراضي إلى ${Number(hourlyRate).toFixed(2)} ج.م / ساعة.`
      );
      queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "تعذر تحديث سعر الساعة.");
    } finally {
      setSavingRate(false);
    }
  }

  const products = productsRes?.products ?? [];
  const categorySuggestions = Array.from(
    new Set([
      "مشروبات ساخنة",
      "مشروبات باردة",
      "مأكولات",
      "سناكس وحلويات",
      ...products.map((p) => p.category.trim()).filter(Boolean),
    ])
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            إدارة القائمة والأسعار
          </h1>
          <p className="text-sm text-muted-foreground">
            تحكم في المنتجات المتاحة وأسعارها، وحدد سعر الساعة الافتراضي لجلسات مساحة العمل.
          </p>
        </div>

        <Button type="button" onClick={openCreate}>
          <Plus size={16} weight="regular" aria-hidden="true" />
          <span>إضافة منتج جديد</span>
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <SlidersHorizontal size={18} weight="regular" aria-hidden="true" className="text-primary" />
            <span>سعر الساعة لجلسات العمل</span>
          </CardTitle>
          <CardDescription>
            يطبق على جميع الجلسات الجديدة مع احتساب نسبي دقيق بالدقيقة دون تقريب لأعلى.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveRate} className="flex flex-wrap items-end gap-3">
            <div className="w-52 space-y-1.5">
              <Label htmlFor="hourly-rate">سعر الساعة (ج.م)</Label>
              <Input
                id="hourly-rate"
                type="number"
                step="0.50"
                min="1"
                required
                dir="ltr"
                className="font-mono text-right"
                value={hourlyRate}
                onChange={(e) => setHourlyRate(e.target.value)}
              />
            </div>
            <Button type="submit" variant="outline" disabled={savingRate}>
              {savingRate ? "جاري الحفظ..." : "تحديث سعر الساعة"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              جاري تحميل قائمة المنتجات...
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>المنتج</TableHead>
                  <TableHead>القسم</TableHead>
                  <TableHead>السعر</TableHead>
                  <TableHead>الحالة</TableHead>
                  <TableHead className="text-left">الإجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((p) => (
                  <TableRow key={p.productId}>
                    <TableCell>
                      <p className="font-semibold">{p.name}</p>
                      {p.description && (
                        <p className="text-xs text-muted-foreground max-w-md truncate">
                          {p.description}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-muted-foreground">
                      {p.category}
                    </TableCell>
                    <TableCell className="font-mono font-semibold tabular-nums">
                      {formatCurrency(p.price)}
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => toggleAvailability(p)}
                        className="cursor-pointer"
                        title="اضغط لتبديل التوفر"
                      >
                        <StatusBadge
                          status={p.availability ? "AVAILABLE" : "CANCELLED"}
                        />
                      </button>
                    </TableCell>
                    <TableCell className="text-left">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEdit(p)}
                        >
                          <PencilSimple size={14} weight="regular" aria-hidden="true" />
                          <span>تعديل</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="h-9 w-9 text-destructive hover:text-destructive"
                          aria-label={`حذف ${p.name}`}
                          onClick={() => handleDelete(p)}
                        >
                          <Trash size={14} weight="regular" aria-hidden="true" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? `تعديل المنتج: ${editing.name}` : "إضافة منتج جديد للقائمة"}
            </DialogTitle>
            <DialogDescription>
              المنتجات المتاحة تظهر فورا في قائمة العملاء.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveProduct} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="prod-name">اسم المنتج</Label>
              <Input
                id="prod-name"
                required
                placeholder="مثال: إسبريسو دبل"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="prod-cat">القسم</Label>
                <Input
                  id="prod-cat"
                  list="product-categories-list"
                  required
                  placeholder="مشروبات ساخنة، مشروبات باردة، مأكولات"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
                <datalist id="product-categories-list">
                  {categorySuggestions.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-price">السعر (ج.م)</Label>
                <Input
                  id="prod-price"
                  type="number"
                  step="0.50"
                  min="1"
                  required
                  dir="ltr"
                  className="font-mono text-right"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-desc">وصف قصير</Label>
              <Input
                id="prod-desc"
                placeholder="وصف مختصر للمنتج"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <label className="flex items-center gap-2.5 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={availability}
                onChange={(e) => setAvailability(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-primary"
              />
              <span>متاح حاليا في قائمة العملاء</span>
            </label>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                إلغاء
              </Button>
              <Button type="submit" disabled={savingProduct}>
                {savingProduct ? "جاري الحفظ..." : editing ? "حفظ التعديلات" : "إضافة المنتج"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
