import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors";
import { getTableByQrCode } from "@/services/table.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const table = await getTableByQrCode(code);
    return NextResponse.json({ table }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
