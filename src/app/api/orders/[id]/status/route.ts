import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { AppError, handleApiError, parseJsonBody } from "@/lib/errors";
import { updateOrderStatusSchema } from "@/lib/validators";
import { updateOrderStatus } from "@/services/order.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const orderId = Number.parseInt(id, 10);
    if (!Number.isFinite(orderId)) {
      throw new AppError("رقم الطلب غير صالح.", 400);
    }
    const body = await parseJsonBody(request);
    const parsed = updateOrderStatusSchema.parse(body);
    const order = await updateOrderStatus(orderId, parsed.status);
    return NextResponse.json({ order }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
