/**
 * Global College Management State & API Actions Context
 * Provides live MongoDB-backed state, active session auth, RBAC permission checks, and portal mutations.
 */
import React, { createContext, useContext, useEffect, useState } from "react";
import { INITIAL_CMS_STATE, type CmsState } from "@/src/data/seedData";
import { apiRequest, ApiError, setAuthToken, subscribePendingRequests } from "@/src/api/client";
import { authClient } from "@/src/api/authClient";
import { getTimeGreeting } from "@/src/lib/utils";
import type {
  AcademicCalendarEvent,
  AdminAccount,
  AdminDepartment,
  AdminInviteToken,
  AdminPermissionKey,
  AdmissionApplicant,
  ApplicantDocumentsChecklist,
  Assignment,
  AttendanceRecord,
  AuthUser,
  ClassSection,
  ExamScheduleItem,
  ExamSeatPlan,
  FeeHead,
  FinanceEntry,
  InstitutionSettings,
  Notice,
  PaymentMethod,
  RoutineSlot,
  SalaryRecord,
  Student,
  StudentMarkEntry,
  StudentPermissionKey,
  StudyMaterial,
  SubjectItem,
  Teacher,
  TeacherPermissionKey,
  UserRole,
} from "@/src/types/cms";

export type AuthScreen = "login" | "admin-login" | "admin-signup";

export interface ToastMessage {
  id: string;
  tone: "success" | "error" | "info";
  title: string;
  description?: string;
}

export interface SampleInviteHint {
  code: string;
  department: AdminDepartment;
  designation: string;
  expiresAt: string;
}

interface CmsContextValue {
  state: CmsState;
  currentUser: AuthUser | null;
  authScreen: AuthScreen;
  setAuthScreen: (screen: AuthScreen) => void;
  toasts: ToastMessage[];
  pushToast: (tone: ToastMessage["tone"], title: string, description?: string) => void;
  dismissToast: (id: string) => void;
  sampleInviteHint: SampleInviteHint | null;
  pendingRequests: number;
  isBootstrapping: boolean;

  // Auth actions
  loginMember: (role: "teacher" | "student", userId: string, password: string, keepSignedIn: boolean) => Promise<boolean>;
  loginAdmin: (adminId: string, password: string, keepSignedIn: boolean) => Promise<boolean>;
  signupAdmin: (data: {
    mode: "approval-request" | "one-time-invite";
    fullName: string;
    email: string;
    phone: string;
    employeeId: string;
    designation?: string;
    department: AdminDepartment;
    inviteCode?: string;
    password: string;
  }) => Promise<{ ok: boolean; outcome?: "pending" | "activated"; referenceId?: string }>;
  logout: () => Promise<void>;
  changePassword: (currentPass: string, newPass: string) => Promise<boolean>;
  updateMyProfile: (payload: {
    fullName?: string;
    phone?: string;
    email?: string;
    officeRoom?: string;
    officeHours?: string;
    emergencyContact?: string;
    address?: string;
    qualification?: string;
    bio?: string;
  }) => Promise<boolean>;

  // Live Super Admin & Permission Resolvers
  isSuperAdmin: boolean;
  activeAdminAccount: AdminAccount | null;
  hasAdminPermission: (key: AdminPermissionKey) => boolean;

  // Super Admin Command governance actions
  generateAdminInvite: (payload: {
    designation: string;
    department: AdminDepartment;
    boundEmail?: string;
    expiryHours: number;
  }) => Promise<AdminInviteToken | null>;
  revokeAdminInvite: (inviteId: string) => Promise<void>;
  approveAdminRequest: (
    requestId: string,
    assignedDepartment?: AdminDepartment,
    customAdminId?: string
  ) => Promise<void>;
  rejectAdminRequest: (requestId: string, reason?: string) => Promise<void>;
  registerStaffDirect: (payload: {
    fullName: string;
    adminId: string;
    email?: string;
    employeeId?: string;
    phone: string;
    designation?: string;
    department: AdminDepartment | "Super Admin";
    password: string;
  }) => Promise<boolean>;
  updateAdminIdentity: (
    id: string,
    payload: { adminId: string; email?: string; employeeId?: string }
  ) => Promise<boolean>;
  updateAdminDepartment: (adminId: string, department: AdminDepartment) => Promise<void>;
  toggleAdminPermission: (adminId: string, permissionKey: AdminPermissionKey) => Promise<void>;
  resetAdminPermissionsToPreset: (adminId: string) => Promise<void>;
  bulkUpdateAdminDepartmentPermissions: (department: AdminDepartment, permissions: AdminPermissionKey[]) => Promise<void>;
  toggleAdminStatus: (adminId: string) => Promise<void>;
  toggleEmergencyLockdown: () => Promise<void>;
  toggleRequireOfficialEmail: () => Promise<void>;
  addSuperAdmin: (payload: {
    fullName: string;
    customAdminId?: string;
    email?: string;
    phone: string;
    password: string;
  }) => Promise<boolean>;
  promoteOrDemoteSuperAdmin: (adminId: string, demoteToDept?: AdminDepartment) => Promise<void>;

  // Academic structure
  addDepartment: (name: string, gpaScale: number) => Promise<void>;
  deleteDepartment: (id: string) => Promise<void>;
  addSubjectToDepartment: (deptId: string, subject: Omit<SubjectItem, "id">) => Promise<void>;
  updateSubjectTeacher: (
    deptId: string,
    subjectId: string,
    assignedTeacherId: string,
    assignedTeacherName?: string
  ) => Promise<void>;
  removeSubjectFromDepartment: (deptId: string, subjectId: string) => Promise<void>;
  addClassSection: (cls: Omit<ClassSection, "id">) => Promise<void>;
  updateClassSection: (id: string, patch: Partial<ClassSection>) => Promise<void>;
  deleteClassSection: (id: string) => Promise<void>;

