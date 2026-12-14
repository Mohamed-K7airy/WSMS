"use client";

import { useState } from "react";
import Link from "next/link";
import { ClipboardText, Prohibit, Coffee, LockSimple } from "@phosphor-icons/react";
import { toast } from "sonner";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { useCustomerPortal, PortalOrder } from "@/hooks/useCustomerPortal";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatCurrency, formatDateTime } from "@/lib/utils";

const STEPS = [
  { key: "PENDING", label: "قيد الانتظار" },
  { key: "PREPARING", label: "جاري التحضير" },
  { key: "READY", label: "جاهز للتسليم" },
  { key: "DELIVERED", label: "تم التسليم" },
] as const;

export default function CustomerOrdersPage() {
  const { data, isLoading, refetch } = useCustomerPortal();
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [cancelTarget, setCancelTarget] = useState<PortalOrder | null>(null);

  const session = data?.currentSession;
  const orders = session?.orders ?? [];

  async function handleConfirmCancelOrder() {
    if (!cancelTarget) return;
    const order = cancelTarget;
    setCancellingId(order.orderId);
    try {
      await apiFetch(`/api/orders/${order.orderId}/cancel`, {
        method: "POST",
      });
      toast.success(
        `تم إلغاء الطلب رقم #${order.orderId} واستبعاده من الفاتورة النهائية.`
      );
      setCancelTarget(null);
      refetch();
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "تعذر إلغاء هذا الطلب."
      );
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            متابعة طلباتي
          </h1>
          <p className="text-sm text-muted-foreground">
            تابع كل أوردر بشكل مستقل. يمكن إلغاء الطلب فقط طالما حالته «قيد الانتظار» قبل بدء التحضير.
          </p>
        </div>
        {session?.status === "ACTIVE" && !session.bill && (
          <Button asChild variant="accent" size="sm">
            <Link href="/portal/menu">
              <Coffee size={16} weight="regular" aria-hidden="true" />
              <span>طلب أوردر جديد</span>
            </Link>
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <div className="h-36 animate-pulse rounded-xl bg-muted" />
          <div className="h-36 animate-pulse rounded-xl bg-muted" />
        </div>
      ) : !session ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <ClipboardText size={32} weight="regular" aria-hidden="true" className="mx-auto text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              لا توجد جلسة حالية. امسح رمز QR لطاولة للبدء.
            </p>
            <Button asChild>
              <Link href="/portal">العودة إلى جلستي</Link>
            </Button>
          </CardContent>
        </Card>
      ) : orders.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <Coffee size={32} weight="regular" aria-hidden="true" className="mx-auto text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              لم تقم بإرسال أي طلبات خلال هذه الجلسة حتى الآن.
            </p>
            {session.status === "ACTIVE" && (
              <Button asChild variant="accent">
                <Link href="/portal/menu">تصفح القائمة</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const isCancelled = order.status === "CANCELLED";
            const currentStepIdx = STEPS.findIndex((s) => s.key === order.status);

            return (
              <Card
                key={order.orderId}
                className={isCancelled ? "opacity-75" : undefined}
              >
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <span className="font-mono">أوردر #{order.orderId}</span>
                        <StatusBadge status={order.status} />
                      </CardTitle>
                      <CardDescription>
                        وقت الطلب: {formatDateTime(order.createdAt)}
                      </CardDescription>
                    </div>
                    <div className="text-left">
                      <p
                        className={`font-mono text-base font-bold tabular-nums ${
                          isCancelled ? "line-through text-muted-foreground" : "text-foreground"
                        }`}
                      >
                        {formatCurrency(order.totalAmount)}
                      </p>
                      {isCancelled && (
                        <p className="text-xs font-medium text-destructive">
                          مستبعد من الفاتورة النهائية
                        </p>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  {!isCancelled && (
                    <div className="grid grid-cols-4 gap-2">
                      {STEPS.map((step, idx) => {
                        const reached = idx <= currentStepIdx;
                        return (
                          <div key={step.key} className="space-y-1">
                            <div
                              className={`h-1.5 rounded-full transition-colors ${
                                reached ? "bg-primary" : "bg-muted"
                              }`}
                            />
                            <p
                              className={`text-[11px] font-medium ${
                                reached
                                  ? "text-foreground"
                                  : "text-muted-foreground"
                              }`}
                            >
                              {step.label}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="rounded-lg border border-border bg-muted/30 divide-y divide-border">
                    {order.items.map((item) => (
                      <div
                        key={item.orderItemId}
                        className="flex items-center justify-between px-3.5 py-2 text-sm"
                      >
                        <span>
                          <span className="font-mono font-semibold me-2">
                            {item.quantity}×
                          </span>
                          {item.productName}
                        </span>
                        <span className="font-mono text-xs text-muted-foreground tabular-nums">
                          {formatCurrency(item.subtotal)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    {order.status === "PENDING" ? (
                      <>
                        <p className="text-xs text-muted-foreground">
                          الطلب بانتظار التحضير ويمكنك إلغاؤه الآن.
                        </p>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={cancellingId === order.orderId}
                          onClick={() => setCancelTarget(order)}
                        >
                          <Prohibit size={15} weight="regular" aria-hidden="true" />
                          <span>
                            {cancellingId === order.orderId
                              ? "جاري الإلغاء..."
                              : "إلغاء الطلب"}
                          </span>
                        </Button>
                      </>
                    ) : !isCancelled ? (
                      <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <LockSimple size={14} weight="regular" aria-hidden="true" />
                        <span>
                          لا يمكن إلغاء الطلب بعد بدء التحضير.
                        </span>
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        تم الإلغاء قبل بدء التحضير.
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open && cancellingId === null) {
            setCancelTarget(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              تأكيد إلغاء الطلب #{cancelTarget?.orderId}
            </DialogTitle>
            <DialogDescription>
              هل أنت متأكد من رغبتك في إلغاء هذا الطلب؟ هذا الإجراء نهائي ولا يمكن التراجع عنه، وسيتم استبعاد قيمة الطلب من الفاتورة النهائية.
            </DialogDescription>
          </DialogHeader>

          {cancelTarget && (
            <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-2 text-sm">
              <div className="space-y-1">
                {cancelTarget.items.map((item) => (
                  <div
                    key={item.orderItemId}
                    className="flex items-center justify-between text-xs"
                  >
                    <span>
                      <span className="font-mono font-semibold me-1.5">
                        {item.quantity}×
                      </span>
                      {item.productName}
                    </span>
                    <span className="font-mono text-muted-foreground tabular-nums">
                      {formatCurrency(item.subtotal)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between border-t border-border pt-2 font-semibold">
                <span>إجمالي الطلب</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(cancelTarget.totalAmount)}
                </span>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={cancellingId !== null}
              onClick={() => setCancelTarget(null)}
            >
              تراجع
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={cancellingId !== null}
              onClick={handleConfirmCancelOrder}
            >
              <Prohibit size={15} weight="regular" aria-hidden="true" />
              <span>
                {cancellingId !== null ? "جاري الإلغاء..." : "تأكيد إلغاء الطلب"}
              </span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
