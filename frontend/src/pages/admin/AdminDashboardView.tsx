import React from "react";
import {
  ArrowRight,
  CalendarDays,
  FileSpreadsheet,
  GraduationCap,
  Layers,
  Megaphone,
  ShieldAlert,
  UserCheck,
  UserPlus,
  Wallet,
} from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import { formatBDT, getSubjectChipClass } from "@/src/lib/utils";
import { GpaCalculator } from "@/src/types/cms";
import { Button } from "@/src/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/src/components/ui/Card";
import { StatusTag } from "@/src/components/ui/Badge";
import { EmptyState } from "@/src/components/ui/LedgerStates";

/**
 * AdminDashboardView
 * ------------------
 * Primary executive overview displaying Super Admin KPIs or role-tailored
 * office dashboards for Admission Office, Accounts Office, Exam Control, and Academic Office.
 */
export function AdminDashboardView({ onNavigate }: { onNavigate: (viewId: string) => void }) {
  const { state, currentUser, isSuperAdmin, hasAdminPermission } = useCms();
  const dept = !isSuperAdmin ? currentUser?.adminDepartment : undefined;

  const totalCollected = state.payments.reduce((sum, p) => sum + p.amount, 0);

  // Today's & This Month's Collection (Accounts Office Dashboard)
  const now = new Date();
  const todayStr = now.toDateString();
  const todayFormatted = now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const todayCollected = state.payments.reduce((sum, p) => {
    if (p.createdAtMs) {
      return new Date(p.createdAtMs).toDateString() === todayStr ? sum + p.amount : sum;
    }
    return p.date === todayFormatted ? sum + p.amount : sum;
  }, 0);

  const monthCollected = state.payments.reduce((sum, p) => {
    if (p.createdAtMs) {
      const d = new Date(p.createdAtMs);
      return d.getMonth() === currentMonth && d.getFullYear() === currentYear ? sum + p.amount : sum;
    }
    const parsed = new Date(p.date);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.getMonth() === currentMonth && parsed.getFullYear() === currentYear ? sum + p.amount : sum;
    }
    return sum;
  }, 0);

  const pendingSalaryTotal = state.salaries
    .filter((s) => s.status === "Pending")
    .reduce((sum, s) => sum + s.netSalary, 0);

  const outstandingDues = state.dues.reduce(
    (sum, d) => sum + Math.max(0, d.amount - d.paidAmount),
    0
  );
  const pendingStaffCount = state.adminRequests.filter((r) => r.status === "Pending").length;

  const newApplicants = state.applicants.filter(
    (a) => a.status === "New" || a.status === "Pending"
  ).length;
  const reviewApplicants = state.applicants.filter(
    (a) => a.status === "Under Review" || a.status === "Waitlisted"
  ).length;
  const acceptedApplicants = state.applicants.filter(
    (a) => a.status === "Accepted" || a.status === "Admitted"
  ).length;
  const rejectedApplicants = state.applicants.filter((a) => a.status === "Rejected").length;

  const pendingApplicants = newApplicants;
  const totalSeats = state.classes.reduce((sum, c) => sum + c.capacity, 0);
  const openSeats = Math.max(0, totalSeats - state.students.length);

  const awaitingVerifyCount = state.marks.filter(
    (m) => m.status === "Draft" || m.status === "Submitted"
  ).length;
  const verifiedMarksCount = state.marks.filter((m) => m.status === "Verified").length;
  const blockedAdmitCardsCount = state.students.filter(
    (s) =>
      s.status === "Fee Due" ||
      state.dues.some((d) => d.studentId === s.id && d.amount - d.paidAmount > 0)
  ).length;
  const activeAssignmentsCount = state.assignments.filter((a) => a.status === "Active").length;
  const adminScope = isSuperAdmin ? "Super Admin" : currentUser?.adminDepartment;
  const adminInboxNotices = state.notices.filter((n) => {
    if (n.visibleTo === "Everyone") return true;
    if (n.visibleTo === "Office Admins only") {
      if (!Array.isArray(n.targetAdminScopes) || n.targetAdminScopes.length === 0) return true;
      return Boolean(adminScope && n.targetAdminScopes.includes(adminScope));
    }
    return false;
  });

  const titleLabel =
    dept === "Admission Office"
      ? "Admission Office Desk"
      : dept === "Accounts Office"
        ? "Accounts & Fee Ledger"
        : dept === "Exam Control"
          ? "Exam Control Console"
          : dept === "Academic Office"
            ? "Academic Office Overview"
            : "College Operations Ledger";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="index-tab">{dept || "Overview"}</div>
          <h1 className="font-display text-[28px] sm:text-[32px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
            {titleLabel}
          </h1>
          <p className="text-[13.5px] text-[#5B6478] dark:text-[#94A3B8]">
            {state.settings.institutionName} · Academic Session {state.settings.academicSession}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {dept === "Admission Office" && hasAdminPermission("admissions") && (
            <Button size="sm" variant="gold" onClick={() => onNavigate("v-admissions")}>
              <UserPlus className="w-4 h-4" />
              Admissions & Merit
            </Button>
          )}
          {dept === "Admission Office" && hasAdminPermission("students") && (
            <Button size="sm" onClick={() => onNavigate("v-students")}>
              <GraduationCap className="w-4 h-4" />
              Student Directory
            </Button>
          )}
          {dept === "Accounts Office" && hasAdminPermission("accounts_finance") && (
            <Button size="sm" onClick={() => onNavigate("v-accounts-finance")}>
              <FileSpreadsheet className="w-4 h-4" />
              Salary & Reports
            </Button>
          )}
          {dept === "Exam Control" && hasAdminPermission("results") && (
            <Button size="sm" variant="gold" onClick={() => onNavigate("v-result")}>
              <FileSpreadsheet className="w-4 h-4" />
              Admit, Marks & Results
            </Button>
          )}
          {dept === "Exam Control" && hasAdminPermission("exam_seat_plan") && (
            <Button size="sm" onClick={() => onNavigate("v-exam-control")}>
              <CalendarDays className="w-4 h-4" />
              Schedule & Seat Plan
            </Button>
          )}
          {dept === "Academic Office" && hasAdminPermission("class") && (
            <Button size="sm" variant="gold" onClick={() => onNavigate("v-class")}>
              <Layers className="w-4 h-4" />
              Class & Section
            </Button>
          )}
          {dept === "Academic Office" && hasAdminPermission("academic_reports") && (
            <Button size="sm" onClick={() => onNavigate("v-academic-reports")}>
              <FileSpreadsheet className="w-4 h-4" />
              Academic Reports
            </Button>
          )}
          {(isSuperAdmin || dept === "Accounts Office") && hasAdminPermission("fee_collection") && (
            <Button size="sm" variant="gold" onClick={() => onNavigate("v-fee-collection")}>
              <Wallet className="w-4 h-4" />
              {isSuperAdmin ? "Accounts & Dues" : "Collect Fees"}
            </Button>
          )}
          {isSuperAdmin && (
            <Button size="sm" onClick={() => onNavigate("v-super-admin")}>
              <ShieldAlert className="w-4 h-4" />
              Super Admin Command
            </Button>
          )}
        </div>
      </div>

      {/* Role-Specific KPI Summary Cards */}
      {dept === "Admission Office" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="Total Applications"
            value={state.applicants.length}
            sub={`${newApplicants} new · ${reviewApplicants} under review`}
            tag="Applications"
            accent={newApplicants > 0 ? "gold" : "green"}
          />
          <StatCard
            label="Accepted & Enrolled"
            value={acceptedApplicants}
            sub={`${rejectedApplicants} rejected applications`}
            tag="Admitted"
            accent="green"
          />
          <StatCard
            label="Available Section Seats"
            value={openSeats}
            sub={`${state.students.length} / ${totalSeats} seats filled`}
            tag="Capacity"
            accent={openSeats > 0 ? "navy" : "red"}
          />
          <StatCard
            label="Pending Verification"
            value={
              state.applicants.filter((a) => a.verificationStatus !== "Verified").length
            }
            sub="Applicants needing doc verification"
            tag="Documents"
            accent="gold"
          />
        </div>
      ) : dept === "Accounts Office" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="Today's Collection"
            value={formatBDT(todayCollected)}
            sub={`All-time collected: ${formatBDT(totalCollected)}`}
            tag="Today"
            accent="green"
          />
          <StatCard
            label="This Month's Collection"
            value={formatBDT(monthCollected)}
            sub={`${state.payments.length} total receipt(s) issued`}
            tag="Monthly"
            accent="navy"
          />
          <StatCard
            label="Outstanding Dues & Fines"
            value={formatBDT(outstandingDues)}
            sub={`${state.dues.length} open student invoice(s)`}
            tag="Dues"
            accent={outstandingDues > 0 ? "red" : "green"}
          />
          <StatCard
            label="Pending Payroll"
            value={formatBDT(pendingSalaryTotal)}
            sub={`${state.salaries.filter((s) => s.status === "Pending").length} staff awaiting disbursement`}
            tag="Salaries"
            accent={pendingSalaryTotal > 0 ? "gold" : "green"}
          />
        </div>
      ) : dept === "Exam Control" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="Scheduled Exams & Tests"
            value={state.examSchedule.length}
            sub={`${state.seatPlans.length} hall seat plan(s) assigned`}
            tag="Schedule"
            accent="navy"
          />
          <StatCard
            label="Marks Verification Queue"
            value={awaitingVerifyCount}
            sub={`${verifiedMarksCount} verified · ${state.marks.filter((m) => m.status === "Published").length} published`}
            tag="Results"
            accent={awaitingVerifyCount > 0 ? "gold" : "green"}
          />
          <StatCard
            label="Blocked Admit Cards (Due)"
            value={blockedAdmitCardsCount}
            sub="Blocked due to unpaid Accounts fees/fines"
            tag="RBAC Link"
            accent={blockedAdmitCardsCount > 0 ? "red" : "green"}
          />
          <StatCard
            label="Published Notices"
            value={adminInboxNotices.length}
            sub="Notice board for your role"
            tag="Board"
            accent="navy"
          />
        </div>
      ) : dept === "Academic Office" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="Academic Departments"
            value={state.departments.length}
            sub={`${state.departments.reduce((n, d) => n + d.subjects.length, 0)} curriculum subjects`}
            tag="Streams"
            accent="navy"
          />
          <StatCard
            label="Class Sections"
            value={state.classes.length}
            sub={`${state.routineSlots.length} routine slots scheduled`}
            tag="Sections"
            accent="gold"
          />
          <StatCard
            label="Faculty Members"
            value={state.teachers.length}
            sub={`${state.attendanceRecords.length} attendance registers`}
            tag="Faculty"
            accent="green"
          />
          <StatCard
            label="Calendar & Holidays"
            value={state.calendarEvents.length}
            sub={`${state.students.length} enrolled students`}
            tag="Calendar"
            accent="navy"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="Enrolled Students"
            value={state.students.length}
            sub={`${state.classes.length} sections · ${pendingApplicants} merit applicants waiting`}
            tag="Students"
            accent="navy"
          />
          <StatCard
            label="Faculty Members"
            value={state.teachers.length}
            sub={`${state.departments.length} academic departments active`}
            tag="Faculty"
            accent="gold"
          />
          <StatCard
            label="Fees Collected"
            value={formatBDT(totalCollected)}
            sub={`Outstanding dues: ${formatBDT(outstandingDues)}`}
            tag="Finance"
            accent="green"
          />
          <StatCard
            label="Published Notices"
            value={adminInboxNotices.length}
            sub={
              isSuperAdmin
                ? `${pendingStaffCount} staff approval(s) waiting`
                : `${activeAssignmentsCount} active assignment(s)`
            }
            tag={pendingStaffCount > 0 && isSuperAdmin ? "Action" : "Board"}
            accent={pendingStaffCount > 0 && isSuperAdmin ? "red" : "navy"}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Notice Board Preview */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Megaphone className="w-4.5 h-4.5 text-[#B8892B]" />
              Recent Notice Board
            </CardTitle>
            {hasAdminPermission("notices") && (
              <Button size="sm" variant="ghost" onClick={() => onNavigate("v-notice")}>
                Open Notice Board
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {adminInboxNotices.length === 0 ? (
              <EmptyState title="No notices yet" description="Circulars addressed to your role will appear here." />
            ) : (
              adminInboxNotices.slice(0, 4).map((n) => (
                <div
                  key={n.id}
                  className="p-3.5 rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3] dark:bg-[#0E1729]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[14px] text-[#16233F] dark:text-[#F1F5F9]">
                      {n.title}
                    </span>
                    <div className="flex items-center gap-2">
                      <StatusTag tone="navy">{n.visibleTo}</StatusTag>
                      <span className="text-[12px] text-[#475569] dark:text-[#CBD5E1]">{n.dateLabel}</span>
                    </div>
                  </div>
                  <p className="text-[13.5px] text-[#475569] dark:text-[#CBD5E1] mt-1 leading-relaxed">
                    {n.details}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Role-Appropriate Right Queue Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCheck className="w-4.5 h-4.5 text-[#B8892B]" />
              {dept === "Admission Office"
                ? "Merit Admission Queue"
                : dept === "Exam Control"
                  ? "Upcoming Exam Dates"
                  : dept === "Academic Office"
                    ? "Section Seat Occupancy"
                    : "Pending Summary"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {dept === "Admission Office" ? (
              <div className="space-y-2.5">
                {GpaCalculator.sortMeritList(state.applicants)
                  .filter(
                    (a) =>
                      a.status !== "Accepted" &&
                      a.status !== "Admitted" &&
                      a.status !== "Rejected"
                  )
                  .slice(0, 4)
                  .map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between text-[13px] py-1.5 border-b border-dashed border-[#E2DBC8] dark:border-[#253452]"
                    >
                      <div>
                        <div className="font-medium">{a.name}</div>
                        <div className="text-[12px] text-[#475569] dark:text-[#CBD5E1]">
                          {a.department} · SSC {a.sscRoll}
                        </div>
                      </div>
                      <StatusTag tone={a.status === "New" || a.status === "Pending" ? "gold" : "navy"}>
                        GPA {a.sscGpa.toFixed(2)}
                      </StatusTag>
                    </div>
                  ))}
                {hasAdminPermission("admissions") && (
                  <Button
                    size="sm"
                    variant="gold"
                    className="w-full"
                    onClick={() => onNavigate("v-admissions")}
                  >
                    Open Admissions Desk
                  </Button>
                )}
              </div>
            ) : dept === "Exam Control" ? (
              <div className="space-y-2.5">
                {[...state.examSchedule]
                  .sort((a, b) => (a.category === "main-exam" ? -1 : 1) - (b.category === "main-exam" ? -1 : 1))
                  .slice(0, 4)
                  .map((ex) => (
                    <div
                      key={ex.id}
                      className="flex items-center justify-between gap-2 text-[13px] py-2 border-b border-dashed border-[#E2DBC8] dark:border-[#253452]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={getSubjectChipClass(ex.subject)}>{ex.subject}</span>
                          <span className="font-semibold text-[#16233F] dark:text-[#F1F5F9] truncate">
                            {ex.examName}
                          </span>
                        </div>
                        <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8] mt-1">
                          {ex.classSection} · {ex.room}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-[3px] bg-[#16233F] text-[#E9CE8E] font-mono text-[11px] font-bold shrink-0">
                        {ex.date}
                      </span>
                    </div>
                  ))}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {hasAdminPermission("exam_seat_plan") && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="w-full"
                      onClick={() => onNavigate("v-exam-control")}
                    >
                      Schedule & Seat Plan
                    </Button>
                  )}
                  {hasAdminPermission("results") && (
                    <Button
                      size="sm"
                      variant="gold"
                      className="w-full"
                      onClick={() => onNavigate("v-result")}
                    >
                      Admit & Results
                    </Button>
                  )}
                </div>
              </div>
            ) : dept === "Academic Office" ? (
              <div className="space-y-3">
                <div className="space-y-2">
                  {state.classes.slice(0, 4).map((cls) => {
                    const label = `${cls.shortClass} · ${cls.section}`;
                    const count = state.students.filter((s) => s.classSection === label).length;
                    return (
                      <div
                        key={cls.id}
                        className="flex items-center justify-between text-[13px] py-1.5 border-b border-dashed border-[#E2DBC8] dark:border-[#253452]"
                      >
                        <div>
                          <div className="font-medium">{label}</div>
                          <div className="text-[12px] text-[#475569] dark:text-[#CBD5E1]">
                            {cls.department || "General"} · Room {cls.room}
                          </div>
                        </div>
                        <span className="font-mono font-semibold text-[#16233F] dark:text-[#E9CE8E]">
                          {count}/{cls.capacity}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {state.calendarEvents.length > 0 && (
                  <div className="p-2.5 rounded-[4px] border border-[#E2DBC8] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729] space-y-1.5">
                    <div className="text-[12px] font-bold text-[#16233F] dark:text-[#E2E8F0]">
                      Academic & Holiday Calendar
                    </div>
                    {state.calendarEvents.slice(0, 2).map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between gap-2 text-[12px]">
                        <span className="truncate font-medium text-[#475569] dark:text-[#CBD5E1]">
                          {ev.title}
                        </span>
                        <span className="font-mono text-[11.5px] text-[#B8892B] shrink-0">
                          {ev.startDate}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {hasAdminPermission("attendance") && (
                    <Button
                      size="sm"
                      variant="gold"
                      className="w-full"
                      onClick={() => onNavigate("v-attendance")}
                    >
                      Attendance Ledger
                    </Button>
                  )}
                  {hasAdminPermission("routine") && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="w-full"
                      onClick={() => onNavigate("v-routine")}
                    >
                      Routine & Calendar
                    </Button>
                  )}
                  {hasAdminPermission("academic_reports") && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="w-full sm:col-span-2"
                      onClick={() => onNavigate("v-academic-reports")}
                    >
                      Open Academic Reports
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <>
                {isSuperAdmin && (
                  <div className="p-3.5 rounded-[4px] border border-[#E6D19C] dark:border-[#5C461B] bg-[#FAF2DE]/50 dark:bg-[#2B2210]/40">
                    <div className="text-[13px] font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                      Staff Approvals
                    </div>
                    <p className="text-[12.5px] text-[#5B6478] dark:text-[#CBD5E1] mt-0.5">
                      {pendingStaffCount} office staff application(s) waiting review.
                    </p>
                    <Button
                      size="sm"
                      variant="gold"
                      className="mt-2.5"
                      onClick={() => onNavigate("v-super-admin")}
                    >
                      Review Queue
                    </Button>
                  </div>
                )}

                <div>
                  <div className="text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-2">
                    Student Fee Dues ({state.dues.length})
                  </div>
                  {state.dues.length === 0 ? (
                    <p className="text-[13px] text-[#5B6478] dark:text-[#94A3B8]">
                      All student fee dues are cleared.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {state.dues.slice(0, 4).map((d) => (
                        <div
                          key={d.id}
                          className="flex items-center justify-between text-[13px] py-1.5 border-b border-dashed border-[#E2DBC8] dark:border-[#253452]"
                        >
                          <div>
                            <div className="font-medium">{d.studentName}</div>
                            <div className="text-[12px] text-[#475569] dark:text-[#CBD5E1]">
                              Roll {d.roll} · {d.feeHead}
                            </div>
                          </div>
                          <span className="font-mono font-semibold text-[#A6402A] dark:text-[#FCA5A5]">
                            {formatBDT(Math.max(0, d.amount - d.paidAmount))}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
