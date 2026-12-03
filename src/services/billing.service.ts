import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  bills,
  customers,
  orders,
  payments,
  sessions,
  workspaceTables,
} from "@/db/schema";
import {
  calculateDurationMinutes,
  calculateFullBill,
  evaluateCheckoutEligibility,
  roundMoney,
  toNumeric,
} from "@/lib/billing";
import { AppError, ConflictError, NotFoundError } from "@/lib/errors";
import { emitSwmsEvent } from "@/lib/realtime";

/**
 * Generates the final 1:1 Bill for an active session once all non-cancelled orders are DELIVERED (BR-19).
 * Creates an initial PENDING Cash Payment record ready for Admin review.
 */
export async function generateFinalBillForSession(sessionId: number) {
  const result = await db.transaction(async (tx) => {
    const [session] = await tx
      .select()
      .from(sessions)
      .where(eq(sessions.sessionId, sessionId))
      .limit(1);

    if (!session) {
      throw new NotFoundError("Session not found.");
    }
    if (!session.startTime) {
      throw new ConflictError("Cannot generate a bill for a session that never started.");
    }

    // If bill already exists (1:1), return it along with latest payment
    const [existingBill] = await tx
      .select()
      .from(bills)
      .where(eq(bills.sessionId, sessionId))
      .limit(1);

    if (existingBill) {
      return {
        bill: existingBill,
        customerId: session.customerId,
        newlyCreated: false,
      };
    }

    const sessionOrders = await tx
      .select({
        orderId: orders.orderId,
        status: orders.status,
        totalAmount: orders.totalAmount,
      })
      .from(orders)
      .where(eq(orders.sessionId, sessionId));

    // BR-19: Block final bill if any non-cancelled orders are still Pending, Preparing, or Ready
    const eligibility = evaluateCheckoutEligibility(sessionOrders);
    if (!eligibility.canGenerateFinalBill) {
      throw new ConflictError(
        "Final bill cannot be generated until all non-cancelled orders are Delivered (BR-19).",
        { eligibility }
      );
    }

    const now = new Date();
    const durationMinutes = calculateDurationMinutes(session.startTime, now);
    const calc = calculateFullBill({
      hourlyRate: session.hourlyRate,
      durationMinutes,
      orders: sessionOrders,
    });

    await tx
      .update(sessions)
      .set({
        durationMinutes: calc.durationMinutes,
        sessionCost: calc.sessionCost.toFixed(2),
        checkoutRequested: true,
        checkoutRequestedAt: session.checkoutRequestedAt ?? now,
      })
      .where(eq(sessions.sessionId, sessionId));

    const [createdBill] = await tx
      .insert(bills)
      .values({
        sessionId,
        sessionCost: calc.sessionCost.toFixed(2),
        ordersCost: calc.ordersCost.toFixed(2),
        totalAmount: calc.totalAmount.toFixed(2),
        billDate: now,
      })
      .returning();

    // Create initial Cash Payment record in PENDING status
    await tx.insert(payments).values({
      billId: createdBill.billId,
      amount: calc.totalAmount.toFixed(2),
      paymentMethod: "CASH",
      paymentStatus: "PENDING",
    });

    return {
      bill: createdBill,
      customerId: session.customerId,
      newlyCreated: true,
    };
  });

  if (result.newlyCreated) {
    emitSwmsEvent({
      type: "BILL_GENERATED",
      targetRole: "ALL",
      targetCustomerId: result.customerId,
      payload: {
        billId: result.bill.billId,
        sessionId: result.bill.sessionId,
        totalAmount: toNumeric(result.bill.totalAmount),
      },
    });
  }

  return {
    ...result.bill,
    sessionCost: toNumeric(result.bill.sessionCost),
    ordersCost: toNumeric(result.bill.ordersCost),
    totalAmount: toNumeric(result.bill.totalAmount),
  };
}

/**
 * Admin confirms cash payment received (BR-14, BR-15, BR-21, BR-22, BR-24, Scenarios 2 & 4).
 */
