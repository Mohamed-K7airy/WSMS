import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  bills,
  customers,
  orderItems,
  orders,
  products,
  sessions,
  workspaceTables,
} from "@/db/schema";
import {
  canCustomerCancelOrder,
  evaluateCheckoutEligibility,
  isValidOrderStatusTransition,
  OrderStatus,
  roundMoney,
  toNumeric,
} from "@/lib/billing";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/lib/errors";
import { emitSwmsEvent } from "@/lib/realtime";
import { generateFinalBillForSession } from "./billing.service";

const ORDER_STATUS_AR: Record<string, string> = {
  PENDING: "قيد الانتظار",
  PREPARING: "جاري التحضير",
  READY: "جاهز للتسليم",
  DELIVERED: "تم التسليم",
  CANCELLED: "ملغي",
};

function formatOrderStatusAr(status: string): string {
  return ORDER_STATUS_AR[status] ?? status;
}

export async function listProducts(onlyAvailable = false) {
  const rows = onlyAvailable
    ? await db
        .select()
        .from(products)
        .where(eq(products.availability, true))
        .orderBy(asc(products.category), asc(products.name))
    : await db
        .select()
        .from(products)
        .orderBy(asc(products.category), asc(products.name));

  return rows.map((p) => ({
    ...p,
    price: toNumeric(p.price),
  }));
}

export async function createProduct(input: {
  name: string;
  description?: string;
  category?: string;
  price: number;
  image?: string | null;
  availability?: boolean;
}) {
  const [created] = await db
    .insert(products)
    .values({
      name: input.name.trim(),
      description: input.description?.trim() ?? "",
      category: input.category?.trim() || "مشروبات ساخنة",
      price: input.price.toFixed(2),
      image: input.image?.trim() || null,
      availability: input.availability ?? true,
    })
    .returning();

  emitSwmsEvent({
    type: "PRODUCT_UPDATED",
    targetRole: "ALL",
    payload: { productId: created.productId },
  });

  return { ...created, price: toNumeric(created.price) };
}

export async function updateProduct(
  productId: number,
  input: {
    name?: string;
    description?: string;
    category?: string;
    price?: number;
    image?: string | null;
    availability?: boolean;
  }
) {
  const [existing] = await db
    .select()
    .from(products)
    .where(eq(products.productId, productId))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("المنتج غير موجود.");
  }

  const [updated] = await db
    .update(products)
    .set({
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.description !== undefined
        ? { description: input.description.trim() }
        : {}),
      ...(input.category !== undefined
        ? { category: input.category.trim() }
        : {}),
      ...(input.price !== undefined ? { price: input.price.toFixed(2) } : {}),
      ...(input.image !== undefined
        ? { image: input.image?.trim() || null }
        : {}),
      ...(input.availability !== undefined
        ? { availability: input.availability }
        : {}),
    })
    .where(eq(products.productId, productId))
    .returning();

  emitSwmsEvent({
    type: "PRODUCT_UPDATED",
    targetRole: "ALL",
    payload: { productId: updated.productId },
  });

  return { ...updated, price: toNumeric(updated.price) };
}

export async function deleteProduct(productId: number) {
  const [existing] = await db
    .select()
    .from(products)
    .where(eq(products.productId, productId))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("المنتج غير موجود.");
  }

  const [used] = await db
    .select({ orderItemId: orderItems.orderItemId })
    .from(orderItems)
    .where(eq(orderItems.productId, productId))
    .limit(1);

  if (used) {
    // Soft-disable instead of failing silently; preserve referential integrity
    const [disabled] = await db
      .update(products)
      .set({ availability: false })
      .where(eq(products.productId, productId))
      .returning();
    return {
      deleted: false,
      disabled: true,
      message:
        "هذا المنتج مرتبط بطلبات سابقة، لذا تم تعطيل توفره بدلا من حذفه حفاظا على السجل.",
      product: { ...disabled, price: toNumeric(disabled.price) },
    };
  }

  await db.delete(products).where(eq(products.productId, productId));
  emitSwmsEvent({
    type: "PRODUCT_UPDATED",
    targetRole: "ALL",
    payload: { productId },
  });
  return { deleted: true, disabled: false, productId };
}

/**
 * Customer places a new independent order during an active session (FR-06, BR-07, BR-10).
 */
