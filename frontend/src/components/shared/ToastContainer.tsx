import React from "react";
import { CheckCircle2, Info, AlertCircle, X } from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import { cn } from "@/src/lib/utils";

export function ToastContainer() {
  const { toasts, dismissToast } = useCms();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2 w-[340px] max-w-[calc(100vw-2rem)] no-print">
      {toasts.map((t) => {
        const toneClass =
          t.tone === "success"
            ? "border-[#2E7D4F]/40 bg-[#F4FBF7] text-[#16233F] dark:bg-[#10281D] dark:border-[#1E5338] dark:text-[#F1F5F9]"
            : t.tone === "error"
            ? "border-[#A6402A]/40 bg-[#FDF5F3] text-[#16233F] dark:bg-[#2B1412] dark:border-[#6B261C] dark:text-[#F1F5F9]"
            : "border-[#B8892B]/40 bg-[#FBF9F4] text-[#16233F] dark:bg-[#17233A] dark:border-[#5C461B] dark:text-[#F1F5F9]";

        const Icon =
          t.tone === "success" ? CheckCircle2 : t.tone === "error" ? AlertCircle : Info;
        const iconColor =
          t.tone === "success"
            ? "text-[#2E7D4F] dark:text-[#4ADE80]"
            : t.tone === "error"
            ? "text-[#A6402A] dark:text-[#FCA5A5]"
            : "text-[#B8892B] dark:text-[#E9CE8E]";

        return (
          <div
            key={t.id}
            className={cn(
              "rounded-[5px] border px-3.5 py-2.5 shadow-lg flex items-start gap-2.5 transition-all animate-toast-in",
              toneClass
            )}
          >
            <Icon className={cn("w-4.5 h-4.5 shrink-0 mt-0.5", iconColor)} />
            <div className="flex-1 min-w-0">
              <div className="text-[13.5px] font-semibold leading-snug">{t.title}</div>
              {t.description && (
                <div className="text-[12.5px] text-[#5B6478] dark:text-[#CBD5E1] mt-0.5 leading-snug">
                  {t.description}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="p-0.5 text-[#8C95A8] hover:text-[#16233F] dark:hover:text-[#F1F5F9] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
