"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Bell,
  BellRinging,
  SpeakerHigh,
  SpeakerSlash,
  Check,
  Trash,
  ArrowLeft,
  UsersThree,
  CookingPot,
  Receipt,
  Prohibit,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import {
  useNotificationsStore,
  AdminAlertCategory,
} from "@/store/notifications.store";
import {
  playNotificationSound,
  unlockNotificationAudio,
} from "@/lib/sound";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatTimeOnly } from "@/lib/utils";

function CategoryIcon({ category }: { category: AdminAlertCategory }) {
  switch (category) {
    case "SESSION_REQUEST":
      return <UsersThree size={18} weight="regular" aria-hidden="true" className="text-primary shrink-0" />;
    case "NEW_ORDER":
      return <CookingPot size={18} weight="regular" aria-hidden="true" className="text-accent shrink-0" />;
    case "CHECKOUT_REQUEST":
      return <Receipt size={18} weight="regular" aria-hidden="true" className="text-primary shrink-0" />;
    case "ORDER_CANCELLED":
      return <Prohibit size={18} weight="regular" aria-hidden="true" className="text-destructive shrink-0" />;
    default:
      return <Bell size={18} weight="regular" aria-hidden="true" className="text-muted-foreground shrink-0" />;
  }
}

export function AdminNotificationsMenu() {
  const [open, setOpen] = useState(false);

  const notifications = useNotificationsStore((s) => s.notifications);
  const soundEnabled = useNotificationsStore((s) => s.soundEnabled);
  const toggleSound = useNotificationsStore((s) => s.toggleSound);
  const setAudioUnlocked = useNotificationsStore((s) => s.setAudioUnlocked);
  const markAsRead = useNotificationsStore((s) => s.markAsRead);
  const markAllRead = useNotificationsStore((s) => s.markAllRead);
  const clearAll = useNotificationsStore((s) => s.clearAll);

  const unreadCount = notifications.filter((n) => !n.read).length;

  async function handleSoundButton() {
    if (!soundEnabled) {
      toggleSound();
      const ok = await unlockNotificationAudio();
      if (ok) setAudioUnlocked(true);
      await playNotificationSound("order");
      toast.success("تم تفعيل صوت التنبيهات الفورية.");
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
        Notification.requestPermission().catch(() => undefined);
      }
    } else {
      toggleSound();
      toast.info("تم كتم صوت التنبيهات.");
    }
  }

  async function handleTestSound() {
    const ok = await unlockNotificationAudio();
    if (ok) setAudioUnlocked(true);
    await playNotificationSound("checkout");
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => undefined);
    }
    toast.success("الصوت يعمل بنجاح. ستسمع تنبيها فوريا عند كل طلب جديد.");
  }

  return (
    <>
      <div className="flex items-center gap-1.5">
        {/* Sound Mute / Unmute */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleSoundButton}
          aria-label={soundEnabled ? "كتم صوت التنبيهات" : "تفعيل صوت التنبيهات"}
          className="h-10 gap-1.5 px-3"
        >
          {soundEnabled ? (
            <SpeakerHigh size={17} weight="regular" aria-hidden="true" className="text-primary" />
          ) : (
            <SpeakerSlash size={17} weight="regular" aria-hidden="true" className="text-muted-foreground" />
          )}
          <span className="hidden md:inline text-xs">
            {soundEnabled ? "الصوت مفعل" : "صامت"}
          </span>
        </Button>

        {/* Notification Center Bell */}
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => setOpen(true)}
          aria-label={`مركز التنبيهات (${unreadCount} غير مقروء)`}
          className="relative h-10 w-10 rounded-lg"
        >
          {unreadCount > 0 ? (
            <BellRinging
              size={19}
              weight="fill"
              aria-hidden="true"
              className="text-accent"
            />
          ) : (
            <Bell size={19} weight="regular" aria-hidden="true" />
          )}
          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -left-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 font-mono text-[11px] font-bold text-on-destructive">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </div>

      {/* Live Notification Center Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>مركز التنبيهات المباشرة</DialogTitle>
            <DialogDescription>
              تظهر هنا طلبات الجلسات والأوردرات وطلبات الشيك فور حدوثها مع تنبيه صوتي.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleTestSound}
            >
              <SpeakerHigh size={15} weight="regular" aria-hidden="true" />
              <span>تفعيل وتجربة الصوت</span>
            </Button>

            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={markAllRead}
                >
                  <Check size={14} weight="regular" aria-hidden="true" />
                  <span>تحديد كمقروء</span>
                </Button>
              )}
              {notifications.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={clearAll}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash size={14} weight="regular" aria-hidden="true" />
                  <span>مسح</span>
                </Button>
              )}
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-border">
            {notifications.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">
                لا توجد تنبيهات جديدة حتى الآن. ستظهر التنبيهات تلقائيا عند قيام أي عميل بإجراء.
              </div>
            ) : (
              notifications.map((n) => (
                <Link
                  key={n.id}
                  href={n.href}
                  onClick={() => {
                    markAsRead(n.id);
                    setOpen(false);
                  }}
                  className={`flex items-start gap-3 py-3 px-2 rounded-lg transition-colors hover:bg-muted/60 ${
                    !n.read ? "bg-primary/5" : ""
                  }`}
                >
                  <div className="mt-0.5">
                    <CategoryIcon category={n.category} />
                  </div>
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold truncate">{n.title}</p>
                      <span className="text-[11px] text-muted-foreground shrink-0">
                        {formatTimeOnly(n.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {n.message}
                    </p>
                  </div>
                  <ArrowLeft
                    size={15}
                    weight="regular"
                    aria-hidden="true"
                    className="mt-1 text-muted-foreground shrink-0"
                  />
                </Link>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
