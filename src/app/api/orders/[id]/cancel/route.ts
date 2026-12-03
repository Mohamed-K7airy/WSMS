import { NextResponse } from "next/server";
import { requireCustomer } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";
import { cancelCustomerOrder } from "@/services/order.service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const customer = await requireCustomer();
    const { id } = await context.params;
    const orderId = Number.parseInt(id, 10);
    if (!Number.isFinite(orderId)) {
      throw new AppError("Invalid order ID.", 400);
    }
    const order = await cancelCustomerOrder(orderId, customer.userId);
    return NextResponse.json({ order }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
