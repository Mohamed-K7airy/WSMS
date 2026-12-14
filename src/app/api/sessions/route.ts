import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, requireCustomer } from "@/lib/auth";
import { handleApiError, parseJsonBody } from "@/lib/errors";
import { requestSessionSchema } from "@/lib/validators";
import {
  listAllSessionsForAdmin,
  requestSession,
} from "@/services/session.service";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const status = request.nextUrl.searchParams.get("status") ?? undefined;
    const sessions = await listAllSessionsForAdmin(status);
    return NextResponse.json({ sessions }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const customer = await requireCustomer();
    const body = await parseJsonBody(request);
    const parsed = requestSessionSchema.parse(body);
    const session = await requestSession(customer.userId, parsed.qrCode);
    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
