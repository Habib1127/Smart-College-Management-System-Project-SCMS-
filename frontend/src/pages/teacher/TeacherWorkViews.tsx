import React, { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  BookMarked,
  Calendar,
  CalendarDays,
  Check,
  Download,
  Edit3,
  ExternalLink,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  User,
  Users,
} from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import {
  formatExamRoomWithStudents,
  formatExamTimeRange,
  getSubjectChipClass,
  getSubjectsForDepartment,
  matchesExamNameFilter,
  parseClassSectionMeta,
  parseExamTimeRange,
} from "@/src/lib/utils";
import {
  CLASS_EXAM_TITLES,
  GpaCalculator,
  MAIN_EXAM_TITLES,
  isMainExamName,
  type AuthUser,
  type ClassSection,
  type Teacher,
} from "@/src/types/cms";
import { Button } from "@/src/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/src/components/ui/Card";
import { StatusTag } from "@/src/components/ui/Badge";
import { PasswordInput } from "@/src/components/ui/PasswordInput";
import { EmptyState } from "@/src/components/ui/LedgerStates";
import { PrintDocumentModal, type PrintableDoc } from "@/src/components/shared/PrintDocumentModal";

function getAssignedTeacherClassLabels(
  state: { teachers: Teacher[]; classes: ClassSection[] },
  currentUser: AuthUser | null
): string[] {
  const teacher = state.teachers.find((t) => t.id === currentUser?.id);
  const assigned = teacher?.assignedClasses ?? currentUser?.assignedClasses ?? [];
  return state.classes
    .map((c) => `${c.shortClass} · ${c.section}`)
    .filter((label) => assigned.includes(label));
}


/**
 * TeacherWorkViews
 * ----------------
 * Houses daily faculty workflow views:
 * 1. TeacherAttendanceView   - Daily student roll call (Present green / Absent red)
 * 2. TeacherMarksView        - CQ, MCQ & Practical marks entry and Exam Control submission
 * 3. TeacherAssignmentsView  - Publish coursework & grade student submissions
 * 4. TeacherExamRoutineView  - Weekly teaching periods, Class Test scheduler & College/Board exam dates
 * 5. TeacherNoticeView       - Official campus & faculty circulars
 * 6. TeacherProfileView      - Full profile details, consultation info & password update
 * 7. TeacherMaterialsView    - Study materials, lecture notes & lesson plans
 * 8. TeacherAnalyticsView    - Class attendance, marks average & assignment progress
 */

