"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";

export interface PortalOrderItem {
  orderItemId: number;
  orderId: number;
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface PortalOrder {
  orderId: number;
  sessionId: number;
  status: "PENDING" | "PREPARING" | "READY" | "DELIVERED" | "CANCELLED";
  totalAmount: number;
  createdAt: string;
  items: PortalOrderItem[];
}

export interface PortalPayment {
  paymentId: number;
  billId: number;
  amount: number;
  paymentMethod: "CASH";
  paymentStatus: "PENDING" | "CONFIRMED" | "REJECTED" | "CANCELLED";
  paidAt: string | null;
  notes: string | null;
  createdAt: string;
}

export interface PortalSession {
  sessionId: number;
  status: "PENDING" | "ACTIVE" | "COMPLETED" | "REJECTED";
  startTime: string | null;
  endTime: string | null;
  durationMinutes: number;
  hourlyRate: number;
  sessionCost: number;
  checkoutRequested: boolean;
  checkoutRequestedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  table: {
    tableId: number;
    tableNumber: number;
    qrCode: string;
    status: "AVAILABLE" | "OCCUPIED";
  };
  orders: PortalOrder[];
  eligibility: {
    canGenerateFinalBill: boolean;
    pendingCount: number;
    preparingCount: number;
    readyCount: number;
    deliveredCount: number;
    cancelledCount: number;
    blockingReasons: string[];
  };
  liveBill: {
    durationMinutes: number;
    hourlyRate: number;
    sessionCost: number;
    ordersCost: number;
    totalAmount: number;
  };
  bill: {
    billId: number;
    sessionId: number;
    sessionCost: number;
    ordersCost: number;
    totalAmount: number;
    billDate: string;
    latestPayment: PortalPayment | null;
    confirmedPayment: PortalPayment | null;
    payments: PortalPayment[];
  } | null;
}

export interface CustomerPortalResponse {
  currentSession: PortalSession | null;
  recentHistory: {
    sessionId: number;
    tableNumber: number;
    qrCode: string;
    status: string;
    startTime: string | null;
    endTime: string | null;
    durationMinutes: number;
    sessionCost: number;
    rejectionReason: string | null;
    createdAt: string;
  }[];
}

export function useCustomerPortal() {
  return useQuery({
    queryKey: ["customer", "portal"],
    queryFn: () => apiFetch<CustomerPortalResponse>("/api/sessions/current"),
    refetchInterval: 5000,
  });
}
