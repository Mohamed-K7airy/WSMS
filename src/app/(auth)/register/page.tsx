"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Desk, UserPlus, ArrowRight } from "@phosphor-icons/react";
import { toast } from "sonner";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { ErrorSummary, ErrorSummaryItem } from "@/components/shared/ErrorSummary";

function RegisterFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [summaryErrors, setSummaryErrors] = useState<ErrorSummaryItem[]>([]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setSummaryErrors([]);

    const errs: ErrorSummaryItem[] = [];
    const fErrs: Record<string, string> = {};

    if (name.trim().length < 2) {
      fErrs.name = "يجب أن يتكون الاسم الكامل من حرفين على الأقل.";
      errs.push({ field: "name", message: fErrs.name });
    }
    if (!email.includes("@")) {
      fErrs.email = "يرجى إدخال بريد إلكتروني صحيح.";
      errs.push({ field: "email", message: fErrs.email });
    }
    if (phone.trim().length < 8) {
      fErrs.phone = "يجب أن يتكون رقم الهاتف من 8 أرقام على الأقل.";
      errs.push({ field: "phone", message: fErrs.phone });
    }
    if (password.length < 6) {
      fErrs.password = "يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.";
      errs.push({ field: "password", message: fErrs.password });
    }

    if (errs.length > 0) {
      setFieldErrors(fErrs);
      setSummaryErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, phone, password }),
      });

      toast.success("تم إنشاء حسابك بنجاح. مرحبا بك.");
      if (nextPath && nextPath.startsWith("/")) {
        router.push(nextPath);
      } else {
        router.push("/portal");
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
        setSummaryErrors([{ message: "تعذر إنشاء الحساب. يرجى المحاولة مرة أخرى." }]);
      }
    } finally {
      setSubmitting(false);
    }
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
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-on-accent shadow-sm">
              <Desk size={24} weight="regular" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight">
              تسجيل حساب عميل جديد
            </h1>
            <p className="text-sm text-muted-foreground">
              سجل مرة واحدة لمسح رموز QR للطاولات وبدء الجلسات وطلب المشروبات والمأكولات.
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>إنشاء الحساب</CardTitle>
              <CardDescription>جميع الحقول مطلوبة.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ErrorSummary errors={summaryErrors} />

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="name">الاسم الكامل</Label>
                  <Input
                    id="name"
                    name="name"
                    autoComplete="name"
                    placeholder="محمد أحمد"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.name)}
                  />
                  {fieldErrors.name && (
                    <p className="text-xs font-medium text-destructive">{fieldErrors.name}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="email">البريد الإلكتروني</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.email)}
                  />
                  {fieldErrors.email && (
                    <p className="text-xs font-medium text-destructive">{fieldErrors.email}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="phone">رقم الهاتف</Label>
                  <Input
                    id="phone"
                    name="phone"
                    type="tel"
                    dir="ltr"
                    autoComplete="tel"
                    placeholder="01012345678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.phone)}
                  />
                  {fieldErrors.phone && (
                    <p className="text-xs font-medium text-destructive">{fieldErrors.phone}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password">كلمة المرور</Label>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    dir="ltr"
                    autoComplete="new-password"
                    placeholder="6 أحرف على الأقل"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.password)}
                  />
                  {fieldErrors.password && (
                    <p className="text-xs font-medium text-destructive">{fieldErrors.password}</p>
                  )}
                </div>

                <Button
                  type="submit"
                  variant="accent"
                  className="w-full"
                  disabled={submitting}
                >
                  <UserPlus size={18} weight="regular" aria-hidden="true" />
                  <span>{submitting ? "جاري إنشاء الحساب..." : "إنشاء الحساب"}</span>
                </Button>
              </form>

              <p className="text-center text-sm text-muted-foreground pt-1">
                لديك حساب بالفعل؟{" "}
                <Link
                  href={nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login"}
                  className="font-semibold text-primary hover:underline"
                >
                  تسجيل الدخول
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <RegisterFormContent />
    </Suspense>
  );
}
