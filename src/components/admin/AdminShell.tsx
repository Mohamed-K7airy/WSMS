"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Desk,
  SquaresFour,
  UsersThree,
  QrCode,
  CookingPot,
  Coffee,
  Receipt,
  ChartLineUp,
  SignOut,
  List,
  X,
  BellRinging,
  ArrowLeft,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api-client";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { useNotificationsStore } from "@/store/notifications.store";
import { AdminNotificationsMenu } from "@/components/admin/AdminNotificationsMenu";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ADMIN_NAV = [
  { href: "/admin", label: "النظرة العامة", icon: SquaresFour },
  { href: "/admin/sessions", label: "الجلسات والطلبات", icon: UsersThree },
  { href: "/admin/tables", label: "الطاولات ورموز QR", icon: QrCode },
  { href: "/admin/orders", label: "طابور الأوردرات", icon: CookingPot },
  { href: "/admin/products", label: "القائمة والأسعار", icon: Coffee },
  { href: "/admin/billing", label: "الفواتير والدفع النقدي", icon: Receipt },
  { href: "/admin/reports", label: "التقارير والإحصائيات", icon: ChartLineUp },
];

export function AdminShell({
  adminName,
  children,
}: {
  adminName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const latestBanner = useNotificationsStore((s) => s.latestBanner);
  const dismissBanner = useNotificationsStore((s) => s.dismissBanner);
  const markAsRead = useNotificationsStore((s) => s.markAsRead);

  useRealtimeSync("ADMIN");

  async function handleLogout() {
    await apiFetch("/api/auth/logout", { method: "POST" });
    toast.success("تم تسجيل خروج الأدمن بنجاح.");
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* القائمة الجانبية لسطح المكتب (يمين في RTL) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-l border-border bg-card shrink-0">
        <div className="flex h-16 items-center gap-2.5 border-b border-border px-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-on-primary">
            <Desk size={20} weight="regular" aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-base font-bold leading-none">
              لوحة تحكم الأدمن
            </p>
            <p className="text-[11px] text-muted-foreground mt-1">
              إدارة مساحة العمل الذكية
            </p>
          </div>
        </div>

        <nav aria-label="قائمة تنقل الأدمن" className="flex-1 space-y-1 p-3">
          {ADMIN_NAV.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150",
                  active
                    ? "bg-primary text-on-primary shadow-xs"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon
                  size={18}
                  weight={active ? "fill" : "regular"}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-3 space-y-2">
          <div className="rounded-lg bg-muted/60 px-3 py-2">
            <p className="text-xs font-semibold truncate">{adminName}</p>
            <p className="text-[11px] text-muted-foreground">مسؤول مساحة العمل</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full justify-start"
            onClick={handleLogout}
          >
            <SignOut size={16} weight="regular" aria-hidden="true" />
            <span>تسجيل الخروج</span>
          </Button>
        </div>
      </aside>

      {/* القائمة الجانبية للموبايل */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 right-0 w-72 bg-card border-l border-border flex flex-col z-50">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <span className="font-display text-base font-bold">
                لوحة تحكم الأدمن
              </span>
              <button
                type="button"
                aria-label="إغلاق القائمة"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-2 hover:bg-muted cursor-pointer"
              >
                <X size={20} weight="regular" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {ADMIN_NAV.map((item) => {
                const active = pathname === item.href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-primary text-on-primary"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <Icon
                      size={18}
                      weight={active ? "fill" : "regular"}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-border p-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full justify-start"
                onClick={handleLogout}
              >
                <SignOut size={16} weight="regular" aria-hidden="true" />
                <span>تسجيل الخروج</span>
              </Button>
            </div>
          </aside>
        </div>
      )}

      {/* العمود الرئيسي */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border glass-surface px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="فتح قائمة التنقل"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-border p-2 hover:bg-muted lg:hidden cursor-pointer"
            >
              <List size={20} weight="regular" aria-hidden="true" />
            </button>
            <p className="text-sm font-bold text-foreground">
              عمليات مساحة العمل الذكية
            </p>
          </div>

          <div className="flex items-center gap-2">
            <AdminNotificationsMenu />
            <ThemeToggle />
          </div>
        </header>

        {/* شريط التنبيه العاجل الفوري أعلى لوحة الأدمن */}
        {latestBanner && (
          <div
            role="status"
            aria-live="assertive"
            style={{
              backgroundColor: "var(--status-warning-bg)",
              color: "var(--status-warning-fg)",
              borderColor: "var(--status-warning-border)",
            }}
            className="border-b px-4 py-2.5 sm:px-6"
          >
            <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <div className="flex items-center gap-2 font-semibold">
                <BellRinging size={18} weight="fill" aria-hidden="true" className="shrink-0" />
                <span>{latestBanner.title}:</span>
                <span className="font-normal">{latestBanner.message}</span>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={latestBanner.href}
                  onClick={() => markAsRead(latestBanner.id)}
                  className="inline-flex items-center gap-1 rounded-md border border-current px-2.5 py-1 text-xs font-semibold hover:opacity-80"
                >
                  <span>عرض الآن</span>
                  <ArrowLeft size={13} weight="regular" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  aria-label="إخفاء التنبيه"
                  onClick={dismissBanner}
                  className="rounded-md p-1 hover:opacity-75 cursor-pointer"
                >
                  <X size={15} weight="regular" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
