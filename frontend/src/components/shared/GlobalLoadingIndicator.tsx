import React, { useEffect, useState } from "react";
import { Spinner } from "@heroui/react";
import { useCms } from "@/src/context/CmsContext";

/**
 * GlobalLoadingIndicator
 * ----------------------
 * Displays a crisp top shimmer progress bar immediately when any server request
 * is in flight, plus a calm floating "Loading from server..." indicator if the
 * server or network takes longer than 300ms (with a helpful message after 3s).
 */
export function GlobalLoadingIndicator() {
  const { pendingRequests, isBootstrapping } = useCms();
  const isBusy = pendingRequests > 0 || isBootstrapping;

  const [showFloatingPill, setShowFloatingPill] = useState(false);
  const [isSlowWait, setIsSlowWait] = useState(false);

  useEffect(() => {
    if (!isBusy) {
      setShowFloatingPill(false);
      setIsSlowWait(false);
      return;
    }

    const showTimer = window.setTimeout(() => {
      setShowFloatingPill(true);
    }, 280);

    const slowTimer = window.setTimeout(() => {
      setIsSlowWait(true);
    }, 3000);

    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(slowTimer);
    };
  }, [isBusy]);

  if (!isBusy) return null;

  return (
    <>
      {/* Sleek top indeterminate progress bar */}
      <div
        aria-hidden="true"
        className="fixed top-0 inset-x-0 z-[100] h-[3px] overflow-hidden bg-[#E2DBC8]/40 dark:bg-[#1E2C47]/60 pointer-events-none no-print"
      >
        <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-[#B8892B] via-[#E9CE8E] to-[#B8892B] animate-progress-shimmer" />
      </div>

      {/* Floating non-blocking server loading pill for slower responses */}
      {showFloatingPill && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 z-[75] max-w-[calc(100vw-2rem)] rounded-[6px] border border-[#DFD8C6] dark:border-[#2E426D] bg-[#FBF9F4]/95 dark:bg-[#111B2E]/95 backdrop-blur-md px-3.5 py-2 shadow-lg flex items-center gap-2.5 text-[12.5px] font-medium text-[#16233F] dark:text-[#F1F5F9] animate-toast-in pointer-events-none no-print"
        >
          <Spinner size="sm" color="current" className="w-4 h-4 text-[#B8892B] dark:text-[#E9CE8E] shrink-0" />
          <span>
            {isSlowWait
              ? "Server is taking a bit longer, please wait..."
              : isBootstrapping
                ? "Loading college portal..."
                : "Syncing with server..."}
          </span>
        </div>
      )}
    </>
  );
}
