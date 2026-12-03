"use client";

import Link from "next/link";
import {
  Coffee,
  ClipboardText,
  Receipt,
  Clock,
  WarningCircle,
  CheckCircle,
  ArrowLeft,
  Desk,
} from "@phosphor-icons/react";
import { useCustomerPortal } from "@/hooks/useCustomerPortal";
import { QrScannerPanel } from "@/components/customer/QrScannerPanel";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LiveTimer } from "@/components/shared/LiveTimer";
import { formatCurrency, formatDateTime, formatDurationMinutes } from "@/lib/utils";

export default function CustomerPortalHomePage() {
  const { data, isLoading, refetch } = useCustomerPortal();

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-36 animate-pulse rounded-xl bg-muted" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="h-28 animate-pulse rounded-xl bg-muted" />
          <div className="h-28 animate-pulse rounded-xl bg-muted" />
          <div className="h-28 animate-pulse rounded-xl bg-muted" />
        </div>
      </div>
    );
  }

  const session = data?.currentSession ?? null;
  const isActive = session?.status === "ACTIVE";
  const isPending = session?.status === "PENDING";
  const isRejected = session?.status === "REJECTED";
  const isCompleted = session?.status === "COMPLETED";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            جلستي في مساحة العمل
          </h1>
          <p className="text-sm text-muted-foreground">
            امسح رمز QR للطاولة، تابع عداد وقتك المباشر، اطلب من القائمة، وراقب فاتورتك.
          </p>
        </div>
        {session && <StatusBadge status={session.status} />}
      </div>

      {/* قيد انتظار الموافقة */}
      {isPending && session && (
        <Card className="border-primary/30">
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Clock size={22} weight="regular" aria-hidden="true" className="text-primary" />
                <CardTitle>بانتظار موافقة مسؤول مساحة العمل</CardTitle>
              </div>
              <StatusBadge status="PENDING" />
            </div>
            <CardDescription>
              تم إرسال طلب بدء الجلسة على طاولة رقم {session.table.tableNumber} ({session.table.qrCode}).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              سيبدأ عداد الجلسة تلقائيا فور موافقة الأدمن على طلبك. يتم تحديث هذه الصفحة لحظيا بدون الحاجة لإعادة التحميل.
            </p>
            <div className="rounded-lg bg-muted/60 p-3 text-xs flex flex-wrap justify-between gap-2">
              <span>رقم الطلب: #{session.sessionId}</span>
              <span className="font-mono">السعر: {formatCurrency(session.hourlyRate)} / ساعة</span>
              <span>وقت الإرسال: {formatDateTime(session.createdAt)}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* الجلسة النشطة */}
      {isActive && session && (
        <>
          <Card className="border-primary/40 bg-card shadow-md">
            <CardContent className="p-6">
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 items-center">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-muted-foreground">
                    الطاولة المخصصة
                  </p>
                  <div className="flex items-center gap-2">
                    <Desk size={22} weight="regular" aria-hidden="true" className="text-primary" />
                    <span className="text-2xl font-bold">
                      طاولة رقم {session.table.tableNumber}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <span dir="ltr" className="font-mono">{session.table.qrCode}</span> --{" "}
                    {formatCurrency(session.hourlyRate)} / ساعة
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-semibold text-muted-foreground">
                    مدة الجلسة المباشرة
                  </p>
                  <div className="text-2xl font-bold text-primary">
                    <LiveTimer
                      startTime={session.startTime}
                      frozenMinutes={session.bill ? session.durationMinutes : undefined}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    بدأت في {formatDateTime(session.startTime)}
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-semibold text-muted-foreground">
                    الفاتورة الجارية
                  </p>
                  <p className="font-mono text-2xl font-bold tabular-nums">
                    {formatCurrency(
                      session.bill
                        ? session.bill.totalAmount
                        : session.liveBill.totalAmount
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {session.orders.filter((o) => o.status !== "CANCELLED").length} طلبات نشطة
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  <Button asChild variant="accent" className="w-full">
                    <Link href="/portal/menu">
                      <Coffee size={18} weight="regular" aria-hidden="true" />
                      <span>تصفح القائمة والطلب</span>
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full">
                    <Link href="/portal/bill">
                      <Receipt size={18} weight="regular" aria-hidden="true" />
                      <span>
                        {session.checkoutRequested
                          ? "متابعة حالة الشيك"
                          : "عرض الفاتورة وطلب الشيك"}
                      </span>
                    </Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-3">
            <Link href="/portal/menu" className="block group">
              <Card className="h-full transition-colors duration-200 hover:border-primary/50">
                <CardContent className="p-5 flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Coffee size={20} weight="regular" aria-hidden="true" />
                    </span>
                    <h2 className="font-bold">طلب مشروبات ومأكولات</h2>
                    <p className="text-xs text-muted-foreground">
                      اطلب أكثر من أوردر مباشرة إلى طاولة رقم {session.table.tableNumber}.
                    </p>
                  </div>
                  <ArrowLeft size={18} weight="regular" aria-hidden="true" className="text-muted-foreground group-hover:text-primary" />
                </CardContent>
              </Card>
            </Link>

            <Link href="/portal/orders" className="block group">
              <Card className="h-full transition-colors duration-200 hover:border-primary/50">
                <CardContent className="p-5 flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <ClipboardText size={20} weight="regular" aria-hidden="true" />
                    </span>
                    <h2 className="font-bold">متابعة الطلبات ({session.orders.length})</h2>
                    <p className="text-xs text-muted-foreground">
                      تابع حالة كل أوردر لحظيا مع إمكانية الإلغاء قبل بدء التحضير.
                    </p>
                  </div>
                  <ArrowLeft size={18} weight="regular" aria-hidden="true" className="text-muted-foreground group-hover:text-primary" />
                </CardContent>
              </Card>
            </Link>

            <Link href="/portal/bill" className="block group">
              <Card className="h-full transition-colors duration-200 hover:border-primary/50">
                <CardContent className="p-5 flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-accent/15 text-accent">
                      <Receipt size={20} weight="regular" aria-hidden="true" />
                    </span>
                    <h2 className="font-bold">الفاتورة وطلب الشيك</h2>
                    <p className="text-xs text-muted-foreground">
                      راجع تفاصيل تكلفة الوقت والطلبات واطلب إنهاء الحساب نقدا.
                    </p>
                  </div>
                  <ArrowLeft size={18} weight="regular" aria-hidden="true" className="text-muted-foreground group-hover:text-primary" />
                </CardContent>
              </Card>
            </Link>
          </div>
        </>
      )}

      {/* إشعار الرفض */}
      {isRejected && session && (
        <div
          role="alert"
          style={{
            backgroundColor: "var(--status-danger-bg)",
            color: "var(--status-danger-fg)",
            borderColor: "var(--status-danger-border)",
          }}
          className="flex items-start gap-3 rounded-xl border p-4 text-sm"
        >
          <WarningCircle size={22} weight="regular" aria-hidden="true" className="mt-0.5 shrink-0" />
          <div className="space-y-1">
            <p className="font-bold">
              تم رفض طلب الجلسة (طاولة رقم {session.table.tableNumber})
            </p>
            <p>
              {session.rejectionReason ||
                "تم رفض طلب الجلسة السابق من قبل الأدمن."}
            </p>
            <p className="text-xs opacity-90">
              لم يتم تشغيل عداد وقت ولم تصدر أي فاتورة. يمكنك إرسال طلب جديد بالأسفل إذا كانت الطاولة متاحة.
            </p>
          </div>
        </div>
      )}

      {/* إشعار اكتمال الجلسة السابقة */}
      {isCompleted && session && (
        <div
          style={{
            backgroundColor: "var(--status-success-bg)",
            color: "var(--status-success-fg)",
            borderColor: "var(--status-success-border)",
          }}
          className="flex items-start gap-3 rounded-xl border p-4 text-sm"
        >
          <CheckCircle size={22} weight="regular" aria-hidden="true" className="mt-0.5 shrink-0" />
          <div className="space-y-1">
            <p className="font-bold">
              اكتملت الجلسة السابقة بنجاح (طاولة رقم {session.table.tableNumber})
            </p>
            <p>
              المدة: {formatDurationMinutes(session.durationMinutes)} -- الإجمالي النهائي:{" "}
              <span className="font-mono font-semibold">
                {formatCurrency(session.bill?.totalAmount ?? session.sessionCost)}
              </span>{" "}
              (تم تأكيد الدفع النقدي).
            </p>
          </div>
        </div>
      )}

      {!isActive && !isPending && (
        <QrScannerPanel onSessionRequested={() => refetch()} />
      )}

      {data && data.recentHistory.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>سجل الجلسات الأخيرة</CardTitle>
            <CardDescription>أحدث نشاطاتك في مساحة العمل.</CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {data.recentHistory.map((item) => (
              <div
                key={item.sessionId}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 text-sm"
              >
                <div>
                  <p className="font-semibold">
                    طاولة رقم {item.tableNumber}{" "}
                    <span className="font-mono text-xs text-muted-foreground">
                      (#{item.sessionId})
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(item.createdAt)}
                    {item.durationMinutes > 0 &&
                      ` -- ${formatDurationMinutes(item.durationMinutes)}`}
                  </p>
                </div>
                <StatusBadge status={item.status} />
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
