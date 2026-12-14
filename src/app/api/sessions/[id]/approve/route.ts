import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";
import { approveSession } from "@/services/session.service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const sessionId = Number.parseInt(id, 10);
    if (!Number.isFinite(sessionId)) {
      throw new AppError("رقم الجلسة غير صالح.", 400);
    }
    const session = await approveSession(sessionId, admin.userId);
    return NextResponse.json({ session }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
