import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors";
import { registerSchema } from "@/lib/validators";
import { registerCustomer } from "@/services/auth.service";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.parse(body);
    const user = await registerCustomer(parsed);
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