export async function placeOrder(
  customerId: number,
  items: { productId: number; quantity: number }[]
) {
  const [activeSession] = await db
    .select()
    .from(sessions)
    .where(
      and(eq(sessions.customerId, customerId), eq(sessions.status, "ACTIVE"))
    )
    .limit(1);

  if (!activeSession) {
    throw new ConflictError(
      "يجب أن يكون لديك جلسة نشطة في مساحة العمل قبل إرسال أي طلب (BR-10)."
    );
  }

  // Prevent placing orders after final bill is already generated
  const [existingBill] = await db
    .select()
    .from(bills)
    .where(eq(bills.sessionId, activeSession.sessionId))
    .limit(1);

  if (existingBill) {
    throw new ConflictError(
      "تم إصدار الفاتورة النهائية للجلسة بالفعل ولا يمكن إضافة طلبات جديدة."
    );
  }

  const uniqueProductIds = Array.from(new Set(items.map((i) => i.productId)));
  const productRows = await db
    .select()
    .from(products)
    .where(inArray(products.productId, uniqueProductIds));

  const productMap = new Map(productRows.map((p) => [p.productId, p]));

  const lineItems: {
    productId: number;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }[] = [];

  for (const reqItem of items) {
    const product = productMap.get(reqItem.productId);
    if (!product) {
      throw new NotFoundError(`المنتج رقم #${reqItem.productId} غير موجود.`);
    }
    if (!product.availability) {
      throw new ConflictError(`الصنف «${product.name}» غير متاح حاليا.`);
    }
    const unitPrice = toNumeric(product.price);
    const subtotal = roundMoney(unitPrice * reqItem.quantity);
    lineItems.push({
      productId: product.productId,
      quantity: reqItem.quantity,
      unitPrice,
      subtotal,
    });
  }

  const orderTotal = roundMoney(
    lineItems.reduce((sum, li) => sum + li.subtotal, 0)
  );

  const createdOrder = await db.transaction(async (tx) => {
    const [order] = await tx
      .insert(orders)
      .values({
        sessionId: activeSession.sessionId,
        status: "PENDING",
        totalAmount: orderTotal.toFixed(2),
      })
      .returning();

    await tx.insert(orderItems).values(
      lineItems.map((li) => ({
        orderId: order.orderId,
        productId: li.productId,
        quantity: li.quantity,
        unitPrice: li.unitPrice.toFixed(2),
        subtotal: li.subtotal.toFixed(2),
      }))
    );

    return order;
  });

  emitSwmsEvent({
    type: "ORDER_CREATED",
    targetRole: "ADMIN",
    targetCustomerId: customerId,
    payload: {
      orderId: createdOrder.orderId,
      sessionId: activeSession.sessionId,
      totalAmount: orderTotal,
    },
  });

  return {
    ...createdOrder,
    totalAmount: orderTotal,
  };
}

/**
 * Admin advances order status: PENDING -> PREPARING -> READY -> DELIVERED (FR-06, Section 15).
 * Automatically generates final bill if checkout was pending and this completes all orders (Section 8.3).
 */
export async function updateOrderStatus(
  orderId: number,
  nextStatus: "PREPARING" | "READY" | "DELIVERED"
) {
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.orderId, orderId))
    .limit(1);

  if (!order) {
    throw new NotFoundError("الطلب غير موجود.");
  }

  if (!isValidOrderStatusTransition(order.status as OrderStatus, nextStatus)) {
    throw new AppError(
      `انتقال غير صالح لحالة الطلب من «${formatOrderStatusAr(order.status)}» إلى «${formatOrderStatusAr(nextStatus)}».`,
      400,
      "INVALID_STATUS_TRANSITION"
    );
  }

  const [updated] = await db
    .update(orders)
    .set({ status: nextStatus })
    .where(eq(orders.orderId, orderId))
    .returning();

  const [session] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.sessionId, order.sessionId))
    .limit(1);

  // Section 8.3 Step 5: If checkout was requested and all non-cancelled orders are now delivered, generate final bill
  let billGenerated = false;
  if (
    session &&
    session.status === "ACTIVE" &&
    session.checkoutRequested &&
    nextStatus === "DELIVERED"
  ) {
    const allSessionOrders = await db
      .select({
        orderId: orders.orderId,
        status: orders.status,
        totalAmount: orders.totalAmount,
      })
      .from(orders)
      .where(eq(orders.sessionId, session.sessionId));

    const eligibility = evaluateCheckoutEligibility(allSessionOrders);
    if (eligibility.canGenerateFinalBill) {
      await generateFinalBillForSession(session.sessionId);
      billGenerated = true;
    }
  }

  emitSwmsEvent({
    type: "ORDER_UPDATED",
    targetRole: "ALL",
    targetCustomerId: session?.customerId,
    payload: {
      orderId: updated.orderId,
      sessionId: updated.sessionId,
      status: updated.status,
      billGenerated,
    },
  });

  return { ...updated, totalAmount: toNumeric(updated.totalAmount), billGenerated };
}

