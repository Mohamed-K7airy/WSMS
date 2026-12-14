"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Money,
  CheckCircle,
  XCircle,
  WarningCircle,
  SignOut,
  Receipt,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Card, CardContent } from "@/components/ui/card";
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
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LiveTimer } from "@/components/shared/LiveTimer";
import { formatCurrency, formatDateTime, formatDurationMinutes } from "@/lib/utils";

interface BillingQueueItem {
  sessionId: number;
  sessionStatus: "ACTIVE" | "COMPLETED";
  checkoutRequested: boolean;
  checkoutRequestedAt: string | null;
  startTime: string | null;
  endTime: string | null;
  table: { tableNumber: number; qrCode: string; status: string };
  customer: { name: string; email: string; phone: string };
  eligibility: {
    canGenerateFinalBill: boolean;
    pendingCount: number;
    preparingCount: number;
    readyCount: number;
    blockingReasons: string[];
  };
  liveBill: {
    durationMinutes: number;
    hourlyRate: number;
    sessionCost: number;
    ordersCost: number;
    totalAmount: number;
  };
  bill: {
    billId: number;
    sessionCost: number;
    ordersCost: number;
    totalAmount: number;
    billDate: string;
    confirmedPayment: {
      paymentId: number;
      amount: number;
      paidAt: string | null;
      notes: string | null;
    } | null;
    latestPayment: {
      paymentId: number;
      paymentStatus: string;
      amount: number;
      notes: string | null;
    } | null;
  } | null;
}

