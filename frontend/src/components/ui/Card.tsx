import React from "react";
import { cn } from "@/src/lib/utils";

/** Base paper-ledger container card */
export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "bg-white dark:bg-[#111B2E] border border-[#E2DBC8] dark:border-[#253452] rounded-[4px] shadow-[0_1px_2px_rgba(22,35,63,0.04)] transition-colors duration-200",
        className
      )}
    >
      {children}
    </div>
  );
}

/** Card top header bar */
export function CardHeader({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "px-5 py-3.5 border-b border-[#ECE7D9] dark:border-[#1E2C47] flex items-center justify-between gap-3",
        className
      )}
    >
      {children}
    </div>
  );
}

/** Prominent bold card heading (non-uppercase) */
export function CardTitle({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <h3
      className={cn(
        "font-display text-[19px] sm:text-[20px] font-bold tracking-[-0.01em] text-[#16233F] dark:text-[#F1F5F9]",
        className
      )}
    >
      {children}
    </h3>
  );
}

/** Card body padding wrapper */
export function CardContent({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={cn("p-5", className)}>{children}</div>;
}

/** Dashboard KPI summary card */
export function StatCard({
  label,
  value,
  sub,
  tag,
  accent = "navy",
}: {
  label: string;
  value: string | number;
  sub?: string;
  tag?: string;
  accent?: "navy" | "gold" | "green" | "red";
}) {
  const tagBg: Record<string, string> = {
    navy: "bg-[#16233F] text-[#E9CE8E] dark:bg-[#253452]",
    gold: "bg-[#B8892B] text-white dark:bg-[#D6A844] dark:text-[#0B1220]",
    green: "bg-[#2E7D4F] text-white dark:bg-[#16A34A]",
    red: "bg-[#A6402A] text-white dark:bg-[#DC2626]",
  };

  return (
    <Card className="p-4 sm:p-5 relative overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D4C7A9] dark:hover:border-[#344A73] hover:shadow-[0_6px_16px_rgba(22,35,63,0.07)] dark:hover:shadow-[0_6px_18px_rgba(0,0,0,0.32)]">
      {tag && (
        <span
          className={cn(
            "absolute top-0 right-4 px-2.5 py-0.5 rounded-b-[3px] text-[12px] font-bold",
            tagBg[accent]
          )}
        >
          {tag}
        </span>
      )}
      <div className="text-[14px] font-bold text-[#16233F] dark:text-[#CBD5E1]">{label}</div>
      <div className="font-display tabular-nums text-[28px] sm:text-[32px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1 leading-none">
        {value}
      </div>
      {sub && (
        <div className="mt-3 pt-2.5 border-t border-dashed border-[#E2DBC8] dark:border-[#253452] text-[13px] text-[#475569] dark:text-[#CBD5E1]">
          {sub}
        </div>
      )}
    </Card>
  );
}
