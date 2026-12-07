import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Edit3,
  FileCheck2,
  GraduationCap,
  Plus,
  Printer,
  Save,
  Search,
  ShieldCheck,
  Sliders,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import {
  ALL_STUDENT_PERMISSIONS,
  ALL_TEACHER_PERMISSIONS,
  GpaCalculator,
  STUDENT_PERMISSION_META,
  TEACHER_PERMISSION_META,
  type AdmissionApplicant,
  type ApplicantDocumentsChecklist,
  type Student,
  type StudentPermissionKey,
  type Teacher,
  type TeacherPermissionKey,
} from "@/src/types/cms";
import { Button } from "@/src/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/src/components/ui/Card";
import { StatusTag } from "@/src/components/ui/Badge";
import { ConfirmDialog, Dialog } from "@/src/components/ui/Dialog";
import { DetailDrawer } from "@/src/components/ui/DetailDrawer";
import { PasswordInput } from "@/src/components/ui/PasswordInput";
import { Tooltip } from "@/src/components/ui/Tooltip";
import { EmptyState } from "@/src/components/ui/LedgerStates";
import { PrintDocumentModal, type PrintableDoc } from "@/src/components/shared/PrintDocumentModal";

/**
 * AdminPeopleViews
 * ----------------
 * 1. AdminTeacherView - Onboard faculty, search/filter, inspect/edit profile & assigned classes, and delete
 * 2. AdminStudentView - Enroll students, search & class/status filter, edit drawer, delete & SSC merit queue
 */

