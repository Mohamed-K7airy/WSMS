import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, requireAuth } from "@/lib/auth";
import { handleApiError, parseJsonBody } from "@/lib/errors";
import { createProductSchema } from "@/lib/validators";
import { createProduct, listProducts } from "@/services/order.service";

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth();
    const availableParam = request.nextUrl.searchParams.get("available");
    const onlyAvailable =
      user.role === "CUSTOMER" || availableParam === "true";
    const products = await listProducts(onlyAvailable);
    return NextResponse.json({ products }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = await parseJsonBody(request);
    const parsed = createProductSchema.parse(body);
    const product = await createProduct(parsed);
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
