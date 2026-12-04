"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  DownloadSimple,
  CurrencyCircleDollar,
  Clock,
  Receipt,
  ShoppingBag,
} from "@phosphor-icons/react";
import { apiFetch } from "@/lib/api-client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency, formatDurationMinutes } from "@/lib/utils";

interface ReportPayload {
  rangeDays: number;
  kpis: {
    totalRevenue: number;
    totalSessionRevenue: number;
    totalOrdersRevenue: number;
    todayRevenue: number;
    totalTables: number;
    availableTables: number;
    occupiedTables: number;
    avgDurationMinutes: number;
    confirmedBillsCount: number;
  };
  sessionCounts: {
    pending: number;
    active: number;
    completed: number;
    rejected: number;
  };
  orderCounts: {
    pending: number;
    preparing: number;
    ready: number;
    delivered: number;
    cancelled: number;
  };
  revenueTrend: {
    date: string;
    sessionRevenue: number;
    ordersRevenue: number;
    totalRevenue: number;
    billsCount: number;
  }[];
  topProducts: {
    productId: number;
    name: string;
    category: string;
    quantitySold: number;
    revenue: number;
  }[];
}

const RANGES = [
  { days: 7, label: "7 أيام" },
  { days: 14, label: "14 يوم" },
  { days: 30, label: "30 يوم" },
  { days: 90, label: "90 يوم" },
] as const;

export default function AdminReportsPage() {
  const [days, setDays] = useState<number>(14);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "reports", days],
    queryFn: () => apiFetch<ReportPayload>(`/api/reports/summary?days=${days}`),
  });

  function exportCsv() {
    if (!data) return;
    const rows = [
      ["التاريخ", "إيراد الجلسات (ج.م)", "إيراد الطلبات (ج.م)", "الإجمالي (ج.م)", "عدد الفواتير المؤكدة"],
      ...data.revenueTrend.map((r) => [
        r.date,
        r.sessionRevenue.toFixed(2),
        r.ordersRevenue.toFixed(2),
        r.totalRevenue.toFixed(2),
        String(r.billsCount),
      ]),
    ];
    const bom = "\uFEFF";
    const csv = bom + rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `swms-report-${days}d.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            التقارير والإحصائيات التشغيلية
          </h1>
          <p className="text-sm text-muted-foreground">
            ملخصات الجلسات والأوردرات والإيرادات النقدية المؤكدة وأكثر المنتجات مبيعا.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-border bg-card p-1">
            {RANGES.map((r) => (
              <button
                key={r.days}
                type="button"
                onClick={() => setDays(r.days)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  days === r.days
                    ? "bg-primary text-on-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={exportCsv}
            disabled={!data}
          >
            <DownloadSimple size={15} weight="regular" aria-hidden="true" />
            <span>تصدير CSV</span>
          </Button>
        </div>
      </div>

      {isLoading || !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground">
                    إجمالي الإيراد المؤكد
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                    {formatCurrency(data.kpis.totalRevenue)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {data.kpis.confirmedBillsCount} فاتورة كاش مؤكدة
                  </p>
                </div>
                <CurrencyCircleDollar size={24} weight="regular" aria-hidden="true" className="text-primary" />
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground">
                    توزيع الإيراد (وقت / طلبات)
                  </p>
                  <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                    {formatCurrency(data.kpis.totalSessionRevenue)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5 font-mono tabular-nums">
                    الطلبات: {formatCurrency(data.kpis.totalOrdersRevenue)}
                  </p>
                </div>
                <Receipt size={24} weight="regular" aria-hidden="true" className="text-primary" />
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground">
                    متوسط مدة الجلسة
                  </p>
                  <p className="mt-1 text-2xl font-bold">
                    {formatDurationMinutes(data.kpis.avgDurationMinutes)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {data.sessionCounts.completed} مكتملة / {data.sessionCounts.rejected} مرفوضة
                  </p>
                </div>
                <Clock size={24} weight="regular" aria-hidden="true" className="text-accent" />
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground">
                    الأوردرات المسلمة
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                    {data.orderCounts.delivered}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {data.orderCounts.cancelled} ملغاة (مستبعدة)
                  </p>
                </div>
                <ShoppingBag size={24} weight="regular" aria-hidden="true" className="text-primary" />
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>تطور الإيراد اليومي ({days} يوما)</CardTitle>
                <CardDescription>
                  مقارنة إيراد ساعات الجلسات (خط متصل) بإيراد الطلبات (ذهبي عنبري متقطع).
                </CardDescription>
              </CardHeader>
              <CardContent className="h-72" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.revenueTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                      tickFormatter={(v) => String(v).slice(5)}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--color-card)",
                        borderColor: "var(--color-border)",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Area
                      type="monotone"
                      dataKey="sessionRevenue"
                      name="إيراد الجلسات (ج.م)"
                      stroke="var(--color-primary)"
                      fill="var(--color-primary)"
                      fillOpacity={0.18}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="ordersRevenue"
                      name="إيراد الطلبات (ج.م)"
                      stroke="var(--color-accent)"
                      strokeDasharray="5 4"
                      fill="var(--color-accent)"
                      fillOpacity={0.15}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>المنتجات الأعلى إيرادا</CardTitle>
                <CardDescription>
                  إيراد الطلبات غير الملغاة خلال آخر {days} يوما.
                </CardDescription>
              </CardHeader>
              <CardContent className="h-72" dir="ltr">
                {data.topProducts.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                    لا توجد مبيعات منتجات مسجلة في هذه الفترة بعد.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.topProducts} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                      />
                      <YAxis
                        dataKey="name"
                        type="category"
                        width={95}
                        tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--color-card)",
                          borderColor: "var(--color-border)",
                          borderRadius: "8px",
                          fontSize: "12px",
                        }}
                      />
                      <Bar
                        dataKey="revenue"
                        name="الإيراد (ج.م)"
                        fill="var(--color-primary)"
                        radius={[0, 6, 6, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>جدول تفصيلي لمبيعات المنتجات</CardTitle>
              <CardDescription>
                ملخص جدولي مطابق للرسم البياني للأصناف الأعلى مبيعا.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {data.topProducts.length === 0 ? (
                <p className="px-5 pb-5 text-sm text-muted-foreground">
                  لا توجد بيانات مبيعات مسجلة حتى الآن.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>المنتج</TableHead>
                      <TableHead>القسم</TableHead>
                      <TableHead className="text-left">الكمية المباعة</TableHead>
                      <TableHead className="text-left">الإيراد (ج.م)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.topProducts.map((p) => (
                      <TableRow key={p.productId}>
                        <TableCell className="font-semibold">{p.name}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {p.category}
                        </TableCell>
                        <TableCell className="text-left font-mono tabular-nums">
                          {p.quantitySold}
                        </TableCell>
                        <TableCell className="text-left font-mono font-semibold tabular-nums">
                          {formatCurrency(p.revenue)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
