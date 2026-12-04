"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import QRCode from "qrcode";
import {
  Plus,
  QrCode,
  Printer,
  Copy,
  Trash,
  Desk,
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
import { BrandMark } from "@/components/shared/BrandLogo";
import { StatusBadge } from "@/components/shared/StatusBadge";

interface TableRecord {
  tableId: number;
  tableNumber: number;
  qrCode: string;
  status: "AVAILABLE" | "OCCUPIED";
  activeSession: {
    sessionId: number;
    customerName: string;
  } | null;
}

export default function AdminTablesPage() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [tableNumber, setTableNumber] = useState("");
  const [customQr, setCustomQr] = useState("");
  const [saving, setSaving] = useState(false);

  const [qrModalTable, setQrModalTable] = useState<TableRecord | null>(null);
  const [qrSvgDataUrl, setQrSvgDataUrl] = useState<string>("");

  const { data, isLoading } = useQuery({
    queryKey: ["tables"],
    queryFn: () => apiFetch<{ tables: TableRecord[] }>("/api/tables"),
    refetchInterval: 5000,
  });

  const tables = data?.tables ?? [];

  async function openQrModal(table: TableRecord) {
    setQrModalTable(table);
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_APP_URL || "";
    const scanUrl = `${origin}/scan/${encodeURIComponent(table.qrCode)}`;

    try {
      const dataUrl = await QRCode.toDataURL(scanUrl, {
        width: 280,
        margin: 2,
        color: { dark: "#09090B", light: "#FFFFFF" },
      });
      setQrSvgDataUrl(dataUrl);
    } catch {
      toast.error("تعذر توليد صورة رمز QR.");
    }
  }

  async function handleCreateTable(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/tables", {
        method: "POST",
        body: JSON.stringify({
          tableNumber: Number(tableNumber),
          qrCode: customQr.trim() || undefined,
        }),
      });
      toast.success(`تم إنشاء طاولة رقم ${tableNumber} مع رمز QR فريد.`);
      setCreateOpen(false);
      setTableNumber("");
      setCustomQr("");
      queryClient.invalidateQueries({ queryKey: ["tables"] });
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "تعذر إنشاء الطاولة.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTable(table: TableRecord) {
    try {
      await apiFetch(`/api/tables/${table.tableId}`, { method: "DELETE" });
      toast.success(`تم حذف طاولة رقم ${table.tableNumber}.`);
      queryClient.invalidateQueries({ queryKey: ["tables"] });
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "تعذر حذف الطاولة.");
    }
  }

  function copyScanLink(qrCode: string) {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_APP_URL || "";
    const url = `${origin}/scan/${encodeURIComponent(qrCode)}`;
    navigator.clipboard.writeText(url);
    toast.success("تم نسخ رابط مسح الطاولة بنجاح.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            إدارة الطاولات ورموز QR
          </h1>
          <p className="text-sm text-muted-foreground">
            أنشئ طاولات مساحة العمل، تابع حالة الإشغال، واطبع بطاقات QR الفريدة لكل طاولة.
          </p>
        </div>

        <Button type="button" onClick={() => setCreateOpen(true)}>
          <Plus size={16} weight="regular" aria-hidden="true" />
          <span>إضافة طاولة جديدة</span>
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-44 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {tables.map((table) => (
            <Card key={table.tableId} className="flex flex-col justify-between">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Desk size={20} weight="regular" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="font-bold text-base">
                        طاولة #{table.tableNumber}
                      </h2>
                      <p dir="ltr" className="font-mono text-xs text-muted-foreground text-right">
                        {table.qrCode}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={table.status} />
                </div>

                <div className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                  {table.activeSession ? (
                    <span>
                      جلسة نشطة: <strong className="text-foreground">{table.activeSession.customerName}</strong> (#{table.activeSession.sessionId})
                    </span>
                  ) : (
                    <span>متاحة لمسح رمز QR من العملاء</span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => openQrModal(table)}
                  >
                    <QrCode size={15} weight="regular" aria-hidden="true" />
                    <span>عرض QR</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-9 w-9"
                    aria-label={`نسخ رابط الطاولة رقم ${table.tableNumber}`}
                    onClick={() => copyScanLink(table.qrCode)}
                  >
                    <Copy size={15} weight="regular" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-9 w-9 text-destructive hover:text-destructive"
                    aria-label={`حذف الطاولة رقم ${table.tableNumber}`}
                    disabled={table.status === "OCCUPIED"}
                    onClick={() => handleDeleteTable(table)}
                  >
                    <Trash size={15} weight="regular" aria-hidden="true" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>إضافة طاولة جديدة</DialogTitle>
            <DialogDescription>
              يتم توليد رمز QR فريد تلقائيا إذا تركت حقل الرمز فارغا.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateTable} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="table-num">رقم الطاولة</Label>
              <Input
                id="table-num"
                type="number"
                min={1}
                required
                placeholder="مثال: 9"
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="table-qr">رمز QR مخصص (اختياري)</Label>
              <Input
                id="table-qr"
                dir="ltr"
                placeholder="الافتراضي: QR-T09"
                className="font-mono uppercase text-right"
                value={customQr}
                onChange={(e) => setCustomQr(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                إلغاء
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "جاري الإنشاء..." : "إنشاء الطاولة"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(qrModalTable)}
        onOpenChange={(open) => {
          if (!open) setQrModalTable(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>بطاقة رمز QR -- طاولة رقم {qrModalTable?.tableNumber}</DialogTitle>
            <DialogDescription>
              اطبع هذه البطاقة وضعها على الطاولة ليقوم العميل بمسحها وبدء الجلسة.
            </DialogDescription>
          </DialogHeader>

          {qrModalTable && (
            <div className="printable-qr-area flex flex-col items-center gap-3 rounded-xl border border-border bg-white p-6 text-[#09090B]">
              <div className="flex items-center gap-2">
                <BrandMark size="sm" className="h-7 w-7" />
                <p className="text-xs font-semibold text-[#52525B]">
                  نظام إدارة مساحة العمل الذكية (SWMS)
                </p>
              </div>
              <p className="font-display text-2xl font-bold text-[#09090B]">
                طاولة رقم {qrModalTable.tableNumber}
              </p>
              {qrSvgDataUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrSvgDataUrl}
                  alt={`رمز QR للطاولة رقم ${qrModalTable.tableNumber}`}
                  width={240}
                  height={240}
                  className="rounded-lg border border-[#E4E4E7] p-2"
                />
              )}
              <p dir="ltr" className="font-mono text-sm font-semibold text-[#09090B]">
                {qrModalTable.qrCode}
              </p>
              <p className="text-xs text-[#52525B] text-center">
                امسح الرمز لبدء جلستك وتصفح القائمة وطلب المشروبات.
              </p>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => qrModalTable && copyScanLink(qrModalTable.qrCode)}
            >
              <Copy size={16} weight="regular" aria-hidden="true" />
              <span>نسخ رابط المسح</span>
            </Button>
            <Button type="button" onClick={() => window.print()}>
              <Printer size={16} weight="regular" aria-hidden="true" />
              <span>طباعة البطاقة</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
