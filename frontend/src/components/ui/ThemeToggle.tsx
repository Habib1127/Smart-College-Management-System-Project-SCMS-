import React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/src/context/ThemeContext";
import { Tooltip } from "@/src/components/ui/Tooltip";
import { cn } from "@/src/lib/utils";

export function ThemeToggle({
  align = "center",
  className,
}: {
  align?: "center" | "right" | "left";
  className?: string;
}) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <Tooltip label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"} side="bottom" align={align}>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
        className={cn(
          "w-9 h-9 rounded-[4px] border border-[#E2DBC8] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[#16233F] dark:text-[#E9CE8E] flex items-center justify-center hover:border-[#B8892B] dark:hover:border-[#D6A844] transition-colors cursor-pointer",
          className
        )}
      >
        {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>
    </Tooltip>
  );
}
