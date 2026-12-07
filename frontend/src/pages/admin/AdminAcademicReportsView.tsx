import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  BookOpenCheck,
  Building2,
  FileBarChart2,
  Printer,
  Users,
} from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import { GpaCalculator } from "@/src/types/cms";
import { Button } from "@/src/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/src/components/ui/Card";
import { StatusTag } from "@/src/components/ui/Badge";
import { PrintDocumentModal, type PrintableDoc } from "@/src/components/shared/PrintDocumentModal";

/**
 * AdminAcademicReportsView
 * ------------------------
 * Academic Office consolidated analytical & printable report center covering:
 * - Section seat capacity vs enrolled occupancy
 * - Subject & period teacher workload allocations
 * - Low attendance student watchlist against institutional threshold
 * - Unassigned curriculum subjects & published exam averages
 */
export function AdminAcademicReportsView() {
  const { state, currentUser } = useCms();
  const [printDoc, setPrintDoc] = useState<PrintableDoc | null>(null);

  const totalCapacity = useMemo(
    () => state.classes.reduce((sum, c) => sum + c.capacity, 0),
    [state.classes]
  );

  const occupancyPct = useMemo(
    () => (totalCapacity > 0 ? Math.round((state.students.length / totalCapacity) * 100) : 0),
    [state.students.length, totalCapacity]
  );

  const sectionSummary = useMemo(() => {
    return state.classes.map((cls) => {
      const label = `${cls.shortClass} · ${cls.section}`;
      const enrolled = state.students.filter((s) => s.classSection === label).length;
      const slots = state.routineSlots.filter((r) => r.classSection === label).length;
      const attRecords = state.attendanceRecords.filter((a) => a.classSection === label);
      let p = 0;
      let total = 0;
      attRecords.forEach((rec) => {
        Object.values(rec.entries).forEach((mark) => {
          total += 1;
          if (mark === "P") p += 1;
        });
      });
      const attPct = total > 0 ? Math.round((p / total) * 100) : 100;
      return {
        cls,
        label,
        enrolled,
        availableSeats: Math.max(0, cls.capacity - enrolled),
        slots,
        attPct,
      };
    });
  }, [state.classes, state.students, state.routineSlots, state.attendanceRecords]);

  const lowAttendanceStudents = useMemo(() => {
    const threshold = state.attendancePolicyThreshold || 75;
    const rows: Array<{
      id: string;
      name: string;
      roll: string;
      classSection: string;
      present: number;
      total: number;
      pct: number;
    }> = [];

    for (const stu of state.students) {
      const recs = state.attendanceRecords.filter((a) => a.classSection === stu.classSection);
      let present = 0;
      let total = 0;
      for (const rec of recs) {
        const mark = rec.entries[stu.id];
        if (mark) {
          total += 1;
          if (mark === "P") present += 1;
        }
      }
      if (total > 0) {
        const pct = Math.round((present / total) * 100);
        if (pct < threshold) {
          rows.push({
            id: stu.id,
            name: stu.fullName,
            roll: stu.roll,
            classSection: stu.classSection,
            present,
            total,
            pct,
          });
        }
      }
    }

    return rows.sort((a, b) => a.pct - b.pct);
  }, [state.students, state.attendanceRecords, state.attendancePolicyThreshold]);

  const unassignedSubjects = useMemo(() => {
    const list: Array<{
      id: string;
      deptName: string;
      code: string;
      name: string;
      isFourthSubject: boolean;
    }> = [];
    for (const d of state.departments) {
      for (const sub of d.subjects) {
        if (!sub.assignedTeacherId) {
          list.push({
            id: sub.id,
            deptName: d.name,
            code: sub.code,
            name: sub.name,
            isFourthSubject: Boolean(sub.isFourthSubject),
          });
        }
      }
    }
    return list;
  }, [state.departments]);

  const publishedExamSummary = useMemo(() => {
    const published = state.marks.filter((m) => m.status === "Published");
    const byExam = new Map<string, typeof published>();
    for (const m of published) {
      const arr = byExam.get(m.examName) || [];
      arr.push(m);
      byExam.set(m.examName, arr);
    }

    return Array.from(byExam.entries()).map(([examName, entries]) => {
      const byStu = new Map<string, typeof entries>();
      for (const m of entries) {
        const arr = byStu.get(m.studentId) || [];
        arr.push(m);
        byStu.set(m.studentId, arr);
      }

      let passed = 0;
      let gpaSum = 0;
      const evaluated = byStu.size;

      byStu.forEach((stuEntries, stuId) => {
        const stu = state.students.find((s) => s.id === stuId);
        const summary = GpaCalculator.calculateTermGpa(
          stuEntries.map((m) => {
            const cfg = GpaCalculator.findSubjectConfig(
              state.departments,
              m.subject,
              stu?.department
            );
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
        if (summary.grade !== "F") passed += 1;
        gpaSum += summary.gpa;
      });

      const passPct = evaluated > 0 ? Math.round((passed / evaluated) * 100) : 0;
      const avgGpa = evaluated > 0 ? (gpaSum / evaluated).toFixed(2) : "0.00";
      return {
        examName,
        evaluated,
        passed,
        passPct,
        avgGpa,
      };
    });
  }, [state.marks, state.students, state.departments]);

  const teacherWorkload = useMemo(() => {
    return state.teachers.map((t) => {
      const allocatedSubjects = state.departments.flatMap((d) =>
        d.subjects
          .filter((s) => s.assignedTeacherId === t.id)
          .map((s) => `${s.name} (${d.name})`)
      );
      const routinePeriods = state.routineSlots.filter((r) => r.teacherId === t.id).length;
      return {
        teacher: t,
        allocatedSubjects,
        routinePeriods,
      };
    });
  }, [state.teachers, state.departments, state.routineSlots]);

  const handlePrintAcademicReport = () => {
    const totalSubjects = state.departments.reduce((sum, d) => sum + d.subjects.length, 0);
    const assignedSubjects = totalSubjects - unassignedSubjects.length;
    const totalAttRecords = state.attendanceRecords.reduce(
      (sum, r) => sum + Object.keys(r.entries).length,
      0
    );
    const totalAttPresent = state.attendanceRecords.reduce(
      (sum, r) => sum + Object.values(r.entries).filter((v) => v === "P").length,
      0
    );
    const overallAttPct =
      totalAttRecords > 0 ? Math.round((totalAttPresent / totalAttRecords) * 100) : 100;

    setPrintDoc({
      type: "report",
      title: "Academic Office Consolidated Report",
      subtitle: `Sections, Seat Occupancy, Curriculum, Exams, Faculty & Attendance · ${state.settings.academicSession}`,
      generatedBy: currentUser?.name || "Academic Office",
      kpis: [
        { label: "Departments", value: String(state.departments.length) },
        { label: "Class Sections", value: String(state.classes.length) },
        {
          label: "Enrolled Students",
          value: `${state.students.length} / ${totalCapacity} (${occupancyPct}%)`,
        },
        { label: "Faculty Members", value: String(state.teachers.length) },
        { label: "Subjects (Assigned)", value: `${assignedSubjects} / ${totalSubjects}` },
        { label: "Routine Periods", value: String(state.routineSlots.length) },
        { label: "Overall Attendance", value: `${overallAttPct}%` },
        { label: "Low Attendance (< Policy)", value: String(lowAttendanceStudents.length) },
      ],
      sectionHeading: "1. Class Section Capacity, Routine Coverage & Attendance",
      columns: [
        "Section",
        "Department",
        "Room",
        "Class Teacher",
        "Enrolled / Cap",
        "Routine Slots",
        "Attendance %",
      ],
      rows: sectionSummary.map((s) => [
        s.label,
        s.cls.department || "Science",
        `Room ${s.cls.room}`,
        s.cls.classTeacherName || "Unassigned",
        `${s.enrolled} / ${s.cls.capacity}`,
        String(s.slots),
        `${s.attPct}%`,
      ]),
      extraTables: [
        {
          title: "2. Department & Curriculum Overview",
          columns: ["Department", "Status", "Subjects", "Assigned", "Unassigned", "Students"],
          rows: state.departments.map((d) => {
            const deptAssigned = d.subjects.filter((s) => Boolean(s.assignedTeacherId)).length;
            const deptStudents = state.students.filter((st) => st.department === d.name).length;
            return [
              d.name,
              d.status,
              String(d.subjects.length),
              String(deptAssigned),
              String(d.subjects.length - deptAssigned),
              String(deptStudents),
            ];
          }),
        },
        {
          title: "3. Published Exam Performance Snapshot",
          columns: ["Exam Name", "Evaluated", "Passed", "Pass Rate", "Avg GPA"],
          rows: publishedExamSummary.map((ex) => [
            ex.examName,
            String(ex.evaluated),
            String(ex.passed),
            `${ex.passPct}%`,
            ex.avgGpa,
          ]),
        },
        {
          title: "4. Faculty Workload & Timetable Allocation",
          columns: ["Teacher", "Dept & Subject", "Assigned Sections", "Routine Slots"],
          rows: teacherWorkload.map(({ teacher, routinePeriods }) => [
            `${teacher.fullName} (${teacher.teacherCode})`,
            `${teacher.department} · ${teacher.subject}`,
            teacher.assignedClasses.join(", ") || "—",
            String(routinePeriods),
          ]),
        },
        {
          title: `5. Low Attendance Watchlist (< ${state.attendancePolicyThreshold}%)`,
          columns: ["Roll", "Student", "Section", "Present / Days", "Attendance %"],
          rows: lowAttendanceStudents.map((stu) => [
            stu.roll,
            stu.name,
            stu.classSection,
            `${stu.present} / ${stu.total}`,
            `${stu.pct}%`,
          ]),
        },
      ],
      footerNote: `Attendance policy threshold: ${state.attendancePolicyThreshold}% · Unassigned subjects: ${unassignedSubjects.length} · Study Materials shared: ${state.studyMaterials.length} · Active Notices: ${state.notices.length} · Scheduled Exams: ${state.examSchedule.length}.`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="index-tab">Academic Analytics</div>
          <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
            Academic Office Reports
          </h1>
          <p className="text-[13.5px] text-[#5B6478] dark:text-[#94A3B8] mt-1">
            Section occupancy, faculty subject workload, attendance alerts, and published exam averages.
          </p>
        </div>
        <Button variant="gold" onClick={handlePrintAcademicReport}>
          <Printer className="w-4 h-4" />
          Print Academic Report
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-[12px] font-semibold text-[#5B6478]">
              <span>Departments & Curricula</span>
              <Building2 className="w-4 h-4 text-[#B8892B]" />
            </div>
            <div className="font-display text-[24px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1 tabular-nums">
              {state.departments.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-[12px] font-semibold text-[#5B6478]">
              <span>Section Capacity Occupancy</span>
              <Users className="w-4 h-4 text-[#1D5E3A]" />
            </div>
            <div className="font-display text-[24px] font-bold text-[#1D5E3A] dark:text-[#4ADE80] mt-1 tabular-nums">
              {state.students.length} / {totalCapacity} ({occupancyPct}%)
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-[12px] font-semibold text-[#5B6478]">
              <span>Allocated Routine Periods</span>
              <BookOpenCheck className="w-4 h-4 text-[#B8892B]" />
            </div>
            <div className="font-display text-[24px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1 tabular-nums">
              {state.routineSlots.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-[12px] font-semibold text-[#5B6478]">
              <span>Low Attendance (&lt; {state.attendancePolicyThreshold}%)</span>
              <AlertTriangle
                className={`w-4 h-4 ${
                  lowAttendanceStudents.length > 0 ? "text-[#A6402A]" : "text-[#1D5E3A]"
                }`}
              />
            </div>
            <div
              className={`font-display text-[24px] font-bold mt-1 tabular-nums ${
                lowAttendanceStudents.length > 0
                  ? "text-[#A6402A] dark:text-[#FCA5A5]"
                  : "text-[#1D5E3A] dark:text-[#4ADE80]"
              }`}
            >
              {lowAttendanceStudents.length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Section Occupancy & Attendance Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileBarChart2 className="w-4 h-4 text-[#B8892B]" />
            Class Section Capacity, Routine Coverage & Attendance
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-[#FAF8F3] dark:bg-[#0E1729] border-b border-[#E2DBC8] dark:border-[#1E2C47]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Class & Section</th>
                <th className="px-4 py-2.5 font-semibold">Department</th>
                <th className="px-4 py-2.5 font-semibold">Room & Class Teacher</th>
                <th className="px-4 py-2.5 font-semibold text-center w-36">Enrolled / Seats</th>
                <th className="px-4 py-2.5 font-semibold text-center w-28">Routine Slots</th>
                <th className="px-4 py-2.5 font-semibold text-center w-32">Avg Attendance</th>
              </tr>
            </thead>
            <tbody>
              {sectionSummary.map((row) => (
                <tr key={row.cls.id} className="border-b border-[#ECE7D9] dark:border-[#1E2C47]">
                  <td className="px-4 py-3 font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                    {row.label}
                  </td>
                  <td className="px-4 py-3">{row.cls.department || "Science"}</td>
                  <td className="px-4 py-3">
                    <div>Room {row.cls.room}</div>
                    <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">
                      {row.cls.classTeacherName}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center font-mono tabular-nums">
                    {row.enrolled} / {row.cls.capacity}{" "}
                    <span className="text-[11.5px] text-[#475569] dark:text-[#CBD5E1]">
                      ({row.availableSeats} free)
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center font-mono tabular-nums">{row.slots}</td>
                  <td className="px-4 py-3 text-center">
                    <StatusTag
                      tone={row.attPct >= state.attendancePolicyThreshold ? "green" : "gold"}
                    >
                      {row.attPct}%
                    </StatusTag>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Low Attendance Watchlist & Unassigned Curriculum Subjects */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#A6402A]" />
              Low Attendance Watchlist (&lt; {state.attendancePolicyThreshold}%)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {lowAttendanceStudents.length === 0 ? (
              <div className="p-3 rounded-[4px] border border-[#BBF7D0] dark:border-[#14532D] bg-[#F0FDF4] dark:bg-[#0D2318] text-[13px] text-[#1D5E3A] dark:text-[#86EFAC]">
                All students currently meet the {state.attendancePolicyThreshold}% minimum attendance policy.
              </div>
            ) : (
              lowAttendanceStudents.map((stu) => (
                <div
                  key={stu.id}
                  className="p-2.5 rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3] dark:bg-[#0E1729] flex items-center justify-between gap-2 text-[13px]"
                >
                  <div>
                    <div className="font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                      <span className="font-mono mr-1.5">{stu.roll}</span>
                      {stu.name}
                    </div>
                    <div className="text-[12px] text-[#475569] dark:text-[#CBD5E1]">
                      {stu.classSection} · {stu.present}/{stu.total} present
                    </div>
                  </div>
                  <StatusTag tone="red">{stu.pct}%</StatusTag>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpenCheck className="w-4 h-4 text-[#B8892B]" />
              Unassigned Curriculum Subjects ({unassignedSubjects.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {unassignedSubjects.length === 0 ? (
              <div className="p-3 rounded-[4px] border border-[#BBF7D0] dark:border-[#14532D] bg-[#F0FDF4] dark:bg-[#0D2318] text-[13px] text-[#1D5E3A] dark:text-[#86EFAC]">
                Every subject across all academic departments has an assigned teacher.
              </div>
            ) : (
              unassignedSubjects.map((sub) => (
                <div
                  key={sub.id}
                  className="p-2.5 rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3] dark:bg-[#0E1729] flex items-center justify-between gap-2 text-[13px]"
                >
                  <div>
                    <div className="font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                      <span className="font-mono text-[#5B6478] mr-1.5">{sub.code}</span>
                      {sub.name}
                    </div>
                    <div className="text-[12px] text-[#475569] dark:text-[#CBD5E1]">
                      {sub.deptName} · {sub.isFourthSubject ? "4th Optional" : "Compulsory"}
                    </div>
                  </div>
                  <StatusTag tone="gold">Needs Teacher</StatusTag>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Published Exam Performance Snapshot */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Award className="w-4 h-4 text-[#B8892B]" />
            Published Exam Performance Snapshot
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {publishedExamSummary.length === 0 ? (
            <div className="p-4 text-[13.5px] text-[#5B6478] dark:text-[#94A3B8]">
              No published exam results recorded yet.
            </div>
          ) : (
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[#FAF8F3] dark:bg-[#0E1729] border-b border-[#E2DBC8] dark:border-[#1E2C47]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Exam Name</th>
                  <th className="px-4 py-2.5 font-semibold text-center w-32">Students</th>
                  <th className="px-4 py-2.5 font-semibold text-center w-32">Passed</th>
                  <th className="px-4 py-2.5 font-semibold text-center w-28">Pass Rate</th>
                  <th className="px-4 py-2.5 font-semibold text-center w-28">Avg GPA</th>
                </tr>
              </thead>
              <tbody>
                {publishedExamSummary.map((ex) => (
                  <tr key={ex.examName} className="border-b border-[#ECE7D9] dark:border-[#1E2C47]">
                    <td className="px-4 py-3 font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                      {ex.examName}
                    </td>
                    <td className="px-4 py-3 text-center font-mono tabular-nums">{ex.evaluated}</td>
                    <td className="px-4 py-3 text-center font-mono tabular-nums">{ex.passed}</td>
                    <td className="px-4 py-3 text-center">
                      <StatusTag tone={ex.passPct >= 75 ? "green" : "gold"}>{ex.passPct}%</StatusTag>
                    </td>
                    <td className="px-4 py-3 text-center font-mono font-bold tabular-nums">
                      {ex.avgGpa}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Teacher Subject & Period Workload */}
      <Card>
        <CardHeader>
          <CardTitle>Faculty Subject & Timetable Allocation</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-[#FAF8F3] dark:bg-[#0E1729] border-b border-[#E2DBC8] dark:border-[#1E2C47]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Teacher</th>
                <th className="px-4 py-2.5 font-semibold">Primary Dept & Subject</th>
                <th className="px-4 py-2.5 font-semibold">Allocated Department Subjects</th>
                <th className="px-4 py-2.5 font-semibold">Assigned Sections</th>
                <th className="px-4 py-2.5 font-semibold text-center w-28">Routine Slots</th>
              </tr>
            </thead>
            <tbody>
              {teacherWorkload.map(({ teacher, allocatedSubjects, routinePeriods }) => (
                <tr key={teacher.id} className="border-b border-[#ECE7D9] dark:border-[#1E2C47]">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                      {teacher.fullName}
                    </div>
                    <div className="text-[12px] font-mono text-[#475569] dark:text-[#CBD5E1]">
                      {teacher.teacherCode}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {teacher.department} · {teacher.subject}
                  </td>
                  <td className="px-4 py-3">
                    {allocatedSubjects.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {allocatedSubjects.map((sub, i) => (
                          <StatusTag key={i} tone="navy">
                            {sub}
                          </StatusTag>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[12px] text-[#5B6478]">No subject mapped yet</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[12.5px]">
                    {teacher.assignedClasses.join(", ") || "—"}
                  </td>
                  <td className="px-4 py-3 text-center font-mono font-semibold tabular-nums">
                    {routinePeriods}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <PrintDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}
