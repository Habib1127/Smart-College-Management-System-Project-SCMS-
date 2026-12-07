import React, { useState } from "react";
import { Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import { useTimeGreeting } from "@/src/lib/utils";
import { Button } from "@/src/components/ui/Button";
import { Dialog } from "@/src/components/ui/Dialog";
import { PasswordInput } from "@/src/components/ui/PasswordInput";
import { ThemeToggle } from "@/src/components/ui/ThemeToggle";

const LEDGER_GRID_BG =
  "bg-[#16233F] bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:40px_40px]";

/** Administrator & Super Admin Sign-In Portal */
export function AdminLoginPage() {
  const { state, loginAdmin, setAuthScreen, pushToast, isBootstrapping } = useCms();
  const greeting = useTimeGreeting();

  // ── Admin Login Form State ──────────────────────────────────────────────────────
  const [adminId, setAdminId] = useState("");
  const [password, setPassword] = useState("");
  const [keepSignedIn, setKeepSignedIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  // ── Authenticate Admin Account ──────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminId.trim() || !password) {
      pushToast("error", "Missing credentials", "Enter your Admin ID / Email and password.");
      return;
    }
    setSubmitting(true);
    try {
      await loginAdmin(adminId.trim(), password, keepSignedIn);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F1E7] dark:bg-[#0B1220] text-[#1C2333] dark:text-[#F1F5F9]">
      <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[1.06fr_1fr]">
        {/* Left Navy Grid Panel */}
        <section
          className={`${LEDGER_GRID_BG} text-[#F5F1E7] px-6 sm:px-10 lg:px-12 py-8 lg:py-10 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#25375D]`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="auth-seal">DIC</div>
              <div className="min-w-0">
                <h2 className="font-display text-[18px] font-bold text-white leading-tight truncate">
                  {state.settings.institutionName}
                </h2>
                <p className="text-[12.5px] font-medium text-[#CBD5E1] mt-0.5 truncate">
                  Smart College Management System
                </p>
              </div>
            </div>
            <div className="px-2.5 py-1 rounded-[4px] border border-[#2E426D] bg-[#1A2B4C]/70 font-mono text-[12px] text-[#E2E8F0] shrink-0">
              EIIN {state.settings.eiin}
            </div>
          </div>

          <div className="my-auto py-8 max-w-lg">
            <div className="index-tab !text-[#E9CE8E]">Office & Administration</div>
            <h1 className="font-display text-[34px] sm:text-[42px] font-bold text-white leading-[1.12] mt-3">
              The registrar&apos;s desk.
            </h1>
            <div className="w-9 h-[2px] bg-[#D6A844] mt-3.5" />
            <p className="text-[14.5px] text-[#CBD5E1] mt-4 leading-relaxed max-w-md">
              Dedicated office portal for admissions, fees, results, notices, and staff permissions.
            </p>
          </div>

          <div className="pt-5 border-t border-[#25375D] flex items-center gap-8">
            <div>
              <div className="font-display text-[20px] font-bold text-white leading-none">Full</div>
              <div className="text-[12px] font-semibold text-[#CBD5E1] mt-1">
                Control
              </div>
            </div>
            <div>
              <div className="font-display text-[20px] font-bold text-white leading-none">Scoped</div>
              <div className="text-[12px] font-semibold text-[#CBD5E1] mt-1">
                Dept Access
              </div>
            </div>
            <div>
              <div className="font-display text-[20px] font-bold text-white leading-none">Tracked</div>
              <div className="text-[12px] font-semibold text-[#CBD5E1] mt-1">
                Activity Log
              </div>
            </div>
          </div>
        </section>

        {/* Right Cream Form Column */}
        <section className="flex flex-col justify-between min-h-[540px] lg:min-h-screen">
          {/* Non-sticky top bar holding Dark Mode Toggle */}
          <div className="flex justify-end px-6 pt-4">
            <ThemeToggle align="right" />
          </div>

          <div className="w-full max-w-[390px] mx-auto my-auto px-6 py-6 sm:py-8 animate-view-enter">
            {isBootstrapping && (
              <div className="mb-3 inline-flex items-center gap-2 px-2.5 py-1 rounded-[4px] border border-[#E6D19C] dark:border-[#5C461B] bg-[#FAF2DE] dark:bg-[#2B2210] text-[12px] font-medium text-[#8A6216] dark:text-[#E9CE8E]">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>Connecting to server...</span>
              </div>
            )}
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[4px] border border-[#ECC1B7] dark:border-[#6B261C] bg-[#FBEAE6] dark:bg-[#2F1512] text-[#9E321D] dark:text-[#FCA5A5] font-mono text-[12px] font-bold">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Administrator Only</span>
            </span>

            <h1 className="font-display text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-3">
              {greeting}, Admin
            </h1>
            <p className="text-[14px] text-[#475569] dark:text-[#CBD5E1] mt-0.5">
              Sign in with your office account.
            </p>

            {state.emergencyLockdown && (
              <div className="mt-4 p-3 rounded-[4px] border border-[#ECC1B7] bg-[#FBEAE6] text-[#9E321D] dark:bg-[#2F1512] dark:border-[#6B261C] dark:text-[#FCA5A5] text-[12.5px] flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Emergency Lockdown active. Super Admin access only.</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                  Login ID or Email
                </label>
                <input
                  type="text"
                  value={adminId}
                  onChange={(e) => setAdminId(e.target.value)}
                  placeholder="e.g. adm-2026-102, accounts@college.edu, or EMP-..."
                  className="w-full px-3.5 py-2.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[14px] focus:outline-none focus:border-[#B8892B]"
                />
              </div>

              <div>
                <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                  Password
                </label>
                <PasswordInput
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full px-3.5 py-2.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[14px] focus:outline-none focus:border-[#B8892B]"
                />
              </div>

              <div className="flex items-center justify-between gap-2 text-[12.5px]">
                <label className="flex items-center gap-2 text-[#5B6478] dark:text-[#CBD5E1] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={keepSignedIn}
                    onChange={(e) => setKeepSignedIn(e.target.checked)}
                    className="rounded border-[#DFD8C6]"
                  />
                  Keep me signed in
                </label>
                <button
                  type="button"
                  onClick={() => setForgotOpen(true)}
                  className="font-medium text-[#B8892B] dark:text-[#E9CE8E] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              <Button type="submit" loading={submitting} className="w-full py-2.5">
                {submitting ? "Authenticating..." : "Sign in"}
              </Button>
            </form>

            <div className="mt-5 pt-4 border-t border-[#E2DBC8] dark:border-[#253452] text-center space-y-2 text-[13px]">
              <p className="text-[#475569] dark:text-[#CBD5E1]">
                New office staff?{" "}
                <button
                  type="button"
                  onClick={() => setAuthScreen("admin-signup")}
                  className="font-semibold text-[#B8892B] dark:text-[#E9CE8E] hover:underline cursor-pointer"
                >
                  Request an admin account
                </button>
              </p>
              <p>
                <button
                  type="button"
                  onClick={() => setAuthScreen("login")}
                  className="text-[#475569] dark:text-[#CBD5E1] hover:text-[#16233F] dark:hover:text-[#F1F5F9] cursor-pointer"
                >
                  ← Not an admin? Student / Teacher sign in
                </button>
              </p>
            </div>
          </div>

          <footer className="bg-[#16233F] border-t border-[#25375D] px-6 py-3.5 text-center text-[12px] text-[#E2E8F0]">
            © {new Date().getFullYear()} {state.settings.institutionName} · Smart CMS · EIIN {state.settings.eiin}
          </footer>
        </section>
      </div>

      {/* Password Assistance Modal */}
      <Dialog open={forgotOpen} onClose={() => setForgotOpen(false)} title="Admin Password Reset" maxWidth="max-w-md">
        <p className="text-[13.5px] text-[#5B6478] dark:text-[#CBD5E1] leading-relaxed">
          Department admins can ask the Super Admin to reset credentials from Governance. Super Admin credentials can be updated in Settings or via CLI.
        </p>
        <div className="flex justify-end mt-4">
          <Button size="sm" onClick={() => setForgotOpen(false)}>
            Got it
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
