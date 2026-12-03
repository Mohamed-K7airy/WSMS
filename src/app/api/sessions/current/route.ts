import { NextResponse } from "next/server";
import { requireCustomer } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { getCustomerPortalState } from "@/services/session.service";

export async function GET() {
  try {
    const customer = await requireCustomer();
    const state = await getCustomerPortalState(customer.userId);
    return NextResponse.json(state, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
