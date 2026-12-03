"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Desk,
  House,
  Coffee,
  ClipboardText,
  Receipt,
  SignOut,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api-client";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { useCartStore } from "@/store/cart.store";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/portal", label: "جلستي", icon: House },
  { href: "/portal/menu", label: "القائمة", icon: Coffee },
  { href: "/portal/orders", label: "طلباتي", icon: ClipboardText },
  { href: "/portal/bill", label: "الفاتورة", icon: Receipt },
];

export function CustomerShell({
  userName,
  children,
}: {
  userName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const cartCount = useCartStore((s) =>
    s.items.reduce((acc, item) => acc + item.quantity, 0)
  );
  const clearCart = useCartStore((s) => s.clearCart);

  useRealtimeSync("CUSTOMER");

  async function handleLogout() {
    await apiFetch("/api/auth/logout", { method: "POST" });
    clearCart();
    toast.success("تم تسجيل الخروج بنجاح.");
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border glass-surface">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/portal" className="flex items-center gap-2.5 shrink-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-on-primary">
                <Desk size={20} weight="regular" aria-hidden="true" />
              </span>
              <span className="font-display text-base sm:text-lg font-bold tracking-tight whitespace-nowrap">
                مساحة العمل
              </span>
            </Link>

            <nav aria-label="التنقل في بوابة العميل" className="hidden md:flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors duration-150",
                      active
                        ? "bg-primary/10 text-primary font-semibold"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <Icon
                      size={18}
                      weight={active ? "fill" : "regular"}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                    {item.href === "/portal/menu" && cartCount > 0 && (
                      <span
                        aria-label={`${cartCount} أصناف في السلة`}
                        className="me-0.5 rounded-full bg-accent px-1.5 py-0.5 font-mono text-[11px] font-bold text-on-accent"
                      >
                        {cartCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline-block text-sm font-medium text-muted-foreground">
              {userName}
            </span>
            <ThemeToggle />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleLogout}
              aria-label="تسجيل الخروج"
            >
              <SignOut size={16} weight="regular" aria-hidden="true" />
              <span className="hidden sm:inline">خروج</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-24 sm:px-6 md:pb-10">
        {children}
      </main>

      <nav
        aria-label="التنقل السفلي للموبايل"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-border glass-surface md:hidden"
      >
        <div className="grid grid-cols-4 h-16">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors",
                  active ? "text-primary font-semibold" : "text-muted-foreground"
                )}
              >
                <Icon
                  size={20}
                  weight={active ? "fill" : "regular"}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
                {item.href === "/portal/menu" && cartCount > 0 && (
                  <span className="absolute left-4 top-1.5 rounded-full bg-accent px-1.5 py-0.2 font-mono text-[10px] font-bold text-on-accent">
                    {cartCount}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
