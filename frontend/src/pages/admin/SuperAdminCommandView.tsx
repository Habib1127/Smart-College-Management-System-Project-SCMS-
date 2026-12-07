import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  FileSpreadsheet,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Unlock,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import { resolveMarkYear } from "@/src/lib/utils";
import { SUPER_ADMIN_BOOTSTRAP } from "@/src/data/superAdminBootstrap";
import {
  ADMIN_DEPARTMENTS,
  ADMIN_PERMISSION_META,
  ALL_ADMIN_PERMISSIONS,
  ALL_STUDENT_PERMISSIONS,
  ALL_TEACHER_PERMISSIONS,
  DEPARTMENT_PERMISSION_PRESETS,
  isMainExamName,
  STUDENT_PERMISSION_META,
  TEACHER_PERMISSION_META,
  type AdminAccount,
  type AdminDepartment,
  type Student,
  type StudentPermissionKey,
  type Teacher,
  type TeacherPermissionKey,
} from "@/src/types/cms";
import { Button } from "@/src/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/src/components/ui/Card";
import { StatusTag } from "@/src/components/ui/Badge";
import { ConfirmDialog, Dialog } from "@/src/components/ui/Dialog";
import { PasswordInput } from "@/src/components/ui/PasswordInput";
import { EmptyState } from "@/src/components/ui/LedgerStates";
import { Tooltip } from "@/src/components/ui/Tooltip";

/**
 * SuperAdminCommandView
 * ---------------------
 * Central governance console reserved for Super Admins:
 * - 01. Staff approval requests & 1-time invite codes
 * - 02. Admin team directory & promotions
 * - 03. Fine-grained module permissions per staff member
 * - 04. Governance audit trail
 * - 05. Terminal Super Admin provisioning helper & emergency lockdown
 */
type CommandTab =
  | "all"
  | "requests"
  | "team"
  | "permissions"
  | "audit"
  | "terminal"
  | "results";

