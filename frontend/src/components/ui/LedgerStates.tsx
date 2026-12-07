import React from "react";
import { Inbox } from "lucide-react";

export function EmptyState({
  title,
  description,
  icon,
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="py-10 px-4 text-center border border-dashed border-[#E2DBC8] dark:border-[#253452] rounded-[4px] bg-[#FAF8F3] dark:bg-[#0E1729]">
      <div className="w-10 h-10 rounded-full bg-white dark:bg-[#17233A] border border-[#E2DBC8] dark:border-[#253452] mx-auto flex items-center justify-center text-[#8C95A8] mb-2.5">
        {icon || <Inbox className="w-4.5 h-4.5" />}
      </div>
      <div className="font-display text-[15px] font-semibold text-[#16233F] dark:text-[#F1F5F9]">
        {title}
      </div>
      {description && (
        <p className="text-[13px] text-[#5B6478] dark:text-[#94A3B8] mt-1 max-w-sm mx-auto">
          {description}
        </p>
      )}
    </div>
  );
}

export function LedgerSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2.5 animate-pulse p-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-9 rounded-[3px] bg-[#ECE7D9] dark:bg-[#17233A]" />
      ))}
    </div>
  );
}
