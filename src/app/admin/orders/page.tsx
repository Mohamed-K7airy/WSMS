"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CookingPot,
  BellRinging,
  CheckCircle,
  ArrowLeft,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatCurrency, formatDateTime } from "@/lib/utils";

interface AdminOrderRow {
  orderId: number;
  sessionId: number;
  sessionStatus: string;
  checkoutRequested: boolean;
  tableNumber: number;
  customerName: string;
  status: "PENDING" | "PREPARING" | "READY" | "DELIVERED" | "CANCELLED";
  totalAmount: number;
  createdAt: string;
  items: {
    orderItemId: number;
    productName: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }[];
}

const FILTERS = [
  { key: "ACTIVE_QUEUE", label: "الطابور النشط" },
  { key: "ALL", label: "الكل" },
  { key: "PENDING", label: "قيد الانتظار" },
  { key: "PREPARING", label: "جاري التحضير" },
  { key: "READY", label: "جاهز للتسليم" },
  { key: "DELIVERED", label: "تم التسليم" },
  { key: "CANCELLED", label: "ملغي" },
] as const;

const STATUS_AR: Record<string, string> = {
  PREPARING: "جاري التحضير",
  READY: "جاهز للتسليم",
  DELIVERED: "تم التسليم",
};

export default function AdminOrdersPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("ACTIVE_QUEUE");
  const [busyId, setBusyId] = useState<number | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "orders"],
    queryFn: () => apiFetch<{ orders: AdminOrderRow[] }>("/api/orders"),
    refetchInterval: 4000,
  });

  async function advanceOrder(
    orderId: number,
    nextStatus: "PREPARING" | "READY" | "DELIVERED"
  ) {
    setBusyId(orderId);
    try {
      const res = await apiFetch<{ order: { billGenerated?: boolean } }>(
        `/api/orders/${orderId}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      toast.success(
        res.order?.billGenerated
          ? `تم تسليم الطلب #${orderId} وإصدار الفاتورة النهائية تلقائيا للعميل.`
          : `تم تحديث حالة الطلب #${orderId} إلى: ${STATUS_AR[nextStatus]}.`
      );
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    } catch (err) {
      toast.error(
        err instanceof ApiClientError
          ? err.message
          : "تعذر تحديث حالة الطلب."
      );
    } finally {
      setBusyId(null);
    }
  }

  const allOrders = data?.orders ?? [];
  const orders = allOrders.filter((o) => {
    if (filter === "ALL") return true;
    if (filter === "ACTIVE_QUEUE") {
      return (
        o.status === "PENDING" ||
        o.status === "PREPARING" ||
        o.status === "READY"
      );
    }
    return o.status === filter;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            طابور الأوردرات المباشر
          </h1>
          <p className="text-sm text-muted-foreground">
            تابع الطلبات وحركها عبر المراحل: قيد الانتظار، جاري التحضير، جاهز للتسليم، تم التسليم.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                filter === f.key
                  ? "bg-primary text-on-primary"
                  : "border border-border bg-card text-muted-foreground hover:bg-muted"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-48 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            لا توجد طلبات مطابقة للتصفية الحالية.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {orders.map((order) => (
            <Card
              key={order.orderId}
              className={
                order.checkoutRequested &&
                order.status !== "DELIVERED" &&
                order.status !== "CANCELLED"
                  ? "border-accent/60"
                  : undefined
              }
            >
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-base">
                        أوردر #{order.orderId}
                      </span>
                      <StatusBadge status={order.status} />
                    </div>
                    <p className="mt-1 text-sm font-medium">
                      طاولة #{order.tableNumber} -- {order.customerName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(order.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`font-mono text-sm font-bold tabular-nums ${
                      order.status === "CANCELLED"
                        ? "line-through text-muted-foreground"
                        : "text-foreground"
                    }`}
                  >
                    {formatCurrency(order.totalAmount)}
                  </span>
                </div>

                {order.checkoutRequested &&
                  order.status !== "DELIVERED" &&
                  order.status !== "CANCELLED" && (
                    <p
                      style={{
                        backgroundColor: "var(--status-warning-bg)",
                        color: "var(--status-warning-fg)",
                        borderColor: "var(--status-warning-border)",
                      }}
                      className="rounded-lg border px-3 py-1.5 text-xs font-medium"
                    >
                      العميل طلب الشيك -- يرجى تسليم هذا الأوردر لإصدار الفاتورة النهائية.
                    </p>
                  )}

                <div className="rounded-lg border border-border bg-muted/30 divide-y divide-border">
                  {order.items.map((item) => (
                    <div
                      key={item.orderItemId}
                      className="flex items-center justify-between px-3 py-2 text-xs"
                    >
                      <span>
                        <strong className="font-mono me-1.5">
                          {item.quantity}×
                        </strong>
                        {item.productName}
                      </span>
                      <span className="font-mono text-muted-foreground tabular-nums">
                        {formatCurrency(item.subtotal)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-1">
                  {order.status === "PENDING" && (
                    <Button
                      type="button"
                      className="w-full"
                      disabled={busyId === order.orderId}
                      onClick={() => advanceOrder(order.orderId, "PREPARING")}
                    >
                      <CookingPot size={16} weight="regular" aria-hidden="true" />
                      <span>بدء التحضير</span>
                      <ArrowLeft size={15} weight="regular" aria-hidden="true" />
                    </Button>
                  )}
                  {order.status === "PREPARING" && (
                    <Button
                      type="button"
                      variant="accent"
                      className="w-full"
                      disabled={busyId === order.orderId}
                      onClick={() => advanceOrder(order.orderId, "READY")}
                    >
                      <BellRinging size={16} weight="regular" aria-hidden="true" />
                      <span>تحديد كجاهز للتسليم</span>
                      <ArrowLeft size={15} weight="regular" aria-hidden="true" />
                    </Button>
                  )}
                  {order.status === "READY" && (
                    <Button
                      type="button"
                      className="w-full"
                      disabled={busyId === order.orderId}
                      onClick={() => advanceOrder(order.orderId, "DELIVERED")}
                    >
                      <CheckCircle size={16} weight="regular" aria-hidden="true" />
                      <span>تأكيد التسليم للعميل</span>
                    </Button>
                  )}
                  {order.status === "DELIVERED" && (
                    <p className="text-center text-xs font-medium text-muted-foreground">
                      تم التسليم لطاولة رقم {order.tableNumber}
                    </p>
                  )}
                  {order.status === "CANCELLED" && (
                    <p className="text-center text-xs font-medium text-destructive">
                      ألغاه العميل قبل بدء التحضير (مستبعد من الحساب)
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