  // Teacher & Student onboarding
  createTeacher: (
    data: Omit<Teacher, "id" | "teacherCode" | "assignedClasses" | "cvSummary" | "qualification" | "joinedDate"> & {
      teacherCode?: string;
      assignedClasses?: string[];
      portalPermissions?: TeacherPermissionKey[];
      cvSummary?: string;
      qualification?: string;
      specialization?: string;
      experience?: string;
      officeHours?: string;
      officeRoom?: string;
    }
  ) => Promise<void>;
  createStudent: (data: Omit<Student, "id" | "status" | "admissionDate" | "bloodGroup" | "dob" | "address" | "guardianName" | "sscGpa" | "prevAcademicRecord">) => Promise<void>;
  updateStudent: (id: string, patch: Partial<Student>) => Promise<void>;
  promoteStudents: (payload: {
    studentIds?: string[];
    fromClassSection?: string;
    toClassSection: string;
    toDepartment?: string;
  }) => Promise<void>;
  bulkUpdateStudentPermissions: (portalPermissions: StudentPermissionKey[], scope: "ALL" | string) => Promise<void>;
  deleteStudent: (id: string) => Promise<void>;
  updateTeacher: (id: string, patch: Partial<Teacher>) => Promise<void>;
  bulkUpdateTeacherPermissions: (portalPermissions: TeacherPermissionKey[], scope: "ALL" | string) => Promise<void>;
  deleteTeacher: (id: string) => Promise<void>;
  addApplicant: (data: Omit<AdmissionApplicant, "id" | "status">) => Promise<boolean>;
  admitApplicant: (applicantId: string, classSection?: string) => Promise<void>;
  updateApplicantDocuments: (
    applicantId: string,
    documents: ApplicantDocumentsChecklist,
    verificationNote?: string
  ) => Promise<void>;
  updateApplicantStatus: (
    applicantId: string,
    status: "New" | "Under Review" | "Accepted" | "Rejected" | "Pending" | "Waitlisted",
    assignedSection?: string
  ) => Promise<void>;
  deleteApplicant: (applicantId: string) => Promise<void>;

  // Attendance & Admin Oversight
  saveAttendance: (record: Omit<AttendanceRecord, "id"> & { id?: string }) => Promise<void>;
  updateAttendanceThreshold: (threshold: number) => Promise<void>;
  toggleAttendanceLock: (date: string, classSection: string) => Promise<void>;
  grantAttendanceCondonation: (studentId: string, reason: string) => Promise<void>;
  revokeAttendanceCondonation: (studentId: string) => Promise<void>;
  sendAttendanceWarning: (studentId: string) => Promise<void>;

  // Fees
  addFeeHead: (head: Omit<FeeHead, "id">) => Promise<void>;
  updateFeeHead: (id: string, patch: Partial<FeeHead>) => Promise<void>;
  deleteFeeHead: (id: string) => Promise<void>;
  assignFeeDue: (payload: {
    studentId?: string;
    classSection?: string;
    feeHead: string;
    category?: "Fee" | "Fine";
    amount: number;
    since?: string;
  }) => Promise<void>;
  collectFeePayment: (payload: {
    studentId: string;
    feeHead: string;
    amount: number;
    method: PaymentMethod;
    note?: string;
    dueId?: string;
    payAllDues?: boolean;
  }) => Promise<string>;
  waiveFeeDue: (dueId: string, payload: { waiveAmount?: number; reason?: string }) => Promise<void>;
  deleteFeeDue: (dueId: string) => Promise<void>;
  sendFeeReminder: (studentId: string) => Promise<void>;

  // Accounts: Salary & Income-Expense Ledger
  addSalaryRecord: (payload: {
    staffId?: string;
    staffName: string;
    staffRole: "Teacher" | "Staff";
    designation: string;
    month: string;
    baseSalary: number;
    allowance: number;
    deduction: number;
    note?: string;
  }) => Promise<void>;
  generateMonthlySalaries: (month: string) => Promise<void>;
  paySalaryRecord: (id: string, paymentMethod: PaymentMethod) => Promise<void>;
  deleteSalaryRecord: (id: string) => Promise<void>;
  addFinanceEntry: (payload: Omit<FinanceEntry, "id" | "recordedBy">) => Promise<void>;
  deleteFinanceEntry: (id: string) => Promise<void>;

  // Routine & Exams
  addRoutineSlot: (slot: Omit<RoutineSlot, "id">) => Promise<void>;
  updateRoutineSlot: (id: string, patch: Partial<RoutineSlot>) => Promise<void>;
  deleteRoutineSlot: (id: string) => Promise<void>;
  addExamSchedule: (exam: Omit<ExamScheduleItem, "id">) => Promise<void>;
  updateExamSchedule: (id: string, patch: Partial<ExamScheduleItem>) => Promise<void>;
  deleteExamSchedule: (id: string) => Promise<void>;

  // Exam Control: Seat Plan & Invigilators
  addSeatPlan: (plan: Omit<ExamSeatPlan, "id">) => Promise<void>;
  updateSeatPlan: (id: string, patch: Partial<ExamSeatPlan>) => Promise<void>;
  deleteSeatPlan: (id: string) => Promise<void>;

  // Academic & Holiday Calendar
  addCalendarEvent: (ev: Omit<AcademicCalendarEvent, "id">) => Promise<void>;
  updateCalendarEvent: (id: string, patch: Partial<AcademicCalendarEvent>) => Promise<void>;
  deleteCalendarEvent: (id: string) => Promise<void>;

  // Study Materials
  addStudyMaterial: (data: Omit<StudyMaterial, "id" | "createdAt">) => Promise<void>;
  deleteStudyMaterial: (id: string) => Promise<void>;

  // Marks & Results
  upsertMarkEntry: (entry: Omit<StudentMarkEntry, "id">) => Promise<void>;
  submitMarksForFinalization: (examName: string, classSection: string, subject?: string, testTag?: string) => Promise<void>;
  verifyExamMarks: (examName: string, classSection: string, subject?: string, testTag?: string) => Promise<void>;
  publishExamResults: (examName: string, classSection: string, subject?: string, testTag?: string) => Promise<void>;
  returnMarksToDraft: (examName: string, classSection: string, subject?: string, testTag?: string) => Promise<void>;

  // Assignments
  createAssignment: (data: Omit<Assignment, "id" | "submissions" | "status">) => Promise<void>;
  updateAssignmentStatus: (id: string, status: "Active" | "Closed") => Promise<void>;
  deleteAssignment: (id: string) => Promise<void>;
  submitAssignment: (
    assignmentId: string,
    studentId: string,
    submission:
      | string
      | {
          fileName: string;
          submissionType?: "file" | "link" | "text";
          submissionUrl?: string;
          notes?: string;
          fileSizeLabel?: string;
        }
  ) => Promise<void>;
  gradeSubmission: (assignmentId: string, submissionId: string, marks: number, feedback: string) => Promise<void>;

  // Notices & Notifications
  publishNotice: (notice: Omit<Notice, "id" | "dateLabel" | "createdAt">) => Promise<void>;
  deleteNotice: (id: string) => Promise<void>;
  markAllNotificationsRead: (role: UserRole) => Promise<void>;

  // Settings
  updateSettings: (patch: Partial<InstitutionSettings>) => Promise<void>;
  resetDemoData: () => Promise<void>;
}

const CmsContext = createContext<CmsContextValue | null>(null);

