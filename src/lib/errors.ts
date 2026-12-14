import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode = 400,
    code = "BAD_REQUEST",
    details?: unknown
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "يرجى تسجيل الدخول للمتابعة.") {
    super(message, 401, "UNAUTHORIZED");
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "ليس لديك صلاحية لتنفيذ هذا الإجراء.") {
    super(message, 403, "FORBIDDEN");
  }
}

export class NotFoundError extends AppError {
  constructor(message = "العنصر المطلوب غير موجود.") {
    super(message, 404, "NOT_FOUND");
  }
}

export class ConflictError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 409, "CONFLICT", details);
  }
}

/**
 * Safely parses a JSON request body and converts malformed payloads into HTTP 400 (D-03).
 */
export async function parseJsonBody(
  request: Request,
  options?: { allowEmpty?: boolean }
): Promise<unknown> {
  const raw = await request.text();
  if (!raw.trim()) {
    if (options?.allowEmpty) {
      return {};
    }
    throw new AppError(
      "بيانات الطلب بصيغة JSON مطلوبة.",
      400,
      "INVALID_JSON"
    );
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new AppError(
      "صيغة بيانات JSON المرسلة غير صالحة.",
      400,
      "INVALID_JSON"
    );
  }
}

export function handleApiError(error: unknown) {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: error.message,
        code: error.code,
        details: error.details,
      },
      { status: error.statusCode }
    );
  }

  if (error instanceof SyntaxError) {
    return NextResponse.json(
      {
        error: "صيغة بيانات JSON المرسلة غير صالحة.",
        code: "INVALID_JSON",
      },
      { status: 400 }
    );
  }

  if (error instanceof ZodError) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of error.issues) {
      const path = issue.path.join(".") || "form";
      if (!fieldErrors[path]) {
        fieldErrors[path] = issue.message;
      }
    }
    return NextResponse.json(
      {
        error: "يرجى مراجعة البيانات المدخلة وتصحيح الحقول المحددة.",
        code: "VALIDATION_ERROR",
        fieldErrors,
      },
      { status: 400 }
    );
  }

  const pgErr = error as { code?: string; constraint?: string };
  if (pgErr?.code === "23505") {
    if (pgErr.constraint === "sessions_one_active_per_table_idx") {
      return NextResponse.json(
        {
          error: "هذه الطاولة مشغولة بالفعل بجلسة نشطة.",
          code: "TABLE_OCCUPIED",
        },
        { status: 409 }
      );
    }
    if (pgErr.constraint === "payments_one_confirmed_per_bill_idx") {
      return NextResponse.json(
        {
          error: "تم تأكيد الدفع لهذه الفاتورة مسبقا ولا يمكن تكرار التأكيد.",
          code: "DUPLICATE_PAYMENT",
        },
        { status: 409 }
      );
    }
    return NextResponse.json(
      {
        error: "يوجد سجل مطابق بالفعل لهذه القيمة الفريدة.",
        code: "DUPLICATE_RECORD",
      },
      { status: 409 }
    );
  }

  console.error("[SWMS API Error]", error);
  return NextResponse.json(
    {
      error: "حدث خطأ غير متوقع في الخادم. يرجى المحاولة مرة أخرى.",
      code: "INTERNAL_SERVER_ERROR",
    },
    { status: 500 }
  );
}
