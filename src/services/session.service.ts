import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  bills,
  customers,
  orderItems,
  orders,
  payments,
  products,
  sessions,
  workspaceSettings,
  workspaceTables,
} from "@/db/schema";
import {
  calculateDurationMinutes,
  calculateFullBill,
  evaluateCheckoutEligibility,
  toNumeric,
} from "@/lib/billing";
import { ConflictError, ForbiddenError, NotFoundError } from "@/lib/errors";
import { emitSwmsEvent } from "@/lib/realtime";
import { getTableByQrCode } from "./table.service";
import { generateFinalBillForSession } from "./billing.service";

const SESSION_STATUS_AR: Record<string, string> = {
  PENDING: "قيد الانتظار",
  ACTIVE: "نشطة",
  COMPLETED: "مكتملة",
  REJECTED: "مرفوضة",
};

function formatSessionStatusAr(status: string): string {
  return SESSION_STATUS_AR[status] ?? status;
}

export async function getWorkspaceSettings() {
  const [settings] = await db.select().from(workspaceSettings).limit(1);
  if (settings) return settings;

  const [created] = await db
    .insert(workspaceSettings)
    .values({
      workspaceName: "Smart Workspace",
      defaultHourlyRate: "30.00",
      currency: "EGP",
    })
    .returning();
  return created;
}

export async function updateWorkspaceSettings(input: {
  workspaceName?: string;
  defaultHourlyRate?: number;
}) {
  const current = await getWorkspaceSettings();
  const [updated] = await db
    .update(workspaceSettings)
    .set({
      ...(input.workspaceName !== undefined
        ? { workspaceName: input.workspaceName.trim() }
        : {}),
      ...(input.defaultHourlyRate !== undefined
        ? { defaultHourlyRate: input.defaultHourlyRate.toFixed(2) }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(workspaceSettings.settingId, current.settingId))
    .returning();
  return updated;
}

/**
 * Customer requests a new session after scanning table QR code (FR-03, BR-02, BR-03, BR-30).
 */
export async function requestSession(customerId: number, rawQrCode: string) {
  const table = await getTableByQrCode(rawQrCode);

  // BR-02: An occupied table cannot start another session
  if (table.status === "OCCUPIED") {
    throw new ConflictError(
      `طاولة رقم ${table.tableNumber} مشغولة حاليا. يرجى اختيار طاولة متاحة.`
    );
  }

  // Prevent customer from holding multiple pending/active sessions simultaneously
  const [existingCustomerSession] = await db
    .select()
    .from(sessions)
    .where(
      and(
        eq(sessions.customerId, customerId),
        inArray(sessions.status, ["PENDING", "ACTIVE"])
      )
    )
    .limit(1);

  if (existingCustomerSession) {
    throw new ConflictError(
      existingCustomerSession.status === "ACTIVE"
        ? "لديك جلسة نشطة بالفعل في مساحة العمل."
        : "لديك طلب جلسة قيد الانتظار بالفعل بانتظار موافقة الأدمن."
    );
  }

  const settings = await getWorkspaceSettings();

  const [created] = await db
    .insert(sessions)
    .values({
      customerId,
      tableId: table.tableId,
      hourlyRate: settings.defaultHourlyRate,
      sessionCost: "0.00",
      durationMinutes: 0,
      status: "PENDING",
      checkoutRequested: false,
    })
    .returning();

  emitSwmsEvent({
    type: "SESSION_REQUESTED",
    targetRole: "ADMIN",
    payload: { sessionId: created.sessionId, tableNumber: table.tableNumber },
  });

  return { ...created, table };
}

/**
 * Admin approves a pending session request (BR-03, BR-04, BR-26).
 */
export async function approveSession(sessionId: number, adminId: number) {
  const result = await db.transaction(async (tx) => {
    const [session] = await tx
      .select()
      .from(sessions)
      .where(eq(sessions.sessionId, sessionId))
      .limit(1);

    if (!session) {
      throw new NotFoundError("طلب الجلسة غير موجود.");
    }
    if (session.status !== "PENDING") {
      throw new ConflictError(
        `لا يمكن الموافقة على الجلسة لأن حالتها الحالية «${formatSessionStatusAr(session.status)}».`
      );
    }

    const [table] = await tx
      .select()
      .from(workspaceTables)
      .where(eq(workspaceTables.tableId, session.tableId))
      .limit(1);

    if (!table) {
      throw new NotFoundError("الطاولة المرتبطة بالجلسة غير موجودة.");
    }
    if (table.status === "OCCUPIED") {
      throw new ConflictError(
        `طاولة رقم ${table.tableNumber} مشغولة بالفعل بجلسة نشطة أخرى (BR-02).`
      );
    }

    const now = new Date();
    const [updatedSession] = await tx
      .update(sessions)
      .set({
        status: "ACTIVE",
        startTime: now,
        approvedByAdminId: adminId,
        rejectionReason: null,
      })
      .where(eq(sessions.sessionId, sessionId))
      .returning();

    await tx
      .update(workspaceTables)
      .set({ status: "OCCUPIED" })
      .where(eq(workspaceTables.tableId, table.tableId));

    return { session: updatedSession, tableNumber: table.tableNumber };
  });

  emitSwmsEvent({
    type: "SESSION_APPROVED",
    targetRole: "ALL",
    targetCustomerId: result.session.customerId,
    payload: {
      sessionId: result.session.sessionId,
      tableNumber: result.tableNumber,
    },
  });

  return result.session;
}

/**
 * Admin rejects a pending session request (BR-26, BR-27, BR-28, BR-29).
 */
export async function rejectSession(
  sessionId: number,
  adminId: number,
  reason?: string
) {
  const [session] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.sessionId, sessionId))
    .limit(1);

  if (!session) {
    throw new NotFoundError("طلب الجلسة غير موجود.");
  }
  if (session.status !== "PENDING") {
    throw new ConflictError(
      `يمكن رفض طلبات الجلسات التي في حالة «قيد الانتظار» فقط (الحالة الحالية: ${formatSessionStatusAr(session.status)}).`
    );
  }

  const finalReason =
    reason?.trim() || "تم رفض طلب الجلسة من قبل مسؤول مساحة العمل.";

  const [updated] = await db
    .update(sessions)
    .set({
      status: "REJECTED",
      approvedByAdminId: adminId,
      rejectionReason: finalReason,
      startTime: null,
      endTime: null,
      durationMinutes: 0,
      sessionCost: "0.00",
    })
    .where(eq(sessions.sessionId, sessionId))
    .returning();

  emitSwmsEvent({
    type: "SESSION_REJECTED",
    targetRole: "ALL",
    targetCustomerId: updated.customerId,
    payload: {
      sessionId: updated.sessionId,
      reason: finalReason,
    },
  });

  return updated;
}