export default function AdminBillingPage() {
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<number | null>(null);

  const [confirmTarget, setConfirmTarget] = useState<BillingQueueItem | null>(null);
  const [receivedCash, setReceivedCash] = useState("");
  const [confirmNotes, setConfirmNotes] = useState("");

  const [rejectTarget, setRejectTarget] = useState<BillingQueueItem | null>(null);
  const [rejectReason, setRejectReason] = useState("المبلغ النقدي المدفوع غير مطابق لإجمالي الفاتورة");

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "billing"],
    queryFn: () => apiFetch<{ queue: BillingQueueItem[] }>("/api/bills"),
    refetchInterval: 4000,
  });

  async function handleGenerateFinalBill(sessionId: number) {
    setBusyId(sessionId);
    try {
      await apiFetch("/api/bills/generate", {
        method: "POST",
        body: JSON.stringify({ sessionId }),
      });
      toast.success(`تم إصدار الفاتورة النهائية للجلسة #${sessionId}.`);
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "تعذر إصدار الفاتورة النهائية."
      );
    } finally {
      setBusyId(null);
    }
  }

  function openConfirmModal(item: BillingQueueItem) {
    setConfirmTarget(item);
    setReceivedCash(item.bill ? item.bill.totalAmount.toFixed(2) : "");
    setConfirmNotes("");
  }

  async function submitConfirmCash(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmTarget?.bill) return;
    setBusyId(confirmTarget.sessionId);
    try {
      await apiFetch("/api/payments/confirm", {
        method: "POST",
        body: JSON.stringify({
          billId: confirmTarget.bill.billId,
          receivedAmount: Number(receivedCash),
          notes: confirmNotes || undefined,
        }),
      });
      toast.success(
        `تم تأكيد الدفع النقدي للفاتورة #${confirmTarget.bill.billId}. يمكنك الآن إنهاء الجلسة لتحرير الطاولة.`
      );
      setConfirmTarget(null);
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "تعذر تأكيد الدفع النقدي."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function submitRejectPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!rejectTarget?.bill) return;
    setBusyId(rejectTarget.sessionId);
    try {
      await apiFetch("/api/payments/reject", {
        method: "POST",
        body: JSON.stringify({
          billId: rejectTarget.bill.billId,
          reason: rejectReason,
        }),
      });
      toast.info(
        `تم رفض الدفع. تبقى الجلسة #${rejectTarget.sessionId} نشطة وطاولة #${rejectTarget.table.tableNumber} مشغولة.`
      );
      setRejectTarget(null);
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "تعذر تسجيل رفض الدفع."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleEndSession(sessionId: number, tableNumber: number) {
    setBusyId(sessionId);
    try {
      await apiFetch(`/api/sessions/${sessionId}/end`, { method: "POST" });
      toast.success(
        `تم إنهاء الجلسة #${sessionId} وتحويل طاولة رقم ${tableNumber} إلى متاحة.`
      );
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      queryClient.invalidateQueries({ queryKey: ["tables"] });
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "تعذر إنهاء الجلسة."
      );
    } finally {
      setBusyId(null);
    }
  }

  const queue = data?.queue ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          الفواتير النهائية وتأكيد الدفع النقدي
        </h1>
        <p className="text-sm text-muted-foreground">
          راجع الفواتير النهائية، أكد استلام المبلغ نقدا فقط مع منع تكرار التأكيد، ثم أنه الجلسة لتحرير الطاولة.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <div className="h-44 animate-pulse rounded-xl bg-muted" />
          <div className="h-44 animate-pulse rounded-xl bg-muted" />
        </div>
      ) : queue.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            لا توجد سجلات فواتير نشطة أو مكتملة حاليا.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {queue.map((item) => {
            const hasBill = Boolean(item.bill);
            const isConfirmed = Boolean(item.bill?.confirmedPayment);
            const isRejected =
              !isConfirmed &&
              item.bill?.latestPayment?.paymentStatus === "REJECTED";

            return (
              <Card
                key={item.sessionId}
                className={
                  item.sessionStatus === "ACTIVE" && item.checkoutRequested
                    ? "border-primary/40"
                    : undefined
                }
              >
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-base">
                          جلسة #{item.sessionId}
                        </span>
                        <StatusBadge status={item.sessionStatus} />
                        {item.bill && (
                          <StatusBadge
                            status={
                              isConfirmed
                                ? "CONFIRMED"
                                : item.bill.latestPayment?.paymentStatus ??
                                  "PENDING"
                            }
                          />
                        )}
                      </div>
                      <p className="text-sm font-medium">
                        طاولة #{item.table.tableNumber} ({item.table.qrCode}) --{" "}
                        {item.customer.name} ({item.customer.phone})
                      </p>
                      <p className="text-xs text-muted-foreground">
                        البداية: {formatDateTime(item.startTime)}
                        {item.endTime && ` -- النهاية: ${formatDateTime(item.endTime)}`}
                      </p>
                    </div>

                    <div className="w-full sm:w-auto grid grid-cols-3 gap-2 sm:gap-4 rounded-xl border border-border bg-muted/40 px-3 sm:px-4 py-2.5 sm:py-3 text-right font-mono tabular-nums">
                      <div>
                        <p className="font-sans text-[11px] text-muted-foreground">
                          الوقت ({formatDurationMinutes(item.liveBill.durationMinutes)})
                        </p>
                        <p className="text-sm font-semibold">
                          {formatCurrency(
                            item.bill
                              ? item.bill.sessionCost
                              : item.liveBill.sessionCost
                          )}
                        </p>
                      </div>
                      <div>
                        <p className="font-sans text-[11px] text-muted-foreground">
                          الطلبات
                        </p>
                        <p className="text-sm font-semibold">
                          {formatCurrency(
                            item.bill
                              ? item.bill.ordersCost
                              : item.liveBill.ordersCost
                          )}
                        </p>
                      </div>
                      <div>
                        <p className="font-sans text-[11px] text-muted-foreground">
                          الإجمالي
                        </p>
                        <p className="text-base font-bold text-primary">
                          {formatCurrency(
                            item.bill
                              ? item.bill.totalAmount
                              : item.liveBill.totalAmount
                          )}
                        </p>
                      </div>
                    </div>
                  </div>

                  {item.sessionStatus === "ACTIVE" &&
                    !hasBill &&
                    !item.eligibility.canGenerateFinalBill && (
                      <div
                        style={{
                          backgroundColor: "var(--status-warning-bg)",
                          color: "var(--status-warning-fg)",
                          borderColor: "var(--status-warning-border)",
                        }}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs"
                      >
                        <div className="flex items-start gap-2">
                          <WarningCircle size={18} weight="regular" aria-hidden="true" className="shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold">
                              لا يمكن إصدار الفاتورة النهائية لوجود طلبات غير مكتملة
                            </p>
                            <p className="mt-0.5">
                              {item.eligibility.blockingReasons.join(" ")}
                            </p>
                          </div>
                        </div>
                        <Button asChild variant="outline" size="sm">
                          <Link href="/admin/orders">فتح طابور الأوردرات</Link>
                        </Button>
                      </div>
                    )}

                  {isRejected && item.bill?.latestPayment?.notes && (
                    <div
                      style={{
                        backgroundColor: "var(--status-danger-bg)",
                        color: "var(--status-danger-fg)",
                        borderColor: "var(--status-danger-border)",
                      }}
                      className="rounded-xl border p-3 text-xs"
                    >
                      <strong>تم رفض محاولة الدفع الأخيرة:</strong>{" "}
                      {item.bill.latestPayment.notes}. تبقى الجلسة نشطة والطاولة مشغولة لحين تأكيد السداد.
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                    <div className="text-xs text-muted-foreground">
                      {item.sessionStatus === "ACTIVE" ? (
                        <span className="inline-flex items-center gap-2">
                          <span>العداد المباشر:</span>
                          <LiveTimer
                            startTime={item.startTime}
                            frozenMinutes={
                              hasBill ? item.liveBill.durationMinutes : undefined
                            }
                          />
                        </span>
                      ) : (
                        <span>
                          تم السداد نقدا بتاريخ{" "}
                          {formatDateTime(item.bill?.confirmedPayment?.paidAt)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {item.sessionStatus === "ACTIVE" &&
                        !hasBill &&
                        item.eligibility.canGenerateFinalBill && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={busyId === item.sessionId}
                            onClick={() => handleGenerateFinalBill(item.sessionId)}
                          >
                            <Receipt size={15} weight="regular" aria-hidden="true" />
                            <span>إصدار الفاتورة النهائية</span>
                          </Button>
                        )}

                      {item.sessionStatus === "ACTIVE" && hasBill && !isConfirmed && (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={busyId === item.sessionId}
                            onClick={() => {
                              setRejectTarget(item);
                              setRejectReason("المبلغ النقدي المدفوع غير مطابق لإجمالي الفاتورة");
                            }}
                          >
                            <XCircle size={15} weight="regular" aria-hidden="true" />
                            <span>رفض الدفع</span>
                          </Button>
                          <Button
                            type="button"
                            variant="accent"
                            size="sm"
                            disabled={busyId === item.sessionId}
                            onClick={() => openConfirmModal(item)}
                          >
                            <Money size={15} weight="regular" aria-hidden="true" />
                            <span>تأكيد استلام الكاش</span>
                          </Button>
                        </>
                      )}

                      {item.sessionStatus === "ACTIVE" && isConfirmed && (
                        <>
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary me-2">
                            <CheckCircle size={16} weight="regular" aria-hidden="true" />
                            <span>تم تأكيد الدفع النقدي (محمي من التكرار)</span>
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            disabled={busyId === item.sessionId}
                            onClick={() =>
                              handleEndSession(
                                item.sessionId,
                                item.table.tableNumber
                              )
                            }
                          >
                            <SignOut size={15} weight="regular" aria-hidden="true" />
                            <span>إنهاء الجلسة وتحرير الطاولة</span>
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={Boolean(confirmTarget)}
        onOpenChange={(open) => {
          if (!open) setConfirmTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              تأكيد استلام الدفع النقدي -- فاتورة #{confirmTarget?.bill?.billId}
            </DialogTitle>
            <DialogDescription>
              تحقق من استلام المبلغ النقدي الكامل من العميل ({confirmTarget?.customer.name}) بقيمة{" "}
              <strong className="font-mono text-foreground">
                {formatCurrency(confirmTarget?.bill?.totalAmount ?? 0)}
              </strong>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitConfirmCash} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="received-cash">المبلغ النقدي المستلم (ج.م)</Label>
              <Input
                id="received-cash"
                type="number"
                step="0.01"
                required
                dir="ltr"
                className="font-mono text-right"
                value={receivedCash}
                onChange={(e) => setReceivedCash(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                يجب أن يطابق المبلغ إجمالي الفاتورة بالضبط. إذا كان المبلغ غير صحيح استخدم زر «رفض الدفع».
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-notes">ملاحظات (اختياري)</Label>
              <Input
                id="confirm-notes"
                placeholder="مثال: تم الاستلام نقدا بالكامل عند الكاشير"
                value={confirmNotes}
                onChange={(e) => setConfirmNotes(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmTarget(null)}
              >
                إلغاء
              </Button>
              <Button type="submit" variant="accent" disabled={busyId !== null}>
                تأكيد استلام الكاش
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              رفض محاولة الدفع -- فاتورة #{rejectTarget?.bill?.billId}
            </DialogTitle>
            <DialogDescription>
              ستبقى الجلسة #{rejectTarget?.sessionId} نشطة وتبقى الطاولة #{rejectTarget?.table.tableNumber} مشغولة حتى يتم سداد وتأكيد المبلغ الصحيح.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitRejectPayment} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="payment-reject-reason">سبب الرفض</Label>
              <Input
                id="payment-reject-reason"
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRejectTarget(null)}
              >
                إلغاء
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={busyId !== null}
              >
                تأكيد رفض الدفع
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
