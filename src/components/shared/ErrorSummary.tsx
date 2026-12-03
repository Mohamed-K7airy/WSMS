"use client";

import { useEffect, useRef } from "react";
import { WarningCircle } from "@phosphor-icons/react";

export interface ErrorSummaryItem {
  field?: string;
  message: string;
}

export function ErrorSummary({
  title = "يرجى مراجعة الملاحظات التالية",
  errors,
}: {
  title?: string;
  errors: ErrorSummaryItem[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (errors.length > 0) {
      containerRef.current?.focus();
    }
  }, [errors]);

  if (errors.length === 0) return null;

  return (
    <div
      ref={containerRef}
      role="alert"
      tabIndex={-1}
      aria-labelledby="form-error-summary-title"
      style={{
        backgroundColor: "var(--status-danger-bg)",
        color: "var(--status-danger-fg)",
        borderColor: "var(--status-danger-border)",
      }}
      className="rounded-xl border p-4 text-sm focus:outline-none focus:ring-2 focus:ring-destructive"
    >
      <div className="flex items-start gap-2.5">
        <WarningCircle
          size={20}
          weight="regular"
          aria-hidden="true"
          className="mt-0.5 shrink-0"
        />
        <div className="space-y-1">
          <h2 id="form-error-summary-title" className="font-semibold">
            {title}
          </h2>
          <ul className="list-disc pr-4 space-y-0.5">
            {errors.map((err, idx) => (
              <li key={`${err.field ?? "err"}-${idx}`}>
                {err.field ? (
                  <a
                    href={`#${err.field}`}
                    className="underline underline-offset-2 hover:opacity-80"
                  >
                    {err.message}
                  </a>
                ) : (
                  <span>{err.message}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