// -----------------------------------------------------------------------------
// 1. Daily Class Attendance Register
// -----------------------------------------------------------------------------
export function TeacherAttendanceView() {
  const { state, currentUser, saveAttendance, pushToast } = useCms();

  const teacher = state.teachers.find((t) => t.id === currentUser?.id);
  const allowedSections = getAssignedTeacherClassLabels(state, currentUser);

  const sectionMetaMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof parseClassSectionMeta>>();
    allowedSections.forEach((sec) => {
      map.set(sec, parseClassSectionMeta(sec, state.classes));
    });
    return map;
  }, [allowedSections.join("|"), state.classes]);

  const allowedDepartments = useMemo(() => {
    const set = new Set<string>();
    allowedSections.forEach((sec) => {
      const dept = sectionMetaMap.get(sec)?.department;
      if (dept) set.add(dept);
    });
    if (set.size === 0 && teacher?.department) set.add(teacher.department);
    return Array.from(set);
  }, [allowedSections.join("|"), sectionMetaMap, teacher?.department]);

  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [selectedDept, setSelectedDept] = useState("ALL");
  const [classSection, setClassSection] = useState("ALL");
  const [subject, setSubject] = useState(teacher?.subject || "Physics");
  const [searchQuery, setSearchQuery] = useState("");
  const [entries, setEntries] = useState<Record<string, "P" | "A">>({});
  const [saving, setSaving] = useState(false);

  const filteredSections = useMemo(() => {
    if (selectedDept === "ALL") return allowedSections;
    return allowedSections.filter((sec) => sectionMetaMap.get(sec)?.department === selectedDept);
  }, [allowedSections.join("|"), selectedDept, sectionMetaMap]);

  useEffect(() => {
    if (classSection !== "ALL" && !filteredSections.includes(classSection)) {
      setClassSection("ALL");
    }
  }, [filteredSections.join("|"), classSection]);

  const activeSections = useMemo(
    () => (classSection === "ALL" ? filteredSections : [classSection].filter(Boolean)),
    [classSection, filteredSections]
  );

  const deptSubjects = useMemo(() => {
    if (selectedDept !== "ALL") {
      return getSubjectsForDepartment(state.departments, selectedDept);
    }
    const set = new Set<string>();
    allowedDepartments.forEach((dept) => {
      getSubjectsForDepartment(state.departments, dept).forEach((sub) => set.add(sub));
    });
    return Array.from(set);
  }, [state.departments, selectedDept, allowedDepartments]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.students
      .filter((s) => {
        if (!activeSections.includes(s.classSection)) return false;
        if (selectedDept !== "ALL" && s.department !== selectedDept) return false;
        if (!q) return true;
        return (
          s.fullName.toLowerCase().includes(q) ||
          s.roll.toLowerCase().includes(q) ||
          s.userId.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.classSection.localeCompare(b.classSection) || a.roll.localeCompare(b.roll));
  }, [state.students, activeSections, selectedDept, searchQuery]);

  const savedSubjectsForSelection = useMemo(() => {
    const map = new Map<string, string>();
    state.attendanceRecords.forEach((r) => {
      if (r.date === date && activeSections.includes(r.classSection)) {
        const key = r.subject.trim().toLowerCase();
        if (key && !map.has(key)) map.set(key, r.subject);
      }
    });
    return Array.from(map.values());
  }, [state.attendanceRecords, date, activeSections]);

  const hasExistingMatch = useMemo(() => {
    const cleanSub = subject.trim().toLowerCase();
    return activeSections.some((sec) =>
      state.attendanceRecords.some(
        (r) =>
          r.date === date &&
          r.classSection === sec &&
          r.subject.trim().toLowerCase() === cleanSub
      )
    );
  }, [state.attendanceRecords, date, subject, activeSections]);

  const allSelectedLocked =
    activeSections.length > 0 &&
    activeSections.every((sec) => state.lockedAttendanceKeys.includes(`${date}__${sec}`));

  const attendanceRecordsSignature = useMemo(() => {
    const cleanSub = subject.trim().toLowerCase();
    return (
      state.attendanceRecords
        .filter((r) => r.date === date && activeSections.includes(r.classSection))
        .map((r) => `${r.id}:${r.subject}:${JSON.stringify(r.entries)}`)
        .join("|") + `__${cleanSub}`
    );
  }, [state.attendanceRecords, date, subject, activeSections]);

  const filteredStudentSignature = filteredStudents.map((s) => s.id).join("|");

  useEffect(() => {
    const cleanSub = subject.trim().toLowerCase();
    const map: Record<string, "P" | "A"> = {};
    filteredStudents.forEach((s) => {
      const exactRec = state.attendanceRecords.find(
        (r) =>
          r.date === date &&
          r.classSection === s.classSection &&
          r.subject.trim().toLowerCase() === cleanSub
      );
      const fallbackRec =
        exactRec ||
        state.attendanceRecords.find(
          (r) => r.date === date && r.classSection === s.classSection
        );
      map[s.id] = fallbackRec?.entries[s.id] || "P";
    });
    setEntries(map);
  }, [date, subject, selectedDept, classSection, attendanceRecordsSignature, filteredStudentSignature]);

  const handleSave = async () => {
    if (filteredStudents.length === 0 || !subject.trim()) {
      pushToast("error", "Missing details", "Enter a subject and ensure at least one student is selected.");
      return;
    }
    setSaving(true);
    try {
      const bySection = new Map<string, typeof filteredStudents>();
      filteredStudents.forEach((s) => {
        const list = bySection.get(s.classSection) || [];
        list.push(s);
        bySection.set(s.classSection, list);
      });

      const cleanSub = subject.trim();
      let skippedLocked = 0;

      for (const [sec, studentsInSec] of bySection.entries()) {
        if (state.lockedAttendanceKeys.includes(`${date}__${sec}`)) {
          skippedLocked += 1;
          continue;
        }
        const exactRec = state.attendanceRecords.find(
          (r) =>
            r.date === date &&
            r.classSection === sec &&
            r.subject.trim().toLowerCase() === cleanSub.toLowerCase()
        );
        const allSectionStudents = state.students.filter((s) => s.classSection === sec);
        const mergedEntries: Record<string, "P" | "A"> = { ...(exactRec?.entries || {}) };
        allSectionStudents.forEach((s) => {
          if (entries[s.id]) {
            mergedEntries[s.id] = entries[s.id];
          } else if (!mergedEntries[s.id]) {
            mergedEntries[s.id] = "P";
          }
        });
        await saveAttendance({
          ...(exactRec?.id ? { id: exactRec.id } : {}),
          date,
          classSection: sec,
          department:
            studentsInSec[0]?.department ||
            parseClassSectionMeta(sec, state.classes).department ||
            "Science",
          subject: cleanSub,
          teacherId: currentUser?.id,
          entries: mergedEntries,
        });
      }

      if (skippedLocked > 0) {
        pushToast("info", "Some sections locked", `${skippedLocked} locked section(s) were skipped.`);
      }
    } finally {
      setSaving(false);
    }
  };

  // Existing Attendance Registers Browser & Inline Editor
  const [histDeptFilter, setHistDeptFilter] = useState("ALL");
  const [histSectionFilter, setHistSectionFilter] = useState("ALL");
  const [histDateFilter, setHistDateFilter] = useState("");
  const [expandedRegId, setExpandedRegId] = useState<string | null>(null);
  const [inlineEntries, setInlineEntries] = useState<Record<string, "P" | "A">>({});

  const histSectionOptions = useMemo(() => {
    if (histDeptFilter === "ALL") return allowedSections;
    return allowedSections.filter((sec) => sectionMetaMap.get(sec)?.department === histDeptFilter);
  }, [allowedSections.join("|"), histDeptFilter, sectionMetaMap]);

  const filteredRegisters = useMemo(() => {
    return state.attendanceRecords
      .filter((r) => {
        if (!allowedSections.includes(r.classSection)) return false;
        const recDept = r.department || sectionMetaMap.get(r.classSection)?.department || "Science";
        if (histDeptFilter !== "ALL" && recDept !== histDeptFilter) return false;
        if (histSectionFilter !== "ALL" && r.classSection !== histSectionFilter) return false;
        if (histDateFilter && r.date !== histDateFilter) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || a.classSection.localeCompare(b.classSection));
  }, [state.attendanceRecords, allowedSections.join("|"), histDeptFilter, histSectionFilter, histDateFilter, sectionMetaMap]);

  const toggleInlineEdit = (recId: string, recClassSection: string, recEntries: Record<string, "P" | "A">) => {
    if (expandedRegId === recId) {
      setExpandedRegId(null);
      return;
    }
    const secStudents = state.students.filter((s) => s.classSection === recClassSection);
    const map: Record<string, "P" | "A"> = { ...recEntries };
    secStudents.forEach((s) => {
      if (!map[s.id]) map[s.id] = "P";
    });
    setInlineEntries(map);
    setExpandedRegId(recId);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="index-tab">Daily Register</div>
          <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
            Take &amp; Update Attendance
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasExistingMatch && (
            <StatusTag tone="green">
              <Edit3 className="w-3 h-3" />
              Editing Existing Record
            </StatusTag>
          )}
          {allSelectedLocked && (
            <StatusTag tone="red">
              <Lock className="w-3 h-3" />
              Locked by Admin
            </StatusTag>
          )}
        </div>
      </div>

      {allowedSections.length === 0 ? (
        <EmptyState
          title="No classes assigned"
          description="Ask the Chief to assign classes before taking attendance."
        />
      ) : (
        <>
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Users className="w-4.5 h-4.5 text-[#B8892B]" />
                  Student Attendance ({filteredStudents.length})
                </CardTitle>
                <p className="text-[12.5px] text-[#5B6478] dark:text-[#94A3B8] mt-0.5">
                  Filter by Department and Class &amp; Section to mark or update attendance for one section or all students together.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={allSelectedLocked || filteredStudents.length === 0}
                  onClick={() => {
                    const allP: Record<string, "P" | "A"> = { ...entries };
                    filteredStudents.forEach((s) => {
                      if (!state.lockedAttendanceKeys.includes(`${date}__${s.classSection}`)) {
                        allP[s.id] = "P";
                      }
                    });
                    setEntries(allP);
                  }}
                >
                  All Present
                </Button>
                <Button
                  size="sm"
                  variant="gold"
                  disabled={saving || allSelectedLocked || filteredStudents.length === 0}
                  onClick={handleSave}
                >
                  <Check className="w-4 h-4" />
                  {saving
                    ? "Saving..."
                    : hasExistingMatch
                      ? `Update Attendance (${filteredStudents.length})`
                      : `Save Attendance (${filteredStudents.length})`}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#5B6478] dark:text-[#94A3B8] mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#5B6478] dark:text-[#94A3B8] mb-1">
                    Department
                  </label>
                  <select
                    value={selectedDept}
                    onChange={(e) => {
                      setSelectedDept(e.target.value);
                      setClassSection("ALL");
                    }}
                    className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  >
                    <option value="ALL">All Departments</option>
                    {allowedDepartments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#5B6478] dark:text-[#94A3B8] mb-1">
                    Class &amp; Section
                  </label>
                  <select
                    value={classSection}
                    onChange={(e) => setClassSection(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  >
                    <option value="ALL">All Sections ({filteredSections.length})</option>
                    {filteredSections.map((label) => (
                      <option key={label} value={label}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#5B6478] dark:text-[#94A3B8] mb-1">
                    Subject
                  </label>
                  <input
                    type="text"
                    list="teacher-att-subjects"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Subject"
                    className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  />
                  <datalist id="teacher-att-subjects">
                    {deptSubjects.map((sub) => (
                      <option key={sub} value={sub} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#5B6478] dark:text-[#94A3B8] mb-1">
                    Search Student
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#8C95A8] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Name or roll..."
                      className="w-full pl-8 pr-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                    />
                  </div>
                </div>
              </div>

              {savedSubjectsForSelection.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                  <span className="text-[#5B6478] dark:text-[#94A3B8] font-medium">
                    Saved on {date}:
                  </span>
                  {savedSubjectsForSelection.map((subName) => (
                    <button
                      key={subName}
                      type="button"
                      onClick={() => setSubject(subName)}
                      className={`px-2 py-0.5 rounded-[3px] border text-[11.5px] font-semibold cursor-pointer ${
                        subName.trim().toLowerCase() === subject.trim().toLowerCase()
                          ? "bg-[#16233F] text-[#E9CE8E] border-[#16233F]"
                          : "bg-[#FAF8F3] dark:bg-[#0E1729] border-[#DFD8C6] dark:border-[#253452] text-[#16233F] dark:text-[#E2E8F0]"
                      }`}
                    >
                      {subName}
                    </button>
                  ))}
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                    <tr>
                      <th className="py-2 pr-3">Roll &amp; Student</th>
                      <th className="py-2 pr-3">Department</th>
                      <th className="py-2 pr-3">Class &amp; Section</th>
                      <th className="py-2 pr-3">Overall Attendance</th>
                      <th className="py-2 text-right">Status ({date})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                    {filteredStudents.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-[#5B6478] dark:text-[#94A3B8]">
                          No students match the selected Department and Class Section filters.
                        </td>
                      </tr>
                    ) : (
                      filteredStudents.map((s) => {
                        const secRecs = state.attendanceRecords.filter(
                          (r) => r.classSection === s.classSection && r.entries[s.id]
                        );
                        const presentCnt = secRecs.filter((r) => r.entries[s.id] === "P").length;
                        const totalCnt = secRecs.length;
                        const pct = totalCnt > 0 ? Math.round((presentCnt / totalCnt) * 100) : 100;
                        const rowLocked = state.lockedAttendanceKeys.includes(
                          `${date}__${s.classSection}`
                        );
                        const val = entries[s.id] || "P";

                        return (
                          <tr key={s.id} className="hover:bg-[#FAF8F3]/70 dark:hover:bg-[#131F36]">
                            <td className="py-2.5 pr-3">
                              <span className="font-mono font-bold mr-2">{s.roll}</span>
                              <span className="font-semibold">{s.fullName}</span>
                            </td>
                            <td className="py-2.5 pr-3 text-[#475569] dark:text-[#CBD5E1]">
                              {s.department}
                            </td>
                            <td className="py-2.5 pr-3 font-medium">{s.classSection}</td>
                            <td className="py-2.5 pr-3">
                              <StatusTag
                                tone={
                                  totalCnt === 0
                                    ? "slate"
                                    : pct >= (state.attendancePolicyThreshold || 75)
                                      ? "green"
                                      : "red"
                                }
                              >
                                {totalCnt > 0 ? `${presentCnt}/${totalCnt} (${pct}%)` : "No logs yet"}
                              </StatusTag>
                            </td>
                            <td className="py-2.5 text-right">
                              {rowLocked ? (
                                <StatusTag tone="red">Locked</StatusTag>
                              ) : (
                                <div className="inline-flex gap-1.5">
                                  <Button
                                    size="sm"
                                    variant={val === "P" ? "success" : "ghost"}
                                    onClick={() =>
                                      setEntries((prev) => ({ ...prev, [s.id]: "P" }))
                                    }
                                  >
                                    Present
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant={val === "A" ? "danger" : "ghost"}
                                    onClick={() =>
                                      setEntries((prev) => ({ ...prev, [s.id]: "A" }))
                                    }
                                  >
                                    Absent
                                  </Button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Existing Saved Attendance Registers */}
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Existing Attendance Registers ({filteredRegisters.length})</CardTitle>
                <p className="text-[12.5px] text-[#5B6478] dark:text-[#94A3B8] mt-0.5">
                  Browse past saved registers and edit any student&apos;s attendance directly.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={histDeptFilter}
                  onChange={(e) => {
                    setHistDeptFilter(e.target.value);
                    setHistSectionFilter("ALL");
                  }}
                  className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px]"
                >
                  <option value="ALL">All Departments</option>
                  {allowedDepartments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <select
                  value={histSectionFilter}
                  onChange={(e) => setHistSectionFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px]"
                >
                  <option value="ALL">All Sections</option>
                  {histSectionOptions.map((sec) => (
                    <option key={sec} value={sec}>
                      {sec}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={histDateFilter}
                  onChange={(e) => setHistDateFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[12.5px]"
                />
                {histDateFilter && (
                  <Button size="sm" variant="ghost" onClick={() => setHistDateFilter("")}>
                    All Dates
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {filteredRegisters.length === 0 ? (
                <EmptyState
                  title="No saved attendance registers"
                  description="Saved daily attendance records for your assigned classes will appear here."
                />
              ) : (
                filteredRegisters.map((rec) => {
                  const recStudents = state.students.filter(
                    (s) => s.classSection === rec.classSection
                  );
                  const values = Object.values(rec.entries || {});
                  const presentCount = values.filter((v) => v === "P").length;
                  const totalCount = values.length || recStudents.length;
                  const recLocked = state.lockedAttendanceKeys.includes(
                    `${rec.date}__${rec.classSection}`
                  );
                  const isExpanded = expandedRegId === rec.id;

                  return (
                    <div
                      key={rec.id}
                      className="rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3] dark:bg-[#0E1729] overflow-hidden"
                    >
                      <div className="p-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2 text-[13px]">
                          <span className="font-mono font-bold text-[#16233F] dark:text-[#F1F5F9]">
                            {rec.date}
                          </span>
                          <StatusTag tone="navy">{rec.classSection}</StatusTag>
                          <StatusTag tone="slate">{rec.department}</StatusTag>
                          <span className={getSubjectChipClass(rec.subject)}>{rec.subject}</span>
                          <StatusTag tone="green">
                            {presentCount}/{totalCount} Present
                          </StatusTag>
                          {recLocked && <StatusTag tone="red">Locked</StatusTag>}
                        </div>
                        <Button
                          size="sm"
                          variant={isExpanded ? "primary" : "gold"}
                          disabled={recLocked}
                          onClick={() =>
                            toggleInlineEdit(rec.id, rec.classSection, rec.entries || {})
                          }
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          {isExpanded ? "Close Editor" : "Edit Attendance"}
                        </Button>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-[#E2DBC8] dark:border-[#253452] bg-white dark:bg-[#111B2E] p-3 space-y-2.5">
                          <div className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                            {recStudents.map((stu) => {
                              const val = inlineEntries[stu.id] || "P";
                              return (
                                <div
                                  key={stu.id}
                                  className="py-2 flex items-center justify-between gap-2 text-[13px]"
                                >
                                  <div>
                                    <span className="font-mono font-bold mr-2">{stu.roll}</span>
                                    <span className="font-semibold">{stu.fullName}</span>
                                  </div>
                                  <div className="flex gap-1.5">
                                    <Button
                                      size="sm"
                                      variant={val === "P" ? "success" : "ghost"}
                                      onClick={() =>
                                        setInlineEntries((p) => ({ ...p, [stu.id]: "P" }))
                                      }
                                    >
                                      Present
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant={val === "A" ? "danger" : "ghost"}
                                      onClick={() =>
                                        setInlineEntries((p) => ({ ...p, [stu.id]: "A" }))
                                      }
                                    >
                                      Absent
                                    </Button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          <div className="flex justify-end gap-2 pt-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                const allP: Record<string, "P" | "A"> = {};
                                recStudents.forEach((stu) => {
                                  allP[stu.id] = "P";
                                });
                                setInlineEntries(allP);
                              }}
                            >
                              All Present
                            </Button>
                            <Button
                              size="sm"
                              variant="gold"
                              onClick={async () => {
                                await saveAttendance({
                                  id: rec.id,
                                  date: rec.date,
                                  classSection: rec.classSection,
                                  department: rec.department,
                                  subject: rec.subject,
                                  teacherId: currentUser?.id || rec.teacherId,
                                  entries: inlineEntries,
                                });
                                setExpandedRegId(null);
                              }}
                            >
                              <Check className="w-3.5 h-3.5" />
                              Save Changes
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// 2. Marks Entry & GPA Evaluation
// -----------------------------------------------------------------------------
export function TeacherMarksView() {
  const { state, currentUser, upsertMarkEntry, submitMarksForFinalization } = useCms();

  const allowedSections = getAssignedTeacherClassLabels(state, currentUser);
  const defaultSection = allowedSections[0] || "";

  const [examName, setExamName] = useState("Mid-term Exam 2026");
  const [classSection, setClassSection] = useState(defaultSection);
  const [subject, setSubject] = useState("Physics");
  const [examDate, setExamDate] = useState("2026-08-10");
  const [testTag, setTestTag] = useState("");

  useEffect(() => {
    if (allowedSections.length > 0 && !allowedSections.includes(classSection)) {
      setClassSection(allowedSections[0]);
    } else if (allowedSections.length === 0 && classSection !== "") {
      setClassSection("");
    }
  }, [allowedSections.join("|"), classSection]);

  const examOptions = Array.from(
    new Set([
      "Mid-term Exam 2026",
      "Test Exam (Pre-Board)",
      ...MAIN_EXAM_TITLES,
      ...CLASS_EXAM_TITLES,
      ...state.examSchedule.map((e) => e.examName),
      ...state.marks.map((m) => m.examName),
    ])
  );

  const isFrequentTest = !isMainExamName(examName);
  const existingBatchTags = Array.from(
    new Set(
      state.marks
        .filter((m) => m.examName === examName && m.classSection === classSection && m.subject === subject)
        .map((m) => m.testTag || "")
        .filter(Boolean)
    )
  );

  const classStudents = state.students.filter((s) => s.classSection === classSection);

  const updateScore = async (
    studentId: string,
    roll: string,
    studentName: string,
    patch: { theory?: number; practical?: number; mcq?: number }
  ) => {
    const cleanTag = testTag.trim();
    const existing = state.marks.find(
      (m) =>
        m.examName === examName &&
        m.classSection === classSection &&
        m.subject === subject &&
        m.studentId === studentId &&
        (m.testTag || "") === cleanTag
    );
    await upsertMarkEntry({
      examName,
      examDate,
      testTag: cleanTag || undefined,
      classSection,
      subject,
      studentId,
      roll,
      studentName,
      theory: patch.theory ?? existing?.theory ?? 0,
      practical: patch.practical ?? existing?.practical ?? 0,
      mcq: patch.mcq ?? existing?.mcq ?? 0,
      status: existing?.status === "Published" ? "Published" : "Draft",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="index-tab">Examination Ledger</div>
          <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
            Marks Entry & GPA Evaluation
          </h1>
        </div>
        {allowedSections.length > 0 && (
          <Button
            size="sm"
            variant="gold"
            onClick={() => submitMarksForFinalization(examName, classSection, subject, testTag.trim() || undefined)}
          >
            <Send className="w-3.5 h-3.5" />
            Submit to Exam Control
          </Button>
        )}
      </div>

      {allowedSections.length === 0 ? (
        <EmptyState
          title="No classes assigned"
          description="Ask the Chief to assign classes before entering marks."
        />
      ) : (
        <>
          <Card>
            <CardContent className="space-y-3 pt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Exam / Test Type
                  </label>
                  <select
                    value={examName}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setExamName(nextName);
                      const sched = state.examSchedule.find((ex) => ex.examName === nextName);
                      if (sched?.isoDate) setExamDate(sched.isoDate);
                    }}
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                  >
                    {examOptions.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Class Section
                  </label>
                  <select
                    value={classSection}
                    onChange={(e) => setClassSection(e.target.value)}
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                  >
                    {allowedSections.map((label) => (
                      <option key={label} value={label}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Subject
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Subject"
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Exam Date
                  </label>
                  <input
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                    {isFrequentTest ? "Month / Week Tag" : "Batch Tag (Optional)"}
                  </label>
                  <input
                    type="text"
                    value={testTag}
                    onChange={(e) => setTestTag(e.target.value)}
                    placeholder={isFrequentTest ? "e.g. Aug Week 2" : "Optional"}
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                  />
                </div>
              </div>
              {existingBatchTags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                  <span className="font-semibold text-[#5B6478] dark:text-[#94A3B8]">Saved test batches:</span>
                  {existingBatchTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setTestTag(tag)}
                      className={`px-2 py-0.5 rounded-[3px] border cursor-pointer ${
                        testTag === tag
                          ? "bg-[#16233F] text-[#E9CE8E] border-[#16233F]"
                          : "bg-[#FAF8F3] dark:bg-[#0E1729] border-[#DFD8C6] dark:border-[#253452]"
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            {subject} · {classSection} {testTag ? `· ${testTag}` : ""}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                <tr>
                  <th className="py-2 pr-3">Roll / Name</th>
                  <th className="py-2 px-2 w-24 text-center">CQ / Theory</th>
                  <th className="py-2 px-2 w-24 text-center">MCQ</th>
                  <th className="py-2 px-2 w-24 text-center">Practical</th>
                  <th className="py-2 px-3 w-36 text-center">Total & Grade</th>
                  <th className="py-2 w-28 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                {classStudents.map((stu) => {
                  const cleanTag = testTag.trim();
                  const m = state.marks.find(
                    (x) =>
                      x.examName === examName &&
                      x.classSection === classSection &&
                      x.subject === subject &&
                      x.studentId === stu.id &&
                      (x.testTag || "") === cleanTag
                  );
                  const theory = m?.theory ?? 0;
                  const mcq = m?.mcq ?? 0;
                  const practical = m?.practical ?? 0;
                  const cfg = GpaCalculator.findSubjectConfig(
                    state.departments,
                    subject,
                    stu.department
                  );
                  const evalRes = GpaCalculator.getGradeAndPoint(theory + mcq + practical, {
                    theory,
                    mcq,
                    practical,
                    theoryMax: cfg.theoryMax,
                    mcqMax: cfg.mcqMax,
                    practicalMax: cfg.practicalMax,
                  });

                  return (
                    <tr key={stu.id}>
                      <td className="py-2.5 pr-3">
                        <span className="font-mono tabular-nums font-bold mr-2">{stu.roll}</span>
                        <span className="font-semibold">{stu.fullName}</span>
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <input
                          type="number"
                          value={theory}
                          onChange={(e) =>
                            updateScore(stu.id, stu.roll, stu.fullName, {
                              theory: Number(e.target.value),
                            })
                          }
                          className="w-20 px-2 py-1 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono tabular-nums text-center"
                        />
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <input
                          type="number"
                          value={mcq}
                          onChange={(e) =>
                            updateScore(stu.id, stu.roll, stu.fullName, {
                              mcq: Number(e.target.value),
                            })
                          }
                          className="w-20 px-2 py-1 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono tabular-nums text-center"
                        />
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <input
                          type="number"
                          value={practical}
                          onChange={(e) =>
                            updateScore(stu.id, stu.roll, stu.fullName, {
                              practical: Number(e.target.value),
                            })
                          }
                          className="w-20 px-2 py-1 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono tabular-nums text-center"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono tabular-nums font-semibold">
                        {theory + mcq + practical} · {evalRes.grade} ({evalRes.gpa.toFixed(2)})
                      </td>
                      <td className="py-2.5 text-right">
                        <StatusTag
                          tone={
                            m?.status === "Published"
                              ? "green"
                              : m?.status === "Verified"
                                ? "navy"
                                : m?.status === "Submitted"
                                  ? "gold"
                                  : "slate"
                          }
                        >
                          {m?.status || "Draft"}
                        </StatusTag>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
        </>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// 3. Assignments & Submission Grading
// -----------------------------------------------------------------------------
export function TeacherAssignmentsView() {
  const {
    state,
    currentUser,
    createAssignment,
    updateAssignmentStatus,
    gradeSubmission,
    deleteAssignment,
    pushToast,
  } = useCms();

  const allowedSections = getAssignedTeacherClassLabels(state, currentUser);
  const defaultSection = allowedSections[0] || "";

  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("Physics");
  const [classSection, setClassSection] = useState(defaultSection);
  const [totalMarks, setTotalMarks] = useState(20);
  const [deadlineIso, setDeadlineIso] = useState("2026-12-05");
  const [instructions, setInstructions] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [sectionFilter, setSectionFilter] = useState("ALL");

  const [gradeMap, setGradeMap] = useState<Record<string, { marks: number; feedback: string }>>({});

  useEffect(() => {
    if (allowedSections.length > 0 && !allowedSections.includes(classSection)) {
      setClassSection(allowedSections[0]);
    } else if (allowedSections.length === 0 && classSection !== "") {
      setClassSection("");
    }
  }, [allowedSections.join("|"), classSection]);

  const visibleAssignments = state.assignments.filter((a) => {
    const inScope = allowedSections.includes(a.classSection) || a.teacherId === currentUser?.id;
    if (!inScope) return false;
    if (sectionFilter !== "ALL" && a.classSection !== sectionFilter) return false;
    if (dateFilter) {
      const isoPart = (a.deadlineIso || "").slice(0, 10);
      if (isoPart !== dateFilter && a.deadline !== dateFilter) return false;
    }
    return true;
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      pushToast("error", "Title required");
      return;
    }
    const teacher = state.teachers.find((t) => t.id === currentUser?.id);
    await createAssignment({
      title: title.trim(),
      subject,
      classSection,
      teacherId: teacher?.id || currentUser?.id || "t-1",
      teacherName: teacher?.fullName || currentUser?.name || "Faculty",
      totalMarks: Number(totalMarks) || 20,
      deadline: deadlineIso,
      deadlineIso,
      instructions: instructions.trim() || "Submit your PDF/DOCX work before deadline.",
    });
    setTitle("");
    setInstructions("");
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="index-tab">Coursework</div>
        <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
          Assignments & Submission Grading
        </h1>
      </div>

      {allowedSections.length === 0 ? (
        <EmptyState
          title="No classes assigned"
          description="Ask the Chief to assign classes before creating assignments."
        />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Create Assignment</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Assignment title..."
                    className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                  />
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Subject"
                    className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                  />
                  <select
                    value={classSection}
                    onChange={(e) => setClassSection(e.target.value)}
                    className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                  >
                    {allowedSections.map((label) => (
                      <option key={label} value={label}>
                        {label}
                      </option>
                    ))}
                  </select>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={totalMarks}
                  onChange={(e) => setTotalMarks(Number(e.target.value))}
                  className="w-20 px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13.5px]"
                />
                <input
                  type="date"
                  value={deadlineIso}
                  onChange={(e) => setDeadlineIso(e.target.value)}
                  className="flex-1 px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13px]"
                />
              </div>
            </div>
            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Assignment instructions..."
              className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
            />
            <Button type="submit" variant="gold">
              <Plus className="w-4 h-4" />
              Publish Assignment
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[13.5px] font-bold text-[#16233F] dark:text-[#F1F5F9]">
            <Calendar className="w-4 h-4 text-[#B8892B]" />
            <span>Published Assignments ({visibleAssignments.length})</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
            >
              <option value="ALL">All Assigned Sections</option>
              {allowedSections.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1.5">
              <label className="text-[12px] font-semibold text-[#5B6478] dark:text-[#94A3B8]">
                Due Date:
              </label>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter assignments by due date"
                className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13px]"
              />
              {dateFilter && (
                <Button size="sm" variant="ghost" onClick={() => setDateFilter("")}>
                  Clear
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {visibleAssignments.length === 0 ? (
          <EmptyState
            title={dateFilter ? `No assignments due on ${dateFilter}` : "No assignments found"}
            description={
              dateFilter
                ? "Clear the date filter or choose another deadline date to see your assignments."
                : "Create an assignment above to publish coursework to your class."
            }
          />
        ) : (
          visibleAssignments.map((a) => (
          <Card key={a.id}>
            <CardHeader>
              <div>
                <CardTitle>{a.title}</CardTitle>
                <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                  {a.subject} · {a.classSection} · Max {a.totalMarks} marks · Due {a.deadline}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusTag tone={a.status === "Active" ? "green" : "slate"}>{a.status}</StatusTag>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    updateAssignmentStatus(a.id, a.status === "Active" ? "Closed" : "Active")
                  }
                >
                  {a.status === "Active" ? "Close" : "Reopen"}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => deleteAssignment(a.id)}>
                  <Trash2 className="w-3.5 h-3.5 text-[#A6402A]" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-[13.5px] text-[#475569] dark:text-[#CBD5E1]">{a.instructions}</p>
              <div className="space-y-2 pt-2 border-t border-[#ECE7D9] dark:border-[#1E2C47]">
                <div className="text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0]">
                  Student Submissions ({a.submissions.length})
                </div>
                {a.submissions.map((sub) => {
                  const edit = gradeMap[sub.id] || {
                    marks: sub.marks ?? a.totalMarks,
                    feedback: sub.feedback ?? "Well done",
                  };
                  return (
                    <div
                      key={sub.id}
                      className="p-2.5 rounded-[4px] bg-[#FAF8F3] dark:bg-[#0E1729] border border-[#ECE7D9] dark:border-[#1E2C47] flex flex-wrap items-center justify-between gap-2 text-[13px]"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{sub.studentName}</span> (Roll {sub.roll})
                          <StatusTag tone="navy">
                            {sub.submissionType === "link"
                              ? "Link"
                              : sub.submissionType === "text"
                                ? "Written"
                                : "File"}
                          </StatusTag>
                          <span className="font-mono text-[12.5px] text-[#B8892B]">
                            {sub.fileName}
                            {sub.fileSizeLabel ? ` (${sub.fileSizeLabel})` : ""}
                          </span>
                          <span className="text-[12px] text-[#475569] dark:text-[#CBD5E1]">{sub.submittedAt}</span>
                          {sub.submissionUrl && (
                            <a
                              href={sub.submissionUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#16233F] dark:text-[#E9CE8E] hover:underline"
                            >
                              <ExternalLink className="w-3 h-3" />
                              Open Link
                            </a>
                          )}
                        </div>
                        {sub.notes && (
                          <p className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">{sub.notes}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          max={a.totalMarks}
                          value={edit.marks}
                          onChange={(e) =>
                            setGradeMap((p) => ({
                              ...p,
                              [sub.id]: { ...edit, marks: Number(e.target.value) },
                            }))
                          }
                          className="w-16 px-2 py-1 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] font-mono text-[12.5px]"
                        />
                        <input
                          type="text"
                          value={edit.feedback}
                          onChange={(e) =>
                            setGradeMap((p) => ({
                              ...p,
                              [sub.id]: { ...edit, feedback: e.target.value },
                            }))
                          }
                          placeholder="Feedback"
                          className="w-36 px-2 py-1 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[12.5px]"
                        />
                        <Button
                          size="sm"
                          variant="gold"
                          onClick={() => gradeSubmission(a.id, sub.id, edit.marks, edit.feedback)}
                        >
                          Save Grade
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
          ))
        )}
      </div>
        </>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// 4. Weekly Teaching Schedule, Class Tests & Exam Dates
// -----------------------------------------------------------------------------
export function TeacherExamRoutineView() {
  const {
    state,
    currentUser,
    addExamSchedule,
    updateExamSchedule,
    deleteExamSchedule,
    pushToast,
  } = useCms();

  const teacher = state.teachers.find((t) => t.id === currentUser?.id);
  const allowedSections = getAssignedTeacherClassLabels(state, currentUser);
  const defaultSection = allowedSections[0] || "";

  const [printDoc, setPrintDoc] = useState<PrintableDoc | null>(null);
  const [examFilter, setExamFilter] = useState("ALL");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [testType, setTestType] = useState("Class Test (CT)");
  const [classSection, setClassSection] = useState(defaultSection);
  const selectedSectionMeta = parseClassSectionMeta(classSection, state.classes);
  const sectionSubjectList = getSubjectsForDepartment(
    state.departments,
    selectedSectionMeta.department
  );
  const [subject, setSubject] = useState(() => {
    const first = teacher?.subject;
    if (first && sectionSubjectList.includes(first)) return first;
    return sectionSubjectList[0] || first || "Physics";
  });
  const [customSubject, setCustomSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [totalMarks, setTotalMarks] = useState("20");
  const [isoDate, setIsoDate] = useState(new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState("9:00 AM");
  const [endTime, setEndTime] = useState("9:40 AM");
  const [room, setRoom] = useState("Room 12");

  useEffect(() => {
    if (allowedSections.length > 0 && !allowedSections.includes(classSection)) {
      setClassSection(allowedSections[0]);
    } else if (allowedSections.length === 0 && classSection !== "") {
      setClassSection("");
    }
  }, [allowedSections.join("|"), classSection]);

  useEffect(() => {
    if (subject === "__custom__") return;
    if (sectionSubjectList.length > 0 && !sectionSubjectList.includes(subject)) {
      const preferred =
        teacher?.subject && sectionSubjectList.includes(teacher.subject)
          ? teacher.subject
          : sectionSubjectList[0];
      setSubject(preferred);
    }
  }, [selectedSectionMeta.department, sectionSubjectList.join("|")]);

  const scopedRoutines = state.routineSlots.filter(
    (r) => (teacher?.id && r.teacherId === teacher.id) || allowedSections.includes(r.classSection)
  );
  const groupedRoutines = Array.from(
    scopedRoutines.reduce((map, slot) => {
      const list = map.get(slot.classSection) || [];
      list.push(slot);
      map.set(slot.classSection, list);
      return map;
    }, new Map<string, typeof scopedRoutines>())
  ).map(([classSec, slots]) => ({
    classSection: classSec,
    meta: parseClassSectionMeta(classSec, state.classes),
    slots: [...slots].sort((a, b) => a.period - b.period),
  }));

  const scopedExams = state.examSchedule.filter((ex) =>
    allowedSections.includes(ex.classSection)
  );
  const classTests = scopedExams.filter(
    (ex) => !isMainExamName(ex.examName, ex.category)
  );
  const classTestDepts = Array.from(
    new Set(classTests.map((ex) => parseClassSectionMeta(ex.classSection, state.classes).department))
  );
  const classTestDeptLabel =
    classTestDepts.length === 1
      ? classTestDepts[0]
      : teacher?.department || "All Assigned Departments";
  const classTestSections = Array.from(new Set(classTests.map((ex) => ex.classSection)));
  const classTestSectionLabel =
    classTestSections.length === 1
      ? classTestSections[0]
      : allowedSections.length === 1
        ? allowedSections[0]
        : "All Assigned Sections";

  const mainExams = scopedExams.filter(
    (ex) => isMainExamName(ex.examName, ex.category)
  );
  const mainExamNameOptions = Array.from(
    new Set([
      ...MAIN_EXAM_TITLES,
      ...mainExams.map((ex) => ex.examName).filter(Boolean),
    ])
  );
  const mainExamDeptOptions = Array.from(
    new Set(mainExams.map((ex) => parseClassSectionMeta(ex.classSection, state.classes).department))
  );
  const filteredMainExams = mainExams.filter((ex) => {
    const matchExam = matchesExamNameFilter(ex.examName, examFilter);
    const exDept = parseClassSectionMeta(ex.classSection, state.classes).department;
    const matchDept = deptFilter === "ALL" || exDept === deptFilter;
    return matchExam && matchDept;
  });
  const activeMainExamLabel =
    examFilter !== "ALL"
      ? examFilter
      : mainExamNameOptions.length === 1
        ? mainExamNameOptions[0]
        : "College & Board Examinations";
  const filteredMainDepts = Array.from(
    new Set(
      filteredMainExams.map((ex) => parseClassSectionMeta(ex.classSection, state.classes).department)
    )
  );
  const activeMainDeptLabel =
    deptFilter !== "ALL"
      ? deptFilter
      : filteredMainDepts.length === 1
        ? filteredMainDepts[0]
        : teacher?.department || "All Assigned Departments";
  const filteredMainSections = Array.from(new Set(filteredMainExams.map((ex) => ex.classSection)));
  const activeMainSectionLabel =
    filteredMainSections.length === 1
      ? filteredMainSections[0]
      : allowedSections.length === 1
        ? allowedSections[0]
        : "All Assigned Sections";

  const teacherNameNorm = (teacher?.fullName || currentUser?.name || "").trim().toLowerCase();
  const matchesTeacherGuard = (name?: string) =>
    Boolean(teacherNameNorm && name && name.trim().toLowerCase() === teacherNameNorm);

  const [guardExamFilter, setGuardExamFilter] = useState("ALL");

  const myGuardDuties = useMemo(() => {
    type GuardDutyRow = {
      id: string;
      examName: string;
      date: string;
      sortIso: string;
      time: string;
      room: string;
      classSection: string;
      department: string;
      detail: string;
      source: "Seat Plan" | "Exam Routine";
    };
    const rows: GuardDutyRow[] = [];
    const seenKeys = new Set<string>();

    state.seatPlans.forEach((sp) => {
      const isMine =
        Boolean(teacher?.id && sp.invigilatorId === teacher.id) ||
        matchesTeacherGuard(sp.invigilatorName);
      if (!isMine) return;
      const meta = parseClassSectionMeta(sp.classSection, state.classes);
      const matchingExam = state.examSchedule.find(
        (ex) =>
          matchesExamNameFilter(ex.examName, sp.examName) &&
          ex.classSection === sp.classSection
      );
      const key = `${sp.examName.toLowerCase()}__${sp.classSection}__${sp.examDate}`;
      seenKeys.add(key);
      rows.push({
        id: `sp-${sp.id}`,
        examName: sp.examName,
        date: sp.examDate,
        sortIso: sp.examDate,
        time: formatExamTimeRange(sp.time, "main-exam"),
        room: sp.room,
        classSection: sp.classSection,
        department: meta.department,
        detail: `${matchingExam ? `${matchingExam.subject} · ` : ""}Rolls ${sp.rollFrom}–${sp.rollTo} (${sp.seatCount} seats)`,
        source: "Seat Plan",
      });
    });

    state.examSchedule.forEach((ex) => {
      if (!isMainExamName(ex.examName, ex.category)) return;
      if (!matchesTeacherGuard(ex.invigilator)) return;
      const key = `${ex.examName.toLowerCase()}__${ex.classSection}__${ex.isoDate}`;
      if (seenKeys.has(key)) return;
      const meta = parseClassSectionMeta(ex.classSection, state.classes);
      rows.push({
        id: `ex-${ex.id}`,
        examName: ex.examName,
        date: ex.date,
        sortIso: ex.isoDate || ex.date,
        time: formatExamTimeRange(ex.time, ex.category),
        room: formatExamRoomWithStudents(ex, state.seatPlans, state.classes, state.students),
        classSection: ex.classSection,
        department: meta.department,
        detail: ex.subject,
        source: "Exam Routine",
      });
    });

    return rows.sort((a, b) => a.sortIso.localeCompare(b.sortIso) || a.time.localeCompare(b.time));
  }, [state.seatPlans, state.examSchedule, state.classes, state.students, teacher?.id, teacherNameNorm]);

  const guardExamOptions = useMemo(
    () => Array.from(new Set(myGuardDuties.map((d) => d.examName))),
    [myGuardDuties]
  );

  const filteredGuardDuties = myGuardDuties.filter(
    (d) => guardExamFilter === "ALL" || d.examName === guardExamFilter
  );

  const relevantCalendarEvents = state.calendarEvents.filter(
    (ev) =>
      (!ev.department || ev.department === teacher?.department) &&
      (!ev.classSection || allowedSections.includes(ev.classSection))
  );

  const resetForm = () => {
    setEditingId(null);
    setTestType("Class Test (CT)");
    const nextSec = allowedSections[0] || "";
    setClassSection(nextSec);
    const nextMeta = parseClassSectionMeta(nextSec, state.classes);
    const nextSubjects = getSubjectsForDepartment(state.departments, nextMeta.department);
    setSubject(
      teacher?.subject && nextSubjects.includes(teacher.subject)
        ? teacher.subject
        : nextSubjects[0] || teacher?.subject || "Physics"
    );
    setCustomSubject("");
    setTopic("");
    setTotalMarks("20");
    setIsoDate(new Date().toISOString().slice(0, 10));
    setStartTime("9:00 AM");
    setEndTime("9:40 AM");
    setRoom("Room 12");
  };

  const handleSaveClassTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedSubject = subject === "__custom__" ? customSubject.trim() : subject.trim();
    const formattedTime =
      startTime.trim() && endTime.trim()
        ? `${startTime.trim()} – ${endTime.trim()}`
        : startTime.trim() || endTime.trim();
    if (!classSection || !resolvedSubject || !isoDate || !formattedTime) {
      pushToast("error", "Missing details", "Select class, subject, date, and exam time.");
      return;
    }
    const formattedDate = new Date(isoDate + "T00:00:00").toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });
    const payload = {
      examName: testType,
      category: "class-exam" as const,
      subject: resolvedSubject,
      classSection,
      topic: topic.trim(),
      totalMarks: totalMarks ? Number(totalMarks) : undefined,
      room: room.trim() || "Classroom",
      date: formattedDate,
      isoDate,
      time: formattedTime,
      invigilator: teacher?.fullName || currentUser?.name || "Subject Teacher",
    };

    if (editingId) {
      await updateExamSchedule(editingId, payload);
    } else {
      await addExamSchedule(payload);
    }
    resetForm();
  };

  const startEdit = (ex: (typeof classTests)[number]) => {
    setEditingId(ex.id);
    setTestType(ex.examName);
    setClassSection(ex.classSection);
    const meta = parseClassSectionMeta(ex.classSection, state.classes);
    const deptSubjects = getSubjectsForDepartment(state.departments, meta.department);
    if (deptSubjects.includes(ex.subject)) {
      setSubject(ex.subject);
      setCustomSubject("");
    } else {
      setSubject("__custom__");
      setCustomSubject(ex.subject);
    }
    setTopic(ex.topic || "");
    setTotalMarks(ex.totalMarks !== undefined ? String(ex.totalMarks) : "");
    setIsoDate(ex.isoDate || new Date().toISOString().slice(0, 10));
    const parsedTime = parseExamTimeRange(ex.time, ex.category);
    setStartTime(parsedTime.start);
    setEndTime(parsedTime.end);
    setRoom(ex.room);
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="index-tab">Schedule & Assessments</div>
        <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
          Routine, Class Tests & Exam Dates
        </h1>
      </div>

      {/* Class-Wise Assessments Scheduler (Class Test & Viva / Oral Exam) */}
      {allowedSections.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              {editingId ? "Update Class Test / Viva" : "Schedule Class Test / Viva"}
            </CardTitle>
            {editingId && (
              <Button size="sm" variant="ghost" onClick={resetForm}>
                Cancel Edit
              </Button>
            )}
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveClassTest} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <select
                  value={testType}
                  onChange={(e) => setTestType(e.target.value)}
                  className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                >
                  {CLASS_EXAM_TITLES.map((title) => (
                    <option key={title} value={title}>
                      {title}
                    </option>
                  ))}
                </select>
                <select
                  value={classSection}
                  onChange={(e) => setClassSection(e.target.value)}
                  className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                >
                  {allowedSections.map((label) => (
                    <option key={label} value={label}>
                      {label}
                    </option>
                  ))}
                </select>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                >
                  {sectionSubjectList.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                  <option value="__custom__">+ Custom Subject</option>
                </select>
                {subject === "__custom__" && (
                  <input
                    type="text"
                    value={customSubject}
                    onChange={(e) => setCustomSubject(e.target.value)}
                    placeholder="Type Subject Name"
                    className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                  />
                )}
                <input
                  type="text"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="Room (e.g. Room 12)"
                  className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                />
                <input
                  type="date"
                  value={isoDate}
                  onChange={(e) => setIsoDate(e.target.value)}
                  className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13.5px]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    placeholder="From (9:00 AM)"
                    aria-label="Exam start time"
                    className="px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13px]"
                  />
                  <input
                    type="text"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    placeholder="To (9:40 AM)"
                    aria-label="Exam end time"
                    className="px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13px]"
                  />
                </div>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Topic / Syllabus (e.g. Chapter 3)"
                  className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                />
              </div>
              <div className="text-[11.5px] text-[#5B6478] dark:text-[#94A3B8]">
                Subjects automatically adjust for <span className="font-semibold text-[#16233F] dark:text-[#E2E8F0]">{selectedSectionMeta.department}</span>.
              </div>
              <Button type="submit" variant="gold">
                <Plus className="w-4 h-4" />
                {editingId ? "Save Changes" : "Publish Class Test / Viva"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Class Tests &amp; Viva ({classTests.length})</CardTitle>
            <div className="text-[12.5px] font-semibold text-[#B8892B] mt-0.5">
              Department: {classTestDeptLabel} · Section: {classTestSectionLabel}
            </div>
          </div>
          {classTests.length > 0 && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                setPrintDoc({
                  type: "routine",
                  routineKind: "exam",
                  title: "Exam Routine",
                  examName: "Class Tests & Viva",
                  department: classTestDeptLabel,
                  section: classTestSectionLabel,
                  columns: ["Sl", "Subject", "Date", "Time", "Room"],
                  rows: classTests.map((ex, idx) => [
                    String(idx + 1),
                    ex.subject,
                    ex.date,
                    formatExamTimeRange(ex.time, ex.category),
                    formatExamRoomWithStudents(
                      ex,
                      state.seatPlans,
                      state.classes,
                      state.students
                    ),
                  ]),
                })
              }
            >
              <Download className="w-3.5 h-3.5" />
              Download Tests
            </Button>
          )}
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-[11.5px] sm:text-[12.5px]">
            <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[11px] sm:text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
              <tr>
                <th className="py-1.5 pr-2">Sl</th>
                <th className="py-1.5 pr-2">Assessment</th>
                <th className="py-1.5 pr-2">Subject</th>
                <th className="py-1.5 pr-2">Date</th>
                <th className="py-1.5 pr-2">Time</th>
                <th className="py-1.5 pr-2">Room</th>
                <th className="py-1.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
              {classTests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-[#5B6478] dark:text-[#94A3B8]">
                    No class tests or viva scheduled yet for your assigned classes.
                  </td>
                </tr>
              ) : (
                classTests.map((ex, idx) => (
                  <tr key={ex.id} className="hover:bg-[#FAF8F3]/80 dark:hover:bg-[#131F36] transition-colors">
                    <td className="py-2 pr-2 font-mono font-semibold text-[#475569] dark:text-[#CBD5E1] whitespace-nowrap">
                      {idx + 1}
                    </td>
                    <td className="py-2 pr-2 whitespace-nowrap font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                      {ex.examName}
                    </td>
                    <td className="py-2 pr-2 whitespace-nowrap">
                      <span className={getSubjectChipClass(ex.subject)}>{ex.subject}</span>
                    </td>
                    <td className="py-2 pr-2 whitespace-nowrap font-mono text-[11.5px] text-[#16233F] dark:text-[#F1F5F9]">
                      {ex.date}
                    </td>
                    <td className="py-2 pr-2 whitespace-nowrap font-mono text-[11.5px] text-[#475569] dark:text-[#CBD5E1]">
                      {formatExamTimeRange(ex.time, ex.category)}
                    </td>
                    <td className="py-2 pr-2 whitespace-nowrap font-medium text-[#16233F] dark:text-[#E2E8F0]">
                      {formatExamRoomWithStudents(
                        ex,
                        state.seatPlans,
                        state.classes,
                        state.students
                      )}
                    </td>
                    <td className="py-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => startEdit(ex)}
                          aria-label="Edit class test"
                          className="p-1 rounded-[4px] text-[#8C95A8] hover:text-[#16233F] dark:hover:text-[#F1F5F9] hover:bg-[#ECE7D9]/60 dark:hover:bg-[#1E2C47] cursor-pointer transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteExamSchedule(ex.id)}
                          aria-label="Delete class test"
                          className="p-1 rounded-[4px] text-[#8C95A8] hover:text-[#A6402A] hover:bg-[#FBEAE6]/60 dark:hover:bg-[#2F1512] cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Weekly Class Routine (Sat – Thu)</CardTitle>
          <Button
            size="sm"
            variant="gold"
            onClick={() =>
              setPrintDoc({
                type: "routine",
                routineKind: "class",
                title: "Weekly Class Routine (Sat – Thu)",
                sections: groupedRoutines.map((group) => ({
                  year: group.meta.year,
                  section: group.meta.section,
                  department: group.meta.department,
                  columns: ["Period", "Time", "Teacher", "Sat", "Sun", "Mon", "Tue", "Wed", "Thu"],
                  rows: group.slots.map((r) => [
                    `P${r.period}`,
                    r.time,
                    r.teacherName || "—",
                    r.sat,
                    r.sun,
                    r.mon,
                    r.tue,
                    r.wed,
                    r.thu || "—",
                  ]),
                })),
              })
            }
          >
            <Download className="w-3.5 h-3.5" />
            Download Class Routine
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {groupedRoutines.length === 0 ? (
            <div className="py-6 text-center text-[13px] text-[#5B6478] dark:text-[#94A3B8]">
              No weekly routine slots scheduled for your assigned sections.
            </div>
          ) : (
            groupedRoutines.map((group) => (
              <div
                key={group.classSection}
                className="rounded-[4px] border border-[#E2DBC8] dark:border-[#253452] overflow-hidden"
              >
                <div className="px-3 py-2 bg-[#FAF8F3] dark:bg-[#0E1729] border-b border-[#E2DBC8] dark:border-[#253452] flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] font-bold text-[#16233F] dark:text-[#F1F5F9]">
                  <span>Year: {group.meta.year}</span>
                  <span>Section: {group.meta.section}</span>
                  <span className="text-[#B8892B]">Department: {group.meta.department}</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11.5px] sm:text-[12.5px]">
                    <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[11px] sm:text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                      <tr>
                        <th className="py-1.5 px-2">Period</th>
                        <th className="py-1.5 px-2">Time</th>
                        <th className="py-1.5 px-2">Teacher</th>
                        <th className="py-1.5 px-2">Sat</th>
                        <th className="py-1.5 px-2">Sun</th>
                        <th className="py-1.5 px-2">Mon</th>
                        <th className="py-1.5 px-2">Tue</th>
                        <th className="py-1.5 px-2">Wed</th>
                        <th className="py-1.5 px-2">Thu</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                      {group.slots.map((r) => {
                        const isMine = Boolean(teacher?.id && r.teacherId === teacher.id);
                        return (
                          <tr key={r.id} className="hover:bg-[#FAF8F3]/80 dark:hover:bg-[#131F36] transition-colors">
                            <td className="py-2 px-2 whitespace-nowrap">
                              <span className="px-1.5 py-0.5 rounded-[3px] bg-[#16233F] text-[#E9CE8E] font-mono text-[10.5px] font-bold">
                                P{r.period}
                              </span>
                            </td>
                            <td className="py-2 px-2 whitespace-nowrap font-mono text-[11.5px] text-[#475569] dark:text-[#CBD5E1]">
                              {r.time}
                            </td>
                            <td className="py-2 px-2 whitespace-nowrap">
                              {r.teacherName ? (
                                <span
                                  className={`font-medium ${
                                    isMine
                                      ? "text-[#1A5C38] dark:text-[#4ADE80]"
                                      : "text-[#16233F] dark:text-[#E2E8F0]"
                                  }`}
                                >
                                  {isMine ? `${r.teacherName} (You)` : r.teacherName}
                                </span>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="py-2 px-2 whitespace-nowrap"><span className={getSubjectChipClass(r.sat)}>{r.sat}</span></td>
                            <td className="py-2 px-2 whitespace-nowrap"><span className={getSubjectChipClass(r.sun)}>{r.sun}</span></td>
                            <td className="py-2 px-2 whitespace-nowrap"><span className={getSubjectChipClass(r.mon)}>{r.mon}</span></td>
                            <td className="py-2 px-2 whitespace-nowrap"><span className={getSubjectChipClass(r.tue)}>{r.tue}</span></td>
                            <td className="py-2 px-2 whitespace-nowrap"><span className={getSubjectChipClass(r.wed)}>{r.wed}</span></td>
                            <td className="py-2 px-2 whitespace-nowrap"><span className={getSubjectChipClass(r.thu || "—")}>{r.thu || "—"}</span></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* My Exam Guard / Invigilation Duty Schedule */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="w-4.5 h-4.5 text-[#B8892B]" />
              My Exam Guard / Invigilation Duties ({filteredGuardDuties.length})
            </CardTitle>
            <div className="text-[12.5px] text-[#5B6478] dark:text-[#94A3B8] mt-0.5">
              Assigned exam hall guard duties across all departments &amp; rooms for {teacher?.fullName || currentUser?.name}.
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {guardExamOptions.length > 0 && (
              <select
                value={guardExamFilter}
                onChange={(e) => setGuardExamFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px]"
              >
                <option value="ALL">All Exams</option>
                {guardExamOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            )}
            {filteredGuardDuties.length > 0 && (
              <Button
                size="sm"
                variant="gold"
                onClick={() =>
                  setPrintDoc({
                    type: "routine",
                    routineKind: "exam",
                    title: "Exam Guard / Invigilation Roster",
                    examName:
                      guardExamFilter !== "ALL"
                        ? guardExamFilter
                        : `Invigilator: ${teacher?.fullName || currentUser?.name}`,
                    department: teacher?.department || "All Departments",
                    section: "Assigned Exam Halls",
                    columns: ["Sl", "Date", "Time", "Exam", "Hall / Room", "Section & Details"],
                    rows: filteredGuardDuties.map((d, idx) => [
                      String(idx + 1),
                      d.date,
                      d.time,
                      d.examName,
                      d.room,
                      `${d.classSection} (${d.department}) · ${d.detail}`,
                    ]),
                  })
                }
              >
                <Download className="w-3.5 h-3.5" />
                Download Guard Schedule
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-[11.5px] sm:text-[12.5px]">
            <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[11px] sm:text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
              <tr>
                <th className="py-1.5 pr-2">Sl</th>
                <th className="py-1.5 pr-2">Date</th>
                <th className="py-1.5 pr-2">Time</th>
                <th className="py-1.5 pr-2">Exam</th>
                <th className="py-1.5 pr-2">Hall / Room</th>
                <th className="py-1.5 pr-2">Section &amp; Dept</th>
                <th className="py-1.5">Subject / Roll Block</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
              {filteredGuardDuties.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-[#5B6478] dark:text-[#94A3B8]">
                    No exam hall guard duties assigned to you yet by Exam Control.
                  </td>
                </tr>
              ) : (
                filteredGuardDuties.map((d, idx) => (
                  <tr key={d.id} className="hover:bg-[#FAF8F3]/80 dark:hover:bg-[#131F36] transition-colors">
                    <td className="py-2 pr-2 font-mono font-semibold text-[#475569] dark:text-[#CBD5E1] whitespace-nowrap">
                      {idx + 1}
                    </td>
                    <td className="py-2 pr-2 whitespace-nowrap font-mono text-[11.5px] font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                      {d.date}
                    </td>
                    <td className="py-2 pr-2 whitespace-nowrap font-mono text-[11.5px] text-[#475569] dark:text-[#CBD5E1]">
                      {d.time}
                    </td>
                    <td className="py-2 pr-2 whitespace-nowrap font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                      {d.examName}
                    </td>
                    <td className="py-2 pr-2 whitespace-nowrap">
                      <StatusTag tone="navy">{d.room}</StatusTag>
                    </td>
                    <td className="py-2 pr-2 whitespace-nowrap text-[#475569] dark:text-[#CBD5E1]">
                      {d.classSection} · {d.department}
                    </td>
                    <td className="py-2 whitespace-nowrap font-medium text-[#16233F] dark:text-[#E2E8F0]">
                      {d.detail}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Exam Routine ({filteredMainExams.length})</CardTitle>
            <div className="text-[12.5px] font-semibold text-[#B8892B] mt-0.5">
              Department: {activeMainDeptLabel} · Section: {activeMainSectionLabel}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px]"
            >
              <option value="ALL">All Departments</option>
              {mainExamDeptOptions.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
            <select
              value={examFilter}
              onChange={(e) => setExamFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px]"
            >
              <option value="ALL">All Exams</option>
              {mainExamNameOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              variant="gold"
              onClick={() =>
                setPrintDoc({
                  type: "routine",
                  routineKind: "exam",
                  title: "Exam Routine",
                  examName: activeMainExamLabel,
                  department: activeMainDeptLabel,
                  section: activeMainSectionLabel,
                  columns: ["Sl", "Subject", "Date", "Time", "Room", "Guard / Invigilator"],
                  rows: filteredMainExams.map((ex, idx) => {
                    const matchedSp = state.seatPlans.find(
                      (sp) =>
                        matchesExamNameFilter(ex.examName, sp.examName) &&
                        sp.classSection === ex.classSection
                    );
                    const guardName = ex.invigilator || matchedSp?.invigilatorName || "Unassigned";
                    return [
                      String(idx + 1),
                      ex.subject,
                      ex.date,
                      formatExamTimeRange(ex.time, ex.category),
                      formatExamRoomWithStudents(
                        ex,
                        state.seatPlans,
                        state.classes,
                        state.students
                      ),
                      guardName,
                    ];
                  }),
                })
              }
            >
              <Download className="w-3.5 h-3.5" />
              Download Exam Routine
            </Button>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-[11.5px] sm:text-[12.5px]">
            <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[11px] sm:text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
              <tr>
                <th className="py-1.5 pr-2">Sl</th>
                <th className="py-1.5 pr-2">Subject</th>
                <th className="py-1.5 pr-2">Date</th>
                <th className="py-1.5 pr-2">Time</th>
                <th className="py-1.5 pr-2">Room</th>
                <th className="py-1.5">Guard / Invigilator</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
              {filteredMainExams.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#5B6478] dark:text-[#94A3B8]">
                    No main college or board exams published by Exam Control yet.
                  </td>
                </tr>
              ) : (
                filteredMainExams.map((ex, idx) => {
                  const matchedSp = state.seatPlans.find(
                    (sp) =>
                      matchesExamNameFilter(ex.examName, sp.examName) &&
                      sp.classSection === ex.classSection
                  );
                  const guardName = ex.invigilator || matchedSp?.invigilatorName || "Unassigned";
                  const isMyGuard =
                    Boolean(teacher?.id && matchedSp?.invigilatorId === teacher.id) ||
                    matchesTeacherGuard(guardName);

                  return (
                    <tr key={ex.id} className="hover:bg-[#FAF8F3]/80 dark:hover:bg-[#131F36] transition-colors">
                      <td className="py-2 pr-2 font-mono font-semibold text-[#475569] dark:text-[#CBD5E1] whitespace-nowrap">
                        {idx + 1}
                      </td>
                      <td className="py-2 pr-2 whitespace-nowrap">
                        <span className={getSubjectChipClass(ex.subject)}>{ex.subject}</span>
                      </td>
                      <td className="py-2 pr-2 whitespace-nowrap font-mono text-[11.5px] text-[#16233F] dark:text-[#F1F5F9]">
                        {ex.date}
                      </td>
                      <td className="py-2 pr-2 whitespace-nowrap font-mono text-[11.5px] text-[#475569] dark:text-[#CBD5E1]">
                        {formatExamTimeRange(ex.time, ex.category)}
                      </td>
                      <td className="py-2 pr-2 whitespace-nowrap font-medium text-[#16233F] dark:text-[#E2E8F0]">
                        {formatExamRoomWithStudents(
                          ex,
                          state.seatPlans,
                          state.classes,
                          state.students
                        )}
                      </td>
                      <td className="py-2 whitespace-nowrap">
                        {isMyGuard ? (
                          <StatusTag tone="green">{guardName} (Your Guard Duty)</StatusTag>
                        ) : (
                          <span className="text-[12px] text-[#5B6478] dark:text-[#94A3B8]">
                            {guardName}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="w-4.5 h-4.5 text-[#B8892B]" />
            Academic & Holiday Calendar ({relevantCalendarEvents.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {relevantCalendarEvents.length === 0 ? (
            <div className="text-[13.5px] text-[#5B6478] dark:text-[#94A3B8]">
              No college holidays or academic events posted by the Academic Office yet.
            </div>
          ) : (
            relevantCalendarEvents.map((ev) => (
              <div
                key={ev.id}
                className="p-3 rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3] dark:bg-[#0E1729] flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusTag
                      tone={
                        ev.eventType === "Holiday"
                          ? "red"
                          : ev.eventType === "Exam Window"
                            ? "navy"
                            : "green"
                      }
                    >
                      {ev.eventType}
                    </StatusTag>
                    <span className="font-semibold text-[14px] text-[#16233F] dark:text-[#F1F5F9]">
                      {ev.title}
                    </span>
                    {ev.department && <StatusTag tone="slate">{ev.department}</StatusTag>}
                    {ev.classSection && <StatusTag tone="slate">{ev.classSection}</StatusTag>}
                  </div>
                  {ev.description && (
                    <p className="text-[12.5px] text-[#5B6478] dark:text-[#CBD5E1] mt-1">
                      {ev.description}
                    </p>
                  )}
                </div>
                <div className="font-mono text-[12px] font-semibold text-[#5B6478] dark:text-[#94A3B8]">
                  {ev.startDate}
                  {ev.endDate ? ` → ${ev.endDate}` : ""}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <PrintDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}

// -----------------------------------------------------------------------------
// 5. Faculty Profile & Password Security
// -----------------------------------------------------------------------------
export function TeacherProfileView() {
  const { state, currentUser, updateTeacher, changePassword, pushToast } = useCms();
  const teacher = state.teachers.find((t) => t.id === currentUser?.id) || state.teachers[0];

  const [fullName, setFullName] = useState(teacher?.fullName || "");
  const [email, setEmail] = useState(teacher?.email || "");
  const [phone, setPhone] = useState(teacher?.phone || "");
  const [qualification, setQualification] = useState(teacher?.qualification || "");
  const [specialization, setSpecialization] = useState(teacher?.specialization || "");
  const [experience, setExperience] = useState(teacher?.experience || "");
  const [officeRoom, setOfficeRoom] = useState(teacher?.officeRoom || "");
  const [officeHours, setOfficeHours] = useState(teacher?.officeHours || "");
  const [cvSummary, setCvSummary] = useState(teacher?.cvSummary || "");

  useEffect(() => {
    if (!teacher) return;
    setFullName(teacher.fullName || "");
    setEmail(teacher.email || "");
    setPhone(teacher.phone || "");
    setQualification(teacher.qualification || "");
    setSpecialization(teacher.specialization || "");
    setExperience(teacher.experience || "");
    setOfficeRoom(teacher.officeRoom || "");
    setOfficeHours(teacher.officeHours || "");
    setCvSummary(teacher.cvSummary || "");
  }, [teacher?.id]);

  const [currentPass, setCurrentPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacher) return;
    await updateTeacher(teacher.id, {
      fullName: fullName.trim() || teacher.fullName,
      email: email.trim(),
      phone: phone.trim(),
      qualification: qualification.trim(),
      specialization: specialization.trim(),
      experience: experience.trim(),
      officeRoom: officeRoom.trim(),
      officeHours: officeHours.trim(),
      cvSummary: cvSummary.trim(),
    });
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPass || newPass.length < 6 || newPass !== confirmPass) {
      pushToast("error", "Check passwords", "Ensure new passwords match and have 6+ characters.");
      return;
    }
    const ok = await changePassword(currentPass, newPass);
    if (ok) {
      setCurrentPass("");
      setNewPass("");
      setConfirmPass("");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="index-tab">My Account</div>
        <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
          Faculty Profile & Password
        </h1>
      </div>

      {teacher && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="w-4.5 h-4.5 text-[#B8892B]" />
              {teacher.fullName}
            </CardTitle>
            <div className="flex flex-wrap gap-2">
              <StatusTag tone="navy">Teacher ID: {teacher.teacherCode}</StatusTag>
              <StatusTag tone="gold">Login ID: {teacher.userId}</StatusTag>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3] dark:bg-[#0E1729] text-[13.5px]">
              <div>
                <div className="text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                  Department & Subject
                </div>
                <div className="font-semibold mt-0.5">
                  {teacher.department} · {teacher.subject}
                </div>
              </div>
              <div>
                <div className="text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                  Access Level
                </div>
                <div className="font-semibold mt-0.5">{teacher.accessLevel}</div>
              </div>
              <div>
                <div className="text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                  Joined Date
                </div>
                <div className="font-mono font-semibold mt-0.5">{teacher.joinedDate}</div>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@college.edu"
                  className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XX-XXXXXX"
                  className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                  Academic Qualification
                </label>
                <input
                  type="text"
                  value={qualification}
                  onChange={(e) => setQualification(e.target.value)}
                  placeholder="e.g. M.Sc. in Physics, DU"
                  className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                  Subject Specialization
                </label>
                <input
                  type="text"
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  placeholder="e.g. Mechanics, Optics & HSC Practical"
                  className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                  Teaching Experience
                </label>
                <input
                  type="text"
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  placeholder="e.g. 6 Years Teaching Experience"
                  className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                  Faculty Desk / Office Room
                </label>
                <input
                  type="text"
                  value={officeRoom}
                  onChange={(e) => setOfficeRoom(e.target.value)}
                  placeholder="e.g. Science Faculty Room 204"
                  className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                  Student Consultation Hours
                </label>
                <input
                  type="text"
                  value={officeHours}
                  onChange={(e) => setOfficeHours(e.target.value)}
                  placeholder="e.g. Sun & Tue · 12:30 PM – 2:00 PM"
                  className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                  About Me / Teaching Bio
                </label>
                <textarea
                  rows={3}
                  value={cvSummary}
                  onChange={(e) => setCvSummary(e.target.value)}
                  placeholder="Write a brief bio about your teaching focus, research, or academic guidance..."
                  className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" variant="gold">
                  Save Profile Details
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="w-4.5 h-4.5 text-[#B8892B]" />
            Change Password
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <PasswordInput
              value={currentPass}
              onChange={(e) => setCurrentPass(e.target.value)}
              placeholder="Current password"
              className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
            />
            <PasswordInput
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="New password (6+ chars)"
              className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
            />
            <PasswordInput
              value={confirmPass}
              onChange={(e) => setConfirmPass(e.target.value)}
              placeholder="Confirm new password"
              className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
            />
            <div className="sm:col-span-3">
              <Button type="submit">Update Password</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 7. Study Materials & Lesson Plans
// -----------------------------------------------------------------------------
export function TeacherMaterialsView() {
  const { state, currentUser, addStudyMaterial, deleteStudyMaterial, pushToast } = useCms();
  const teacher = state.teachers.find((t) => t.id === currentUser?.id);
  const allowedSections = getAssignedTeacherClassLabels(state, currentUser);

  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState(teacher?.subject || "Physics");
  const [classSection, setClassSection] = useState(allowedSections[0] || "");
  const [materialType, setMaterialType] = useState<
    "Lecture Note" | "Lesson Plan" | "Worksheet" | "Reference Link"
  >("Lecture Note");
  const [topic, setTopic] = useState("");
  const [resourceUrl, setResourceUrl] = useState("");
  const [description, setDescription] = useState("");
  const [filterClass, setFilterClass] = useState("ALL");

  useEffect(() => {
    if (allowedSections.length > 0 && !allowedSections.includes(classSection)) {
      setClassSection(allowedSections[0]);
    } else if (allowedSections.length === 0 && classSection !== "") {
      setClassSection("");
    }
  }, [allowedSections.join("|"), classSection]);

  const visibleMaterials = state.studyMaterials.filter(
    (m) =>
      (allowedSections.includes(m.classSection) || m.teacherId === currentUser?.id) &&
      (filterClass === "ALL" || m.classSection === filterClass)
  );

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !subject.trim() || !classSection) {
      pushToast("error", "Missing details", "Enter material title, subject, and class section.");
      return;
    }
    await addStudyMaterial({
      title: title.trim(),
      subject: subject.trim(),
      classSection,
      teacherId: teacher?.id || currentUser?.id || "",
      teacherName: teacher?.fullName || currentUser?.name || "Faculty",
      materialType,
      topic: topic.trim(),
      resourceUrl: resourceUrl.trim() || undefined,
      description: description.trim() || "Class study resource shared for student preparation.",
    });
    setTitle("");
    setTopic("");
    setResourceUrl("");
    setDescription("");
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="index-tab">Teaching Resources</div>
        <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
          Study Materials & Lesson Plans
        </h1>
      </div>

      {allowedSections.length === 0 ? (
        <EmptyState
          title="No classes assigned"
          description="Ask the Chief to assign classes before sharing study materials."
        />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookMarked className="w-4.5 h-4.5 text-[#B8892B]" />
                Share New Material
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePublish} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Material title (e.g. Ch.4 Formula Sheet)"
                    className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                  />
                  <select
                    value={materialType}
                    onChange={(e) => setMaterialType(e.target.value as typeof materialType)}
                    className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                  >
                    <option value="Lecture Note">Lecture Note</option>
                    <option value="Lesson Plan">Lesson Plan</option>
                    <option value="Worksheet">Worksheet</option>
                    <option value="Reference Link">Reference Link</option>
                  </select>
                  <select
                    value={classSection}
                    onChange={(e) => setClassSection(e.target.value)}
                    className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                  >
                    {allowedSections.map((label) => (
                      <option key={label} value={label}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Subject"
                    className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="Chapter / Topic (optional)"
                    className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                  />
                  <input
                    type="url"
                    value={resourceUrl}
                    onChange={(e) => setResourceUrl(e.target.value)}
                    placeholder="External Drive / PDF / Video link (optional)"
                    className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                  />
                </div>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Summary notes, reading instructions, or key takeaways..."
                  className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                />
                <Button type="submit" variant="gold">
                  <Plus className="w-4 h-4" />
                  Share Material with Class
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Published Resources ({visibleMaterials.length})</CardTitle>
              <select
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
                className="px-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              >
                <option value="ALL">All Assigned Classes</option>
                {allowedSections.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </CardHeader>
            <CardContent className="space-y-3">
              {visibleMaterials.length === 0 ? (
                <p className="text-[13.5px] text-[#475569] dark:text-[#CBD5E1]">
                  No study materials posted yet.
                </p>
              ) : (
                visibleMaterials.map((m) => (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3] dark:bg-[#0E1729] flex flex-wrap items-start justify-between gap-3"
                  >
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[14.5px]">{m.title}</span>
                        <StatusTag tone="navy">{m.materialType}</StatusTag>
                        <StatusTag tone="gold">{m.classSection}</StatusTag>
                      </div>
                      <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">
                        {m.subject}
                        {m.topic ? ` · ${m.topic}` : ""} · Shared by {m.teacherName} ({m.createdAt})
                      </div>
                      <p className="text-[13.5px] text-[#334155] dark:text-[#CBD5E1]">{m.description}</p>
                      {m.resourceUrl && (
                        <a
                          href={m.resourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#B8892B] hover:underline mt-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Open Resource Link
                        </a>
                      )}
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => deleteStudyMaterial(m.id)}>
                      <Trash2 className="w-3.5 h-3.5 text-[#A6402A]" />
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// 8. Class Progress & Insights
// -----------------------------------------------------------------------------
export function TeacherAnalyticsView() {
  const { state, currentUser } = useCms();
  const allowedSections = getAssignedTeacherClassLabels(state, currentUser);
  const threshold = state.attendancePolicyThreshold || 75;

  const scopedStudents = state.students.filter((s) =>
    allowedSections.includes(s.classSection)
  );
  const scopedAttendance = state.attendanceRecords.filter((r) =>
    allowedSections.includes(r.classSection)
  );
  const scopedMarks = state.marks.filter((m) =>
    allowedSections.includes(m.classSection)
  );
  const scopedAssignments = state.assignments.filter((a) =>
    allowedSections.includes(a.classSection)
  );

  let totalPresentSlots = 0;
  let totalMarkedSlots = 0;
  scopedAttendance.forEach((r) => {
    Object.values(r.entries).forEach((v) => {
      totalMarkedSlots += 1;
      if (v === "P") totalPresentSlots += 1;
    });
  });
  const avgAttendancePct =
    totalMarkedSlots > 0 ? Math.round((totalPresentSlots / totalMarkedSlots) * 100) : 100;

  const atRiskStudents = scopedStudents
    .map((s) => {
      const records = state.attendanceRecords.filter((r) => r.classSection === s.classSection);
      let present = 0;
      let total = 0;
      records.forEach((r) => {
        if (r.entries[s.id]) {
          total += 1;
          if (r.entries[s.id] === "P") present += 1;
        }
      });
      const pct = total > 0 ? Math.round((present / total) * 100) : 100;
      return { student: s, present, total, pct };
    })
    .filter((item) => item.total > 0 && item.pct < threshold);

  const avgMarks =
    scopedMarks.length > 0
      ? Math.round(
          scopedMarks.reduce((sum, m) => sum + m.theory + m.mcq + m.practical, 0) /
            scopedMarks.length
        )
      : 0;

  const totalExpectedSubmissions = scopedAssignments.reduce((sum, a) => {
    const clsSize = state.students.filter((s) => s.classSection === a.classSection).length;
    return sum + clsSize;
  }, 0);
  const actualSubmissions = scopedAssignments.reduce((sum, a) => sum + a.submissions.length, 0);

  return (
    <div className="space-y-6">
      <div>
        <div className="index-tab">Academic Analytics</div>
        <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
          Class Progress & Insights
        </h1>
      </div>

      {allowedSections.length === 0 ? (
        <EmptyState
          title="No classes assigned"
          description="Ask the Chief to assign classes to view class progress."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              label="Average Attendance"
              value={`${avgAttendancePct}%`}
              sub={`${scopedAttendance.length} class sessions logged`}
              tag="Presence"
              accent={avgAttendancePct >= threshold ? "green" : "gold"}
            />
            <StatCard
              label="Students Below Threshold"
              value={atRiskStudents.length}
              sub={`Policy threshold: ${threshold}%`}
              tag="Attention"
              accent={atRiskStudents.length > 0 ? "gold" : "green"}
            />
            <StatCard
              label="Average Exam Score"
              value={scopedMarks.length > 0 ? `${avgMarks}` : "—"}
              sub={`${scopedMarks.length} mark entries recorded`}
              tag="Marks"
              accent="navy"
            />
            <StatCard
              label="Assignment Submissions"
              value={`${actualSubmissions}/${totalExpectedSubmissions || 0}`}
              sub={`${scopedAssignments.length} active assignments`}
              tag="Coursework"
              accent="navy"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="w-4.5 h-4.5 text-[#B8892B]" />
                  Section-Wise Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {allowedSections.map((sec) => {
                  const secStudents = scopedStudents.filter((s) => s.classSection === sec);
                  const secAtt = scopedAttendance.filter((r) => r.classSection === sec);
                  let p = 0;
                  let t = 0;
                  secAtt.forEach((r) =>
                    Object.values(r.entries).forEach((v) => {
                      t += 1;
                      if (v === "P") p += 1;
                    })
                  );
                  const rate = t > 0 ? Math.round((p / t) * 100) : 100;
                  const secMarks = scopedMarks.filter((m) => m.classSection === sec);
                  const secAvg =
                    secMarks.length > 0
                      ? Math.round(
                          secMarks.reduce((s, m) => s + m.theory + m.mcq + m.practical, 0) /
                            secMarks.length
                        )
                      : 0;
                  return (
                    <div
                      key={sec}
                      className="p-3 rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3] dark:bg-[#0E1729] flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-semibold text-[14px]">{sec}</div>
                        <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">
                          {secStudents.length} students · {secAtt.length} roll calls
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusTag tone={rate >= threshold ? "green" : "red"}>
                          Att: {rate}%
                        </StatusTag>
                        <StatusTag tone="navy">
                          Avg Marks: {secMarks.length > 0 ? secAvg : "—"}
                        </StatusTag>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Students Needing Attendance Follow-up</CardTitle>
              </CardHeader>
              <CardContent>
                {atRiskStudents.length === 0 ? (
                  <p className="text-[13.5px] text-[#2E7D4F] dark:text-[#86EFAC] font-medium">
                    All students meet the {threshold}% attendance rule.
                  </p>
                ) : (
                  <div className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                    {atRiskStudents.map(({ student, present, total, pct }) => (
                      <div
                        key={student.id}
                        className="py-2.5 flex items-center justify-between gap-3 text-[13.5px]"
                      >
                        <div>
                          <span className="font-mono font-bold mr-2">{student.roll}</span>
                          <span className="font-semibold">{student.fullName}</span>
                          <span className="ml-2 text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">
                            ({student.classSection})
                          </span>
                        </div>
                        <StatusTag tone="red">
                          {present}/{total} ({pct}%)
                        </StatusTag>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