// -----------------------------------------------------------------------------
// 1. Faculty / Teacher Management
// -----------------------------------------------------------------------------
export function AdminTeacherView() {
  const { state, isSuperAdmin, createTeacher, updateTeacher, deleteTeacher, pushToast } = useCms();

  // Onboarding state
  const [fullName, setFullName] = useState("");
  const [teacherCode, setTeacherCode] = useState("");
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("teacher123");
  const [phone, setPhone] = useState("");
  const [department, setDepartment] = useState("Science");
  const [subject, setSubject] = useState("Physics");
  const [accessLevel, setAccessLevel] = useState<"Class Teacher" | "Subject Teacher">("Subject Teacher");

  // Search, filter, inspect/edit & delete state
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("All");
  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null);
  const [editingTeacher, setEditingTeacher] = useState(false);
  const [deleteTeacherTarget, setDeleteTeacherTarget] = useState<Teacher | null>(null);

  // Separate Teacher Section & Portal Access Control state
  const [accessSearch, setAccessSearch] = useState("");
  const [accessTeacherId, setAccessTeacherId] = useState<string>("");
  const accessSectionRef = useRef<HTMLDivElement | null>(null);

  // Teacher edit form draft
  const [tFullName, setTFullName] = useState("");
  const [tTeacherCode, setTTeacherCode] = useState("");
  const [tUserId, setTUserId] = useState("");
  const [tEmail, setTEmail] = useState("");
  const [tPhone, setTPhone] = useState("");
  const [tDept, setTDept] = useState("Science");
  const [tSubject, setTSubject] = useState("");
  const [tAccess, setTAccess] = useState<"Class Teacher" | "Subject Teacher">("Subject Teacher");
  const [tQualification, setTQualification] = useState("");
  const [tCvSummary, setTCvSummary] = useState("");
  const [tAssignedClasses, setTAssignedClasses] = useState<string[]>([]);
  const [tPortalPerms, setTPortalPerms] = useState<TeacherPermissionKey[]>([...ALL_TEACHER_PERMISSIONS]);

  const selectedTeacher = state.teachers.find((t) => t.id === selectedTeacherId) || null;

  useEffect(() => {
    if (selectedTeacher) {
      setTFullName(selectedTeacher.fullName);
      setTTeacherCode(selectedTeacher.teacherCode);
      setTUserId(selectedTeacher.userId);
      setTEmail(selectedTeacher.email || "");
      setTPhone(selectedTeacher.phone);
      setTDept(selectedTeacher.department);
      setTSubject(selectedTeacher.subject);
      setTAccess(selectedTeacher.accessLevel);
      setTQualification(selectedTeacher.qualification);
      setTCvSummary(selectedTeacher.cvSummary);
      setTAssignedClasses(selectedTeacher.assignedClasses || []);
      setTPortalPerms(selectedTeacher.portalPermissions || [...ALL_TEACHER_PERMISSIONS]);
      setEditingTeacher(false);
    }
  }, [selectedTeacherId]);

  const filteredTeachers = state.teachers.filter((t) => {
    const matchesDept = deptFilter === "All" || t.department === deptFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      t.fullName.toLowerCase().includes(q) ||
      t.teacherCode.toLowerCase().includes(q) ||
      t.subject.toLowerCase().includes(q) ||
      t.userId.toLowerCase().includes(q) ||
      (t.email || "").toLowerCase().includes(q);
    return matchesDept && matchesSearch;
  });

  const filteredAccessTeachers = useMemo(() => {
    const q = accessSearch.trim().toLowerCase();
    return state.teachers.filter(
      (t) =>
        !q ||
        t.fullName.toLowerCase().includes(q) ||
        t.teacherCode.toLowerCase().includes(q) ||
        t.userId.toLowerCase().includes(q) ||
        (t.email || "").toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q)
    );
  }, [state.teachers, accessSearch]);

  const activeAccessTeacher =
    filteredAccessTeachers.find((t) => t.id === accessTeacherId) ||
    state.teachers.find((t) => t.id === accessTeacherId) ||
    filteredAccessTeachers[0] ||
    state.teachers[0] ||
    null;

  const allSectionLabels = state.classes.map((c) => `${c.shortClass} · ${c.section}`);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !userId.trim() || !password) {
      pushToast("error", "Missing teacher details", "Enter name, Short Login ID, and password.");
      return;
    }
    await createTeacher({
      fullName: fullName.trim(),
      teacherCode: teacherCode.trim() || undefined,
      userId: userId.trim(),
      email: email.trim() || undefined,
      password,
      phone: phone.trim() || "01700-000000",
      department,
      subject: subject.trim() || "General",
      accessLevel,
      assignedClasses: allSectionLabels.length > 0 ? [allSectionLabels[0]] : ["1st Yr · A"],
      ...(isSuperAdmin ? { portalPermissions: [...ALL_TEACHER_PERMISSIONS] } : {}),
    });
    setFullName("");
    setTeacherCode("");
    setUserId("");
    setEmail("");
    setPhone("");
  };

  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeacher || !tFullName.trim() || !tUserId.trim()) {
      pushToast("error", "Required fields", "Teacher name and Short Login ID cannot be empty.");
      return;
    }
    await updateTeacher(selectedTeacher.id, {
      fullName: tFullName.trim(),
      teacherCode: tTeacherCode.trim() || undefined,
      userId: tUserId.trim(),
      email: tEmail.trim(),
      phone: tPhone.trim(),
      department: tDept,
      subject: tSubject.trim(),
      accessLevel: tAccess,
      qualification: tQualification.trim(),
      cvSummary: tCvSummary.trim(),
      assignedClasses: tAssignedClasses,
      ...(isSuperAdmin ? { portalPermissions: tPortalPerms } : {}),
    });
    setEditingTeacher(false);
  };

  const toggleClassAssignment = (sectionLabel: string) => {
    setTAssignedClasses((prev) =>
      prev.includes(sectionLabel) ? prev.filter((x) => x !== sectionLabel) : [...prev, sectionLabel]
    );
  };

  const togglePortalPermDraft = (perm: TeacherPermissionKey) => {
    setTPortalPerms((prev) =>
      prev.includes(perm) ? prev.filter((x) => x !== perm) : [...prev, perm]
    );
  };

  const handleToggleTeacherClassDirect = async (teacher: Teacher, sectionLabel: string) => {
    const current = teacher.assignedClasses || [];
    const next = current.includes(sectionLabel)
      ? current.filter((x) => x !== sectionLabel)
      : [...current, sectionLabel];
    await updateTeacher(teacher.id, { assignedClasses: next });
  };

  const handleToggleTeacherPortalPerm = async (
    teacher: Teacher,
    perm: TeacherPermissionKey
  ) => {
    const current = teacher.portalPermissions ?? [...ALL_TEACHER_PERMISSIONS];
    const next = current.includes(perm)
      ? current.filter((x) => x !== perm)
      : [...current, perm];
    await updateTeacher(teacher.id, { portalPermissions: next });
  };

  const openAccessControlFor = (teacherId: string) => {
    setAccessTeacherId(teacherId);
    accessSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="index-tab">Faculty Registry</div>
        <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
          Teacher Management
        </h1>
      </div>

      {isSuperAdmin && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="w-4.5 h-4.5 text-[#B8892B]" />
              Onboard New Faculty Member
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name"
                className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
              <input
                type="text"
                value={teacherCode}
                onChange={(e) => setTeacherCode(e.target.value)}
                placeholder="Teacher ID (e.g. TEA-121)"
                className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13.5px]"
              />
              <input
                type="text"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="Short Login ID (e.g. TEA-121 / mahad)"
                className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13.5px]"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address (Optional)"
                className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
              <PasswordInput
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Initial Password"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone (017XX-...)"
                className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              >
                {state.departments.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Primary Subject"
                className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
              <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-end gap-2">
                <select
                  value={accessLevel}
                  onChange={(e) =>
                    setAccessLevel(e.target.value as "Class Teacher" | "Subject Teacher")
                  }
                  className="w-48 px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                >
                  <option value="Subject Teacher">Subject Teacher</option>
                  <option value="Class Teacher">Class Teacher</option>
                </select>
                <Button type="submit" variant="gold">
                  <Plus className="w-4 h-4" />
                  Create Teacher
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Active Faculty Directory ({filteredTeachers.length})</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
            >
              <option value="All">All Departments</option>
              {state.departments.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-[#8C95A8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, code, ID..."
                className="w-full pl-8 pr-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                <tr>
                  <th className="py-2 pr-4">Code</th>
                  <th className="py-2 pr-4">Faculty Name & Login</th>
                  <th className="py-2 pr-4">Department & Subject</th>
                  <th className="py-2 pr-4">Assigned Sections</th>
                  <th className="py-2 pr-4">Access Scope</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                {filteredTeachers.map((t) => {
                  const permCount = (t.portalPermissions ?? ALL_TEACHER_PERMISSIONS).length;
                  return (
                    <tr key={t.id}>
                      <td className="py-2.5 pr-4 font-mono">{t.teacherCode}</td>
                      <td className="py-2.5 pr-4">
                        <div className="font-semibold">{t.fullName}</div>
                        <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">
                          ID: {t.userId}
                          {t.email ? ` · ${t.email}` : ""} · {t.phone}
                        </div>
                      </td>
                      <td className="py-2.5 pr-4">
                        {t.department} · {t.subject}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[12px]">
                        {t.assignedClasses.length > 0 ? t.assignedClasses.join(", ") : "Unassigned"}
                      </td>
                      <td className="py-2.5 pr-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusTag tone={t.accessLevel === "Class Teacher" ? "gold" : "navy"}>
                            {t.accessLevel}
                          </StatusTag>
                          {isSuperAdmin && (
                            <StatusTag tone={permCount === ALL_TEACHER_PERMISSIONS.length ? "green" : "gold"}>
                              {permCount}/{ALL_TEACHER_PERMISSIONS.length} sections
                            </StatusTag>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => openAccessControlFor(t.id)}
                          >
                            <Sliders className="w-3.5 h-3.5" />
                            {isSuperAdmin ? "Access" : "Sections"}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setSelectedTeacherId(t.id)}
                          >
                            Inspect
                          </Button>
                          {isSuperAdmin && (
                            <Tooltip label="Delete faculty account" side="top" align="right">
                              <button
                                type="button"
                                onClick={() => setDeleteTeacherTarget(t)}
                                aria-label={`Delete ${t.fullName}`}
                                className="p-1.5 rounded-[4px] text-[#8C95A8] hover:text-[#A6402A] hover:bg-[#FBEAE6]/60 dark:hover:bg-[#2F1512] cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </Tooltip>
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

      {/* Dedicated Teacher Section & Portal Access Control Matrix */}
      <div ref={accessSectionRef}>
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="w-4.5 h-4.5 text-[#B8892B]" />
                {isSuperAdmin
                  ? "Teacher Section & Portal Access Control"
                  : "Teacher Class Section Allocation"}
              </CardTitle>
              <p className="text-[12.5px] text-[#5B6478] dark:text-[#94A3B8] mt-0.5">
                {isSuperAdmin
                  ? "Configure which portal sections and class sections each teacher can access."
                  : "Assign or update which class sections each teacher teaches."}
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#8C95A8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={accessSearch}
                onChange={(e) => setAccessSearch(e.target.value)}
                placeholder="Search teacher name, ID, code..."
                className="w-full pl-8 pr-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {filteredAccessTeachers.length === 0 ? (
              <EmptyState
                title="No matching teachers"
                description={
                  isSuperAdmin
                    ? "Clear the search filter or onboard a teacher above."
                    : "Clear the search filter to view assigned faculty."
                }
              />
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {filteredAccessTeachers.map((t) => {
                    const selected = activeAccessTeacher?.id === t.id;
                    const count = (t.portalPermissions ?? ALL_TEACHER_PERMISSIONS).length;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setAccessTeacherId(t.id)}
                        className={`px-3 py-2 rounded-[4px] border text-left transition-colors cursor-pointer ${
                          selected
                            ? "border-[#B8892B] bg-[#FAF2DE] dark:bg-[#2B2210] dark:border-[#D6A844]"
                            : "border-[#E2DBC8] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729]"
                        }`}
                      >
                        <div className="text-[13px] font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                          {t.fullName}
                        </div>
                        <div className="text-[12px] text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                          ID: {t.userId}
                          {isSuperAdmin
                            ? ` · ${count}/${ALL_TEACHER_PERMISSIONS.length} sections`
                            : ""}{" "}
                          · {t.assignedClasses.length} class
                        </div>
                      </button>
                    );
                  })}
                </div>

                {activeAccessTeacher && (
                  <div className="p-4 rounded-[5px] border border-[#E2DBC8] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729] space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-[15px]">
                          {activeAccessTeacher.fullName} ·{" "}
                          <span className="text-[#B8892B]">
                            {activeAccessTeacher.department} ({activeAccessTeacher.subject})
                          </span>
                        </div>
                        <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                          ID: {activeAccessTeacher.userId}
                          {activeAccessTeacher.email ? ` · ${activeAccessTeacher.email}` : ""} ·{" "}
                          {activeAccessTeacher.teacherCode}
                        </div>
                      </div>
                      {isSuperAdmin && (
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            size="sm"
                            variant="gold"
                            onClick={() =>
                              updateTeacher(activeAccessTeacher.id, {
                                portalPermissions: [...ALL_TEACHER_PERMISSIONS],
                              })
                            }
                          >
                            Full Portal Access
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              updateTeacher(activeAccessTeacher.id, {
                                portalPermissions: ["dashboard", "classes", "attendance", "marks", "profile"],
                              })
                            }
                          >
                            Attendance & Marks Only
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Part A: Assigned Class Sections */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[12.5px] font-bold text-[#16233F] dark:text-[#E2E8F0]">
                          Allowed Class Sections ({activeAccessTeacher.assignedClasses.length}/
                          {state.classes.length})
                        </div>
                        <div className="flex gap-2 text-[12px]">
                          <button
                            type="button"
                            onClick={() =>
                              updateTeacher(activeAccessTeacher.id, {
                                assignedClasses: allSectionLabels,
                              })
                            }
                            className="font-semibold text-[#B8892B] hover:underline cursor-pointer"
                          >
                            Select All Sections
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateTeacher(activeAccessTeacher.id, { assignedClasses: [] })
                            }
                            className="font-semibold text-[#5B6478] hover:underline cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {state.classes.map((c) => {
                          const label = `${c.shortClass} · ${c.section}`;
                          const active = activeAccessTeacher.assignedClasses.includes(label);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => handleToggleTeacherClassDirect(activeAccessTeacher, label)}
                              className={`px-3 py-1.5 rounded-[4px] text-[12.5px] font-semibold border cursor-pointer transition-colors ${
                                active
                                  ? "bg-[#16233F] text-[#E9CE8E] border-[#16233F] dark:bg-[#B8892B] dark:text-[#0E1729] dark:border-[#B8892B]"
                                  : "bg-white dark:bg-[#111B2E] border-[#DFD8C6] dark:border-[#253452] text-[#5B6478] dark:text-[#CBD5E1]"
                              }`}
                            >
                              {label} · Room {c.room}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Part B: Teacher Portal Sections (Super Admin only) */}
                    {isSuperAdmin && (
                      <div className="space-y-2">
                        <div className="text-[12.5px] font-bold text-[#16233F] dark:text-[#E2E8F0]">
                          Teacher Portal Sections (
                          {(activeAccessTeacher.portalPermissions ?? ALL_TEACHER_PERMISSIONS).length}/
                          {ALL_TEACHER_PERMISSIONS.length} enabled)
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                          {ALL_TEACHER_PERMISSIONS.map((perm) => {
                            const perms =
                              activeAccessTeacher.portalPermissions ?? ALL_TEACHER_PERMISSIONS;
                            const enabled = perms.includes(perm);
                            const meta = TEACHER_PERMISSION_META[perm];
                            return (
                              <button
                                key={perm}
                                type="button"
                                onClick={() =>
                                  handleToggleTeacherPortalPerm(activeAccessTeacher, perm)
                                }
                                className={`px-3 py-2.5 rounded-[4px] border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                                  enabled
                                    ? "border-[#2E7D4F]/50 bg-[#E6F4EC]/70 dark:bg-[#102E20] dark:border-[#1E5338]"
                                    : "border-[#E2DBC8] dark:border-[#253452] bg-white dark:bg-[#111B2E]"
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="text-[13.5px] font-semibold truncate">
                                    {meta.label}
                                  </div>
                                  <div className="text-[12px] text-[#475569] dark:text-[#CBD5E1]">
                                    {meta.description}
                                  </div>
                                </div>
                                <span
                                  className={`w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-white text-[11px] ${
                                    enabled ? "bg-[#2E7D4F]" : "bg-[#CBD5E1] dark:bg-[#334155]"
                                  }`}
                                >
                                  {enabled ? (
                                    <Check className="w-3.5 h-3.5" />
                                  ) : (
                                    <X className="w-3.5 h-3.5" />
                                  )}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Teacher Inspect / Edit Drawer */}
      <DetailDrawer
        open={Boolean(selectedTeacher)}
        onClose={() => setSelectedTeacherId(null)}
        title={selectedTeacher?.fullName || ""}
        subtitle={
          selectedTeacher
            ? `${selectedTeacher.teacherCode} · ${selectedTeacher.department} (${selectedTeacher.subject})`
            : undefined
        }
      >
        {selectedTeacher && (
          <div className="space-y-4 text-[13.5px]">
            <div className="flex items-center justify-between">
              <StatusTag tone={selectedTeacher.accessLevel === "Class Teacher" ? "gold" : "navy"}>
                {selectedTeacher.accessLevel}
              </StatusTag>
              <Button
                size="sm"
                variant={editingTeacher ? "ghost" : "gold"}
                onClick={() => setEditingTeacher((v) => !v)}
              >
                {editingTeacher ? (
                  <>
                    <X className="w-3.5 h-3.5" />
                    Cancel Edit
                  </>
                ) : (
                  <>
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit Faculty
                  </>
                )}
              </Button>
            </div>

            {editingTeacher ? (
              <form onSubmit={handleSaveTeacher} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-bold mb-1">Full Name</label>
                    <input
                      type="text"
                      value={tFullName}
                      onChange={(e) => setTFullName(e.target.value)}
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">Teacher ID</label>
                    <input
                      type="text"
                      value={tTeacherCode}
                      onChange={(e) => setTTeacherCode(e.target.value)}
                      placeholder="e.g. TEA-121"
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">Short Login ID</label>
                    <input
                      type="text"
                      value={tUserId}
                      onChange={(e) => setTUserId(e.target.value)}
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">Email Address (Optional)</label>
                    <input
                      type="email"
                      value={tEmail}
                      onChange={(e) => setTEmail(e.target.value)}
                      placeholder="teacher@college.edu"
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">Phone Number</label>
                    <input
                      type="text"
                      value={tPhone}
                      onChange={(e) => setTPhone(e.target.value)}
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">Department</label>
                    <select
                      value={tDept}
                      onChange={(e) => setTDept(e.target.value)}
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729]"
                    >
                      {state.departments.map((d) => (
                        <option key={d.id} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">Primary Subject</label>
                    <input
                      type="text"
                      value={tSubject}
                      onChange={(e) => setTSubject(e.target.value)}
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">Access Level</label>
                    <select
                      value={tAccess}
                      onChange={(e) =>
                        setTAccess(e.target.value as "Class Teacher" | "Subject Teacher")
                      }
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729]"
                    >
                      <option value="Subject Teacher">Subject Teacher</option>
                      <option value="Class Teacher">Class Teacher</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">Qualification</label>
                    <input
                      type="text"
                      value={tQualification}
                      onChange={(e) => setTQualification(e.target.value)}
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-bold mb-1.5">Assigned Class Sections</label>
                  <div className="flex flex-wrap gap-1.5">
                    {state.classes.map((c) => {
                      const label = `${c.shortClass} · ${c.section}`;
                      const active = tAssignedClasses.includes(label);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleClassAssignment(label)}
                          className={`px-2.5 py-1 rounded-[4px] text-[12px] font-semibold border cursor-pointer transition-colors ${
                            active
                              ? "bg-[#16233F] text-white border-[#16233F] dark:bg-[#B8892B] dark:text-[#0E1729] dark:border-[#B8892B]"
                              : "bg-white dark:bg-[#0E1729] border-[#DFD8C6] dark:border-[#253452] text-[#5B6478] dark:text-[#CBD5E1]"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {isSuperAdmin && (
                  <div>
                    <label className="block text-[12px] font-bold mb-1.5">Portal Sections Access</label>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_TEACHER_PERMISSIONS.map((perm) => {
                        const active = tPortalPerms.includes(perm);
                        return (
                          <button
                            key={perm}
                            type="button"
                            onClick={() => togglePortalPermDraft(perm)}
                            className={`px-2.5 py-1 rounded-[4px] text-[12px] font-semibold border cursor-pointer transition-colors ${
                              active
                                ? "bg-[#E6F4EC] text-[#1D5A36] border-[#2E7D4F]/50 dark:bg-[#102E20] dark:text-[#86EFAC]"
                                : "bg-white dark:bg-[#0E1729] border-[#DFD8C6] dark:border-[#253452] text-[#5B6478] dark:text-[#94A3B8]"
                            }`}
                          >
                            {TEACHER_PERMISSION_META[perm].label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[12px] font-bold mb-1">Academic Bio / CV Summary</label>
                  <textarea
                    rows={2}
                    value={tCvSummary}
                    onChange={(e) => setTCvSummary(e.target.value)}
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729]"
                  />
                </div>

                <Button type="submit" variant="gold" className="w-full">
                  <Save className="w-4 h-4" />
                  Save Changes
                </Button>
              </form>
            ) : (
              <>
                <div className="p-3 rounded-[4px] bg-white dark:bg-[#0E1729] border border-[#E2DBC8] dark:border-[#253452] space-y-2.5">
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#5B6478]">Teacher ID</span>
                    <span className="font-mono font-bold">{selectedTeacher.teacherCode}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#5B6478]">Short Login ID</span>
                    <span className="font-mono font-semibold">{selectedTeacher.userId}</span>
                  </div>
                  {selectedTeacher.email && (
                    <div className="flex justify-between">
                      <span className="font-semibold text-[#5B6478]">Email Address</span>
                      <span className="font-mono">{selectedTeacher.email}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#5B6478]">Phone</span>
                    <span className="font-mono font-bold">{selectedTeacher.phone}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#5B6478]">Qualification</span>
                    <span className="font-semibold text-right">{selectedTeacher.qualification}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#5B6478]">Joined Date</span>
                    <span className="font-mono">{selectedTeacher.joinedDate}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="font-semibold text-[#5B6478]">Assigned Sections</span>
                    <span className="font-mono text-right">
                      {selectedTeacher.assignedClasses.length > 0
                        ? selectedTeacher.assignedClasses.join(", ")
                        : "None"}
                    </span>
                  </div>
                  {isSuperAdmin && (
                    <div className="flex justify-between gap-4">
                      <span className="font-semibold text-[#5B6478]">Portal Modules</span>
                      <span className="font-mono text-right">
                        {(selectedTeacher.portalPermissions ?? ALL_TEACHER_PERMISSIONS).length}/
                        {ALL_TEACHER_PERMISSIONS.length} enabled
                      </span>
                    </div>
                  )}
                </div>
                <div className="p-3.5 rounded-[4px] bg-white dark:bg-[#0E1729] border border-[#E2DBC8] dark:border-[#253452]">
                  <div className="text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0]">
                    Faculty Summary
                  </div>
                  <div className="mt-1 text-[#5B6478] dark:text-[#CBD5E1]">
                    {selectedTeacher.cvSummary}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </DetailDrawer>

      <ConfirmDialog
        open={Boolean(deleteTeacherTarget)}
        onClose={() => setDeleteTeacherTarget(null)}
        onConfirm={async () => {
          if (deleteTeacherTarget) {
            if (selectedTeacherId === deleteTeacherTarget.id) setSelectedTeacherId(null);
            await deleteTeacher(deleteTeacherTarget.id);
          }
        }}
        title="Delete Teacher Account"
        message={`Permanently remove "${deleteTeacherTarget?.fullName || ""}" (${deleteTeacherTarget?.teacherCode || ""}) from faculty directory and revoke login access?`}
        confirmLabel="Delete Teacher"
        tone="danger"
      />
    </div>
  );
}

// -----------------------------------------------------------------------------
// 2. Student Directory & SSC Merit List Admissions
// -----------------------------------------------------------------------------
export function AdminStudentView() {
  const {
    state,
    currentUser,
    isSuperAdmin,
    createStudent,
    updateStudent,
    promoteStudents,
    bulkUpdateStudentPermissions,
    deleteStudent,
    admitApplicant,
    updateApplicantStatus,
    pushToast,
  } = useCms();

  const isAcademicOffice = !isSuperAdmin && currentUser?.adminDepartment === "Academic Office";

  const defaultSection = state.classes[0]
    ? `${state.classes[0].shortClass} · ${state.classes[0].section}`
    : "1st Yr · A";

  const [tab, setTab] = useState<"directory" | "merit">("directory");
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [editingStudent, setEditingStudent] = useState(false);
  const [deleteStudentTarget, setDeleteStudentTarget] = useState<Student | null>(null);

  // Academic Office: Class / Section Transfer & Batch Promotion state
  const firstSecondYear = state.classes.find((c) => c.shortClass.includes("2nd"));
  const [promoMode, setPromoMode] = useState<"batch" | "single">("batch");
  const [promoFromSection, setPromoFromSection] = useState(defaultSection);
  const [promoSingleStudentId, setPromoSingleStudentId] = useState(state.students[0]?.id || "");
  const [promoToSection, setPromoToSection] = useState(
    firstSecondYear ? `${firstSecondYear.shortClass} · ${firstSecondYear.section}` : defaultSection
  );
  const [promoToDept, setPromoToDept] = useState("");

  // Enroll form state
  const [fullName, setFullName] = useState("");
  const [roll, setRoll] = useState("");
  const [userId, setUserId] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [password, setPassword] = useState("student123");
  const [classSection, setClassSection] = useState(defaultSection);
  const [department, setDepartment] = useState("Science");
  const [guardianContact, setGuardianContact] = useState("");

  // Edit drawer draft
  const [sName, setSName] = useState("");
  const [sRoll, setSRoll] = useState("");
  const [sUserId, setSUserId] = useState("");
  const [sEmail, setSEmail] = useState("");
  const [sClass, setSClass] = useState(defaultSection);
  const [sDept, setSDept] = useState("Science");
  const [sStatus, setSStatus] = useState<Student["status"]>("Active");
  const [sGuardianName, setSGuardianName] = useState("");
  const [sGuardianPhone, setSGuardianPhone] = useState("");
  const [sBlood, setSBlood] = useState("");
  const [sAddress, setSAddress] = useState("");
  const [sPortalPerms, setSPortalPerms] = useState<StudentPermissionKey[]>([...ALL_STUDENT_PERMISSIONS]);

  // Student Portal Section & Access Control state
  const [stuAccessSearch, setStuAccessSearch] = useState("");
  const [stuAccessClassFilter, setStuAccessClassFilter] = useState("All");
  const [stuAccessStudentId, setStuAccessStudentId] = useState("");
  const stuAccessSectionRef = useRef<HTMLDivElement | null>(null);

  const selectedStudent = state.students.find((s) => s.id === selectedStudentId) || null;

  useEffect(() => {
    if (selectedStudent) {
      setSName(selectedStudent.fullName);
      setSRoll(selectedStudent.roll);
      setSUserId(selectedStudent.userId);
      setSEmail(selectedStudent.email || "");
      setSClass(selectedStudent.classSection);
      setSDept(selectedStudent.department);
      setSStatus(selectedStudent.status);
      setSGuardianName(selectedStudent.guardianName);
      setSGuardianPhone(selectedStudent.guardianContact);
      setSBlood(selectedStudent.bloodGroup);
      setSAddress(selectedStudent.address);
      setSPortalPerms(selectedStudent.portalPermissions ?? [...ALL_STUDENT_PERMISSIONS]);
      setEditingStudent(false);
    }
  }, [selectedStudentId]);

  const filteredAccessStudents = useMemo(() => {
    const q = stuAccessSearch.trim().toLowerCase();
    return state.students.filter((s) => {
      const matchClass = stuAccessClassFilter === "All" || s.classSection === stuAccessClassFilter;
      const matchQuery =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.roll.toLowerCase().includes(q) ||
        s.userId.toLowerCase().includes(q) ||
        s.classSection.toLowerCase().includes(q);
      return matchClass && matchQuery;
    });
  }, [state.students, stuAccessSearch, stuAccessClassFilter]);

  const activeAccessStudent =
    filteredAccessStudents.find((s) => s.id === stuAccessStudentId) ||
    state.students.find((s) => s.id === stuAccessStudentId) ||
    filteredAccessStudents[0] ||
    state.students[0] ||
    null;

  const handleToggleStudentPortalPerm = async (student: Student, perm: StudentPermissionKey) => {
    const current = student.portalPermissions ?? [...ALL_STUDENT_PERMISSIONS];
    const next = current.includes(perm)
      ? current.filter((x) => x !== perm)
      : [...current, perm];
    await updateStudent(student.id, { portalPermissions: next });
  };

  const toggleStudentPermDraft = (perm: StudentPermissionKey) => {
    setSPortalPerms((prev) =>
      prev.includes(perm) ? prev.filter((x) => x !== perm) : [...prev, perm]
    );
  };

  const openStudentAccessFor = (studentId: string) => {
    setStuAccessStudentId(studentId);
    stuAccessSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const filtered = state.students.filter((s) => {
    const matchesClass = classFilter === "All" || s.classSection === classFilter;
    const matchesStatus = statusFilter === "All" || s.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      s.fullName.toLowerCase().includes(q) ||
      s.roll.toLowerCase().includes(q) ||
      s.userId.toLowerCase().includes(q) ||
      (s.email || "").toLowerCase().includes(q) ||
      s.classSection.toLowerCase().includes(q) ||
      s.guardianContact.toLowerCase().includes(q);
    return matchesClass && matchesStatus && matchesSearch;
  });

  const meritSorted = GpaCalculator.sortMeritList(state.applicants);

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !roll.trim() || !userId.trim()) {
      pushToast("error", "Student details required", "Enter Full Name, Roll, and Short Login ID.");
      return;
    }
    await createStudent({
      fullName: fullName.trim(),
      roll: roll.trim(),
      userId: userId.trim(),
      email: studentEmail.trim() || undefined,
      password,
      classSection,
      department,
      guardianContact: guardianContact.trim() || "01700-000000",
    });
    setFullName("");
    setRoll("");
    setUserId("");
    setStudentEmail("");
    setGuardianContact("");
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !sName.trim() || !sRoll.trim() || !sUserId.trim()) {
      pushToast("error", "Required fields", "Full name, roll, and Short Login ID are required.");
      return;
    }
    await updateStudent(selectedStudent.id, {
      fullName: sName.trim(),
      roll: sRoll.trim(),
      userId: sUserId.trim(),
      email: sEmail.trim(),
      classSection: sClass,
      department: sDept,
      status: sStatus,
      guardianName: sGuardianName.trim(),
      guardianContact: sGuardianPhone.trim(),
      bloodGroup: sBlood.trim(),
      address: sAddress.trim(),
      ...(isSuperAdmin ? { portalPermissions: sPortalPerms } : {}),
    });
    setEditingStudent(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="index-tab">Student Ledger</div>
          <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
            Student Management & Admissions
          </h1>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant={tab === "directory" ? "primary" : "ghost"}
            onClick={() => setTab("directory")}
          >
            Enrolled ({state.students.length})
          </Button>
          <Button
            size="sm"
            variant={tab === "merit" ? "primary" : "ghost"}
            onClick={() => setTab("merit")}
          >
            Merit Queue ({state.applicants.filter((a) => a.status === "Pending").length})
          </Button>
        </div>
      </div>

      {tab === "directory" ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GraduationCap className="w-4.5 h-4.5 text-[#B8892B]" />
                Direct Student Enrollment
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleEnroll} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Student Full Name"
                  className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                />
                <input
                  type="text"
                  value={roll}
                  onChange={(e) => setRoll(e.target.value)}
                  placeholder="Class Roll (e.g. 107)"
                  className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[14px]"
                />
                <input
                  type="text"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder="Short Login ID (e.g. stu107)"
                  className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13.5px]"
                />
                <input
                  type="email"
                  value={studentEmail}
                  onChange={(e) => setStudentEmail(e.target.value)}
                  placeholder="Email Address (Optional)"
                  className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                />
                <PasswordInput
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                />
                <select
                  value={classSection}
                  onChange={(e) => setClassSection(e.target.value)}
                  className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                >
                  {state.classes.map((c) => {
                    const label = `${c.shortClass} · ${c.section}`;
                    return (
                      <option key={c.id} value={label}>
                        {label}
                      </option>
                    );
                  })}
                </select>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                >
                  {state.departments.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={guardianContact}
                    onChange={(e) => setGuardianContact(e.target.value)}
                    placeholder="Guardian Phone"
                    className="flex-1 min-w-0 px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                  />
                  <Button type="submit" variant="gold">
                    <Plus className="w-4 h-4" />
                    Enroll
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {isAcademicOffice && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ArrowUpRight className="w-4.5 h-4.5 text-[#B8892B]" />
                  Class / Section Transfer & Year Promotion (1st Yr → 2nd Yr)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (promoMode === "batch") {
                      if (!promoFromSection || !promoToSection) return;
                      if (promoFromSection === promoToSection && !promoToDept) {
                        pushToast("error", "Choose a different target section");
                        return;
                      }
                      await promoteStudents({
                        fromClassSection: promoFromSection,
                        toClassSection: promoToSection,
                        toDepartment: promoToDept || undefined,
                      });
                    } else {
                      if (!promoSingleStudentId || !promoToSection) return;
                      await promoteStudents({
                        studentIds: [promoSingleStudentId],
                        toClassSection: promoToSection,
                        toDepartment: promoToDept || undefined,
                      });
                    }
                  }}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
                >
                  <select
                    value={promoMode}
                    onChange={(e) => setPromoMode(e.target.value as "batch" | "single")}
                    className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px] font-semibold"
                  >
                    <option value="batch">Batch Promote Whole Section</option>
                    <option value="single">Transfer Single Student</option>
                  </select>
                  {promoMode === "batch" ? (
                    <select
                      value={promoFromSection}
                      onChange={(e) => setPromoFromSection(e.target.value)}
                      className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                    >
                      {state.classes.map((c) => {
                        const label = `${c.shortClass} · ${c.section}`;
                        return (
                          <option key={c.id} value={label}>
                            From: {label}
                          </option>
                        );
                      })}
                    </select>
                  ) : (
                    <select
                      value={promoSingleStudentId}
                      onChange={(e) => setPromoSingleStudentId(e.target.value)}
                      className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                    >
                      {state.students.map((s) => (
                        <option key={s.id} value={s.id}>
                          Roll {s.roll} · {s.fullName} ({s.classSection})
                        </option>
                      ))}
                    </select>
                  )}
                  <select
                    value={promoToSection}
                    onChange={(e) => setPromoToSection(e.target.value)}
                    className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                  >
                    {state.classes.map((c) => {
                      const label = `${c.shortClass} · ${c.section}`;
                      return (
                        <option key={c.id} value={label}>
                          To: {label} ({c.department || "Gen"})
                        </option>
                      );
                    })}
                  </select>
                  <select
                    value={promoToDept}
                    onChange={(e) => setPromoToDept(e.target.value)}
                    className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                  >
                    <option value="">Keep Current Department</option>
                    {state.departments.map((d) => (
                      <option key={d.id} value={d.name}>
                        Change Dept → {d.name}
                      </option>
                    ))}
                  </select>
                  <Button type="submit" variant="gold">
                    <ArrowUpRight className="w-4 h-4" />
                    {promoMode === "batch" ? "Promote Section" : "Transfer Student"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Student Directory ({filtered.length})</CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                >
                  <option value="All">All Classes</option>
                  {state.classes.map((c) => {
                    const label = `${c.shortClass} · ${c.section}`;
                    return (
                      <option key={c.id} value={label}>
                        {label}
                      </option>
                    );
                  })}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                >
                  <option value="All">All Statuses</option>
                  <option value="Active">Active</option>
                  <option value="Fee Due">Fee Due</option>
                  <option value="On Leave">On Leave</option>
                </select>
                <div className="relative w-56">
                  <Search className="w-3.5 h-3.5 text-[#8C95A8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name, roll, phone..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13.5px]">
                  <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                    <tr>
                      <th className="py-2 pr-4">Roll</th>
                      <th className="py-2 pr-4">Student Name</th>
                      <th className="py-2 pr-4">Class / Dept</th>
                      <th className="py-2 pr-4">Guardian Phone</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                    {filtered.map((s) => {
                      const permCount = (s.portalPermissions ?? ALL_STUDENT_PERMISSIONS).length;
                      return (
                      <tr key={s.id}>
                        <td className="py-2.5 pr-4 font-mono font-semibold">{s.roll}</td>
                        <td className="py-2.5 pr-4">
                          <div className="font-semibold">{s.fullName}</div>
                          <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">
                            ID: {s.userId}
                            {s.email ? ` · ${s.email}` : ""}
                            {isSuperAdmin ? ` · ${permCount}/${ALL_STUDENT_PERMISSIONS.length} sections` : ""}
                          </div>
                        </td>
                        <td className="py-2.5 pr-4">
                          {s.classSection} · {s.department}
                        </td>
                        <td className="py-2.5 pr-4 font-mono font-bold text-[13px]">
                          {s.guardianContact}
                        </td>
                        <td className="py-2.5 pr-4">
                          <StatusTag tone={s.status === "Active" ? "green" : s.status === "Fee Due" ? "red" : "gold"}>
                            {s.status}
                          </StatusTag>
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {isSuperAdmin && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => openStudentAccessFor(s.id)}
                              >
                                <Sliders className="w-3.5 h-3.5" />
                                Access
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setSelectedStudentId(s.id)}
                            >
                              Inspect
                            </Button>
                            <Tooltip label="Delete student" side="top" align="right">
                              <button
                                type="button"
                                onClick={() => setDeleteStudentTarget(s)}
                                aria-label={`Delete ${s.fullName}`}
                                className="p-1.5 rounded-[4px] text-[#8C95A8] hover:text-[#A6402A] hover:bg-[#FBEAE6]/60 dark:hover:bg-[#2F1512] cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </Tooltip>
                          </div>
                        </td>
                      </tr>
                    );})}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Student Portal Sections & Access Control (Super Admin Only) */}
          {isSuperAdmin && (
          <div ref={stuAccessSectionRef}>
            <Card>
              <CardHeader>
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <ShieldCheck className="w-4.5 h-4.5 text-[#B8892B]" />
                    Student Portal Sections & Access Control
                  </CardTitle>
                  <p className="text-[12.5px] text-[#5B6478] dark:text-[#94A3B8] mt-0.5">
                    Control which Student Portal sections each student or class section can access.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={stuAccessClassFilter}
                    onChange={(e) => setStuAccessClassFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  >
                    <option value="All">All Classes</option>
                    {state.classes.map((c) => {
                      const label = `${c.shortClass} · ${c.section}`;
                      return (
                        <option key={c.id} value={label}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                  <div className="relative w-full sm:w-56">
                    <Search className="w-3.5 h-3.5 text-[#8C95A8] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={stuAccessSearch}
                      onChange={(e) => setStuAccessSearch(e.target.value)}
                      placeholder="Search student name, roll, ID..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {filteredAccessStudents.length === 0 ? (
                  <EmptyState
                    title="No matching students"
                    description="Adjust the class or search filter to configure student portal access."
                  />
                ) : (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {filteredAccessStudents.map((s) => {
                        const selected = activeAccessStudent?.id === s.id;
                        const count = (s.portalPermissions ?? ALL_STUDENT_PERMISSIONS).length;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setStuAccessStudentId(s.id)}
                            className={`px-3 py-2 rounded-[4px] border text-left transition-colors cursor-pointer ${
                              selected
                                ? "border-[#B8892B] bg-[#FAF2DE] dark:bg-[#2B2210] dark:border-[#D6A844]"
                                : "border-[#E2DBC8] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729]"
                            }`}
                          >
                            <div className="text-[13px] font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                              {s.fullName}
                            </div>
                            <div className="text-[12px] text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                              Roll {s.roll} · {s.classSection} · {count}/{ALL_STUDENT_PERMISSIONS.length} sections
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {activeAccessStudent && (
                      <div className="p-4 rounded-[5px] border border-[#E2DBC8] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729] space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="font-semibold text-[15px]">
                              {activeAccessStudent.fullName} ·{" "}
                              <span className="text-[#B8892B]">
                                {activeAccessStudent.classSection} ({activeAccessStudent.department})
                              </span>
                            </div>
                            <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                              Roll {activeAccessStudent.roll} · ID: {activeAccessStudent.userId}
                              {activeAccessStudent.email ? ` · ${activeAccessStudent.email}` : ""}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            <Button
                              size="sm"
                              variant="gold"
                              onClick={() =>
                                updateStudent(activeAccessStudent.id, {
                                  portalPermissions: [...ALL_STUDENT_PERMISSIONS],
                                })
                              }
                            >
                              Full Portal Access
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                updateStudent(activeAccessStudent.id, {
                                  portalPermissions: [
                                    "dashboard",
                                    "attendance",
                                    "results",
                                    "routine",
                                    "assignments",
                                    "materials",
                                    "subjects",
                                    "profile",
                                  ],
                                })
                              }
                            >
                              Academics Only
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                updateStudent(activeAccessStudent.id, {
                                  portalPermissions: [
                                    "dashboard",
                                    "attendance",
                                    "results",
                                    "routine",
                                    "materials",
                                    "subjects",
                                    "profile",
                                  ],
                                })
                              }
                            >
                              Exam Hold (No Submit/Fees)
                            </Button>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-[12.5px] font-bold text-[#16233F] dark:text-[#E2E8F0]">
                              Allowed Student Portal Sections (
                              {(activeAccessStudent.portalPermissions ?? ALL_STUDENT_PERMISSIONS).length}/
                              {ALL_STUDENT_PERMISSIONS.length} enabled)
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  bulkUpdateStudentPermissions(
                                    activeAccessStudent.portalPermissions ?? [...ALL_STUDENT_PERMISSIONS],
                                    activeAccessStudent.classSection
                                  )
                                }
                              >
                                Apply This Setup to {activeAccessStudent.classSection}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  bulkUpdateStudentPermissions(
                                    activeAccessStudent.portalPermissions ?? [...ALL_STUDENT_PERMISSIONS],
                                    "ALL"
                                  )
                                }
                              >
                                Apply to All Students
                              </Button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                            {ALL_STUDENT_PERMISSIONS.map((perm) => {
                              const perms =
                                activeAccessStudent.portalPermissions ?? ALL_STUDENT_PERMISSIONS;
                              const enabled = perms.includes(perm);
                              const meta = STUDENT_PERMISSION_META[perm];
                              return (
                                <button
                                  key={perm}
                                  type="button"
                                  onClick={() =>
                                    handleToggleStudentPortalPerm(activeAccessStudent, perm)
                                  }
                                  className={`px-3 py-2.5 rounded-[4px] border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                                    enabled
                                      ? "border-[#2E7D4F]/50 bg-[#E6F4EC]/70 dark:bg-[#102E20] dark:border-[#1E5338]"
                                      : "border-[#E2DBC8] dark:border-[#253452] bg-white dark:bg-[#111B2E]"
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <div className="text-[13.5px] font-semibold truncate">
                                      {meta.label}
                                    </div>
                                    <div className="text-[12px] text-[#475569] dark:text-[#CBD5E1]">
                                      {meta.description}
                                    </div>
                                  </div>
                                  <span
                                    className={`w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-white text-[11px] ${
                                      enabled ? "bg-[#2E7D4F]" : "bg-[#CBD5E1] dark:bg-[#334155]"
                                    }`}
                                  >
                                    {enabled ? (
                                      <Check className="w-3.5 h-3.5" />
                                    ) : (
                                      <X className="w-3.5 h-3.5" />
                                    )}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </div>
          )}
        </>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>SSC Merit List Queue (Sorted by SSC GPA & Marks)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13.5px]">
                <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                  <tr>
                    <th className="py-2 pr-4">Applicant</th>
                    <th className="py-2 pr-4">SSC Roll / Board</th>
                    <th className="py-2 pr-4">Department</th>
                    <th className="py-2 pr-4 text-right">SSC GPA</th>
                    <th className="py-2 pr-4 text-right">Math/Sci</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                  {meritSorted.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 pr-4 font-semibold">{a.name}</td>
                      <td className="py-2.5 pr-4 font-mono text-[12px]">
                        {a.sscRoll} · {a.board}
                      </td>
                      <td className="py-2.5 pr-4">{a.department}</td>
                      <td className="py-2.5 pr-4 text-right font-mono font-bold">
                        {a.sscGpa.toFixed(2)}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono">{a.scienceMathMarks}</td>
                      <td className="py-2.5 text-right">
                        {a.status === "Pending" ? (
                          <div className="inline-flex items-center gap-1.5">
                            <Button size="sm" variant="gold" onClick={() => admitApplicant(a.id)}>
                              Admit to Roll
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => updateApplicantStatus(a.id, "Waitlisted")}
                            >
                              Waitlist
                            </Button>
                          </div>
                        ) : a.status === "Waitlisted" ? (
                          <div className="inline-flex items-center gap-1.5">
                            <StatusTag tone="gold">Waitlisted</StatusTag>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => updateApplicantStatus(a.id, "Pending")}
                            >
                              Reopen
                            </Button>
                          </div>
                        ) : (
                          <StatusTag tone="green">{a.status}</StatusTag>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Student Inspect / Edit Drawer */}
      <DetailDrawer
        open={Boolean(selectedStudent)}
        onClose={() => setSelectedStudentId(null)}
        title={selectedStudent?.fullName || ""}
        subtitle={
          selectedStudent
            ? `Roll ${selectedStudent.roll} · ${selectedStudent.classSection}`
            : undefined
        }
      >
        {selectedStudent && (
          <div className="space-y-4 text-[13.5px]">
            <div className="flex items-center justify-between">
              <StatusTag
                tone={
                  selectedStudent.status === "Active"
                    ? "green"
                    : selectedStudent.status === "Fee Due"
                      ? "red"
                      : "gold"
                }
              >
                {selectedStudent.status}
              </StatusTag>
              <Button
                size="sm"
                variant={editingStudent ? "ghost" : "gold"}
                onClick={() => setEditingStudent((v) => !v)}
              >
                {editingStudent ? (
                  <>
                    <X className="w-3.5 h-3.5" />
                    Cancel Edit
                  </>
                ) : (
                  <>
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit Student
                  </>
                )}
              </Button>
            </div>

            {editingStudent ? (
              <form onSubmit={handleSaveStudent} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-bold mb-1">Full Name</label>
                    <input
                      type="text"
                      value={sName}
                      onChange={(e) => setSName(e.target.value)}
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">Roll Number</label>
                    <input
                      type="text"
                      value={sRoll}
                      onChange={(e) => setSRoll(e.target.value)}
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">Short Login ID</label>
                    <input
                      type="text"
                      value={sUserId}
                      onChange={(e) => setSUserId(e.target.value)}
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">Email (Optional)</label>
                    <input
                      type="email"
                      value={sEmail}
                      onChange={(e) => setSEmail(e.target.value)}
                      placeholder="student@college.edu"
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">Class & Section</label>
                    <select
                      value={sClass}
                      onChange={(e) => setSClass(e.target.value)}
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729]"
                    >
                      {state.classes.map((c) => {
                        const label = `${c.shortClass} · ${c.section}`;
                        return (
                          <option key={c.id} value={label}>
                            {label}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">Department</label>
                    <select
                      value={sDept}
                      onChange={(e) => setSDept(e.target.value)}
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729]"
                    >
                      {state.departments.map((d) => (
                        <option key={d.id} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">Status</label>
                    <select
                      value={sStatus}
                      onChange={(e) => setSStatus(e.target.value as Student["status"])}
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729]"
                    >
                      <option value="Active">Active</option>
                      <option value="Fee Due">Fee Due</option>
                      <option value="On Leave">On Leave</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">Blood Group</label>
                    <input
                      type="text"
                      value={sBlood}
                      onChange={(e) => setSBlood(e.target.value)}
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">Guardian Name</label>
                    <input
                      type="text"
                      value={sGuardianName}
                      onChange={(e) => setSGuardianName(e.target.value)}
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">Guardian Phone</label>
                    <input
                      type="text"
                      value={sGuardianPhone}
                      onChange={(e) => setSGuardianPhone(e.target.value)}
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] font-bold mb-1">Residential Address</label>
                  <textarea
                    rows={2}
                    value={sAddress}
                    onChange={(e) => setSAddress(e.target.value)}
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729]"
                  />
                </div>
                {isSuperAdmin && (
                  <div>
                    <label className="block text-[12px] font-bold mb-1.5">Student Portal Sections</label>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_STUDENT_PERMISSIONS.map((perm) => {
                        const active = sPortalPerms.includes(perm);
                        return (
                          <button
                            key={perm}
                            type="button"
                            onClick={() => toggleStudentPermDraft(perm)}
                            className={`px-2.5 py-1 rounded-[4px] text-[12px] font-semibold border cursor-pointer transition-colors ${
                              active
                                ? "bg-[#E6F4EC] text-[#1D5A36] border-[#2E7D4F]/50 dark:bg-[#102E20] dark:text-[#86EFAC]"
                                : "bg-white dark:bg-[#0E1729] border-[#DFD8C6] dark:border-[#253452] text-[#5B6478] dark:text-[#94A3B8]"
                            }`}
                          >
                            {STUDENT_PERMISSION_META[perm].label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                <Button type="submit" variant="gold" className="w-full">
                  <Save className="w-4 h-4" />
                  Save Student Profile
                </Button>
              </form>
            ) : (
              <>
                <div className="p-3 rounded-[4px] bg-white dark:bg-[#0E1729] border border-[#E2DBC8] dark:border-[#253452] space-y-2.5">
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#5B6478]">Short Login ID</span>
                    <span className="font-mono font-semibold">{selectedStudent.userId}</span>
                  </div>
                  {selectedStudent.email && (
                    <div className="flex justify-between">
                      <span className="font-semibold text-[#5B6478]">Email</span>
                      <span className="font-mono">{selectedStudent.email}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#5B6478]">Department</span>
                    <span className="font-semibold">{selectedStudent.department}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#5B6478]">Guardian</span>
                    <span className="font-semibold">{selectedStudent.guardianName}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[14px] font-bold text-[#16233F] dark:text-[#E2E8F0]">
                      Guardian Phone Number
                    </span>
                    <span className="font-mono text-[14.5px] font-bold text-[#16233F] dark:text-[#F1F5F9]">
                      {selectedStudent.guardianContact}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#5B6478]">Blood Group / DOB</span>
                    <span className="font-mono">
                      {selectedStudent.bloodGroup} · {selectedStudent.dob}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#5B6478]">SSC GPA</span>
                    <span className="font-mono font-bold">{selectedStudent.sscGpa.toFixed(2)}</span>
                  </div>
                </div>
                <div className="p-3.5 rounded-[4px] bg-white dark:bg-[#0E1729] border border-[#E2DBC8] dark:border-[#253452]">
                  <div className="text-[14px] font-bold text-[#16233F] dark:text-[#E2E8F0]">
                    Address
                  </div>
                  <div className="mt-1 text-[14.5px] font-bold text-[#16233F] dark:text-[#F1F5F9]">
                    {selectedStudent.address}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </DetailDrawer>

      <ConfirmDialog
        open={Boolean(deleteStudentTarget)}
        onClose={() => setDeleteStudentTarget(null)}
        onConfirm={async () => {
          if (deleteStudentTarget) {
            if (selectedStudentId === deleteStudentTarget.id) setSelectedStudentId(null);
            await deleteStudent(deleteStudentTarget.id);
          }
        }}
        title="Delete Student Record"
        message={`Permanently remove "${deleteStudentTarget?.fullName || ""}" (Roll ${deleteStudentTarget?.roll || ""}) along with their login account and pending dues?`}
        confirmLabel="Delete Student"
        tone="danger"
      />
    </div>
  );
}

// -----------------------------------------------------------------------------
// 3. Dedicated Admissions & SSC Merit Queue Desk (Admission Office)
// -----------------------------------------------------------------------------
const SSC_BOARDS = [
  "Dhaka",
  "Rajshahi",
  "Chattogram",
  "Cumilla",
  "Sylhet",
  "Jashore",
  "Dinajpur",
  "Barishal",
  "Mymensingh",
  "Madrasah",
  "Technical",
];

const DEFAULT_APPLICANT_DOCS: ApplicantDocumentsChecklist = {
  sscMarksheet: false,
  sscAdmitCard: false,
  testimonial: false,
  birthCertOrNid: false,
  photo: false,
};

function normalizeApplicantStatus(
  status: AdmissionApplicant["status"]
): "New" | "Under Review" | "Accepted" | "Rejected" {
  if (status === "Pending") return "New";
  if (status === "Waitlisted") return "Under Review";
  if (status === "Admitted") return "Accepted";
  return status;
}

export function AdminAdmissionView() {
  const {
    state,
    currentUser,
    addApplicant,
    admitApplicant,
    updateApplicantDocuments,
    updateApplicantStatus,
    deleteApplicant,
    pushToast,
  } = useCms();

  const [name, setName] = useState("");
  const [sscRoll, setSscRoll] = useState("");
  const [board, setBoard] = useState("Dhaka");
  const [department, setDepartment] = useState(state.departments[0]?.name || "Science");
  const [sscGpa, setSscGpa] = useState("5.00");
  const [scienceMathMarks, setScienceMathMarks] = useState("180");
  const [phone, setPhone] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianContact, setGuardianContact] = useState("");

  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState<
    "All" | "New" | "Under Review" | "Accepted" | "Rejected"
  >("All");
  const [targetSectionMap, setTargetSectionMap] = useState<Record<string, string>>({});
  const [printDoc, setPrintDoc] = useState<PrintableDoc | null>(null);

  // Document verification modal state
  const [docApplicantId, setDocApplicantId] = useState<string | null>(null);
  const [docChecklist, setDocChecklist] = useState<ApplicantDocumentsChecklist>(DEFAULT_APPLICANT_DOCS);
  const [docNote, setDocNote] = useState("");

  const docApplicant = state.applicants.find((a) => a.id === docApplicantId) || null;

  const counts = useMemo(() => {
    let newCount = 0;
    let reviewCount = 0;
    let acceptedCount = 0;
    let rejectedCount = 0;
    for (const a of state.applicants) {
      const s = normalizeApplicantStatus(a.status);
      if (s === "New") newCount += 1;
      else if (s === "Under Review") reviewCount += 1;
      else if (s === "Accepted") acceptedCount += 1;
      else if (s === "Rejected") rejectedCount += 1;
    }
    return { newCount, reviewCount, acceptedCount, rejectedCount };
  }, [state.applicants]);

  const meritSorted = GpaCalculator.sortMeritList(state.applicants).filter((a) => {
    const normStatus = normalizeApplicantStatus(a.status);
    const matchDept = deptFilter === "All" || a.department === deptFilter;
    const matchStatus = statusFilter === "All" || normStatus === statusFilter;
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      a.name.toLowerCase().includes(q) ||
      a.sscRoll.toLowerCase().includes(q) ||
      a.board.toLowerCase().includes(q) ||
      (a.generatedStudentId || "").toLowerCase().includes(q);
    return matchDept && matchStatus && matchQ;
  });

  const handleRegisterApplicant = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericGpa = Number(sscGpa);
    const numericMarks = Number(scienceMathMarks) || 0;
    if (!name.trim() || !sscRoll.trim() || !numericGpa || numericGpa < 1 || numericGpa > 5) {
      pushToast("error", "Invalid applicant details", "Enter name, SSC roll, and GPA (1.00 - 5.00).");
      return;
    }
    const ok = await addApplicant({
      name: name.trim(),
      sscRoll: sscRoll.trim(),
      board,
      department,
      sscGpa: numericGpa,
      scienceMathMarks: numericMarks,
      phone: phone.trim() || undefined,
      guardianName: guardianName.trim() || undefined,
      guardianContact: guardianContact.trim() || undefined,
    });
    if (ok) {
      setName("");
      setSscRoll("");
      setPhone("");
      setGuardianName("");
      setGuardianContact("");
    }
  };

  const getDefaultSectionForDept = (deptName: string, assigned?: string) => {
    if (assigned) return assigned;
    const matching = state.classes.find((c) => (c.department || "") === deptName);
    if (matching) return `${matching.shortClass} · ${matching.section}`;
    const first = state.classes[0];
    return first ? `${first.shortClass} · ${first.section}` : "1st Yr · A";
  };

  const openDocumentModal = (app: AdmissionApplicant) => {
    setDocApplicantId(app.id);
    setDocChecklist({ ...DEFAULT_APPLICANT_DOCS, ...(app.documents || {}) });
    setDocNote(app.verificationNote || "");
  };

  const handleSaveDocuments = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docApplicant) return;
    await updateApplicantDocuments(docApplicant.id, docChecklist, docNote.trim());
    setDocApplicantId(null);
  };

  const handlePrintAdmissionReport = () => {
    const totalCap = state.classes.reduce((s, c) => s + c.capacity, 0);
    const openSeats = Math.max(0, totalCap - state.students.length);
    setPrintDoc({
      type: "report",
      title: "Admission & SSC Merit Report",
      subtitle: `Session ${state.settings.academicSession} · Applications, Verification & Seat Allocation`,
      generatedBy: currentUser?.name || "Admission Officer",
      kpis: [
        { label: "Total Applications", value: String(state.applicants.length) },
        { label: "New / Under Review", value: `${counts.newCount} / ${counts.reviewCount}` },
        { label: "Accepted / Enrolled", value: String(counts.acceptedCount) },
        { label: "Open Campus Seats", value: `${openSeats}/${totalCap}` },
      ],
      columns: [
        "Applicant",
        "SSC Roll & Board",
        "Dept",
        "GPA",
        "Docs Verification",
        "Status",
        "Allocated Section / ID",
      ],
      rows: meritSorted.map((a) => {
        const docsCount = Object.values(a.documents || {}).filter(Boolean).length;
        return [
          a.name,
          `${a.sscRoll} · ${a.board}`,
          a.department,
          a.sscGpa.toFixed(2),
          `${a.verificationStatus || "Unverified"} (${docsCount}/5)`,
          normalizeApplicantStatus(a.status),
          a.generatedStudentId
            ? `${a.assignedSection || ""} · ${a.generatedStudentId} (Roll ${a.generatedRoll || "-"})`
            : a.assignedSection || "Pending Allocation",
        ];
      }),
      footerNote: "Generated by Admission Office. Merit list sorted by SSC GPA descending and subject marks.",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="index-tab">Admission Office</div>
          <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
            Admissions, Verification & SSC Merit Desk
          </h1>
          <p className="text-[13.5px] text-[#5B6478] dark:text-[#94A3B8]">
            Track applications, verify SSC documents, allocate section seats, confirm admission & issue Student IDs.
          </p>
        </div>
        <Button size="sm" variant="gold" onClick={handlePrintAdmissionReport}>
          <Printer className="w-4 h-4" />
          Admission Report
        </Button>
      </div>

      {/* Application Status Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-3.5 rounded-[5px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E]">
          <div className="text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]">New Applications</div>
          <div className="font-display text-[24px] font-bold text-[#B8892B] mt-0.5">{counts.newCount}</div>
        </div>
        <div className="p-3.5 rounded-[5px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E]">
          <div className="text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]">Under Review</div>
          <div className="font-display text-[24px] font-bold text-[#16233F] dark:text-[#E2E8F0] mt-0.5">
            {counts.reviewCount}
          </div>
        </div>
        <div className="p-3.5 rounded-[5px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E]">
          <div className="text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]">Accepted / Enrolled</div>
          <div className="font-display text-[24px] font-bold text-[#1D5E3A] dark:text-[#4ADE80] mt-0.5">
            {counts.acceptedCount}
          </div>
        </div>
        <div className="p-3.5 rounded-[5px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E]">
          <div className="text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]">Rejected</div>
          <div className="font-display text-[24px] font-bold text-[#A6402A] dark:text-[#FCA5A5] mt-0.5">
            {counts.rejectedCount}
          </div>
        </div>
      </div>

      {/* Live Section Seat Capacity Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {state.classes.map((cls) => {
          const label = `${cls.shortClass} · ${cls.section}`;
          const enrolled = state.students.filter((s) => s.classSection === label).length;
          const remaining = Math.max(0, cls.capacity - enrolled);
          return (
            <div
              key={cls.id}
              className="p-3.5 rounded-[5px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-bold text-[16px] text-[#16233F] dark:text-[#F1F5F9]">
                  {label}
                </span>
                <StatusTag tone={remaining > 5 ? "green" : remaining > 0 ? "gold" : "red"}>
                  {remaining} open
                </StatusTag>
              </div>
              <div className="text-[12px] text-[#5B6478] dark:text-[#94A3B8] mt-1">
                {cls.department || "General"} · Room {cls.room}
              </div>
              <div className="font-mono text-[12px] font-semibold text-[#16233F] dark:text-[#E9CE8E] mt-1.5">
                {enrolled} / {cls.capacity} seats filled
              </div>
            </div>
          );
        })}
      </div>

      {/* Register New SSC Applicant */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="w-4.5 h-4.5 text-[#B8892B]" />
            Register New Admission Applicant
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleRegisterApplicant}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
          >
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Applicant Full Name"
              className="lg:col-span-2 px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
            />
            <input
              type="text"
              value={sscRoll}
              onChange={(e) => setSscRoll(e.target.value)}
              placeholder="SSC Roll (e.g. 142099)"
              className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[14px]"
            />
            <select
              value={board}
              onChange={(e) => setBoard(e.target.value)}
              className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
            >
              {SSC_BOARDS.map((b) => (
                <option key={b} value={b}>
                  {b} Board
                </option>
              ))}
            </select>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
            >
              {state.departments.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                type="number"
                step="0.01"
                min={1}
                max={5}
                value={sscGpa}
                onChange={(e) => setSscGpa(e.target.value)}
                placeholder="GPA"
                title="SSC GPA (1.00 - 5.00)"
                className="w-20 px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[14px]"
              />
              <input
                type="number"
                min={0}
                max={200}
                value={scienceMathMarks}
                onChange={(e) => setScienceMathMarks(e.target.value)}
                placeholder="Marks"
                title="Math/Science/Group Marks"
                className="flex-1 min-w-0 px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[14px]"
              />
            </div>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Applicant Phone (Optional)"
              className="lg:col-span-2 px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
            />
            <input
              type="text"
              value={guardianName}
              onChange={(e) => setGuardianName(e.target.value)}
              placeholder="Guardian Name (Optional)"
              className="lg:col-span-2 px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
            />
            <input
              type="text"
              value={guardianContact}
              onChange={(e) => setGuardianContact(e.target.value)}
              placeholder="Guardian Phone"
              className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
            />
            <Button type="submit" variant="gold">
              <Plus className="w-4 h-4" />
              Add Application
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Merit List, Document Verification & Seat Allocation Queue */}
      <Card>
        <CardHeader>
          <CardTitle>Application List, Verification & Merit Queue ({meritSorted.length})</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
            >
              <option value="All">All Departments</option>
              {state.departments.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
            >
              <option value="All">All Statuses</option>
              <option value="New">New</option>
              <option value="Under Review">Under Review</option>
              <option value="Accepted">Accepted</option>
              <option value="Rejected">Rejected</option>
            </select>
            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-[#8C95A8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, SSC roll, ID..."
                className="w-full pl-8 pr-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {meritSorted.length === 0 ? (
            <EmptyState
              title="No matching applicants"
              description="Register a new SSC applicant above or clear the queue filters."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13.5px]">
                <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                  <tr>
                    <th className="py-2 pr-3">Applicant</th>
                    <th className="py-2 pr-3">SSC / Dept</th>
                    <th className="py-2 pr-3 text-right">GPA / Marks</th>
                    <th className="py-2 pr-3">Documents</th>
                    <th className="py-2 pr-3">Status & Seat</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                  {meritSorted.map((a) => {
                    const normStatus = normalizeApplicantStatus(a.status);
                    const isEnrolled = Boolean(a.generatedStudentId || a.status === "Admitted");
                    const selectedSec =
                      targetSectionMap[a.id] ||
                      getDefaultSectionForDept(a.department, a.assignedSection);
                    const docsCount = Object.values(a.documents || {}).filter(Boolean).length;
                    const docTone =
                      a.verificationStatus === "Verified"
                        ? "green"
                        : a.verificationStatus === "Partial"
                          ? "gold"
                          : "red";
                    const statusTone =
                      normStatus === "Accepted"
                        ? "green"
                        : normStatus === "Rejected"
                          ? "red"
                          : normStatus === "Under Review"
                            ? "navy"
                            : "gold";

                    return (
                      <tr key={a.id}>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold">{a.name}</div>
                          <div className="text-[12px] text-[#475569] dark:text-[#CBD5E1]">
                            {a.phone || a.guardianContact || "No contact"}
                            {a.appliedAt ? ` · ${a.appliedAt}` : ""}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="font-mono text-[12.5px]">
                            {a.sscRoll} · {a.board}
                          </div>
                          <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">
                            {a.department}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono">
                          <div className="font-bold">{a.sscGpa.toFixed(2)}</div>
                          <div className="text-[12px] text-[#475569] dark:text-[#CBD5E1]">{a.scienceMathMarks}m</div>
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="flex flex-col items-start gap-1">
                            <StatusTag tone={docTone}>
                              {a.verificationStatus || "Unverified"} ({docsCount}/5)
                            </StatusTag>
                            <button
                              type="button"
                              onClick={() => openDocumentModal(a)}
                              className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#B8892B] hover:underline cursor-pointer"
                            >
                              <FileCheck2 className="w-3 h-3" />
                              Verify Docs
                            </button>
                          </div>
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="flex flex-col gap-1.5 items-start">
                            <StatusTag tone={statusTone}>{normStatus}</StatusTag>
                            {isEnrolled ? (
                              <span className="text-[12px] font-bold text-[#1D5E3A] dark:text-[#4ADE80]">
                                {a.generatedStudentId || "Enrolled"} · Roll {a.generatedRoll || "-"} ({a.assignedSection || selectedSec})
                              </span>
                            ) : (
                              <select
                                value={selectedSec}
                                onChange={(e) =>
                                  setTargetSectionMap((p) => ({ ...p, [a.id]: e.target.value }))
                                }
                                className="px-2 py-1 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12px]"
                              >
                                {state.classes.map((c) => {
                                  const label = `${c.shortClass} · ${c.section}`;
                                  return (
                                    <option key={c.id} value={label}>
                                      {label} ({c.department || "Gen"})
                                    </option>
                                  );
                                })}
                              </select>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                            {!isEnrolled && normStatus !== "Rejected" && (
                              <Button
                                size="sm"
                                variant="gold"
                                onClick={() => admitApplicant(a.id, selectedSec)}
                              >
                                Confirm & Generate ID
                              </Button>
                            )}
                            {!isEnrolled && (
                              <select
                                value={normStatus}
                                onChange={(e) =>
                                  updateApplicantStatus(
                                    a.id,
                                    e.target.value as "New" | "Under Review" | "Accepted" | "Rejected",
                                    selectedSec
                                  )
                                }
                                aria-label={`Status for ${a.name}`}
                                className="px-2 py-1 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12px]"
                              >
                                <option value="New">New</option>
                                <option value="Under Review">Under Review</option>
                                <option value="Accepted">Accepted</option>
                                <option value="Rejected">Rejected</option>
                              </select>
                            )}
                            <Tooltip label="Remove applicant" side="top" align="right">
                              <button
                                type="button"
                                onClick={() => deleteApplicant(a.id)}
                                aria-label={`Remove ${a.name}`}
                                className="p-1.5 rounded-[4px] text-[#8C95A8] hover:text-[#A6402A] hover:bg-[#FBEAE6]/60 dark:hover:bg-[#2F1512] cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </Tooltip>
                          </div>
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

      {/* Document Verification Checklist Modal */}
      <Dialog
        open={Boolean(docApplicant)}
        onClose={() => setDocApplicantId(null)}
        title={`Document Verification · ${docApplicant?.name || ""}`}
        maxWidth="max-w-md"
      >
        {docApplicant && (
          <form onSubmit={handleSaveDocuments} className="space-y-3.5 text-[13.5px]">
            <div className="font-mono text-[12px] text-[#5B6478] dark:text-[#94A3B8]">
              SSC Roll {docApplicant.sscRoll} · {docApplicant.board} Board · {docApplicant.department}
            </div>
            <div className="space-y-2">
              {(
                [
                  ["sscMarksheet", "Original SSC Academic Transcript / Marksheet"],
                  ["sscAdmitCard", "SSC Board Admit Card & Registration"],
                  ["testimonial", "School Headmaster Testimonial"],
                  ["birthCertOrNid", "Birth Certificate / Student NID"],
                  ["photo", "2x Passport Size Photographs"],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center gap-2.5 p-2.5 rounded-[4px] border border-[#E2DBC8] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(docChecklist[key])}
                    onChange={(e) =>
                      setDocChecklist((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                  />
                  <span className="font-medium">{label}</span>
                </label>
              ))}
            </div>
            <div>
              <label className="block text-[12px] font-bold mb-1">Verification Remarks</label>
              <textarea
                rows={2}
                value={docNote}
                onChange={(e) => setDocNote(e.target.value)}
                placeholder="e.g. Verified original SSC marksheet at Admission Desk"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" size="sm" onClick={() => setDocApplicantId(null)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="gold">
                <Save className="w-3.5 h-3.5" />
                Save Verification
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      <PrintDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}

