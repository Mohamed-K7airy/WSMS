import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { handleApiError, parseJsonBody } from "@/lib/errors";
import { confirmPaymentSchema } from "@/lib/validators";
import { confirmCashPayment } from "@/services/billing.service";

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await parseJsonBody(request);
    const parsed = confirmPaymentSchema.parse(body);
    const payment = await confirmCashPayment({
      billId: parsed.billId,
      adminId: admin.userId,
      receivedAmount: parsed.receivedAmount,
      notes: parsed.notes,
    });
    return NextResponse.json({ payment }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
