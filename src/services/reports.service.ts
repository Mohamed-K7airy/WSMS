import { desc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import {
  bills,
  orderItems,
  orders,
  payments,
  products,
  sessions,
  workspaceTables,
} from "@/db/schema";
import { roundMoney, toNumeric } from "@/lib/billing";

export async function getWorkspaceReports(days = 14) {
  const safeDays = Math.min(90, Math.max(1, Math.floor(days)));
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (safeDays - 1));

  const [
    allTables,
    allSessions,
    allOrders,
    confirmedPaymentsWithBills,
    recentOrderItems,
  ] = await Promise.all([
    db.select().from(workspaceTables),
    db.select().from(sessions).orderBy(desc(sessions.createdAt)),
    db.select().from(orders),
    db
      .select({
        payment: payments,
        bill: bills,
      })
      .from(payments)
      .innerJoin(bills, eq(payments.billId, bills.billId))
      .where(eq(payments.paymentStatus, "CONFIRMED")),
    db
      .select({
        productId: products.productId,
        productName: products.name,
        category: products.category,
        quantity: orderItems.quantity,
        subtotal: orderItems.subtotal,
        orderStatus: orders.status,
      })
      .from(orderItems)
      .innerJoin(products, eq(orderItems.productId, products.productId))
      .innerJoin(orders, eq(orderItems.orderId, orders.orderId))
      .where(gte(orders.createdAt, since)),
  ]);

  // Operational Snapshot
  const availableTables = allTables.filter((t) => t.status === "AVAILABLE").length;
  const occupiedTables = allTables.filter((t) => t.status === "OCCUPIED").length;

  const sessionCounts = {
    pending: allSessions.filter((s) => s.status === "PENDING").length,
    active: allSessions.filter((s) => s.status === "ACTIVE").length,
    completed: allSessions.filter((s) => s.status === "COMPLETED").length,
    rejected: allSessions.filter((s) => s.status === "REJECTED").length,
    checkoutWaiting: allSessions.filter(
      (s) => s.status === "ACTIVE" && s.checkoutRequested
    ).length,
  };

  const orderCounts = {
    pending: allOrders.filter((o) => o.status === "PENDING").length,
    preparing: allOrders.filter((o) => o.status === "PREPARING").length,
    ready: allOrders.filter((o) => o.status === "READY").length,
    delivered: allOrders.filter((o) => o.status === "DELIVERED").length,
    cancelled: allOrders.filter((o) => o.status === "CANCELLED").length,
  };

  // Revenue totals
  let totalRevenue = 0;
  let totalSessionRevenue = 0;
  let totalOrdersRevenue = 0;
  let todayRevenue = 0;

  const todayKey = new Date().toISOString().slice(0, 10);

  // Prepare daily buckets for trend chart
  const dailyMap = new Map<
    string,
    { date: string; sessionRevenue: number; ordersRevenue: number; totalRevenue: number; billsCount: number }
  >();
  for (let i = 0; i < safeDays; i++) {
    const d = new Date(since);
    d.setDate(since.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, {
      date: key,
      sessionRevenue: 0,
      ordersRevenue: 0,
      totalRevenue: 0,
      billsCount: 0,
    });
  }

  for (const row of confirmedPaymentsWithBills) {
    const sCost = toNumeric(row.bill.sessionCost);
    const oCost = toNumeric(row.bill.ordersCost);
    const total = toNumeric(row.bill.totalAmount);

    totalRevenue += total;
    totalSessionRevenue += sCost;
    totalOrdersRevenue += oCost;

    const paidDate = row.payment.paidAt ?? row.bill.billDate;
    const key = new Date(paidDate).toISOString().slice(0, 10);

    if (key === todayKey) {
      todayRevenue += total;
    }

    const bucket = dailyMap.get(key);
    if (bucket) {
      bucket.sessionRevenue = roundMoney(bucket.sessionRevenue + sCost);
      bucket.ordersRevenue = roundMoney(bucket.ordersRevenue + oCost);
      bucket.totalRevenue = roundMoney(bucket.totalRevenue + total);
      bucket.billsCount += 1;
    }
  }

  // Average completed session duration
  const completedSessions = allSessions.filter((s) => s.status === "COMPLETED");
  const avgDurationMinutes =
    completedSessions.length > 0
      ? Math.round(
          completedSessions.reduce((acc, s) => acc + s.durationMinutes, 0) /
            completedSessions.length
        )
      : 0;

  // Top selling products (excluding cancelled orders)
  const productAgg = new Map<
    number,
    { productId: number; name: string; category: string; quantitySold: number; revenue: number }
  >();

  for (const item of recentOrderItems) {
    if (item.orderStatus === "CANCELLED") continue;
    const existing = productAgg.get(item.productId) ?? {
      productId: item.productId,
      name: item.productName,
      category: item.category,
      quantitySold: 0,
      revenue: 0,
    };
    existing.quantitySold += item.quantity;
    existing.revenue = roundMoney(existing.revenue + toNumeric(item.subtotal));
    productAgg.set(item.productId, existing);
  }

  const topProducts = Array.from(productAgg.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8);

  return {
    rangeDays: safeDays,
    kpis: {
      totalRevenue: roundMoney(totalRevenue),
      totalSessionRevenue: roundMoney(totalSessionRevenue),
      totalOrdersRevenue: roundMoney(totalOrdersRevenue),
      todayRevenue: roundMoney(todayRevenue),
      totalTables: allTables.length,
      availableTables,
      occupiedTables,
      avgDurationMinutes,
      confirmedBillsCount: confirmedPaymentsWithBills.length,
    },
    sessionCounts,
    orderCounts,
    revenueTrend: Array.from(dailyMap.values()),
    topProducts,
  };
}
