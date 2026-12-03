import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { getWorkspaceReports } from "@/services/reports.service";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const daysParam = request.nextUrl.searchParams.get("days");
    const days = daysParam ? Number.parseInt(daysParam, 10) : 14;
    const report = await getWorkspaceReports(Number.isFinite(days) ? days : 14);
    return NextResponse.json(report, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
