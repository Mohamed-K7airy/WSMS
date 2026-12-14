import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { AppError, handleApiError, parseJsonBody } from "@/lib/errors";
import { generateFinalBillForSession } from "@/services/billing.service";

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = (await parseJsonBody(request)) as { sessionId?: unknown };
    const sessionId = Number.parseInt(String(body?.sessionId), 10);
    if (!Number.isFinite(sessionId)) {
      throw new AppError("رقم الجلسة غير صالح.", 400);
    }
    const bill = await generateFinalBillForSession(sessionId);
    return NextResponse.json({ bill }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
