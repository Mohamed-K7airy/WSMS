"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  playNotificationSound,
  unlockNotificationAudio,
} from "@/lib/sound";
import { useNotificationsStore } from "@/store/notifications.store";

interface SseEventMessage {
  type: string;
  payload?: Record<string, unknown>;
}

const ORDER_STATUS_AR: Record<string, string> = {
  PENDING: "قيد الانتظار",
  PREPARING: "جاري التحضير",
  READY: "جاهز للتسليم",
  DELIVERED: "تم التسليم",
  CANCELLED: "ملغي",
};

function sendBrowserDesktopNotification(title: string, body: string) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission === "granted") {
    try {
      new Notification(title, { body });
    } catch {
      // Ignore browser restrictions
    }
  }
}

/**
 * Connects to /api/events SSE stream, plays audible alerts, populates the Admin Notification Center,
 * and invalidates relevant TanStack Query caches in real time (NFR-02).
 */
export function useRealtimeSync(role: "ADMIN" | "CUSTOMER") {
  const queryClient = useQueryClient();

  useEffect(() => {
    const handleUnlock = async () => {
      const ok = await unlockNotificationAudio();
      if (ok) {
        useNotificationsStore.getState().setAudioUnlocked(true);
      }
    };

    window.addEventListener("pointerdown", handleUnlock, { once: true });
    window.addEventListener("keydown", handleUnlock, { once: true });

    const source = new EventSource("/api/events");

    source.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data) as SseEventMessage;
        if (!msg?.type || msg.type === "CONNECTED") return;

        const { soundEnabled, addNotification } =
          useNotificationsStore.getState();

        if (role === "ADMIN") {
          queryClient.invalidateQueries({ queryKey: ["admin"] });
          queryClient.invalidateQueries({ queryKey: ["tables"] });

          if (msg.type === "SESSION_REQUESTED") {
            const tableNum = msg.payload?.tableNumber ?? "";
            const title = "طلب جلسة جديدة";
            const message = `عميل يطلب بدء جلسة على طاولة رقم ${tableNum}.`;
            addNotification({
              category: "SESSION_REQUEST",
              title,
              message,
              href: "/admin/sessions",
            });
            toast.info(`${title}: ${message}`);
            if (soundEnabled) playNotificationSound("session");
            sendBrowserDesktopNotification(title, message);
          } else if (msg.type === "ORDER_CREATED") {
            const orderId = msg.payload?.orderId ?? "";
            const total = msg.payload?.totalAmount
              ? ` (${Number(msg.payload.totalAmount).toFixed(2)} ج.م)`
              : "";
            const title = "طلب أوردر جديد";
            const message = `تم استلام أوردر جديد رقم #${orderId}${total}.`;
            addNotification({
              category: "NEW_ORDER",
              title,
              message,
              href: "/admin/orders",
            });
            toast.info(`${title}: ${message}`);
            if (soundEnabled) playNotificationSound("order");
            sendBrowserDesktopNotification(title, message);
          } else if (msg.type === "SESSION_CHECKOUT_REQUESTED") {
            const sessionId = msg.payload?.sessionId ?? "";
            const title = "طلب إنهاء حساب (شيك)";
            const message = `العميل طلب إغلاق الحساب وإصدار الفاتورة للجلسة رقم #${sessionId}.`;
            addNotification({
              category: "CHECKOUT_REQUEST",
              title,
              message,
              href: "/admin/billing",
            });
            toast.warning(`${title}: ${message}`);
            if (soundEnabled) playNotificationSound("checkout");
            sendBrowserDesktopNotification(title, message);
          } else if (msg.type === "ORDER_CANCELLED") {
            const orderId = msg.payload?.orderId ?? "";
            const title = "إلغاء أوردر من العميل";
            const message = `قام العميل بإلغاء الأوردر رقم #${orderId} قبل بدء التحضير.`;
            addNotification({
              category: "ORDER_CANCELLED",
              title,
              message,
              href: "/admin/orders",
            });
            toast.info(`${title}: ${message}`);
            if (soundEnabled) playNotificationSound("cancel");
          }
        } else {
          queryClient.invalidateQueries({ queryKey: ["customer"] });
          queryClient.invalidateQueries({ queryKey: ["products"] });

          if (msg.type === "SESSION_APPROVED") {
            toast.success(
              `تمت الموافقة على جلستك على طاولة رقم ${msg.payload?.tableNumber ?? ""} وبدأ احتساب الوقت.`
            );
            playNotificationSound("success");
          } else if (msg.type === "SESSION_REJECTED") {
            toast.error(
              String(
                msg.payload?.reason ||
                  "تم رفض طلب الجلسة من قبل مسؤول مساحة العمل."
              )
            );
            playNotificationSound("cancel");
          } else if (msg.type === "ORDER_UPDATED") {
            const st = String(msg.payload?.status ?? "");
            toast.info(
              `تم تحديث حالة الأوردر #${msg.payload?.orderId ?? ""} إلى: ${ORDER_STATUS_AR[st] ?? st}.`
            );
            playNotificationSound("success");
          } else if (msg.type === "BILL_GENERATED") {
            toast.success("تم إصدار فاتورتك النهائية وهي جاهزة للدفع النقدي.");
            playNotificationSound("checkout");
          } else if (msg.type === "PAYMENT_CONFIRMED") {
            toast.success("تم تأكيد استلام الدفع النقدي بنجاح.");
            playNotificationSound("success");
          } else if (msg.type === "PAYMENT_REJECTED") {
            toast.error(
              String(
                msg.payload?.reason ||
                  "لم يتم تأكيد الدفع النقدي. يرجى مراجعة مسؤول الحسابات."
              )
            );
            playNotificationSound("cancel");
          } else if (msg.type === "SESSION_ENDED") {
            toast.success("تم إنهاء جلستك بنجاح. شكرا لزيارتك.");
            playNotificationSound("success");
          }
        }
      } catch {
        // Ignore keepalive frames
      }
    };

    source.onerror = () => {
      // Browser EventSource reconnects automatically; TanStack Query polling keeps UI in sync.
    };

    return () => {
      window.removeEventListener("pointerdown", handleUnlock);
      window.removeEventListener("keydown", handleUnlock);
      source.close();
    };
  }, [queryClient, role]);
}