const EMPTY_PUBLIC_STATE: CmsState = {
  ...INITIAL_CMS_STATE,
  admins: [],
  adminInvites: [],
  adminRequests: [],
  auditLogs: [],
  teachers: [],
  students: [],
  applicants: [],
  attendanceRecords: [],
  dues: [],
  payments: [],
  salaries: [],
  financeEntries: [],
  seatPlans: [],
  marks: [],
  assignments: [],
  studyMaterials: [],
  calendarEvents: [],
  notices: [],
  notifications: [],
};

export function CmsProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CmsState>(EMPTY_PUBLIC_STATE);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authScreen, setAuthScreen] = useState<AuthScreen>("login");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [sampleInviteHint, setSampleInviteHint] = useState<SampleInviteHint | null>(null);
  const [pendingRequests, setPendingRequests] = useState(0);
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  useEffect(() => subscribePendingRequests(setPendingRequests), []);

  const pushToast = (tone: ToastMessage["tone"], title: string, description?: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, tone, title, description }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const handleApiError = (err: unknown, fallbackTitle = "Operation failed") => {
    const msg = err instanceof ApiError ? err.message : err instanceof Error ? err.message : "Unexpected error";
    pushToast("error", fallbackTitle, msg);
  };

  // Load public institution settings & policy from backend MongoDB on mount
  useEffect(() => {
    apiRequest<{
      settings: InstitutionSettings;
      emergencyLockdown: boolean;
      requireOfficialEmail: boolean;
      attendancePolicyThreshold: number;
      sampleInviteHint: SampleInviteHint | null;
    }>("/api/public/bootstrap")
      .then((data) => {
        setSampleInviteHint(data.sampleInviteHint);
        setState((prev) => ({
          ...prev,
          settings: data.settings,
          emergencyLockdown: data.emergencyLockdown,
          requireOfficialEmail: data.requireOfficialEmail,
          attendancePolicyThreshold: data.attendancePolicyThreshold,
        }));
      })
      .catch(() => {
        // fallback silently if server is starting
      })
      .finally(() => {
        setIsBootstrapping(false);
      });
  }, []);

  // ─── AUTHENTICATION ACTIONS ──────────────────────────────────────────────────
  const loginMember: CmsContextValue["loginMember"] = async (role, userId, password, keepSignedIn) => {
    try {
      const res = await apiRequest<{ token: string; user: AuthUser; state: CmsState }>("/api/auth/login", {
        method: "POST",
        body: { role, userId, password, keepSignedIn },
      });
      setAuthToken(res.token);
      setCurrentUser(res.user);
      setState(res.state);
      pushToast(
        "success",
        `${getTimeGreeting()}, ${res.user.name}`,
        role === "teacher" ? "Teacher portal unlocked." : "Student portal ready."
      );
      return true;
    } catch (err) {
      handleApiError(err, role === "teacher" ? "Invalid teacher credentials" : "Invalid student credentials");
      return false;
    }
  };

  const loginAdmin: CmsContextValue["loginAdmin"] = async (adminId, password, keepSignedIn) => {
    try {
      const res = await apiRequest<{ token: string; user: AuthUser; state: CmsState }>("/api/auth/admin-login", {
        method: "POST",
        body: { adminId, password, keepSignedIn },
      });
      setAuthToken(res.token);
      setCurrentUser(res.user);
      setState(res.state);
      pushToast(
        "success",
        `${getTimeGreeting()}, ${res.user.name}`,
        res.user.isSuperAdmin ? "Control Panel unlocked." : `${res.user.adminDepartment} unlocked.`
      );
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.code === "PENDING_APPROVAL") {
        pushToast("info", "Approval pending", err.message);
      } else {
        handleApiError(err, "Administrator authentication failed");
      }
      return false;
    }
  };

  const signupAdmin: CmsContextValue["signupAdmin"] = async (data) => {
    try {
      const res = await apiRequest<{
        ok: boolean;
        outcome: "pending" | "activated";
        referenceId: string;
        token?: string;
        user?: AuthUser;
        state?: CmsState;
      }>("/api/auth/admin-signup", {
        method: "POST",
        body: data,
      });

      if (res.outcome === "pending") {
        pushToast(
          "success",
          "Access request submitted",
          `Request ${res.referenceId} queued for Super Admin review.`
        );
        return { ok: true, outcome: "pending", referenceId: res.referenceId };
      }

      if (res.token && res.user && res.state) {
        setAuthToken(res.token);
        setCurrentUser(res.user);
        setState(res.state);
        pushToast(
          "success",
          "Department account activated",
          `Invite redeemed. Your Admin ID is ${res.referenceId}.`
        );
      }
      return { ok: true, outcome: "activated", referenceId: res.referenceId };
    } catch (err) {
      handleApiError(err, "Registration failed");
      return { ok: false };
    }
  };

  const logout = async () => {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
      await authClient.signOut({}).catch(() => {});
    } catch {
      // ignore
    }
    setAuthToken(null);
    authClient.$store.notify("$sessionSignal");
    setCurrentUser(null);
    setState((prev) => ({
      ...EMPTY_PUBLIC_STATE,
      settings: prev.settings,
      emergencyLockdown: prev.emergencyLockdown,
      requireOfficialEmail: prev.requireOfficialEmail,
      attendancePolicyThreshold: prev.attendancePolicyThreshold,
    }));
    setAuthScreen("login");
  };

  const changePassword = async (currentPass: string, newPass: string): Promise<boolean> => {
    try {
      const res = await apiRequest<{ ok: boolean; state: CmsState }>("/api/auth/change-password", {
        method: "POST",
        body: { currentPass, newPass },
      });
      setState(res.state);
      pushToast("success", "Password updated", "Your new password is active immediately.");
      return true;
    } catch (err) {
      handleApiError(err, "Password update failed");
      return false;
    }
  };

  const updateMyProfile: CmsContextValue["updateMyProfile"] = async (payload) => {
    try {
      const res = await apiRequest<{ ok: boolean; state: CmsState }>("/api/auth/profile", {
        method: "PATCH",
        body: payload,
      });
      setState(res.state);
      if (payload.fullName) {
        setCurrentUser((prev) => (prev ? { ...prev, name: payload.fullName || prev.name } : prev));
      }
      pushToast("success", "Profile updated", "Your account details have been saved.");
      return true;
    } catch (err) {
      handleApiError(err, "Could not update profile");
      return false;
    }
  };

  const activeAdminAccount: AdminAccount | null =
    currentUser?.role === "admin"
      ? state.admins.find((a) => a.id === currentUser.id) || null
      : null;

  const isSuperAdmin = Boolean(currentUser?.role === "admin" && (activeAdminAccount?.isSuperAdmin ?? currentUser.isSuperAdmin));

  const hasAdminPermission = (key: AdminPermissionKey): boolean => {
    if (currentUser?.role !== "admin") return false;
    if (isSuperAdmin) return true;
    if (state.emergencyLockdown) return false;
    const perms = activeAdminAccount?.permissions ?? currentUser.permissions ?? [];
    return perms.includes(key);
  };

  // ─── SUPER ADMIN GOVERNANCE & RBAC ACTIONS ───────────────────────────────────
  const generateAdminInvite: CmsContextValue["generateAdminInvite"] = async (payload) => {
    try {
      const res = await apiRequest<{ invite: AdminInviteToken; state: CmsState }>("/api/admin/invites", {
        method: "POST",
        body: payload,
      });
      setState(res.state);
      pushToast("success", "1-time invite code created", `${res.invite.code} (${res.invite.department}).`);
      return res.invite;
    } catch (err) {
      handleApiError(err, "Could not create invite code");
      return null;
    }
  };

  const revokeAdminInvite = async (inviteId: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/admin/invites/${inviteId}/revoke`, {
        method: "POST",
      });
      setState(res.state);
      pushToast("info", "Invite code cancelled", "This code can no longer be used for registration.");
    } catch (err) {
      handleApiError(err);
    }
  };

  const approveAdminRequest = async (
    requestId: string,
    assignedDepartment?: AdminDepartment,
    customAdminId?: string
  ) => {
    try {
      const res = await apiRequest<{ adminCode: string; state: CmsState }>(`/api/admin/requests/${requestId}/approve`, {
        method: "POST",
        body: { assignedDepartment, customAdminId },
      });
      setState(res.state);
      pushToast("success", "Department admin approved", `Login ID: ${res.adminCode}`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const rejectAdminRequest = async (requestId: string, reason?: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/admin/requests/${requestId}/reject`, {
        method: "POST",
        body: { reason },
      });
      setState(res.state);
      pushToast("info", "Access request declined");
    } catch (err) {
      handleApiError(err);
    }
  };

  const registerStaffDirect: CmsContextValue["registerStaffDirect"] = async (payload) => {
    try {
      const res = await apiRequest<{ ok: boolean; adminCode: string; state: CmsState }>(
        "/api/admin/staff",
        { method: "POST", body: payload }
      );
      setState(res.state);
      pushToast(
        "success",
        "Account registered",
        `${payload.fullName} can now sign in with Short ID '${res.adminCode}'${payload.email ? ` or ${payload.email}` : ""}.`
      );
      return true;
    } catch (err) {
      handleApiError(err, "Could not register staff account");
      return false;
    }
  };

  const updateAdminIdentity: CmsContextValue["updateAdminIdentity"] = async (id, payload) => {
    try {
      const res = await apiRequest<{ ok: boolean; state: CmsState }>(
        `/api/admin/admins/${id}/identity`,
        { method: "PATCH", body: payload }
      );
      setState(res.state);
      pushToast("success", "Login ID updated", `Short ID is now '${payload.adminId}'.`);
      return true;
    } catch (err) {
      handleApiError(err, "Could not update Login ID");
      return false;
    }
  };

  const updateAdminDepartment = async (adminId: string, department: AdminDepartment) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/admin/admins/${adminId}/department`, {
        method: "PATCH",
        body: { department },
      });
      setState(res.state);
      pushToast("success", "Department updated", `Assigned to ${department}.`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const toggleAdminPermission = async (adminId: string, permissionKey: AdminPermissionKey) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/admin/admins/${adminId}/permissions/toggle`, {
        method: "PATCH",
        body: { permissionKey },
      });
      setState(res.state);
    } catch (err) {
      handleApiError(err);
    }
  };

  const resetAdminPermissionsToPreset = async (adminId: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/admin/admins/${adminId}/permissions/reset`, {
        method: "POST",
      });
      setState(res.state);
      pushToast("success", "Preset restored", "Department permissions restored to default bundle.");
    } catch (err) {
      handleApiError(err);
    }
  };

  const bulkUpdateAdminDepartmentPermissions = async (
    department: AdminDepartment,
    permissions: AdminPermissionKey[]
  ) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/admin/admins/permissions/bulk", {
        method: "PATCH",
        body: { department, permissions },
      });
      setState(res.state);
      pushToast("success", "Office access updated", `Applied section settings across ${department}.`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const toggleAdminStatus = async (adminId: string) => {
    try {
      const res = await apiRequest<{ nextStatus: string; state: CmsState }>(`/api/admin/admins/${adminId}/status`, {
        method: "PATCH",
      });
      setState(res.state);
      pushToast(res.nextStatus === "Active" ? "success" : "info", `Admin ${res.nextStatus.toLowerCase()}`);
    } catch (err) {
      handleApiError(err, "Action restricted");
    }
  };

  const toggleEmergencyLockdown = async () => {
    try {
      const res = await apiRequest<{ emergencyLockdown: boolean; state: CmsState }>("/api/admin/policy/lockdown", {
        method: "POST",
      });
      setState(res.state);
      pushToast(
        res.emergencyLockdown ? "error" : "success",
        res.emergencyLockdown ? "Emergency Lockdown Active" : "Lockdown Lifted",
        res.emergencyLockdown
          ? "Only Super Admins can operate the admin portal now."
          : "Department Admins can sign in normally again."
      );
    } catch (err) {
      handleApiError(err);
    }
  };

  const toggleRequireOfficialEmail = async () => {
    try {
      const res = await apiRequest<{ requireOfficialEmail: boolean; state: CmsState }>(
        "/api/admin/policy/official-email",
        { method: "POST" }
      );
      setState(res.state);
      pushToast(
        "info",
        res.requireOfficialEmail ? "Official @college.edu Required" : "All Valid Emails Accepted",
        res.requireOfficialEmail
          ? "Only @college.edu emails can apply or redeem invite codes."
          : "Both personal emails (e.g. @gmail.com) and @college.edu are now accepted."
      );
    } catch (err) {
      handleApiError(err);
    }
  };

  const addSuperAdmin: CmsContextValue["addSuperAdmin"] = async (payload) => {
    try {
      const res = await apiRequest<{ ok: boolean; state: CmsState }>("/api/admin/super-admins", {
        method: "POST",
        body: payload,
      });
      setState(res.state);
      pushToast("success", "Super Admin added", `${payload.fullName} now has full Super Admin access.`);
      return true;
    } catch (err) {
      handleApiError(err, "Could not add Super Admin");
      return false;
    }
  };

  const promoteOrDemoteSuperAdmin = async (adminId: string, demoteToDept: AdminDepartment = "Academic Office") => {
    try {
      const res = await apiRequest<{ promoting: boolean; state: CmsState }>(`/api/admin/admins/${adminId}/role`, {
        method: "PATCH",
        body: { demoteToDept },
      });
      setState(res.state);
      pushToast("success", res.promoting ? "Promoted to Super Admin" : "Role updated");
    } catch (err) {
      handleApiError(err, "Role change restricted");
    }
  };

  // ─── ACADEMIC STRUCTURE & PEOPLE MANAGEMENT ──────────────────────────────────
  const addDepartment = async (name: string, gpaScale: number) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/departments", {
        method: "POST",
        body: { name, gpaScale },
      });
      setState(res.state);
      pushToast("success", "Department created", `${name} added to academic structure.`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const deleteDepartment = async (id: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/departments/${id}`, { method: "DELETE" });
      setState(res.state);
      pushToast("info", "Department deleted");
    } catch (err) {
      handleApiError(err);
    }
  };

  const addSubjectToDepartment = async (deptId: string, subject: Omit<SubjectItem, "id">) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/departments/${deptId}/subjects`, {
        method: "POST",
        body: subject,
      });
      setState(res.state);
      pushToast("success", "Subject added", `${subject.name} (${subject.code}) saved.`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const updateSubjectTeacher: CmsContextValue["updateSubjectTeacher"] = async (
    deptId,
    subjectId,
    assignedTeacherId,
    assignedTeacherName
  ) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/departments/${deptId}/subjects/${subjectId}`, {
        method: "PATCH",
        body: { assignedTeacherId, assignedTeacherName },
      });
      setState(res.state);
      pushToast(
        "success",
        assignedTeacherId ? "Subject teacher allocated" : "Subject teacher cleared"
      );
    } catch (err) {
      handleApiError(err);
    }
  };

  const removeSubjectFromDepartment = async (deptId: string, subjectId: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/departments/${deptId}/subjects/${subjectId}`, {
        method: "DELETE",
      });
      setState(res.state);
      pushToast("info", "Subject removed");
    } catch (err) {
      handleApiError(err);
    }
  };

  const addClassSection = async (cls: Omit<ClassSection, "id">) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/classes", { method: "POST", body: cls });
      setState(res.state);
      pushToast("success", "Section created", `${cls.className} · Section ${cls.section} allocated to Room ${cls.room}.`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const updateClassSection = async (id: string, patch: Partial<ClassSection>) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/classes/${id}`, { method: "PATCH", body: patch });
      setState(res.state);
      pushToast("success", "Section updated");
    } catch (err) {
      handleApiError(err);
    }
  };

  const deleteClassSection = async (id: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/classes/${id}`, { method: "DELETE" });
      setState(res.state);
      pushToast("info", "Class section deleted");
    } catch (err) {
      handleApiError(err);
    }
  };

  const createTeacher: CmsContextValue["createTeacher"] = async (data) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/teachers", { method: "POST", body: data });
      setState(res.state);
      pushToast(
        "success",
        "Teacher account created",
        `Sign in with Short ID '${data.userId}'${data.email ? ` or ${data.email}` : ""}.`
      );
    } catch (err) {
      handleApiError(err, "Could not create teacher");
    }
  };

  const createStudent: CmsContextValue["createStudent"] = async (data) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/students", { method: "POST", body: data });
      setState(res.state);
      pushToast(
        "success",
        "Student account created",
        `Roll ${data.roll} can sign in with Short ID '${data.userId}'${data.email ? ` or ${data.email}` : ""}.`
      );
    } catch (err) {
      handleApiError(err, "Could not create student");
    }
  };

  const updateStudent = async (id: string, patch: Partial<Student>) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/students/${id}`, { method: "PATCH", body: patch });
      setState(res.state);
      if (currentUser?.id === id) {
        setCurrentUser((prev) =>
          prev
            ? {
                ...prev,
                name: patch.fullName ?? prev.name,
                studentPermissions: patch.portalPermissions ?? prev.studentPermissions,
              }
            : prev
        );
      }
      pushToast("success", "Student profile updated");
    } catch (err) {
      handleApiError(err);
    }
  };

  const promoteStudents: CmsContextValue["promoteStudents"] = async (payload) => {
    try {
      const res = await apiRequest<{ promotedCount: number; state: CmsState }>("/api/students/promote", {
        method: "POST",
        body: payload,
      });
      setState(res.state);
      pushToast(
        "success",
        "Promotion & transfer complete",
        `${res.promotedCount} student(s) moved to ${payload.toClassSection}.`
      );
    } catch (err) {
      handleApiError(err, "Could not promote students");
    }
  };

  const bulkUpdateStudentPermissions = async (
    portalPermissions: StudentPermissionKey[],
    scope: "ALL" | string
  ) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/students/portal-permissions/bulk", {
        method: "PATCH",
        body: { portalPermissions, scope },
      });
      setState(res.state);
      pushToast(
        "success",
        "Student section access updated",
        scope === "ALL" ? "Applied to all enrolled students." : `Applied to ${scope}.`
      );
    } catch (err) {
      handleApiError(err, "Could not update student permissions");
    }
  };

  const deleteStudent = async (id: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/students/${id}`, { method: "DELETE" });
      setState(res.state);
      pushToast("info", "Student removed");
    } catch (err) {
      handleApiError(err);
    }
  };

  const updateTeacher = async (id: string, patch: Partial<Teacher>) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/teachers/${id}`, { method: "PATCH", body: patch });
      setState(res.state);
      if (currentUser?.id === id) {
        setCurrentUser((prev) =>
          prev
            ? {
                ...prev,
                name: patch.fullName ?? prev.name,
                teacherPermissions: patch.portalPermissions ?? prev.teacherPermissions,
                assignedClasses: patch.assignedClasses ?? prev.assignedClasses,
              }
            : prev
        );
      }
      pushToast("success", "Teacher profile & access updated");
    } catch (err) {
      handleApiError(err);
    }
  };

  const bulkUpdateTeacherPermissions = async (
    portalPermissions: TeacherPermissionKey[],
    scope: "ALL" | string
  ) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/teachers/portal-permissions/bulk", {
        method: "PATCH",
        body: { portalPermissions, scope },
      });
      setState(res.state);
      pushToast(
        "success",
        "Teacher section access updated",
        scope === "ALL" ? "Applied to all teachers." : `Applied to ${scope} teachers.`
      );
    } catch (err) {
      handleApiError(err, "Could not update teacher permissions");
    }
  };

  const deleteTeacher = async (id: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/teachers/${id}`, { method: "DELETE" });
      setState(res.state);
      pushToast("info", "Teacher account removed");
    } catch (err) {
      handleApiError(err);
    }
  };

  const addApplicant: CmsContextValue["addApplicant"] = async (data) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/applicants", {
        method: "POST",
        body: data,
      });
      setState(res.state);
      pushToast("success", "Applicant registered", `${data.name} added to SSC Merit Queue.`);
      return true;
    } catch (err) {
      handleApiError(err, "Could not register applicant");
      return false;
    }
  };

  const admitApplicant = async (applicantId: string, classSection?: string) => {
    try {
      const res = await apiRequest<{
        assignedRoll: string;
        userId: string;
        generatedStudentId?: string;
        state: CmsState;
      }>(`/api/applicants/${applicantId}/admit`, {
        method: "POST",
        body: classSection ? { classSection } : {},
      });
      setState(res.state);
      pushToast(
        "success",
        "Admission confirmed & Student ID issued",
        `Student ID: ${res.generatedStudentId || res.userId} · Roll ${res.assignedRoll}`
      );
    } catch (err) {
      handleApiError(err);
    }
  };

  const updateApplicantDocuments: CmsContextValue["updateApplicantDocuments"] = async (
    applicantId,
    documents,
    verificationNote
  ) => {
    try {
      const res = await apiRequest<{ verificationStatus: string; state: CmsState }>(
        `/api/applicants/${applicantId}/documents`,
        {
          method: "PATCH",
          body: { documents, verificationNote },
        }
      );
      setState(res.state);
      pushToast("success", "Document verification saved", `Status: ${res.verificationStatus}`);
    } catch (err) {
      handleApiError(err, "Could not update document checklist");
    }
  };

  const updateApplicantStatus: CmsContextValue["updateApplicantStatus"] = async (
    applicantId,
    status,
    assignedSection
  ) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/applicants/${applicantId}/status`, {
        method: "PATCH",
        body: assignedSection !== undefined ? { status, assignedSection } : { status },
      });
      setState(res.state);
      pushToast("info", `Applicant marked ${status}`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const deleteApplicant = async (applicantId: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/applicants/${applicantId}`, {
        method: "DELETE",
      });
      setState(res.state);
      pushToast("info", "Applicant removed from queue");
    } catch (err) {
      handleApiError(err);
    }
  };

  // ─── ATTENDANCE, FEES, EXAMS, ASSIGNMENTS & NOTICES ──────────────────────────
  const saveAttendance = async (record: Omit<AttendanceRecord, "id"> & { id?: string }) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/attendance", { method: "POST", body: record });
      setState(res.state);
      const presentCount = Object.values(record.entries).filter((v) => v === "P").length;
      const totalCount = Object.values(record.entries).length;
      pushToast("success", "Attendance saved", `${presentCount} of ${totalCount} present recorded for ${record.classSection} (${record.date}).`);
    } catch (err) {
      handleApiError(err, "Could not save attendance");
    }
  };

  const updateAttendanceThreshold = async (threshold: number) => {
    try {
      const res = await apiRequest<{ threshold: number; state: CmsState }>("/api/attendance/threshold", {
        method: "PATCH",
        body: { threshold },
      });
      setState(res.state);
      pushToast("success", "Attendance policy updated", `Minimum exam eligibility set to ${res.threshold}%.`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const toggleAttendanceLock = async (date: string, classSection: string) => {
    try {
      const res = await apiRequest<{ locked: boolean; state: CmsState }>("/api/attendance/lock", {
        method: "POST",
        body: { date, classSection },
      });
      setState(res.state);
      pushToast(
        res.locked ? "success" : "info",
        res.locked ? "Register finalized & locked" : "Register unlocked",
        `${classSection} (${date}) ${res.locked ? "locked against edits" : "reopened for teacher edits"}.`
      );
    } catch (err) {
      handleApiError(err);
    }
  };

  const grantAttendanceCondonation = async (studentId: string, reason: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/attendance/condonations", {
        method: "POST",
        body: { studentId, reason },
      });
      setState(res.state);
      pushToast("success", "Exam clearance granted");
    } catch (err) {
      handleApiError(err);
    }
  };

  const revokeAttendanceCondonation = async (studentId: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/attendance/condonations/${studentId}`, {
        method: "DELETE",
      });
      setState(res.state);
      pushToast("info", "Clearance removed");
    } catch (err) {
      handleApiError(err);
    }
  };

  const sendAttendanceWarning = async (studentId: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/attendance/warning/${studentId}`, {
        method: "POST",
      });
      setState(res.state);
      pushToast("info", "Warning notice dispatched");
    } catch (err) {
      handleApiError(err);
    }
  };

  const addFeeHead = async (head: Omit<FeeHead, "id">) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/fee-heads", { method: "POST", body: head });
      setState(res.state);
      pushToast("success", "Fee head added", `${head.name} configured.`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const updateFeeHead = async (id: string, patch: Partial<FeeHead>) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/fee-heads/${id}`, { method: "PATCH", body: patch });
      setState(res.state);
      pushToast("success", "Fee head updated");
    } catch (err) {
      handleApiError(err);
    }
  };

  const deleteFeeHead = async (id: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/fee-heads/${id}`, { method: "DELETE" });
      setState(res.state);
      pushToast("info", "Fee head removed");
    } catch (err) {
      handleApiError(err);
    }
  };

  const assignFeeDue: CmsContextValue["assignFeeDue"] = async (payload) => {
    try {
      const res = await apiRequest<{ count: number; state: CmsState }>("/api/dues", {
        method: "POST",
        body: payload,
      });
      setState(res.state);
      pushToast(
        "success",
        "Fee due added",
        `${payload.feeHead} (${payload.amount.toLocaleString()}) assigned to ${res.count} student(s).`
      );
    } catch (err) {
      handleApiError(err, "Could not add fee due");
    }
  };

  const collectFeePayment: CmsContextValue["collectFeePayment"] = async (payload) => {
    const res = await apiRequest<{ receiptNo: string; state: CmsState }>("/api/payments", {
      method: "POST",
      body: payload,
    });
    setState(res.state);
    pushToast(
      "success",
      "Payment collected & receipt generated",
      `Receipt ${res.receiptNo} (${payload.method}) for ${payload.amount.toLocaleString()}.`
    );
    return res.receiptNo;
  };

  const waiveFeeDue: CmsContextValue["waiveFeeDue"] = async (dueId, payload) => {
    try {
      const res = await apiRequest<{ waivedAmount: number; state: CmsState }>(`/api/dues/${dueId}/waive`, {
        method: "PATCH",
        body: payload,
      });
      setState(res.state);
      pushToast(
        "success",
        "Fee waived",
        `Waived ${res.waivedAmount.toLocaleString()} (${payload.reason || "Fee Waiver"}).`
      );
    } catch (err) {
      handleApiError(err, "Could not waive fee");
    }
  };

  const deleteFeeDue = async (dueId: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/dues/${dueId}`, {
        method: "DELETE",
      });
      setState(res.state);
      pushToast("info", "Fee due removed");
    } catch (err) {
      handleApiError(err, "Could not remove fee due");
    }
  };

  const sendFeeReminder = async (studentId: string) => {
    try {
      const res = await apiRequest<{ totalPending: number; state: CmsState }>(`/api/dues/${studentId}/remind`, {
        method: "POST",
      });
      setState(res.state);
      pushToast(
        "success",
        "Payment reminder sent",
        `Student notified regarding ${res.totalPending.toLocaleString()} pending balance.`
      );
    } catch (err) {
      handleApiError(err, "Could not send fee reminder");
    }
  };

  const addSalaryRecord: CmsContextValue["addSalaryRecord"] = async (payload) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/salaries", { method: "POST", body: payload });
      setState(res.state);
      pushToast("success", "Salary voucher created", `${payload.staffName} · ${payload.month}`);
    } catch (err) {
      handleApiError(err, "Could not create salary record");
    }
  };

  const generateMonthlySalaries = async (month: string) => {
    try {
      const res = await apiRequest<{ createdCount: number; state: CmsState }>("/api/salaries/generate-month", {
        method: "POST",
        body: { month },
      });
      setState(res.state);
      pushToast(
        "success",
        "Monthly payroll generated",
        `${res.createdCount} pending salary voucher(s) created for ${month}.`
      );
    } catch (err) {
      handleApiError(err);
    }
  };

  const paySalaryRecord = async (id: string, paymentMethod: PaymentMethod) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/salaries/${id}/pay`, {
        method: "PATCH",
        body: { paymentMethod },
      });
      setState(res.state);
      pushToast("success", "Salary disbursed", `Marked paid via ${paymentMethod}.`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const deleteSalaryRecord = async (id: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/salaries/${id}`, { method: "DELETE" });
      setState(res.state);
      pushToast("info", "Salary entry removed");
    } catch (err) {
      handleApiError(err);
    }
  };

  const addFinanceEntry: CmsContextValue["addFinanceEntry"] = async (payload) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/finance-entries", {
        method: "POST",
        body: payload,
      });
      setState(res.state);
      pushToast("success", `${payload.type} entry recorded`, `${payload.title} · ${payload.amount.toLocaleString()}`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const deleteFinanceEntry = async (id: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/finance-entries/${id}`, { method: "DELETE" });
      setState(res.state);
      pushToast("info", "Ledger entry removed");
    } catch (err) {
      handleApiError(err);
    }
  };

  const addRoutineSlot = async (slot: Omit<RoutineSlot, "id">) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/routine", { method: "POST", body: slot });
      setState(res.state);
      pushToast("success", "Period added to routine", `${slot.classSection} · Period ${slot.period}`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const updateRoutineSlot = async (id: string, patch: Partial<RoutineSlot>) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/routine/${id}`, {
        method: "PATCH",
        body: patch,
      });
      setState(res.state);
      pushToast("success", "Period schedule updated");
    } catch (err) {
      handleApiError(err);
    }
  };

  const deleteRoutineSlot = async (id: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/routine/${id}`, { method: "DELETE" });
      setState(res.state);
      pushToast("info", "Routine period deleted");
    } catch (err) {
      handleApiError(err);
    }
  };

  const addExamSchedule = async (exam: Omit<ExamScheduleItem, "id">) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/exams", { method: "POST", body: exam });
      setState(res.state);
      pushToast("success", "Exam added to schedule", `${exam.examName} · ${exam.subject}`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const updateExamSchedule = async (id: string, patch: Partial<ExamScheduleItem>) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/exams/${id}`, { method: "PATCH", body: patch });
      setState(res.state);
      pushToast("success", "Exam schedule updated");
    } catch (err) {
      handleApiError(err);
    }
  };

  const deleteExamSchedule = async (id: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/exams/${id}`, { method: "DELETE" });
      setState(res.state);
      pushToast("info", "Exam removed from schedule");
    } catch (err) {
      handleApiError(err);
    }
  };

  const addSeatPlan: CmsContextValue["addSeatPlan"] = async (plan) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/seat-plans", { method: "POST", body: plan });
      setState(res.state);
      pushToast("success", "Seat plan & invigilator saved", `${plan.room} · ${plan.classSection}`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const updateSeatPlan: CmsContextValue["updateSeatPlan"] = async (id, patch) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/seat-plans/${id}`, {
        method: "PATCH",
        body: patch,
      });
      setState(res.state);
      pushToast("success", "Seat plan updated");
    } catch (err) {
      handleApiError(err);
    }
  };

  const deleteSeatPlan = async (id: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/seat-plans/${id}`, { method: "DELETE" });
      setState(res.state);
      pushToast("info", "Seat plan entry removed");
    } catch (err) {
      handleApiError(err);
    }
  };

  const addCalendarEvent: CmsContextValue["addCalendarEvent"] = async (ev) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/calendar-events", { method: "POST", body: ev });
      setState(res.state);
      pushToast("success", "Calendar event saved", `${ev.eventType}: ${ev.title}`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const updateCalendarEvent: CmsContextValue["updateCalendarEvent"] = async (id, patch) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/calendar-events/${id}`, {
        method: "PATCH",
        body: patch,
      });
      setState(res.state);
      pushToast("success", "Calendar event updated");
    } catch (err) {
      handleApiError(err);
    }
  };

  const deleteCalendarEvent = async (id: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/calendar-events/${id}`, { method: "DELETE" });
      setState(res.state);
      pushToast("info", "Calendar event removed");
    } catch (err) {
      handleApiError(err);
    }
  };

  const addStudyMaterial: CmsContextValue["addStudyMaterial"] = async (data) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/materials", { method: "POST", body: data });
      setState(res.state);
      pushToast("success", "Study material published", `${data.title} shared with ${data.classSection}.`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const deleteStudyMaterial = async (id: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/materials/${id}`, { method: "DELETE" });
      setState(res.state);
      pushToast("info", "Study material removed");
    } catch (err) {
      handleApiError(err);
    }
  };

  const upsertMarkEntry = async (entry: Omit<StudentMarkEntry, "id">) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/marks/upsert", { method: "POST", body: entry });
      setState(res.state);
    } catch (err) {
      handleApiError(err);
    }
  };

  const submitMarksForFinalization = async (
    examName: string,
    classSection: string,
    subject?: string,
    testTag?: string
  ) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/marks/submit", {
        method: "POST",
        body: { examName, classSection, subject, testTag },
      });
      setState(res.state);
      pushToast("success", "Submitted to Exam Control", "Marks sent to Exam Control Office for verification & publishing.");
    } catch (err) {
      handleApiError(err);
    }
  };

  const verifyExamMarks = async (
    examName: string,
    classSection: string,
    subject?: string,
    testTag?: string
  ) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/marks/verify", {
        method: "POST",
        body: { examName, classSection, subject, testTag },
      });
      setState(res.state);
      pushToast("success", "Marks verified", `${examName} (${classSection}) marked Verified by Exam Control Office.`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const publishExamResults = async (
    examName: string,
    classSection: string,
    subject?: string,
    testTag?: string
  ) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/marks/publish", {
        method: "POST",
        body: { examName, classSection, subject, testTag },
      });
      setState(res.state);
      pushToast("success", "Results published", `${examName}${subject ? ` · ${subject}` : ""} (${classSection}) is now live for students.`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const returnMarksToDraft = async (
    examName: string,
    classSection: string,
    subject?: string,
    testTag?: string
  ) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/marks/return", {
        method: "POST",
        body: { examName, classSection, subject, testTag },
      });
      setState(res.state);
      pushToast("info", "Returned for correction", `${examName}${subject ? ` · ${subject}` : ""} (${classSection}) moved back to Draft.`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const createAssignment: CmsContextValue["createAssignment"] = async (data) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/assignments", { method: "POST", body: data });
      setState(res.state);
      pushToast("success", "Assignment created", `${data.title} published to ${data.classSection}.`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const updateAssignmentStatus = async (id: string, status: "Active" | "Closed") => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/assignments/${id}/status`, {
        method: "PATCH",
        body: { status },
      });
      setState(res.state);
      pushToast("info", `Assignment marked ${status}`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const deleteAssignment = async (id: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/assignments/${id}`, { method: "DELETE" });
      setState(res.state);
      pushToast("info", "Assignment deleted");
    } catch (err) {
      handleApiError(err);
    }
  };

  const submitAssignment: CmsContextValue["submitAssignment"] = async (
    assignmentId,
    _studentId,
    submission
  ) => {
    const payload =
      typeof submission === "string"
        ? { fileName: submission, submissionType: "file" as const }
        : submission;
    try {
      const res = await apiRequest<{ submittedAt: string; state: CmsState }>(
        `/api/assignments/${assignmentId}/submit`,
        { method: "POST", body: payload }
      );
      setState(res.state);
      pushToast("success", "Assignment submitted", `${payload.fileName} recorded at ${res.submittedAt}.`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const gradeSubmission = async (assignmentId: string, submissionId: string, marks: number, feedback: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(
        `/api/assignments/${assignmentId}/submissions/${submissionId}/grade`,
        { method: "POST", body: { marks, feedback } }
      );
      setState(res.state);
      pushToast("success", "Grade saved", "Submission marks recorded.");
    } catch (err) {
      handleApiError(err);
    }
  };

  const publishNotice: CmsContextValue["publishNotice"] = async (notice) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/notices", { method: "POST", body: notice });
      setState(res.state);
      pushToast("success", "Notice published", `Visible to: ${notice.visibleTo}`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const deleteNotice = async (id: string) => {
    try {
      const res = await apiRequest<{ state: CmsState }>(`/api/notices/${id}`, { method: "DELETE" });
      setState(res.state);
      pushToast("info", "Notice deleted");
    } catch (err) {
      handleApiError(err);
    }
  };

  const markAllNotificationsRead = async (_role: UserRole) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/notifications/mark-read", { method: "POST" });
      setState(res.state);
    } catch {
      // ignore
    }
  };

  const updateSettings = async (patch: Partial<InstitutionSettings>) => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/settings", { method: "PATCH", body: patch });
      setState(res.state);
      pushToast("success", "Institution settings saved");
    } catch (err) {
      handleApiError(err);
    }
  };

  const resetDemoData = async () => {
    try {
      const res = await apiRequest<{ state: CmsState }>("/api/reset-demo", { method: "POST" });
      setState(res.state);
      pushToast("info", "Demo ledger reset", "MongoDB database restored to initial college state.");
    } catch (err) {
      handleApiError(err);
    }
  };

  return (
    <CmsContext.Provider
      value={{
        state,
        currentUser,
        authScreen,
        setAuthScreen,
        toasts,
        pushToast,
        dismissToast,
        sampleInviteHint,
        pendingRequests,
        isBootstrapping,
        loginMember,
        loginAdmin,
        signupAdmin,
        logout,
        changePassword,
        updateMyProfile,
        isSuperAdmin,
        activeAdminAccount,
        hasAdminPermission,
        generateAdminInvite,
        revokeAdminInvite,
        approveAdminRequest,
        rejectAdminRequest,
        registerStaffDirect,
        updateAdminIdentity,
        updateAdminDepartment,
        toggleAdminPermission,
        resetAdminPermissionsToPreset,
        bulkUpdateAdminDepartmentPermissions,
        toggleAdminStatus,
        toggleEmergencyLockdown,
        toggleRequireOfficialEmail,
        addSuperAdmin,
        promoteOrDemoteSuperAdmin,
        addDepartment,
        deleteDepartment,
        addSubjectToDepartment,
        updateSubjectTeacher,
        removeSubjectFromDepartment,
        addClassSection,
        updateClassSection,
        deleteClassSection,
        createTeacher,
        createStudent,
        updateStudent,
        promoteStudents,
        bulkUpdateStudentPermissions,
        deleteStudent,
        updateTeacher,
        bulkUpdateTeacherPermissions,
        deleteTeacher,
        addApplicant,
        admitApplicant,
        updateApplicantDocuments,
        updateApplicantStatus,
        deleteApplicant,
        saveAttendance,
        updateAttendanceThreshold,
        toggleAttendanceLock,
        grantAttendanceCondonation,
        revokeAttendanceCondonation,
        sendAttendanceWarning,
        addFeeHead,
        updateFeeHead,
        deleteFeeHead,
        assignFeeDue,
        collectFeePayment,
        waiveFeeDue,
        deleteFeeDue,
        sendFeeReminder,
        addSalaryRecord,
        generateMonthlySalaries,
        paySalaryRecord,
        deleteSalaryRecord,
        addFinanceEntry,
        deleteFinanceEntry,
        addRoutineSlot,
        updateRoutineSlot,
        deleteRoutineSlot,
        addExamSchedule,
        updateExamSchedule,
        deleteExamSchedule,
        addSeatPlan,
        updateSeatPlan,
        deleteSeatPlan,
        addCalendarEvent,
        updateCalendarEvent,
        deleteCalendarEvent,
        addStudyMaterial,
        deleteStudyMaterial,
        upsertMarkEntry,
        submitMarksForFinalization,
        verifyExamMarks,
        publishExamResults,
        returnMarksToDraft,
        createAssignment,
        updateAssignmentStatus,
        deleteAssignment,
        submitAssignment,
        gradeSubmission,
        publishNotice,
        deleteNotice,
        markAllNotificationsRead,
        updateSettings,
        resetDemoData,
      }}
    >
      {children}
    </CmsContext.Provider>
  );
}

export function useCms() {
  const ctx = useContext(CmsContext);
  if (!ctx) throw new Error("useCms must be used inside CmsProvider");
  return ctx;
}
