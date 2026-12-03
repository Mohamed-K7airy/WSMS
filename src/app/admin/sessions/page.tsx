"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, X, Receipt } from "@phosphor-icons/react";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LiveTimer } from "@/components/shared/LiveTimer";
import { formatCurrency, formatDateTime, formatDurationMinutes } from "@/lib/utils";

interface AdminSession {
  sessionId: number;
  status: "PENDING" | "ACTIVE" | "COMPLETED" | "REJECTED";
  startTime: string | null;
  endTime: string | null;
  durationMinutes: number;
  hourlyRate: number;
  checkoutRequested: boolean;
  rejectionReason: string | null;
  createdAt: string;
  table: { tableNumber: number; qrCode: string };
  customer: { name: string; email: string; phone: string };
  liveBill: { totalAmount: number; sessionCost: number; ordersCost: number };
  bill: { billId: number; totalAmount: number } | null;
}

const FILTERS = [
  { key: "ALL", label: "الكل" },
  { key: "PENDING", label: "بانتظار الموافقة" },
  { key: "ACTIVE", label: "النشطة" },
  { key: "COMPLETED", label: "المكتملة" },
  { key: "REJECTED", label: "المرفوضة" },
] as const;

export default function AdminSessionsPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("ALL");
  const [rejectTarget, setRejectTarget] = useState<AdminSession | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "sessions", filter],
    queryFn: () =>
      apiFetch<{ sessions: AdminSession[] }>(
        `/api/sessions${filter === "ALL" ? "" : `?status=${filter}`}`
      ),
    refetchInterval: 4000,
  });

  async function handleApprove(sessionId: number) {
    setBusyId(sessionId);
    try {
      await apiFetch(`/api/sessions/${sessionId}/approve`, { method: "POST" });
      toast.success(`تمت الموافقة على الجلسة #${sessionId} وبدأ العداد.`);
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      queryClient.invalidateQueries({ queryKey: ["tables"] });
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "فشلت عملية الموافقة.");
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
        body: JSON.stringify({ reason: rejectReason }),
      });
      toast.info(`تم رفض طلب الجلسة #${rejectTarget.sessionId} وإبلاغ العميل.`);
      setRejectTarget(null);
      setRejectReason("");
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "فشل رفض الطلب.");
    } finally {
      setBusyId(null);
    }
  }

  const sessions = data?.sessions ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            إدارة الجلسات وطلبات الحجز
          </h1>
          <p className="text-sm text-muted-foreground">
            راجع طلبات الجلسات الواردة، وافق عليها أو ارفضها مع توضيح السبب، وتابع الجلسات النشطة لحظيا.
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

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              جاري تحميل الجلسات...
            </div>
          ) : sessions.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              لا توجد جلسات مطابقة للتصفية الحالية.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>رقم الجلسة</TableHead>
                  <TableHead>الطاولة</TableHead>
                  <TableHead>العميل</TableHead>
                  <TableHead>الحالة</TableHead>
                  <TableHead>المدة</TableHead>
                  <TableHead>الحساب</TableHead>
                  <TableHead className="text-left">الإجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessions.map((s) => (
                  <TableRow key={s.sessionId}>
                    <TableCell className="font-mono font-semibold">
                      #{s.sessionId}
                      <div className="font-sans text-[11px] font-normal text-muted-foreground">
                        {formatDateTime(s.createdAt)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-semibold">طاولة #{s.table.tableNumber}</span>
                      <div dir="ltr" className="font-mono text-xs text-muted-foreground text-right">
                        {s.table.qrCode}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-medium">{s.customer.name}</span>
                      <div dir="ltr" className="text-xs text-muted-foreground text-right">
                        {s.customer.phone}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge status={s.status} />
                        {s.status === "ACTIVE" && s.checkoutRequested && (
                          <span className="text-[11px] font-semibold text-accent">
                            طلب إنهاء حساب (شيك)
                          </span>
                        )}
                        {s.status === "REJECTED" && s.rejectionReason && (
                          <span className="text-[11px] text-muted-foreground max-w-[180px] truncate">
                            {s.rejectionReason}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {s.status === "ACTIVE" ? (
                        <LiveTimer
                          startTime={s.startTime}
                          frozenMinutes={s.bill ? s.durationMinutes : undefined}
                        />
                      ) : s.status === "COMPLETED" ? (
                        <span className="text-xs">
                          {formatDurationMinutes(s.durationMinutes)}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">--</span>
                      )}
                    </TableCell>
                    <TableCell className="font-mono font-semibold tabular-nums">
                      {s.status === "REJECTED" || s.status === "PENDING"
                        ? "--"
                        : formatCurrency(
                            s.bill ? s.bill.totalAmount : s.liveBill.totalAmount
                          )}
                    </TableCell>
                    <TableCell className="text-left">
                      {s.status === "PENDING" ? (
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            disabled={busyId === s.sessionId}
                            onClick={() => handleApprove(s.sessionId)}
                          >
                            <Check size={14} weight="regular" aria-hidden="true" />
                            <span>موافقة</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busyId === s.sessionId}
                            onClick={() => setRejectTarget(s)}
                          >
                            <X size={14} weight="regular" aria-hidden="true" />
                            <span>رفض</span>
                          </Button>
                        </div>
                      ) : s.status === "ACTIVE" ? (
                        <Button asChild size="sm" variant="outline">
                          <Link href="/admin/billing">
                            <Receipt size={14} weight="regular" aria-hidden="true" />
                            <span>الفاتورة</span>
                          </Link>
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">مؤرشفة</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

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
              سيتم إخطار العميل ({rejectTarget?.customer.name}) فورا. لن يتم بدء عداد وقت أو إصدار فاتورة.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRejectSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reject-reason">سبب الرفض (اختياري)</Label>
              <Input
                id="reject-reason"
                placeholder="مثال: الطاولة محجوزة للصيانة حاليا"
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
                تأكيد الرفض
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
