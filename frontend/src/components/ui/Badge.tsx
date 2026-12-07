import React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/src/lib/utils";

export type BadgeTone = "green" | "gold" | "red" | "navy" | "slate";

export const statusTagVariants = cva(
  "inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] border text-[12px] font-semibold whitespace-nowrap",
  {
    variants: {
      tone: {
        green:
          "bg-[#E6F4EC] text-[#1D5E3A] border-[#B6DEC7] dark:bg-[#102E20] dark:text-[#4ADE80] dark:border-[#1E5338]",
        gold:
          "bg-[#FAF2DE] text-[#8A6216] border-[#E6D19C] dark:bg-[#2B2210] dark:text-[#E9CE8E] dark:border-[#5C461B]",
        red:
          "bg-[#FBEAE6] text-[#9E321D] border-[#ECC1B7] dark:bg-[#2F1512] dark:text-[#FCA5A5] dark:border-[#6B261C]",
        navy:
          "bg-[#EAEFF7] text-[#16233F] border-[#C7D3E6] dark:bg-[#192847] dark:text-[#CBD5E1] dark:border-[#2E4575]",
        slate:
          "bg-[#F2EFE7] text-[#5B6478] border-[#DFD8C6] dark:bg-[#17233A] dark:text-[#94A3B8] dark:border-[#253452]",
      },
    },
    defaultVariants: {
      tone: "slate",
    },
  }
);

export interface StatusTagProps extends VariantProps<typeof statusTagVariants> {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}

export function StatusTag({ tone = "slate", className, children }: StatusTagProps) {
  return <span className={cn(statusTagVariants({ tone }), className)}>{children}</span>;
}
