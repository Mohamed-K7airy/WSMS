"use client";

import { create } from "zustand";

export type AdminAlertCategory =
  | "SESSION_REQUEST"
  | "NEW_ORDER"
  | "CHECKOUT_REQUEST"
  | "ORDER_CANCELLED"
  | "INFO";

export interface AdminNotificationItem {
  id: string;
  category: AdminAlertCategory;
  title: string;
  message: string;
  href: string;
  createdAt: string;
  read: boolean;
}

interface NotificationsStoreState {
  notifications: AdminNotificationItem[];
  soundEnabled: boolean;
  audioUnlocked: boolean;
  latestBanner: AdminNotificationItem | null;
  addNotification: (
    item: Omit<AdminNotificationItem, "id" | "createdAt" | "read">
  ) => void;
  markAsRead: (id: string) => void;
  markAllRead: () => void;
  clearAll: () => void;
  dismissBanner: () => void;
  toggleSound: () => void;
  setAudioUnlocked: (unlocked: boolean) => void;
}

export const useNotificationsStore = create<NotificationsStoreState>((set) => ({
  notifications: [],
  soundEnabled: true,
  audioUnlocked: false,
  latestBanner: null,
  addNotification: (item) =>
    set((state) => {
      const next: AdminNotificationItem = {
        ...item,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
        read: false,
      };
      return {
        notifications: [next, ...state.notifications].slice(0, 50),
        latestBanner: next,
      };
    }),
  markAsRead: (id) =>
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
      latestBanner:
        state.latestBanner?.id === id ? null : state.latestBanner,
    })),
  markAllRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
      latestBanner: null,
    })),
  clearAll: () => set({ notifications: [], latestBanner: null }),
  dismissBanner: () => set({ latestBanner: null }),
  toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
  setAudioUnlocked: (unlocked) => set({ audioUnlocked: unlocked }),
}));
