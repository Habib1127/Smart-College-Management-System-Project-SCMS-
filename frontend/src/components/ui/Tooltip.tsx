import React from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { cn } from "@/src/lib/utils";

export function Tooltip({
  label,
  side = "bottom",
  align = "center",
  className,
  children,
}: {
  label: string;
  side?: "bottom" | "top";
  align?: "center" | "right" | "left";
  className?: string;
  children: React.ReactNode;
}) {
  if (!label) return <>{children}</>;

  const radixAlign = align === "right" ? "end" : align === "left" ? "start" : "center";

  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>
        <span className={cn("inline-flex items-center", className)}>{children}</span>
      </TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          align={radixAlign}
          sideOffset={6}
          className={cn(
            "z-[90] px-2.5 py-1 rounded-[4px] text-[12.5px] font-medium whitespace-nowrap shadow-lg select-none",
            "bg-[#16233F] text-[#F5F1E7] border border-[#32456F]",
            "dark:bg-[#E9CE8E] dark:text-[#0B1220] dark:border-[#D6A844]",
            "animate-modal-pop"
          )}
        >
          {label}
          <TooltipPrimitive.Arrow className="fill-[#16233F] dark:fill-[#E9CE8E]" />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}
