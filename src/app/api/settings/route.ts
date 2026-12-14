import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { handleApiError, parseJsonBody } from "@/lib/errors";
import { updateSettingsSchema } from "@/lib/validators";
import {
  getWorkspaceSettings,
  updateWorkspaceSettings,
} from "@/services/session.service";

export async function GET() {
  try {
    await requireAdmin();
    const settings = await getWorkspaceSettings();
    return NextResponse.json({ settings }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    await requireAdmin();
    const body = await parseJsonBody(request);
    const parsed = updateSettingsSchema.parse(body);
    const settings = await updateWorkspaceSettings(parsed);
    return NextResponse.json({ settings }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
