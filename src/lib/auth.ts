import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { ForbiddenError, UnauthorizedError } from "./errors";

export const AUTH_COOKIE_NAME = "swms_session";

export type UserRole = "ADMIN" | "CUSTOMER";

export interface AuthTokenPayload {
  userId: number;
  role: UserRole;
  name: string;
  email: string;
}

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

export async function signAuthToken(payload: AuthTokenPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(getSecretKey());
}

export async function verifyAuthToken(
  token: string
): Promise<AuthTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.userId !== "number" ||
      (payload.role !== "ADMIN" && payload.role !== "CUSTOMER") ||
      typeof payload.name !== "string" ||
      typeof payload.email !== "string"
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      role: payload.role,
      name: payload.name,
      email: payload.email,
    };
  } catch {
    return null;
  }
}

export async function setAuthCookie(payload: AuthTokenPayload): Promise<void> {
  const token = await signAuthToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24, // 24 hours
  });
}

export async function clearAuthCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getAuthUser(): Promise<AuthTokenPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyAuthToken(token);
}

export async function requireAuth(): Promise<AuthTokenPayload> {
  const user = await getAuthUser();
  if (!user) {
    throw new UnauthorizedError("يرجى تسجيل الدخول للمتابعة.");
  }
  return user;
}

export async function requireAdmin(): Promise<AuthTokenPayload> {
  const user = await requireAuth();
  if (user.role !== "ADMIN") {
    throw new ForbiddenError("صلاحية مسؤول مساحة العمل (الأدمن) مطلوبة لتنفيذ هذا الإجراء.");
  }
  return user;
}

export async function requireCustomer(): Promise<AuthTokenPayload> {
  const user = await requireAuth();
  if (user.role !== "CUSTOMER") {
    throw new ForbiddenError("صلاحية حساب العميل مطلوبة لتنفيذ هذا الإجراء.");
  }
  return user;
}
