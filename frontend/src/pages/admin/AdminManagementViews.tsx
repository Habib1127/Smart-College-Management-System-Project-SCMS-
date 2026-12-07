import React, { useMemo, useState } from "react";
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  ExternalLink,
  History,
  KeyRound,
  Lock,
  MailCheck,
  Megaphone,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import { RESULT_MONTH_OPTIONS, resolveMarkMonth, resolveMarkYear } from "@/src/lib/utils";
import {
  CLASS_EXAM_TITLES,
  GpaCalculator,
  isMainExamName,
  MAIN_EXAM_TITLES,
  type AdminDepartment,
  type NoticeAudience,
  type StudentMarkEntry,
} from "@/src/types/cms";
import { Button } from "@/src/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/src/components/ui/Card";
import { StatusTag } from "@/src/components/ui/Badge";
import { ConfirmDialog, Dialog } from "@/src/components/ui/Dialog";
import { PasswordInput } from "@/src/components/ui/PasswordInput";
import { Tooltip } from "@/src/components/ui/Tooltip";
import { PrintDocumentModal, type PrintableDoc } from "@/src/components/shared/PrintDocumentModal";

/**
 * AdminManagementViews
 * --------------------
 * Houses four administrative management modules:
 * 1. AdminResultView      - Tabulation sheet, GPA calculation, result publishing & transcripts
 * 2. AdminAssignmentsView - Oversight for coursework deadlines and student submissions
 * 3. AdminNoticeView      - Publishing and removing official campus circulars
 * 4. AdminSettingsView    - Institution profile, staff email verification switch, password & DB reset
 */

