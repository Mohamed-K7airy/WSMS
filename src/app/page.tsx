import Link from "next/link";
import {
  QrCode,
  Timer,
  Coffee,
  Receipt,
  ShieldCheck,
  ArrowLeft,
  Desk,
} from "@phosphor-icons/react/dist/ssr";
import { getAuthUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

export default async function HomePage() {
  const user = await getAuthUser();

  const features = [
    {
      icon: QrCode,
      title: "تسجيل الدخول للطاولة عبر QR",
      description:
        "لكل طاولة رمز QR فريد. امسح الرمز للتحقق الفوري من توفر الطاولة وإرسال طلب بدء الجلسة في ثوان.",
    },
    {
      icon: Timer,
      title: "احتساب نسبي دقيق للوقت",
      description:
        "يبدأ العداد فور موافقة مسؤول مساحة العمل ويتم الحساب بالدقيقة دون أي تقريب لأعلى إلى ساعة كاملة.",
    },
    {
      icon: Coffee,
      title: "قائمة طلبات ومتابعة مباشرة",
      description:
        "اطلب المشروبات والمأكولات من مكانك، وتابع حالة التحضير لحظيا، مع إمكانية الإلغاء قبل بدء التحضير.",
    },
    {
      icon: Receipt,
      title: "فاتورة شفافة ودفع نقدي موثق",
      description:
        "راقب فاتورتك الجارية في أي لحظة. تجمع الفاتورة النهائية تكلفة الجلسة والطلبات المسلمة بتأكيد كاش من الأدمن.",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border glass-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-on-primary">
              <Desk size={20} weight="regular" aria-hidden="true" />
            </span>
            <span className="font-display text-base sm:text-lg font-bold tracking-tight whitespace-nowrap">
              <span className="sm:hidden">SWMS</span>
              <span className="hidden sm:inline">نظام إدارة مساحة العمل</span>
            </span>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <ThemeToggle />
            {user ? (
              <Button asChild size="sm">
                <Link href={user.role === "ADMIN" ? "/admin" : "/portal"}>
                  <span>
                    {user.role === "ADMIN" ? "لوحة تحكم الأدمن" : "بوابة العميل"}
                  </span>
                  <ArrowLeft size={16} weight="regular" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="outline" size="sm">
                  <Link href="/login">تسجيل الدخول</Link>
                </Button>
                <Button asChild variant="accent" size="sm">
                  <Link href="/register">إنشاء حساب</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-muted-foreground">
                <ShieldCheck size={16} weight="regular" aria-hidden="true" className="text-primary" />
                <span>نظام إدارة مساحة العمل الذكية</span>
              </div>

              <h1 className="font-display text-3xl font-bold leading-snug tracking-tight sm:text-5xl text-foreground">
                إدارة احترافية لجلسات العمل والطلبات والفوترة في منصة واحدة.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                استبدل الحسابات اليدوية والانتظار بنظام مركزي يعتمد على مسح رموز QR للطاولات،
                ومتابعة فورية للطلبات بالتنبيهات الصوتية، وتسعير نسبي دقيق بالدقيقة، وتأكيد دفع نقدي موثق.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {user ? (
                  <Button asChild size="lg" variant="accent">
                    <Link href={user.role === "ADMIN" ? "/admin" : "/portal"}>
                      <span>
                        فتح {user.role === "ADMIN" ? "لوحة تحكم الأدمن" : "بوابة العميل"}
                      </span>
                      <ArrowLeft size={18} weight="regular" aria-hidden="true" />
                    </Link>
                  </Button>
                ) : (
                  <>
                    <Button asChild size="lg" variant="accent">
                      <Link href="/register">
                        <span>إنشاء حساب عميل جديد</span>
                        <ArrowLeft size={18} weight="regular" aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button asChild size="lg" variant="outline">
                      <Link href="/login">تسجيل الدخول</Link>
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div className="lg:col-span-5">
              <Card className="border-border bg-card shadow-lg">
                <CardContent className="p-6 space-y-5">
                  <div className="flex items-center justify-between border-b border-border pb-4">
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground">
                        معادلة الاحتساب المباشر
                      </p>
                      <h2 className="mt-1 text-base font-bold">
                        تسعير نسبي وشفاف تماما
                      </h2>
                    </div>
                    <span className="rounded-lg bg-muted px-3 py-1 font-mono text-xs font-semibold text-foreground">
                      ج.م / ساعة
                    </span>
                  </div>

                  <div className="space-y-3 rounded-xl bg-muted/60 p-4 text-xs sm:text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">تكلفة الجلسة</span>
                      <span className="font-semibold">سعر الساعة × (الدقائق / 60)</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">تكلفة الطلبات</span>
                      <span className="font-semibold">الطلبات المسلمة فقط</span>
                    </div>
                    <div className="border-t border-border pt-2.5 flex items-center justify-between text-primary">
                      <span className="font-semibold">الفاتورة النهائية</span>
                      <span className="font-bold">تكلفة الجلسة + الطلبات</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg border border-border p-3">
                      <p className="text-muted-foreground">طريقة الدفع</p>
                      <p className="mt-1 font-semibold text-foreground">نقدي فقط (بتأكيد الأدمن)</p>
                    </div>
                    <div className="rounded-lg border border-border p-3">
                      <p className="text-muted-foreground">إلغاء الطلبات</p>
                      <p className="mt-1 font-semibold text-foreground">متاح قبل بدء التحضير</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        <section className="border-t border-border bg-muted/30 py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-8 max-w-2xl">
              <h2 className="font-display text-2xl font-bold tracking-tight">
                مصمم خصيصا لتشغيل مساحات العمل بكفاءة
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                كل خطوة في النظام تضمن التوافق الكامل بين حالة الطاولة، الجلسات النشطة، طلبات المطبخ، وتأكيد الحساب.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((feat) => {
                const Icon = feat.icon;
                return (
                  <Card key={feat.title} className="transition-colors duration-200 hover:border-primary/40">
                    <CardContent className="p-5 space-y-3">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon size={20} weight="regular" aria-hidden="true" />
                      </span>
                      <h3 className="text-base font-bold">{feat.title}</h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {feat.description}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <p>نظام إدارة مساحة العمل الذكية (SWMS) • جميع الحقوق محفوظة</p>
          <p>منصة مركزية للأدمن والعملاء</p>
        </div>
      </footer>
    </div>
  );
}
