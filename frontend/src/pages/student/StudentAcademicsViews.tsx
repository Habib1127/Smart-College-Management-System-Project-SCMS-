import React, { useEffect, useState } from "react";
import {
  Award,
  BookMarked,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileText,
  FileUp,
  GraduationCap,
  Library,
  Link2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Printer,
  Search,
  Upload,
} from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import {
  RESULT_MONTH_OPTIONS,
  formatBDT,
  formatExamRoomWithStudents,
  formatExamTimeRange,
  getSubjectChipClass,
  matchesExamNameFilter,
  parseClassSectionMeta,
  resolveMarkMonth,
  resolveMarkYear,
} from "@/src/lib/utils";
import {
  ALL_STUDENT_PERMISSIONS,
  CLASS_EXAM_TITLES,
  GpaCalculator,
  MAIN_EXAM_TITLES,
  isMainExamName,
  type StudentPermissionKey,
  type StudyMaterial,
} from "@/src/types/cms";
import { Button } from "@/src/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/src/components/ui/Card";
import { StatusTag } from "@/src/components/ui/Badge";
import { PrintDocumentModal, type PrintableDoc } from "@/src/components/shared/PrintDocumentModal";

/**
 * StudentAcademicsViews
 * ---------------------
 * 1. StudentDashboardView       - Attendance %, published GPA, pending dues & recent circulars
 * 2. StudentAttendanceView      - Personal daily attendance log
 * 3. StudentResultsView         - Published exam marksheets, dynamic exam selector & PDF print
 * 4. StudentRoutineView         - Section class routine (with Room) & upcoming exam timetable
 * 5. StudentAssignmentsView     - Operational Phase-1 coursework submission & teacher feedback
 * 6. StudentMaterialsView       - Dedicated searchable & filterable Study Materials & Lesson Notes
 * 7. StudentSubjectsAndCardView - Department syllabus, assigned faculty & printable ID / Admit Card
 * 8. StudentNoticeView          - College circulars for students
 */

function formatRoomLabel(raw?: string): string {
  const val = (raw || "").trim();
  if (!val) return "—";
  if (/^(room|lab|hall)\b/i.test(val)) return val;
  return `Room ${val}`;
}

