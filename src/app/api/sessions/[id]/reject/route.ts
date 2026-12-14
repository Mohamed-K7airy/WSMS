import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { AppError, handleApiError, parseJsonBody } from "@/lib/errors";
import { rejectSessionSchema } from "@/lib/validators";
import { rejectSession } from "@/services/session.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const sessionId = Number.parseInt(id, 10);
    if (!Number.isFinite(sessionId)) {
      throw new AppError("رقم الجلسة غير صالح.", 400);
    }
    const body = await parseJsonBody(request, { allowEmpty: true });
    const parsed = rejectSessionSchema.parse(body);
    const session = await rejectSession(sessionId, admin.userId, parsed.reason);
    return NextResponse.json({ session }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
