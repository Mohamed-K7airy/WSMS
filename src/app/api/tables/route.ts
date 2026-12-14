import { NextResponse } from "next/server";
import { requireAdmin, requireAuth } from "@/lib/auth";
import { handleApiError, parseJsonBody } from "@/lib/errors";
import { createTableSchema } from "@/lib/validators";
import { createTable, listTablesWithStatus } from "@/services/table.service";

export async function GET() {
  try {
    await requireAuth();
    const tables = await listTablesWithStatus();
    return NextResponse.json({ tables }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = await parseJsonBody(request);
    const parsed = createTableSchema.parse(body);
    const table = await createTable(parsed);
    return NextResponse.json({ table }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
