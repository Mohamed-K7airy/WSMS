import { describe, it, expect } from "vitest";
import {
  calculateDurationMinutes,
  calculateFullBill,
  calculateOrdersCost,
  calculateSessionCost,
  canCustomerCancelOrder,
  evaluateCheckoutEligibility,
  isValidOrderStatusTransition,
} from "@/lib/billing";
import { normalizeQrCode } from "@/lib/qr";

describe("SWMS Proportional Billing Engine (FR-07, D-01, D-02, BR-05, BR-06, BR-09)", () => {
  it("matches SRS Section 9.2 Example 1 (160 min @ 30 EGP/hr + 2 delivered + 1 cancelled)", () => {
    const result = calculateFullBill({
      hourlyRate: 30,
      durationMinutes: 160,
      orders: [
        { orderId: 1, status: "DELIVERED", totalAmount: 50 }, // 2 x 25 Coffee
        { orderId: 2, status: "DELIVERED", totalAmount: 60 }, // 1 x 60 Sandwich
        { orderId: 3, status: "CANCELLED", totalAmount: 30 }, // 1 x 30 Juice (excluded)
      ],
    });

    expect(result.sessionCost).toBe(80);
    expect(result.ordersCost).toBe(110);
    expect(result.totalAmount).toBe(190);
  });

  it("matches SRS Section 9.3 Example 2 (90 min @ 30 EGP/hr + 3 delivered orders)", () => {
    const result = calculateFullBill({
      hourlyRate: 30,
      durationMinutes: 90,
      orders: [
        { orderId: 1, status: "DELIVERED", totalAmount: 30 }, // 2 x 15 Tea
        { orderId: 2, status: "DELIVERED", totalAmount: 25 }, // 1 x 25 Coffee
        { orderId: 3, status: "DELIVERED", totalAmount: 40 }, // 2 x 20 Cake
      ],
    });

    expect(result.sessionCost).toBe(45);
    expect(result.ordersCost).toBe(95);
    expect(result.totalAmount).toBe(140);
  });

  it("calculates partial hours proportionally without rounding up to a full hour", () => {
    expect(calculateSessionCost(30, 0)).toBe(0);
    expect(calculateSessionCost(30, 1)).toBe(0.5);
    expect(calculateSessionCost(30, 15)).toBe(7.5);
    expect(calculateSessionCost(30, 40)).toBe(20);
    expect(calculateSessionCost(45, 20)).toBe(15);
  });

  it("calculates whole elapsed minutes accurately", () => {
    const start = new Date("2026-11-26T10:00:00Z");
    const end = new Date("2026-11-26T12:40:00Z");
    expect(calculateDurationMinutes(start, end)).toBe(160);
    expect(calculateDurationMinutes(null, end)).toBe(0);
  });

  it("excludes all cancelled orders from Orders Cost (BR-09)", () => {
    const cost = calculateOrdersCost([
      { orderId: 1, status: "CANCELLED", totalAmount: 100 },
      { orderId: 2, status: "CANCELLED", totalAmount: 45 },
    ]);
    expect(cost).toBe(0);
  });
});

describe("SWMS Checkout Eligibility Gate (BR-19, D-07, Section 8.2)", () => {
  it("blocks final bill when any order is Pending, Preparing, or Ready", () => {
    const res = evaluateCheckoutEligibility([
      { orderId: 1, status: "DELIVERED", totalAmount: 25 },
      { orderId: 2, status: "PENDING", totalAmount: 30 },
      { orderId: 3, status: "PREPARING", totalAmount: 60 },
      { orderId: 4, status: "READY", totalAmount: 20 },
    ]);

    expect(res.canGenerateFinalBill).toBe(false);
    expect(res.pendingCount).toBe(1);
    expect(res.preparingCount).toBe(1);
    expect(res.readyCount).toBe(1);
    expect(res.blockingReasons).toHaveLength(3);
  });

  it("allows final bill when all non-cancelled orders are Delivered (or Cancelled)", () => {
    const res = evaluateCheckoutEligibility([
      { orderId: 1, status: "DELIVERED", totalAmount: 50 },
      { orderId: 2, status: "CANCELLED", totalAmount: 30 },
    ]);
    expect(res.canGenerateFinalBill).toBe(true);
    expect(res.blockingReasons).toHaveLength(0);
  });

  it("allows final bill when a session has zero orders", () => {
    const res = evaluateCheckoutEligibility([]);
    expect(res.canGenerateFinalBill).toBe(true);
  });
});

describe("SWMS Order Cancellation & Status Lifecycle (BR-08, D-06, Section 15)", () => {
  it("permits customer cancellation strictly while PENDING", () => {
    expect(canCustomerCancelOrder("PENDING")).toBe(true);
    expect(canCustomerCancelOrder("PREPARING")).toBe(false);
    expect(canCustomerCancelOrder("READY")).toBe(false);
    expect(canCustomerCancelOrder("DELIVERED")).toBe(false);
    expect(canCustomerCancelOrder("CANCELLED")).toBe(false);
  });

  it("enforces forward-only order status lifecycle", () => {
    expect(isValidOrderStatusTransition("PENDING", "PREPARING")).toBe(true);
    expect(isValidOrderStatusTransition("PREPARING", "READY")).toBe(true);
    expect(isValidOrderStatusTransition("READY", "DELIVERED")).toBe(true);
    expect(isValidOrderStatusTransition("PENDING", "DELIVERED")).toBe(false);
    expect(isValidOrderStatusTransition("PREPARING", "CANCELLED")).toBe(false);
    expect(isValidOrderStatusTransition("DELIVERED", "PREPARING")).toBe(false);
  });
});

describe("SWMS QR Code Normalization (FR-02)", () => {
  it("extracts table QR codes from direct codes and full scan URLs", () => {
    expect(normalizeQrCode("qr-t05")).toBe("QR-T05");
    expect(normalizeQrCode("https://swms.example.com/scan/QR-T03")).toBe("QR-T03");
    expect(normalizeQrCode("http://localhost:3000/scan/qr-t08?ref=table")).toBe("QR-T08");
  });
});
