import { NextResponse } from "next/server";
import { clearAuthCookie } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";

export async function POST() {
  try {
    await clearAuthCookie();
    return NextResponse.json({ loggedOut: true }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
