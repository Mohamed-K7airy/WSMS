"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { QrCode, ArrowLeft, WarningCircle, Desk } from "@phosphor-icons/react";
import { toast } from "sonner";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

interface TableInfo {
  tableId: number;
  tableNumber: number;
  qrCode: string;
  status: "AVAILABLE" | "OCCUPIED";
}

interface AuthMeResponse {
  user: { userId: number; role: "ADMIN" | "CUSTOMER"; name: string } | null;
}

export default function ScanQrLandingPage() {
  const params = useParams<{ qrCode: string }>();
  const router = useRouter();
  const qrCode = decodeURIComponent(params.qrCode || "");

  const [table, setTable] = useState<TableInfo | null>(null);
  const [user, setUser] = useState<AuthMeResponse["user"]>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [tableRes, meRes] = await Promise.all([
          apiFetch<{ table: TableInfo }>(
            `/api/tables/qr/${encodeURIComponent(qrCode)}`
          ),
          apiFetch<AuthMeResponse>("/api/auth/me"),
        ]);
        if (!active) return;
        setTable(tableRes.table);
        setUser(meRes.user);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : "تعذر التحقق من رمز QR الخاص بالطاولة."
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [qrCode]);

  async function handleRequestSession() {
    if (!table) return;
    setRequesting(true);
    try {
      await apiFetch("/api/sessions", {
        method: "POST",
        body: JSON.stringify({ qrCode: table.qrCode }),
      });
      toast.success(
        `تم إرسال طلب الجلسة على طاولة رقم ${table.tableNumber}. بانتظار موافقة الأدمن.`
      );
      router.push("/portal");
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "تعذر إرسال طلب الجلسة."
      );
    } finally {
      setRequesting(false);
    }
  }

  const nextUrl = `/scan/${encodeURIComponent(qrCode)}`;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="flex h-16 items-center justify-between border-b border-border bg-card px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-on-primary">
            <Desk size={18} weight="regular" aria-hidden="true" />
          </span>
          <span className="font-display text-base font-bold">نظام إدارة مساحة العمل</span>
        </Link>
        <ThemeToggle />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="flex items-center gap-2 text-primary mb-1">
              <QrCode size={22} weight="regular" aria-hidden="true" />
              <span className="text-xs font-semibold">تسجيل دخول الطاولة</span>
            </div>
            <CardTitle>التحقق من رمز QR</CardTitle>
            <CardDescription>
              الرمز الممسوح:{" "}
              <span dir="ltr" className="font-mono font-semibold text-foreground inline-block">
                {qrCode}
              </span>
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {loading ? (
              <div className="space-y-3 py-6 text-center text-sm text-muted-foreground">
                جاري التحقق من حالة الطاولة...
              </div>
            ) : error || !table ? (
              <div
                role="alert"
                style={{
                  backgroundColor: "var(--status-danger-bg)",
                  color: "var(--status-danger-fg)",
                  borderColor: "var(--status-danger-border)",
                }}
                className="flex items-start gap-2.5 rounded-xl border p-4 text-sm"
              >
                <WarningCircle size={20} weight="regular" aria-hidden="true" className="shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">الطاولة غير موجودة</p>
                  <p className="mt-1">{error}</p>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 p-4">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      طاولة مساحة العمل
                    </p>
                    <p className="text-2xl font-bold tracking-tight">
                      طاولة رقم {table.tableNumber}
                    </p>
                    <p dir="ltr" className="font-mono text-xs text-muted-foreground mt-0.5 text-right">
                      {table.qrCode}
                    </p>
                  </div>
                  <StatusBadge status={table.status} />
                </div>

                {table.status === "OCCUPIED" ? (
                  <div
                    role="alert"
                    style={{
                      backgroundColor: "var(--status-warning-bg)",
                      color: "var(--status-warning-fg)",
                      borderColor: "var(--status-warning-border)",
                    }}
                    className="rounded-xl border p-4 text-sm"
                  >
                    هذه الطاولة مشغولة حاليا بجلسة نشطة ولا يمكن بدء جلسة أخرى عليها. يرجى مسح رمز طاولة متاحة أخرى.
                  </div>
                ) : !user ? (
                  <div className="space-y-3">
                    <p className="text-sm text-muted-foreground">
                      قم بتسجيل الدخول أو إنشاء حساب عميل لطلب بدء جلسة على طاولة رقم {table.tableNumber}.
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <Button asChild variant="default">
                        <Link href={`/login?next=${encodeURIComponent(nextUrl)}`}>
                          تسجيل الدخول
                        </Link>
                      </Button>
                      <Button asChild variant="accent">
                        <Link href={`/register?next=${encodeURIComponent(nextUrl)}`}>
                          إنشاء حساب
                        </Link>
                      </Button>
                    </div>
                  </div>
                ) : user.role === "ADMIN" ? (
                  <div className="space-y-3">
                    <p className="text-sm text-muted-foreground">
                      أنت مسجل دخول كمسؤول ({user.name}). يمكنك إدارة الطاولات والجلسات من لوحة التحكم.
                    </p>
                    <Button asChild className="w-full">
                      <Link href="/admin/tables">فتح إدارة الطاولات</Link>
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="accent"
                    size="lg"
                    className="w-full"
                    disabled={requesting}
                    onClick={handleRequestSession}
                  >
                    <span>
                      {requesting
                        ? "جاري إرسال الطلب..."
                        : `طلب بدء جلسة على طاولة رقم ${table.tableNumber}`}
                    </span>
                    <ArrowLeft size={18} weight="regular" aria-hidden="true" />
                  </Button>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
