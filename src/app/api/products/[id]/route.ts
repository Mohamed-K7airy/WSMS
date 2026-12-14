import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { AppError, handleApiError, parseJsonBody } from "@/lib/errors";
import { updateProductSchema } from "@/lib/validators";
import { deleteProduct, updateProduct } from "@/services/order.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const productId = Number.parseInt(id, 10);
    if (!Number.isFinite(productId)) {
      throw new AppError("رقم المنتج غير صالح.", 400);
    }
    const body = await parseJsonBody(request);
    const parsed = updateProductSchema.parse(body);
    const product = await updateProduct(productId, parsed);
    return NextResponse.json({ product }, { status: 200 });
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
    const productId = Number.parseInt(id, 10);
    if (!Number.isFinite(productId)) {
      throw new AppError("رقم المنتج غير صالح.", 400);
    }
    const result = await deleteProduct(productId);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
