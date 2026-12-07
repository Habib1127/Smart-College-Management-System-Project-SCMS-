import React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";

export function DetailDrawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 flex justify-end bg-[#0B1220]/50 backdrop-blur-[1px] animate-backdrop-fade">
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="w-full max-w-md bg-[#FBF9F4] dark:bg-[#111B2E] border-l border-[#E2DBC8] dark:border-[#253452] h-full flex flex-col shadow-2xl animate-drawer-slide outline-none"
          >
            <div className="px-5 py-4 border-b border-[#ECE7D9] dark:border-[#1E2C47] flex items-start justify-between gap-3">
              <div>
                <DialogPrimitive.Title className="font-display text-[18px] font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                  {title}
                </DialogPrimitive.Title>
                {subtitle && (
                  <DialogPrimitive.Description className="font-mono text-[12px] text-[#5B6478] dark:text-[#94A3B8] mt-0.5">
                    {subtitle}
                  </DialogPrimitive.Description>
                )}
              </div>
              <DialogPrimitive.Close asChild>
                <button
                  type="button"
                  aria-label="Close drawer"
                  className="p-1.5 rounded-[4px] text-[#5B6478] hover:text-[#16233F] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </DialogPrimitive.Close>
            </div>
            <div className="p-5 overflow-y-auto flex-1">{children}</div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Overlay>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
