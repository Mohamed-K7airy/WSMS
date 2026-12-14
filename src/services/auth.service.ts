import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { admins, customers } from "@/db/schema";
import { AppError, ConflictError, UnauthorizedError } from "@/lib/errors";
import { AuthTokenPayload, setAuthCookie } from "@/lib/auth";

export interface RegisterCustomerInput {
  name: string;
  email: string;
  phone: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export async function registerCustomer(
  input: RegisterCustomerInput
): Promise<AuthTokenPayload> {
  const email = input.email.trim().toLowerCase();

  const [existingCustomer, existingAdmin] = await Promise.all([
    db.select().from(customers).where(eq(customers.email, email)).limit(1),
    db.select().from(admins).where(eq(admins.email, email)).limit(1),
  ]);

  if (existingCustomer.length > 0 || existingAdmin.length > 0) {
    throw new ConflictError("يوجد حساب مسجل بهذا البريد الإلكتروني بالفعل.");
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  const [created] = await db
    .insert(customers)
    .values({
      name: input.name.trim(),
      email,
      phone: input.phone.trim(),
      passwordHash,
    })
    .returning();

  const payload: AuthTokenPayload = {
    userId: created.customerId,
    role: "CUSTOMER",
    name: created.name,
    email: created.email,
  };

  await setAuthCookie(payload);
  return payload;
}

export async function loginUser(input: LoginInput): Promise<AuthTokenPayload> {
  const email = input.email.trim().toLowerCase();

  // Check Admin table first
  const [admin] = await db
    .select()
    .from(admins)
    .where(eq(admins.email, email))
    .limit(1);

  if (admin) {
    const valid = await bcrypt.compare(input.password, admin.passwordHash);
    if (!valid) {
      throw new UnauthorizedError("البريد الإلكتروني أو كلمة المرور غير صحيحة.");
    }
    const payload: AuthTokenPayload = {
      userId: admin.adminId,
      role: "ADMIN",
      name: admin.name,
      email: admin.email,
    };
    await setAuthCookie(payload);
    return payload;
  }

  // Check Customer table
  const [customer] = await db
    .select()
    .from(customers)
    .where(eq(customers.email, email))
    .limit(1);

  if (customer) {
    const valid = await bcrypt.compare(input.password, customer.passwordHash);
    if (!valid) {
      throw new UnauthorizedError("البريد الإلكتروني أو كلمة المرور غير صحيحة.");
    }
    const payload: AuthTokenPayload = {
      userId: customer.customerId,
      role: "CUSTOMER",
      name: customer.name,
      email: customer.email,
    };
    await setAuthCookie(payload);
    return payload;
  }

  throw new UnauthorizedError("البريد الإلكتروني أو كلمة المرور غير صحيحة.");
}

export async function getUserProfile(auth: AuthTokenPayload) {
  if (auth.role === "ADMIN") {
    const [admin] = await db
      .select({
        userId: admins.adminId,
        name: admins.name,
        email: admins.email,
        createdAt: admins.createdAt,
      })
      .from(admins)
      .where(eq(admins.adminId, auth.userId))
      .limit(1);

    if (!admin) {
      throw new AppError("حساب الأدمن غير موجود.", 404, "NOT_FOUND");
    }
    return { ...admin, role: "ADMIN" as const };
  }

  const [customer] = await db
    .select({
      userId: customers.customerId,
      name: customers.name,
      email: customers.email,
      phone: customers.phone,
      createdAt: customers.createdAt,
    })
    .from(customers)
    .where(eq(customers.customerId, auth.userId))
    .limit(1);

  if (!customer) {
    throw new AppError("حساب العميل غير موجود.", 404, "NOT_FOUND");
  }
  return { ...customer, role: "CUSTOMER" as const };
}
