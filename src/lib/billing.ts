/**
 * Pure Proportional Billing Engine for Smart Workspace Management System (SWMS)
 *
 * Enforces SRS v1.5:
 * - FR-07, D-01, D-02, BR-05, BR-06: Proportional hourly billing without rounding up to full hours.
 *   Session Cost = Hourly Rate * (Duration in Minutes / 60)
 * - BR-09: Cancelled orders are strictly excluded from Orders Cost and Total Bill.
 * - BR-11: Total Bill = Session Cost + Orders Cost.
 * - BR-19, D-07: Final bill generation is blocked while any non-cancelled order is incomplete
 *   (PENDING, PREPARING, or READY).
 */

export type OrderStatus =
  | "PENDING"
  | "PREPARING"
  | "READY"
  | "DELIVERED"
  | "CANCELLED";

export interface BillableOrderSummary {
  orderId: number;
  status: OrderStatus;
  totalAmount: number | string;
}

export interface CheckoutEligibilityResult {
  canGenerateFinalBill: boolean;
  pendingCount: number;
  preparingCount: number;
  readyCount: number;
  deliveredCount: number;
  cancelledCount: number;
  blockingReasons: string[];
}

export interface BillCalculationResult {
  durationMinutes: number;
  hourlyRate: number;
  sessionCost: number;
  ordersCost: number;
  totalAmount: number;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function toNumeric(value: number | string): number {
  const parsed = typeof value === "string" ? Number.parseFloat(value) : value;
  if (!Number.isFinite(parsed)) return 0;
  return parsed;
}

/**
 * Calculates whole elapsed minutes between startTime and reference endTime.
 */
export function calculateDurationMinutes(
  startTime: Date | string | null | undefined,
  endTime: Date | string = new Date()
): number {
  if (!startTime) return 0;
  const start = typeof startTime === "string" ? new Date(startTime) : startTime;
  const end = typeof endTime === "string" ? new Date(endTime) : endTime;
  const diffMs = end.getTime() - start.getTime();
  if (diffMs <= 0) return 0;
  return Math.floor(diffMs / 60000);
}

/**
 * Proportional hourly session cost (BR-05, BR-06, D-02).
 * Example: 30 EGP/hr * (160 / 60) = 80.00 EGP
 */
export function calculateSessionCost(
  hourlyRate: number | string,
  durationMinutes: number
): number {
  const rate = Math.max(0, toNumeric(hourlyRate));
  const minutes = Math.max(0, durationMinutes);
  return roundMoney(rate * (minutes / 60));
}

/**
 * Sums non-cancelled order totals (BR-09).
 */
export function calculateOrdersCost(orders: BillableOrderSummary[]): number {
  const sum = orders.reduce((acc, order) => {
    if (order.status === "CANCELLED") {
      return acc;
    }
    return acc + Math.max(0, toNumeric(order.totalAmount));
  }, 0);
  return roundMoney(sum);
}

/**
 * Evaluates BR-19 / Section 8.2 checkout rules:
 * Final bill cannot be generated while any non-cancelled order is Pending, Preparing, or Ready.
 */
export function evaluateCheckoutEligibility(
  orders: BillableOrderSummary[]
): CheckoutEligibilityResult {
  let pendingCount = 0;
  let preparingCount = 0;
  let readyCount = 0;
  let deliveredCount = 0;
  let cancelledCount = 0;

  for (const order of orders) {
    switch (order.status) {
      case "PENDING":
        pendingCount++;
        break;
      case "PREPARING":
        preparingCount++;
        break;
      case "READY":
        readyCount++;
        break;
      case "DELIVERED":
        deliveredCount++;
        break;
      case "CANCELLED":
        cancelledCount++;
        break;
    }
  }

  const blockingReasons: string[] = [];
  if (pendingCount > 0) {
    blockingReasons.push(
      `يوجد ${pendingCount} طلب بانتظار بدء التحضير (قيد الانتظار).`
    );
  }
  if (preparingCount > 0) {
    blockingReasons.push(
      `يوجد ${preparingCount} طلب جاري تحضيره حاليا (جاري التحضير).`
    );
  }
  if (readyCount > 0) {
    blockingReasons.push(
      `يوجد ${readyCount} طلب جاهز ويجب تسليمه قبل إصدار الفاتورة النهائية (جاهز للتسليم).`
    );
  }

  return {
    canGenerateFinalBill: blockingReasons.length === 0,
    pendingCount,
    preparingCount,
    readyCount,
    deliveredCount,
    cancelledCount,
    blockingReasons,
  };
}

/**
 * Computes complete bill breakdown (Session Cost + Orders Cost = Total Amount).
 */
export function calculateFullBill(params: {
  hourlyRate: number | string;
  durationMinutes: number;
  orders: BillableOrderSummary[];
}): BillCalculationResult {
  const rate = Math.max(0, toNumeric(params.hourlyRate));
  const durationMinutes = Math.max(0, Math.floor(params.durationMinutes));
  const sessionCost = calculateSessionCost(rate, durationMinutes);
  const ordersCost = calculateOrdersCost(params.orders);
  const totalAmount = roundMoney(sessionCost + ordersCost);

  return {
    durationMinutes,
    hourlyRate: roundMoney(rate),
    sessionCost,
    ordersCost,
    totalAmount,
  };
}

/**
 * Validates allowed order status progression (Section 15).
 */
export function isValidOrderStatusTransition(
  current: OrderStatus,
  next: OrderStatus
): boolean {
  const allowed: Record<OrderStatus, OrderStatus[]> = {
    PENDING: ["PREPARING", "CANCELLED"],
    PREPARING: ["READY"],
    READY: ["DELIVERED"],
    DELIVERED: [],
    CANCELLED: [],
  };
  return allowed[current].includes(next);
}

/**
 * Checks whether a customer is permitted to cancel an order (BR-08, D-06).
 */
export function canCustomerCancelOrder(status: OrderStatus): boolean {
  return status === "PENDING";
}