export async function confirmCashPayment(input: {
  billId: number;
  adminId: number;
  receivedAmount: number;
  notes?: string;
}) {
  const result = await db.transaction(async (tx) => {
    const [bill] = await tx
      .select()
      .from(bills)
      .where(eq(bills.billId, input.billId))
      .limit(1);

    if (!bill) {
      throw new NotFoundError("Bill not found.");
    }

    const [session] = await tx
      .select()
      .from(sessions)
      .where(eq(sessions.sessionId, bill.sessionId))
      .limit(1);

    if (!session) {
      throw new NotFoundError("Associated session not found.");
    }

    // BR-24 / Scenario 4: Prevent duplicate payment confirmation
    const [alreadyConfirmed] = await tx
      .select()
      .from(payments)
      .where(
        and(
          eq(payments.billId, bill.billId),
          eq(payments.paymentStatus, "CONFIRMED")
        )
      )
      .limit(1);

    if (alreadyConfirmed) {
      throw new ConflictError(
        "Payment for this bill has already been confirmed. Duplicate confirmation is not allowed (BR-24)."
      );
    }

    // Scenario 2: Verify exact cash amount matches final bill total
    const expectedTotal = roundMoney(toNumeric(bill.totalAmount));
    const received = roundMoney(input.receivedAmount);
    if (Math.abs(received - expectedTotal) > 0.009) {
      throw new AppError(
        `Received cash amount (${received.toFixed(2)} EGP) does not match the final bill total (${expectedTotal.toFixed(2)} EGP). Please collect the exact amount or reject the payment attempt.`,
        400,
        "AMOUNT_MISMATCH"
      );
    }

    // Find an existing PENDING payment record to confirm, or create a fresh one after a prior REJECTED attempt
    const [pendingPayment] = await tx
      .select()
      .from(payments)
      .where(
        and(
          eq(payments.billId, bill.billId),
          eq(payments.paymentStatus, "PENDING")
        )
      )
      .orderBy(desc(payments.createdAt))
      .limit(1);

    const now = new Date();
    let confirmed;

    if (pendingPayment) {
      [confirmed] = await tx
        .update(payments)
        .set({
          amount: expectedTotal.toFixed(2),
          paymentMethod: "CASH",
          paymentStatus: "CONFIRMED",
          confirmedByAdminId: input.adminId,
          paidAt: now,
          notes: input.notes?.trim() || "Cash payment verified and confirmed.",
        })
        .where(eq(payments.paymentId, pendingPayment.paymentId))
        .returning();
    } else {
      [confirmed] = await tx
        .insert(payments)
        .values({
          billId: bill.billId,
          confirmedByAdminId: input.adminId,
          amount: expectedTotal.toFixed(2),
          paymentMethod: "CASH",
          paymentStatus: "CONFIRMED",
          paidAt: now,
          notes: input.notes?.trim() || "Cash payment verified and confirmed.",
        })
        .returning();
    }

    return { payment: confirmed, customerId: session.customerId, sessionId: session.sessionId };
  });

  emitSwmsEvent({
    type: "PAYMENT_CONFIRMED",
    targetRole: "ALL",
    targetCustomerId: result.customerId,
    payload: {
      paymentId: result.payment.paymentId,
      billId: result.payment.billId,
      sessionId: result.sessionId,
    },
  });

  return {
    ...result.payment,
    amount: toNumeric(result.payment.amount),
  };
}

/**
 * Admin rejects a cash payment attempt (e.g., incorrect amount) - Scenario 2 & 3.
 * Session remains ACTIVE and Table remains OCCUPIED (BR-20, BR-23, BR-25).
 */
