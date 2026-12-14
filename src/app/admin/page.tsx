"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Desk,
  UsersThree,
  CookingPot,
  CurrencyCircleDollar,
  Check,
  X,
  ArrowLeft,
} from "@phosphor-icons/react";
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
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatCurrency, formatTimeOnly } from "@/lib/utils";

interface ReportSummary {
  kpis: {
    totalRevenue: number;
    todayRevenue: number;
    totalTables: number;
    availableTables: number;
    occupiedTables: number;
    confirmedBillsCount: number;
  };
  sessionCounts: {
    pending: number;
    active: number;
    completed: number;
    rejected: number;
    checkoutWaiting: number;
  };
  orderCounts: {
    pending: number;
    preparing: number;
    ready: number;
    delivered: number;
    cancelled: number;
  };
}

interface AdminSessionRow {
  sessionId: number;
  status: string;
  createdAt: string;
  checkoutRequested: boolean;
  table: { tableNumber: number; qrCode: string };
  customer: { name: string; email: string };
  liveBill: { totalAmount: number };
}

interface TableSummary {
  tableId: number;
  tableNumber: number;
  qrCode: string;
  status: "AVAILABLE" | "OCCUPIED";
  activeSession: {
    sessionId: number;
    customerName: string;
    checkoutRequested: boolean;
  } | null;
}

export default function AdminOverviewPage() {
  const queryClient = useQueryClient();
  const [rejectTarget, setRejectTarget] = useState<AdminSessionRow | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const { data: report } = useQuery({
    queryKey: ["admin", "reports", 14],
    queryFn: () => apiFetch<ReportSummary>("/api/reports/summary?days=14"),
    refetchInterval: 5000,
  });

  const { data: sessionsRes } = useQuery({
    queryKey: ["admin", "sessions", "PENDING"],
    queryFn: () =>
      apiFetch<{ sessions: AdminSessionRow[] }>("/api/sessions?status=PENDING"),
    refetchInterval: 4000,
  });

  const { data: tablesRes } = useQuery({
    queryKey: ["tables"],
    queryFn: () => apiFetch<{ tables: TableSummary[] }>("/api/tables"),
    refetchInterval: 5000,
  });

  async function quickApprove(sessionId: number) {
    setBusyId(sessionId);
    try {
      await apiFetch(`/api/sessions/${sessionId}/approve`, { method: "POST" });
      toast.success(`تمت الموافقة على الجلسة #${sessionId} وبدأ العداد.`);
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      queryClient.invalidateQueries({ queryKey: ["tables"] });
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "تعذرت الموافقة على الجلسة.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRejectSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rejectTarget) return;
    setBusyId(rejectTarget.sessionId);
    try {
      await apiFetch(`/api/sessions/${rejectTarget.sessionId}/reject`, {
        method: "POST",
        body: JSON.stringify({ reason: rejectReason.trim() || undefined }),
      });
      toast.info(`تم رفض طلب الجلسة #${rejectTarget.sessionId} وإبلاغ العميل.`);
      setRejectTarget(null);
      setRejectReason("");
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      queryClient.invalidateQueries({ queryKey: ["tables"] });
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "تعذر رفض الجلسة.");
    } finally {
      setBusyId(null);
    }
  }

  const pendingSessions = sessionsRes?.sessions ?? [];
  const tables = tablesRes?.tables ?? [];
  const activeOrdersCount =
    (report?.orderCounts.pending ?? 0) +
    (report?.orderCounts.preparing ?? 0) +
    (report?.orderCounts.ready ?? 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          النظرة العامة للتشغيل
        </h1>
        <p className="text-sm text-muted-foreground">
          ملخص مباشر لإشغال الطاولات، طلبات الجلسات المنتظرة، الأوردرات النشطة، وإيرادات اليوم النقدية.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground">
                الجلسات النشطة
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                {report?.sessionCounts.active ?? 0}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {report?.sessionCounts.pending ?? 0} بانتظار الموافقة
              </p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <UsersThree size={22} weight="regular" aria-hidden="true" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground">
                إشغال الطاولات
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                {report?.kpis.occupiedTables ?? 0} / {report?.kpis.totalTables ?? 0}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {report?.kpis.availableTables ?? 0} طاولات متاحة
              </p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Desk size={22} weight="regular" aria-hidden="true" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground">
                الأوردرات الجارية
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                {activeOrdersCount}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {report?.orderCounts.pending ?? 0} انتظار -- {report?.orderCounts.preparing ?? 0} تحضير
              </p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <CookingPot size={22} weight="regular" aria-hidden="true" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground">
                إيراد اليوم (كاش مؤكد)
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                {formatCurrency(report?.kpis.todayRevenue ?? 0)}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {report?.sessionCounts.checkoutWaiting ?? 0} طلبات شيك بانتظار المراجعة
              </p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CurrencyCircleDollar size={22} weight="regular" aria-hidden="true" />
            </span>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>طلبات الجلسات المنتظرة</CardTitle>
              <CardDescription>
                وافق لبدء عداد الجلسة فورا أو ارفض مع إشعار العميل.
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/sessions">
                <span>الكل</span>
                <ArrowLeft size={14} weight="regular" aria-hidden="true" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {pendingSessions.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                لا توجد طلبات جلسات منتظرة حاليا.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {pendingSessions.map((req) => (
                  <div
                    key={req.sessionId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-semibold">
                        طاولة رقم {req.table.tableNumber} -- {req.customer.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        الساعة {formatTimeOnly(req.createdAt)} ({req.table.qrCode})
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="default"
                        disabled={busyId === req.sessionId}
                        onClick={() => quickApprove(req.sessionId)}
                      >
                        <Check size={14} weight="regular" aria-hidden="true" />
                        <span>موافقة</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busyId === req.sessionId}
                        onClick={() => {
                          setRejectTarget(req);
                          setRejectReason("");
                        }}
                      >
                        <X size={14} weight="regular" aria-hidden="true" />
                        <span>رفض</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>حالة طاولات مساحة العمل</CardTitle>
              <CardDescription>
                متابعة مباشرة لتوفر الطاولات والعملاء المتواجدين حاليا.
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/tables">
                <span>إدارة QR</span>
                <ArrowLeft size={14} weight="regular" aria-hidden="true" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
              {tables.map((t) => (
                <div
                  key={t.tableId}
                  className="rounded-xl border border-border bg-muted/30 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm">
                      طاولة #{t.tableNumber}
                    </span>
                    <span dir="ltr" className="font-mono text-[11px] text-muted-foreground">
                      {t.qrCode}
                    </span>
                  </div>
                  <StatusBadge status={t.status} />
                  {t.activeSession ? (
                    <p className="text-xs text-muted-foreground truncate">
                      {t.activeSession.customerName}
                      {t.activeSession.checkoutRequested ? " (طلب شيك)" : ""}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">جاهزة للمسح</p>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setRejectTarget(null);
            setRejectReason("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              رفض طلب الجلسة #{rejectTarget?.sessionId}
            </DialogTitle>
            <DialogDescription>
              سيتم إخطار العميل ({rejectTarget?.customer.name}) على طاولة رقم{" "}
              {rejectTarget?.table.tableNumber} فورا. لن يتم بدء عداد وقت أو إصدار فاتورة.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRejectSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="overview-reject-reason">سبب الرفض (اختياري)</Label>
              <Input
                id="overview-reject-reason"
                placeholder="مثال: الطاولة محجوزة للصيانة حاليا"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectReason("");
                }}
              >
                إلغاء
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={busyId !== null}
              >
                تأكيد الرفض
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
