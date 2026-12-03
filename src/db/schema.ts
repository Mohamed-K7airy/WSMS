import {
  pgTable,
  pgEnum,
  serial,
  integer,
  varchar,
  text,
  numeric,
  boolean,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

// Enums matching SRS v1.5 strictly
export const tableStatusEnum = pgEnum("table_status", ["AVAILABLE", "OCCUPIED"]);

export const sessionStatusEnum = pgEnum("session_status", [
  "PENDING",
  "ACTIVE",
  "COMPLETED",
  "REJECTED",
]);

export const orderStatusEnum = pgEnum("order_status", [
  "PENDING",
  "PREPARING",
  "READY",
  "DELIVERED",
  "CANCELLED",
]);

export const paymentMethodEnum = pgEnum("payment_method", ["CASH"]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "PENDING",
  "CONFIRMED",
  "REJECTED",
  "CANCELLED",
]);

// 1. Customer Entity
export const customers = pgTable("customers", {
  customerId: serial("customer_id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  phone: varchar("phone", { length: 40 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// 2. Admin Entity
export const admins = pgTable("admins", {
  adminId: serial("admin_id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// 3. Table Entity (BR-01: unique qrCode, BR-02/BR-17/BR-25: AVAILABLE/OCCUPIED)
export const workspaceTables = pgTable("tables", {
  tableId: serial("table_id").primaryKey(),
  tableNumber: integer("table_number").notNull().unique(),
  qrCode: varchar("qr_code", { length: 120 }).notNull().unique(),
  status: tableStatusEnum("status").default("AVAILABLE").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// 4. Session Entity
export const sessions = pgTable(
  "sessions",
  {
    sessionId: serial("session_id").primaryKey(),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.customerId, { onDelete: "restrict" }),
    tableId: integer("table_id")
      .notNull()
      .references(() => workspaceTables.tableId, { onDelete: "restrict" }),
    approvedByAdminId: integer("approved_by_admin_id").references(() => admins.adminId, {
      onDelete: "set null",
    }),
    startTime: timestamp("start_time", { withTimezone: true }),
    endTime: timestamp("end_time", { withTimezone: true }),
    durationMinutes: integer("duration_minutes").default(0).notNull(),
    hourlyRate: numeric("hourly_rate", { precision: 10, scale: 2 }).notNull(),
    sessionCost: numeric("session_cost", { precision: 10, scale: 2 })
      .default("0.00")
      .notNull(),
    status: sessionStatusEnum("status").default("PENDING").notNull(),
    checkoutRequested: boolean("checkout_requested").default(false).notNull(),
    checkoutRequestedAt: timestamp("checkout_requested_at", { withTimezone: true }),
    rejectionReason: text("rejection_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    // BR-02: Only one ACTIVE session allowed per table at any time
    uniqueIndex("sessions_one_active_per_table_idx")
      .on(table.tableId)
      .where(sql`${table.status} = 'ACTIVE'`),
    index("sessions_customer_status_idx").on(table.customerId, table.status),
    index("sessions_status_idx").on(table.status),
  ]
);

// 5. Product Entity
export const products = pgTable("products", {
  productId: serial("product_id").primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  description: text("description").default("").notNull(),
  category: varchar("category", { length: 80 }).default("Beverages").notNull(),
  price: numeric("price", { precision: 10, scale: 2 }).notNull(),
  image: text("image"),
  availability: boolean("availability").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// 6. Order Entity
export const orders = pgTable(
  "orders",
  {
    orderId: serial("order_id").primaryKey(),
    sessionId: integer("session_id")
      .notNull()
      .references(() => sessions.sessionId, { onDelete: "cascade" }),
    status: orderStatusEnum("status").default("PENDING").notNull(),
    totalAmount: numeric("total_amount", { precision: 10, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("orders_session_id_idx").on(table.sessionId),
    index("orders_status_idx").on(table.status),
  ]
);

// 7. OrderItem Entity
export const orderItems = pgTable(
  "order_items",
  {
    orderItemId: serial("order_item_id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.orderId, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.productId, { onDelete: "restrict" }),
    quantity: integer("quantity").notNull(),
    unitPrice: numeric("unit_price", { precision: 10, scale: 2 }).notNull(),
    subtotal: numeric("subtotal", { precision: 10, scale: 2 }).notNull(),
  },
  (table) => [index("order_items_order_id_idx").on(table.orderId)]
);

// 8. Bill Entity (1:1 with Session)
export const bills = pgTable("bills", {
  billId: serial("bill_id").primaryKey(),
  sessionId: integer("session_id")
    .notNull()
    .unique()
    .references(() => sessions.sessionId, { onDelete: "restrict" }),
  sessionCost: numeric("session_cost", { precision: 10, scale: 2 }).notNull(),
  ordersCost: numeric("orders_cost", { precision: 10, scale: 2 }).notNull(),
  totalAmount: numeric("total_amount", { precision: 10, scale: 2 }).notNull(),
  billDate: timestamp("bill_date", { withTimezone: true }).defaultNow().notNull(),
});

// 9. Payment Entity (Cash only; at most 1 CONFIRMED payment per bill per BR-24)
export const payments = pgTable(
  "payments",
  {
    paymentId: serial("payment_id").primaryKey(),
    billId: integer("bill_id")
      .notNull()
      .references(() => bills.billId, { onDelete: "restrict" }),
    confirmedByAdminId: integer("confirmed_by_admin_id").references(() => admins.adminId, {
      onDelete: "set null",
    }),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
    paymentMethod: paymentMethodEnum("payment_method").default("CASH").notNull(),
    paymentStatus: paymentStatusEnum("payment_status").default("PENDING").notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    // BR-24: Prevent duplicate payment confirmation on the same bill
    uniqueIndex("payments_one_confirmed_per_bill_idx")
      .on(table.billId)
      .where(sql`${table.paymentStatus} = 'CONFIRMED'`),
    index("payments_bill_id_idx").on(table.billId),
  ]
);

// 10. Workspace Configuration (default hourly rate, currency)
export const workspaceSettings = pgTable("workspace_settings", {
  settingId: serial("setting_id").primaryKey(),
  workspaceName: varchar("workspace_name", { length: 160 })
    .default("Smart Workspace")
    .notNull(),
  defaultHourlyRate: numeric("default_hourly_rate", { precision: 10, scale: 2 })
    .default("30.00")
    .notNull(),
  currency: varchar("currency", { length: 12 }).default("EGP").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// Drizzle Relations
export const customersRelations = relations(customers, ({ many }) => ({
  sessions: many(sessions),
}));

export const adminsRelations = relations(admins, ({ many }) => ({
  approvedSessions: many(sessions),
  confirmedPayments: many(payments),
}));

export const workspaceTablesRelations = relations(workspaceTables, ({ many }) => ({
  sessions: many(sessions),
}));

export const sessionsRelations = relations(sessions, ({ one, many }) => ({
  customer: one(customers, {
    fields: [sessions.customerId],
    references: [customers.customerId],
  }),
  table: one(workspaceTables, {
    fields: [sessions.tableId],
    references: [workspaceTables.tableId],
  }),
  approvedByAdmin: one(admins, {
    fields: [sessions.approvedByAdminId],
    references: [admins.adminId],
  }),
  orders: many(orders),
  bill: one(bills, {
    fields: [sessions.sessionId],
    references: [bills.sessionId],
  }),
}));

export const productsRelations = relations(products, ({ many }) => ({
  orderItems: many(orderItems),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  session: one(sessions, {
    fields: [orders.sessionId],
    references: [sessions.sessionId],
  }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.orderId],
  }),
  product: one(products, {
    fields: [orderItems.productId],
    references: [products.productId],
  }),
}));

export const billsRelations = relations(bills, ({ one, many }) => ({
  session: one(sessions, {
    fields: [bills.sessionId],
    references: [sessions.sessionId],
  }),
  payments: many(payments),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  bill: one(bills, {
    fields: [payments.billId],
    references: [bills.billId],
  }),
  confirmedByAdmin: one(admins, {
    fields: [payments.confirmedByAdminId],
    references: [admins.adminId],
  }),
}));

// Type Exports
export type Customer = typeof customers.$inferSelect;
export type Admin = typeof admins.$inferSelect;
export type WorkspaceTable = typeof workspaceTables.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type Product = typeof products.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type Bill = typeof bills.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type WorkspaceSetting = typeof workspaceSettings.$inferSelect;