export function SuperAdminCommandView() {
  const {
    state,
    currentUser,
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
    updateTeacher,
    bulkUpdateTeacherPermissions,
    updateStudent,
    bulkUpdateStudentPermissions,
    toggleAdminStatus,
    toggleEmergencyLockdown,
    addSuperAdmin,
    promoteOrDemoteSuperAdmin,
    pushToast,
  } = useCms();

  const [tab, setTab] = useState<CommandTab>("all");
  const [reqFilter, setReqFilter] = useState<"Pending" | "Reviewed">("Pending");
  type PermRoleFilter =
    | "ALL"
    | AdminDepartment
    | "OFFICE"
    | "TEACHER"
    | "STUDENT";
  const [permRoleFilter, setPermRoleFilter] = useState<PermRoleFilter>("ALL");
  const [permSubFilter, setPermSubFilter] = useState<string>("ALL");
  const [permSearch, setPermSearch] = useState("");
  const [selectedPermTarget, setSelectedPermTarget] = useState<{
    kind: "admin" | "teacher" | "student";
    id: string;
  } | null>(null);
  const [deptChoiceMap, setDeptChoiceMap] = useState<Record<string, AdminDepartment>>({});
  const [customIdMap, setCustomIdMap] = useState<Record<string, string>>({});

  // Governance Audit Log search & filter controls
  const [auditSearch, setAuditSearch] = useState("");
  const [auditRoleFilter, setAuditRoleFilter] = useState("All");
  const [auditActionFilter, setAuditActionFilter] = useState("All");
  const [auditDateFilter, setAuditDateFilter] = useState("");
  const [auditShowAll, setAuditShowAll] = useState(false);

  // Result Publishing Queue filters
  const [resultQueueFilter, setResultQueueFilter] = useState<"PENDING" | "PUBLISHED" | "ALL">("PENDING");
  const [resultYearFilter, setResultYearFilter] = useState("ALL");
  const [resultCategoryFilter, setResultCategoryFilter] = useState<"ALL" | "main" | "test">("ALL");
  const [resultSearch, setResultSearch] = useState("");

  // Invite modal state
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteDesignation, setInviteDesignation] = useState("Accounts Officer");
  const [inviteDept, setInviteDept] = useState<AdminDepartment>("Accounts Office");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteHours, setInviteHours] = useState(48);
  const [lastCreatedCode, setLastCreatedCode] = useState<string | null>(null);

  // Direct Staff / Admin Registration modal state
  const [registerStaffOpen, setRegisterStaffOpen] = useState(false);
  const [regName, setRegName] = useState("");
  const [regAdminId, setRegAdminId] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regEmployeeId, setRegEmployeeId] = useState("");
  const [regDept, setRegDept] = useState<AdminDepartment | "Super Admin">("Academic Office");
  const [regDesignation, setRegDesignation] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPass, setRegPass] = useState("");

  // Edit Admin ID / Email modal state
  const [identityTarget, setIdentityTarget] = useState<AdminAccount | null>(null);
  const [editAdminId, setEditAdminId] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editEmployeeId, setEditEmployeeId] = useState("");

  // Add Super Admin modal state
  const [addSuperOpen, setAddSuperOpen] = useState(false);
  const [saName, setSaName] = useState("");
  const [saCustomId, setSaCustomId] = useState("");
  const [saEmail, setSaEmail] = useState("");
  const [saPhone, setSaPhone] = useState("");
  const [saPass, setSaPass] = useState("");

  // Terminal helper email
  const [cliEmail, setCliEmail] = useState(SUPER_ADMIN_BOOTSTRAP.email);
  const [copiedCli, setCopiedCli] = useState(false);

  // Danger Zone Lockdown Confirm Dialog
  const [lockConfirmOpen, setLockConfirmOpen] = useState(false);

  const superAdmins = state.admins.filter((a) => a.isSuperAdmin);
  const deptAdmins = state.admins.filter((a) => !a.isSuperAdmin);
  const pendingRequests = state.adminRequests.filter((r) => r.status === "Pending");
  const reviewedRequests = state.adminRequests.filter((r) => r.status !== "Pending");
  const activeInvites = state.adminInvites.filter((i) => i.status === "Active");

  type MatrixCandidate =
    | {
        kind: "admin";
        id: string;
        name: string;
        roleLabel: string;
        subLabel: string;
        enabledCount: number;
        totalCount: number;
        record: AdminAccount;
      }
    | {
        kind: "teacher";
        id: string;
        name: string;
        roleLabel: string;
        subLabel: string;
        enabledCount: number;
        totalCount: number;
        record: Teacher;
      }
    | {
        kind: "student";
        id: string;
        name: string;
        roleLabel: string;
        subLabel: string;
        enabledCount: number;
        totalCount: number;
        record: Student;
      };

  const formatOfficeLabel = (dept: AdminDepartment | string) =>
    dept === "Exam Control" ? "Exam Office" : dept;

  const isSpecificOfficeFilter = (
    val: PermRoleFilter
  ): val is AdminDepartment => ADMIN_DEPARTMENTS.includes(val as AdminDepartment);

  const officeCounts = useMemo(() => {
    const counts: Record<AdminDepartment, number> = {
      "Admission Office": 0,
      "Accounts Office": 0,
      "Exam Control": 0,
      "Academic Office": 0,
    };
    for (const a of deptAdmins) {
      if (a.department in counts) {
        counts[a.department as AdminDepartment] += 1;
      }
    }
    return counts;
  }, [deptAdmins]);

  const permSubFilterOptions = useMemo(() => {
    if (permRoleFilter === "OFFICE") return [...ADMIN_DEPARTMENTS];
    if (permRoleFilter === "TEACHER") {
      return Array.from(new Set(state.teachers.map((t) => t.department).filter(Boolean)));
    }
    if (permRoleFilter === "STUDENT") {
      return Array.from(new Set(state.students.map((s) => s.classSection).filter(Boolean)));
    }
    return [];
  }, [permRoleFilter, state.teachers, state.students]);

  const filteredMatrixMembers = useMemo<MatrixCandidate[]>(() => {
    const q = permSearch.trim().toLowerCase();
    const list: MatrixCandidate[] = [];
    const includeOffice =
      permRoleFilter === "ALL" ||
      permRoleFilter === "OFFICE" ||
      isSpecificOfficeFilter(permRoleFilter);

    if (includeOffice) {
      for (const a of deptAdmins) {
        if (isSpecificOfficeFilter(permRoleFilter) && a.department !== permRoleFilter) {
          continue;
        }
        if (permRoleFilter === "OFFICE" && permSubFilter !== "ALL" && a.department !== permSubFilter) {
          continue;
        }
        const officeLabel = formatOfficeLabel(a.department);
        const hay = `${a.fullName} ${a.adminId} ${a.employeeId || ""} ${a.email} ${a.department} ${officeLabel}`.toLowerCase();
        if (q && !hay.includes(q)) continue;
        const preset =
          a.department !== "Super Admin"
            ? DEPARTMENT_PERMISSION_PRESETS[a.department] || ALL_ADMIN_PERMISSIONS
            : ALL_ADMIN_PERMISSIONS;
        const enabled = a.permissions.filter((p) => preset.includes(p)).length;
        list.push({
          kind: "admin",
          id: a.id,
          name: a.fullName,
          roleLabel: officeLabel,
          subLabel: `${a.adminId}${a.employeeId ? ` · ${a.employeeId}` : ""}`,
          enabledCount: enabled,
          totalCount: preset.length,
          record: a,
        });
      }
    }

    if (permRoleFilter === "ALL" || permRoleFilter === "TEACHER") {
      for (const t of state.teachers) {
        if (permRoleFilter === "TEACHER" && permSubFilter !== "ALL" && t.department !== permSubFilter) {
          continue;
        }
        const hay = `${t.fullName} ${t.userId} ${t.teacherCode} ${t.email || ""} ${t.department} ${t.subject}`.toLowerCase();
        if (q && !hay.includes(q)) continue;
        const perms = t.portalPermissions ?? ALL_TEACHER_PERMISSIONS;
        list.push({
          kind: "teacher",
          id: t.id,
          name: t.fullName,
          roleLabel: "Teacher",
          subLabel: `${t.teacherCode} · ${t.department}`,
          enabledCount: perms.length,
          totalCount: ALL_TEACHER_PERMISSIONS.length,
          record: t,
        });
      }
    }

    if (permRoleFilter === "ALL" || permRoleFilter === "STUDENT") {
      for (const s of state.students) {
        if (permRoleFilter === "STUDENT" && permSubFilter !== "ALL" && s.classSection !== permSubFilter) {
          continue;
        }
        const hay = `${s.fullName} ${s.userId} ${s.roll} ${s.email || ""} ${s.classSection} ${s.department}`.toLowerCase();
        if (q && !hay.includes(q)) continue;
        const perms = s.portalPermissions ?? ALL_STUDENT_PERMISSIONS;
        list.push({
          kind: "student",
          id: s.id,
          name: s.fullName,
          roleLabel: "Student",
          subLabel: `Roll ${s.roll} · ${s.classSection}`,
          enabledCount: perms.length,
          totalCount: ALL_STUDENT_PERMISSIONS.length,
          record: s,
        });
      }
    }

    return list;
  }, [deptAdmins, state.teachers, state.students, permRoleFilter, permSubFilter, permSearch]);

  const activeMatrixTarget =
    (selectedPermTarget &&
      filteredMatrixMembers.find(
        (m) => m.kind === selectedPermTarget.kind && m.id === selectedPermTarget.id
      )) ||
    filteredMatrixMembers[0] ||
    null;

  const auditActionOptions = useMemo(() => {
    const set = new Set<string>();
    for (const l of state.auditLogs) {
      if (l.action) set.add(l.action);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [state.auditLogs]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return state.auditLogs.filter((log) => {
      if (auditRoleFilter !== "All" && log.actorRole !== auditRoleFilter) return false;
      if (auditActionFilter !== "All" && log.action !== auditActionFilter) return false;
      if (auditDateFilter) {
        const logDate = String(log.timestamp || "").slice(0, 10);
        if (logDate !== auditDateFilter) return false;
      }
      if (!q) return true;
      return (
        log.actorName.toLowerCase().includes(q) ||
        (log.actorId || "").toLowerCase().includes(q) ||
        log.actorRole.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.target.toLowerCase().includes(q) ||
        log.details.toLowerCase().includes(q)
      );
    });
  }, [state.auditLogs, auditSearch, auditRoleFilter, auditActionFilter, auditDateFilter]);

  const hasActiveAuditFilter = Boolean(
    auditSearch.trim() || auditRoleFilter !== "All" || auditActionFilter !== "All" || auditDateFilter
  );

  const visibleAuditLogs = auditShowAll ? filteredAuditLogs : filteredAuditLogs.slice(0, 30);

  // Result Publishing Approval Queue grouped by (examName, classSection, subject, testTag)
  const resultBatches = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        examName: string;
        classSection: string;
        subject: string;
        testTag: string;
        examDate: string;
        year: string;
        total: number;
        draftCount: number;
        submittedCount: number;
        verifiedCount: number;
        publishedCount: number;
        avgScore: number;
        scoreSum: number;
      }
    >();

    for (const m of state.marks) {
      const tag = m.testTag || "";
      const key = `${m.examName}__${m.classSection}__${m.subject}__${tag}`;
      const existing = map.get(key);
      const totalMark = m.theory + m.mcq + m.practical;
      if (existing) {
        existing.total += 1;
        existing.scoreSum += totalMark;
        if (m.status === "Draft") existing.draftCount += 1;
        else if (m.status === "Submitted") existing.submittedCount += 1;
        else if (m.status === "Verified") existing.verifiedCount += 1;
        else if (m.status === "Published") existing.publishedCount += 1;
        if (!existing.examDate && m.examDate) existing.examDate = m.examDate;
      } else {
        map.set(key, {
          key,
          examName: m.examName,
          classSection: m.classSection,
          subject: m.subject,
          testTag: tag,
          examDate: m.examDate || "",
          year: resolveMarkYear(m.examDate, m.examName),
          total: 1,
          draftCount: m.status === "Draft" ? 1 : 0,
          submittedCount: m.status === "Submitted" ? 1 : 0,
          verifiedCount: m.status === "Verified" ? 1 : 0,
          publishedCount: m.status === "Published" ? 1 : 0,
          avgScore: totalMark,
          scoreSum: totalMark,
        });
      }
    }

    return Array.from(map.values())
      .map((b) => ({
        ...b,
        avgScore: b.total > 0 ? Math.round(b.scoreSum / b.total) : 0,
        hasUnpublished: b.draftCount + b.submittedCount + b.verifiedCount > 0,
      }))
      .sort((a, b) => {
        if (a.hasUnpublished !== b.hasUnpublished) return a.hasUnpublished ? -1 : 1;
        return (b.examDate || "").localeCompare(a.examDate || "") || a.examName.localeCompare(b.examName);
      });
  }, [state.marks]);

  const pendingPublishBatches = useMemo(
    () => resultBatches.filter((b) => b.hasUnpublished),
    [resultBatches]
  );

  const resultYears = useMemo(() => {
    const yrs = new Set<string>(["2026", "2025"]);
    resultBatches.forEach((b) => {
      if (b.year) yrs.add(b.year);
    });
    return Array.from(yrs).sort((a, b) => b.localeCompare(a));
  }, [resultBatches]);

  const filteredResultBatches = useMemo(() => {
    const q = resultSearch.trim().toLowerCase();
    return resultBatches.filter((b) => {
      if (resultQueueFilter === "PENDING" && !b.hasUnpublished) return false;
      if (resultQueueFilter === "PUBLISHED" && b.hasUnpublished) return false;
      if (resultYearFilter !== "ALL" && b.year !== resultYearFilter) return false;
      const isMain = isMainExamName(b.examName);
      if (resultCategoryFilter === "main" && !isMain) return false;
      if (resultCategoryFilter === "test" && isMain) return false;
      if (!q) return true;
      return (
        b.examName.toLowerCase().includes(q) ||
        b.classSection.toLowerCase().includes(q) ||
        b.subject.toLowerCase().includes(q) ||
        b.testTag.toLowerCase().includes(q)
      );
    });
  }, [resultBatches, resultQueueFilter, resultYearFilter, resultCategoryFilter, resultSearch]);

  const cliCommand = `node --env-file=.env backend/scripts/makeAdmin.js ${cliEmail.trim() || "habibcse315@gmail.com"}`;

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    pushToast("info", "Copied to clipboard", label);
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteDesignation.trim()) {
      pushToast("error", "Designation required", "Enter a staff title for this invite.");
      return;
    }
    const created = await generateAdminInvite({
      designation: inviteDesignation.trim(),
      department: inviteDept,
      boundEmail: inviteEmail.trim() || undefined,
      expiryHours: Number(inviteHours) || 48,
    });
    if (created) {
      setLastCreatedCode(created.code);
      setInviteEmail("");
    }
  };

  const handleRegisterStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regAdminId.trim() || !regPhone.trim() || regPass.length < 6) {
      pushToast(
        "error",
        "Invalid details",
        "Enter Full Name, Short Login ID, Phone, and 6+ char password."
      );
      return;
    }
    const ok = await registerStaffDirect({
      fullName: regName.trim(),
      adminId: regAdminId.trim(),
      email: regEmail.trim() || undefined,
      employeeId: regEmployeeId.trim() || undefined,
      department: regDept,
      designation: regDesignation.trim() || undefined,
      phone: regPhone.trim(),
      password: regPass,
    });
    if (ok) {
      setRegName("");
      setRegAdminId("");
      setRegEmail("");
      setRegEmployeeId("");
      setRegDesignation("");
      setRegPhone("");
      setRegPass("");
      setRegisterStaffOpen(false);
    }
  };

  const openIdentityEditor = (admin: AdminAccount) => {
    setIdentityTarget(admin);
    setEditAdminId(admin.adminId);
    setEditEmail(admin.email || "");
    setEditEmployeeId(admin.employeeId || "");
  };

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identityTarget || !editAdminId.trim()) {
      pushToast("error", "Short Login ID required");
      return;
    }
    const ok = await updateAdminIdentity(identityTarget.id, {
      adminId: editAdminId.trim(),
      email: editEmail.trim(),
      employeeId: editEmployeeId.trim() || undefined,
    });
    if (ok) setIdentityTarget(null);
  };

  const handleAddSuperAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !saName.trim() ||
      (!saCustomId.trim() && !saEmail.trim()) ||
      !saPhone.trim() ||
      saPass.length < 6
    ) {
      pushToast(
        "error",
        "Invalid details",
        "Fill Name, Short Login ID or Email, Phone, and 6+ char password."
      );
      return;
    }
    const ok = await addSuperAdmin({
      fullName: saName.trim(),
      customAdminId: saCustomId.trim() || undefined,
      email: saEmail.trim() || undefined,
      phone: saPhone.trim(),
      password: saPass,
    });
    if (ok) {
      setSaName("");
      setSaCustomId("");
      setSaEmail("");
      setSaPhone("");
      setSaPass("");
      setAddSuperOpen(false);
    }
  };

  const tabs: Array<{ id: CommandTab; label: string }> = [
    { id: "all", label: "All" },
    { id: "requests", label: `01. Requests & Invites (${pendingRequests.length})` },
    { id: "team", label: `02. Admin Team (${state.admins.length})` },
    { id: "permissions", label: "03. Role Permissions" },
    { id: "audit", label: `04. Activity Log (${state.auditLogs.length})` },
    { id: "terminal", label: "05. Terminal Setup" },
    { id: "results", label: `06. Results Overview (${resultBatches.length})` },
  ];

  const showSection = (id: Exclude<CommandTab, "all">) => tab === "all" || tab === id;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="index-tab">Control Panel</div>
          <h1 className="font-display text-[28px] sm:text-[32px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
            Super Admin Command
          </h1>
          <p className="text-[13.5px] text-[#5B6478] dark:text-[#94A3B8]">
            {superAdmins.length} Super Admin(s) · {deptAdmins.length} Dept Staff · Full System Governance
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="gold" onClick={() => setRegisterStaffOpen(true)}>
            <UserPlus className="w-4 h-4" />
            Register Staff / Admin
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setInviteOpen(true)}>
            <KeyRound className="w-4 h-4" />
            Create 1-Time Invite
          </Button>
          <Button size="sm" onClick={() => setAddSuperOpen(true)}>
            <UserPlus className="w-4 h-4" />
            Add Super Admin
          </Button>
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Super Admins"
          value={superAdmins.length}
          sub={`${superAdmins.filter((a) => a.status === "Active").length} active`}
          tag="Main"
          accent="navy"
        />
        <StatCard
          label="Department Staff"
          value={deptAdmins.length}
          sub={`${deptAdmins.filter((a) => a.status === "Active").length} active · 4 offices`}
          tag="Staff"
          accent="green"
        />
        <StatCard
          label="Waiting Approval"
          value={pendingRequests.length}
          sub={`${activeInvites.length} active invite code(s)`}
          tag="Queue"
          accent={pendingRequests.length > 0 ? "gold" : "navy"}
        />
        <StatCard
          label="Activity Events"
          value={state.auditLogs.length}
          sub={state.emergencyLockdown ? "Emergency Lockdown On" : "Normal operations"}
          tag="Log"
          accent={state.emergencyLockdown ? "red" : "navy"}
        />
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-[5px] border border-[#E2DBC8] dark:border-[#253452] bg-white dark:bg-[#111B2E]">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-[4px] text-[12.5px] font-semibold transition-colors cursor-pointer ${
              tab === t.id
                ? "bg-[#16233F] text-[#E9CE8E] dark:bg-[#253452]"
                : "text-[#5B6478] dark:text-[#94A3B8] hover:text-[#16233F] dark:hover:text-[#F1F5F9]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 01. Requests & Invites */}
      {showSection("requests") && (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>01. Staff Approval Queue</CardTitle>
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  variant={reqFilter === "Pending" ? "primary" : "ghost"}
                  onClick={() => setReqFilter("Pending")}
                >
                  Pending ({pendingRequests.length})
                </Button>
                <Button
                  size="sm"
                  variant={reqFilter === "Reviewed" ? "primary" : "ghost"}
                  onClick={() => setReqFilter("Reviewed")}
                >
                  Reviewed ({reviewedRequests.length})
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {(reqFilter === "Pending" ? pendingRequests : reviewedRequests).length === 0 ? (
                <EmptyState
                  title={`No ${reqFilter.toLowerCase()} staff requests`}
                  description="New staff who submit an Approval Request from the Admin Sign-Up page appear here."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13.5px]">
                    <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                      <tr>
                        <th className="py-2.5 pr-4">Applicant</th>
                        <th className="py-2.5 pr-4">Employee ID / Phone</th>
                        <th className="py-2.5 pr-4">Assign Department</th>
                        <th className="py-2.5 pr-4">Submitted</th>
                        <th className="py-2.5 text-right">Decision</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                      {(reqFilter === "Pending" ? pendingRequests : reviewedRequests).map((r) => {
                        const chosenDept = deptChoiceMap[r.id] || r.requestedDepartment;
                        return (
                          <tr key={r.id}>
                            <td className="py-3 pr-4">
                              <div className="font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                                {r.fullName}
                              </div>
                              <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">
                                {r.email} · {r.designation}
                              </div>
                            </td>
                            <td className="py-3 pr-4 text-[12.5px]">
                              <div className="font-mono">{r.employeeId}</div>
                              <div className="text-[#475569] dark:text-[#CBD5E1]">{r.phone}</div>
                            </td>
                            <td className="py-3 pr-4">
                              {r.status === "Pending" ? (
                                <div className="flex flex-wrap gap-2">
                                  <select
                                    value={chosenDept}
                                    onChange={(e) =>
                                      setDeptChoiceMap((prev) => ({
                                        ...prev,
                                        [r.id]: e.target.value as AdminDepartment,
                                      }))
                                    }
                                    className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                                  >
                                    {ADMIN_DEPARTMENTS.map((d) => (
                                      <option key={d} value={d}>
                                        {d}
                                      </option>
                                    ))}
                                  </select>
                                  <input
                                    type="text"
                                    value={customIdMap[r.id] || ""}
                                    onChange={(e) =>
                                      setCustomIdMap((prev) => ({
                                        ...prev,
                                        [r.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="Short ID (optional)"
                                    className="w-36 px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[12px]"
                                  />
                                </div>
                              ) : (
                                <StatusTag tone="navy">
                                  {r.assignedDepartment || r.requestedDepartment}
                                </StatusTag>
                              )}
                            </td>
                            <td className="py-3 pr-4 font-mono text-[12px] text-[#5B6478] dark:text-[#94A3B8]">
                              {r.requestedAt}
                            </td>
                            <td className="py-3 text-right">
                              {r.status === "Pending" ? (
                                <div className="inline-flex gap-2">
                                  <Button
                                    size="sm"
                                    variant="gold"
                                    onClick={() =>
                                      approveAdminRequest(
                                        r.id,
                                        chosenDept,
                                        customIdMap[r.id]?.trim() || undefined
                                      )
                                    }
                                  >
                                    <UserCheck className="w-3.5 h-3.5" />
                                    Approve
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => rejectAdminRequest(r.id)}
                                  >
                                    <UserX className="w-3.5 h-3.5" />
                                    Reject
                                  </Button>
                                </div>
                              ) : (
                                <StatusTag tone={r.status === "Approved" ? "green" : "red"}>
                                  {r.status}
                                </StatusTag>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 1-Time Invite Codes */}
          <Card>
            <CardHeader>
              <CardTitle>1-Time Invite Codes ({state.adminInvites.length})</CardTitle>
              <Button size="sm" variant="gold" onClick={() => setInviteOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                Generate Code
              </Button>
            </CardHeader>
            <CardContent>
              {state.adminInvites.length === 0 ? (
                <EmptyState title="No invite codes yet" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13.5px]">
                    <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                      <tr>
                        <th className="py-2 pr-4">Invite Code</th>
                        <th className="py-2 pr-4">Department / Title</th>
                        <th className="py-2 pr-4">Locked Email</th>
                        <th className="py-2 pr-4">Status</th>
                        <th className="py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                      {state.adminInvites.map((inv) => (
                        <tr key={inv.id}>
                          <td className="py-2.5 pr-4 font-mono font-bold text-[#16233F] dark:text-[#E9CE8E]">
                            <button
                              type="button"
                              onClick={() => copyText(inv.code, "Invite code copied")}
                              className="inline-flex items-center gap-1.5 hover:underline cursor-pointer"
                            >
                              {inv.code}
                              <Copy className="w-3 h-3 opacity-65" />
                            </button>
                          </td>
                          <td className="py-2.5 pr-4">
                            <div className="font-medium">{inv.department}</div>
                            <div className="text-[12px] text-[#5B6478] dark:text-[#94A3B8]">
                              {inv.designation}
                            </div>
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-[12px]">
                            {inv.boundEmail || "Any valid staff email"}
                          </td>
                          <td className="py-2.5 pr-4">
                            <StatusTag
                              tone={
                                inv.status === "Active"
                                  ? "green"
                                  : inv.status === "Used"
                                  ? "gold"
                                  : "red"
                              }
                            >
                              {inv.status}
                            </StatusTag>
                          </td>
                          <td className="py-2.5 text-right">
                            {inv.status === "Active" ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => revokeAdminInvite(inv.id)}
                              >
                                <X className="w-3.5 h-3.5" />
                                Cancel Code
                              </Button>
                            ) : (
                              <span className="text-[12px] text-[#475569] dark:text-[#CBD5E1]">
                                {inv.usedByEmail || "Closed"}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* 02. Admin Team */}
      {showSection("team") && (
        <Card>
          <CardHeader>
            <CardTitle>02. Admin Team Directory ({state.admins.length})</CardTitle>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="gold" onClick={() => setRegisterStaffOpen(true)}>
                <UserPlus className="w-3.5 h-3.5" />
                Register Staff / Admin
              </Button>
              <Button size="sm" onClick={() => setAddSuperOpen(true)}>
                <UserPlus className="w-3.5 h-3.5" />
                Add Super Admin
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13.5px]">
                <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                  <tr>
                    <th className="py-2 pr-4">Admin</th>
                    <th className="py-2 pr-4">IDs</th>
                    <th className="py-2 pr-4">Role / Office</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 text-right">Governance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                  {state.admins.map((a) => {
                    const isSelf = currentUser?.id === a.id;
                    return (
                      <tr key={a.id}>
                        <td className="py-3 pr-4">
                          <div className="font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                            {a.fullName}{" "}
                            {isSelf && (
                              <span className="text-[12px] font-medium text-[#B8892B]">(You)</span>
                            )}
                          </div>
                          <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">
                            {a.email ? `${a.email} · ` : "No email · "}
                            {a.phone}
                          </div>
                        </td>
                        <td className="py-3 pr-4 font-mono text-[12px]">
                          <div className="font-semibold text-[#16233F] dark:text-[#E9CE8E]">
                            {a.adminId}
                          </div>
                          {a.employeeId && <div className="text-[#475569] dark:text-[#CBD5E1]">{a.employeeId}</div>}
                        </td>
                        <td className="py-3 pr-4">
                          {a.isSuperAdmin ? (
                            <StatusTag tone="gold">Super Admin</StatusTag>
                          ) : (
                            <select
                              value={a.department}
                              onChange={(e) =>
                                updateAdminDepartment(a.id, e.target.value as AdminDepartment)
                              }
                              className="px-2.5 py-1 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px]"
                            >
                              {ADMIN_DEPARTMENTS.map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <StatusTag tone={a.status === "Active" ? "green" : "red"}>
                            {a.status}
                          </StatusTag>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openIdentityEditor(a)}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit ID
                            </Button>
                            {!isSelf && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => promoteOrDemoteSuperAdmin(a.id, "Academic Office")}
                              >
                                {a.isSuperAdmin ? "Step Down" : "Make Super Admin"}
                              </Button>
                            )}
                            {!a.isSuperAdmin && (
                              <Button
                                size="sm"
                                variant={a.status === "Active" ? "ghost" : "gold"}
                                onClick={() => toggleAdminStatus(a.id)}
                              >
                                {a.status === "Active" ? "Suspend" : "Activate"}
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 03. Role & Section Permissions Matrix (All Roles: Offices, Teacher, Student) */}
      {showSection("permissions") && (
        <Card>
          <CardHeader className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>03. Role & Section Permissions Matrix</CardTitle>
              <p className="text-[13px] text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                Choose a role or office below to turn portal sections on or off.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={permRoleFilter}
                onChange={(e) => {
                  setPermRoleFilter(e.target.value as PermRoleFilter);
                  setPermSubFilter("ALL");
                }}
                className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px] font-medium"
              >
                <option value="ALL">
                  All Roles ({deptAdmins.length + state.teachers.length + state.students.length})
                </option>
                <option value="Admission Office">
                  Admission Office ({officeCounts["Admission Office"]})
                </option>
                <option value="Accounts Office">
                  Accounts Office ({officeCounts["Accounts Office"]})
                </option>
                <option value="Exam Control">
                  Exam Office ({officeCounts["Exam Control"]})
                </option>
                <option value="Academic Office">
                  Academic Office ({officeCounts["Academic Office"]})
                </option>
                <option value="OFFICE">All Office Staff ({deptAdmins.length})</option>
                <option value="TEACHER">Teachers ({state.teachers.length})</option>
                <option value="STUDENT">Students ({state.students.length})</option>
              </select>

              {permSubFilterOptions.length > 0 && (
                <select
                  value={permSubFilter}
                  onChange={(e) => setPermSubFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                >
                  <option value="ALL">
                    {permRoleFilter === "OFFICE"
                      ? "All Offices"
                      : permRoleFilter === "TEACHER"
                        ? "All Departments"
                        : "All Classes"}
                  </option>
                  {permSubFilterOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {permRoleFilter === "OFFICE" ? formatOfficeLabel(opt) : opt}
                    </option>
                  ))}
                </select>
              )}

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#8C95A8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={permSearch}
                  onChange={(e) => setPermSearch(e.target.value)}
                  placeholder="Search Name, ID, Roll, or Office..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {filteredMatrixMembers.length === 0 ? (
              isSpecificOfficeFilter(permRoleFilter) && !permSearch.trim() ? (() => {
                const officeDept = permRoleFilter;
                const officeName = formatOfficeLabel(officeDept);
                const preset = DEPARTMENT_PERMISSION_PRESETS[officeDept] || [];
                const groupedKeys = Array.from(
                  new Set(preset.map((k) => ADMIN_PERMISSION_META[k].group))
                );

                return (
                  <div className="p-4 rounded-[5px] border border-[#E2DBC8] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-[15px] text-[#16233F] dark:text-[#F1F5F9]">
                          {officeName} · Default Sections ({preset.length})
                        </div>
                        <p className="text-[13px] text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                          No staff added to {officeName} yet. Register a staff member to edit access.
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="gold"
                        onClick={() => {
                          setRegDept(officeDept);
                          setRegisterStaffOpen(true);
                        }}
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Register {officeName} Staff
                      </Button>
                    </div>

                    <div className="space-y-3">
                      {groupedKeys.map((group) => (
                        <div key={group} className="space-y-2">
                          <div className="text-[12px] font-bold uppercase tracking-wide text-[#475569] dark:text-[#CBD5E1]">
                            {group}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {preset
                              .filter((k) => ADMIN_PERMISSION_META[k].group === group)
                              .map((key) => {
                                const meta = ADMIN_PERMISSION_META[key];
                                return (
                                  <div
                                    key={key}
                                    className="px-3 py-2.5 rounded-[4px] border border-[#E2DBC8] dark:border-[#253452] bg-white dark:bg-[#111B2E] flex items-center justify-between gap-2"
                                  >
                                    <div className="min-w-0">
                                      <div className="text-[13.5px] font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                                        {meta.label}
                                      </div>
                                      <div className="text-[12.5px] leading-snug text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                                        {meta.description}
                                      </div>
                                    </div>
                                    <StatusTag tone="gold">Default</StatusTag>
                                  </div>
                                );
                              })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })() : (
                <EmptyState
                  title="No matching portal accounts"
                  description="Try switching the role filter or clearing your search query."
                />
              )
            ) : (
              <>
                <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto pr-1">
                  {filteredMatrixMembers.map((member) => {
                    const selected =
                      activeMatrixTarget?.kind === member.kind &&
                      activeMatrixTarget?.id === member.id;
                    return (
                      <button
                        key={`${member.kind}-${member.id}`}
                        type="button"
                        onClick={() =>
                          setSelectedPermTarget({ kind: member.kind, id: member.id })
                        }
                        className={`px-3 py-2 rounded-[4px] border text-left transition-colors cursor-pointer ${
                          selected
                            ? "border-[#B8892B] bg-[#FAF2DE] dark:bg-[#2B2210] dark:border-[#D6A844]"
                            : "border-[#E2DBC8] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                            {member.name}
                          </span>
                          <StatusTag
                            tone={
                              member.kind === "admin"
                                ? "gold"
                                : member.kind === "teacher"
                                  ? "navy"
                                  : "green"
                            }
                          >
                            {member.roleLabel}
                          </StatusTag>
                        </div>
                        <div className="text-[12px] text-[#475569] dark:text-[#CBD5E1] mt-1">
                          {member.subLabel} · {member.enabledCount}/{member.totalCount}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {activeMatrixTarget && activeMatrixTarget.kind === "admin" && (() => {
                  const staff = activeMatrixTarget.record;
                  const deptPreset =
                    staff.department !== "Super Admin"
                      ? DEPARTMENT_PERMISSION_PRESETS[staff.department]
                      : ALL_ADMIN_PERMISSIONS;
                  const assignablePerms = deptPreset || ALL_ADMIN_PERMISSIONS;
                  const enabledPerms = assignablePerms.filter((p) =>
                    staff.permissions.includes(p)
                  );
                  const officeLabel = formatOfficeLabel(staff.department);
                  const sameOfficeCount =
                    staff.department !== "Super Admin"
                      ? officeCounts[staff.department as AdminDepartment] || 0
                      : 0;
                  const groupedKeys = Array.from(
                    new Set(assignablePerms.map((k) => ADMIN_PERMISSION_META[k].group))
                  );

                  return (
                    <div className="p-4 rounded-[5px] border border-[#E2DBC8] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729] space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-[15px]">
                            {staff.fullName} ·{" "}
                            <span className="text-[#B8892B]">{officeLabel}</span>
                          </div>
                          <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                            {enabledPerms.length} of {assignablePerms.length} sections on
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => resetAdminPermissionsToPreset(staff.id)}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Reset Default
                          </Button>
                          {staff.department !== "Super Admin" && sameOfficeCount > 1 && (
                            <Button
                              size="sm"
                              variant="gold"
                              onClick={() =>
                                bulkUpdateAdminDepartmentPermissions(
                                  staff.department as AdminDepartment,
                                  enabledPerms
                                )
                              }
                            >
                              Apply to All {officeLabel}
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="space-y-3">
                        {groupedKeys.map((group) => (
                          <div key={group} className="space-y-2">
                            <div className="text-[12px] font-bold uppercase tracking-wide text-[#475569] dark:text-[#CBD5E1]">
                              {group}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                              {assignablePerms
                                .filter((key) => ADMIN_PERMISSION_META[key].group === group)
                                .map((key) => {
                                  const enabled = staff.permissions.includes(key);
                                  const meta = ADMIN_PERMISSION_META[key];
                                  return (
                                    <button
                                      key={key}
                                      type="button"
                                      onClick={() => toggleAdminPermission(staff.id, key)}
                                      className={`px-3 py-2.5 rounded-[4px] border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                                        enabled
                                          ? "border-[#2E7D4F]/50 bg-[#E6F4EC]/70 dark:bg-[#102E20] dark:border-[#1E5338]"
                                          : "border-[#E2DBC8] dark:border-[#253452] bg-white dark:bg-[#111B2E]"
                                      }`}
                                    >
                                      <div className="min-w-0">
                                        <div className="text-[13.5px] font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                                          {meta.label}
                                        </div>
                                        <div className="text-[12.5px] leading-snug text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                                          {meta.description}
                                        </div>
                                      </div>
                                      <span
                                        className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-[12px] shrink-0 ${
                                          enabled ? "bg-[#2E7D4F]" : "bg-[#CBD5E1] dark:bg-[#334155]"
                                        }`}
                                      >
                                        {enabled ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                                      </span>
                                    </button>
                                  );
                                })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {activeMatrixTarget && activeMatrixTarget.kind === "teacher" && (() => {
                  const teacher = activeMatrixTarget.record;
                  const currentPerms = teacher.portalPermissions ?? ALL_TEACHER_PERMISSIONS;
                  const groupedKeys = Array.from(
                    new Set(ALL_TEACHER_PERMISSIONS.map((k) => TEACHER_PERMISSION_META[k].group))
                  );

                  const toggleTeacherSection = (key: TeacherPermissionKey) => {
                    const next = currentPerms.includes(key)
                      ? currentPerms.filter((p) => p !== key)
                      : [...currentPerms, key];
                    updateTeacher(teacher.id, { portalPermissions: next });
                  };

                  return (
                    <div className="p-4 rounded-[5px] border border-[#E2DBC8] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729] space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-[15px]">
                            {teacher.fullName} ·{" "}
                            <span className="text-[#16233F] dark:text-[#E9CE8E]">
                              Teacher ({teacher.department} · {teacher.subject})
                            </span>
                          </div>
                          <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                            {currentPerms.length} of {ALL_TEACHER_PERMISSIONS.length} sections on
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              updateTeacher(teacher.id, {
                                portalPermissions: [...ALL_TEACHER_PERMISSIONS],
                              })
                            }
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Enable All
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              bulkUpdateTeacherPermissions(currentPerms, teacher.department)
                            }
                          >
                            Apply to {teacher.department} Teachers
                          </Button>
                          <Button
                            size="sm"
                            variant="gold"
                            onClick={() => bulkUpdateTeacherPermissions(currentPerms, "ALL")}
                          >
                            Apply to All Teachers
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-3">
                        {groupedKeys.map((group) => (
                          <div key={group} className="space-y-2">
                            <div className="text-[12px] font-bold uppercase tracking-wide text-[#475569] dark:text-[#CBD5E1]">
                              {group}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                              {ALL_TEACHER_PERMISSIONS
                                .filter((key) => TEACHER_PERMISSION_META[key].group === group)
                                .map((key) => {
                                  const enabled = currentPerms.includes(key);
                                  const meta = TEACHER_PERMISSION_META[key];
                                  return (
                                    <button
                                      key={key}
                                      type="button"
                                      onClick={() => toggleTeacherSection(key)}
                                      className={`px-3 py-2.5 rounded-[4px] border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                                        enabled
                                          ? "border-[#2E7D4F]/50 bg-[#E6F4EC]/70 dark:bg-[#102E20] dark:border-[#1E5338]"
                                          : "border-[#E2DBC8] dark:border-[#253452] bg-white dark:bg-[#111B2E]"
                                      }`}
                                    >
                                      <div className="min-w-0">
                                        <div className="text-[13.5px] font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                                          {meta.label}
                                        </div>
                                        <div className="text-[12.5px] leading-snug text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                                          {meta.description}
                                        </div>
                                      </div>
                                      <span
                                        className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-[12px] shrink-0 ${
                                          enabled ? "bg-[#2E7D4F]" : "bg-[#CBD5E1] dark:bg-[#334155]"
                                        }`}
                                      >
                                        {enabled ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                                      </span>
                                    </button>
                                  );
                                })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {activeMatrixTarget && activeMatrixTarget.kind === "student" && (() => {
                  const student = activeMatrixTarget.record;
                  const currentPerms = student.portalPermissions ?? ALL_STUDENT_PERMISSIONS;
                  const groupedKeys = Array.from(
                    new Set(ALL_STUDENT_PERMISSIONS.map((k) => STUDENT_PERMISSION_META[k].group))
                  );

                  const toggleStudentSection = (key: StudentPermissionKey) => {
                    const next = currentPerms.includes(key)
                      ? currentPerms.filter((p) => p !== key)
                      : [...currentPerms, key];
                    updateStudent(student.id, { portalPermissions: next });
                  };

                  return (
                    <div className="p-4 rounded-[5px] border border-[#E2DBC8] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729] space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-[15px]">
                            {student.fullName} ·{" "}
                            <span className="text-[#1D5E3A] dark:text-[#86EFAC]">
                              Student (Roll {student.roll} · {student.classSection})
                            </span>
                          </div>
                          <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                            {currentPerms.length} of {ALL_STUDENT_PERMISSIONS.length} sections on
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              updateStudent(student.id, {
                                portalPermissions: [...ALL_STUDENT_PERMISSIONS],
                              })
                            }
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Enable All
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              bulkUpdateStudentPermissions(currentPerms, student.classSection)
                            }
                          >
                            Apply to {student.classSection}
                          </Button>
                          <Button
                            size="sm"
                            variant="gold"
                            onClick={() => bulkUpdateStudentPermissions(currentPerms, "ALL")}
                          >
                            Apply to All Students
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-3">
                        {groupedKeys.map((group) => (
                          <div key={group} className="space-y-2">
                            <div className="text-[12px] font-bold uppercase tracking-wide text-[#475569] dark:text-[#CBD5E1]">
                              {group}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                              {ALL_STUDENT_PERMISSIONS
                                .filter((key) => STUDENT_PERMISSION_META[key].group === group)
                                .map((key) => {
                                  const enabled = currentPerms.includes(key);
                                  const meta = STUDENT_PERMISSION_META[key];
                                  return (
                                    <button
                                      key={key}
                                      type="button"
                                      onClick={() => toggleStudentSection(key)}
                                      className={`px-3 py-2.5 rounded-[4px] border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                                        enabled
                                          ? "border-[#2E7D4F]/50 bg-[#E6F4EC]/70 dark:bg-[#102E20] dark:border-[#1E5338]"
                                          : "border-[#E2DBC8] dark:border-[#253452] bg-white dark:bg-[#111B2E]"
                                      }`}
                                    >
                                      <div className="min-w-0">
                                        <div className="text-[13.5px] font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                                          {meta.label}
                                        </div>
                                        <div className="text-[12.5px] leading-snug text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                                          {meta.description}
                                        </div>
                                      </div>
                                      <span
                                        className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-[12px] shrink-0 ${
                                          enabled ? "bg-[#2E7D4F]" : "bg-[#CBD5E1] dark:bg-[#334155]"
                                        }`}
                                      >
                                        {enabled ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                                      </span>
                                    </button>
                                  );
                                })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* 04. Activity Log */}
      {showSection("audit") && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>04. Governance Activity Log</CardTitle>
              <p className="text-[12.5px] text-[#5B6478] dark:text-[#94A3B8] mt-0.5">
                Tracks admin logins, Super Admin decisions, and actions across Admission, Accounts, Exam Control, and Academic Offices.
              </p>
            </div>
            <span className="font-mono text-[12px] text-[#5B6478] dark:text-[#94A3B8]">
              Showing {filteredAuditLogs.length} of {state.auditLogs.length} events
            </span>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Search & Filter Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
              <div className="relative lg:col-span-4">
                <Search className="w-3.5 h-3.5 text-[#8C95A8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Search officer name/ID, action, student/applicant..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                />
              </div>
              <select
                value={auditRoleFilter}
                onChange={(e) => setAuditRoleFilter(e.target.value)}
                className="lg:col-span-3 px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              >
                <option value="All">All Roles & Offices</option>
                <option value="Super Admin">Super Admin</option>
                <option value="Admission Office">Admission Office</option>
                <option value="Accounts Office">Accounts Office</option>
                <option value="Exam Control">Exam Control</option>
                <option value="Academic Office">Academic Office</option>
                <option value="Department Admin">Department Admin</option>
                <option value="CLI System">CLI System</option>
              </select>
              <select
                value={auditActionFilter}
                onChange={(e) => setAuditActionFilter(e.target.value)}
                className="lg:col-span-3 px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              >
                <option value="All">All Action Types</option>
                {auditActionOptions.map((act) => (
                  <option key={act} value={act}>
                    {act}
                  </option>
                ))}
              </select>
              <div className="lg:col-span-2 flex gap-1.5">
                <input
                  type="date"
                  value={auditDateFilter}
                  onChange={(e) => setAuditDateFilter(e.target.value)}
                  aria-label="Filter logs by date"
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px] font-mono"
                />
                {hasActiveAuditFilter && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setAuditSearch("");
                      setAuditRoleFilter("All");
                      setAuditActionFilter("All");
                      setAuditDateFilter("");
                    }}
                    title="Clear filters"
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            </div>

            {filteredAuditLogs.length === 0 ? (
              <EmptyState
                title={state.auditLogs.length === 0 ? "No activity events logged yet" : "No matching activity logs"}
                description={
                  state.auditLogs.length === 0
                    ? undefined
                    : "Try clearing or adjusting your search query, role, action, or date filter."
                }
              />
            ) : (
              <div className="space-y-2.5">
                {visibleAuditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3] dark:bg-[#0E1729] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusTag
                          tone={
                            log.severity === "critical"
                              ? "red"
                              : log.severity === "warning"
                              ? "gold"
                              : "navy"
                          }
                        >
                          {log.action}
                        </StatusTag>
                        <StatusTag
                          tone={
                            log.actorRole === "Super Admin"
                              ? "gold"
                              : log.actorRole === "Admission Office"
                              ? "green"
                              : "navy"
                          }
                        >
                          {log.actorRole}
                        </StatusTag>
                        <span className="font-semibold text-[13.5px] text-[#16233F] dark:text-[#F1F5F9]">
                          {log.target}
                        </span>
                      </div>
                      <p className="text-[13px] text-[#475569] dark:text-[#CBD5E1] mt-1">
                        {log.details}
                      </p>
                    </div>
                    <div className="text-[12px] text-[#475569] dark:text-[#CBD5E1] sm:text-right shrink-0">
                      <div className="font-semibold text-[#16233F] dark:text-[#E2E8F0]">
                        {log.actorName}
                        {log.actorId ? ` · ${log.actorId.toUpperCase()}` : ""}
                      </div>
                      <div>{log.timestamp}</div>
                    </div>
                  </div>
                ))}

                {filteredAuditLogs.length > 30 && (
                  <div className="pt-1 flex justify-center">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setAuditShowAll((v) => !v)}
                    >
                      {auditShowAll
                        ? "Show Latest 30"
                        : `Show All ${filteredAuditLogs.length} Matching Events`}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* 05. Terminal Setup */}
      {showSection("terminal") && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Terminal className="w-4.5 h-4.5 text-[#B8892B]" />
              05. Terminal Super Admin Provisioning
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-[13.5px] text-[#5B6478] dark:text-[#CBD5E1]">
              Update the primary CLI-provisioned Super Admin in both the backend MongoDB database and bootstrap config:
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                value={cliEmail}
                onChange={(e) => setCliEmail(e.target.value)}
                placeholder="registrar@college.edu"
                className="flex-1 px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
              />
              <Button
                size="sm"
                variant="gold"
                onClick={() => {
                  copyText(cliCommand, "Terminal command copied");
                  setCopiedCli(true);
                  setTimeout(() => setCopiedCli(false), 1800);
                }}
              >
                {copiedCli ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCli ? "Copied" : "Copy Command"}
              </Button>
            </div>
            <pre className="p-3.5 rounded-[4px] bg-[#16233F] text-[#E9CE8E] font-mono text-[12px] overflow-x-auto">
              {cliCommand}
            </pre>
          </CardContent>
        </Card>
      )}

      {/* 06. Examination Results Overview (Read-Only Oversight · Managed by Exam Control) */}
      {showSection("results") && (
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="w-4.5 h-4.5 text-[#B8892B]" />
                06. Examination Results Overview ({filteredResultBatches.length})
              </CardTitle>
              <p className="text-[12.5px] text-[#5B6478] dark:text-[#94A3B8] mt-0.5">
                Read-only executive oversight of marks verification and result publication controlled by Exam Control Office.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusTag tone="navy">Read-Only Oversight</StatusTag>
              {(["ALL", "PENDING", "PUBLISHED"] as const).map((mode) => (
                <Button
                  key={mode}
                  size="sm"
                  variant={resultQueueFilter === mode ? "primary" : "ghost"}
                  onClick={() => setResultQueueFilter(mode)}
                >
                  {mode === "PENDING"
                    ? `Awaiting Exam Control (${pendingPublishBatches.length})`
                    : mode === "PUBLISHED"
                      ? `Published (${resultBatches.length - pendingPublishBatches.length})`
                      : `All (${resultBatches.length})`}
                </Button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <div className="relative sm:col-span-2">
                <Search className="w-3.5 h-3.5 text-[#8C95A8] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={resultSearch}
                  onChange={(e) => setResultSearch(e.target.value)}
                  placeholder="Search exam, section, subject, or test tag..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                />
              </div>
              <select
                value={resultYearFilter}
                onChange={(e) => setResultYearFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px] font-mono"
              >
                <option value="ALL">All Years</option>
                {resultYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
              <select
                value={resultCategoryFilter}
                onChange={(e) => setResultCategoryFilter(e.target.value as "ALL" | "main" | "test")}
                className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              >
                <option value="ALL">All Exam Categories</option>
                <option value="main">Term &amp; Board Exams</option>
                <option value="test">Weekly / Monthly Tests</option>
              </select>
            </div>

            {filteredResultBatches.length === 0 ? (
              <EmptyState
                title={
                  resultQueueFilter === "PENDING"
                    ? "No unpublished mark batches"
                    : "No mark batches match current filters"
                }
                description="Marks entered by Teachers and verified or published by Exam Control appear here for executive oversight."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                    <tr>
                      <th className="py-2 pr-3">Exam &amp; Date</th>
                      <th className="py-2 pr-3">Section &amp; Subject</th>
                      <th className="w-24 py-2 px-2 text-center">Students</th>
                      <th className="w-24 py-2 px-2 text-center">Avg Score</th>
                      <th className="py-2 pr-3">Workflow Status</th>
                      <th className="py-2 text-right">Exam Control Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                    {filteredResultBatches.map((b) => (
                      <tr key={b.key}>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                            {b.examName}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11.5px] text-[#5B6478] dark:text-[#94A3B8]">
                            <span className="font-mono">{b.examDate || b.year || "—"}</span>
                            {b.testTag && <StatusTag tone="gold">{b.testTag}</StatusTag>}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-[#16233F] dark:text-[#F1F5F9]">
                            {b.subject}
                          </div>
                          <div className="text-[12px] text-[#5B6478] dark:text-[#94A3B8]">
                            {b.classSection}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono tabular-nums font-semibold">
                          {b.total}
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                          {b.avgScore}
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="flex flex-wrap gap-1">
                            {b.publishedCount > 0 && (
                              <StatusTag tone="green">{b.publishedCount} Published</StatusTag>
                            )}
                            {b.verifiedCount > 0 && (
                              <StatusTag tone="navy">{b.verifiedCount} Verified</StatusTag>
                            )}
                            {b.submittedCount > 0 && (
                              <StatusTag tone="gold">{b.submittedCount} Submitted</StatusTag>
                            )}
                            {b.draftCount > 0 && (
                              <StatusTag tone="slate">{b.draftCount} Draft</StatusTag>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 text-right">
                          <StatusTag
                            tone={
                              !b.hasUnpublished
                                ? "green"
                                : b.verifiedCount > 0
                                  ? "navy"
                                  : b.submittedCount > 0
                                    ? "gold"
                                    : "slate"
                            }
                          >
                            {!b.hasUnpublished
                              ? "Published by Exam Control"
                              : b.verifiedCount > 0
                                ? "Verified · Ready to Publish"
                                : b.submittedCount > 0
                                  ? "Submitted to Exam Control"
                                  : "Draft Entry"}
                          </StatusTag>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Danger Zone — Placed at BOTTOM so Super Admin never toggles accidentally */}
      <Card className="border-[#ECC1B7] dark:border-[#6B261C] bg-[#FDF5F3] dark:bg-[#221210]">
        <CardHeader className="border-[#ECC1B7]/60 dark:border-[#6B261C]">
          <CardTitle className="flex items-center gap-2 text-[#9E321D] dark:text-[#FCA5A5]">
            <ShieldAlert className="w-5 h-5" />
            Danger Zone — Emergency Lockdown
          </CardTitle>
          <StatusTag tone={state.emergencyLockdown ? "red" : "green"}>
            {state.emergencyLockdown ? "Lockdown Active" : "System Normal"}
          </StatusTag>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <p className="text-[13.5px] text-[#16233F] dark:text-[#F1F5F9] font-medium">
              {state.emergencyLockdown
                ? "Office staff logins are paused. Super Admins still have full access."
                : "Temporarily pause all office staff logins during a security check. Super Admins are not affected."}
            </p>
            <p className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">
              Asks for confirmation before changing access.
            </p>
          </div>
          <Tooltip
            label={
              state.emergencyLockdown
                ? "Restore Department Admin access"
                : "Immediately pause all Department Admin logins"
            }
            side="top"
            align="right"
          >
            <Button
              variant={state.emergencyLockdown ? "gold" : "danger"}
              onClick={() => setLockConfirmOpen(true)}
            >
              {state.emergencyLockdown ? (
                <>
                  <Unlock className="w-4 h-4" />
                  Lift Emergency Lockdown
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  Activate Emergency Lockdown
                </>
              )}
            </Button>
          </Tooltip>
        </CardContent>
      </Card>

      {/* Create 1-Time Invite Dialog */}
      <Dialog
        open={inviteOpen}
        onClose={() => {
          setInviteOpen(false);
          setLastCreatedCode(null);
        }}
        title="Generate 1-Time Staff Invite Code"
        maxWidth="max-w-md"
      >
        {lastCreatedCode ? (
          <div className="space-y-4">
            <div className="p-4 rounded-[5px] bg-[#FAF2DE] dark:bg-[#2B2210] border border-[#E6D19C] dark:border-[#5C461B] text-center">
              <div className="text-[12px] font-bold text-[#8A6216] dark:text-[#E9CE8E]">
                Share Once with Staff Member
              </div>
              <div className="font-mono text-[22px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
                {lastCreatedCode}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => copyText(lastCreatedCode, "Invite code copied")}
              >
                <Copy className="w-3.5 h-3.5" />
                Copy Code
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setInviteOpen(false);
                  setLastCreatedCode(null);
                }}
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreateInvite} className="space-y-3.5">
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                Department Office
              </label>
              <select
                value={inviteDept}
                onChange={(e) => setInviteDept(e.target.value as AdminDepartment)}
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              >
                {ADMIN_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                Staff Designation
              </label>
              <input
                type="text"
                value={inviteDesignation}
                onChange={(e) => setInviteDesignation(e.target.value)}
                placeholder="e.g. Exam Controller"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                Lock to Specific Email (Optional — Recommended)
              </label>
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Leave blank or lock e.g. staff@gmail.com"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                Validity (Hours)
              </label>
              <input
                type="number"
                min={1}
                max={720}
                value={inviteHours}
                onChange={(e) => setInviteHours(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setInviteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="gold">
                <ShieldCheck className="w-3.5 h-3.5" />
                Generate Invite
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      {/* Direct Register Staff / Admin Dialog */}
      <Dialog
        open={registerStaffOpen}
        onClose={() => setRegisterStaffOpen(false)}
        title="Register Staff / Department Admin"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleRegisterStaff} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                Full Name *
              </label>
              <input
                type="text"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="e.g. Sadia Islam"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                Short Login ID *
              </label>
              <input
                type="text"
                value={regAdminId}
                onChange={(e) => setRegAdminId(e.target.value)}
                placeholder="e.g. sadia or acc01"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                Email Address (Optional)
              </label>
              <input
                type="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="staff@college.edu"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                Employee ID (Optional)
              </label>
              <input
                type="text"
                value={regEmployeeId}
                onChange={(e) => setRegEmployeeId(e.target.value)}
                placeholder="e.g. EMP-2026-09"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                Department / Role
              </label>
              <select
                value={regDept}
                onChange={(e) =>
                  setRegDept(e.target.value as AdminDepartment | "Super Admin")
                }
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              >
                {ADMIN_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
                <option value="Super Admin">Super Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                Designation (Optional)
              </label>
              <input
                type="text"
                value={regDesignation}
                onChange={(e) => setRegDesignation(e.target.value)}
                placeholder="e.g. Accounts Officer"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                Phone Number *
              </label>
              <input
                type="text"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="017XX-XXXXXX"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                Password *
              </label>
              <PasswordInput
                value={regPass}
                onChange={(e) => setRegPass(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
            </div>
          </div>
          <p className="text-[12px] text-[#5B6478] dark:text-[#94A3B8]">
            This account activates immediately. The staff member can sign in using either their{" "}
            <strong className="text-[#16233F] dark:text-[#E9CE8E]">Short Login ID</strong> or Email.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setRegisterStaffOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" variant="gold">
              <UserPlus className="w-3.5 h-3.5" />
              Create Staff Account
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Edit Short Login ID & Email Dialog */}
      <Dialog
        open={Boolean(identityTarget)}
        onClose={() => setIdentityTarget(null)}
        title={identityTarget ? `Update Login IDs — ${identityTarget.fullName}` : "Update Login IDs"}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveIdentity} className="space-y-3.5">
          <div>
            <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
              Short Login ID *
            </label>
            <input
              type="text"
              value={editAdminId}
              onChange={(e) => setEditAdminId(e.target.value)}
              placeholder="e.g. habib or acc01"
              className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[14px]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
              Email Address (Optional)
            </label>
            <input
              type="email"
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              placeholder="Leave blank if logging in with Short ID only"
              className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
              Employee ID (Optional)
            </label>
            <input
              type="text"
              value={editEmployeeId}
              onChange={(e) => setEditEmployeeId(e.target.value)}
              placeholder="e.g. EMP-2026-01"
              className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[14px]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setIdentityTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" variant="gold">
              Save IDs
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Add Co-Super Admin Dialog */}
      <Dialog
        open={addSuperOpen}
        onClose={() => setAddSuperOpen(false)}
        title="Add Co-Super Admin"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAddSuperAdmin} className="space-y-3.5">
          <div>
            <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
              Full Name
            </label>
            <input
              type="text"
              value={saName}
              onChange={(e) => setSaName(e.target.value)}
              placeholder="e.g. Principal Dr. Karim"
              className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
              Short Login ID (Optional)
            </label>
            <input
              type="text"
              value={saCustomId}
              onChange={(e) => setSaCustomId(e.target.value)}
              placeholder="e.g. principal or karim01"
              className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[14px]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
              Email Address (Optional if Short ID set)
            </label>
            <input
              type="email"
              value={saEmail}
              onChange={(e) => setSaEmail(e.target.value)}
              placeholder="name@gmail.com or @college.edu"
              className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
              Phone Number
            </label>
            <input
              type="text"
              value={saPhone}
              onChange={(e) => setSaPhone(e.target.value)}
              placeholder="017XX-XXXXXX"
              className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
              Initial Password
            </label>
            <PasswordInput
              value={saPass}
              onChange={(e) => setSaPass(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setAddSuperOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Create Super Admin
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Emergency Lockdown Confirmation */}
      <ConfirmDialog
        open={lockConfirmOpen}
        onClose={() => setLockConfirmOpen(false)}
        onConfirm={toggleEmergencyLockdown}
        title={
          state.emergencyLockdown
            ? "Lift Emergency Lockdown?"
            : "Activate Emergency Lockdown?"
        }
        message={
          state.emergencyLockdown
            ? "Department staff will immediately regain access to their assigned offices."
            : "All department staff will be blocked from signing in or using admin tools until you lift lockdown. Super Admins remain unaffected."
        }
        confirmLabel={state.emergencyLockdown ? "Lift Lockdown" : "Activate Lockdown"}
        tone={state.emergencyLockdown ? "gold" : "danger"}
      />
    </div>
  );
}
