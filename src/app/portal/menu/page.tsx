"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  MagnifyingGlass,
  Plus,
  Minus,
  ShoppingCart,
  Trash,
  Coffee,
  WarningCircle,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { useCustomerPortal } from "@/hooks/useCustomerPortal";
import { useCartStore } from "@/store/cart.store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";

interface ProductItem {
  productId: number;
  name: string;
  description: string;
  category: string;
  price: number;
  image: string | null;
  availability: boolean;
}

const CATEGORY_LABELS: Record<string, string> = {
  ALL: "كل الأصناف",
  "Hot Drinks": "مشروبات ساخنة",
  "Cold Drinks": "مشروبات باردة",
  Food: "مأكولات",
  Snacks: "سناكس وحلويات",
  Beverages: "مشروبات",
};

export default function CustomerMenuPage() {
  const { data: portal, refetch: refetchPortal } = useCustomerPortal();
  const { data: productsRes, isLoading } = useQuery({
    queryKey: ["products", "available"],
    queryFn: () =>
      apiFetch<{ products: ProductItem[] }>("/api/products?available=true"),
  });

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [submitting, setSubmitting] = useState(false);

  const items = useCartStore((s) => s.items);
  const addItem = useCartStore((s) => s.addItem);
  const decrementItem = useCartStore((s) => s.decrementItem);
  const removeItem = useCartStore((s) => s.removeItem);
  const clearCart = useCartStore((s) => s.clearCart);

  const session = portal?.currentSession;
  const canOrder = session?.status === "ACTIVE" && !session.bill;

  const products = useMemo(
    () => productsRes?.products ?? [],
    [productsRes?.products]
  );

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ["ALL", ...Array.from(set)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesCat =
        selectedCategory === "ALL" || p.category === selectedCategory;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, selectedCategory, search]);

  const cartItemCount = items.reduce((acc, i) => acc + i.quantity, 0);
  const cartTotal = items.reduce((acc, i) => acc + i.price * i.quantity, 0);

  async function handlePlaceOrder() {
    if (items.length === 0) return;
    setSubmitting(true);
    try {
      await apiFetch("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          items: items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
          })),
        }),
      });
      clearCart();
      toast.success("تم إرسال طلبك بنجاح إلى الكاونتر وسيتم تنبيه الأدمن فورا.");
      refetchPortal();
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "تعذر إرسال الطلب."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
          قائمة المشروبات والمأكولات
        </h1>
        <p className="text-sm text-muted-foreground">
          تصفح المنتجات المتاحة. يمكنك إرسال أكثر من أوردر مستقل خلال جلستك النشطة.
        </p>
      </div>

      {!canOrder && (
        <div
          role="alert"
          style={{
            backgroundColor: "var(--status-warning-bg)",
            color: "var(--status-warning-fg)",
            borderColor: "var(--status-warning-border)",
          }}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm"
        >
          <div className="flex items-start gap-2.5">
            <WarningCircle size={20} weight="regular" aria-hidden="true" className="mt-0.5 shrink-0" />
            <p>
              {session?.bill
                ? "تم إصدار الفاتورة النهائية لجلستك، ولا يمكن إضافة طلبات جديدة."
                : "يجب أن تكون لديك جلسة نشطة ومعتمدة من الأدمن لتتمكن من إرسال الطلبات."}
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/portal">العودة إلى جلستي</Link>
          </Button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="min-w-0 lg:col-span-8 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <MagnifyingGlass
                size={18}
                weight="regular"
                aria-hidden="true"
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                placeholder="ابحث عن قهوة، شاي، ساندوتش..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pr-10"
                aria-label="البحث في القائمة"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? "bg-primary text-on-primary"
                      : "border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {CATEGORY_LABELS[cat] ?? cat}
                </button>
              ))}
            </div>
          </div>

          {isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-36 animate-pulse rounded-xl bg-muted" />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                لا توجد منتجات مطابقة لخيارات البحث الحالية.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {filteredProducts.map((product) => {
                const inCart = items.find((i) => i.productId === product.productId);
                return (
                  <Card
                    key={product.productId}
                    className="flex flex-col justify-between transition-colors hover:border-primary/40"
                  >
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <span className="inline-block rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {CATEGORY_LABELS[product.category] ?? product.category}
                          </span>
                          <h2 className="text-base font-bold">{product.name}</h2>
                        </div>
                        <span className="font-mono text-sm font-bold tabular-nums text-primary shrink-0">
                          {formatCurrency(product.price)}
                        </span>
                      </div>

                      {product.description && (
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {product.description}
                        </p>
                      )}

                      <div className="pt-2 flex items-center justify-end">
                        {!inCart ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={!canOrder}
                            onClick={() =>
                              addItem({
                                productId: product.productId,
                                name: product.name,
                                price: product.price,
                              })
                            }
                          >
                            <Plus size={15} weight="regular" aria-hidden="true" />
                            <span>إضافة للطلب</span>
                          </Button>
                        ) : (
                          <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/40 p-1">
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-9 w-9"
                              aria-label={`تقليل كمية ${product.name}`}
                              onClick={() => decrementItem(product.productId)}
                            >
                              <Minus size={14} weight="regular" aria-hidden="true" />
                            </Button>
                            <span className="w-6 text-center font-mono text-sm font-semibold tabular-nums">
                              {inCart.quantity}
                            </span>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-9 w-9"
                              aria-label={`زيادة كمية ${product.name}`}
                              onClick={() =>
                                addItem({
                                  productId: product.productId,
                                  name: product.name,
                                  price: product.price,
                                })
                              }
                            >
                              <Plus size={14} weight="regular" aria-hidden="true" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        <div className="min-w-0 lg:col-span-4 lg:sticky lg:top-22">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShoppingCart size={20} weight="regular" aria-hidden="true" className="text-primary" />
                  <CardTitle>سلة الطلب</CardTitle>
                </div>
                <span
                  aria-live="polite"
                  className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground"
                >
                  {cartItemCount} {cartItemCount === 1 ? "صنف" : "أصناف"}
                </span>
              </div>
              <CardDescription>
                يتم تسجيل كل طلب بشكل مستقل وإضافته تلقائيا لفاتورة جلستك.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              {items.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-muted-foreground">
                  <Coffee size={28} weight="regular" aria-hidden="true" />
                  <p>السلة فارغة حاليا. اختر أصنافا من القائمة لبدء طلب جديد.</p>
                </div>
              ) : (
                <>
                  <div className="divide-y divide-border">
                    {items.map((item) => (
                      <div
                        key={item.productId}
                        className="flex items-center justify-between gap-2 py-2.5 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-medium truncate">{item.name}</p>
                          <p className="font-mono text-xs text-muted-foreground tabular-nums">
                            {item.quantity} × {formatCurrency(item.price)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-sm font-semibold tabular-nums">
                            {formatCurrency(item.price * item.quantity)}
                          </span>
                          <button
                            type="button"
                            aria-label={`إزالة ${item.name} من السلة`}
                            onClick={() => removeItem(item.productId)}
                            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive cursor-pointer"
                          >
                            <Trash size={15} weight="regular" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-border pt-3 flex items-center justify-between text-base font-bold">
                    <span>إجمالي الطلب</span>
                    <span className="font-mono tabular-nums text-primary">
                      {formatCurrency(cartTotal)}
                    </span>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={clearCart}
                      disabled={submitting}
                    >
                      تفريغ
                    </Button>
                    <Button
                      type="button"
                      variant="accent"
                      className="flex-1"
                      disabled={!canOrder || submitting}
                      onClick={handlePlaceOrder}
                    >
                      {submitting ? "جاري إرسال الطلب..." : "تأكيد وإرسال الطلب"}
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
