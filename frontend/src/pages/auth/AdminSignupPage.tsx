import React, { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, ShieldCheck } from "lucide-react";
import { apiRequest } from "@/src/api/client";
import { useCms } from "@/src/context/CmsContext";
import { ADMIN_DEPARTMENTS, type AdminDepartment } from "@/src/types/cms";
import { Button } from "@/src/components/ui/Button";
import { StatusTag } from "@/src/components/ui/Badge";
import { PasswordInput } from "@/src/components/ui/PasswordInput";
import { ThemeToggle } from "@/src/components/ui/ThemeToggle";

const LEDGER_GRID_BG =
  "bg-[#16233F] bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:40px_40px]";

interface InvitePreview {
  code: string;
  department: AdminDepartment;
  designation: string;
  status: "Active" | "Used" | "Revoked" | "Expired";
  expiresAt: string;
  hasBoundEmail: boolean;
}

/** Department Office Staff Registration (Approval Request or 1-Time Invite Redemption) */
export function AdminSignupPage() {
  const { state, signupAdmin, setAuthScreen, pushToast } = useCms();

  // ── Registration Form State ─────────────────────────────────────────────────────
  const [mode, setMode] = useState<"approval-request" | "one-time-invite">("approval-request");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [department, setDepartment] = useState<AdminDepartment>("Admission Office");
  const [inviteCode, setInviteCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [invitePreview, setInvitePreview] = useState<InvitePreview | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  // ── Debounced 1-Time Invite Verification ────────────────────────────────────────
  useEffect(() => {
    const clean = inviteCode.trim().toUpperCase();
    if (mode !== "one-time-invite" || clean.length < 4) {
      setInvitePreview(null);
      return;
    }

    const timer = window.setTimeout(() => {
      apiRequest<InvitePreview>(`/api/auth/invite-preview?code=${encodeURIComponent(clean)}`)
        .then((res) => setInvitePreview(res))
        .catch(() => setInvitePreview(null));
    }, 250);

    return () => window.clearTimeout(timer);
  }, [inviteCode, mode]);

  const strengthScore =
    (password.length >= 6 ? 1 : 0) +
    (/[A-Z]/.test(password) || /\d/.test(password) ? 1 : 0) +
    (password.length >= 10 || /[^A-Za-z0-9]/.test(password) ? 1 : 0);

  // ── Submit Registration ─────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !phone.trim() || !employeeId.trim() || !password) {
      pushToast("error", "Incomplete form", "Fill in Name, Employee ID, Email, Phone, and Password.");
      return;
    }
    if (password !== confirmPassword) {
      pushToast("error", "Password mismatch", "Password and Confirm Password must match.");
      return;
    }
    if (!agreed) {
      pushToast("error", "Confirmation required", "Confirm that you are authorized office personnel.");
      return;
    }
    if (mode === "one-time-invite" && !inviteCode.trim()) {
      pushToast("error", "Invite code required", "Enter the 1-time invite code provided by Super Admin.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await signupAdmin({
        mode,
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        employeeId: employeeId.trim(),
        designation: `${department} Officer`,
        department,
        inviteCode: mode === "one-time-invite" ? inviteCode.trim().toUpperCase() : undefined,
        password,
      });

      if (res.ok && res.outcome === "pending" && res.referenceId) {
        setSubmittedRef(res.referenceId);
      }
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
            <div className="index-tab !text-[#E9CE8E]">Department Admin Registration</div>
            <h1 className="font-display text-[32px] sm:text-[40px] font-bold text-white leading-[1.12] mt-3">
              Department office registration.
            </h1>
            <div className="w-9 h-[2px] bg-[#D6A844] mt-3.5" />
            <p className="text-[14.5px] text-[#CBD5E1] mt-4 leading-relaxed max-w-md">
              Register with your{" "}
              <span className="font-mono text-[#E9CE8E]">
                {state.requireOfficialEmail ? "@college.edu" : "personal or @college.edu"}
              </span>{" "}
              email and verify your Employee ID for department access.
            </p>
          </div>

          <div className="pt-5 border-t border-[#25375D] flex items-center gap-8">
            <div>
              <div className="font-display text-[20px] font-bold text-white leading-none">Super</div>
              <div className="text-[12px] font-semibold text-[#CBD5E1] mt-1">
                Admin Approval
              </div>
            </div>
            <div>
              <div className="font-display text-[20px] font-bold text-white leading-none">4 Depts</div>
              <div className="text-[12px] font-semibold text-[#CBD5E1] mt-1">
                Fixed Scopes
              </div>
            </div>
            <div>
              <div className="font-display text-[20px] font-bold text-white leading-none">Tracked</div>
              <div className="text-[12px] font-semibold text-[#CBD5E1] mt-1">
                Audit Trail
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

          <div className="w-full max-w-[440px] mx-auto my-auto px-6 py-6 sm:py-8 animate-view-enter">
            {submittedRef ? (
              <div className="p-6 rounded-[6px] border border-[#B6DEC7] dark:border-[#1E5338] bg-white dark:bg-[#111B2E] space-y-4 animate-modal-pop">
                <div className="w-11 h-11 rounded-full bg-[#E6F4EC] dark:bg-[#102E20] text-[#1D5E3A] dark:text-[#4ADE80] flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h2 className="font-display text-[22px] font-bold text-[#16233F] dark:text-[#F1F5F9]">
                  Request Submitted
                </h2>
                <p className="text-[14px] text-[#5B6478] dark:text-[#CBD5E1] leading-relaxed">
                  Reference <span className="font-mono font-semibold">{submittedRef}</span> is awaiting Super Admin approval. Once approved, sign in with <span className="font-semibold">{email}</span>.
                </p>
                <Button onClick={() => setAuthScreen("admin-login")}>
                  Return to Admin Sign In
                </Button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 p-1 rounded-[5px] border border-[#E2DBC8] dark:border-[#253452] bg-[#EBE5D5]/60 dark:bg-[#111B2E]">
                  <button
                    type="button"
                    onClick={() => setMode("approval-request")}
                    className={`py-2 px-2 rounded-[4px] text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      mode === "approval-request"
                        ? "bg-[#16233F] text-white dark:bg-[#253452]"
                        : "text-[#5B6478] dark:text-[#94A3B8] hover:text-[#16233F] dark:hover:text-[#F1F5F9]"
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Request Approval
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("one-time-invite")}
                    className={`py-2 px-2 rounded-[4px] text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      mode === "one-time-invite"
                        ? "bg-[#16233F] text-white dark:bg-[#253452]"
                        : "text-[#5B6478] dark:text-[#94A3B8] hover:text-[#16233F] dark:hover:text-[#F1F5F9]"
                    }`}
                  >
                    <KeyRound className="w-4 h-4" />
                    Use 1-Time Invite
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
                  {mode === "one-time-invite" && (
                    <div className="p-3 rounded-[4px] border border-[#E6D19C] dark:border-[#5C461B] bg-[#FAF2DE]/50 dark:bg-[#2B2210]/40 space-y-2">
                      <label className="block text-[13px] font-bold text-[#8A6216] dark:text-[#E9CE8E]">
                        1-Time Invite Code
                      </label>
                      <input
                        type="text"
                        value={inviteCode}
                        onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                        placeholder="e.g. DIC-INV-2026A"
                        className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] font-mono text-[13.5px]"
                      />
                      {invitePreview && (
                        <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                          <StatusTag
                            tone={
                              invitePreview.status === "Active"
                                ? "green"
                                : invitePreview.status === "Used"
                                ? "gold"
                                : "red"
                            }
                          >
                            {invitePreview.status}
                          </StatusTag>
                          <span className="font-medium">
                            {invitePreview.department} · {invitePreview.designation}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Habib Sarkar"
                        className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13.5px] focus:outline-none focus:border-[#B8892B]"
                      />
                    </div>
                    <div>
                      <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                        Employee ID
                      </label>
                      <input
                        type="text"
                        value={employeeId}
                        onChange={(e) => setEmployeeId(e.target.value)}
                        placeholder="e.g. EMP-2026-031"
                        className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13.5px] focus:outline-none focus:border-[#B8892B]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                        Email Address
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={
                          state.requireOfficialEmail
                            ? "e.g. name@college.edu"
                            : "e.g. name@gmail.com"
                        }
                        className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13.5px] focus:outline-none focus:border-[#B8892B]"
                      />
                    </div>
                    <div>
                      <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                        Phone Number
                      </label>
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="017xx-xxxxxx"
                        className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13.5px] focus:outline-none focus:border-[#B8892B]"
                      />
                    </div>
                  </div>

                  {mode === "approval-request" && (
                    <div>
                      <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                        Office Department
                      </label>
                      <select
                        value={department}
                        onChange={(e) => setDepartment(e.target.value as AdminDepartment)}
                        className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13.5px] focus:outline-none focus:border-[#B8892B]"
                      >
                        {ADMIN_DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                        Password
                      </label>
                      <PasswordInput
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="6+ characters"
                        className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13.5px] focus:outline-none focus:border-[#B8892B]"
                      />
                    </div>
                    <div>
                      <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                        Confirm Password
                      </label>
                      <PasswordInput
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13.5px] focus:outline-none focus:border-[#B8892B]"
                      />
                    </div>
                  </div>

                  {/* Password Strength Meter */}
                  <div className="flex items-center gap-2">
                    <div className="flex-1 grid grid-cols-3 gap-1.5">
                      {[1, 2, 3].map((step) => (
                        <div
                          key={step}
                          className={`h-1 rounded-full ${
                            strengthScore >= step
                              ? strengthScore === 3
                                ? "bg-[#2E7D4F]"
                                : strengthScore === 2
                                ? "bg-[#B8892B]"
                                : "bg-[#A6402A]"
                              : "bg-[#DFD8C6] dark:bg-[#253452]"
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[12px] font-medium text-[#475569] dark:text-[#CBD5E1] shrink-0">
                      {strengthScore === 0
                        ? "Enter 6+ characters"
                        : strengthScore === 1
                        ? "Weak"
                        : strengthScore === 2
                        ? "Good"
                        : "Strong"}
                    </span>
                  </div>

                  <label className="flex items-start gap-2 text-[12.5px] text-[#475569] dark:text-[#CBD5E1] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={agreed}
                      onChange={(e) => setAgreed(e.target.checked)}
                      className="mt-0.5 rounded border-[#DFD8C6]"
                    />
                    <span>I confirm I am authorized college office personnel.</span>
                  </label>

                  <Button type="submit" loading={submitting} className="w-full py-2.5">
                    {submitting
                      ? "Processing..."
                      : mode === "one-time-invite"
                      ? "Redeem Invite & Activate Account"
                      : "Submit Request for Super Admin Approval"}
                  </Button>
                </form>

                <div className="mt-4 text-center space-y-1.5 text-[13px]">
                  <p className="text-[#475569] dark:text-[#CBD5E1]">
                    Already approved or have an account?{" "}
                    <button
                      type="button"
                      onClick={() => setAuthScreen("admin-login")}
                      className="font-semibold text-[#B8892B] dark:text-[#E9CE8E] hover:underline cursor-pointer"
                    >
                      Sign in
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
              </>
            )}
          </div>

          <footer className="bg-[#16233F] border-t border-[#25375D] px-6 py-3.5 text-center text-[12px] text-[#E2E8F0]">
            © {new Date().getFullYear()} {state.settings.institutionName} · Smart CMS · EIIN {state.settings.eiin}
          </footer>
        </section>
      </div>
    </div>
  );
}
