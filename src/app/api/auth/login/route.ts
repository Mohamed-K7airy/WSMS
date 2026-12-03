import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors";
import { loginSchema } from "@/lib/validators";
import { loginUser } from "@/services/auth.service";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.parse(body);
    const user = await loginUser(parsed);
    return NextResponse.json({ user }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