// -----------------------------------------------------------------------------
// 1. Result Processing & Transcripts
// -----------------------------------------------------------------------------
export function AdminResultView() {
  const {
    state,
    currentUser,
    isSuperAdmin,
    upsertMarkEntry,
    verifyExamMarks,
    publishExamResults,
    returnMarksToDraft,
    pushToast,
  } = useCms();

  const adminDept = !isSuperAdmin ? currentUser?.adminDepartment : undefined;
  const isExamControl = !isSuperAdmin && adminDept === "Exam Control";
  const isAcademicReadOnly = !isSuperAdmin && !isExamControl;
  const canEditMarks = isExamControl;

  const defaultSection = state.classes[0]
    ? `${state.classes[0].shortClass} · ${state.classes[0].section}`
    : "1st Yr · A";

  const [viewMode, setViewMode] = useState<"tabulation" | "student-history">(
    isAcademicReadOnly ? "student-history" : "tabulation"
  );
  const [yearFilter, setYearFilter] = useState<string>("ALL");
  const [monthFilter, setMonthFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | "main" | "test">("ALL");
  const [examName, setExamName] = useState("Mid-term Exam 2026");
  const [departmentFilter, setDepartmentFilter] = useState<string>("ALL");
  const [classSection, setClassSection] = useState(defaultSection);
  const [historySectionFilter, setHistorySectionFilter] = useState<string>("ALL");
  const [subjectFilter, setSubjectFilter] = useState<string>("ALL");
  const [testTagFilter, setTestTagFilter] = useState<string>("ALL");
  const [studentQuery, setStudentQuery] = useState("");
  const [clearanceFilter, setClearanceFilter] = useState<"ALL" | "CLEARED" | "BLOCKED">("ALL");
  const [printDoc, setPrintDoc] = useState<PrintableDoc | null>(null);

  // Marks Entry / Verification Modal state
  const [marksModalOpen, setMarksModalOpen] = useState(false);
  const [entryStudentId, setEntryStudentId] = useState("");
  const [entrySubject, setEntrySubject] = useState("");
  const [entryTheory, setEntryTheory] = useState(0);
  const [entryMcq, setEntryMcq] = useState(0);
  const [entryPractical, setEntryPractical] = useState(0);
  const [entryExamDate, setEntryExamDate] = useState(new Date().toISOString().slice(0, 10));
  const [entryTestTag, setEntryTestTag] = useState("");
  const [entryStatus, setEntryStatus] = useState<StudentMarkEntry["status"]>("Verified");

  // Available Years across marks, schedules, and defaults
  const availableYears = useMemo(() => {
    const yrs = new Set<string>(["2026", "2025"]);
    state.marks.forEach((m) => {
      const y = resolveMarkYear(m.examDate, m.examName);
      if (y) yrs.add(y);
    });
    state.examSchedule.forEach((ex) => {
      if (ex.isoDate && ex.isoDate.length >= 4) yrs.add(ex.isoDate.slice(0, 4));
    });
    return Array.from(yrs).sort((a, b) => b.localeCompare(a));
  }, [state.marks, state.examSchedule]);

  // All known exam titles filtered by Year / Month / Category
  const allExamOptions = useMemo(
    () =>
      Array.from(
        new Set([
          "Mid-term Exam 2026",
          "Test Exam (Pre-Board)",
          ...MAIN_EXAM_TITLES,
          ...CLASS_EXAM_TITLES,
          ...state.examSchedule.map((e) => e.examName),
          ...state.seatPlans.map((s) => s.examName),
          ...state.marks.map((m) => m.examName),
        ])
      ),
    [state.examSchedule, state.seatPlans, state.marks]
  );

  const filteredExamOptions = useMemo(() => {
    const filtered = allExamOptions.filter((name) => {
      const schedItems = state.examSchedule.filter((e) => e.examName === name);
      const isMain = isMainExamName(name, schedItems[0]?.category);
      if (categoryFilter === "main" && !isMain) return false;
      if (categoryFilter === "test" && isMain) return false;

      const marksForName = state.marks.filter(
        (m) => m.examName === name && (!isAcademicReadOnly || m.status === "Published")
      );

      if (yearFilter !== "ALL") {
        const markMatch = marksForName.some(
          (m) => resolveMarkYear(m.examDate, m.examName) === yearFilter
        );
        const schedMatch = schedItems.some((e) => (e.isoDate || "").startsWith(yearFilter));
        const titleMatch = name.includes(yearFilter);
        if (!markMatch && !schedMatch && !titleMatch) return false;
      }

      if (monthFilter !== "ALL") {
        const markMatch = marksForName.some((m) => resolveMarkMonth(m.examDate) === monthFilter);
        const schedMatch = schedItems.some((e) => (e.isoDate || "").slice(5, 7) === monthFilter);
        if (!markMatch && !schedMatch) return false;
      }

      return true;
    });
    return filtered.length > 0 ? filtered : allExamOptions;
  }, [
    allExamOptions,
    state.examSchedule,
    state.marks,
    categoryFilter,
    yearFilter,
    monthFilter,
    isAcademicReadOnly,
  ]);

  const effectiveExamName = filteredExamOptions.includes(examName)
    ? examName
    : filteredExamOptions[0] || examName;

  const availableSubjectNames = useMemo(() => {
    const set = new Set<string>();
    const depts =
      departmentFilter === "ALL"
        ? state.departments
        : state.departments.filter((d) => d.name === departmentFilter);
    depts.forEach((d) => d.subjects.forEach((s) => set.add(s.name)));
    if (departmentFilter === "ALL") {
      state.marks.forEach((m) => set.add(m.subject));
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [state.departments, state.marks, departmentFilter]);

  const availableTestTags = useMemo(() => {
    const tags = new Set<string>();
    state.marks.forEach((m) => {
      if (m.examName === effectiveExamName && m.classSection === classSection && m.testTag) {
        tags.add(m.testTag);
      }
    });
    return Array.from(tags).sort();
  }, [state.marks, effectiveExamName, classSection]);

  const filteredClasses = useMemo(
    () =>
      departmentFilter === "ALL"
        ? state.classes
        : state.classes.filter((c) => c.department === departmentFilter),
    [state.classes, departmentFilter]
  );

  const classStudents = state.students.filter(
    (s) =>
      s.classSection === classSection &&
      (departmentFilter === "ALL" || s.department === departmentFilter)
  );

  const openMarksEntryFor = (stuId?: string) => {
    if (!canEditMarks) return;
    const targetStu = classStudents.find((s) => s.id === stuId) || classStudents[0];
    if (!targetStu) {
      pushToast("info", "No students in this section");
      return;
    }
    const dept = state.departments.find((d) => d.name === targetStu.department);
    const firstSub =
      subjectFilter !== "ALL" ? subjectFilter : dept?.subjects[0]?.name || "Physics";
    const defaultTag = testTagFilter !== "ALL" ? testTagFilter : "";
    const existing = state.marks.find(
      (m) =>
        m.examName === effectiveExamName &&
        m.classSection === classSection &&
        m.studentId === targetStu.id &&
        m.subject === firstSub &&
        (m.testTag || "") === defaultTag
    );
    const sched = state.examSchedule.find(
      (e) =>
        e.examName === effectiveExamName &&
        e.classSection === classSection &&
        e.subject === firstSub
    );
    const resolvedStatus: StudentMarkEntry["status"] =
      existing?.status && (isExamControl || existing.status !== "Published")
        ? existing.status
        : "Verified";

    setEntryStudentId(targetStu.id);
    setEntrySubject(firstSub);
    setEntryTheory(existing?.theory ?? 0);
    setEntryMcq(existing?.mcq ?? 0);
    setEntryPractical(existing?.practical ?? 0);
    setEntryExamDate(
      existing?.examDate || sched?.isoDate || new Date().toISOString().slice(0, 10)
    );
    setEntryTestTag(existing?.testTag ?? defaultTag);
    setEntryStatus(resolvedStatus);
    setMarksModalOpen(true);
  };

  const handleLoadSubjectMark = (stuId: string, subName: string, overrideTag?: string) => {
    setEntryStudentId(stuId);
    setEntrySubject(subName);
    const tagToMatch = (overrideTag !== undefined ? overrideTag : entryTestTag).trim();
    const existing = state.marks.find(
      (m) =>
        m.examName === effectiveExamName &&
        m.classSection === classSection &&
        m.studentId === stuId &&
        m.subject === subName &&
        (m.testTag || "") === tagToMatch
    );
    const sched = state.examSchedule.find(
      (e) =>
        e.examName === effectiveExamName &&
        e.classSection === classSection &&
        e.subject === subName
    );
    const resolvedStatus: StudentMarkEntry["status"] =
      existing?.status && (isExamControl || existing.status !== "Published")
        ? existing.status
        : "Verified";

    setEntryTheory(existing?.theory ?? 0);
    setEntryMcq(existing?.mcq ?? 0);
    setEntryPractical(existing?.practical ?? 0);
    setEntryExamDate(
      existing?.examDate || sched?.isoDate || entryExamDate || new Date().toISOString().slice(0, 10)
    );
    setEntryStatus(resolvedStatus);
  };

  const saveCurrentMarkEntry = async () => {
    const stu = classStudents.find((s) => s.id === entryStudentId);
    if (!stu || !entrySubject) return false;
    const safeStatus: StudentMarkEntry["status"] =
      !isExamControl && entryStatus === "Published" ? "Verified" : entryStatus;
    await upsertMarkEntry({
      examName: effectiveExamName,
      classSection,
      subject: entrySubject,
      studentId: stu.id,
      roll: stu.roll,
      studentName: stu.fullName,
      theory: Number(entryTheory) || 0,
      mcq: Number(entryMcq) || 0,
      practical: Number(entryPractical) || 0,
      examDate: entryExamDate || undefined,
      testTag: entryTestTag.trim() || undefined,
      status: safeStatus,
    });
    pushToast("success", "Mark entry saved", `${stu.fullName} · ${entrySubject} (${safeStatus})`);
    return true;
  };

  const handleSaveMarkEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await saveCurrentMarkEntry();
    if (ok) setMarksModalOpen(false);
  };

  const handleSaveAndNextSubject = async () => {
    const ok = await saveCurrentMarkEntry();
    if (!ok) return;
    const idx = modalSubjects.findIndex((s) => s.name === entrySubject);
    if (idx >= 0 && idx + 1 < modalSubjects.length) {
      handleLoadSubjectMark(entryStudentId, modalSubjects[idx + 1].name);
    } else {
      setMarksModalOpen(false);
    }
  };

  const studentResults = classStudents.map((stu) => {
    const entries = state.marks.filter((m) => {
      if (m.examName !== effectiveExamName || m.classSection !== classSection || m.studentId !== stu.id) {
        return false;
      }
      if (isAcademicReadOnly && m.status !== "Published") return false;
      if (subjectFilter !== "ALL" && m.subject !== subjectFilter) return false;
      if (testTagFilter !== "ALL" && (m.testTag || "") !== testTagFilter) return false;
      if (yearFilter !== "ALL" && resolveMarkYear(m.examDate, m.examName) !== yearFilter) return false;
      if (monthFilter !== "ALL" && resolveMarkMonth(m.examDate) !== monthFilter) return false;
      return true;
    });

    const items = entries.map((m) => {
      const cfg = GpaCalculator.findSubjectConfig(state.departments, m.subject, stu.department);
      return {
        subject: m.subject,
        code: cfg.code,
        theory: m.theory,
        practical: m.practical,
        mcq: m.mcq,
        total: m.theory + m.practical + m.mcq,
        isFourthSubject: Boolean(cfg.isFourthSubject),
        ...GpaCalculator.getGradeAndPoint(m.theory + m.practical + m.mcq, {
          theory: m.theory,
          practical: m.practical,
          mcq: m.mcq,
          theoryMax: cfg.theoryMax,
          practicalMax: cfg.practicalMax,
          mcqMax: cfg.mcqMax,
        }),
      };
    });

    const summary = GpaCalculator.calculateTermGpa(
      entries.map((m) => {
        const cfg = GpaCalculator.findSubjectConfig(state.departments, m.subject, stu.department);
        return {
          theory: m.theory,
          practical: m.practical,
          mcq: m.mcq,
          theoryMax: cfg.theoryMax,
          practicalMax: cfg.practicalMax,
          mcqMax: cfg.mcqMax,
          isFourthSubject: cfg.isFourthSubject,
        };
      })
    );
    const allPublished = entries.length > 0 && entries.every((m) => m.status === "Published");
    const allVerified =
      entries.length > 0 &&
      entries.every((m) => m.status === "Verified" || m.status === "Published");

    // Cross-module RBAC link: Accounts unpaid dues/fines block Exam Control Admit Card generation
    const unpaidBalance = state.dues
      .filter((d) => d.studentId === stu.id && d.amount - d.paidAmount > 0)
      .reduce((sum, d) => sum + (d.amount - d.paidAmount), 0);
    const hasDueBlock = unpaidBalance > 0 || stu.status === "Fee Due";

    return { stu, items, summary, allPublished, allVerified, unpaidBalance, hasDueBlock };
  });

  // Student All-Results History across ALL sections, years, months, and test batches
  const studentHistoryCards = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    const candidates = state.students.filter((stu) => {
      if (departmentFilter !== "ALL" && stu.department !== departmentFilter) {
        return false;
      }
      if (historySectionFilter !== "ALL" && stu.classSection !== historySectionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        stu.fullName.toLowerCase().includes(q) ||
        stu.roll.toLowerCase().includes(q) ||
        stu.userId.toLowerCase().includes(q)
      );
    });

    return candidates
      .map((stu) => {
        const matchingMarks = state.marks.filter((m) => {
          if (m.studentId !== stu.id) return false;
          if (isAcademicReadOnly && m.status !== "Published") return false;
          const isMain = isMainExamName(m.examName);
          if (categoryFilter === "main" && !isMain) return false;
          if (categoryFilter === "test" && isMain) return false;
          if (yearFilter !== "ALL" && resolveMarkYear(m.examDate, m.examName) !== yearFilter) return false;
          if (monthFilter !== "ALL" && resolveMarkMonth(m.examDate) !== monthFilter) return false;
          if (subjectFilter !== "ALL" && m.subject !== subjectFilter) return false;
          return true;
        });

        // Group marks by examName + testTag so weekly/monthly batches stay neatly separated
        const batchMap = new Map<
          string,
          {
            examName: string;
            testTag: string;
            examDate: string;
            entries: StudentMarkEntry[];
          }
        >();

        matchingMarks.forEach((m) => {
          const tag = m.testTag || "";
          const key = `${m.examName}__${tag}`;
          const existing = batchMap.get(key);
          if (existing) {
            existing.entries.push(m);
            if (!existing.examDate && m.examDate) existing.examDate = m.examDate;
          } else {
            batchMap.set(key, {
              examName: m.examName,
              testTag: tag,
              examDate: m.examDate || "",
              entries: [m],
            });
          }
        });

        const examGroups = Array.from(batchMap.values())
          .map((grp) => {
            const rows = grp.entries.map((m) => {
              const cfg = GpaCalculator.findSubjectConfig(
                state.departments,
                m.subject,
                stu.department
              );
              return {
                id: m.id,
                subject: m.subject,
                code: cfg.code,
                theory: m.theory,
                mcq: m.mcq,
                practical: m.practical,
                total: m.theory + m.mcq + m.practical,
                isFourthSubject: Boolean(cfg.isFourthSubject),
                status: m.status,
                ...GpaCalculator.getGradeAndPoint(m.theory + m.mcq + m.practical, {
                  theory: m.theory,
                  mcq: m.mcq,
                  practical: m.practical,
                  theoryMax: cfg.theoryMax,
                  mcqMax: cfg.mcqMax,
                  practicalMax: cfg.practicalMax,
                }),
              };
            });

            const summary = GpaCalculator.calculateTermGpa(
              grp.entries.map((m) => {
                const cfg = GpaCalculator.findSubjectConfig(
                  state.departments,
                  m.subject,
                  stu.department
                );
                return {
                  theory: m.theory,
                  mcq: m.mcq,
                  practical: m.practical,
                  theoryMax: cfg.theoryMax,
                  mcqMax: cfg.mcqMax,
                  practicalMax: cfg.practicalMax,
                  isFourthSubject: cfg.isFourthSubject,
                };
              })
            );

            const allPublished = grp.entries.every((m) => m.status === "Published");
            return {
              ...grp,
              rows,
              summary,
              allPublished,
            };
          })
          .sort((a, b) => (b.examDate || "").localeCompare(a.examDate || ""));

        return { stu, examGroups };
      })
      .filter((card) => (q ? true : card.examGroups.length > 0));
  }, [
    state.students,
    state.marks,
    state.departments,
    departmentFilter,
    historySectionFilter,
    studentQuery,
    isAcademicReadOnly,
    categoryFilter,
    yearFilter,
    monthFilter,
    subjectFilter,
  ]);

  const handlePrintExamReport = () => {
    const withResults = studentResults.filter((r) => r.items.length > 0);
    const passed = withResults.filter((r) => r.summary.grade !== "F").length;
    const avgGpa =
      withResults.length > 0
        ? (withResults.reduce((sum, r) => sum + r.summary.gpa, 0) / withResults.length).toFixed(2)
        : "0.00";
    const blockedCount = studentResults.filter((r) => r.hasDueBlock).length;

    setPrintDoc({
      type: "report",
      title: `Examination Report · ${effectiveExamName}`,
      subtitle: `Section ${classSection} · Result & Fee Clearance Summary`,
      generatedBy: currentUser?.name || adminDept || "Super Admin",
      kpis: [
        { label: "Total Students", value: String(studentResults.length) },
        { label: "Evaluated", value: String(withResults.length) },
        { label: "Passed / Avg GPA", value: `${passed} (${avgGpa})` },
        { label: "Admit Blocked (Due)", value: String(blockedCount) },
      ],
      columns: ["Roll", "Student", "Subjects", "GPA (5.00)", "Grade", "Result Status", "Admit Clearance"],
      rows: studentResults.map((r) => [
        r.stu.roll,
        r.stu.fullName,
        String(r.items.length),
        r.items.length > 0 ? r.summary.gpa.toFixed(2) : "—",
        r.items.length > 0 ? r.summary.grade : "—",
        r.allPublished ? "Published" : r.allVerified ? "Verified" : r.items.length > 0 ? "Submitted" : "Pending",
        r.hasDueBlock ? `Blocked (Due ${r.unpaidBalance.toLocaleString("en-US")})` : "Cleared",
      ]),
      footerNote: "Admit card clearance reflects live Accounts Office dues ledger.",
    });
  };

  const modalStudent = classStudents.find((s) => s.id === entryStudentId) || classStudents[0];
  const modalSubjects =
    state.departments.find((d) => d.name === modalStudent?.department)?.subjects || [];
  const activeSubjectCfg = modalSubjects.find((s) => s.name === entrySubject);

  const evaluatedResults = studentResults.filter((r) => r.items.length > 0);
  const publishedCount = studentResults.filter((r) => r.allPublished).length;
  const verifiedCount = studentResults.filter((r) => r.allVerified).length;
  const passedCount = evaluatedResults.filter((r) => r.summary.grade !== "F").length;
  const avgGpaLabel =
    evaluatedResults.length > 0
      ? (
          evaluatedResults.reduce((sum, r) => sum + r.summary.gpa, 0) / evaluatedResults.length
        ).toFixed(2)
      : "—";
  const clearedCount = studentResults.filter((r) => !r.hasDueBlock).length;
  const blockedCount = studentResults.length - clearedCount;

  const filteredStudentResults = studentResults.filter((r) => {
    if (clearanceFilter === "CLEARED" && r.hasDueBlock) return false;
    if (clearanceFilter === "BLOCKED" && !r.hasDueBlock) return false;
    const q = studentQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      r.stu.fullName.toLowerCase().includes(q) ||
      r.stu.roll.toLowerCase().includes(q) ||
      r.stu.userId.toLowerCase().includes(q)
    );
  });

  const liveModalTotal =
    (Number(entryTheory) || 0) + (Number(entryMcq) || 0) + (Number(entryPractical) || 0);
  const liveModalGrade = GpaCalculator.getGradeAndPoint(
    liveModalTotal,
    activeSubjectCfg
      ? {
          theory: Number(entryTheory) || 0,
          mcq: Number(entryMcq) || 0,
          practical: Number(entryPractical) || 0,
          theoryMax: activeSubjectCfg.theoryMax,
          mcqMax: activeSubjectCfg.mcqMax,
          practicalMax: activeSubjectCfg.practicalMax,
        }
      : undefined
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="index-tab">
            {isSuperAdmin
              ? "Super Admin Oversight"
              : isAcademicReadOnly
                ? "Academic Office"
                : "Exam Control"}
          </div>
          <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
            {isAcademicReadOnly
              ? "Student Results & Academic Archive"
              : isSuperAdmin
                ? "Examination Results Overview"
                : "Admit Cards, Marks & Publishing"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Toggle */}
          <div className="inline-flex rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("student-history")}
              className={`px-2.5 py-1 rounded-[3px] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === "student-history"
                  ? "bg-[#16233F] text-[#E9CE8E]"
                  : "text-[#5B6478] dark:text-[#94A3B8]"
              }`}
            >
              <History className="w-3.5 h-3.5" />
              All-Results History
            </button>
            <button
              type="button"
              onClick={() => setViewMode("tabulation")}
              className={`px-2.5 py-1 rounded-[3px] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === "tabulation"
                  ? "bg-[#16233F] text-[#E9CE8E]"
                  : "text-[#5B6478] dark:text-[#94A3B8]"
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              Exam Tabulation
            </button>
          </div>

          {canEditMarks && viewMode === "tabulation" && (
            <>
              <Button size="sm" variant="ghost" onClick={() => openMarksEntryFor()}>
                <Edit3 className="w-4 h-4" />
                Marks Entry
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  verifyExamMarks(
                    effectiveExamName,
                    classSection,
                    testTagFilter !== "ALL" ? testTagFilter : undefined
                  )
                }
              >
                <ShieldCheck className="w-4 h-4" />
                Verify Marks
              </Button>
            </>
          )}

          {isExamControl && viewMode === "tabulation" && (
            <>
              <Button
                size="sm"
                variant="gold"
                onClick={() =>
                  publishExamResults(
                    effectiveExamName,
                    classSection,
                    subjectFilter !== "ALL" ? subjectFilter : undefined,
                    testTagFilter !== "ALL" ? testTagFilter : undefined
                  )
                }
              >
                <CheckCircle2 className="w-4 h-4" />
                Publish Results
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  returnMarksToDraft(
                    effectiveExamName,
                    classSection,
                    subjectFilter !== "ALL" ? subjectFilter : undefined,
                    testTagFilter !== "ALL" ? testTagFilter : undefined
                  )
                }
              >
                <RotateCcw className="w-4 h-4" />
                Return to Draft
              </Button>
            </>
          )}

          {isSuperAdmin && <StatusTag tone="navy">Read-Only Overview</StatusTag>}

          {viewMode === "tabulation" && (
            <Button size="sm" variant="ghost" onClick={handlePrintExamReport}>
              <Printer className="w-4 h-4" />
              Exam Report
            </Button>
          )}
        </div>
      </div>

      {/* Role Authority Notice */}
      {isExamControl && (
        <div className="px-3.5 py-2.5 rounded-[4px] border border-[#E6D19C] dark:border-[#5C461B] bg-[#FAF2DE]/60 dark:bg-[#2B2210]/40 text-[12.5px] text-[#16233F] dark:text-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Exam Control Office</strong> enters, verifies, and officially publishes student examination results.
          </span>
          <StatusTag tone="gold">Publish Authority: Exam Control Office</StatusTag>
        </div>
      )}
      {isSuperAdmin && (
        <div className="px-3.5 py-2.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729] text-[12.5px] text-[#16233F] dark:text-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
          <span>
            Super Admin monitors result readiness and publication status. Official publishing is managed exclusively by <strong>Exam Control Office</strong>.
          </span>
          <StatusTag tone="navy">Oversight Overview Only</StatusTag>
        </div>
      )}

      {/* Structured Search & Filter Strip (Year / Month / Category / Department / Exam or Section / Subject / Search) */}
      <Card>
        <CardContent className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold text-[#5B6478] dark:text-[#94A3B8] mb-1">
              Academic Year
            </label>
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px] font-mono"
            >
              <option value="ALL">All Years</option>
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#5B6478] dark:text-[#94A3B8] mb-1">
              Month (Tests & Exams)
            </label>
              <select
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              >
                {RESULT_MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#5B6478] dark:text-[#94A3B8] mb-1">
              Exam Category
            </label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as "ALL" | "main" | "test")}
              className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
            >
              <option value="ALL">All Exam Types</option>
              <option value="main">Term &amp; Board Exams</option>
              <option value="test">Weekly / Monthly Tests</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#5B6478] dark:text-[#94A3B8] mb-1">
              Department
            </label>
            <select
              value={departmentFilter}
              onChange={(e) => {
                const nextDept = e.target.value;
                setDepartmentFilter(nextDept);
                setHistorySectionFilter("ALL");
                setSubjectFilter("ALL");
                if (nextDept !== "ALL") {
                  const firstMatch = state.classes.find((c) => c.department === nextDept);
                  if (firstMatch) {
                    const nextSec = `${firstMatch.shortClass} · ${firstMatch.section}`;
                    const currentMatch = state.classes.find(
                      (c) =>
                        `${c.shortClass} · ${c.section}` === classSection &&
                        c.department === nextDept
                    );
                    if (!currentMatch) {
                      setClassSection(nextSec);
                      setTestTagFilter("ALL");
                    }
                  }
                }
              }}
              className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
            >
              <option value="ALL">All Departments</option>
              {state.departments.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          {viewMode === "tabulation" ? (
            <div>
              <label className="block text-[11px] font-bold text-[#5B6478] dark:text-[#94A3B8] mb-1">
                Exam Name
              </label>
              <select
                value={effectiveExamName}
                onChange={(e) => {
                  setExamName(e.target.value);
                  setTestTagFilter("ALL");
                }}
                className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px] font-medium"
              >
                {filteredExamOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-[11px] font-bold text-[#5B6478] dark:text-[#94A3B8] mb-1">
                Class &amp; Section
              </label>
              <select
                value={historySectionFilter}
                onChange={(e) => setHistorySectionFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              >
                <option value="ALL">All Sections</option>
                {filteredClasses.map((c) => {
                  const label = `${c.shortClass} · ${c.section}`;
                  return (
                    <option key={c.id} value={label}>
                      {label}
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {viewMode === "tabulation" ? (
            <div>
              <label className="block text-[11px] font-bold text-[#5B6478] dark:text-[#94A3B8] mb-1">
                Section
              </label>
              <select
                value={classSection}
                onChange={(e) => {
                  setClassSection(e.target.value);
                  setTestTagFilter("ALL");
                }}
                className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              >
                {filteredClasses.map((c) => {
                  const label = `${c.shortClass} · ${c.section}`;
                  return (
                    <option key={c.id} value={label}>
                      {label}
                    </option>
                  );
                })}
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-[11px] font-bold text-[#5B6478] dark:text-[#94A3B8] mb-1">
                Subject Filter
              </label>
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              >
                <option value="ALL">All Subjects</option>
                {availableSubjectNames.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-[#5B6478] dark:text-[#94A3B8] mb-1">
              {viewMode === "tabulation" && availableTestTags.length > 0
                ? "Test Batch / Search"
                : "Search Student"}
            </label>
            {viewMode === "tabulation" && availableTestTags.length > 0 ? (
              <select
                value={testTagFilter}
                onChange={(e) => setTestTagFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              >
                <option value="ALL">All Test Batches</option>
                {availableTestTags.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            ) : (
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8C95A8] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  placeholder="Name, roll, or ID..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                />
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {viewMode === "student-history" ? (
        <div className="space-y-4">
          {studentHistoryCards.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-[13.5px] text-[#5B6478] dark:text-[#94A3B8]">
                No student result records match your search or selected Year / Month / Category filters.
              </CardContent>
            </Card>
          ) : (
            studentHistoryCards.map(({ stu, examGroups }) => (
              <Card key={stu.id}>
                <CardHeader className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[#8A6216] dark:text-[#E9CE8E]">
                        Roll {stu.roll}
                      </span>
                      <span>{stu.fullName}</span>
                    </CardTitle>
                    <div className="text-[12.5px] text-[#5B6478] dark:text-[#94A3B8] mt-0.5">
                      {stu.userId} · {stu.classSection} · {stu.department}
                    </div>
                  </div>
                  <StatusTag tone="navy">
                    {examGroups.length} Exam Record{examGroups.length === 1 ? "" : "s"}
                  </StatusTag>
                </CardHeader>
                <CardContent className="space-y-4">
                  {examGroups.length === 0 ? (
                    <p className="text-[13px] text-[#5B6478] dark:text-[#94A3B8]">
                      No published results recorded under the current filters for this student.
                    </p>
                  ) : (
                    examGroups.map((grp, idx) => (
                      <div
                        key={`${grp.examName}-${grp.testTag}-${idx}`}
                        className="rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] overflow-hidden"
                      >
                        <div className="px-3.5 py-2.5 bg-[#FAF8F3] dark:bg-[#0E1729] border-b border-[#ECE7D9] dark:border-[#1E2C47] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[13.5px] text-[#16233F] dark:text-[#F1F5F9]">
                              {grp.examName}
                            </span>
                            {grp.testTag && <StatusTag tone="gold">{grp.testTag}</StatusTag>}
                            {grp.examDate && (
                              <span className="font-mono text-[11.5px] text-[#5B6478] dark:text-[#94A3B8]">
                                {grp.examDate}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusTag tone={grp.summary.grade === "F" ? "red" : "green"}>
                              GPA {grp.summary.gpa.toFixed(2)} ({grp.summary.grade})
                            </StatusTag>
                            <StatusTag tone={grp.allPublished ? "navy" : "gold"}>
                              {grp.allPublished ? "Published" : "Pending Publish"}
                            </StatusTag>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                setPrintDoc({
                                  type: "transcript",
                                  student: stu,
                                  examName: grp.testTag
                                    ? `${grp.examName} (${grp.testTag})`
                                    : grp.examName,
                                  rows: grp.rows,
                                  summary: grp.summary,
                                })
                              }
                            >
                              <Printer className="w-3.5 h-3.5" />
                              Marksheet
                            </Button>
                          </div>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-[13px]">
                            <thead className="border-b border-[#ECE7D9] dark:border-[#1E2C47] text-[12px] font-semibold text-[#5B6478] dark:text-[#CBD5E1]">
                              <tr>
                                <th className="w-20 px-3 py-2 text-center">Code</th>
                                <th className="px-3 py-2">Subject</th>
                                <th className="w-16 px-2 py-2 text-center">CQ</th>
                                <th className="w-16 px-2 py-2 text-center">MCQ</th>
                                <th className="w-16 px-2 py-2 text-center">Prac</th>
                                <th className="w-20 px-2 py-2 text-center">Total</th>
                                <th className="w-16 px-2 py-2 text-center">Grade</th>
                                <th className="w-16 px-2 py-2 text-center">GP</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                              {grp.rows.map((r) => (
                                <tr key={r.id}>
                                  <td className="px-3 py-2 text-center font-mono tabular-nums text-[12px] text-[#5B6478]">
                                    {r.code}
                                  </td>
                                  <td className="px-3 py-2 font-medium text-[#16233F] dark:text-[#F1F5F9]">
                                    {r.subject}
                                    {r.isFourthSubject && (
                                      <span className="ml-1.5 text-[11px] font-mono text-[#8A6216]">
                                        (4th)
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-2 py-2 text-center font-mono tabular-nums">
                                    {r.theory}
                                  </td>
                                  <td className="px-2 py-2 text-center font-mono tabular-nums">
                                    {r.mcq}
                                  </td>
                                  <td className="px-2 py-2 text-center font-mono tabular-nums">
                                    {r.practical}
                                  </td>
                                  <td className="px-2 py-2 text-center font-mono tabular-nums font-bold">
                                    {r.total}
                                  </td>
                                  <td className="px-2 py-2 text-center font-mono font-bold">
                                    {r.grade}
                                  </td>
                                  <td className="px-2 py-2 text-center font-mono tabular-nums">
                                    {r.gpa.toFixed(2)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      ) : (
        <>
          {/* Operational KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              label="Section Examinees"
              value={studentResults.length}
              sub={`${evaluatedResults.length} with marks recorded`}
              tag={classSection}
              accent="navy"
            />
            <StatCard
              label="Verified / Published"
              value={`${verifiedCount} / ${studentResults.length}`}
              sub={`${publishedCount} published to student portal`}
              tag="Status"
              accent={publishedCount > 0 ? "green" : "gold"}
            />
            <StatCard
              label="Pass & Average GPA"
              value={
                evaluatedResults.length > 0
                  ? `${passedCount}/${evaluatedResults.length} · ${avgGpaLabel}`
                  : "—"
              }
              sub={
                evaluatedResults.length > 0 ? "NCTB 5.00 grading scale" : "Pending mark entries"
              }
              tag="Merit"
              accent="navy"
            />
            <StatCard
              label="Admit Card Clearance"
              value={`${clearedCount} Cleared`}
              sub={`${blockedCount} blocked by unpaid Accounts dues`}
              tag="RBAC"
              accent={blockedCount > 0 ? "red" : "green"}
            />
          </div>

          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>
                Tabulation Sheet · {effectiveExamName} ({classSection})
                {testTagFilter !== "ALL" ? ` · ${testTagFilter}` : ""}
              </CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px]"
                >
                  <option value="ALL">All Subjects</option>
                  {availableSubjectNames.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#8C95A8] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={studentQuery}
                    onChange={(e) => setStudentQuery(e.target.value)}
                    placeholder="Search roll or name..."
                    className="pl-8 pr-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px] w-44"
                  />
                </div>
                <select
                  value={clearanceFilter}
                  onChange={(e) =>
                    setClearanceFilter(e.target.value as "ALL" | "CLEARED" | "BLOCKED")
                  }
                  className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px]"
                >
                  <option value="ALL">All Students ({studentResults.length})</option>
                  <option value="CLEARED">Admit Cleared ({clearedCount})</option>
                  <option value="BLOCKED">Fee Blocked ({blockedCount})</option>
                </select>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13.5px]">
                  <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                    <tr>
                      <th className="py-2 pr-4">Roll / Student</th>
                      <th className="w-32 py-2 px-2 text-center">Subjects</th>
                      <th className="w-32 py-2 px-2 text-center">GPA (5.00)</th>
                      <th className="w-32 py-2 px-2 text-center">Status</th>
                      <th className="py-2 text-right">
                        {isAcademicReadOnly ? "Marksheet" : "Admit Card & Marksheet"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                    {filteredStudentResults.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-[#5B6478]">
                          No students match your current search or filter settings.
                        </td>
                      </tr>
                    ) : (
                      filteredStudentResults.map(
                        ({
                          stu,
                          items,
                          summary,
                          allPublished,
                          allVerified,
                          unpaidBalance,
                          hasDueBlock,
                        }) => (
                          <tr key={stu.id}>
                            <td className="py-2.5 pr-4">
                              <span className="font-mono font-bold mr-2 tabular-nums">
                                {stu.roll}
                              </span>
                              <span className="font-semibold">{stu.fullName}</span>
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                              {items.length}
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono font-bold tabular-nums">
                              {items.length > 0
                                ? `${summary.gpa.toFixed(2)} (${summary.grade})`
                                : "—"}
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              <StatusTag tone={allPublished ? "green" : allVerified ? "navy" : "gold"}>
                                {allPublished
                                  ? "Published"
                                  : allVerified
                                    ? "Verified"
                                    : items.length > 0
                                      ? "Draft / Submitted"
                                      : "Pending"}
                              </StatusTag>
                            </td>
                            <td className="py-2.5 text-right">
                              <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                                {canEditMarks && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => openMarksEntryFor(stu.id)}
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                    Marks
                                  </Button>
                                )}
                                {!isAcademicReadOnly &&
                                  (hasDueBlock ? (
                                    <Tooltip
                                      label={`Admit card blocked: unpaid Accounts due of ${unpaidBalance.toLocaleString("en-US")}`}
                                      side="top"
                                      align="right"
                                    >
                                      <span>
                                        <Button size="sm" variant="ghost" disabled>
                                          <Lock className="w-3.5 h-3.5 text-[#A6402A]" />
                                          Blocked · Due{" "}
                                          {unpaidBalance > 0 ? unpaidBalance.toLocaleString("en-US") : ""}
                                        </Button>
                                      </span>
                                    </Tooltip>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => {
                                        const dept = state.departments.find(
                                          (d) => d.name === stu.department
                                        );
                                        const stuExams = state.examSchedule.filter(
                                          (ex) =>
                                            ex.classSection === stu.classSection &&
                                            ex.examName === effectiveExamName
                                        );
                                        const matchedSeatPlan = state.seatPlans.find(
                                          (sp) =>
                                            sp.classSection === stu.classSection &&
                                            sp.examName === effectiveExamName
                                        );
                                        setPrintDoc({
                                          type: "admit-card",
                                          student: stu,
                                          examName: effectiveExamName,
                                          exams: stuExams,
                                          subjects: dept?.subjects || [],
                                          seatPlan: matchedSeatPlan,
                                        });
                                      }}
                                    >
                                      <Printer className="w-3.5 h-3.5" />
                                      Admit Card
                                    </Button>
                                  ))}
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  disabled={items.length === 0}
                                  onClick={() =>
                                    setPrintDoc({
                                      type: "transcript",
                                      student: stu,
                                      examName:
                                        testTagFilter !== "ALL"
                                          ? `${effectiveExamName} (${testTagFilter})`
                                          : effectiveExamName,
                                      rows: items,
                                      summary,
                                    })
                                  }
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                  Marksheet
                                </Button>
                              </div>
                            </td>
                          </tr>
                        )
                      )
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {canEditMarks && (
        <Dialog
          open={marksModalOpen}
          onClose={() => setMarksModalOpen(false)}
          title={`Marks Entry & Verification · ${effectiveExamName}`}
          maxWidth="max-w-lg"
        >
          <form onSubmit={handleSaveMarkEntry} className="space-y-3.5">
            <div>
              <label className="block text-[12px] font-bold mb-1">Student</label>
              <select
                value={entryStudentId}
                onChange={(e) => handleLoadSubjectMark(e.target.value, entrySubject)}
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
              >
                {classStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    Roll {s.roll} · {s.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[12px] font-bold mb-1">Exam Date</label>
                <input
                  type="date"
                  value={entryExamDate}
                  onChange={(e) => setEntryExamDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-bold mb-1">
                  Weekly / Monthly Test Tag (Optional)
                </label>
                <input
                  type="text"
                  value={entryTestTag}
                  onChange={(e) => setEntryTestTag(e.target.value)}
                  placeholder="e.g. Sep Week 2"
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                />
              </div>
            </div>

            {modalSubjects.length > 0 && (
              <div>
                <label className="block text-[12px] font-bold mb-1.5">
                  Subject Switcher ({modalSubjects.length} subjects)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {modalSubjects.map((sub) => {
                    const rec = state.marks.find(
                      (m) =>
                        m.examName === effectiveExamName &&
                        m.classSection === classSection &&
                        m.studentId === entryStudentId &&
                        m.subject === sub.name &&
                        (m.testTag || "") === entryTestTag.trim()
                    );
                    const isActive = entrySubject === sub.name;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => handleLoadSubjectMark(entryStudentId, sub.name)}
                        className={`px-2.5 py-1 rounded-[4px] text-[12px] font-medium border cursor-pointer transition-colors ${
                          isActive
                            ? "bg-[#16233F] text-[#E9CE8E] border-[#16233F]"
                            : rec
                              ? "bg-[#FAF8F3] dark:bg-[#0E1729] border-[#1D5E3A]/40 text-[#1D5E3A] dark:text-[#86EFAC]"
                              : "bg-white dark:bg-[#0E1729] border-[#DFD8C6] dark:border-[#253452] text-[#5B6478] dark:text-[#94A3B8]"
                        }`}
                      >
                        {sub.name} {rec ? `(${rec.theory + rec.mcq + rec.practical})` : "—"}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[12px] font-bold mb-1">
                  CQ / Theory {activeSubjectCfg ? `(Max ${activeSubjectCfg.theoryMax})` : ""}
                </label>
                <input
                  type="number"
                  min={0}
                  max={activeSubjectCfg?.theoryMax || 100}
                  value={entryTheory}
                  onChange={(e) => setEntryTheory(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-bold mb-1">
                  MCQ {activeSubjectCfg ? `(Max ${activeSubjectCfg.mcqMax})` : ""}
                </label>
                <input
                  type="number"
                  min={0}
                  max={activeSubjectCfg?.mcqMax || 50}
                  value={entryMcq}
                  onChange={(e) => setEntryMcq(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-bold mb-1">
                  Practical {activeSubjectCfg ? `(Max ${activeSubjectCfg.practicalMax})` : ""}
                </label>
                <input
                  type="number"
                  min={0}
                  max={activeSubjectCfg?.practicalMax || 50}
                  value={entryPractical}
                  onChange={(e) => setEntryPractical(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13.5px]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between bg-[#FAF8F3] dark:bg-[#0E1729] border border-[#E2DBC8] dark:border-[#253452] px-3 py-2 rounded-[4px] text-[12.5px]">
              <span>
                Calculated Total: <strong className="font-mono">{liveModalTotal}</strong>
              </span>
              <StatusTag tone={liveModalGrade.isPass ? "green" : "red"}>
                Grade {liveModalGrade.grade} ({liveModalGrade.gpa.toFixed(2)})
              </StatusTag>
            </div>

            <div>
              <label className="block text-[12px] font-bold mb-1">Verification Status</label>
              <select
                value={entryStatus}
                onChange={(e) => setEntryStatus(e.target.value as StudentMarkEntry["status"])}
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
              >
                <option value="Draft">Draft</option>
                <option value="Submitted">Submitted to Exam Control</option>
                <option value="Verified">Verified</option>
                {isExamControl && <option value="Published">Published</option>}
              </select>
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setMarksModalOpen(false)}>
                Cancel
              </Button>
              <Button type="button" size="sm" variant="primary" onClick={handleSaveAndNextSubject}>
                Save &amp; Next Subject
              </Button>
              <Button type="submit" size="sm" variant="gold">
                Save &amp; Close
              </Button>
            </div>
          </form>
        </Dialog>
      )}

      <PrintDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}

// -----------------------------------------------------------------------------
// 2. Coursework & Assignments Oversight
// -----------------------------------------------------------------------------
export function AdminAssignmentsView() {
  const { state, updateAssignmentStatus, deleteAssignment } = useCms();
  const [statusFilter, setStatusFilter] = useState<"All" | "Active" | "Closed">("All");
  const [classFilter, setClassFilter] = useState("All");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filteredAssignments = state.assignments.filter((a) => {
    const matchStatus = statusFilter === "All" || a.status === statusFilter;
    const matchClass = classFilter === "All" || a.classSection === classFilter;
    return matchStatus && matchClass;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="index-tab">Coursework Oversight</div>
          <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
            Assignments Monitor ({filteredAssignments.length})
          </h1>
        </div>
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
            onChange={(e) => setStatusFilter(e.target.value as "All" | "Active" | "Closed")}
            className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Closed">Closed</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        {filteredAssignments.map((a) => {
          const isExpanded = expandedId === a.id;
          const gradedCount = a.submissions.filter((s) => s.marks !== undefined).length;
          return (
            <Card key={a.id}>
              <CardHeader>
                <div>
                  <CardTitle>{a.title}</CardTitle>
                  <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                    {a.subject} · {a.classSection} · By {a.teacherName} · Max {a.totalMarks}
                  </div>
                </div>
                <StatusTag tone={a.status === "Active" ? "green" : "slate"}>{a.status}</StatusTag>
              </CardHeader>
              <CardContent className="space-y-3 text-[13.5px]">
                <p className="text-[#5B6478] dark:text-[#CBD5E1]">{a.instructions}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#ECE7D9] dark:border-[#1E2C47]">
                  <span className="font-mono text-[12px]">
                    Due: {a.deadline} · Submissions: {a.submissions.length} ({gradedCount} graded)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setExpandedId(isExpanded ? null : a.id)}
                    >
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      Submissions ({a.submissions.length})
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        updateAssignmentStatus(a.id, a.status === "Active" ? "Closed" : "Active")
                      }
                    >
                      {a.status === "Active" ? "Close" : "Reopen"}
                    </Button>
                    <Tooltip label="Delete assignment" side="top" align="right">
                      <Button size="sm" variant="danger" onClick={() => deleteAssignment(a.id)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </Tooltip>
                  </div>
                </div>

                {isExpanded && (
                  <div className="pt-2.5 border-t border-[#ECE7D9] dark:border-[#1E2C47] space-y-2">
                    {a.submissions.length === 0 ? (
                      <div className="text-[13px] text-[#475569] dark:text-[#CBD5E1]">No student submissions yet.</div>
                    ) : (
                      a.submissions.map((sub) => (
                        <div
                          key={sub.id}
                          className="p-2.5 rounded-[4px] bg-[#FAF8F3] dark:bg-[#0E1729] border border-[#ECE7D9] dark:border-[#1E2C47] space-y-1 text-[12.5px]"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                                {sub.studentName}
                              </span>{" "}
                              <span className="font-mono text-[#5B6478]">(Roll {sub.roll})</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <StatusTag tone="navy">
                                {sub.submissionType === "link"
                                  ? "Link"
                                  : sub.submissionType === "text"
                                    ? "Written"
                                    : "File"}
                              </StatusTag>
                              {sub.marks !== undefined ? (
                                <StatusTag tone="green">
                                  {sub.marks}/{a.totalMarks}
                                </StatusTag>
                              ) : (
                                <StatusTag tone="gold">Pending Grade</StatusTag>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#B8892B]">
                            <span>{sub.fileName}</span>
                            {sub.fileSizeLabel && (
                              <span className="text-[#475569] dark:text-[#CBD5E1]">({sub.fileSizeLabel})</span>
                            )}
                            <span className="text-[#475569] dark:text-[#CBD5E1]">· {sub.submittedAt}</span>
                            {sub.submissionUrl && (
                              <a
                                href={sub.submissionUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[#16233F] dark:text-[#E9CE8E] hover:underline"
                              >
                                <ExternalLink className="w-3 h-3" />
                                Open Link
                              </a>
                            )}
                          </div>
                          {sub.notes && (
                            <p className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1] line-clamp-2">
                              Note: {sub.notes}
                            </p>
                          )}
                          {sub.feedback && (
                            <div className="text-[12.5px] text-[#1D5E3A] dark:text-[#86EFAC]">
                              Feedback: {sub.feedback}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 3. Official Notice Board
// -----------------------------------------------------------------------------
export function AdminNoticeView() {
  const { state, currentUser, isSuperAdmin, publishNotice, deleteNotice, pushToast } = useCms();

  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [visibleTo, setVisibleTo] = useState<NoticeAudience>("Everyone");
  const [targetClass, setTargetClass] = useState(
    state.classes[0] ? `${state.classes[0].shortClass} · ${state.classes[0].section}` : "1st Yr · A"
  );
  const [officeTarget, setOfficeTarget] = useState<"ALL" | AdminDepartment | "Super Admin">("ALL");
  const [noticeTab, setNoticeTab] = useState<"inbox" | "sent">("inbox");

  const adminScope = currentUser?.isSuperAdmin ? "Super Admin" : currentUser?.adminDepartment;

  const isForMyRole = (n: (typeof state.notices)[number]) => {
    if (n.visibleTo === "Everyone") return true;
    if (n.visibleTo === "Office Admins only") {
      if (!Array.isArray(n.targetAdminScopes) || n.targetAdminScopes.length === 0) return true;
      return Boolean(adminScope && n.targetAdminScopes.includes(adminScope));
    }
    return false;
  };

  const inboxNotices = state.notices.filter(isForMyRole);
  const sentNotices = isSuperAdmin
    ? state.notices
    : state.notices.filter((n) => n.createdById === currentUser?.id);
  const displayedNotices = noticeTab === "inbox" ? inboxNotices : sentNotices;

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !details.trim()) {
      pushToast("error", "Title & details required");
      return;
    }
    if (visibleTo === "Specific class" && !targetClass) {
      pushToast("error", "Select a class section");
      return;
    }
    await publishNotice({
      title: title.trim(),
      details: details.trim(),
      visibleTo,
      targetClass: visibleTo === "Specific class" ? targetClass : undefined,
      targetAdminScopes:
        visibleTo === "Office Admins only" && officeTarget !== "ALL"
          ? [officeTarget]
          : undefined,
    });
    setTitle("");
    setDetails("");
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="index-tab">Communication</div>
        <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
          Campus Notice Board
        </h1>
        <p className="text-[13.5px] text-[#5B6478] dark:text-[#94A3B8] mt-1">
          Circulars published here automatically notify only the selected audience role.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Megaphone className="w-4.5 h-4.5 text-[#B8892B]" />
            Publish Official Circular
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePublish} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Notice headline..."
                className="sm:col-span-2 px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
              <select
                value={visibleTo}
                onChange={(e) => setVisibleTo(e.target.value as NoticeAudience)}
                className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              >
                <option value="Everyone">Everyone (All Roles)</option>
                <option value="Teachers only">Teachers only</option>
                <option value="Students only">Students only</option>
                <option value="Specific class">Specific class</option>
                <option value="Office Admins only">Office Admins only</option>
              </select>
              {visibleTo === "Specific class" ? (
                <select
                  value={targetClass}
                  onChange={(e) => setTargetClass(e.target.value)}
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
              ) : visibleTo === "Office Admins only" ? (
                <select
                  value={officeTarget}
                  onChange={(e) => setOfficeTarget(e.target.value as typeof officeTarget)}
                  className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                >
                  <option value="ALL">All Admin Offices</option>
                  <option value="Super Admin">Super Admin</option>
                  <option value="Admission Office">Admission Office</option>
                  <option value="Accounts Office">Accounts Office</option>
                  <option value="Exam Control">Exam Control</option>
                  <option value="Academic Office">Academic Office</option>
                </select>
              ) : (
                <div className="px-3 py-2 rounded-[4px] border border-dashed border-[#DFD8C6] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729] text-[12.5px] text-[#5B6478] dark:text-[#94A3B8] flex items-center">
                  {visibleTo === "Teachers only"
                    ? "Notifies Teachers only"
                    : visibleTo === "Students only"
                      ? "Notifies Students only"
                      : "Notifies All Roles"}
                </div>
              )}
            </div>
            <textarea
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Write full circular instructions..."
              className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
            />
            <Button type="submit" variant="gold">
              <Plus className="w-4 h-4" />
              Publish Notice
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setNoticeTab("inbox")}
          className={`px-3.5 py-1.5 rounded-[4px] text-[13px] font-semibold cursor-pointer ${
            noticeTab === "inbox"
              ? "bg-[#16233F] text-[#E9CE8E]"
              : "bg-white dark:bg-[#111B2E] border border-[#DFD8C6] dark:border-[#253452] text-[#16233F] dark:text-[#CBD5E1]"
          }`}
        >
          Notices For Your Role ({inboxNotices.length})
        </button>
        <button
          type="button"
          onClick={() => setNoticeTab("sent")}
          className={`px-3.5 py-1.5 rounded-[4px] text-[13px] font-semibold cursor-pointer ${
            noticeTab === "sent"
              ? "bg-[#16233F] text-[#E9CE8E]"
              : "bg-white dark:bg-[#111B2E] border border-[#DFD8C6] dark:border-[#253452] text-[#16233F] dark:text-[#CBD5E1]"
          }`}
        >
          {isSuperAdmin ? `All Published Circulars (${sentNotices.length})` : `Sent By You (${sentNotices.length})`}
        </button>
      </div>

      <div className="space-y-3">
        {displayedNotices.length === 0 ? (
          <Card>
            <CardContent className="text-[13.5px] text-[#5B6478] dark:text-[#94A3B8]">
              No circulars in this view.
            </CardContent>
          </Card>
        ) : (
          displayedNotices.map((n) => {
            const canDelete = isSuperAdmin || n.createdById === currentUser?.id;
            return (
              <Card key={n.id}>
                <CardContent className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-[16px] font-semibold">{n.title}</span>
                      <StatusTag tone="navy">
                        {n.visibleTo}
                        {n.targetClass ? ` · ${n.targetClass}` : ""}
                        {n.targetAdminScopes?.length ? ` · ${n.targetAdminScopes.join(", ")}` : ""}
                      </StatusTag>
                      <span className="text-[12px] text-[#475569] dark:text-[#CBD5E1]">{n.dateLabel}</span>
                    </div>
                    <p className="text-[13.5px] text-[#475569] dark:text-[#CBD5E1] mt-1.5 leading-relaxed">
                      {n.details}
                    </p>
                  </div>
                  {canDelete && (
                    <Tooltip label="Delete notice" side="top" align="right">
                      <button
                        type="button"
                        onClick={() => deleteNotice(n.id)}
                        aria-label="Delete notice"
                        className="p-1.5 text-[#8C95A8] hover:text-[#A6402A] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </Tooltip>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 4. Institution Settings, Email Policy Switch & Security
// -----------------------------------------------------------------------------
export function AdminSettingsView() {
  const {
    state,
    isSuperAdmin,
    updateSettings,
    toggleRequireOfficialEmail,
    changePassword,
    resetDemoData,
    pushToast,
  } = useCms();

  // Institution profile form state
  const [institutionName, setInstitutionName] = useState(state.settings.institutionName);
  const [shortName, setShortName] = useState(state.settings.shortName);
  const [academicSession, setAcademicSession] = useState(state.settings.academicSession);
  const [eiin, setEiin] = useState(state.settings.eiin);
  const [address, setAddress] = useState(state.settings.address);

  // Change password form state
  const [currentPass, setCurrentPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [changingPass, setChangingPass] = useState(false);

  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings({ institutionName, shortName, academicSession, eiin, address });
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPass || newPass.length < 6) {
      pushToast("error", "Invalid password", "New password must be at least 6 characters.");
      return;
    }
    if (newPass !== confirmPass) {
      pushToast("error", "Mismatch", "New password and confirmation do not match.");
      return;
    }
    setChangingPass(true);
    try {
      const ok = await changePassword(currentPass, newPass);
      if (ok) {
        setCurrentPass("");
        setNewPass("");
        setConfirmPass("");
      }
    } finally {
      setChangingPass(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="index-tab">System Settings</div>
        <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
          Institution Settings & Account Security
        </h1>
      </div>

      {/* Institution Profile Form */}
      <Card>
        <CardHeader>
          <CardTitle>Institution Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveSettings} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                Institution Name
              </label>
              <input
                type="text"
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                Short Label
              </label>
              <input
                type="text"
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                Academic Session
              </label>
              <input
                type="text"
                value={academicSession}
                onChange={(e) => setAcademicSession(e.target.value)}
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                EIIN Code
              </label>
              <input
                type="text"
                value={eiin}
                onChange={(e) => setEiin(e.target.value)}
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[14px]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                Campus Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" variant="gold">
                Save Institution Profile
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Staff Email Verification Policy Toggle Switch (Super Admin Only) */}
      {isSuperAdmin && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MailCheck className="w-5 h-5 text-[#B8892B]" />
              Staff Email Verification Policy
            </CardTitle>
            <StatusTag tone={state.requireOfficialEmail ? "gold" : "green"}>
              {state.requireOfficialEmail ? "@college.edu Required" : "Personal + Official Allowed"}
            </StatusTag>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-[13.5px] text-[#5B6478] dark:text-[#CBD5E1] max-w-2xl">
              <div className="text-[15px] font-bold text-[#16233F] dark:text-[#F1F5F9]">
                Require @college.edu email during staff sign-up
              </div>
              <p className="mt-1">
                When OFF, staff can sign up with normal emails (e.g. Gmail) alongside Employee ID verification & 1-Time Invite Codes. When ON, only <span className="font-mono">@college.edu</span> emails are accepted.
              </p>
            </div>

            {/* Interactive sliding switch UI button */}
            <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
              <span
                className={`text-[13px] font-bold ${
                  state.requireOfficialEmail
                    ? "text-[#9A701E] dark:text-[#E9CE8E]"
                    : "text-[#1D5E3A] dark:text-[#4ADE80]"
                }`}
              >
                {state.requireOfficialEmail ? "Strict On" : "Open Off"}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={state.requireOfficialEmail}
                aria-label="Toggle staff official email verification policy"
                onClick={() => toggleRequireOfficialEmail()}
                className={`relative inline-flex h-8 w-16 shrink-0 cursor-pointer items-center rounded-full border-2 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#B8892B] focus:ring-offset-2 dark:focus:ring-offset-[#111B2E] ${
                  state.requireOfficialEmail
                    ? "bg-[#16233F] border-[#B8892B] dark:bg-[#B8892B] dark:border-[#E9CE8E]"
                    : "bg-[#E2DBC8] border-[#C9C1AE] dark:bg-[#1E2C47] dark:border-[#334669]"
                }`}
              >
                <span
                  className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition-transform duration-200 ${
                    state.requireOfficialEmail ? "translate-x-8" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Change Account Password Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#B8892B]" />
            Change Your Account Password
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                Current Password
              </label>
              <PasswordInput
                value={currentPass}
                onChange={(e) => setCurrentPass(e.target.value)}
                placeholder="Current password"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                New Password
              </label>
              <PasswordInput
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="Minimum 6 chars"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                Confirm New Password
              </label>
              <PasswordInput
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
            </div>
            <div className="sm:col-span-3">
              <Button type="submit" disabled={changingPass}>
                {changingPass ? "Updating..." : "Update Password"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Reset Demo Ledger */}
      {isSuperAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>Database Utility</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[13.5px] text-[#5B6478] dark:text-[#CBD5E1]">
              Restore MongoDB collections back to clean initial college demo records.
            </p>
            <Button variant="danger" size="sm" onClick={() => setResetConfirmOpen(true)}>
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo Data
            </Button>
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={resetDemoData}
        title="Reset MongoDB Demo Data?"
        message="This will restore all departments, students, payments, marks, and staff accounts back to initial seed state."
        confirmLabel="Reset Database"
        tone="danger"
      />
    </div>
  );
}
