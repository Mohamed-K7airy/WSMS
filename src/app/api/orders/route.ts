import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, requireCustomer } from "@/lib/auth";
import { handleApiError, parseJsonBody } from "@/lib/errors";
import { placeOrderSchema } from "@/lib/validators";
import { listOrdersForAdmin, placeOrder } from "@/services/order.service";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const status = request.nextUrl.searchParams.get("status") ?? undefined;
    const orders = await listOrdersForAdmin(status);
    return NextResponse.json({ orders }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const customer = await requireCustomer();
    const body = await parseJsonBody(request);
    const parsed = placeOrderSchema.parse(body);
    const order = await placeOrder(customer.userId, parsed.items);
    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