function formatBytesLabel(bytes: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// -----------------------------------------------------------------------------
// 1. Student Home Dashboard
// -----------------------------------------------------------------------------
export function StudentDashboardView({
  onNavigate,
  allowedPerms = ALL_STUDENT_PERMISSIONS,
}: {
  onNavigate: (viewId: string) => void;
  allowedPerms?: StudentPermissionKey[];
}) {
  const { state, currentUser } = useCms();
  const student = state.students.find((s) => s.id === currentUser?.id) || state.students[0];

  const attendanceList = state.attendanceRecords.filter((r) => student && student.id in r.entries);
  const presentDays = attendanceList.filter((r) => r.entries[student.id] === "P").length;
  const pct = attendanceList.length > 0 ? Math.round((presentDays / attendanceList.length) * 100) : 100;
  const standing = GpaCalculator.getAttendanceStanding(pct);

  const myDues = state.dues.filter((d) => d.studentId === student?.id);
  const totalDue = myDues.reduce((sum, d) => sum + Math.max(0, d.amount - d.paidAmount), 0);

  const myPublishedMarks = state.marks.filter(
    (m) => m.studentId === student?.id && m.status === "Published"
  );
  const gpaSummary = GpaCalculator.calculateTermGpa(
    myPublishedMarks.map((m) => {
      const cfg = GpaCalculator.findSubjectConfig(state.departments, m.subject, student?.department);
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

  const upcomingExams = state.examSchedule
    .filter((ex) => ex.classSection === student?.classSection)
    .sort((a, b) => (a.isoDate || "").localeCompare(b.isoDate || ""));

  const can = (key: StudentPermissionKey) => allowedPerms.includes(key);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="index-tab">Student Record</div>
          <h1 className="font-display text-[28px] sm:text-[32px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
            {student?.fullName || currentUser?.name}
          </h1>
          <p className="text-[14px] text-[#475569] dark:text-[#CBD5E1]">
            Roll {student?.roll} · {student?.classSection} · {student?.department}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {can("results") && (
            <Button size="sm" variant="gold" onClick={() => onNavigate("v-results")}>
              <Award className="w-4 h-4" />
              Academic Results
            </Button>
          )}
          {can("materials") && (
            <Button size="sm" onClick={() => onNavigate("v-materials")}>
              <BookMarked className="w-4 h-4" />
              Study Materials
            </Button>
          )}
          {can("subjects") && (
            <Button size="sm" onClick={() => onNavigate("v-subjects")}>
              <Library className="w-4 h-4" />
              Subjects & Admit Card
            </Button>
          )}
          {can("fees") && (
            <Button size="sm" onClick={() => onNavigate("v-fees")}>
              Fee Ledger
            </Button>
          )}
        </div>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Attendance Rate"
          value={`${pct}%`}
          sub={`${presentDays} of ${attendanceList.length} days · ${standing.label}`}
          tag="Attendance"
          accent={standing.tone === "green" ? "green" : standing.tone === "gold" ? "gold" : "red"}
        />
        <StatCard
          label="Published GPA"
          value={myPublishedMarks.length > 0 ? gpaSummary.gpa.toFixed(2) : "Pending"}
          sub={myPublishedMarks.length > 0 ? `Grade ${gpaSummary.grade} (Scale 5.00)` : "Awaiting exam release"}
          tag="GPA"
          accent="navy"
        />
        <StatCard
          label="Pending Dues"
          value={formatBDT(totalDue)}
          sub={totalDue === 0 ? "All cleared" : `${myDues.length} due invoice(s)`}
          tag="Fees"
          accent={totalDue > 0 ? "red" : "green"}
        />
        <StatCard
          label="Active Assignments"
          value={
            state.assignments.filter(
              (a) => a.status === "Active" && a.classSection === student?.classSection
            ).length
          }
          sub="Class coursework tasks"
          tag="Tasks"
          accent="gold"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="w-4.5 h-4.5 text-[#B8892B]" />
            Upcoming Schedule &amp; Exams
          </CardTitle>
          {can("routine") && (
            <Button size="sm" variant="ghost" onClick={() => onNavigate("v-routine")}>
              Full Routine
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-2.5">
          {upcomingExams.length === 0 ? (
            <div className="text-[13.5px] text-[#5B6478] dark:text-[#94A3B8]">
              No upcoming tests or exams scheduled for {student?.classSection} right now.
            </div>
          ) : (
            upcomingExams.slice(0, 4).map((ex) => (
              <div
                key={ex.id}
                className="p-3 rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3] dark:bg-[#0E1729] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={getSubjectChipClass(ex.subject)}>{ex.subject}</span>
                    <span className="font-semibold text-[13.5px] text-[#16233F] dark:text-[#F1F5F9] truncate">
                      {ex.examName}
                    </span>
                  </div>
                  <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8] mt-1">
                    {formatRoomLabel(ex.room)} · {ex.time}
                    {ex.topic ? ` · ${ex.topic}` : ""}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-[3px] bg-[#16233F] text-[#E9CE8E] font-mono text-[11px] font-bold shrink-0">
                  {ex.date}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 2. Personal Attendance History
// -----------------------------------------------------------------------------
export function StudentAttendanceView() {
  const { state, currentUser } = useCms();
  const student = state.students.find((s) => s.id === currentUser?.id) || state.students[0];
  const records = state.attendanceRecords.filter((r) => student && student.id in r.entries);

  return (
    <div className="space-y-6">
      <div>
        <div className="index-tab">Attendance Ledger</div>
        <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
          My Attendance History
        </h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck className="w-4.5 h-4.5 text-[#B8892B]" />
            Recorded Days ({records.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                <tr>
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Subject</th>
                  <th className="py-2 pr-4">Class</th>
                  <th className="py-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                {records.map((r) => {
                  const status = student ? r.entries[student.id] : "P";
                  return (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-4 font-mono">{r.date}</td>
                      <td className="py-2.5 pr-4 font-semibold">{r.subject}</td>
                      <td className="py-2.5 pr-4">{r.classSection}</td>
                      <td className="py-2.5 text-right">
                        <StatusTag tone={status === "P" ? "green" : "red"}>
                          {status === "P" ? "Present" : "Absent"}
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
    </div>
  );
}

// -----------------------------------------------------------------------------
// 3. Exam Results & Dynamic Marksheet
// -----------------------------------------------------------------------------
export function StudentResultsView() {
  const { state, currentUser } = useCms();
  const student = state.students.find((s) => s.id === currentUser?.id) || state.students[0];

  const myPublishedMarks = state.marks.filter(
    (m) => m.studentId === student?.id && m.status === "Published"
  );

  // Build unique exam sessions grouped by (examName, testTag) with date metadata
  const sessionList = React.useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        examName: string;
        testTag: string;
        examDate: string;
        year: string;
        month: string;
        isMain: boolean;
      }
    >();
    for (const m of myPublishedMarks) {
      const tag = m.testTag || "";
      const key = `${m.examName}__${tag}`;
      if (!map.has(key)) {
        const year = resolveMarkYear(m.examDate, m.examName);
        const month = resolveMarkMonth(m.examDate);
        map.set(key, {
          key,
          examName: m.examName,
          testTag: tag,
          examDate: m.examDate || "",
          year,
          month,
          isMain: isMainExamName(m.examName),
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => (b.examDate || "").localeCompare(a.examDate || ""));
  }, [myPublishedMarks]);

  const yearOptions = Array.from(new Set(sessionList.map((s) => s.year))).sort((a, b) =>
    b.localeCompare(a)
  );

  const [viewMode, setViewMode] = useState<"sheet" | "history">("sheet");
  const [yearFilter, setYearFilter] = useState<string>("ALL");
  const [monthFilter, setMonthFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | "main" | "frequent">("ALL");
  const [selectedSessionKey, setSelectedSessionKey] = useState(sessionList[0]?.key || "");
  const [printDoc, setPrintDoc] = useState<PrintableDoc | null>(null);

  const filteredSessions = sessionList.filter((s) => {
    if (yearFilter !== "ALL" && s.year !== yearFilter) return false;
    if (monthFilter !== "ALL" && s.month !== monthFilter) return false;
    if (categoryFilter === "main" && !s.isMain) return false;
    if (categoryFilter === "frequent" && s.isMain) return false;
    return true;
  });

  useEffect(() => {
    if (filteredSessions.length > 0 && !filteredSessions.some((s) => s.key === selectedSessionKey)) {
      setSelectedSessionKey(filteredSessions[0].key);
    }
  }, [filteredSessions.map((s) => s.key).join("|"), selectedSessionKey]);

  const activeSession =
    filteredSessions.find((s) => s.key === selectedSessionKey) || filteredSessions[0] || null;
  const examName = activeSession
    ? `${activeSession.examName}${activeSession.testTag ? ` · ${activeSession.testTag}` : ""}`
    : "Exam Results";

  const marks = activeSession
    ? myPublishedMarks.filter(
        (m) =>
          m.examName === activeSession.examName && (m.testTag || "") === activeSession.testTag
      )
    : [];

  const buildRowsAndSummary = (entries: typeof myPublishedMarks) => {
    const rows = entries.map((m) => {
      const cfg = GpaCalculator.findSubjectConfig(state.departments, m.subject, student?.department);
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
        const cfg = GpaCalculator.findSubjectConfig(state.departments, m.subject, student?.department);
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
    return { rows, summary };
  };

  const { rows, summary } = buildRowsAndSummary(marks);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="index-tab">Transcript & History</div>
          <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
            Exam Results & GPA 5.00
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode("sheet")}
            className={`px-3 py-1.5 rounded-[4px] text-[12.5px] font-semibold border cursor-pointer ${
              viewMode === "sheet"
                ? "bg-[#16233F] text-white border-[#16233F] dark:bg-[#C99B3B] dark:text-[#16233F]"
                : "bg-white dark:bg-[#0E1729] text-[#5B6478] dark:text-[#CBD5E1] border-[#DFD8C6] dark:border-[#253452]"
            }`}
          >
            Marksheet
          </button>
          <button
            type="button"
            onClick={() => setViewMode("history")}
            className={`px-3 py-1.5 rounded-[4px] text-[12.5px] font-semibold border cursor-pointer ${
              viewMode === "history"
                ? "bg-[#16233F] text-white border-[#16233F] dark:bg-[#C99B3B] dark:text-[#16233F]"
                : "bg-white dark:bg-[#0E1729] text-[#5B6478] dark:text-[#CBD5E1] border-[#DFD8C6] dark:border-[#253452]"
            }`}
          >
            All Exams History ({sessionList.length})
          </button>
          {student && rows.length > 0 && viewMode === "sheet" && (
            <Button
              size="sm"
              variant="gold"
              onClick={() =>
                setPrintDoc({ type: "transcript", student, examName, rows, summary })
              }
            >
              <Printer className="w-3.5 h-3.5" />
              Print Marksheet
            </Button>
          )}
        </div>
      </div>

      {/* Year, Month, Category & Exam Selector Bar */}
      <Card>
        <CardContent className="pt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
              Exam Year
            </label>
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="w-full px-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
            >
              <option value="ALL">All Years</option>
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
              Month (for Monthly / Weekly Tests)
            </label>
            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="w-full px-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
            >
              {RESULT_MONTH_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
              Exam Category
            </label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as "ALL" | "main" | "frequent")}
              className="w-full px-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
            >
              <option value="ALL">All Exams & Tests</option>
              <option value="main">Term & Board Exams</option>
              <option value="frequent">Class / Weekly / Monthly Tests</option>
            </select>
          </div>
          {viewMode === "sheet" && (
            <div>
              <label className="block text-[11.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                Select Published Exam
              </label>
              <select
                value={selectedSessionKey}
                onChange={(e) => setSelectedSessionKey(e.target.value)}
                className="w-full px-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px] font-medium"
              >
                {filteredSessions.length === 0 ? (
                  <option value="">No matching published exams</option>
                ) : (
                  filteredSessions.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.examName}
                      {s.testTag ? ` · ${s.testTag}` : ""}
                      {s.examDate ? ` (${s.examDate})` : ""}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}
        </CardContent>
      </Card>

      {viewMode === "history" ? (
        <div className="space-y-4">
          {filteredSessions.length === 0 ? (
            <Card>
              <CardContent className="text-[14px] text-[#5B6478] dark:text-[#94A3B8]">
                No published exam records match the selected year, month, or category.
              </CardContent>
            </Card>
          ) : (
            filteredSessions.map((sess) => {
              const sessMarks = myPublishedMarks.filter(
                (m) => m.examName === sess.examName && (m.testTag || "") === sess.testTag
              );
              const { rows: sessRows, summary: sessSum } = buildRowsAndSummary(sessMarks);
              const sessTitle = `${sess.examName}${sess.testTag ? ` · ${sess.testTag}` : ""}`;
              return (
                <Card key={sess.key}>
                  <CardHeader>
                    <div>
                      <CardTitle>{sessTitle}</CardTitle>
                      {sess.examDate && (
                        <div className="text-[12px] font-mono text-[#5B6478] dark:text-[#94A3B8] mt-0.5">
                          Date: {sess.examDate}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusTag tone="gold">
                        GPA {sessSum.gpa.toFixed(2)} ({sessSum.grade})
                      </StatusTag>
                      {student && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setPrintDoc({
                              type: "transcript",
                              student,
                              examName: sessTitle,
                              rows: sessRows,
                              summary: sessSum,
                            })
                          }
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Print
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[13.5px]">
                        <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                          <tr>
                            <th className="py-2 pr-3">Subject</th>
                            <th className="py-2 px-2 w-20 text-center">CQ</th>
                            <th className="py-2 px-2 w-20 text-center">MCQ</th>
                            <th className="py-2 px-2 w-20 text-center">Prac</th>
                            <th className="py-2 px-2 w-20 text-center">Total</th>
                            <th className="py-2 px-2 w-20 text-center">Grade</th>
                            <th className="py-2 pl-2 w-20 text-center">GP</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                          {sessRows.map((r, idx) => (
                            <tr key={idx}>
                              <td className="py-2 pr-3 font-semibold">{r.subject}</td>
                              <td className="py-2 px-2 text-center font-mono tabular-nums">{r.theory}</td>
                              <td className="py-2 px-2 text-center font-mono tabular-nums">{r.mcq}</td>
                              <td className="py-2 px-2 text-center font-mono tabular-nums">{r.practical}</td>
                              <td className="py-2 px-2 text-center font-mono tabular-nums font-bold">{r.total}</td>
                              <td className="py-2 px-2 text-center font-mono">{r.grade}</td>
                              <td className="py-2 pl-2 text-center font-mono tabular-nums">{r.gpa.toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      ) : (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{examName}</CardTitle>
              {activeSession?.examDate && (
                <div className="text-[12px] font-mono text-[#5B6478] dark:text-[#94A3B8] mt-0.5">
                  Exam Date: {activeSession.examDate}
                </div>
              )}
            </div>
            {rows.length > 0 && (
              <StatusTag tone="gold">
                GPA {summary.gpa.toFixed(2)} ({summary.grade})
              </StatusTag>
            )}
          </CardHeader>
          <CardContent>
            {rows.length === 0 ? (
              <div className="space-y-1 text-[14px] text-[#475569] dark:text-[#CBD5E1]">
                <p className="font-semibold text-[#16233F] dark:text-[#E2E8F0]">
                  No published results match this filter yet.
                </p>
                <p className="text-[13.5px]">
                  Your marksheet and GPA will appear here once approved and published by the Chief.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13.5px]">
                  <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                    <tr>
                      <th className="py-2 pr-3">Subject</th>
                      <th className="py-2 px-2 w-20 text-center">CQ</th>
                      <th className="py-2 px-2 w-20 text-center">MCQ</th>
                      <th className="py-2 px-2 w-20 text-center">Prac</th>
                      <th className="py-2 px-2 w-20 text-center">Total</th>
                      <th className="py-2 px-2 w-20 text-center">Grade</th>
                      <th className="py-2 pl-2 w-20 text-center">GP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                    {rows.map((r, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 pr-3 font-semibold">{r.subject}</td>
                        <td className="py-2.5 px-2 text-center font-mono tabular-nums">{r.theory}</td>
                        <td className="py-2.5 px-2 text-center font-mono tabular-nums">{r.mcq}</td>
                        <td className="py-2.5 px-2 text-center font-mono tabular-nums">{r.practical}</td>
                        <td className="py-2.5 px-2 text-center font-mono tabular-nums font-bold">{r.total}</td>
                        <td className="py-2.5 px-2 text-center font-mono">{r.grade}</td>
                        <td className="py-2.5 pl-2 text-center font-mono tabular-nums">{r.gpa.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <PrintDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}

// -----------------------------------------------------------------------------
// 4. Class Routine & Exam Timetable (with Classroom / Room Display)
// -----------------------------------------------------------------------------
export function StudentRoutineView() {
  const { state, currentUser } = useCms();
  const [printDoc, setPrintDoc] = useState<PrintableDoc | null>(null);
  const [examFilter, setExamFilter] = useState("ALL");
  const student = state.students.find((s) => s.id === currentUser?.id) || state.students[0];
  const slots = state.routineSlots
    .filter((r) => r.classSection === student?.classSection)
    .sort((a, b) => a.period - b.period);
  const exams = state.examSchedule.filter((e) => e.classSection === student?.classSection);

  const sectionMeta = parseClassSectionMeta(student?.classSection || "", state.classes);
  if (student?.department && sectionMeta.department === "General") {
    sectionMeta.department = student.department;
  }

  const mainExams = exams.filter((ex) => isMainExamName(ex.examName, ex.category));
  const classExams = exams.filter((ex) => !isMainExamName(ex.examName, ex.category));
  const mainExamNameOptions = Array.from(
    new Set([
      ...MAIN_EXAM_TITLES,
      ...mainExams.map((ex) => ex.examName).filter(Boolean),
    ])
  );
  const filteredMainExams = mainExams.filter((ex) =>
    matchesExamNameFilter(ex.examName, examFilter)
  );
  const activeMainExamLabel =
    examFilter !== "ALL"
      ? examFilter
      : mainExamNameOptions.length === 1
        ? mainExamNameOptions[0]
        : "College & Board Examinations";

  const studentCalendarEvents = state.calendarEvents.filter(
    (ev) =>
      (!ev.department || ev.department === student?.department) &&
      (!ev.classSection || ev.classSection === student?.classSection)
  );

  return (
    <div className="space-y-6">
      <div>
        <div className="index-tab">Timetable</div>
        <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
          Class Routine &amp; Exam Schedule ({student?.classSection})
        </h1>
      </div>

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="w-4.5 h-4.5 text-[#B8892B]" />
            Weekly Class Routine (Sat – Thu)
          </CardTitle>
          <Button
            size="sm"
            variant="gold"
            onClick={() =>
              setPrintDoc({
                type: "routine",
                routineKind: "class",
                title: "Weekly Class Routine (Sat – Thu)",
                sections: [
                  {
                    year: sectionMeta.year,
                    section: sectionMeta.section,
                    department: sectionMeta.department,
                    columns: ["Period", "Time", "Teacher", "Sat", "Sun", "Mon", "Tue", "Wed", "Thu"],
                    rows: slots.map((r) => [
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
                  },
                ],
              })
            }
          >
            <Download className="w-3.5 h-3.5" />
            Download Class Routine
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-[4px] border border-[#E2DBC8] dark:border-[#253452] overflow-hidden">
            <div className="px-3 py-2 bg-[#FAF8F3] dark:bg-[#0E1729] border-b border-[#E2DBC8] dark:border-[#253452] flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] font-bold text-[#16233F] dark:text-[#F1F5F9]">
              <span>Year: {sectionMeta.year}</span>
              <span>Section: {sectionMeta.section}</span>
              <span className="text-[#B8892B]">Department: {sectionMeta.department}</span>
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
                  {slots.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-6 text-center text-[#5B6478] dark:text-[#94A3B8]">
                        No weekly timetable published for {student?.classSection} yet.
                      </td>
                    </tr>
                  ) : (
                    slots.map((r) => (
                      <tr key={r.id} className="hover:bg-[#FAF8F3]/80 dark:hover:bg-[#131F36] transition-colors">
                        <td className="py-2 px-2 whitespace-nowrap">
                          <span className="px-1.5 py-0.5 rounded-[3px] bg-[#16233F] text-[#E9CE8E] font-mono text-[10.5px] font-bold">
                            P{r.period}
                          </span>
                        </td>
                        <td className="py-2 px-2 whitespace-nowrap font-mono text-[11.5px] text-[#475569] dark:text-[#CBD5E1]">
                          {r.time}
                        </td>
                        <td className="py-2 px-2 font-medium text-[#16233F] dark:text-[#E2E8F0] whitespace-nowrap">
                          {r.teacherName || "—"}
                        </td>
                        <td className="py-2 px-2 whitespace-nowrap"><span className={getSubjectChipClass(r.sat)}>{r.sat}</span></td>
                        <td className="py-2 px-2 whitespace-nowrap"><span className={getSubjectChipClass(r.sun)}>{r.sun}</span></td>
                        <td className="py-2 px-2 whitespace-nowrap"><span className={getSubjectChipClass(r.mon)}>{r.mon}</span></td>
                        <td className="py-2 px-2 whitespace-nowrap"><span className={getSubjectChipClass(r.tue)}>{r.tue}</span></td>
                        <td className="py-2 px-2 whitespace-nowrap"><span className={getSubjectChipClass(r.wed)}>{r.wed}</span></td>
                        <td className="py-2 px-2 whitespace-nowrap"><span className={getSubjectChipClass(r.thu || "—")}>{r.thu || "—"}</span></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Class Tests &amp; Viva ({classExams.length})</CardTitle>
            <div className="text-[12.5px] font-semibold text-[#B8892B] mt-0.5">
              Department: {sectionMeta.department} · Section: {student?.classSection || "—"}
            </div>
          </div>
          {classExams.length > 0 && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                setPrintDoc({
                  type: "routine",
                  routineKind: "exam",
                  title: "Exam Routine",
                  examName: "Class Tests & Viva",
                  department: sectionMeta.department,
                  section: student?.classSection || "—",
                  columns: ["Sl", "Subject", "Date", "Time", "Room"],
                  rows: classExams.map((ex, idx) => [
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
          {classExams.length === 0 ? (
            <div className="py-4 text-center text-[13.5px] text-[#5B6478] dark:text-[#94A3B8]">
              No class tests or viva scheduled for {student?.classSection} yet.
            </div>
          ) : (
            <table className="w-full text-left text-[11.5px] sm:text-[12.5px]">
              <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[11px] sm:text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                <tr>
                  <th className="py-1.5 pr-2">Sl</th>
                  <th className="py-1.5 pr-2">Assessment</th>
                  <th className="py-1.5 pr-2">Subject</th>
                  <th className="py-1.5 pr-2">Date</th>
                  <th className="py-1.5 pr-2">Time</th>
                  <th className="py-1.5">Room</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                {classExams.map((ex, idx) => (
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
                    <td className="py-2 whitespace-nowrap font-medium text-[#16233F] dark:text-[#E2E8F0]">
                      {formatExamRoomWithStudents(
                        ex,
                        state.seatPlans,
                        state.classes,
                        state.students
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Exam Routine ({filteredMainExams.length})</CardTitle>
            <div className="text-[12.5px] font-semibold text-[#B8892B] mt-0.5">
              Department: {sectionMeta.department} · Section: {student?.classSection || "—"}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
                  department: sectionMeta.department,
                  section: student?.classSection || "—",
                  columns: ["Sl", "Subject", "Date", "Time", "Room"],
                  rows: filteredMainExams.map((ex, idx) => [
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
              Download Exam Routine
            </Button>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {filteredMainExams.length === 0 ? (
            <div className="py-4 text-center text-[13.5px] text-[#5B6478] dark:text-[#94A3B8]">
              No college or board exams scheduled for {student?.classSection} yet.
            </div>
          ) : (
            <table className="w-full text-left text-[11.5px] sm:text-[12.5px]">
              <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[11px] sm:text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                <tr>
                  <th className="py-1.5 pr-2">Sl</th>
                  <th className="py-1.5 pr-2">Subject</th>
                  <th className="py-1.5 pr-2">Date</th>
                  <th className="py-1.5 pr-2">Time</th>
                  <th className="py-1.5">Room</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                {filteredMainExams.map((ex, idx) => (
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
                    <td className="py-2 whitespace-nowrap font-medium text-[#16233F] dark:text-[#E2E8F0]">
                      {formatExamRoomWithStudents(
                        ex,
                        state.seatPlans,
                        state.classes,
                        state.students
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="w-4.5 h-4.5 text-[#B8892B]" />
            Academic & Holiday Calendar ({studentCalendarEvents.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {studentCalendarEvents.length === 0 ? (
            <div className="text-[13.5px] text-[#5B6478] dark:text-[#94A3B8]">
              No college holidays or academic events published for {student?.department || "your department"} yet.
            </div>
          ) : (
            studentCalendarEvents.map((ev) => (
              <div
                key={ev.id}
                className="p-3 rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3] dark:bg-[#0E1729] flex flex-wrap items-center justify-between gap-2"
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
                    <p className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1] mt-1">
                      {ev.description}
                    </p>
                  )}
                </div>
                <div className="font-mono text-[12.5px] font-semibold text-[#5B6478] dark:text-[#94A3B8]">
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
// 5. Coursework & Operational Assignment Submission (Phase 1)
// -----------------------------------------------------------------------------
interface SubmissionDraft {
  mode: "file" | "link" | "text";
  fileName: string;
  fileSizeLabel: string;
  submissionUrl: string;
  notes: string;
}

export function StudentAssignmentsView() {
  const { state, currentUser, submitAssignment, pushToast } = useCms();
  const student = state.students.find((s) => s.id === currentUser?.id) || state.students[0];

  const [filterStatus, setFilterStatus] = useState<"All" | "Pending" | "Submitted" | "Graded">("All");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, SubmissionDraft>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const assignments = state.assignments.filter((a) => a.classSection === student?.classSection);

  const pendingCount = assignments.filter(
    (a) => a.status === "Active" && !a.submissions.some((s) => s.studentId === student?.id)
  ).length;
  const submittedCount = assignments.filter((a) =>
    a.submissions.some((s) => s.studentId === student?.id)
  ).length;
  const gradedCount = assignments.filter((a) =>
    a.submissions.some((s) => s.studentId === student?.id && s.marks !== undefined)
  ).length;

  const filteredAssignments = assignments.filter((a) => {
    const mySub = a.submissions.find((s) => s.studentId === student?.id);
    if (filterStatus === "Pending") return a.status === "Active" && !mySub;
    if (filterStatus === "Submitted") return Boolean(mySub);
    if (filterStatus === "Graded") return Boolean(mySub && mySub.marks !== undefined);
    return true;
  });

  const getDraft = (assignmentId: string, existing?: {
    submissionType?: "file" | "link" | "text";
    fileName?: string;
    fileSizeLabel?: string;
    submissionUrl?: string;
    notes?: string;
  }): SubmissionDraft => {
    if (drafts[assignmentId]) return drafts[assignmentId];
    return {
      mode: existing?.submissionType || "file",
      fileName: existing?.fileName || "",
      fileSizeLabel: existing?.fileSizeLabel || "",
      submissionUrl: existing?.submissionUrl || "",
      notes: existing?.notes || "",
    };
  };

  const patchDraft = (assignmentId: string, patch: Partial<SubmissionDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [assignmentId]: { ...getDraft(assignmentId), ...patch },
    }));
  };

  const handleFilePick = (assignmentId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    patchDraft(assignmentId, {
      mode: "file",
      fileName: file.name,
      fileSizeLabel: formatBytesLabel(file.size),
    });
  };

  const handleSubmit = async (
    assignmentId: string,
    subject: string,
    roll: string
  ) => {
    if (!student) return;
    const draft = getDraft(assignmentId);

    if (draft.mode === "link" && !draft.submissionUrl.trim()) {
      pushToast("error", "Link required", "Please paste a valid Google Drive or document link.");
      return;
    }
    if (draft.mode === "text" && !draft.notes.trim()) {
      pushToast("error", "Answer required", "Please write your assignment response before submitting.");
      return;
    }

    const resolvedFileName =
      draft.fileName.trim() ||
      (draft.mode === "link"
        ? `${subject.replace(/\s+/g, "_")}_Link_Roll_${roll}`
        : draft.mode === "text"
          ? `${subject.replace(/\s+/g, "_")}_Written_Roll_${roll}.txt`
          : `${subject.replace(/\s+/g, "_")}_Roll_${roll}.pdf`);

    setSubmittingId(assignmentId);
    try {
      await submitAssignment(assignmentId, student.id, {
        fileName: resolvedFileName,
        submissionType: draft.mode,
        submissionUrl: draft.mode === "link" ? draft.submissionUrl.trim() : undefined,
        notes: draft.notes.trim() || undefined,
        fileSizeLabel: draft.mode === "file" ? draft.fileSizeLabel || undefined : undefined,
      });
      setEditingId(null);
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="index-tab">Coursework</div>
          <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
            My Assignments & Submissions
          </h1>
          <p className="text-[14px] text-[#475569] dark:text-[#CBD5E1]">
            Submit files, links, or written notes and check teacher feedback.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: "All", label: `All (${assignments.length})` },
              { key: "Pending", label: `Pending (${pendingCount})` },
              { key: "Submitted", label: `Submitted (${submittedCount})` },
              { key: "Graded", label: `Graded (${gradedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterStatus(tab.key)}
              className={`px-3 py-1.5 rounded-[4px] border text-[12.5px] font-semibold cursor-pointer transition-colors ${
                filterStatus === tab.key
                  ? "border-[#B8892B] bg-[#16233F] text-[#E9CE8E]"
                  : "border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[#5B6478] dark:text-[#CBD5E1]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filteredAssignments.length === 0 ? (
        <Card>
          <CardContent className="text-[14px] text-[#5B6478] dark:text-[#94A3B8]">
            No assignments match this filter for {student?.classSection}.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredAssignments.map((a) => {
            const mySub = a.submissions.find((s) => s.studentId === student?.id);
            const isEditing = editingId === a.id;
            const showForm = a.status === "Active" && student && (!mySub || isEditing);
            const draft = getDraft(a.id, mySub);

            return (
              <Card key={a.id}>
                <CardHeader>
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#B8892B]" />
                      {a.title}
                    </CardTitle>
                    <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                      {a.subject} · Teacher: {a.teacherName} · Due {a.deadline} · Max {a.totalMarks} Marks
                      {a.attachmentName ? ` · Attachment: ${a.attachmentName}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {mySub?.marks !== undefined && (
                      <StatusTag tone="green">
                        Marks: {mySub.marks}/{a.totalMarks}
                      </StatusTag>
                    )}
                    <StatusTag tone={mySub ? "green" : a.status === "Active" ? "gold" : "slate"}>
                      {mySub ? "Submitted" : a.status}
                    </StatusTag>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 text-[13.5px]">
                  <p className="text-[#5B6478] dark:text-[#CBD5E1]">{a.instructions}</p>

                  {mySub && !isEditing && (
                    <div className="p-3.5 rounded-[4px] bg-[#E6F4EC]/70 dark:bg-[#102E20] border border-[#B6DEC7] dark:border-[#1E5338] space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#2E7D4F] dark:text-[#4ADE80]" />
                          <span className="font-semibold">
                            {mySub.submissionType === "link"
                              ? "Link Submission"
                              : mySub.submissionType === "text"
                                ? "Written Submission"
                                : "File Submission"}
                            :
                          </span>
                          <span className="font-mono font-semibold">{mySub.fileName}</span>
                          {mySub.fileSizeLabel && (
                            <span className="font-mono text-[12px] text-[#475569] dark:text-[#CBD5E1]">
                              ({mySub.fileSizeLabel})
                            </span>
                          )}
                          <span className="text-[12px] text-[#475569] dark:text-[#CBD5E1]">
                            · {mySub.submittedAt}
                          </span>
                        </div>

                        {a.status === "Active" && mySub.marks === undefined && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setDrafts((prev) => ({
                                ...prev,
                                [a.id]: {
                                  mode: mySub.submissionType || "file",
                                  fileName: mySub.fileName || "",
                                  fileSizeLabel: mySub.fileSizeLabel || "",
                                  submissionUrl: mySub.submissionUrl || "",
                                  notes: mySub.notes || "",
                                },
                              }));
                              setEditingId(a.id);
                            }}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit / Resubmit
                          </Button>
                        )}
                      </div>

                      {mySub.submissionUrl && (
                        <div>
                          <a
                            href={mySub.submissionUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#16233F] dark:text-[#E9CE8E] underline"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            {mySub.submissionUrl}
                          </a>
                        </div>
                      )}

                      {mySub.notes && (
                        <div className="text-[12.5px] text-[#16233F] dark:text-[#E2E8F0] bg-white/70 dark:bg-[#0E1729]/70 px-3 py-2 rounded-[4px] border border-[#D4E8DC] dark:border-[#1E4431]">
                          <span className="font-semibold">Student Note:</span> {mySub.notes}
                        </div>
                      )}

                      {mySub.feedback && (
                        <div className="text-[12.5px] text-[#1D5E3A] dark:text-[#86EFAC] bg-white/80 dark:bg-[#0E1729] px-3 py-2 rounded-[4px] border border-[#B6DEC7] dark:border-[#1E5338]">
                          <span className="font-semibold">Teacher Feedback:</span> {mySub.feedback}
                        </div>
                      )}
                    </div>
                  )}

                  {showForm && student && (
                    <div className="p-3.5 rounded-[4px] border border-[#E2DBC8] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5">
                          {(
                            [
                              { id: "file", label: "Upload File", icon: FileUp },
                              { id: "link", label: "Drive / Link", icon: Link2 },
                              { id: "text", label: "Written Note", icon: FileText },
                            ] as const
                          ).map((modeOpt) => {
                            const Icon = modeOpt.icon;
                            const active = draft.mode === modeOpt.id;
                            return (
                              <button
                                key={modeOpt.id}
                                type="button"
                                onClick={() => patchDraft(a.id, { mode: modeOpt.id })}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] border text-[12px] font-semibold cursor-pointer ${
                                  active
                                    ? "border-[#B8892B] bg-[#16233F] text-[#E9CE8E]"
                                    : "border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[#5B6478] dark:text-[#CBD5E1]"
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5" />
                                {modeOpt.label}
                              </button>
                            );
                          })}
                        </div>
                        {isEditing && (
                          <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                            Cancel
                          </Button>
                        )}
                      </div>

                      {draft.mode === "file" && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                              Select File (PDF, DOCX, Image, ZIP)
                            </label>
                            <label className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-[4px] border border-dashed border-[#B8892B] bg-white dark:bg-[#111B2E] cursor-pointer text-[13px]">
                              <span className="truncate font-mono">
                                {draft.fileName ? `${draft.fileName}${draft.fileSizeLabel ? ` (${draft.fileSizeLabel})` : ""}` : "Choose file from device..."}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-[#FAF8F3] dark:bg-[#1E2C47] text-[12px] font-semibold">
                                Browse
                              </span>
                              <input
                                type="file"
                                accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.png,.jpg,.jpeg,.zip"
                                onChange={(e) => handleFilePick(a.id, e)}
                                className="hidden"
                              />
                            </label>
                          </div>
                          <div>
                            <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                              File Name
                            </label>
                            <input
                              type="text"
                              value={draft.fileName}
                              onChange={(e) => patchDraft(a.id, { fileName: e.target.value })}
                              placeholder={`e.g. ${a.subject}_Roll_${student.roll}.pdf`}
                              className="w-full px-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] font-mono text-[13px]"
                            />
                          </div>
                        </div>
                      )}

                      {draft.mode === "link" && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                              Google Drive / Document Link *
                            </label>
                            <input
                              type="url"
                              value={draft.submissionUrl}
                              onChange={(e) => patchDraft(a.id, { submissionUrl: e.target.value })}
                              placeholder="https://drive.google.com/file/d/..."
                              className="w-full px-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13px]"
                            />
                          </div>
                          <div>
                            <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                              Document Title (Optional)
                            </label>
                            <input
                              type="text"
                              value={draft.fileName}
                              onChange={(e) => patchDraft(a.id, { fileName: e.target.value })}
                              placeholder={`e.g. ${a.title} - Roll ${student.roll}`}
                              className="w-full px-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13px]"
                            />
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                          {draft.mode === "text"
                            ? "Written Answer *"
                            : "Note for Teacher (Optional)"}
                        </label>
                        <textarea
                          rows={draft.mode === "text" ? 4 : 2}
                          value={draft.notes}
                          onChange={(e) => patchDraft(a.id, { notes: e.target.value })}
                          placeholder={
                            draft.mode === "text"
                              ? "Write your full answer, explanation, or lab observation here..."
                              : "Optional comment for your teacher..."
                          }
                          className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13px]"
                        />
                      </div>

                      <div className="flex justify-end">
                        <Button
                          size="sm"
                          variant="gold"
                          disabled={submittingId === a.id}
                          onClick={() => handleSubmit(a.id, a.subject, student.roll)}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          {submittingId === a.id
                            ? "Submitting..."
                            : isEditing
                              ? "Save Updated Submission"
                              : "Submit Work"}
                        </Button>
                      </div>
                    </div>
                  )}

                  {!mySub && a.status === "Closed" && (
                    <div className="text-[13px] font-medium text-[#475569] dark:text-[#CBD5E1]">
                      Submissions are closed.
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// 6. Dedicated Study Materials & Lecture Notes
// -----------------------------------------------------------------------------
export function StudentMaterialsView() {
  const { state, currentUser } = useCms();
  const student = state.students.find((s) => s.id === currentUser?.id) || state.students[0];

  const [query, setQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState<"ALL" | StudyMaterial["materialType"]>("ALL");

  const classMaterials = state.studyMaterials.filter(
    (m) => m.classSection === student?.classSection
  );
  const subjects = Array.from(new Set(classMaterials.map((m) => m.subject)));

  const filtered = classMaterials.filter((m) => {
    if (subjectFilter !== "ALL" && m.subject !== subjectFilter) return false;
    if (typeFilter !== "ALL" && m.materialType !== typeFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        m.title.toLowerCase().includes(q) ||
        m.subject.toLowerCase().includes(q) ||
        m.topic.toLowerCase().includes(q) ||
        m.teacherName.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <div className="index-tab">Learning Repository</div>
        <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
          Study Materials & Lesson Notes ({student?.classSection})
        </h1>
        <p className="text-[14px] text-[#475569] dark:text-[#CBD5E1]">
          Notes, lesson plans, and worksheets shared by your teachers.
        </p>
      </div>

      <Card>
        <CardContent className="pt-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#8C95A8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, topic, or teacher..."
                className="w-full pl-9 pr-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
              />
            </div>
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
            >
              <option value="ALL">All Subjects ({subjects.length})</option>
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
              className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
            >
              <option value="ALL">All Material Types</option>
              <option value="Lecture Note">Lecture Note</option>
              <option value="Lesson Plan">Lesson Plan</option>
              <option value="Syllabus">Syllabus</option>
              <option value="Worksheet">Worksheet</option>
              <option value="Reference Link">Reference Link</option>
            </select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookMarked className="w-4.5 h-4.5 text-[#B8892B]" />
            Available Resources ({filtered.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {filtered.length === 0 ? (
            <div className="text-[13.5px] text-[#5B6478] dark:text-[#94A3B8]">
              No lecture notes or study guides match your selection for {student?.classSection}.
            </div>
          ) : (
            filtered.map((m) => (
              <div
                key={m.id}
                className="p-3.5 rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3] dark:bg-[#0E1729] flex flex-wrap items-start justify-between gap-3"
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[14.5px] text-[#16233F] dark:text-[#F1F5F9]">
                      {m.title}
                    </span>
                    <StatusTag tone="gold">{m.materialType}</StatusTag>
                  </div>
                  <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">
                    {m.subject}
                    {m.topic ? ` · Topic: ${m.topic}` : ""} · Shared by {m.teacherName} · {m.createdAt}
                  </div>
                  <p className="text-[13.5px] text-[#475569] dark:text-[#CBD5E1]">{m.description}</p>
                </div>
                {m.resourceUrl && (
                  <a
                    href={m.resourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[12.5px] font-semibold text-[#16233F] dark:text-[#E2E8F0] hover:border-[#B8892B]"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#B8892B]" />
                    Open Material
                  </a>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 7. Subjects, Faculty Directory & Printable Student ID / Admit Card
// -----------------------------------------------------------------------------
export function StudentSubjectsAndCardView() {
  const { state, currentUser } = useCms();
  const student = state.students.find((s) => s.id === currentUser?.id) || state.students[0];
  const [printDoc, setPrintDoc] = useState<PrintableDoc | null>(null);

  const dept = state.departments.find((d) => d.name === student?.department);
  const subjects = dept?.subjects || [];
  const sectionObj = state.classes.find(
    (c) => `${c.shortClass} · ${c.section}` === student?.classSection
  );
  const sectionTeachers = state.teachers.filter(
    (t) =>
      student &&
      (t.assignedClasses.includes(student.classSection) || t.id === sectionObj?.classTeacherId)
  );
  const myMainExams = state.examSchedule.filter(
    (e) =>
      e.classSection === student?.classSection &&
      isMainExamName(e.examName, e.category)
  );
  const mySeatPlans = state.seatPlans.filter(
    (sp) => sp.classSection === student?.classSection
  );
  const defaultAdmitExam =
    mySeatPlans[0]?.examName || myMainExams[0]?.examName || "Mid-term Exam 2026";
  const unpaidBalance = student
    ? state.dues
        .filter((d) => d.studentId === student.id && d.amount - d.paidAmount > 0)
        .reduce((sum, d) => sum + (d.amount - d.paidAmount), 0)
    : 0;
  const isAdmitBlocked = Boolean(student && (unpaidBalance > 0 || student.status === "Fee Due"));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="index-tab">Academic Curriculum & Identity</div>
          <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
            Subjects, Faculty & Admit Card
          </h1>
          <p className="text-[14px] text-[#475569] dark:text-[#CBD5E1]">
            View {student?.department} subjects, teacher contacts, and your Admit Card.
          </p>
        </div>

        {student && (
          <div className="flex flex-col items-end gap-1">
            <Button
              variant={isAdmitBlocked ? "ghost" : "gold"}
              disabled={isAdmitBlocked}
              onClick={() => {
                if (isAdmitBlocked) return;
                setPrintDoc({
                  type: "admit-card",
                  student,
                  examName: defaultAdmitExam,
                  exams: myMainExams.filter((e) => e.examName === defaultAdmitExam),
                  subjects,
                  seatPlan: mySeatPlans.find((sp) => sp.examName === defaultAdmitExam),
                });
              }}
            >
              <Printer className="w-4 h-4" />
              {isAdmitBlocked
                ? `Admit Card Blocked (Due ${unpaidBalance.toLocaleString("en-US")})`
                : "Print Admit Card"}
            </Button>
            {isAdmitBlocked && (
              <span className="text-[12.5px] font-medium text-[#A6402A] dark:text-[#FCA5A5]">
                Pay pending fees to unlock Admit Card.
              </span>
            )}
          </div>
        )}
      </div>

      {/* Department Subjects & Marks Distribution */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Library className="w-4.5 h-4.5 text-[#B8892B]" />
            {student?.department} Department Subjects ({subjects.length})
          </CardTitle>
          <StatusTag tone="navy">GPA Scale {dept?.gpaScale?.toFixed(2) || "5.00"}</StatusTag>
        </CardHeader>
        <CardContent>
          {subjects.length === 0 ? (
            <p className="text-[13.5px] text-[#5B6478] dark:text-[#94A3B8]">
              No curriculum subjects configured for {student?.department} yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13.5px]">
                <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                  <tr>
                    <th className="py-2 pr-3 w-20 text-center">Code</th>
                    <th className="py-2 pr-3">Subject Title</th>
                    <th className="py-2 px-2 w-24 text-center">CQ Max</th>
                    <th className="py-2 px-2 w-24 text-center">MCQ Max</th>
                    <th className="py-2 px-2 w-24 text-center">Prac Max</th>
                    <th className="py-2 px-2 w-20 text-center">Total</th>
                    <th className="py-2 pl-3 text-right">Type</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                  {subjects.map((sub) => (
                    <tr key={sub.id}>
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-center text-[12.5px] text-[#5B6478] dark:text-[#94A3B8]">
                        {sub.code}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold">{sub.name}</td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums">{sub.theoryMax}</td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums">{sub.mcqMax}</td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums">{sub.practicalMax}</td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums font-bold">
                        {sub.theoryMax + sub.mcqMax + sub.practicalMax}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <StatusTag tone={sub.isFourthSubject ? "gold" : "slate"}>
                          {sub.isFourthSubject ? "4th Optional" : "Compulsory"}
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

      {/* Assigned Faculty & Class Teacher Directory */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GraduationCap className="w-4.5 h-4.5 text-[#B8892B]" />
            Section Faculty & Office Hours ({sectionTeachers.length})
          </CardTitle>
          {sectionObj?.room && (
            <StatusTag tone="slate">Home Room: {formatRoomLabel(sectionObj.room)}</StatusTag>
          )}
        </CardHeader>
        <CardContent>
          {sectionTeachers.length === 0 ? (
            <p className="text-[13.5px] text-[#5B6478] dark:text-[#94A3B8]">
              No faculty members are currently assigned to {student?.classSection}.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {sectionTeachers.map((t) => {
                const isClassTeacher = t.id === sectionObj?.classTeacherId;
                return (
                  <div
                    key={t.id}
                    className="p-3.5 rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3] dark:bg-[#0E1729] space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[14.5px] text-[#16233F] dark:text-[#F1F5F9]">
                          {t.fullName}
                        </div>
                        <div className="text-[12.5px] text-[#5B6478] dark:text-[#94A3B8]">
                          {t.subject} · {t.department}
                        </div>
                      </div>
                      <StatusTag tone={isClassTeacher ? "gold" : "slate"}>
                        {isClassTeacher ? "Class Teacher" : t.accessLevel}
                      </StatusTag>
                    </div>
                    <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">
                      {t.qualification}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-[#B8892B]" />
                        {t.phone}
                      </span>
                      {t.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="w-3 h-3 text-[#B8892B]" />
                          {t.email}
                        </span>
                      )}
                      {t.officeRoom && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#B8892B]" />
                          {t.officeRoom}
                        </span>
                      )}
                    </div>
                    {t.officeHours && (
                      <div className="text-[12px] text-[#16233F] dark:text-[#E9CE8E]">
                        Office Hours: {t.officeHours}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <PrintDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}
