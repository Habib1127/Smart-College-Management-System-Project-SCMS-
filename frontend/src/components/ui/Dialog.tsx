import React, { useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AlertTriangle, X } from "lucide-react";
import { Button } from "@/src/components/ui/Button";
import { cn } from "@/src/lib/utils";

export function Dialog({
  open,
  onClose,
  title,
  maxWidth = "max-w-lg",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  maxWidth?: string;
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
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1220]/60 backdrop-blur-[2px] animate-backdrop-fade">
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className={cn(
              "w-full bg-[#FBF9F4] dark:bg-[#111B2E] border border-[#E2DBC8] dark:border-[#253452] rounded-[6px] shadow-2xl overflow-hidden animate-modal-pop outline-none",
              maxWidth
            )}
          >
            <div className="px-5 py-3.5 border-b border-[#ECE7D9] dark:border-[#1E2C47] flex items-center justify-between gap-3">
              <DialogPrimitive.Title className="font-display text-[17px] font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                {title}
              </DialogPrimitive.Title>
              <DialogPrimitive.Close asChild>
                <button
                  type="button"
                  aria-label="Close modal"
                  className="p-1 rounded-[4px] text-[#5B6478] hover:text-[#16233F] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </DialogPrimitive.Close>
            </div>
            <div className="p-5 max-h-[80vh] overflow-y-auto">{children}</div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Overlay>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Confirm",
  tone = "danger",
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: string;
  confirmLabel?: string;
  tone?: "danger" | "gold" | "primary";
}) {
  const [confirming, setConfirming] = useState(false);

  return (
    <Dialog open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "w-9 h-9 rounded-full flex items-center justify-center shrink-0 border",
            tone === "danger"
              ? "bg-[#FBEAE6] text-[#A6402A] border-[#ECC1B7] dark:bg-[#2F1512] dark:text-[#FCA5A5] dark:border-[#6B261C]"
              : "bg-[#FAF2DE] text-[#8A6216] border-[#E6D19C] dark:bg-[#2B2210] dark:text-[#E9CE8E] dark:border-[#5C461B]"
          )}
        >
          <AlertTriangle className="w-4.5 h-4.5" />
        </div>
        <p className="text-[14.5px] text-[#5B6478] dark:text-[#CBD5E1] leading-relaxed">{message}</p>
      </div>
      <div className="flex justify-end gap-2 mt-5 pt-3 border-t border-[#ECE7D9] dark:border-[#1E2C47]">
        <Button variant="ghost" size="sm" disabled={confirming} onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant={tone === "danger" ? "danger" : tone === "gold" ? "gold" : "primary"}
          size="sm"
          loading={confirming}
          onClick={async () => {
            setConfirming(true);
            try {
              await onConfirm();
              onClose();
            } finally {
              setConfirming(false);
            }
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
