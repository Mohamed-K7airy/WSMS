import * as React from "react";
import { cn } from "@/lib/utils";

export interface BrandLogoProps {
  /** Icon badge size preset */
  size?: "sm" | "md" | "lg";
  /** Show the text lockup next to the mark */
  showText?: boolean;
  /** Primary title next to the logo mark */
  title?: string;
  /** Short title shown on very narrow screens when compactOnMobile is true */
  mobileTitle?: string;
  /** Optional secondary subtitle under the title */
  subtitle?: string;
  /** Additional className for the outer wrapper */
  className?: string;
}

const SIZE_MAP = {
  sm: "h-8 w-8",
  md: "h-8 w-8 sm:h-9 sm:w-9",
  lg: "h-12 w-12",
} as const;

/**
 * Custom geometric brand emblem for SWMS:
 * Sleek obsidian charcoal tile combining a crisp QR finder square,
 * luminous amber-gold live-session beacon, and an architectural workspace desk.
 */
export function BrandMark({
  className,
  size = "md",
}: {
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const gradientId = React.useId();

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      aria-hidden="true"
      className={cn(SIZE_MAP[size], "shrink-0 drop-shadow-xs", className)}
    >
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#27272A" />
          <stop offset="55%" stopColor="#18181B" />
          <stop offset="100%" stopColor="#09090B" />
        </linearGradient>
      </defs>

      {/* Architectural obsidian rounded tile */}
      <rect x="2" y="2" width="44" height="44" rx="12" fill={`url(#${gradientId})`} />
      <rect
        x="3"
        y="3"
        width="42"
        height="42"
        rx="11"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.18"
        strokeWidth="1"
      />

      {/* Top-left QR finder square */}
      <rect
        x="11"
        y="11"
        width="11"
        height="11"
        rx="2.6"
        fill="none"
        stroke="#FAFAFA"
        strokeWidth="2.4"
      />
      <rect x="14.75" y="14.75" width="3.5" height="3.5" rx="0.9" fill="#FAFAFA" />

      {/* Top-right luminous amber-gold live-session beacon */}
      <rect x="26" y="11" width="11" height="11" rx="3" fill="#F59E0B" />
      <rect x="29.75" y="14.75" width="3.5" height="3.5" rx="0.9" fill="#09090B" />

      {/* Bottom architectural workspace desk */}
      <rect x="11" y="26.5" width="26" height="3.2" rx="1.6" fill="#FAFAFA" />
      <rect x="13.5" y="29" width="3" height="8" rx="1.5" fill="#FAFAFA" />
      <rect x="31.5" y="29" width="3" height="8" rx="1.5" fill="#FAFAFA" />
      <rect
        x="20.5"
        y="32.2"
        width="7"
        height="2.6"
        rx="1.3"
        fill="#FAFAFA"
        fillOpacity="0.45"
      />
    </svg>
  );
}

export function BrandLogo({
  size = "md",
  showText = true,
  title = "نظام إدارة مساحة العمل",
  mobileTitle = "SWMS",
  subtitle,
  className,
}: BrandLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2 sm:gap-2.5 min-w-0", className)}>
      <BrandMark size={size} />
      {showText && (
        <span className="flex flex-col min-w-0">
          <span className="font-display text-sm sm:text-lg font-bold leading-tight tracking-tight text-foreground whitespace-nowrap">
            {mobileTitle && mobileTitle !== title ? (
              <>
                <span className="max-[359px]:hidden sm:hidden">{mobileTitle}</span>
                <span className="hidden sm:inline">{title}</span>
              </>
            ) : (
              title
            )}
          </span>
          {subtitle && (
            <span className="text-[11px] font-medium text-muted-foreground leading-tight mt-0.5 truncate">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
