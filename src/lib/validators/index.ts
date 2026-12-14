import { z } from "zod";

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "يجب أن يتكون الاسم الكامل من حرفين على الأقل.")
    .max(120, "الاسم الكامل طويل جدا."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("يرجى إدخال بريد إلكتروني صحيح."),
  phone: z
    .string()
    .trim()
    .min(8, "يجب أن يتكون رقم الهاتف من 8 أرقام على الأقل.")
    .max(40, "رقم الهاتف طويل جدا."),
  password: z
    .string()
    .min(6, "يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.")
    .max(100, "كلمة المرور طويلة جدا."),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("يرجى إدخال بريد إلكتروني صحيح."),
  password: z.string().min(1, "كلمة المرور مطلوبة."),
});

export const createTableSchema = z.object({
  tableNumber: z.coerce
    .number()
    .int("رقم الطاولة يجب أن يكون عددا صحيحا.")
    .min(1, "رقم الطاولة يجب أن يكون 1 على الأقل.")
    .max(999, "رقم الطاولة لا يتجاوز 999."),
  qrCode: z
    .string()
    .trim()
    .min(3, "رمز QR يجب أن يتكون من 3 أحرف على الأقل.")
    .max(120, "رمز QR طويل جدا.")
    .optional(),
});

export const updateTableSchema = z.object({
  tableNumber: z.coerce
    .number()
    .int("رقم الطاولة يجب أن يكون عددا صحيحا.")
    .min(1, "رقم الطاولة يجب أن يكون 1 على الأقل.")
    .max(999, "رقم الطاولة لا يتجاوز 999.")
    .optional(),
  qrCode: z
    .string()
    .trim()
    .min(3, "رمز QR يجب أن يتكون من 3 أحرف على الأقل.")
    .max(120, "رمز QR طويل جدا.")
    .optional(),
  status: z
    .enum(["AVAILABLE", "OCCUPIED"], {
      message: "حالة الطاولة يجب أن تكون متاحة أو مشغولة.",
    })
    .optional(),
});

export const requestSessionSchema = z.object({
  qrCode: z.string().trim().min(1, "رمز QR للطاولة مطلوب."),
});

export const rejectSessionSchema = z.object({
  reason: z.string().trim().max(300, "سبب الرفض لا يتجاوز 300 حرف.").optional(),
});

export const createProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "اسم المنتج يجب أن يكون حرفين على الأقل.")
    .max(160, "اسم المنتج طويل جدا."),
  description: z.string().trim().max(500, "وصف المنتج لا يتجاوز 500 حرف.").default(""),
  category: z
    .string()
    .trim()
    .min(2, "اسم القسم يجب أن يكون حرفين على الأقل.")
    .max(80, "اسم القسم طويل جدا.")
    .default("مشروبات ساخنة"),
  price: z.coerce
    .number()
    .positive("السعر يجب أن يكون أكبر من 0 ج.م.")
    .max(100000, "السعر يتجاوز الحد المسموح به."),
  image: z.string().trim().max(1000, "رابط الصورة طويل جدا.").optional().nullable(),
  availability: z.boolean().default(true),
});

export const updateProductSchema = createProductSchema.partial();

export const placeOrderSchema = z.object({
  sessionId: z.coerce.number().int("رقم الجلسة غير صالح.").positive("رقم الجلسة غير صالح.").optional(),
  items: z
    .array(
      z.object({
        productId: z.coerce.number().int("رقم المنتج غير صالح.").positive("رقم المنتج غير صالح."),
        quantity: z.coerce
          .number()
          .int("الكمية يجب أن تكون عددا صحيحا.")
          .min(1, "الكمية يجب أن تكون 1 على الأقل.")
          .max(50, "الحد الأقصى للكمية هو 50."),
      })
    )
    .min(1, "يرجى إضافة منتج واحد على الأقل لإرسال الطلب."),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(["PREPARING", "READY", "DELIVERED"], {
    message: "حالة الطلب المرسلة غير صالحة.",
  }),
});

export const confirmPaymentSchema = z.object({
  billId: z.coerce.number().int("رقم الفاتورة غير صالح.").positive("رقم الفاتورة غير صالح."),
  receivedAmount: z.coerce
    .number()
    .positive("المبلغ النقدي المستلم يجب أن يكون أكبر من 0."),
  notes: z.string().trim().max(300, "الملاحظات لا تتجاوز 300 حرف.").optional(),
});

export const rejectPaymentSchema = z.object({
  billId: z.coerce.number().int("رقم الفاتورة غير صالح.").positive("رقم الفاتورة غير صالح."),
  reason: z
    .string()
    .trim()
    .min(2, "يرجى كتابة سبب رفض الدفع.")
    .max(300, "سبب الرفض لا يتجاوز 300 حرف."),
});

export const updateSettingsSchema = z.object({
  workspaceName: z
    .string()
    .trim()
    .min(2, "اسم مساحة العمل يجب أن يكون حرفين على الأقل.")
    .max(160, "اسم مساحة العمل طويل جدا.")
    .optional(),
  defaultHourlyRate: z.coerce
    .number()
    .positive("سعر الساعة يجب أن يكون أكبر من 0 ج.م.")
    .max(10000, "سعر الساعة يتجاوز الحد المسموح به.")
    .optional(),
});