/**
 * Customer initiates checkout request (FR-08, BR-12, BR-19, BR-20, Section 8).
 */
export async function requestCheckout(sessionId: number, customerId: number) {
  const [session] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.sessionId, sessionId))
    .limit(1);

  if (!session) {
    throw new NotFoundError("الجلسة غير موجودة.");
  }
  if (session.customerId !== customerId) {
    throw new ForbiddenError("يمكنك طلب الشيك لجلستك الخاصة فقط.");
  }
  if (session.status !== "ACTIVE") {
    throw new ConflictError(
      `يمكن طلب الشيك للجلسات النشطة فقط (الحالة الحالية: ${formatSessionStatusAr(session.status)}).`
    );
  }

  const sessionOrders = await db
    .select({
      orderId: orders.orderId,
      status: orders.status,
      totalAmount: orders.totalAmount,
    })
    .from(orders)
    .where(eq(orders.sessionId, sessionId));

  const eligibility = evaluateCheckoutEligibility(sessionOrders);

  // Mark checkoutRequested = true while keeping session.status = ACTIVE (BR-20)
  await db
    .update(sessions)
    .set({
      checkoutRequested: true,
      checkoutRequestedAt: session.checkoutRequestedAt ?? new Date(),
    })
    .where(eq(sessions.sessionId, sessionId));

  let bill = null;
  if (eligibility.canGenerateFinalBill) {
    bill = await generateFinalBillForSession(sessionId);
  }

  emitSwmsEvent({
    type: "SESSION_CHECKOUT_REQUESTED",
    targetRole: "ADMIN",
    targetCustomerId: customerId,
    payload: {
      sessionId,
      billGenerated: Boolean(bill),
      blockingReasons: eligibility.blockingReasons,
    },
  });

  return {
    sessionId,
    checkoutRequested: true,
    billGenerated: Boolean(bill),
    bill,
    eligibility,
  };
}

