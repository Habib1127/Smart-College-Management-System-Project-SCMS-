import React from "react";
import { BookOpen, CalendarDays, ClipboardCheck, FileSpreadsheet, Users } from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import { getSubjectChipClass } from "@/src/lib/utils";
import { ALL_TEACHER_PERMISSIONS } from "@/src/types/cms";
import { Button } from "@/src/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/src/components/ui/Card";
import { StatusTag } from "@/src/components/ui/Badge";
import { EmptyState } from "@/src/components/ui/LedgerStates";

/**
 * TeacherDashboardAndClasses
 * --------------------------
 * 1. TeacherDashboardView - Faculty home summary: assigned classes, grading queue & notices
 * 2. TeacherClassesView   - Section-wise student list and guardian contact details
 */

// -----------------------------------------------------------------------------
// 1. Faculty Dashboard Overview
// -----------------------------------------------------------------------------
export function TeacherDashboardView({ onNavigate }: { onNavigate: (viewId: string) => void }) {
  const { state, currentUser } = useCms();
  const teacher = state.teachers.find((t) => t.id === currentUser?.id);
  const allowedPerms =
    teacher?.portalPermissions ??
    currentUser?.teacherPermissions ??
    [...ALL_TEACHER_PERMISSIONS];
  const assignedClasses = teacher?.assignedClasses ?? currentUser?.assignedClasses ?? [];

  const scopedStudents = state.students.filter((s) =>
    assignedClasses.includes(s.classSection)
  );
  const scopedRoutine = state.routineSlots.filter((r) =>
    assignedClasses.includes(r.classSection)
  );
  const scopedExams = state.examSchedule.filter((ex) =>
    assignedClasses.includes(ex.classSection)
  );

  const myAssignments = state.assignments.filter(
    (a) => a.teacherId === teacher?.id || assignedClasses.includes(a.classSection)
  );
  const myPendingGrades = myAssignments.reduce(
    (sum, a) => sum + a.submissions.filter((s) => s.marks === undefined).length,
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="index-tab">Faculty Workspace</div>
          <h1 className="font-display text-[28px] sm:text-[32px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
            {teacher?.fullName || currentUser?.name}
          </h1>
          <p className="text-[14px] text-[#475569] dark:text-[#CBD5E1]">
            {teacher?.department} Department · {teacher?.subject} · {teacher?.accessLevel}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {allowedPerms.includes("attendance") && (
            <Button size="sm" variant="gold" onClick={() => onNavigate("v-attendance")}>
              <ClipboardCheck className="w-4 h-4" />
              Take Attendance
            </Button>
          )}
          {allowedPerms.includes("marks") && (
            <Button size="sm" onClick={() => onNavigate("v-marks")}>
              <FileSpreadsheet className="w-4 h-4" />
              Marks Entry
            </Button>
          )}
        </div>
      </div>

      {/* Teacher Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Assigned Classes"
          value={assignedClasses.length}
          sub={assignedClasses.join(", ") || "No sections assigned"}
          tag="Classes"
          accent="navy"
        />
        <StatCard
          label="Total Students"
          value={scopedStudents.length}
          sub="Across assigned classes"
          tag="Students"
          accent="green"
        />
        <StatCard
          label="Pending Grading"
          value={myPendingGrades}
          sub={`${myAssignments.length} active assignment(s)`}
          tag="Tasks"
          accent={myPendingGrades > 0 ? "gold" : "navy"}
        />
        <StatCard
          label="Upcoming Exams"
          value={scopedExams.length}
          sub="Schedule synced with Exam Control"
          tag="Exams"
          accent="navy"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="w-4.5 h-4.5 text-[#B8892B]" />
              Weekly Teaching Schedule
            </CardTitle>
            {allowedPerms.includes("routine") && (
              <Button size="sm" variant="ghost" onClick={() => onNavigate("v-routine")}>
                Full Schedule
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-2.5">
            {scopedRoutine.length === 0 ? (
              <p className="text-[13.5px] text-[#475569] dark:text-[#CBD5E1]">
                No weekly classes scheduled for you yet.
              </p>
            ) : (
              scopedRoutine.slice(0, 4).map((slot) => (
                <div
                  key={slot.id}
                  className="p-3 rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3] dark:bg-[#0E1729] flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded-[3px] bg-[#16233F] text-[#E9CE8E] font-mono text-[11px] font-bold">
                        P{slot.period}
                      </span>
                      <span className="font-semibold text-[13.5px] text-[#16233F] dark:text-[#F1F5F9]">
                        {slot.classSection}
                      </span>
                    </div>
                    <div className="font-mono text-[12px] text-[#64748B] dark:text-[#94A3B8] mt-1">
                      {slot.time}
                      {slot.room ? ` · ${slot.room}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">Sat:</span>
                    <span className={getSubjectChipClass(slot.sat)}>{slot.sat}</span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="w-4.5 h-4.5 text-[#B8892B]" />
              Upcoming Tests &amp; Exams
            </CardTitle>
            {allowedPerms.includes("routine") && (
              <Button size="sm" variant="ghost" onClick={() => onNavigate("v-routine")}>
                View All
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-2.5">
            {scopedExams.length === 0 ? (
              <p className="text-[13.5px] text-[#475569] dark:text-[#CBD5E1]">
                No upcoming tests or exams scheduled for your classes yet.
              </p>
            ) : (
              scopedExams.slice(0, 4).map((ex) => (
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
                      {ex.classSection} · {ex.room} · {ex.time}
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
    </div>
  );
}

// -----------------------------------------------------------------------------
// 2. Assigned Classes & Student List
// -----------------------------------------------------------------------------
export function TeacherClassesView() {
  const { state, currentUser } = useCms();
  const teacher = state.teachers.find((t) => t.id === currentUser?.id);
  const assignedClasses = teacher?.assignedClasses ?? currentUser?.assignedClasses ?? [];
  const allowedClasses = state.classes.filter((cls) =>
    assignedClasses.includes(`${cls.shortClass} · ${cls.section}`)
  );

  return (
    <div className="space-y-6">
      <div>
        <div className="index-tab">Class Directory</div>
        <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
          My Classes & Student List
        </h1>
      </div>

      {allowedClasses.length === 0 ? (
        <EmptyState
          title="No classes assigned"
          description="Ask the Chief to assign classes to your profile."
        />
      ) : (
        <div className="space-y-5">
          {allowedClasses.map((cls) => {
            const code = `${cls.shortClass} · ${cls.section}`;
            const students = state.students.filter((s) => s.classSection === code);
            return (
              <Card key={cls.id}>
                <CardHeader>
                  <div className="flex items-center gap-2.5">
                    <BookOpen className="w-4.5 h-4.5 text-[#B8892B]" />
                    <CardTitle>{code}</CardTitle>
                    <StatusTag tone="navy">Room {cls.room}</StatusTag>
                  </div>
                  <span className="text-[13px] font-medium text-[#475569] dark:text-[#CBD5E1]">
                    <Users className="w-3.5 h-3.5 inline mr-1" />
                    {students.length} Students
                  </span>
                </CardHeader>
                <CardContent>
                  {students.length === 0 ? (
                    <p className="text-[13.5px] text-[#475569] dark:text-[#CBD5E1]">
                      No students in this class yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[13.5px]">
                        <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                          <tr>
                            <th className="py-2 pr-4">Roll</th>
                            <th className="py-2 pr-4">Student Name</th>
                            <th className="py-2 pr-4">Department</th>
                            <th className="py-2">Guardian Contact</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                          {students.map((s) => (
                            <tr key={s.id}>
                              <td className="py-2 pr-4 font-mono font-semibold">{s.roll}</td>
                              <td className="py-2 pr-4 font-medium">{s.fullName}</td>
                              <td className="py-2 pr-4">{s.department}</td>
                              <td className="py-2 font-mono text-[12.5px]">{s.guardianContact}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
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