export async function rejectCashPayment(input: {
  billId: number;
  adminId: number;
  reason: string;
}) {
  const result = await db.transaction(async (tx) => {
    const [bill] = await tx
      .select()
      .from(bills)
      .where(eq(bills.billId, input.billId))
      .limit(1);

    if (!bill) {
      throw new NotFoundError("Bill not found.");
    }

    const [alreadyConfirmed] = await tx
      .select()
      .from(payments)
      .where(
        and(
          eq(payments.billId, bill.billId),
          eq(payments.paymentStatus, "CONFIRMED")
        )
      )
      .limit(1);

    if (alreadyConfirmed) {
      throw new ConflictError(
        "Cannot reject a payment that has already been confirmed."
      );
    }

    const [session] = await tx
      .select()
      .from(sessions)
      .where(eq(sessions.sessionId, bill.sessionId))
      .limit(1);

    const [pendingPayment] = await tx
      .select()
      .from(payments)
      .where(
        and(
          eq(payments.billId, bill.billId),
          eq(payments.paymentStatus, "PENDING")
        )
      )
      .orderBy(desc(payments.createdAt))
      .limit(1);

    let rejected;
    if (pendingPayment) {
      [rejected] = await tx
        .update(payments)
        .set({
          paymentStatus: "REJECTED",
          confirmedByAdminId: input.adminId,
          notes: input.reason.trim(),
        })
        .where(eq(payments.paymentId, pendingPayment.paymentId))
        .returning();
    } else {
      [rejected] = await tx
        .insert(payments)
        .values({
          billId: bill.billId,
          confirmedByAdminId: input.adminId,
          amount: bill.totalAmount,
          paymentMethod: "CASH",
          paymentStatus: "REJECTED",
          notes: input.reason.trim(),
        })
        .returning();
    }

    return {
      payment: rejected,
      customerId: session?.customerId,
      sessionId: bill.sessionId,
    };
  });

  emitSwmsEvent({
    type: "PAYMENT_REJECTED",
    targetRole: "ALL",
    targetCustomerId: result.customerId,
    payload: {
      billId: result.payment.billId,
      sessionId: result.sessionId,
      reason: input.reason.trim(),
    },
  });

  return {
    ...result.payment,
    amount: toNumeric(result.payment.amount),
  };
}

/**
 * Lists all billing & checkout records for Admin Billing workspace.
 */
export async function listBillingQueueForAdmin() {
  const activeOrCompleted = await db
    .select({
      session: sessions,
      table: workspaceTables,
      customer: {
        customerId: customers.customerId,
        name: customers.name,
        email: customers.email,
        phone: customers.phone,
      },
    })
    .from(sessions)
    .innerJoin(workspaceTables, eq(sessions.tableId, workspaceTables.tableId))
    .innerJoin(customers, eq(sessions.customerId, customers.customerId))
    .orderBy(desc(sessions.checkoutRequestedAt), desc(sessions.createdAt));

  const relevant = activeOrCompleted.filter(
    (r) =>
      r.session.checkoutRequested ||
      r.session.status === "COMPLETED" ||
      r.session.status === "ACTIVE"
  );

  const hydrated = await Promise.all(
    relevant.map(async (r) => {
      const sessionOrders = await db
        .select({
          orderId: orders.orderId,
          status: orders.status,
          totalAmount: orders.totalAmount,
        })
        .from(orders)
        .where(eq(orders.sessionId, r.session.sessionId));

      const eligibility = evaluateCheckoutEligibility(sessionOrders);

      const [bill] = await db
        .select()
        .from(bills)
        .where(eq(bills.sessionId, r.session.sessionId))
        .limit(1);

      const billPayments = bill
        ? await db
            .select()
            .from(payments)
            .where(eq(payments.billId, bill.billId))
            .orderBy(desc(payments.createdAt))
        : [];

      const liveDuration =
        r.session.status === "ACTIVE" && r.session.startTime
          ? bill
            ? r.session.durationMinutes
            : calculateDurationMinutes(r.session.startTime, new Date())
          : r.session.durationMinutes;

      const liveBill = calculateFullBill({
        hourlyRate: r.session.hourlyRate,
        durationMinutes: liveDuration,
        orders: sessionOrders,
      });

      const confirmedPayment =
        billPayments.find((p) => p.paymentStatus === "CONFIRMED") ?? null;
      const latestPayment = billPayments[0] ?? null;

      return {
        sessionId: r.session.sessionId,
        sessionStatus: r.session.status,
        checkoutRequested: r.session.checkoutRequested,
        checkoutRequestedAt: r.session.checkoutRequestedAt,
        startTime: r.session.startTime,
        endTime: r.session.endTime,
        table: r.table,
        customer: r.customer,
        eligibility,
        liveBill,
        bill: bill
          ? {
              ...bill,
              sessionCost: toNumeric(bill.sessionCost),
              ordersCost: toNumeric(bill.ordersCost),
              totalAmount: toNumeric(bill.totalAmount),
              confirmedPayment: confirmedPayment
                ? {
                    ...confirmedPayment,
                    amount: toNumeric(confirmedPayment.amount),
                  }
                : null,
              latestPayment: latestPayment
                ? { ...latestPayment, amount: toNumeric(latestPayment.amount) }
                : null,
              payments: billPayments.map((p) => ({
                ...p,
                amount: toNumeric(p.amount),
              })),
            }
          : null,
      };
    })
  );

  return hydrated;
}
