import { describe, it, expect, vi } from "vitest";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  handleApiError,
  parseJsonBody,
} from "@/lib/errors";
import {
  confirmPaymentSchema,
  loginSchema,
  placeOrderSchema,
  registerSchema,
  rejectPaymentSchema,
  requestSessionSchema,
  updateOrderStatusSchema,
} from "@/lib/validators";

const ARABIC_REGEX = /[\u0600-\u06FF]/;

describe("JSON Body Parsing & Malformed Payload Handling (D-03)", () => {
  it("parses valid JSON payloads", async () => {
    const req = new Request("http://localhost:3050/api/sessions", {
      method: "POST",
      body: JSON.stringify({ qrCode: "QR-T01" }),
      headers: { "Content-Type": "application/json" },
    });
    await expect(parseJsonBody(req)).resolves.toEqual({ qrCode: "QR-T01" });
  });

  it("throws HTTP 400 INVALID_JSON with Arabic message on malformed JSON", async () => {
    const req = new Request("http://localhost:3050/api/sessions", {
      method: "POST",
      body: "{bad json",
      headers: { "Content-Type": "application/json" },
    });

    await expect(parseJsonBody(req)).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_JSON",
    });

    const req2 = new Request("http://localhost:3050/api/sessions", {
      method: "POST",
      body: "{bad json",
      headers: { "Content-Type": "application/json" },
    });

    try {
      await parseJsonBody(req2);
    } catch (err) {
      const res = handleApiError(err);
      expect(res.status).toBe(400);
      const payload = (await res.json()) as { error: string; code: string };
      expect(payload.code).toBe("INVALID_JSON");
      expect(payload.error).toMatch(ARABIC_REGEX);
    }
  });

  it("handles empty bodies according to allowEmpty option", async () => {
    const emptyReq = new Request("http://localhost:3050/api/sessions/1/reject", {
      method: "POST",
      body: "",
    });
    await expect(parseJsonBody(emptyReq, { allowEmpty: true })).resolves.toEqual({});

    const strictReq = new Request("http://localhost:3050/api/sessions", {
      method: "POST",
      body: "",
    });
    await expect(parseJsonBody(strictReq)).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_JSON",
    });
  });
});

describe("Central API Error Handler (D-03, D-05)", () => {
  it("converts raw SyntaxError from request.json() into HTTP 400 instead of 500", async () => {
    const res = handleApiError(new SyntaxError("Unexpected token b in JSON"));
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string; code: string };
    expect(body.code).toBe("INVALID_JSON");
    expect(body.error).toMatch(ARABIC_REGEX);
  });

  it("returns localized Arabic messages for standard HTTP error classes", async () => {
    const cases = [
      { err: new UnauthorizedError(), status: 401, code: "UNAUTHORIZED" },
      { err: new ForbiddenError(), status: 403, code: "FORBIDDEN" },
      { err: new NotFoundError(), status: 404, code: "NOT_FOUND" },
      {
        err: new ConflictError("تعارض في البيانات."),
        status: 409,
        code: "CONFLICT",
      },
      {
        err: new AppError("طلب غير صالح.", 400, "BAD_REQUEST"),
        status: 400,
        code: "BAD_REQUEST",
      },
    ];

    for (const c of cases) {
      const res = handleApiError(c.err);
      expect(res.status).toBe(c.status);
      const body = (await res.json()) as { error: string; code: string };
      expect(body.code).toBe(c.code);
      expect(body.error).toMatch(ARABIC_REGEX);
    }
  });

  it("maps PostgreSQL unique constraint violations to 409 Arabic responses", async () => {
    const tableRes = handleApiError({
      code: "23505",
      constraint: "sessions_one_active_per_table_idx",
    });
    expect(tableRes.status).toBe(409);
    expect(await tableRes.json()).toMatchObject({ code: "TABLE_OCCUPIED" });

    const payRes = handleApiError({
      code: "23505",
      constraint: "payments_one_confirmed_per_bill_idx",
    });
    expect(payRes.status).toBe(409);
    expect(await payRes.json()).toMatchObject({ code: "DUPLICATE_PAYMENT" });
  });

  it("returns generic 500 without leaking internal stack or message for unknown errors", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = handleApiError(new Error("SELECT * FROM secret_table failed"));
    spy.mockRestore();

    expect(res.status).toBe(500);
    const body = (await res.json()) as { error: string; code: string };
    expect(body.code).toBe("INTERNAL_SERVER_ERROR");
    expect(body.error).not.toContain("secret_table");
    expect(body.error).toMatch(ARABIC_REGEX);
  });
});

describe("Arabic Zod Validation Schemas (D-05)", () => {
  it("returns Arabic fieldErrors for invalid registration and login payloads", async () => {
    const regParsed = registerSchema.safeParse({
      name: "A",
      email: "not-an-email",
      phone: "123",
      password: "123",
    });
    expect(regParsed.success).toBe(false);
    if (!regParsed.success) {
      const res = handleApiError(regParsed.error);
      expect(res.status).toBe(400);
      const body = (await res.json()) as {
        code: string;
        fieldErrors: Record<string, string>;
      };
      expect(body.code).toBe("VALIDATION_ERROR");
      for (const msg of Object.values(body.fieldErrors)) {
        expect(msg).toMatch(ARABIC_REGEX);
      }
    }

    const loginParsed = loginSchema.safeParse({ email: "bad", password: "" });
    expect(loginParsed.success).toBe(false);
    if (!loginParsed.success) {
      for (const issue of loginParsed.error.issues) {
        expect(issue.message).toMatch(ARABIC_REGEX);
      }
    }
  });

  it("returns Arabic messages for session, order, and payment validators", () => {
    const checks = [
      requestSessionSchema.safeParse({ qrCode: "" }),
      placeOrderSchema.safeParse({ items: [] }),
      updateOrderStatusSchema.safeParse({ status: "INVALID" }),
      confirmPaymentSchema.safeParse({ billId: -1, receivedAmount: 0 }),
      rejectPaymentSchema.safeParse({ billId: 0, reason: "x" }),
    ];

    for (const check of checks) {
      expect(check.success).toBe(false);
      if (!check.success) {
        for (const issue of check.error.issues) {
          expect(issue.message).toMatch(ARABIC_REGEX);
        }
      }
    }
  });
});
