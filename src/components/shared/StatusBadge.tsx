"use client";

import {
  CheckCircle,
  Clock,
  CookingPot,
  BellRinging,
  XCircle,
  Prohibit,
  Desk,
  CurrencyCircleDollar,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

export type DomainStatus =
  | "AVAILABLE"
  | "OCCUPIED"
  | "PENDING"
  | "ACTIVE"
  | "COMPLETED"
  | "REJECTED"
  | "PREPARING"
  | "READY"
  | "DELIVERED"
  | "CANCELLED"
  | "CONFIRMED";

type Tone = "success" | "warning" | "info" | "danger";

const STATUS_META: Record<
  DomainStatus,
  {
    label: string;
    tone: Tone;
    icon: React.ComponentType<{
      size?: number;
      weight?: "regular" | "fill";
      "aria-hidden"?: boolean;
    }>;
  }
> = {
  AVAILABLE: { label: "متاحة", tone: "success", icon: CheckCircle },
  ACTIVE: { label: "نشطة", tone: "success", icon: CheckCircle },
  DELIVERED: { label: "تم التسليم", tone: "success", icon: CheckCircle },
  CONFIRMED: { label: "مؤكد", tone: "success", icon: CurrencyCircleDollar },
  COMPLETED: { label: "مكتملة", tone: "info", icon: CheckCircle },
  OCCUPIED: { label: "مشغولة", tone: "info", icon: Desk },
  READY: { label: "جاهز للتسليم", tone: "info", icon: BellRinging },
  PENDING: { label: "قيد الانتظار", tone: "warning", icon: Clock },
  PREPARING: { label: "جاري التحضير", tone: "warning", icon: CookingPot },
  REJECTED: { label: "مرفوض", tone: "danger", icon: XCircle },
  CANCELLED: { label: "ملغي", tone: "danger", icon: Prohibit },
};

const TONE_STYLES: Record<Tone, React.CSSProperties> = {
  success: {
    backgroundColor: "var(--status-success-bg)",
    color: "var(--status-success-fg)",
    borderColor: "var(--status-success-border)",
  },
  warning: {
    backgroundColor: "var(--status-warning-bg)",
    color: "var(--status-warning-fg)",
    borderColor: "var(--status-warning-border)",
  },
  info: {
    backgroundColor: "var(--status-info-bg)",
    color: "var(--status-info-fg)",
    borderColor: "var(--status-info-border)",
  },
  danger: {
    backgroundColor: "var(--status-danger-bg)",
    color: "var(--status-danger-fg)",
    borderColor: "var(--status-danger-border)",
  },
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const key = status.toUpperCase() as DomainStatus;
  const meta = STATUS_META[key] ?? {
    label: status,
    tone: "info" as Tone,
    icon: Clock,
  };
  const Icon = meta.icon;

  return (
    <span
      style={TONE_STYLES[meta.tone]}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        className
      )}
    >
      <Icon size={14} weight="regular" aria-hidden={true} />
      <span>{meta.label}</span>
    </span>
  );
}
