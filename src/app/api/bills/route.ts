import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { listBillingQueueForAdmin } from "@/services/billing.service";

export async function GET() {
  try {
    await requireAdmin();
    const queue = await listBillingQueueForAdmin();
    return NextResponse.json({ queue }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
