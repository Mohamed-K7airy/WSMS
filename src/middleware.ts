import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { resolvePublicOrigin, sanitizeNextPath } from "@/lib/origin";

const AUTH_COOKIE_NAME = "swms_session";

function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("JWT_SECRET environment variable is required in production.");
    }
    return new TextEncoder().encode("swms-dev-local-only-secret");
  }
  return new TextEncoder().encode(secret);
}

async function getRoleFromRequest(
  request: NextRequest
): Promise<"ADMIN" | "CUSTOMER" | null> {
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (payload.role === "ADMIN" || payload.role === "CUSTOMER") {
      return payload.role;
    }
    return null;
  } catch {
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const role = await getRoleFromRequest(request);
  const origin = resolvePublicOrigin(request);

  // Protect Admin Dashboard routes (BR-18, NFR-01)
  if (pathname.startsWith("/admin")) {
    if (!role) {
      const loginUrl = new URL("/login", origin);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (role !== "ADMIN") {
      return NextResponse.redirect(new URL("/portal", origin));
    }
  }

  // Protect Customer Portal routes
  if (pathname.startsWith("/portal")) {
    if (!role) {
      const loginUrl = new URL("/login", origin);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (role !== "CUSTOMER") {
      return NextResponse.redirect(new URL("/admin", origin));
    }
  }

  // Redirect already authenticated users away from /login and /register
  if ((pathname === "/login" || pathname === "/register") && role) {
    const safeNext = sanitizeNextPath(request.nextUrl.searchParams.get("next"));
    if (safeNext) {
      return NextResponse.redirect(new URL(safeNext, origin));
    }
    return NextResponse.redirect(
      new URL(role === "ADMIN" ? "/admin" : "/portal", origin)
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/portal/:path*", "/login", "/register"],
};
