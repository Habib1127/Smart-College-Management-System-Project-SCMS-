import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Tooltip } from "@/src/components/ui/Tooltip";
import { cn } from "@/src/lib/utils";

export interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  wrapperClassName?: string;
}

export function PasswordInput({
  className,
  wrapperClassName,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className={cn("relative", wrapperClassName)}>
      <input
        type={visible ? "text" : "password"}
        className={cn(className, "pr-10")}
        {...props}
      />
      <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center">
        <Tooltip
          label={visible ? "Hide password" : "Show password"}
          side="top"
          align="right"
        >
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Hide password" : "Show password"}
            className="p-1 rounded-[3px] text-[#8C95A8] hover:text-[#16233F] dark:text-[#94A3B8] dark:hover:text-[#E9CE8E] transition-colors cursor-pointer"
          >
            {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </Tooltip>
      </div>
    </div>
  );
}
