import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { AppError, handleApiError, parseJsonBody } from "@/lib/errors";
import { updateTableSchema } from "@/lib/validators";
import { deleteTable, updateTable } from "@/services/table.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const tableId = Number.parseInt(id, 10);
    if (!Number.isFinite(tableId)) {
      throw new AppError("رقم الطاولة غير صالح.", 400);
    }
    const body = await parseJsonBody(request);
    const parsed = updateTableSchema.parse(body);
    const table = await updateTable(tableId, parsed);
    return NextResponse.json({ table }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const tableId = Number.parseInt(id, 10);
    if (!Number.isFinite(tableId)) {
      throw new AppError("رقم الطاولة غير صالح.", 400);
    }
    const result = await deleteTable(tableId);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
