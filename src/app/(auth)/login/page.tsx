"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Desk, SignIn, ArrowRight } from "@phosphor-icons/react";
import { toast } from "sonner";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { ErrorSummary, ErrorSummaryItem } from "@/components/shared/ErrorSummary";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [summaryErrors, setSummaryErrors] = useState<ErrorSummaryItem[]>([]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setSummaryErrors([]);

    const localErrors: ErrorSummaryItem[] = [];
    const localFieldErrors: Record<string, string> = {};

    if (!email.trim()) {
      localFieldErrors.email = "البريد الإلكتروني مطلوب.";
      localErrors.push({ field: "email", message: "أدخل البريد الإلكتروني الخاص بك." });
    }
    if (!password) {
      localFieldErrors.password = "كلمة المرور مطلوبة.";
      localErrors.push({ field: "password", message: "أدخل كلمة المرور." });
    }

    if (localErrors.length > 0) {
      setFieldErrors(localFieldErrors);
      setSummaryErrors(localErrors);
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiFetch<{
        user: { role: "ADMIN" | "CUSTOMER"; name: string };
      }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      toast.success(`مرحبا بعودتك، ${data.user.name}.`);

      if (nextPath && nextPath.startsWith("/")) {
        router.push(nextPath);
      } else {
        router.push(data.user.role === "ADMIN" ? "/admin" : "/portal");
      }
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.fieldErrors) {
          setFieldErrors(err.fieldErrors);
          setSummaryErrors(
            Object.entries(err.fieldErrors).map(([field, message]) => ({
              field,
              message,
            }))
          );
        } else {
          setSummaryErrors([{ message: err.message }]);
        }
        toast.error(err.message);
      } else {
        setSummaryErrors([{ message: "تعذر تسجيل الدخول. يرجى المحاولة مرة أخرى." }]);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(demoEmail: string, demoPassword: string) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setFieldErrors({});
    setSummaryErrors([]);
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="flex h-16 items-center justify-between border-b border-border bg-card px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowRight size={16} weight="regular" aria-hidden="true" />
          <span>العودة للرئيسية</span>
        </Link>
        <ThemeToggle />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-on-primary shadow-sm">
              <Desk size={24} weight="regular" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight">
              تسجيل الدخول للنظام
            </h1>
            <p className="text-sm text-muted-foreground">
              الدخول إلى بوابة العميل أو لوحة تحكم مسؤول مساحة العمل.
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>بيانات الحساب</CardTitle>
              <CardDescription>
                يتم التعرف على نوع الحساب (أدمن أو عميل) تلقائيا عند الدخول.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ErrorSummary errors={summaryErrors} />

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="email">البريد الإلكتروني</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    placeholder="name@swms.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.email)}
                  />
                  {fieldErrors.email && (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password">كلمة المرور</Label>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    dir="ltr"
                    autoComplete="current-password"
                    placeholder="أدخل كلمة المرور"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.password)}
                  />
                  {fieldErrors.password && (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.password}
                    </p>
                  )}
                </div>

                <Button type="submit" className="w-full" disabled={submitting}>
                  <SignIn size={18} weight="regular" aria-hidden="true" />
                  <span>{submitting ? "جاري تسجيل الدخول..." : "تسجيل الدخول"}</span>
                </Button>
              </form>

              <div className="border-t border-border pt-4 space-y-2.5">
                <p className="text-xs font-semibold text-muted-foreground">
                  حسابات التجربة الجاهزة
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fillDemo("admin@swms.com", "Admin@123")}
                  >
                    تعبئة حساب الأدمن
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fillDemo("customer@swms.com", "Customer@123")}
                  >
                    تعبئة حساب العميل
                  </Button>
                </div>
              </div>

              <p className="text-center text-sm text-muted-foreground pt-1">
                عميل جديد؟{" "}
                <Link
                  href={nextPath ? `/register?next=${encodeURIComponent(nextPath)}` : "/register"}
                  className="font-semibold text-primary hover:underline"
                >
                  إنشاء حساب جديد
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <LoginFormContent />
    </Suspense>
  );
}