/**
 * Admin ends session ONLY after cash payment is CONFIRMED (BR-16, BR-17, BR-23, BR-25).
 */
export async function endSession(sessionId: number, adminId: number) {
  const result = await db.transaction(async (tx) => {
    const [session] = await tx
      .select()
      .from(sessions)
      .where(eq(sessions.sessionId, sessionId))
      .limit(1);

    if (!session) {
      throw new NotFoundError("الجلسة غير موجودة.");
    }
    if (session.status !== "ACTIVE") {
      throw new ConflictError(
        `الجلسة في حالة «${formatSessionStatusAr(session.status)}» بالفعل ولا يمكن إنهاؤها.`
      );
    }

    const [bill] = await tx
      .select()
      .from(bills)
      .where(eq(bills.sessionId, sessionId))
      .limit(1);

    if (!bill) {
      throw new ConflictError(
        "لا يمكن إنهاء الجلسة قبل إصدار الفاتورة النهائية وتأكيد الدفع النقدي (BR-16، BR-23)."
      );
    }

    const [confirmedPayment] = await tx
      .select()
      .from(payments)
      .where(
        and(
          eq(payments.billId, bill.billId),
          eq(payments.paymentStatus, "CONFIRMED")
        )
      )
      .limit(1);

    if (!confirmedPayment) {
      throw new ConflictError(
        "يجب تأكيد الدفع النقدي من قبل الأدمن قبل إنهاء هذه الجلسة (BR-16، BR-23)."
      );
    }

    const now = new Date();
    const [ended] = await tx
      .update(sessions)
      .set({
        status: "COMPLETED",
        endTime: session.endTime ?? now,
      })
      .where(eq(sessions.sessionId, sessionId))
      .returning();

    // BR-17, BR-25: Table becomes AVAILABLE only after session termination
    await tx
      .update(workspaceTables)
      .set({ status: "AVAILABLE" })
      .where(eq(workspaceTables.tableId, session.tableId));

    return { ended, adminId };
  });

  emitSwmsEvent({
    type: "SESSION_ENDED",
    targetRole: "ALL",
    targetCustomerId: result.ended.customerId,
    payload: {
      sessionId: result.ended.sessionId,
      tableId: result.ended.tableId,
    },
  });

  return result.ended;
}

/**
 * Fetches rich session state for the Customer Portal (active/pending, or latest rejected/completed).
 */
export async function getCustomerPortalState(customerId: number) {
  const recentSessions = await db
    .select({
      session: sessions,
      table: workspaceTables,
    })
    .from(sessions)
    .innerJoin(workspaceTables, eq(sessions.tableId, workspaceTables.tableId))
    .where(eq(sessions.customerId, customerId))
    .orderBy(desc(sessions.createdAt))
    .limit(5);

  const activeOrPending = recentSessions.find(
    (row) => row.session.status === "ACTIVE" || row.session.status === "PENDING"
  );

  const currentRow = activeOrPending ?? recentSessions[0] ?? null;

  if (!currentRow) {
    return {
      currentSession: null,
      recentHistory: [],
    };
  }

  const enriched = await hydrateSessionDetails(
    currentRow.session,
    currentRow.table
  );

  return {
    currentSession: enriched,
    recentHistory: recentSessions.map((r) => ({
      sessionId: r.session.sessionId,
      tableNumber: r.table.tableNumber,
      qrCode: r.table.qrCode,
      status: r.session.status,
      startTime: r.session.startTime,
      endTime: r.session.endTime,
      durationMinutes: r.session.durationMinutes,
      sessionCost: toNumeric(r.session.sessionCost),
      rejectionReason: r.session.rejectionReason,
      createdAt: r.session.createdAt,
    })),
  };
}

