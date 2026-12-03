import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { customers, sessions, workspaceTables } from "@/db/schema";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { normalizeQrCode } from "@/lib/qr";
import { emitSwmsEvent } from "@/lib/realtime";

export { normalizeQrCode };

export async function listTablesWithStatus() {
  const allTables = await db
    .select()
    .from(workspaceTables)
    .orderBy(asc(workspaceTables.tableNumber));

  const activeSessions = await db
    .select({
      sessionId: sessions.sessionId,
      tableId: sessions.tableId,
      startTime: sessions.startTime,
      checkoutRequested: sessions.checkoutRequested,
      customerName: customers.name,
      customerId: customers.customerId,
    })
    .from(sessions)
    .innerJoin(customers, eq(sessions.customerId, customers.customerId))
    .where(eq(sessions.status, "ACTIVE"));

  const activeByTable = new Map(activeSessions.map((s) => [s.tableId, s]));

  return allTables.map((t) => ({
    ...t,
    activeSession: activeByTable.get(t.tableId) ?? null,
  }));
}

export async function getTableByQrCode(rawQrCode: string) {
  const code = normalizeQrCode(rawQrCode);
  const [table] = await db
    .select()
    .from(workspaceTables)
    .where(sql`UPPER(${workspaceTables.qrCode}) = ${code}`)
    .limit(1);

  if (!table) {
    throw new NotFoundError(`No workspace table found for QR code "${code}".`);
  }
  return table;
}

export async function createTable(input: {
  tableNumber: number;
  qrCode?: string;
}) {
  const padded = String(input.tableNumber).padStart(2, "0");
  const qrCode = (input.qrCode?.trim() || `QR-T${padded}`).toUpperCase();

  const [created] = await db
    .insert(workspaceTables)
    .values({
      tableNumber: input.tableNumber,
      qrCode,
      status: "AVAILABLE",
    })
    .returning();

  emitSwmsEvent({
    type: "TABLE_UPDATED",
    targetRole: "ALL",
    payload: { tableId: created.tableId },
  });

  return created;
}

export async function updateTable(
  tableId: number,
  input: {
    tableNumber?: number;
    qrCode?: string;
    status?: "AVAILABLE" | "OCCUPIED";
  }
) {
  const [existing] = await db
    .select()
    .from(workspaceTables)
    .where(eq(workspaceTables.tableId, tableId))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Table not found.");
  }

  // BR-25: Prevent marking a table AVAILABLE if an ACTIVE session still exists
  if (input.status === "AVAILABLE") {
    const [active] = await db
      .select({ sessionId: sessions.sessionId })
      .from(sessions)
      .where(
        sql`${sessions.tableId} = ${tableId} AND ${sessions.status} = 'ACTIVE'`
      )
      .limit(1);

    if (active) {
      throw new ConflictError(
        "Cannot set table to Available while an active session is still open (BR-25)."
      );
    }
  }

  const [updated] = await db
    .update(workspaceTables)
    .set({
      ...(input.tableNumber !== undefined
        ? { tableNumber: input.tableNumber }
        : {}),
      ...(input.qrCode !== undefined
        ? { qrCode: input.qrCode.trim().toUpperCase() }
        : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    })
    .where(eq(workspaceTables.tableId, tableId))
    .returning();

  emitSwmsEvent({
    type: "TABLE_UPDATED",
    targetRole: "ALL",
    payload: { tableId: updated.tableId },
  });

  return updated;
}

export async function deleteTable(tableId: number) {
  const [existing] = await db
    .select()
    .from(workspaceTables)
    .where(eq(workspaceTables.tableId, tableId))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Table not found.");
  }

  const [linkedSession] = await db
    .select({ sessionId: sessions.sessionId })
    .from(sessions)
    .where(eq(sessions.tableId, tableId))
    .limit(1);

  if (linkedSession) {
    throw new ConflictError(
      "Cannot delete a table that has recorded sessions. Keep it for audit history."
    );
  }

  await db
    .delete(workspaceTables)
    .where(eq(workspaceTables.tableId, tableId));

  emitSwmsEvent({
    type: "TABLE_UPDATED",
    targetRole: "ADMIN",
    payload: { tableId },
  });

  return { deleted: true, tableId };
}
