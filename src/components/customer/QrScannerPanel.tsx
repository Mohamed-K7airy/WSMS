"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, QrCode, ArrowLeft, StopCircle } from "@phosphor-icons/react";
import { toast } from "sonner";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/StatusBadge";

interface ScannedTable {
  tableId: number;
  tableNumber: number;
  qrCode: string;
  status: "AVAILABLE" | "OCCUPIED";
}

export function QrScannerPanel({
  onSessionRequested,
}: {
  onSessionRequested: () => void;
}) {
  const [manualCode, setManualCode] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [scannedTable, setScannedTable] = useState<ScannedTable | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => undefined);
      }
    };
  }, []);

  async function lookupQrCode(rawCode: string) {
    const trimmed = rawCode.trim();
    if (!trimmed) {
      setLookupError("يرجى إدخال أو مسح رمز QR الخاص بالطاولة (مثل QR-T01).");
      return;
    }

    setLookingUp(true);
    setLookupError(null);
    setScannedTable(null);

    try {
      const match = trimmed.match(/\/scan\/([^/?#]+)/i);
      const code = match?.[1] ? decodeURIComponent(match[1]) : trimmed;

      const res = await apiFetch<{ table: ScannedTable }>(
        `/api/tables/qr/${encodeURIComponent(code)}`
      );
      setScannedTable(res.table);
      setManualCode(res.table.qrCode);
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : "لم يتم العثور على طاولة مطابقة لهذا الرمز.";
      setLookupError(msg);
      toast.error(msg);
    } finally {
      setLookingUp(false);
    }
  }

  async function startCameraScanner() {
    setLookupError(null);
    setCameraActive(true);

    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const scanner = new Html5Qrcode("swms-qr-reader");
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (decodedText) => {
          await stopCameraScanner();
          await lookupQrCode(decodedText);
        },
        () => {}
      );
    } catch {
      setCameraActive(false);
      toast.error(
        "تعذر فتح الكاميرا. يرجى كتابة رمز QR الخاص بالطاولة يدويا بالأسفل."
      );
    }
  }

  async function stopCameraScanner() {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // Already stopped
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  }

  async function handleRequestSession() {
    if (!scannedTable) return;
    setRequesting(true);
    try {
      await apiFetch("/api/sessions", {
        method: "POST",
        body: JSON.stringify({ qrCode: scannedTable.qrCode }),
      });
      toast.success(
        `تم إرسال طلب الجلسة على طاولة رقم ${scannedTable.tableNumber}. بانتظار موافقة مسؤول المكان.`
      );
      setScannedTable(null);
      setManualCode("");
      onSessionRequested();
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "تعذر إرسال طلب الجلسة."
      );
    } finally {
      setRequesting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2 text-primary">
          <QrCode size={22} weight="regular" aria-hidden="true" />
          <span className="text-xs font-semibold">بدء جلسة جديدة</span>
        </div>
        <CardTitle>امسح رمز QR الخاص بطاولتك</CardTitle>
        <CardDescription>
          استخدم كاميرا الجهاز أو اكتب الرمز المطبوع على الطاولة (مثال: QR-T01 إلى QR-T08).
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="space-y-3">
          {!cameraActive ? (
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={startCameraScanner}
            >
              <Camera size={18} weight="regular" aria-hidden="true" />
              <span>فتح ماسح الكاميرا (QR)</span>
            </Button>
          ) : (
            <div className="space-y-3">
              <div
                id="swms-qr-reader"
                className="overflow-hidden rounded-xl border border-border bg-muted/40 min-h-[240px]"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                onClick={stopCameraScanner}
              >
                <StopCircle size={16} weight="regular" aria-hidden="true" />
                <span>إيقاف الكاميرا</span>
              </Button>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            lookupQrCode(manualCode);
          }}
          className="space-y-2"
        >
          <Label htmlFor="table-qr-input">رمز QR للطاولة</Label>
          <div className="flex gap-2">
            <Input
              id="table-qr-input"
              dir="ltr"
              placeholder="QR-T01"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              className="font-mono uppercase text-right"
            />
            <Button type="submit" disabled={lookingUp}>
              {lookingUp ? "جاري التحقق..." : "التحقق من الطاولة"}
            </Button>
          </div>
          {lookupError && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {lookupError}
            </p>
          )}
        </form>

        {scannedTable && (
          <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-muted-foreground">الطاولة المختارة</p>
                <p className="text-xl font-bold">
                  طاولة رقم {scannedTable.tableNumber}
                </p>
                <p dir="ltr" className="font-mono text-xs text-muted-foreground text-right">
                  {scannedTable.qrCode}
                </p>
              </div>
              <StatusBadge status={scannedTable.status} />
            </div>

            {scannedTable.status === "OCCUPIED" ? (
              <p
                role="alert"
                style={{
                  backgroundColor: "var(--status-danger-bg)",
                  color: "var(--status-danger-fg)",
                  borderColor: "var(--status-danger-border)",
                }}
                className="rounded-lg border p-3 text-xs font-medium"
              >
                طاولة رقم {scannedTable.tableNumber} مشغولة حاليا بجلسة أخرى ولا يمكن بدء جلسة جديدة عليها.
              </p>
            ) : (
              <Button
                type="button"
                variant="accent"
                className="w-full"
                disabled={requesting}
                onClick={handleRequestSession}
              >
                <span>
                  {requesting
                    ? "جاري إرسال الطلب..."
                    : `طلب بدء جلسة على طاولة رقم ${scannedTable.tableNumber}`}
                </span>
                <ArrowLeft size={18} weight="regular" aria-hidden="true" />
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
