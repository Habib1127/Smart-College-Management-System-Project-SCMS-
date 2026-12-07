import React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Spinner } from "@heroui/react";
import { cn } from "@/src/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 rounded-[4px] border font-semibold transition-all duration-150 ease-out active:scale-[0.98] hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8892B]/50 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed disabled:active:scale-100",
  {
    variants: {
      variant: {
        primary:
          "bg-[#16233F] text-[#F5F1E7] border-[#16233F] hover:bg-[#1E3156] dark:bg-[#253452] dark:border-[#344A73] dark:hover:bg-[#2E4166]",
        gold:
          "bg-[#B8892B] text-white border-[#B8892B] hover:bg-[#9E7422] dark:bg-[#D6A844] dark:text-[#0B1220] dark:border-[#D6A844] dark:hover:bg-[#E9CE8E]",
        success:
          "bg-[#2E7D4F] text-white border-[#2E7D4F] hover:bg-[#23633E] dark:bg-[#16A34A] dark:border-[#16A34A] dark:hover:bg-[#15803D]",
        ghost:
          "bg-white dark:bg-[#111B2E] text-[#16233F] dark:text-[#E2E8F0] border-[#E2DBC8] dark:border-[#253452] hover:bg-[#FAF7F0] dark:hover:bg-[#17233A] hover:border-[#D3C7AC] dark:hover:border-[#344A73]",
        danger:
          "bg-[#A6402A] text-white border-[#A6402A] hover:bg-[#8A3220] dark:bg-[#DC2626] dark:border-[#DC2626] dark:hover:bg-[#B91C1C]",
      },
      size: {
        sm: "px-3 py-1.5 text-[13px]",
        md: "px-4 py-2 text-[14px]",
        lg: "px-5 py-2.5 text-[15px]",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
  asChild?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  asChild = false,
  disabled,
  className,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      {...(!asChild ? { type, disabled: disabled || loading } : {})}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {loading && <Spinner size="sm" color="current" className="w-3.5 h-3.5 shrink-0" />}
      {children}
    </Comp>
  );
}
