import React, { useEffect, useState } from "react";
import { BookOpen, GraduationCap, Loader2, ShieldCheck } from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import { useTimeGreeting } from "@/src/lib/utils";
import { Button } from "@/src/components/ui/Button";
import { Dialog } from "@/src/components/ui/Dialog";
import { PasswordInput } from "@/src/components/ui/PasswordInput";
import { ThemeToggle } from "@/src/components/ui/ThemeToggle";

const LEDGER_GRID_BG =
  "bg-[#16233F] bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:40px_40px]";

/** Primary sign-in portal for Teachers and Students (includes stealth Admin keyboard/EIIN entry) */
export function LoginPage() {
  const { state, loginMember, setAuthScreen, pushToast, isBootstrapping } = useCms();
  const greeting = useTimeGreeting();

  // ── Login Form & Modal State ────────────────────────────────────────────────────
  const [role, setRole] = useState<"teacher" | "student">("teacher");
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [keepSignedIn, setKeepSignedIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");

  // ── Stealth Keyboard Shortcut (Ctrl/Cmd + Shift + A -> Admin Login) ────────────
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        setAuthScreen("admin-login");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setAuthScreen]);

  // ── Form Submission Handler ─────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId.trim() || !password) {
      pushToast("error", "Missing credentials", "Enter your User ID / Email and password.");
      return;
    }
    setSubmitting(true);
    try {
      await loginMember(role, userId.trim(), password, keepSignedIn);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F1E7] dark:bg-[#0B1220] text-[#1C2333] dark:text-[#F1F5F9]">
      <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[1.06fr_1fr]">
        {/* Left Navy Grid Showcase Panel */}
        <section
          className={`${LEDGER_GRID_BG} text-[#F5F1E7] px-6 sm:px-10 lg:px-12 py-8 lg:py-10 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#25375D]`}
        >
          {/* Top Brand Bar */}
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
            <button
              type="button"
              onClick={() => setAuthScreen("admin-login")}
              tabIndex={-1}
              className="px-2.5 py-1 rounded-[4px] border border-[#2E426D] bg-[#1A2B4C]/70 font-mono text-[12px] text-[#E2E8F0] shrink-0 cursor-default select-none focus:outline-none"
            >
              EIIN {state.settings.eiin}
            </button>
          </div>

          {/* Center Hero & Role Desks */}
          <div className="my-auto py-8 max-w-lg">
            <div className="index-tab !text-[#E9CE8E]">
              Academic Session {state.settings.academicSession}
            </div>
            <h1 className="font-display text-[32px] sm:text-[40px] font-bold text-white leading-[1.12] mt-3">
              One calm ledger for every desk in the college.
            </h1>
            <div className="w-9 h-[2px] bg-[#D6A844] mt-3.5" />
            <p className="text-[14.5px] text-[#CBD5E1] mt-4 leading-relaxed max-w-md">
              Uniting daily attendance, GPA 5.00 results, fee records, and campus notices in one portal.
            </p>

            <div className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-[5px] bg-[#1C2C4E]/80 border border-[#2C406B] p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D6A844]/60 hover:bg-[#213359]/90">
                <BookOpen className="w-4 h-4 text-[#E9CE8E]" />
                <div className="text-[14px] font-bold text-white mt-2">Teacher Desk</div>
                <p className="text-[12.5px] text-[#CBD5E1] mt-0.5 leading-snug">
                  Attendance, marks & tasks
                </p>
              </div>
              <div className="rounded-[5px] bg-[#1C2C4E]/80 border border-[#2C406B] p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D6A844]/60 hover:bg-[#213359]/90">
                <GraduationCap className="w-4 h-4 text-[#E9CE8E]" />
                <div className="text-[14px] font-bold text-white mt-2">Student Portal</div>
                <p className="text-[12.5px] text-[#CBD5E1] mt-0.5 leading-snug">
                  Results, routine & fees
                </p>
              </div>
              <div className="rounded-[5px] bg-[#1C2C4E]/80 border border-[#2C406B] p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D6A844]/60 hover:bg-[#213359]/90">
                <ShieldCheck className="w-4 h-4 text-[#E9CE8E]" />
                <div className="text-[14px] font-bold text-white mt-2">Admin Office</div>
                <p className="text-[12.5px] text-[#CBD5E1] mt-0.5 leading-snug">
                  Admissions, fees & control
                </p>
              </div>
            </div>
          </div>

          {/* Bottom Metrics + Address */}
          <div className="pt-5 border-t border-[#25375D] flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-center gap-7">
              <div>
                <div className="font-display text-[22px] font-bold text-white leading-none">03</div>
                <div className="text-[12px] font-semibold text-[#CBD5E1] mt-1">
                  Role Portals
                </div>
              </div>
              <div>
                <div className="font-display text-[22px] font-bold text-white leading-none">5.00</div>
                <div className="text-[12px] font-semibold text-[#CBD5E1] mt-1">
                  NCTB GPA Scale
                </div>
              </div>
              <div>
                <div className="font-display text-[22px] font-bold text-white leading-none">&lt;2s</div>
                <div className="text-[12px] font-semibold text-[#CBD5E1] mt-1">
                  Fast Lookup
                </div>
              </div>
            </div>
            <div className="text-[12px] text-[#CBD5E1]">
              {state.settings.address}
            </div>
          </div>
        </section>

        {/* Right Cream Sign-In Column */}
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
            <h1 className="font-display text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9]">
              {greeting}
            </h1>
            <p className="text-[14px] text-[#475569] dark:text-[#CBD5E1] mt-0.5">
              Sign in to continue.
            </p>

            {/* Role Toggle */}
            <div className="grid grid-cols-2 p-1 mt-5 rounded-[5px] border border-[#E2DBC8] dark:border-[#253452] bg-white dark:bg-[#111B2E]">
              <button
                type="button"
                onClick={() => setRole("teacher")}
                className={`py-2 rounded-[4px] text-[13.5px] font-semibold transition-colors cursor-pointer ${
                  role === "teacher"
                    ? "bg-[#16233F] text-white dark:bg-[#253452]"
                    : "text-[#5B6478] dark:text-[#94A3B8] hover:text-[#16233F] dark:hover:text-[#F1F5F9]"
                }`}
              >
                Teacher
              </button>
              <button
                type="button"
                onClick={() => setRole("student")}
                className={`py-2 rounded-[4px] text-[13.5px] font-semibold transition-colors cursor-pointer ${
                  role === "student"
                    ? "bg-[#16233F] text-white dark:bg-[#253452]"
                    : "text-[#5B6478] dark:text-[#94A3B8] hover:text-[#16233F] dark:hover:text-[#F1F5F9]"
                }`}
              >
                Student
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                   Login ID or Email {role === "student" ? "/ Roll" : ""}
                </label>
                <input
                  type="text"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder={role === "teacher" ? "e.g. rahman or rahman@college.edu" : "e.g. STU-22014 or 014"}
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
                  placeholder="Enter your password"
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
                {submitting ? "Verifying..." : "Sign in"}
              </Button>
            </form>

            <p className="mt-5 pt-4 border-t border-[#E2DBC8] dark:border-[#253452] text-center text-[13px] text-[#475569] dark:text-[#CBD5E1]">
              Need an account? Contact the college admin office.
            </p>
          </div>

          {/* Navy-Matched Footer Bar with Stealth Admin Entry */}
          <footer className="bg-[#16233F] border-t border-[#25375D] px-6 py-3.5 text-center text-[12px] text-[#E2E8F0]">
            <span>
              © {new Date().getFullYear()} {state.settings.institutionName} · Smart CMS ·{" "}
              <button
                type="button"
                onClick={() => setAuthScreen("admin-login")}
                tabIndex={-1}
                className="cursor-default select-none bg-transparent border-0 p-0 text-[12px] text-[#E2E8F0] focus:outline-none"
              >
                EIIN {state.settings.eiin}
              </button>
            </span>
          </footer>
        </section>
      </div>

      {/* Password Recovery Info Dialog */}
      <Dialog open={forgotOpen} onClose={() => setForgotOpen(false)} title="Password Reset Assistance" maxWidth="max-w-md">
        <p className="text-[13.5px] text-[#5B6478] dark:text-[#CBD5E1] leading-relaxed">
          Enter your institutional User ID or email. The Registrar or Super Admin can reset credentials from the college office.
        </p>
        <input
          type="text"
          value={forgotEmail}
          onChange={(e) => setForgotEmail(e.target.value)}
          placeholder="e.g. rahman, rahman@college.edu, or STU-22014"
          className="mt-3 w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
        />
        <div className="flex justify-end gap-2 mt-4">
          <Button variant="ghost" size="sm" onClick={() => setForgotOpen(false)}>
            Close
          </Button>
          <Button
            size="sm"
            onClick={() => {
              pushToast(
                "info",
                "Reset request logged",
                "Please contact the Academic Office if you need a password reset."
              );
              setForgotOpen(false);
            }}
          >
            Notify Office
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