/**
 * Lists all sessions for Admin Dashboard with hydrated orders, bills, and payment status.
 */
export async function listAllSessionsForAdmin(statusFilter?: string) {
  const rows = await db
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
    .orderBy(desc(sessions.createdAt));

  const filtered =
    statusFilter && statusFilter !== "ALL"
      ? rows.filter((r) => r.session.status === statusFilter)
      : rows;

  const hydrated = await Promise.all(
    filtered.map(async (row) => {
      const detail = await hydrateSessionDetails(row.session, row.table);
      return {
        ...detail,
        customer: row.customer,
      };
    })
  );

  return hydrated;
}

export async function hydrateSessionDetails(
  session: typeof sessions.$inferSelect,
  table: typeof workspaceTables.$inferSelect
) {
  const sessionOrders = await db
    .select()
    .from(orders)
    .where(eq(orders.sessionId, session.sessionId))
    .orderBy(desc(orders.createdAt));

  const orderIds = sessionOrders.map((o) => o.orderId);
  const itemsRows =
    orderIds.length > 0
      ? await db
          .select({
            orderItemId: orderItems.orderItemId,
            orderId: orderItems.orderId,
            productId: orderItems.productId,
            productName: products.name,
            quantity: orderItems.quantity,
            unitPrice: orderItems.unitPrice,
            subtotal: orderItems.subtotal,
          })
          .from(orderItems)
          .innerJoin(products, eq(orderItems.productId, products.productId))
          .where(inArray(orderItems.orderId, orderIds))
      : [];

  const itemsByOrder = new Map<number, typeof itemsRows>();
  for (const item of itemsRows) {
    const list = itemsByOrder.get(item.orderId) ?? [];
    list.push(item);
    itemsByOrder.set(item.orderId, list);
  }

  const hydratedOrders = sessionOrders.map((o) => ({
    ...o,
    totalAmount: toNumeric(o.totalAmount),
    items: (itemsByOrder.get(o.orderId) ?? []).map((it) => ({
      ...it,
      unitPrice: toNumeric(it.unitPrice),
      subtotal: toNumeric(it.subtotal),
    })),
  }));

  const [bill] = await db
    .select()
    .from(bills)
    .where(eq(bills.sessionId, session.sessionId))
    .limit(1);

  const billPayments = bill
    ? await db
        .select()
        .from(payments)
        .where(eq(payments.billId, bill.billId))
        .orderBy(desc(payments.createdAt))
    : [];

  const eligibility = evaluateCheckoutEligibility(sessionOrders);

  const liveDurationMinutes =
    session.status === "ACTIVE" && session.startTime
      ? bill
        ? session.durationMinutes
        : calculateDurationMinutes(session.startTime, new Date())
      : session.durationMinutes;

  const liveBill = calculateFullBill({
    hourlyRate: session.hourlyRate,
    durationMinutes: liveDurationMinutes,
    orders: sessionOrders,
  });

  const latestPayment = billPayments[0] ?? null;
  const confirmedPayment =
    billPayments.find((p) => p.paymentStatus === "CONFIRMED") ?? null;

  return {
    ...session,
    hourlyRate: toNumeric(session.hourlyRate),
    sessionCost: toNumeric(session.sessionCost),
    table,
    orders: hydratedOrders,
    eligibility,
    liveBill,
    bill: bill
      ? {
          ...bill,
          sessionCost: toNumeric(bill.sessionCost),
          ordersCost: toNumeric(bill.ordersCost),
          totalAmount: toNumeric(bill.totalAmount),
          payments: billPayments.map((p) => ({
            ...p,
            amount: toNumeric(p.amount),
          })),
          latestPayment: latestPayment
            ? { ...latestPayment, amount: toNumeric(latestPayment.amount) }
            : null,
          confirmedPayment: confirmedPayment
            ? { ...confirmedPayment, amount: toNumeric(confirmedPayment.amount) }
            : null,
        }
      : null,
  };
}