/**
 * Customer cancels an order strictly while status is PENDING (BR-08, BR-09, D-06).
 */
export async function cancelCustomerOrder(orderId: number, customerId: number) {
  const [row] = await db
    .select({
      order: orders,
      session: sessions,
    })
    .from(orders)
    .innerJoin(sessions, eq(orders.sessionId, sessions.sessionId))
    .where(eq(orders.orderId, orderId))
    .limit(1);

  if (!row) {
    throw new NotFoundError("الطلب غير موجود.");
  }

  if (row.session.customerId !== customerId) {
    throw new ForbiddenError("يمكنك إلغاء طلباتك الخاصة فقط.");
  }

  if (!canCustomerCancelOrder(row.order.status as OrderStatus)) {
    throw new ConflictError(
      `لا يمكن إلغاء الطلب #${orderId} لأن حالته الحالية «${formatOrderStatusAr(row.order.status)}». يمكن إلغاء الطلب فقط وهو «قيد الانتظار» (BR-08).`
    );
  }

  const [cancelled] = await db
    .update(orders)
    .set({ status: "CANCELLED" })
    .where(eq(orders.orderId, orderId))
    .returning();

  // If checkout was pending and cancelling this pending order resolves all blockers, generate final bill
  if (row.session.status === "ACTIVE" && row.session.checkoutRequested) {
    const allOrders = await db
      .select({
        orderId: orders.orderId,
        status: orders.status,
        totalAmount: orders.totalAmount,
      })
      .from(orders)
      .where(eq(orders.sessionId, row.session.sessionId));

    if (evaluateCheckoutEligibility(allOrders).canGenerateFinalBill) {
      await generateFinalBillForSession(row.session.sessionId);
    }
  }

  emitSwmsEvent({
    type: "ORDER_CANCELLED",
    targetRole: "ALL",
    targetCustomerId: customerId,
    payload: {
      orderId: cancelled.orderId,
      sessionId: cancelled.sessionId,
    },
  });

  return { ...cancelled, totalAmount: toNumeric(cancelled.totalAmount) };
}

/**
 * Lists all orders for Admin Order Queue with Table, Customer, and OrderItems.
 */
export async function listOrdersForAdmin(statusFilter?: string) {
  const rows = await db
    .select({
      order: orders,
      sessionId: sessions.sessionId,
      sessionStatus: sessions.status,
      checkoutRequested: sessions.checkoutRequested,
      tableNumber: workspaceTables.tableNumber,
      customerName: customers.name,
    })
    .from(orders)
    .innerJoin(sessions, eq(orders.sessionId, sessions.sessionId))
    .innerJoin(workspaceTables, eq(sessions.tableId, workspaceTables.tableId))
    .innerJoin(customers, eq(sessions.customerId, customers.customerId))
    .orderBy(desc(orders.createdAt));

  const filtered =
    statusFilter && statusFilter !== "ALL"
      ? rows.filter((r) => r.order.status === statusFilter)
      : rows;

  const orderIds = filtered.map((r) => r.order.orderId);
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

  return filtered.map((r) => ({
    orderId: r.order.orderId,
    sessionId: r.sessionId,
    sessionStatus: r.sessionStatus,
    checkoutRequested: r.checkoutRequested,
    tableNumber: r.tableNumber,
    customerName: r.customerName,
    status: r.order.status,
    totalAmount: toNumeric(r.order.totalAmount),
    createdAt: r.order.createdAt,
    items: (itemsByOrder.get(r.order.orderId) ?? []).map((it) => ({
      ...it,
      unitPrice: toNumeric(it.unitPrice),
      subtotal: toNumeric(it.subtotal),
    })),
  }));
}
