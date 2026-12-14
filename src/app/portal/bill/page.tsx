"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Receipt,
  Money,
  WarningCircle,
  CheckCircle,
  Clock,
  ArrowLeft,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { useCustomerPortal } from "@/hooks/useCustomerPortal";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LiveTimer } from "@/components/shared/LiveTimer";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency, formatDateTime, formatDurationMinutes } from "@/lib/utils";

export default function CustomerBillPage() {
  const { data, isLoading, refetch } = useCustomerPortal();
  const [requestingCheckout, setRequestingCheckout] = useState(false);

  const session = data?.currentSession;

  async function handleRequestCheckout() {
    if (!session) return;
    setRequestingCheckout(true);
    try {
      const res = await apiFetch<{
        billGenerated: boolean;
        eligibility: { blockingReasons: string[] };
      }>(`/api/sessions/${session.sessionId}/checkout`, {
        method: "POST",
      });

      if (res.billGenerated) {
        toast.success(
          "تم إصدار الفاتورة النهائية وإرسال إشعار للأدمن. يرجى سداد المبلغ نقدا."
        );
      } else {
        toast.info(
          "تم إرسال طلب الشيك، وسيتم إصدار الفاتورة النهائية فور تسليم جميع الطلبات الجارية."
        );
      }
      refetch();
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "تعذر إرسال طلب الشيك."
      );
    } finally {
      setRequestingCheckout(false);
    }
  }

  if (isLoading) {
    return <div className="h-64 animate-pulse rounded-xl bg-muted" />;
  }

  if (!session || session.status === "PENDING" || session.status === "REJECTED") {
    return (
      <Card>
        <CardContent className="py-12 text-center space-y-3">
          <Receipt size={32} weight="regular" aria-hidden="true" className="mx-auto text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            لا توجد فاتورة نشطة أو مكتملة حاليا. ابدأ جلسة معتمدة أولا.
          </p>
          <Button asChild>
            <Link href="/portal">العودة إلى جلستي</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const displaySessionCost = session.bill
    ? session.bill.sessionCost
    : session.liveBill.sessionCost;
  const displayOrdersCost = session.bill
    ? session.bill.ordersCost
    : session.liveBill.ordersCost;
  const displayTotal = session.bill
    ? session.bill.totalAmount
    : session.liveBill.totalAmount;

  const latestPayment = session.bill?.latestPayment ?? null;
  const confirmedPayment = session.bill?.confirmedPayment ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            {session.bill ? "الفاتورة النهائية والدفع النقدي" : "الفاتورة الجارية وطلب الشيك"}
          </h1>
          <p className="text-sm text-muted-foreground">
            طاولة رقم {session.table.tableNumber} -- جلسة #{session.sessionId}
          </p>
        </div>
        <StatusBadge status={session.status} />
      </div>

      {/* تنبيه الطلبات غير المكتملة */}
      {session.checkoutRequested && !session.bill && !session.eligibility.canGenerateFinalBill && (
        <div
          role="alert"
          style={{
            backgroundColor: "var(--status-warning-bg)",
            color: "var(--status-warning-fg)",
            borderColor: "var(--status-warning-border)",
          }}
          className="rounded-xl border p-4 space-y-2 text-sm"
        >
          <div className="flex items-center gap-2 font-bold">
            <WarningCircle size={20} weight="regular" aria-hidden="true" />
            <span>طلب الشيك معلق -- توجد طلبات لم تكتمل بعد</span>
          </div>
          <p>
            لا يمكن إصدار الفاتورة النهائية قبل تسليم جميع الطلبات غير الملغاة:
          </p>
          <ul className="list-disc pr-5 space-y-0.5 text-xs">
            {session.eligibility.blockingReasons.map((reason, i) => (
              <li key={i}>{reason}</li>
            ))}
          </ul>
          <p className="text-xs opacity-90">
            تبقى جلستك نشطة، وبمجرد تسليم الطلبات المتبقية (أو إلغاء الطلبات التي ما زالت قيد الانتظار) ستصدر الفاتورة النهائية تلقائيا.
          </p>
        </div>
      )}

      {/* تنبيهات حالة الدفع */}
      {session.bill && latestPayment?.paymentStatus === "REJECTED" && !confirmedPayment && (
        <div
          role="alert"
          style={{
            backgroundColor: "var(--status-danger-bg)",
            color: "var(--status-danger-fg)",
            borderColor: "var(--status-danger-border)",
          }}
          className="flex items-start gap-2.5 rounded-xl border p-4 text-sm"
        >
          <WarningCircle size={20} weight="regular" aria-hidden="true" className="mt-0.5 shrink-0" />
          <div>
            <p className="font-bold">لم يتم تأكيد الدفع النقدي (مرفوض)</p>
            <p className="mt-0.5">
              {latestPayment.notes || "المبلغ المدفوع غير مطابق."} تبقى جلستك نشطة حتى يتم تأكيد استلام المبلغ الصحيح ({formatCurrency(session.bill.totalAmount)}) من قبل الأدمن.
            </p>
          </div>
        </div>
      )}

      {session.bill && latestPayment?.paymentStatus === "PENDING" && !confirmedPayment && (
        <div
          style={{
            backgroundColor: "var(--status-info-bg)",
            color: "var(--status-info-fg)",
            borderColor: "var(--status-info-border)",
          }}
          className="flex items-start gap-2.5 rounded-xl border p-4 text-sm"
        >
          <Money size={20} weight="regular" aria-hidden="true" className="mt-0.5 shrink-0" />
          <div>
            <p className="font-bold">بانتظار تأكيد الدفع النقدي من الأدمن</p>
            <p className="mt-0.5">
              يرجى سداد مبلغ{" "}
              <span className="font-mono font-bold">
                {formatCurrency(session.bill.totalAmount)}
              </span>{" "}
              نقدا لدى مسؤول الحسابات. سيتم إنهاء جلستك وتحرير الطاولة فور التأكيد.
            </p>
          </div>
        </div>
      )}

      {confirmedPayment && (
        <div
          style={{
            backgroundColor: "var(--status-success-bg)",
            color: "var(--status-success-fg)",
            borderColor: "var(--status-success-border)",
          }}
          className="flex items-start gap-2.5 rounded-xl border p-4 text-sm"
        >
          <CheckCircle size={20} weight="regular" aria-hidden="true" className="mt-0.5 shrink-0" />
          <div>
            <p className="font-bold">تم تأكيد الدفع النقدي</p>
            <p className="mt-0.5">
              تم تأكيد استلام{" "}
              <span className="font-mono font-bold">
                {formatCurrency(confirmedPayment.amount)}
              </span>{" "}
              بتاريخ {formatDateTime(confirmedPayment.paidAt)}.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="min-w-0 lg:col-span-7 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock size={18} weight="regular" aria-hidden="true" className="text-primary" />
                <span>احتساب وقت الجلسة</span>
              </CardTitle>
              <CardDescription>
                احتساب نسبي دقيق بالدقيقة: تكلفة الجلسة = سعر الساعة × (عدد الدقائق ÷ 60).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3 rounded-xl bg-muted/50 p-3 sm:p-4">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">الوقت المنقضي</p>
                  <div className="mt-1 text-base sm:text-lg font-bold">
                    <LiveTimer
                      startTime={session.startTime}
                      frozenMinutes={
                        session.bill ? session.durationMinutes : undefined
                      }
                    />
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">سعر الساعة</p>
                  <p className="mt-1 font-mono text-base sm:text-lg font-bold tabular-nums whitespace-nowrap">
                    {formatCurrency(session.hourlyRate)} / س
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span dir="ltr" className="font-mono tabular-nums truncate">
                  {session.hourlyRate.toFixed(2)} × (
                  {session.bill
                    ? session.durationMinutes
                    : session.liveBill.durationMinutes}{" "}
                  / 60)
                </span>
                <span className="font-mono text-sm font-bold text-foreground tabular-nums shrink-0 whitespace-nowrap">
                  {formatCurrency(displaySessionCost)}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>تفاصيل الطلبات</CardTitle>
              <CardDescription>
                الطلبات الملغاة مستبعدة تلقائيا من الإجمالي.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {session.orders.length === 0 ? (
                <p className="px-5 pb-5 text-sm text-muted-foreground">
                  لا توجد طلبات مأكولات أو مشروبات في هذه الجلسة.
                </p>
              ) : (
                <>
                  {/* عرض مريح للموبايل بدون قص أو تمرير أفقي */}
                  <div className="divide-y divide-border sm:hidden">
                    {session.orders.map((order) => {
                      const excluded = order.status === "CANCELLED";
                      return (
                        <div key={order.orderId} className="px-4 py-3.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono text-sm font-bold shrink-0">
                                #{order.orderId}
                              </span>
                              <StatusBadge status={order.status} />
                            </div>
                            <span className="font-mono text-sm font-bold tabular-nums shrink-0 whitespace-nowrap">
                              {excluded ? (
                                <span className="text-muted-foreground line-through">
                                  0.00 ج.م
                                </span>
                              ) : (
                                formatCurrency(order.totalAmount)
                              )}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {order.items
                              .map((it) => `${it.quantity}× ${it.productName}`)
                              .join("، ")}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* عرض جدولي كامل للشاشات المتوسطة والكبيرة */}
                  <div className="hidden sm:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="whitespace-nowrap">رقم الطلب</TableHead>
                          <TableHead>الأصناف</TableHead>
                          <TableHead className="whitespace-nowrap">الحالة</TableHead>
                          <TableHead className="text-left whitespace-nowrap">القيمة</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {session.orders.map((order) => {
                          const excluded = order.status === "CANCELLED";
                          return (
                            <TableRow key={order.orderId}>
                              <TableCell className="font-mono font-semibold whitespace-nowrap">
                                #{order.orderId}
                              </TableCell>
                              <TableCell className="text-xs leading-relaxed">
                                {order.items
                                  .map((it) => `${it.quantity}× ${it.productName}`)
                                  .join("، ")}
                              </TableCell>
                              <TableCell className="whitespace-nowrap">
                                <StatusBadge status={order.status} />
                              </TableCell>
                              <TableCell className="text-left font-mono tabular-nums whitespace-nowrap">
                                {excluded ? (
                                  <span className="text-muted-foreground line-through">
                                    0.00 ج.م
                                  </span>
                                ) : (
                                  formatCurrency(order.totalAmount)
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="min-w-0 lg:col-span-5">
          <Card className="border-primary/30 shadow-md">
            <CardHeader>
              <CardTitle>
                {session.bill
                  ? `الفاتورة النهائية #${session.bill.billId}`
                  : "ملخص الحساب التقديري"}
              </CardTitle>
              <CardDescription>
                طريقة السداد: الدفع النقدي فقط (بتأكيد الأدمن)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground min-w-0">
                    تكلفة الوقت (
                    {formatDurationMinutes(
                      session.bill
                        ? session.durationMinutes
                        : session.liveBill.durationMinutes
                    )}
                    )
                  </span>
                  <span className="font-mono font-medium tabular-nums shrink-0 whitespace-nowrap">
                    {formatCurrency(displaySessionCost)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground min-w-0">
                    تكلفة الطلبات (غير الملغاة)
                  </span>
                  <span className="font-mono font-medium tabular-nums shrink-0 whitespace-nowrap">
                    {formatCurrency(displayOrdersCost)}
                  </span>
                </div>
                <div className="border-t border-border pt-3 flex items-baseline justify-between gap-3">
                  <span className="text-base font-bold">إجمالي الفاتورة</span>
                  <span className="font-mono text-xl sm:text-2xl font-bold tabular-nums text-primary shrink-0 whitespace-nowrap">
                    {formatCurrency(displayTotal)}
                  </span>
                </div>
              </div>

              {session.status === "ACTIVE" && !session.bill && (
                <Button
                  type="button"
                  variant="accent"
                  size="lg"
                  className="w-full"
                  disabled={requestingCheckout}
                  onClick={handleRequestCheckout}
                >
                  <span>
                    {requestingCheckout
                      ? "جاري إرسال طلب الشيك..."
                      : session.checkoutRequested
                      ? "إعادة التحقق وإصدار الفاتورة النهائية"
                      : "طلب الشيك وإنهاء الجلسة"}
                  </span>
                  <ArrowLeft size={18} weight="regular" aria-hidden="true" />
                </Button>
              )}

              {session.bill && (
                <div className="rounded-lg bg-muted/50 p-3 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">تاريخ الإصدار</span>
                    <span>{formatDateTime(session.bill.billDate)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">حالة الدفع</span>
                    <StatusBadge
                      status={
                        confirmedPayment
                          ? "CONFIRMED"
                          : latestPayment?.paymentStatus ?? "PENDING"
                      }
                    />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
