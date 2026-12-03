import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { rejectPaymentSchema } from "@/lib/validators";
import { rejectCashPayment } from "@/services/billing.service";

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    const parsed = rejectPaymentSchema.parse(body);
    const payment = await rejectCashPayment({
      billId: parsed.billId,
      adminId: admin.userId,
      reason: parsed.reason,
    });
    return NextResponse.json({ payment }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
