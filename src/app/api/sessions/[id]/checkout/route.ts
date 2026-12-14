import { NextResponse } from "next/server";
import { requireCustomer } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";
import { requestCheckout } from "@/services/session.service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const customer = await requireCustomer();
    const { id } = await context.params;
    const sessionId = Number.parseInt(id, 10);
    if (!Number.isFinite(sessionId)) {
      throw new AppError("رقم الجلسة غير صالح.", 400);
    }
    const result = await requestCheckout(sessionId, customer.userId);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
