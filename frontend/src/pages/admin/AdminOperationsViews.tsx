import React, { useMemo, useState } from "react";
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Download, Filter, Lock, Pencil, Plus, Printer, Search, ShieldAlert, Trash2, Unlock, UserCheck, Users, Wallet, X } from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import {
  formatBDT,
  formatExamRoomWithStudents,
  formatExamTimeRange,
  getSubjectChipClass,
  getSubjectsForDepartment,
  matchesExamNameFilter,
  parseClassSectionMeta,
  parseExamTimeRange,
} from "@/src/lib/utils";
import type { AcademicCalendarEvent } from "@/src/types/cms";
import {
  ALL_EXAM_TITLES,
  CLASS_EXAM_TITLES,
  GpaCalculator,
  MAIN_EXAM_TITLES,
  type ExamScheduleItem,
  type FeeHead,
  type PaymentMethod,
  type RoutineSlot,
} from "@/src/types/cms";
import { Button } from "@/src/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/src/components/ui/Card";
import { StatusTag } from "@/src/components/ui/Badge";
import { ConfirmDialog, Dialog } from "@/src/components/ui/Dialog";
import { Tooltip } from "@/src/components/ui/Tooltip";
import { PrintDocumentModal, type PrintableDoc } from "@/src/components/shared/PrintDocumentModal";

/**
 * AdminOperationsViews
 * --------------------
 * 1. AdminAttendanceView    - Threshold settings, daily register locks & condonations
 * 2. AdminFeesSetupView     - Fee heads & billing schedule configuration
 * 3. AdminFeeCollectionView - Fee payment desk & printable money receipts
 * 4. AdminRoutineView       - Weekly class timetable & exam schedule builder
 */

// -----------------------------------------------------------------------------
// 1. Attendance Policy & Register Locks
// -----------------------------------------------------------------------------
export function AdminAttendanceView() {
  const {
    state,
    updateAttendanceThreshold,
    toggleAttendanceLock,
    grantAttendanceCondonation,
    revokeAttendanceCondonation,
    sendAttendanceWarning,
  } = useCms();

  const [thresholdInput, setThresholdInput] = useState(state.attendancePolicyThreshold);
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({});
  const [standingDeptFilter, setStandingDeptFilter] = useState<string>("ALL");
  const [standingSectionFilter, setStandingSectionFilter] = useState<string>("ALL");
  const [standingStatusFilter, setStandingStatusFilter] = useState<string>("ALL");
  const [standingQuery, setStandingQuery] = useState<string>("");

  const studentStats = useMemo(() => {
    return state.students.map((stu) => {
      const relevant = state.attendanceRecords.filter((r) => stu.id in r.entries);
      const present = relevant.filter((r) => r.entries[stu.id] === "P").length;
      const total = relevant.length;
      const pct = total > 0 ? Math.round((present / total) * 100) : 100;
      const condonation = state.attendanceCondonations[stu.id];
      const standing = GpaCalculator.getAttendanceStanding(pct);
      const belowPolicy = pct < state.attendancePolicyThreshold;
      return { stu, present, total, pct, condonation, standing, belowPolicy };
    });
  }, [state.students, state.attendanceRecords, state.attendanceCondonations, state.attendancePolicyThreshold]);

  const standingSectionOptions = useMemo(() => {
    const classes =
      standingDeptFilter === "ALL"
        ? state.classes
        : state.classes.filter((c) => c.department === standingDeptFilter);
    return classes.map((c) => `${c.shortClass} · ${c.section}`);
  }, [state.classes, standingDeptFilter]);

  const filteredStudentStats = useMemo(() => {
    const q = standingQuery.trim().toLowerCase();
    return studentStats.filter(({ stu, condonation, standing }) => {
      if (standingDeptFilter !== "ALL" && stu.department !== standingDeptFilter) return false;
      if (standingSectionFilter !== "ALL" && stu.classSection !== standingSectionFilter) return false;
      if (standingStatusFilter === "Cleared") {
        if (!condonation) return false;
      } else if (standingStatusFilter !== "ALL" && standing.label !== standingStatusFilter) {
        return false;
      }
      if (q) {
        const match =
          stu.fullName.toLowerCase().includes(q) ||
          stu.roll.toLowerCase().includes(q) ||
          stu.userId.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [
    studentStats,
    standingDeptFilter,
    standingSectionFilter,
    standingStatusFilter,
    standingQuery,
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="index-tab">Attendance Oversight</div>
          <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
            Attendance Policy & Register Locks
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[13px] font-medium">Exam Eligibility Threshold (%)</span>
          <input
            type="number"
            min={40}
            max={95}
            value={thresholdInput}
            onChange={(e) => setThresholdInput(Number(e.target.value))}
            className="w-20 px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13.5px]"
          />
          <Button size="sm" variant="gold" onClick={() => updateAttendanceThreshold(thresholdInput)}>
            Save Threshold
          </Button>
        </div>
      </div>

      {/* Register Lock Control */}
      <Card>
        <CardHeader>
          <CardTitle>Daily Class Registers ({state.attendanceRecords.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                <tr>
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Class · Section</th>
                  <th className="py-2 pr-4">Subject</th>
                  <th className="py-2 pr-4">Present</th>
                  <th className="py-2 text-right">Lock Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                {state.attendanceRecords.map((rec) => {
                  const key = `${rec.date}__${rec.classSection}`;
                  const locked = state.lockedAttendanceKeys.includes(key);
                  const present = Object.values(rec.entries).filter((x) => x === "P").length;
                  const total = Object.values(rec.entries).length;
                  return (
                    <tr key={rec.id}>
                      <td className="py-2.5 pr-4 font-mono">{rec.date}</td>
                      <td className="py-2.5 pr-4 font-semibold">{rec.classSection}</td>
                      <td className="py-2.5 pr-4">{rec.subject}</td>
                      <td className="py-2.5 pr-4 font-mono">
                        {present} / {total}
                      </td>
                      <td className="py-2.5 text-right">
                        <Button
                          size="sm"
                          variant={locked ? "gold" : "ghost"}
                          onClick={() => toggleAttendanceLock(rec.date, rec.classSection)}
                        >
                          {locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                          {locked ? "Locked" : "Unlocked"}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Eligibility & Condonation */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>
            Student Attendance Standing & Condonation ({filteredStudentStats.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 p-3 rounded-[4px] bg-[#FAF8F3] dark:bg-[#0E1729] border border-[#E2DBC8] dark:border-[#1E2C47]">
            <div>
              <label className="block text-[11px] font-bold text-[#5B6478] dark:text-[#94A3B8] mb-1">
                Department
              </label>
              <select
                value={standingDeptFilter}
                onChange={(e) => {
                  setStandingDeptFilter(e.target.value);
                  setStandingSectionFilter("ALL");
                }}
                className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#16233F] text-[13px]"
              >
                <option value="ALL">All Departments</option>
                {state.departments.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#5B6478] dark:text-[#94A3B8] mb-1">
                Class & Section
              </label>
              <select
                value={standingSectionFilter}
                onChange={(e) => setStandingSectionFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#16233F] text-[13px]"
              >
                <option value="ALL">All Sections</option>
                {standingSectionOptions.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#5B6478] dark:text-[#94A3B8] mb-1">
                Standing
              </label>
              <select
                value={standingStatusFilter}
                onChange={(e) => setStandingStatusFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#16233F] text-[13px]"
              >
                <option value="ALL">All Standings</option>
                <option value="Regular">Regular</option>
                <option value="Low Attendance">Low Attendance</option>
                <option value="Critical Shortage">Critical Shortage</option>
                <option value="Cleared">Cleared (Condonation)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#5B6478] dark:text-[#94A3B8] mb-1">
                Search Student
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8C95A8] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={standingQuery}
                  onChange={(e) => setStandingQuery(e.target.value)}
                  placeholder="Name, roll, or ID..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#16233F] text-[13px]"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                <tr>
                  <th className="py-2 pr-4">Roll / Student</th>
                  <th className="py-2 pr-4">Present / Days</th>
                  <th className="py-2 pr-4">Standing</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                {filteredStudentStats.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-[13px] text-[#5B6478] dark:text-[#94A3B8]">
                      No students match the selected attendance filters.
                    </td>
                  </tr>
                ) : (
                  filteredStudentStats.map(({ stu, present, total, pct, condonation, standing, belowPolicy }) => (
                    <tr key={stu.id}>
                      <td className="py-2.5 pr-4">
                        <div className="font-semibold">
                          {stu.fullName} (Roll {stu.roll})
                        </div>
                        <div className="text-[12px] text-[#475569] dark:text-[#CBD5E1]">
                          {stu.classSection} · {stu.department}
                        </div>
                      </td>
                      <td className="py-2.5 pr-4 font-mono">
                        {present}/{total} ({pct}%)
                      </td>
                      <td className="py-2.5 pr-4">
                        <div className="flex flex-wrap gap-1.5">
                          <StatusTag tone={standing.tone}>{standing.label}</StatusTag>
                          {condonation && <StatusTag tone="navy">Cleared ({condonation.reason})</StatusTag>}
                        </div>
                      </td>
                      <td className="py-2.5 text-right">
                        {condonation ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => revokeAttendanceCondonation(stu.id)}
                          >
                            Remove Clearance
                          </Button>
                        ) : belowPolicy ? (
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <input
                              type="text"
                              value={reasonMap[stu.id] || ""}
                              onChange={(e) =>
                                setReasonMap((p) => ({ ...p, [stu.id]: e.target.value }))
                              }
                              placeholder="Medical / reason..."
                              className="w-36 px-2 py-1 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12px]"
                            />
                            <Button
                              size="sm"
                              variant="gold"
                              onClick={() =>
                                grantAttendanceCondonation(
                                  stu.id,
                                  reasonMap[stu.id]?.trim() || "Medical Leave"
                                )
                              }
                            >
                              Grant Clearance
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => sendAttendanceWarning(stu.id)}
                            >
                              <ShieldAlert className="w-3.5 h-3.5" />
                              Warn
                            </Button>
                          </div>
                        ) : (
                          <span className="text-[12.5px] font-semibold text-[#2E7D4F] dark:text-[#4ADE80]">
                            Eligible
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 2. Fees Setup & Tariffs
// -----------------------------------------------------------------------------
export function AdminFeesSetupView() {
  const { state, addFeeHead, updateFeeHead, deleteFeeHead, pushToast } = useCms();
  const [name, setName] = useState("");
  const [appliesTo, setAppliesTo] = useState("All Students");
  const [amount, setAmount] = useState(2500);
  const [frequency, setFrequency] = useState<FeeHead["frequency"]>("Monthly");
  const [deleteTarget, setDeleteTarget] = useState<FeeHead | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || amount <= 0) {
      pushToast("error", "Invalid fee head", "Provide a fee head title and positive amount.");
      return;
    }
    await addFeeHead({ name: name.trim(), appliesTo, amount: Number(amount), frequency });
    setName("");
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="index-tab">Finance Configuration</div>
        <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
          Fees Setup & Tariffs
        </h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create Fee Head</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Science Lab Fee"
              className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
            />
            <input
              type="text"
              value={appliesTo}
              onChange={(e) => setAppliesTo(e.target.value)}
              placeholder="Applies To"
              className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
            />
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[14px]"
            />
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as FeeHead["frequency"])}
              className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
            >
              <option value="Monthly">Monthly</option>
              <option value="Per Term">Per Term</option>
              <option value="Yearly">Yearly</option>
              <option value="One-time">One-time</option>
            </select>
            <Button type="submit" variant="gold">
              <Plus className="w-4 h-4" />
              Add Head
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Configured Fee Schedule ({state.feeHeads.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                <tr>
                  <th className="py-2 pr-4">Particular</th>
                  <th className="py-2 pr-4">Applies To</th>
                  <th className="py-2 pr-4">Frequency</th>
                  <th className="py-2 pr-4 text-right">Amount</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                {state.feeHeads.map((fh) => (
                  <tr key={fh.id}>
                    <td className="py-2.5 pr-4 font-semibold">{fh.name}</td>
                    <td className="py-2.5 pr-4">{fh.appliesTo}</td>
                    <td className="py-2.5 pr-4">
                      <StatusTag tone="navy">{fh.frequency}</StatusTag>
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono font-bold">
                      {formatBDT(fh.amount)}
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => updateFeeHead(fh.id, { amount: fh.amount + 100 })}
                        >
                          +100
                        </Button>
                        <Tooltip label="Delete fee head" side="top" align="right">
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(fh)}
                            aria-label={`Delete ${fh.name}`}
                            className="p-1.5 rounded-[4px] text-[#8C95A8] hover:text-[#A6402A] hover:bg-[#FBEAE6]/60 dark:hover:bg-[#2F1512] cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </Tooltip>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) await deleteFeeHead(deleteTarget.id);
        }}
        title="Delete Fee Head"
        message={`Remove "${deleteTarget?.name || ""}" (${deleteTarget ? formatBDT(deleteTarget.amount) : ""}) from the fee schedule? Existing receipts will remain unchanged.`}
        confirmLabel="Delete Fee Head"
        tone="danger"
      />
    </div>
  );
}

// -----------------------------------------------------------------------------
// 3. Fee Collection & Money Receipts
// -----------------------------------------------------------------------------
export function AdminFeeCollectionView() {
  const { state, isSuperAdmin, collectFeePayment, assignFeeDue, waiveFeeDue, deleteFeeDue, pushToast } = useCms();

  const [studentId, setStudentId] = useState(state.students[0]?.id || "");
  const [feeHead, setFeeHead] = useState(state.feeHeads[0]?.name || "Monthly Tuition Fee");
  const [selectedDueId, setSelectedDueId] = useState<string>("");
  const [payAllMode, setPayAllMode] = useState(false);
  const [amount, setAmount] = useState(state.feeHeads[0]?.amount || 2500);
  const [method, setMethod] = useState<PaymentMethod>("Cash");
  const [note, setNote] = useState("");
  const [confirmPayTarget, setConfirmPayTarget] = useState<{
    studentId: string;
    studentName: string;
    roll: string;
    feeHead: string;
    dueId?: string;
    payAllDues: boolean;
    maxDue: number;
    amount: number;
    method: PaymentMethod;
    note: string;
  } | null>(null);
  const [submittingModalPay, setSubmittingModalPay] = useState(false);

  // Student Dues List filters (2 clear views: Due vs Clear)
  const [ledgerTab, setLedgerTab] = useState<"due" | "clear">("due");
  const [dueSearch, setDueSearch] = useState("");
  const [dueClassFilter, setDueClassFilter] = useState("ALL");
  const [dueTypeFilter, setDueTypeFilter] = useState<"ALL" | "Fee" | "Fine">("ALL");
  const [showAddDueForm, setShowAddDueForm] = useState(false);

  // Add Fee Due / Fine state
  const [dueScope, setDueScope] = useState<"student" | "class">("student");
  const [dueCategory, setDueCategory] = useState<"Fee" | "Fine">("Fee");
  const [dueStudentId, setDueStudentId] = useState(state.students[0]?.id || "");
  const [dueClass, setDueClass] = useState(
    state.classes[0] ? `${state.classes[0].shortClass} · ${state.classes[0].section}` : "1st Yr · A"
  );
  const [dueFeeHead, setDueFeeHead] = useState(state.feeHeads[0]?.name || "Monthly Tuition Fee");
  const [dueFineLabel, setDueFineLabel] = useState("Late Fee Fine");
  const [dueAmount, setDueAmount] = useState(state.feeHeads[0]?.amount || 2500);
  const [receiptSearch, setReceiptSearch] = useState("");

  const activeStudentId = state.students.some((s) => s.id === studentId)
    ? studentId
    : state.students[0]?.id || "";
  const activeDueStudentId = state.students.some((s) => s.id === dueStudentId)
    ? dueStudentId
    : state.students[0]?.id || "";
  const selectedStudent = state.students.find((s) => s.id === activeStudentId);

  const studentMap = useMemo(() => {
    const map = new Map<string, (typeof state.students)[number]>();
    state.students.forEach((s) => map.set(s.id, s));
    return map;
  }, [state.students]);

  const classOptions = useMemo(() => {
    const set = new Set<string>();
    state.classes.forEach((c) => set.add(`${c.shortClass} · ${c.section}`));
    state.students.forEach((s) => {
      if (s.classSection) set.add(s.classSection);
    });
    return Array.from(set);
  }, [state.classes, state.students]);

  // Quick lookup of total unpaid due per student
  const studentDueTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of state.dues) {
      const rem = Math.max(0, d.amount - d.paidAmount);
      if (rem > 0) {
        map.set(d.studentId, (map.get(d.studentId) || 0) + rem);
      }
    }
    return map;
  }, [state.dues]);

  const totalCollected = useMemo(
    () => state.payments.reduce((sum, p) => sum + p.amount, 0),
    [state.payments]
  );

  const totalDues = useMemo(
    () => state.dues.reduce((sum, d) => sum + Math.max(0, d.amount - d.paidAmount), 0),
    [state.dues]
  );

  const totalUniqueStudentsWithDues = studentDueTotals.size;
  const totalClearedStudents = Math.max(0, state.students.length - totalUniqueStudentsWithDues);

  // Selected student's unpaid dues
  const selectedStudentOpenDues = useMemo(
    () =>
      state.dues.filter(
        (d) => d.studentId === activeStudentId && Math.max(0, d.amount - d.paidAmount) > 0
      ),
    [state.dues, activeStudentId]
  );
  const selectedStudentTotalDue = useMemo(
    () => selectedStudentOpenDues.reduce((sum, d) => sum + Math.max(0, d.amount - d.paidAmount), 0),
    [selectedStudentOpenDues]
  );

  // Standard fees + selected student's custom due/fine names
  const feeNameOptions = useMemo(() => {
    const names = new Set(state.feeHeads.map((f) => f.name));
    selectedStudentOpenDues.forEach((d) => names.add(d.feeHead));
    if (feeHead && feeHead !== "__ALL_DUES__") names.add(feeHead);
    return Array.from(names);
  }, [state.feeHeads, selectedStudentOpenDues, feeHead]);

  // Filtered unpaid items -> grouped cleanly per student
  const studentsWithDueRows = useMemo(() => {
    const q = dueSearch.trim().toLowerCase();
    const byStudent = new Map<
      string,
      {
        studentId: string;
        studentName: string;
        roll: string;
        classSection: string;
        department: string;
        totalRemaining: number;
        items: typeof state.dues;
      }
    >();

    for (const d of state.dues) {
      const rem = Math.max(0, d.amount - d.paidAmount);
      if (rem <= 0) continue;
      const stu = studentMap.get(d.studentId);
      const cls = stu?.classSection || "—";
      if (dueClassFilter !== "ALL" && cls !== dueClassFilter) continue;
      const cat = d.category === "Fine" ? "Fine" : "Fee";
      if (dueTypeFilter !== "ALL" && cat !== dueTypeFilter) continue;
      if (
        q &&
        !d.studentName.toLowerCase().includes(q) &&
        !d.roll.toLowerCase().includes(q) &&
        !d.feeHead.toLowerCase().includes(q) &&
        !cls.toLowerCase().includes(q)
      ) {
        continue;
      }

      const existing = byStudent.get(d.studentId) || {
        studentId: d.studentId,
        studentName: stu?.fullName || d.studentName,
        roll: stu?.roll || d.roll,
        classSection: cls,
        department: stu?.department || "—",
        totalRemaining: 0,
        items: [],
      };
      existing.totalRemaining += rem;
      existing.items.push(d);
      byStudent.set(d.studentId, existing);
    }

    return Array.from(byStudent.values()).sort((a, b) => b.totalRemaining - a.totalRemaining);
  }, [state.dues, dueSearch, dueClassFilter, dueTypeFilter, studentMap]);

  // Students with 0 pending dues
  const clearedStudentsList = useMemo(() => {
    const q = dueSearch.trim().toLowerCase();
    return state.students
      .filter((s) => !studentDueTotals.has(s.id))
      .filter((s) => (dueClassFilter === "ALL" ? true : s.classSection === dueClassFilter))
      .filter((s) => {
        if (!q) return true;
        return (
          s.fullName.toLowerCase().includes(q) ||
          s.roll.toLowerCase().includes(q) ||
          s.classSection.toLowerCase().includes(q)
        );
      })
      .map((s) => {
        const stuPayments = state.payments.filter((p) => p.studentId === s.id);
        const totalPaid = stuPayments.reduce((sum, p) => sum + p.amount, 0);
        return {
          student: s,
          totalPaid,
          lastPayment: stuPayments[0] || null,
        };
      });
  }, [state.students, studentDueTotals, state.payments, dueSearch, dueClassFilter]);

  const filteredPayments = state.payments.filter((p) => {
    const q = receiptSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.receiptNo.toLowerCase().includes(q) ||
      p.studentName.toLowerCase().includes(q) ||
      p.roll.toLowerCase().includes(q) ||
      p.feeHead.toLowerCase().includes(q)
    );
  });

  const handleSelectStudent = (nextId: string) => {
    setStudentId(nextId);
    const nextDues = state.dues.filter(
      (d) => d.studentId === nextId && Math.max(0, d.amount - d.paidAmount) > 0
    );
    if (nextDues.length > 0) {
      setSelectedDueId(nextDues[0].id);
      setPayAllMode(false);
      setFeeHead(nextDues[0].feeHead);
      setAmount(Math.max(0, nextDues[0].amount - nextDues[0].paidAmount));
    } else {
      setSelectedDueId("");
      setPayAllMode(false);
      const firstHead = state.feeHeads[0];
      if (firstHead) {
        setFeeHead(firstHead.name);
        setAmount(firstHead.amount);
      }
    }
  };

  const handleFillSingleDueChip = (targetStudentId: string, due: (typeof state.dues)[number]) => {
    const rem = Math.max(0, due.amount - due.paidAmount);
    setStudentId(targetStudentId);
    setSelectedDueId(due.id);
    setPayAllMode(false);
    setFeeHead(due.feeHead);
    setAmount(rem);
  };

  const handleFillAllDueChip = (targetStudentId: string, totalAmt: number) => {
    setStudentId(targetStudentId);
    setSelectedDueId("");
    setPayAllMode(true);
    setFeeHead("__ALL_DUES__");
    setAmount(totalAmt);
  };

  const handleOpenRowPayModal = (
    row: (typeof studentsWithDueRows)[number],
    due: (typeof state.dues)[number]
  ) => {
    const rem = Math.max(0, due.amount - due.paidAmount);
    setConfirmPayTarget({
      studentId: row.studentId,
      studentName: row.studentName,
      roll: row.roll,
      feeHead: due.feeHead,
      dueId: due.id,
      payAllDues: false,
      maxDue: rem,
      amount: rem,
      method: "Cash",
      note: "",
    });
  };

  const handleOpenPayAllModal = (row: (typeof studentsWithDueRows)[number]) => {
    setConfirmPayTarget({
      studentId: row.studentId,
      studentName: row.studentName,
      roll: row.roll,
      feeHead: `All Pending Dues (${row.items.map((d) => d.feeHead).join(", ")})`,
      payAllDues: true,
      maxDue: row.totalRemaining,
      amount: row.totalRemaining,
      method: "Cash",
      note: "",
    });
  };

  const handleConfirmModalPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmPayTarget || confirmPayTarget.amount <= 0) {
      pushToast("error", "Check amount", "Enter a valid payment amount greater than 0.");
      return;
    }
    setSubmittingModalPay(true);
    try {
      await collectFeePayment({
        studentId: confirmPayTarget.studentId,
        feeHead: confirmPayTarget.feeHead,
        amount: Number(confirmPayTarget.amount),
        method: confirmPayTarget.method,
        note: confirmPayTarget.note.trim() || undefined,
        dueId: confirmPayTarget.dueId,
        payAllDues: confirmPayTarget.payAllDues,
      });
      setConfirmPayTarget(null);
    } catch {
      // toast handled by context
    } finally {
      setSubmittingModalPay(false);
    }
  };

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStudentId || amount <= 0) {
      pushToast("error", "Check details", "Select a student and enter an amount greater than 0.");
      return;
    }
    const resolvedFeeLabel =
      payAllMode || feeHead === "__ALL_DUES__"
        ? selectedStudentOpenDues.length > 0
          ? `All Pending Dues (${selectedStudentOpenDues.map((d) => d.feeHead).join(", ")})`
          : "All Pending Dues"
        : feeHead;

    try {
      await collectFeePayment({
        studentId: activeStudentId,
        feeHead: resolvedFeeLabel,
        amount: Number(amount),
        method,
        note: note.trim() || undefined,
        dueId: !payAllMode && selectedDueId ? selectedDueId : undefined,
        payAllDues: payAllMode || feeHead === "__ALL_DUES__",
      });
      setNote("");
      setPayAllMode(false);
      setSelectedDueId("");
      const firstHead = state.feeHeads[0];
      if (firstHead) {
        setFeeHead(firstHead.name);
        setAmount(firstHead.amount);
      }
    } catch {
      // handled by context
    }
  };

  const handleAddDue = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = dueCategory === "Fine" ? dueFineLabel.trim() : dueFeeHead;
    if (dueAmount <= 0 || !label) {
      pushToast("error", "Check details", "Enter a fee or fine name and a valid amount.");
      return;
    }
    await assignFeeDue({
      studentId: dueScope === "student" ? activeDueStudentId : undefined,
      classSection: dueScope === "class" ? dueClass : undefined,
      feeHead: label,
      category: dueCategory,
      amount: Number(dueAmount),
    });
    setShowAddDueForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="index-tab">{isSuperAdmin ? "Accounts Overview" : "Accounts Desk"}</div>
          <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
            Fee Collection & Student Dues
          </h1>
          {isSuperAdmin && (
            <p className="text-[13px] text-[#5B6478] dark:text-[#94A3B8] mt-1">
              Read-only overview of collected fees, pending student dues, and issued payment receipts.
            </p>
          )}
        </div>
        {!isSuperAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={showAddDueForm ? "ghost" : "gold"}
              onClick={() => setShowAddDueForm((prev) => !prev)}
            >
              {showAddDueForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {showAddDueForm ? "Close Form" : "Add Fee / Fine"}
            </Button>
          </div>
        )}
      </div>

      {/* 3 Simple Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-[5px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E]">
          <div className="text-[12.5px] font-bold text-[#5B6478] dark:text-[#94A3B8]">Total Collected</div>
          <div className="font-display text-[26px] font-bold tabular-nums text-[#1D5E3A] dark:text-[#4ADE80] mt-0.5">
            {formatBDT(totalCollected)}
          </div>
          <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            {state.payments.length} payment receipt{state.payments.length === 1 ? "" : "s"}
          </div>
        </div>
        <div className="p-4 rounded-[5px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E]">
          <div className="text-[12.5px] font-bold text-[#5B6478] dark:text-[#94A3B8]">Total Student Dues</div>
          <div className="font-display text-[26px] font-bold tabular-nums text-[#A6402A] dark:text-[#FCA5A5] mt-0.5">
            {formatBDT(totalDues)}
          </div>
          <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            {totalUniqueStudentsWithDues === 0
              ? "All students are clear"
              : `${totalUniqueStudentsWithDues} student${totalUniqueStudentsWithDues === 1 ? "" : "s"} have unpaid dues`}
          </div>
        </div>
        <div className="p-4 rounded-[5px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E]">
          <div className="text-[12.5px] font-bold text-[#5B6478] dark:text-[#94A3B8]">Cleared Students</div>
          <div className="font-display text-[26px] font-bold tabular-nums text-[#16233F] dark:text-[#F1F5F9] mt-0.5">
            {totalClearedStudents} / {state.students.length}
          </div>
          <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Students with zero pending dues
          </div>
        </div>
      </div>

      {/* Add Fee / Fine Panel (Accounts Office only) */}
      {!isSuperAdmin && showAddDueForm && (
        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Plus className="w-4.5 h-4.5 text-[#B8892B]" />
              Add Fee Due or Fine
            </CardTitle>
            <button
              type="button"
              onClick={() => setShowAddDueForm(false)}
              aria-label="Close form"
              className="p-1.5 text-[#8C95A8] hover:text-[#16233F] dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddDue} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div>
                <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Type
                </label>
                <select
                  value={dueCategory}
                  onChange={(e) => {
                    const cat = e.target.value as "Fee" | "Fine";
                    setDueCategory(cat);
                    if (cat === "Fine") {
                      setDueAmount(200);
                    } else {
                      const head = state.feeHeads.find((h) => h.name === dueFeeHead);
                      if (head) setDueAmount(head.amount);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px] font-semibold"
                >
                  <option value="Fee">Regular Fee</option>
                  <option value="Fine">Fine</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Assign To
                </label>
                <select
                  value={dueScope}
                  onChange={(e) => setDueScope(e.target.value as "student" | "class")}
                  className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                >
                  <option value="student">One Student</option>
                  <option value="class">Whole Class</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  {dueScope === "student" ? "Student" : "Class & Section"}
                </label>
                {dueScope === "student" ? (
                  <select
                    value={activeDueStudentId}
                    onChange={(e) => setDueStudentId(e.target.value)}
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  >
                    {state.students.map((s) => (
                      <option key={s.id} value={s.id}>
                        Roll {s.roll} · {s.fullName}
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={dueClass}
                    onChange={(e) => setDueClass(e.target.value)}
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  >
                    {classOptions.map((label) => (
                      <option key={label} value={label}>
                        {label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div>
                <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  {dueCategory === "Fine" ? "Fine Reason" : "Fee Name"}
                </label>
                {dueCategory === "Fine" ? (
                  <input
                    type="text"
                    value={dueFineLabel}
                    onChange={(e) => setDueFineLabel(e.target.value)}
                    placeholder="e.g. Late Fee Fine"
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  />
                ) : (
                  <select
                    value={dueFeeHead}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setDueFeeHead(nextName);
                      const head = state.feeHeads.find((h) => h.name === nextName);
                      if (head) setDueAmount(head.amount);
                    }}
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  >
                    {state.feeHeads.map((f) => (
                      <option key={f.id} value={f.name}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div>
                <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Amount
                </label>
                <input
                  type="number"
                  min={1}
                  value={dueAmount}
                  onChange={(e) => setDueAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono tabular-nums text-[13.5px]"
                />
              </div>
              <div className="flex items-end">
                <Button type="submit" variant="gold" className="w-full h-[38px] whitespace-nowrap">
                  <Plus className="w-3.5 h-3.5" />
                  {dueCategory === "Fine" ? "Add Fine" : "Add Fee Due"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Collect Student Payment Card (Accounts Office only) */}
      {!isSuperAdmin && (
      <div>
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <Wallet className="w-4.5 h-4.5 text-[#B8892B]" />
              Collect Student Payment
            </CardTitle>
            {selectedStudent && (
              <span
                className={`text-[12.5px] font-semibold ${
                  selectedStudentTotalDue > 0
                    ? "text-[#A6402A] dark:text-[#FCA5A5]"
                    : "text-[#2E7D4F] dark:text-[#4ADE80]"
                }`}
              >
                {selectedStudent.fullName} ·{" "}
                {selectedStudentTotalDue > 0
                  ? `Unpaid Due: ${formatBDT(selectedStudentTotalDue)}`
                  : "No Pending Dues"}
              </span>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            <form onSubmit={handleCollect} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
                <div className="lg:col-span-4">
                  <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Student
                  </label>
                  <select
                    value={activeStudentId}
                    onChange={(e) => handleSelectStudent(e.target.value)}
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                  >
                    {state.students.map((s) => {
                      const stuDue = studentDueTotals.get(s.id) || 0;
                      return (
                        <option key={s.id} value={s.id}>
                          Roll {s.roll} · {s.fullName} ({s.classSection})
                          {stuDue > 0 ? ` — Due: ${formatBDT(stuDue)}` : ""}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div className="lg:col-span-3">
                  <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Fee or Fine Name
                  </label>
                  <select
                    value={payAllMode ? "__ALL_DUES__" : feeHead}
                    onChange={(e) => {
                      const chosen = e.target.value;
                      if (chosen === "__ALL_DUES__") {
                        setPayAllMode(true);
                        setSelectedDueId("");
                        setFeeHead("__ALL_DUES__");
                        setAmount(selectedStudentTotalDue);
                        return;
                      }
                      setPayAllMode(false);
                      setFeeHead(chosen);
                      const matchingDue = selectedStudentOpenDues.find((d) => d.feeHead === chosen);
                      if (matchingDue) {
                        setSelectedDueId(matchingDue.id);
                        setAmount(Math.max(0, matchingDue.amount - matchingDue.paidAmount));
                      } else {
                        setSelectedDueId("");
                        const stdHead = state.feeHeads.find((h) => h.name === chosen);
                        if (stdHead) setAmount(stdHead.amount);
                      }
                    }}
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                  >
                    {selectedStudentOpenDues.length > 1 && (
                      <option value="__ALL_DUES__">
                        All Pending Dues ({formatBDT(selectedStudentTotalDue)})
                      </option>
                    )}
                    {feeNameOptions.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Amount
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono tabular-nums text-[14px]"
                  />
                </div>
                <div className="lg:col-span-3">
                  <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Payment Method
                  </label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                  >
                    <option value="Cash">Cash</option>
                    <option value="bKash">bKash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="SSLCommerz">SSLCommerz</option>
                    <option value="Stripe">Stripe</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional note (e.g. Paid at counter by guardian)"
                  className="flex-1 min-w-[220px] px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                />
                <Button type="submit" variant="gold" className="whitespace-nowrap shrink-0 px-5">
                  Collect Payment
                </Button>
              </div>
            </form>

            {selectedStudent && selectedStudentOpenDues.length > 0 && (
              <div className="pt-2 border-t border-[#ECE7D9] dark:border-[#1E2C47] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                  <span className="font-semibold text-[#5B6478] dark:text-[#94A3B8]">
                    Unpaid items:
                  </span>
                  {selectedStudentOpenDues.map((d) => {
                    const rem = Math.max(0, d.amount - d.paidAmount);
                    const isSelected = !payAllMode && selectedDueId === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => handleFillSingleDueChip(activeStudentId, d)}
                        className={`px-2.5 py-1 rounded-[4px] border text-[12px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                          isSelected
                            ? "border-[#B8892B] bg-[#FAF3E1] text-[#16233F] dark:bg-[#261D0B] dark:text-[#FCD34D]"
                            : "border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] hover:border-[#B8892B] text-[#16233F] dark:text-[#E2E8F0]"
                        }`}
                      >
                        {d.feeHead} ·{" "}
                        <span className="font-mono text-[#A6402A] dark:text-[#FCA5A5]">{formatBDT(rem)}</span>
                      </button>
                    );
                  })}
                </div>
                {selectedStudentOpenDues.length > 1 && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleFillAllDueChip(activeStudentId, selectedStudentTotalDue)}
                  >
                    Fill All ({formatBDT(selectedStudentTotalDue)})
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      )}

      {/* Student Dues List (Clean 2-Tab Explorer: Due vs Paid/Clear) */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-4.5 h-4.5 text-[#B8892B]" />
              Student Dues List
            </CardTitle>
            <p className="text-[12.5px] text-[#5B6478] dark:text-[#94A3B8] mt-0.5">
              {isSuperAdmin
                ? "View which students owe fees or fines, filter by class, and see who is clear."
                : "See which students owe fees or fines, filter by class, and record payments or waivers."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLedgerTab("due")}
              className={`px-3 py-1.5 rounded-[4px] text-[12.5px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                ledgerTab === "due"
                  ? "bg-[#16233F] text-[#E9CE8E]"
                  : "bg-[#FAF8F3] dark:bg-[#0E1729] border border-[#DFD8C6] dark:border-[#253452] text-[#475569] dark:text-[#CBD5E1]"
              }`}
            >
              Students with Dues ({studentsWithDueRows.length})
            </button>
            <button
              type="button"
              onClick={() => setLedgerTab("clear")}
              className={`px-3 py-1.5 rounded-[4px] text-[12.5px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                ledgerTab === "clear"
                  ? "bg-[#16233F] text-[#E9CE8E]"
                  : "bg-[#FAF8F3] dark:bg-[#0E1729] border border-[#DFD8C6] dark:border-[#253452] text-[#475569] dark:text-[#CBD5E1]"
              }`}
            >
              Paid / Clear ({clearedStudentsList.length})
            </button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search & Filter Row */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#8C95A8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={dueSearch}
                onChange={(e) => setDueSearch(e.target.value)}
                placeholder="Search student name, roll, or fee..."
                className="w-full pl-8 pr-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              />
            </div>
            <div className="inline-flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-[#5B6478] dark:text-[#94A3B8]" />
              <select
                value={dueClassFilter}
                onChange={(e) => setDueClassFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              >
                <option value="ALL">All Classes</option>
                {classOptions.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
            {ledgerTab === "due" && (
              <select
                value={dueTypeFilter}
                onChange={(e) => setDueTypeFilter(e.target.value as "ALL" | "Fee" | "Fine")}
                className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              >
                <option value="ALL">All Types</option>
                <option value="Fee">Fees Only</option>
                <option value="Fine">Fines Only</option>
              </select>
            )}
            {(dueSearch || dueClassFilter !== "ALL" || dueTypeFilter !== "ALL") && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setDueSearch("");
                  setDueClassFilter("ALL");
                  setDueTypeFilter("ALL");
                }}
              >
                Reset
              </Button>
            )}
          </div>

          {ledgerTab === "due" ? (
            studentsWithDueRows.length === 0 ? (
              <div className="py-6 text-center rounded-[4px] border border-dashed border-[#DFD8C6] dark:border-[#253452] text-[13.5px] text-[#2E7D4F] dark:text-[#4ADE80] font-medium">
                No students have pending dues matching this filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13.5px]">
                  <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                    <tr>
                      <th className="py-2 pr-4">Student</th>
                      <th className="py-2 pr-4">Unpaid Fees &amp; Fines</th>
                      <th className="py-2 text-right">Total Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                    {studentsWithDueRows.map((row) => (
                      <tr key={row.studentId} className="hover:bg-[#FAF8F3]/80 dark:hover:bg-[#131F36] transition-colors align-top">
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <div className="font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                            {row.studentName}
                          </div>
                          <div className="text-[12px] text-[#5B6478] dark:text-[#94A3B8] mt-0.5">
                            <span className="font-mono">Roll {row.roll}</span> · {row.classSection}
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="space-y-1.5">
                            {row.items.map((item) => {
                              const rem = Math.max(0, item.amount - item.paidAmount);
                              const isFine = item.category === "Fine";
                              return (
                                <div
                                  key={item.id}
                                  className="flex flex-wrap items-center justify-between gap-2 pb-1.5 last:pb-0 border-b last:border-b-0 border-[#ECE7D9]/70 dark:border-[#1E2C47]/70"
                                >
                                  <div className="text-[13px]">
                                    <span className="font-medium text-[#16233F] dark:text-[#E2E8F0]">
                                      {item.feeHead}
                                    </span>
                                    <span className="text-[12px] text-[#5B6478] dark:text-[#94A3B8] ml-2">
                                      {isFine ? "Fine · " : ""}Added {item.since}
                                    </span>
                                  </div>
                                  <div className="inline-flex items-center gap-1.5">
                                    <span className="font-mono tabular-nums font-semibold text-[#A6402A] dark:text-[#FCA5A5]">
                                      {formatBDT(rem)}
                                    </span>
                                    {!isSuperAdmin && (
                                      <>
                                        <Button
                                          size="sm"
                                          variant="gold"
                                          onClick={() => handleOpenRowPayModal(row, item)}
                                        >
                                          Pay
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          onClick={() =>
                                            waiveFeeDue(item.id, { waiveAmount: rem, reason: "Accounts Fee Waiver" })
                                          }
                                        >
                                          Waive
                                        </Button>
                                        <Tooltip label="Remove due" side="top" align="right">
                                          <button
                                            type="button"
                                            onClick={() => deleteFeeDue(item.id)}
                                            aria-label={`Remove ${item.feeHead}`}
                                            className="p-1.5 rounded-[4px] text-[#8C95A8] hover:text-[#A6402A] hover:bg-[#FBEAE6]/60 dark:hover:bg-[#2F1512] cursor-pointer transition-colors"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </Tooltip>
                                      </>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <div className="font-mono tabular-nums font-bold text-[#A6402A] dark:text-[#FCA5A5]">
                            {formatBDT(row.totalRemaining)}
                          </div>
                          {!isSuperAdmin && row.items.length > 1 && (
                            <div className="mt-1.5">
                              <Button
                                size="sm"
                                variant="gold"
                                onClick={() => handleOpenPayAllModal(row)}
                              >
                                Pay All
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13.5px]">
                <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                  <tr>
                    <th className="py-2 pr-4">Student</th>
                    <th className="py-2 pr-4">Class</th>
                    <th className="py-2 pr-4">Last Payment</th>
                    <th className="py-2 pr-4 text-right">Total Paid</th>
                    <th className="py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                  {clearedStudentsList.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-[#5B6478] dark:text-[#94A3B8]">
                        No cleared students match the active filter.
                      </td>
                    </tr>
                  ) : (
                    clearedStudentsList.map(({ student: s, totalPaid, lastPayment }) => (
                      <tr key={s.id} className="hover:bg-[#FAF8F3]/80 dark:hover:bg-[#131F36] transition-colors">
                        <td className="py-2.5 pr-4">
                          <div className="font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                            {s.fullName}
                          </div>
                          <div className="font-mono text-[12px] text-[#5B6478] dark:text-[#94A3B8]">
                            Roll {s.roll}
                          </div>
                        </td>
                        <td className="py-2.5 pr-4">
                          <span className="font-medium">{s.classSection}</span>
                          <span className="text-[12px] text-[#64748B] dark:text-[#94A3B8]"> · {s.department}</span>
                        </td>
                        <td className="py-2.5 pr-4 text-[12.5px] text-[#5B6478] dark:text-[#94A3B8]">
                          {lastPayment ? `${lastPayment.feeHead} (${lastPayment.date})` : "No payments yet"}
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono tabular-nums font-bold text-[#1D5E3A] dark:text-[#4ADE80]">
                          {formatBDT(totalPaid)}
                        </td>
                        <td className="py-2.5 text-right">
                          <StatusTag tone="green">
                            <CheckCircle2 className="w-3 h-3 mr-1 inline" />
                            Clear
                          </StatusTag>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payment Receipts History */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Payment Receipts ({filteredPayments.length})</CardTitle>
          <input
            type="text"
            value={receiptSearch}
            onChange={(e) => setReceiptSearch(e.target.value)}
            placeholder="Search receipt no, student, or fee..."
            className="w-64 px-3 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
          />
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                <tr>
                  <th className="py-2 pr-4">Receipt No</th>
                  <th className="py-2 pr-4">Student</th>
                  <th className="py-2 pr-4">Fee / Fine</th>
                  <th className="py-2 pr-4">Method &amp; Date</th>
                  <th className="py-2 pr-4 text-right">Amount Paid</th>
                  <th className="py-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                {filteredPayments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-4 font-mono font-semibold">{p.receiptNo}</td>
                    <td className="py-2.5 pr-4">
                      {p.studentName} <span className="font-mono text-[12px] text-[#5B6478]">(Roll {p.roll})</span>
                    </td>
                    <td className="py-2.5 pr-4">{p.feeHead}</td>
                    <td className="py-2.5 pr-4 font-mono text-[12px]">
                      {p.method} · {p.date}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums font-bold text-[#1D5E3A] dark:text-[#4ADE80]">
                      {formatBDT(p.amount)}
                    </td>
                    <td className="py-2.5 text-right">
                      <StatusTag tone="green">
                        <CheckCircle2 className="w-3 h-3 mr-1 inline" />
                        Issued
                      </StatusTag>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {!isSuperAdmin && (
        <Dialog
          open={Boolean(confirmPayTarget)}
          onClose={() => !submittingModalPay && setConfirmPayTarget(null)}
          title="Confirm Payment & Issue Receipt"
          maxWidth="max-w-md"
        >
          {confirmPayTarget && (
            <form onSubmit={handleConfirmModalPayment} className="space-y-4">
              <div className="p-3 rounded-[4px] border border-[#E2DBC8] dark:border-[#253452] bg-white dark:bg-[#0E1729] space-y-1">
                <div className="text-[14px] font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                  {confirmPayTarget.studentName}{" "}
                  <span className="font-mono text-[12.5px] text-[#5B6478] dark:text-[#94A3B8]">
                    (Roll {confirmPayTarget.roll})
                  </span>
                </div>
                <div className="text-[13px] text-[#475569] dark:text-[#CBD5E1]">
                  {confirmPayTarget.feeHead}
                </div>
                <div className="text-[12.5px] font-semibold text-[#A6402A] dark:text-[#FCA5A5]">
                  Remaining Due: <span className="font-mono tabular-nums">{formatBDT(confirmPayTarget.maxDue)}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Amount Paid
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={confirmPayTarget.amount}
                    onChange={(e) =>
                      setConfirmPayTarget((prev) =>
                        prev ? { ...prev, amount: Number(e.target.value) } : null
                      )
                    }
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono tabular-nums text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Payment Method
                  </label>
                  <select
                    value={confirmPayTarget.method}
                    onChange={(e) =>
                      setConfirmPayTarget((prev) =>
                        prev ? { ...prev, method: e.target.value as PaymentMethod } : null
                      )
                    }
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                  >
                    <option value="Cash">Cash</option>
                    <option value="bKash">bKash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="SSLCommerz">SSLCommerz</option>
                    <option value="Stripe">Stripe</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Optional Note
                </label>
                <input
                  type="text"
                  value={confirmPayTarget.note}
                  onChange={(e) =>
                    setConfirmPayTarget((prev) => (prev ? { ...prev, note: e.target.value } : null))
                  }
                  placeholder="e.g. Paid at counter by guardian"
                  className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#ECE7D9] dark:border-[#1E2C47]">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={submittingModalPay}
                  onClick={() => setConfirmPayTarget(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  variant="gold"
                  disabled={submittingModalPay}
                  className="whitespace-nowrap"
                >
                  {submittingModalPay ? "Recording..." : "Confirm & Issue Receipt"}
                </Button>
              </div>
            </form>
          )}
        </Dialog>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// 4. Weekly Class Routine & Exam Schedule
// -----------------------------------------------------------------------------
export function AdminRoutineView() {
  const {
    state,
    isSuperAdmin,
    addRoutineSlot,
    updateRoutineSlot,
    deleteRoutineSlot,
    addExamSchedule,
    updateExamSchedule,
    deleteExamSchedule,
    addCalendarEvent,
    updateCalendarEvent,
    deleteCalendarEvent,
    pushToast,
  } = useCms();

  const defaultSection = state.classes[0]
    ? `${state.classes[0].shortClass} · ${state.classes[0].section}`
    : "1st Yr · A";

  // 6-day Bangladesh college timetable state (Sat - Thu)
  const [printDoc, setPrintDoc] = useState<PrintableDoc | null>(null);
  const [editingRoutineId, setEditingRoutineId] = useState<string | null>(null);
  const [routineDeptFilter, setRoutineDeptFilter] = useState("All");
  const [routineSectionFilter, setRoutineSectionFilter] = useState("All");
  const [formDept, setFormDept] = useState(state.departments[0]?.name || state.classes[0]?.department || "Science");
  const [classSection, setClassSection] = useState(defaultSection);
  const [period, setPeriod] = useState(5);
  const [time, setTime] = useState("12:30 - 01:15");
  const [routineRoom, setRoutineRoom] = useState("");
  const [routineTeacherId, setRoutineTeacherId] = useState(state.teachers[0]?.id || "");
  const [sat, setSat] = useState("Biology");
  const [sun, setSun] = useState("Chemistry");
  const [mon, setMon] = useState("Physics");
  const [tue, setTue] = useState("English");
  const [wed, setWed] = useState("Math");
  const [thu, setThu] = useState("ICT");

  // Exam schedule builder state (synced across all portals via shared constants)
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [examCategory, setExamCategory] = useState<"main-exam" | "class-exam">("main-exam");
  const [examTitleChoice, setExamTitleChoice] = useState("Mid-term Exam");
  const [customExamTitle, setCustomExamTitle] = useState("");
  const [examYear, setExamYear] = useState("2026");
  const [examFormDept, setExamFormDept] = useState(state.classes[0]?.department || "Science");
  const [examSubject, setExamSubject] = useState("Biology");
  const [examCustomSubject, setExamCustomSubject] = useState("");
  const [examClass, setExamClass] = useState(defaultSection);
  const [examRoom, setExamRoom] = useState("Hall-204");
  const [examIsoDate, setExamIsoDate] = useState("2026-12-10");
  const [examStartTime, setExamStartTime] = useState("10:00 AM");
  const [examEndTime, setExamEndTime] = useState("1:00 PM");
  const [examTopic, setExamTopic] = useState("");
  const [examInvigilator, setExamInvigilator] = useState("");
  const [examMarks, setExamMarks] = useState<number>(100);

  // Confirmation modal targets
  const [deleteRoutineId, setDeleteRoutineId] = useState<string | null>(null);
  const [deleteExamId, setDeleteExamId] = useState<string | null>(null);

  // Academic & Holiday Calendar state (Academic Office)
  const [editingCalId, setEditingCalId] = useState<string | null>(null);
  const [calTitle, setCalTitle] = useState("");
  const [calType, setCalType] = useState<AcademicCalendarEvent["eventType"]>("Holiday");
  const [calStartDate, setCalStartDate] = useState("2026-12-16");
  const [calEndDate, setCalEndDate] = useState("");
  const [calDept, setCalDept] = useState("All");
  const [calSection, setCalSection] = useState("All");
  const [calDesc, setCalDesc] = useState("");
  const [calFilterType, setCalFilterType] = useState<"All" | AcademicCalendarEvent["eventType"]>("All");
  const [calViewMode, setCalViewMode] = useState<"calendar" | "list">("calendar");
  const [calMonthCursor, setCalMonthCursor] = useState(() => {
    const firstEv = state.calendarEvents[0]?.startDate;
    if (firstEv && /^\d{4}-\d{2}/.test(firstEv)) {
      return { year: Number(firstEv.slice(0, 4)), month: Number(firstEv.slice(5, 7)) - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedCalDate, setSelectedCalDate] = useState<string>("2026-12-16");

  const sectionDeptMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of state.classes) {
      map.set(`${c.shortClass} · ${c.section}`, c.department || "Science");
    }
    return map;
  }, [state.classes]);

  const departmentOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...state.departments.map((d) => d.name),
          ...state.classes.map((c) => c.department || "Science"),
        ])
      ).filter(Boolean),
    [state.departments, state.classes]
  );

  const sectionLabels = useMemo(
    () =>
      Array.from(
        new Set([
          ...state.classes
            .filter((c) => routineDeptFilter === "All" || (c.department || "Science") === routineDeptFilter)
            .map((c) => `${c.shortClass} · ${c.section}`),
          ...state.routineSlots
            .filter((r) => routineDeptFilter === "All" || (sectionDeptMap.get(r.classSection) || "Science") === routineDeptFilter)
            .map((r) => r.classSection),
        ])
      ),
    [state.classes, state.routineSlots, routineDeptFilter, sectionDeptMap]
  );

  const formClassesForDept = useMemo(() => {
    const matches = state.classes.filter((c) => (c.department || "Science") === formDept);
    return matches.length > 0 ? matches : state.classes;
  }, [state.classes, formDept]);

  const routineDeptSubjects = useMemo(
    () => getSubjectsForDepartment(state.departments, formDept),
    [state.departments, formDept]
  );

  const applyRoutineDeptSubjects = (deptName: string) => {
    const subs = getSubjectsForDepartment(state.departments, deptName);
    if (subs.length === 0) return;
    setSat(subs[0] || "—");
    setSun(subs[1 % subs.length] || subs[0]);
    setMon(subs[2 % subs.length] || subs[0]);
    setTue(subs[3 % subs.length] || subs[0]);
    setWed(subs[4 % subs.length] || subs[0]);
    setThu(subs[5 % subs.length] || subs[0]);
  };

  const resetRoutineForm = () => {
    setEditingRoutineId(null);
    const activeDept = routineDeptFilter !== "All" ? routineDeptFilter : (state.classes[0]?.department || "Science");
    setFormDept(activeDept);
    if (routineSectionFilter !== "All") {
      setClassSection(routineSectionFilter);
    } else {
      const firstMatch = state.classes.find((c) => (c.department || "Science") === activeDept) || state.classes[0];
      setClassSection(firstMatch ? `${firstMatch.shortClass} · ${firstMatch.section}` : defaultSection);
    }
    setPeriod(5);
    setTime("12:30 - 01:15");
    setRoutineRoom("");
    setRoutineTeacherId(state.teachers[0]?.id || "");
    applyRoutineDeptSubjects(activeDept);
  };

  const handleStartEditRoutine = (r: RoutineSlot) => {
    setEditingRoutineId(r.id);
    setFormDept(sectionDeptMap.get(r.classSection) || "Science");
    setClassSection(r.classSection);
    setPeriod(r.period);
    setTime(r.time);
    setRoutineRoom(r.room || "");
    setRoutineTeacherId(r.teacherId || state.teachers.find((t) => t.fullName === r.teacherName)?.id || "");
    setSat(r.sat);
    setSun(r.sun);
    setMon(r.mon);
    setTue(r.tue);
    setWed(r.wed);
    setThu(r.thu || "—");
  };

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!time.trim()) {
      pushToast("error", "Time required", "Enter a valid class period time range.");
      return;
    }
    const existingSlot = editingRoutineId
      ? state.routineSlots.find((r) => r.id === editingRoutineId)
      : undefined;
    const pickedTeacher = state.teachers.find((t) => t.id === routineTeacherId);
    const payload = {
      classSection,
      period: Number(period) || 1,
      time: time.trim(),
      room: routineRoom.trim(),
      teacherId: pickedTeacher?.id || existingSlot?.teacherId || "",
      teacherName: pickedTeacher?.fullName || existingSlot?.teacherName || "",
      sat: sat.trim() || "—",
      sun: sun.trim() || "—",
      mon: mon.trim() || "—",
      tue: tue.trim() || "—",
      wed: wed.trim() || "—",
      thu: thu.trim() || "—",
    };
    if (editingRoutineId) {
      await updateRoutineSlot(editingRoutineId, payload);
      resetRoutineForm();
    } else {
      await addRoutineSlot(payload);
    }
  };

  const filteredRoutineSlots = useMemo(() => {
    return state.routineSlots
      .filter((r) => {
        const slotDept = sectionDeptMap.get(r.classSection) || "Science";
        if (routineDeptFilter !== "All" && slotDept !== routineDeptFilter) {
          return false;
        }
        if (routineSectionFilter !== "All" && r.classSection !== routineSectionFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) =>
        a.classSection === b.classSection
          ? a.period - b.period
          : a.classSection.localeCompare(b.classSection)
      );
  }, [state.routineSlots, routineDeptFilter, routineSectionFilter, sectionDeptMap]);

  const groupedRoutineSections = useMemo(() => {
    const groups = new Map<string, RoutineSlot[]>();
    for (const slot of filteredRoutineSlots) {
      const list = groups.get(slot.classSection) || [];
      list.push(slot);
      groups.set(slot.classSection, list);
    }
    return Array.from(groups.entries()).map(([clsLabel, slots]) => {
      const meta = parseClassSectionMeta(clsLabel, state.classes);
      return {
        clsLabel,
        year: meta.year,
        section: meta.section,
        department: sectionDeptMap.get(clsLabel) || meta.department,
        slots,
      };
    });
  }, [filteredRoutineSlots, state.classes, sectionDeptMap]);

  const examDeptSubjects = useMemo(
    () => getSubjectsForDepartment(state.departments, examFormDept),
    [state.departments, examFormDept]
  );

  const examFormClassesForDept = useMemo(() => {
    const matches = state.classes.filter((c) => (c.department || "Science") === examFormDept);
    return matches.length > 0 ? matches : state.classes;
  }, [state.classes, examFormDept]);

  const selectedExamBaseTitle =
    examTitleChoice === "__custom__" ? customExamTitle.trim() : examTitleChoice;
  const selectedExamYear = examYear.trim();
  const selectedExamFullTitle =
    selectedExamYear && selectedExamBaseTitle && !selectedExamBaseTitle.endsWith(selectedExamYear)
      ? `${selectedExamBaseTitle} ${selectedExamYear}`
      : selectedExamBaseTitle;

  const filteredExamSchedule = useMemo(() => {
    return state.examSchedule.filter((ex) => {
      const dept = sectionDeptMap.get(ex.classSection) || "Science";
      if (examFormDept && dept !== examFormDept) return false;
      if (examClass && ex.classSection !== examClass) return false;
      if (selectedExamBaseTitle && !matchesExamNameFilter(ex.examName, selectedExamBaseTitle)) {
        return false;
      }
      const rowYearMatch = ex.examName.match(/\b(20\d{2})$/);
      if (rowYearMatch && /^\d{4}$/.test(selectedExamYear) && rowYearMatch[1] !== selectedExamYear) {
        return false;
      }
      return true;
    });
  }, [state.examSchedule, examFormDept, examClass, selectedExamBaseTitle, selectedExamYear, sectionDeptMap]);

  const handleExamDeptChange = (nextDept: string) => {
    setExamFormDept(nextDept);
    const matchingClasses = state.classes.filter((c) => (c.department || "Science") === nextDept);
    if (matchingClasses.length > 0) {
      setExamClass(`${matchingClasses[0].shortClass} · ${matchingClasses[0].section}`);
    }
    const nextSubs = getSubjectsForDepartment(state.departments, nextDept);
    if (nextSubs.length > 0) {
      setExamSubject(nextSubs[0]);
      setExamCustomSubject("");
    }
  };

  const resetExamForm = () => {
    setEditingExamId(null);
    setExamCategory("main-exam");
    setExamTitleChoice("Mid-term Exam");
    setCustomExamTitle("");
    setExamYear("2026");
    const defaultDept = state.classes[0]?.department || "Science";
    setExamFormDept(defaultDept);
    const subs = getSubjectsForDepartment(state.departments, defaultDept);
    setExamSubject(subs[0] || "Biology");
    setExamCustomSubject("");
    const firstCls = state.classes.find((c) => (c.department || "Science") === defaultDept);
    setExamClass(firstCls ? `${firstCls.shortClass} · ${firstCls.section}` : defaultSection);
    setExamRoom("Hall-204");
    setExamStartTime("10:00 AM");
    setExamEndTime("1:00 PM");
    setExamTopic("");
    setExamInvigilator("");
    setExamMarks(100);
  };

  const handleStartEditExam = (ex: ExamScheduleItem) => {
    setEditingExamId(ex.id);
    const cat = ex.category === "class-exam" ? "class-exam" : "main-exam";
    setExamCategory(cat);
    const yearMatch = ex.examName.match(/\s+(20\d{2})$/);
    const parsedYear = yearMatch ? yearMatch[1] : (ex.isoDate?.slice(0, 4) || "2026");
    const baseName = yearMatch ? ex.examName.slice(0, yearMatch.index).trim() : ex.examName.trim();
    if ((ALL_EXAM_TITLES as readonly string[]).includes(baseName)) {
      setExamTitleChoice(baseName);
      setCustomExamTitle("");
    } else {
      setExamTitleChoice("__custom__");
      setCustomExamTitle(baseName);
    }
    setExamYear(parsedYear);
    const deptForSec = sectionDeptMap.get(ex.classSection) || "Science";
    setExamFormDept(deptForSec);
    const deptSubs = getSubjectsForDepartment(state.departments, deptForSec);
    if (deptSubs.includes(ex.subject)) {
      setExamSubject(ex.subject);
      setExamCustomSubject("");
    } else {
      setExamSubject("__custom__");
      setExamCustomSubject(ex.subject);
    }
    setExamClass(ex.classSection);
    setExamRoom(ex.room);
    setExamIsoDate(ex.isoDate);
    const parsedRange = parseExamTimeRange(ex.time, cat);
    setExamStartTime(parsedRange.start);
    setExamEndTime(parsedRange.end);
    setExamTopic(ex.topic || "");
    setExamInvigilator(ex.invigilator || "");
    setExamMarks(ex.totalMarks || (cat === "class-exam" ? 20 : 100));
  };

  const handleAddExam = async (e: React.FormEvent) => {
    e.preventDefault();
    const baseTitle = examTitleChoice === "__custom__" ? customExamTitle.trim() : examTitleChoice;
    const cleanYear = examYear.trim();
    const finalExamName = cleanYear && !baseTitle.endsWith(cleanYear)
      ? `${baseTitle} ${cleanYear}`
      : baseTitle;
    const finalSubject = examSubject === "__custom__" ? examCustomSubject.trim() : examSubject.trim();
    const combinedTime = examEndTime.trim()
      ? `${examStartTime.trim()} – ${examEndTime.trim()}`
      : examStartTime.trim();

    if (!baseTitle || !finalSubject || !examStartTime.trim()) {
      pushToast("error", "Incomplete details", "Provide exam title, subject, and time.");
      return;
    }
    const d = new Date(examIsoDate);
    const label = Number.isNaN(d.getTime())
      ? examIsoDate
      : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    const payload = {
      examName: finalExamName,
      category: examCategory,
      subject: finalSubject,
      classSection: examClass,
      room: examRoom.trim() || "Main Hall",
      isoDate: examIsoDate,
      date: label,
      time: combinedTime,
      topic: examTopic.trim() || undefined,
      invigilator: examInvigilator.trim(),
      totalMarks: Number(examMarks) > 0 ? Number(examMarks) : undefined,
    };
    if (editingExamId) {
      await updateExamSchedule(editingExamId, payload);
      resetExamForm();
    } else {
      await addExamSchedule(payload);
      setExamTopic("");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="index-tab">Timetable & Examination</div>
        <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
          Class Routine & Exam Schedule
        </h1>
      </div>

      {/* Weekly 6-Day Class Routine (Sat - Thu) */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="w-4.5 h-4.5 text-[#B8892B]" />
            {editingRoutineId ? "Edit Weekly Class Period" : "Weekly Class Period Routine (Sat – Thu)"}
          </CardTitle>
          <Button
            size="sm"
            variant="gold"
            onClick={() =>
              setPrintDoc({
                type: "routine",
                routineKind: "class",
                title: "Weekly Class Routine (Sat – Thu)",
                sections: groupedRoutineSections.map((grp) => ({
                  year: grp.year,
                  section: grp.section,
                  department: grp.department,
                  columns: ["Period", "Time", "Teacher", "Sat", "Sun", "Mon", "Tue", "Wed", "Thu"],
                  rows: grp.slots.map((r) => [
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
          {/* Department & Section Filter Pills */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setRoutineDeptFilter("All");
                  setRoutineSectionFilter("All");
                }}
                className={`px-3 py-1 rounded-[4px] text-[12px] font-semibold border cursor-pointer transition-colors ${
                  routineDeptFilter === "All"
                    ? "bg-[#16233F] text-white border-[#16233F] dark:bg-[#C99B3B] dark:text-[#16233F] dark:border-[#C99B3B]"
                    : "bg-white dark:bg-[#0E1729] text-[#5B6478] dark:text-[#CBD5E1] border-[#DFD8C6] dark:border-[#253452] hover:border-[#B8892B]"
                }`}
              >
                All Departments ({state.routineSlots.length})
              </button>
              {departmentOptions.map((dept) => {
                const count = state.routineSlots.filter(
                  (r) => (sectionDeptMap.get(r.classSection) || "Science") === dept
                ).length;
                return (
                  <button
                    key={dept}
                    type="button"
                    onClick={() => {
                      setRoutineDeptFilter(dept);
                      setRoutineSectionFilter("All");
                      if (!editingRoutineId) {
                        setFormDept(dept);
                        const firstCls = state.classes.find((c) => (c.department || "Science") === dept);
                        if (firstCls) {
                          setClassSection(`${firstCls.shortClass} · ${firstCls.section}`);
                        }
                        applyRoutineDeptSubjects(dept);
                      }
                    }}
                    className={`px-3 py-1 rounded-[4px] text-[12px] font-semibold border cursor-pointer transition-colors ${
                      routineDeptFilter === dept
                        ? "bg-[#16233F] text-white border-[#16233F] dark:bg-[#C99B3B] dark:text-[#16233F] dark:border-[#C99B3B]"
                        : "bg-white dark:bg-[#0E1729] text-[#5B6478] dark:text-[#CBD5E1] border-[#DFD8C6] dark:border-[#253452] hover:border-[#B8892B]"
                    }`}
                  >
                    {dept} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRoutineSectionFilter("All")}
                className={`px-3 py-1 rounded-[4px] text-[12px] font-semibold border cursor-pointer transition-colors ${
                  routineSectionFilter === "All"
                    ? "bg-[#B8892B] text-white border-[#B8892B]"
                    : "bg-white dark:bg-[#0E1729] text-[#5B6478] dark:text-[#CBD5E1] border-[#DFD8C6] dark:border-[#253452] hover:border-[#B8892B]"
                }`}
              >
                All Sections
              </button>
              {sectionLabels.map((sec) => {
                const count = state.routineSlots.filter((r) => r.classSection === sec).length;
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      setRoutineSectionFilter(sec);
                      if (!editingRoutineId) {
                        setFormDept(sectionDeptMap.get(sec) || "Science");
                        setClassSection(sec);
                        setPeriod(count + 1);
                      }
                    }}
                    className={`px-3 py-1 rounded-[4px] text-[12px] font-semibold border cursor-pointer transition-colors ${
                      routineSectionFilter === sec
                        ? "bg-[#B8892B] text-white border-[#B8892B]"
                        : "bg-white dark:bg-[#0E1729] text-[#5B6478] dark:text-[#CBD5E1] border-[#DFD8C6] dark:border-[#253452] hover:border-[#B8892B]"
                    }`}
                  >
                    {sec} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={handleAddSlot}
            className="p-3.5 rounded-[4px] border border-[#E2DBC8] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729] space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <div>
                <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Department
                </label>
                <select
                  value={formDept}
                  onChange={(e) => {
                    const nextDept = e.target.value;
                    setFormDept(nextDept);
                    const firstCls = state.classes.find((c) => (c.department || "Science") === nextDept);
                    if (firstCls) {
                      setClassSection(`${firstCls.shortClass} · ${firstCls.section}`);
                    }
                    applyRoutineDeptSubjects(nextDept);
                  }}
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13px]"
                >
                  {departmentOptions.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Class & Section
                </label>
                <select
                  value={classSection}
                  onChange={(e) => {
                    const nextSec = e.target.value;
                    setClassSection(nextSec);
                    const secDept = sectionDeptMap.get(nextSec);
                    if (secDept && secDept !== formDept) {
                      setFormDept(secDept);
                      applyRoutineDeptSubjects(secDept);
                    }
                  }}
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13px]"
                >
                  {formClassesForDept.map((c) => {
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
                <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Period No
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={period}
                  onChange={(e) => setPeriod(Number(e.target.value))}
                  placeholder="Period"
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] font-mono text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Time Slot
                </label>
                <input
                  type="text"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  placeholder="e.g. 12:30 - 01:15"
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] font-mono text-[12.5px]"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Teacher
                </label>
                <select
                  value={routineTeacherId}
                  onChange={(e) => setRoutineTeacherId(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13px]"
                >
                  <option value="">Select Teacher</option>
                  {state.teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end gap-1.5">
                <Button type="submit" variant="gold" className="flex-1">
                  <Plus className="w-4 h-4" />
                  {editingRoutineId ? "Update Slot" : "Add Period"}
                </Button>
                {editingRoutineId && (
                  <Button type="button" size="sm" variant="ghost" className="h-[38px]" onClick={resetRoutineForm}>
                    <X className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              <div>
                <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Room (Optional)
                </label>
                <input
                  type="text"
                  value={routineRoom}
                  onChange={(e) => setRoutineRoom(e.target.value)}
                  placeholder="Room 204"
                  className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13px]"
                />
              </div>
              {(
                [
                  { label: "Saturday", value: sat, setter: setSat },
                  { label: "Sunday", value: sun, setter: setSun },
                  { label: "Monday", value: mon, setter: setMon },
                  { label: "Tuesday", value: tue, setter: setTue },
                  { label: "Wednesday", value: wed, setter: setWed },
                  { label: "Thursday", value: thu, setter: setThu },
                ] as const
              ).map(({ label, value, setter }) => {
                const options = Array.from(
                  new Set([...routineDeptSubjects, ...(value && value !== "—" ? [value] : []), "—"])
                );
                return (
                  <div key={label}>
                    <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                      {label}
                    </label>
                    <select
                      value={value}
                      onChange={(e) => setter(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13px]"
                    >
                      {options.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </form>

          {groupedRoutineSections.length === 0 ? (
            <div className="p-4 rounded-[4px] border border-dashed border-[#DFD8C6] dark:border-[#253452] text-[13px] text-center text-[#5B6478] dark:text-[#94A3B8]">
              No periods scheduled for this department/section yet. Use the form above to add a period slot.
            </div>
          ) : (
            <div className="space-y-4">
              {groupedRoutineSections.map((grp) => (
                <div key={grp.clsLabel} className="space-y-2">
                  <div className="px-3 py-1.5 rounded-[4px] bg-[#FAF8F3] dark:bg-[#0E1729] border border-[#E2DBC8] dark:border-[#253452] text-[12px] sm:text-[13px] text-[#16233F] dark:text-[#E2E8F0]">
                    <span className="font-bold">Year:</span> {grp.year}
                    <span className="mx-2 text-[#94A3B8]">·</span>
                    <span className="font-bold">Section:</span> {grp.section}
                    <span className="mx-2 text-[#94A3B8]">·</span>
                    <span className="font-bold text-[#B8892B]">Department:</span> {grp.department}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[11.5px] sm:text-[12.5px]">
                      <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[11px] sm:text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                        <tr>
                          <th className="py-1.5 pr-2">Period</th>
                          <th className="py-1.5 pr-2">Time</th>
                          <th className="py-1.5 pr-2">Teacher</th>
                          <th className="py-1.5 pr-2">Sat</th>
                          <th className="py-1.5 pr-2">Sun</th>
                          <th className="py-1.5 pr-2">Mon</th>
                          <th className="py-1.5 pr-2">Tue</th>
                          <th className="py-1.5 pr-2">Wed</th>
                          <th className="py-1.5 pr-2">Thu</th>
                          <th className="py-1.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                        {grp.slots.map((r) => (
                          <tr key={r.id} className="hover:bg-[#FAF8F3]/80 dark:hover:bg-[#131F36] transition-colors">
                            <td className="py-1.5 pr-2 whitespace-nowrap">
                              <span className="px-1.5 py-0.5 rounded-[3px] bg-[#16233F] text-[#E9CE8E] font-mono text-[11px] font-bold">
                                P{r.period}
                              </span>
                            </td>
                            <td className="py-1.5 pr-2 whitespace-nowrap font-mono text-[11.5px] text-[#475569] dark:text-[#CBD5E1]">
                              {r.time}
                            </td>
                            <td className="py-1.5 pr-2 whitespace-nowrap font-medium text-[#16233F] dark:text-[#E2E8F0]">
                              {r.teacherName || "—"}
                            </td>
                            <td className="py-1.5 pr-2 whitespace-nowrap"><span className={getSubjectChipClass(r.sat)}>{r.sat}</span></td>
                            <td className="py-1.5 pr-2 whitespace-nowrap"><span className={getSubjectChipClass(r.sun)}>{r.sun}</span></td>
                            <td className="py-1.5 pr-2 whitespace-nowrap"><span className={getSubjectChipClass(r.mon)}>{r.mon}</span></td>
                            <td className="py-1.5 pr-2 whitespace-nowrap"><span className={getSubjectChipClass(r.tue)}>{r.tue}</span></td>
                            <td className="py-1.5 pr-2 whitespace-nowrap"><span className={getSubjectChipClass(r.wed)}>{r.wed}</span></td>
                            <td className="py-1.5 pr-2 whitespace-nowrap"><span className={getSubjectChipClass(r.thu || "—")}>{r.thu || "—"}</span></td>
                            <td className="py-1.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-0.5">
                                <Tooltip label="Edit routine slot" side="top" align="right">
                                  <button
                                    type="button"
                                    onClick={() => handleStartEditRoutine(r)}
                                    aria-label="Edit routine slot"
                                    className="p-1 rounded-[4px] text-[#8C95A8] hover:text-[#16233F] dark:hover:text-[#F1F5F9] hover:bg-[#ECE7D9]/60 dark:hover:bg-[#1E2C47] cursor-pointer transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                </Tooltip>
                                <Tooltip label="Delete routine slot" side="top" align="right">
                                  <button
                                    type="button"
                                    onClick={() => setDeleteRoutineId(r.id)}
                                    aria-label="Delete routine slot"
                                    className="p-1 rounded-[4px] text-[#8C95A8] hover:text-[#A6402A] hover:bg-[#FBEAE6]/60 dark:hover:bg-[#2F1512] cursor-pointer transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </Tooltip>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Teacher-Wise Class & Period Allocation Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCheck className="w-4.5 h-4.5 text-[#B8892B]" />
            Teacher-Wise Class & Period Schedule
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {state.teachers.map((t) => {
              const teacherSlots = state.routineSlots
                .filter((r) => r.teacherId === t.id)
                .sort((a, b) => a.period - b.period);
              return (
                <div
                  key={t.id}
                  className="p-3 rounded-[4px] border border-[#E2DBC8] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-[14px] text-[#16233F] dark:text-[#F1F5F9]">
                        {t.fullName}
                      </div>
                      <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">
                        {t.department} · {t.subject}
                      </div>
                    </div>
                    <StatusTag tone={teacherSlots.length > 0 ? "gold" : "slate"}>
                      {teacherSlots.length} period{teacherSlots.length === 1 ? "" : "s"}
                    </StatusTag>
                  </div>
                  {teacherSlots.length === 0 ? (
                    <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">No periods assigned yet.</div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {teacherSlots.map((slot) => (
                        <div
                          key={slot.id}
                          className="inline-flex items-center gap-1.5 text-[12.5px] px-2.5 py-1 rounded-[3px] bg-white dark:bg-[#111B2E] border border-[#ECE7D9] dark:border-[#1E2C47]"
                        >
                          <span className="px-1.5 py-0.5 rounded-[3px] bg-[#16233F] text-[#E9CE8E] font-mono text-[11px] font-bold">
                            P{slot.period}
                          </span>
                          <span className="font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                            {slot.classSection}
                          </span>
                          <span className="font-mono text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                            {slot.time}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Exam Routine */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Exam Routine ({filteredExamSchedule.length})</CardTitle>
            <div className="text-[12.5px] font-semibold text-[#B8892B] mt-0.5">
              Department: {examFormDept} · Section: {examClass}
            </div>
          </div>
          <Button
            size="sm"
            variant="gold"
            onClick={() =>
              setPrintDoc({
                type: "routine",
                routineKind: "exam",
                title: "Exam Routine",
                examName: selectedExamFullTitle || selectedExamBaseTitle || "Exam Routine",
                department: examFormDept,
                section: examClass,
                columns: ["Sl", "Subject", "Date", "Time", "Room"],
                rows: filteredExamSchedule.map((ex, idx) => [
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
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleAddExam} className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <div>
                <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Exam Category
                </label>
                <select
                  value={examCategory}
                  onChange={(e) => {
                    const cat = e.target.value as "main-exam" | "class-exam";
                    setExamCategory(cat);
                    if (!editingExamId) {
                      setExamTitleChoice(cat === "class-exam" ? "Class Test (CT)" : "Mid-term Exam");
                      setCustomExamTitle("");
                      setExamMarks(cat === "class-exam" ? 20 : 100);
                      setExamStartTime(cat === "class-exam" ? "9:00 AM" : "10:00 AM");
                      setExamEndTime(cat === "class-exam" ? "9:40 AM" : "1:00 PM");
                    }
                  }}
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                >
                  <option value="main-exam">College / Board Exam</option>
                  <option value="class-exam">Class Test / Viva</option>
                </select>
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Exam Title
                </label>
                <select
                  value={examTitleChoice}
                  onChange={(e) => setExamTitleChoice(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                >
                  <optgroup label="College & Board Exams">
                    {MAIN_EXAM_TITLES.map((title) => (
                      <option key={title} value={title}>
                        {title}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Class Tests & Assessments">
                    {CLASS_EXAM_TITLES.map((title) => (
                      <option key={title} value={title}>
                        {title}
                      </option>
                    ))}
                  </optgroup>
                  <option value="__custom__">Custom Exam Name...</option>
                </select>
                {examTitleChoice === "__custom__" && (
                  <input
                    type="text"
                    value={customExamTitle}
                    onChange={(e) => setCustomExamTitle(e.target.value)}
                    placeholder="Enter custom exam name"
                    className="mt-1.5 w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  />
                )}
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Year
                </label>
                <input
                  type="text"
                  value={examYear}
                  onChange={(e) => setExamYear(e.target.value)}
                  placeholder="e.g. 2026"
                  maxLength={9}
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Department
                </label>
                <select
                  value={examFormDept}
                  onChange={(e) => handleExamDeptChange(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                >
                  {departmentOptions.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Class & Section
                </label>
                <select
                  value={examClass}
                  onChange={(e) => {
                    const nextSec = e.target.value;
                    setExamClass(nextSec);
                    const secDept = sectionDeptMap.get(nextSec);
                    if (secDept && secDept !== examFormDept) {
                      setExamFormDept(secDept);
                      const nextSubs = getSubjectsForDepartment(state.departments, secDept);
                      if (nextSubs.length > 0 && examSubject !== "__custom__") {
                        setExamSubject(nextSubs[0]);
                      }
                    }
                  }}
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                >
                  {examFormClassesForDept.map((c) => {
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
                <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Subject ({examFormDept})
                </label>
                <select
                  value={examSubject}
                  onChange={(e) => setExamSubject(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                >
                  {examDeptSubjects.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                  <option value="__custom__">Other Subject...</option>
                </select>
                {examSubject === "__custom__" && (
                  <input
                    type="text"
                    value={examCustomSubject}
                    onChange={(e) => setExamCustomSubject(e.target.value)}
                    placeholder="Enter subject name"
                    className="mt-1.5 w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <div>
                <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Exam Date
                </label>
                <input
                  type="date"
                  value={examIsoDate}
                  onChange={(e) => setExamIsoDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Start Time
                </label>
                <input
                  type="text"
                  value={examStartTime}
                  onChange={(e) => setExamStartTime(e.target.value)}
                  placeholder="10:00 AM"
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  End Time
                </label>
                <input
                  type="text"
                  value={examEndTime}
                  onChange={(e) => setExamEndTime(e.target.value)}
                  placeholder="1:00 PM"
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Exam Hall / Room
                </label>
                <input
                  value={examRoom}
                  onChange={(e) => setExamRoom(e.target.value)}
                  placeholder="Hall-204"
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Guard / Invigilator
                </label>
                <select
                  value={examInvigilator}
                  onChange={(e) => setExamInvigilator(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                >
                  <option value="">Unassigned</option>
                  {state.teachers.map((t) => (
                    <option key={t.id} value={t.fullName}>
                      {t.fullName} ({t.department})
                    </option>
                  ))}
                  {examInvigilator &&
                    !state.teachers.some((t) => t.fullName === examInvigilator) && (
                      <option value={examInvigilator}>{examInvigilator}</option>
                    )}
                </select>
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Topic (Optional)
                </label>
                <input
                  value={examTopic}
                  onChange={(e) => setExamTopic(e.target.value)}
                  placeholder="e.g. Chapter 3-4"
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                />
              </div>
              <div className="flex items-end gap-1.5 sm:col-span-2 lg:col-span-6 justify-end">
                <Button type="submit" size="sm" variant="gold" className="h-[38px] px-6">
                  <Plus className="w-4 h-4" />
                  {editingExamId ? "Update" : "Schedule"}
                </Button>
                {editingExamId && (
                  <Button type="button" size="sm" variant="ghost" className="h-[38px]" onClick={resetExamForm}>
                    <X className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11.5px] sm:text-[12.5px]">
              <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[11px] sm:text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                <tr>
                  <th className="py-1.5 pr-2">Sl</th>
                  <th className="py-1.5 pr-2">Subject</th>
                  <th className="py-1.5 pr-2">Date</th>
                  <th className="py-1.5 pr-2">Time</th>
                  <th className="py-1.5 pr-2">Room</th>
                  <th className="py-1.5 pr-2">Guard / Invigilator</th>
                  <th className="py-1.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                {filteredExamSchedule.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-[#5B6478] dark:text-[#94A3B8]">
                      No papers scheduled yet for {selectedExamFullTitle || "this exam"} ({examFormDept} · {examClass}).
                    </td>
                  </tr>
                ) : (
                  filteredExamSchedule.map((ex, idx) => (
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
                      <td className="py-2 pr-2 whitespace-nowrap text-[12px] text-[#475569] dark:text-[#CBD5E1]">
                        {ex.invigilator || "Unassigned"}
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <Tooltip label="Edit exam schedule" side="top" align="right">
                            <button
                              type="button"
                              onClick={() => handleStartEditExam(ex)}
                              aria-label="Edit exam schedule"
                              className="p-1 rounded-[4px] text-[#8C95A8] hover:text-[#16233F] dark:hover:text-[#F1F5F9] hover:bg-[#ECE7D9]/60 dark:hover:bg-[#1E2C47] cursor-pointer transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </Tooltip>
                          <Tooltip label="Delete exam schedule" side="top" align="right">
                            <button
                              type="button"
                              onClick={() => setDeleteExamId(ex.id)}
                              aria-label="Delete exam schedule"
                              className="p-1 rounded-[4px] text-[#8C95A8] hover:text-[#A6402A] hover:bg-[#FBEAE6]/60 dark:hover:bg-[#2F1512] cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </Tooltip>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {!isSuperAdmin && (() => {
        const filteredCalEvents = state.calendarEvents.filter(
          (ev) => calFilterType === "All" || ev.eventType === calFilterType
        );
        const monthFirst = new Date(calMonthCursor.year, calMonthCursor.month, 1);
        const monthLabel = monthFirst.toLocaleDateString("en-US", { month: "long", year: "numeric" });
        const startWeekday = monthFirst.getDay();
        const daysInMonth = new Date(calMonthCursor.year, calMonthCursor.month + 1, 0).getDate();
        const cells: Array<number | null> = [
          ...Array.from({ length: startWeekday }, () => null),
          ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
        ];
        while (cells.length % 7 !== 0) cells.push(null);

        const toIso = (day: number) =>
          `${calMonthCursor.year}-${String(calMonthCursor.month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

        const eventsForDay = (iso: string) =>
          filteredCalEvents.filter((ev) => {
            const end = ev.endDate || ev.startDate;
            return iso >= ev.startDate && iso <= end;
          });

        const selectedDayEvents = selectedCalDate ? eventsForDay(selectedCalDate) : [];

        const resetCalForm = () => {
          setEditingCalId(null);
          setCalTitle("");
          setCalType("Holiday");
          setCalEndDate("");
          setCalDept("All");
          setCalSection("All");
          setCalDesc("");
        };

        const startEditCal = (ev: AcademicCalendarEvent) => {
          setEditingCalId(ev.id);
          setCalTitle(ev.title);
          setCalType(ev.eventType);
          setCalStartDate(ev.startDate);
          setCalEndDate(ev.endDate || "");
          setCalDept(ev.department || "All");
          setCalSection(ev.classSection || "All");
          setCalDesc(ev.description || "");
          if (/^\d{4}-\d{2}/.test(ev.startDate)) {
            setCalMonthCursor({
              year: Number(ev.startDate.slice(0, 4)),
              month: Number(ev.startDate.slice(5, 7)) - 1,
            });
            setSelectedCalDate(ev.startDate);
          }
        };

        return (
          <Card>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <CalendarDays className="w-4.5 h-4.5 text-[#B8892B]" />
                  Academic & Holiday Calendar ({state.calendarEvents.length})
                </CardTitle>
                <p className="text-[12.5px] text-[#5B6478] dark:text-[#CBD5E1] mt-1">
                  Manage college holidays, exam windows, and campus events across Admin, Teacher, and Student calendars.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCalViewMode("calendar")}
                  className={`px-3 py-1.5 rounded-[4px] text-[12px] font-semibold border cursor-pointer transition-colors ${
                    calViewMode === "calendar"
                      ? "bg-[#16233F] text-white border-[#16233F] dark:bg-[#C99B3B] dark:text-[#16233F]"
                      : "bg-white dark:bg-[#0E1729] text-[#5B6478] dark:text-[#CBD5E1] border-[#DFD8C6] dark:border-[#253452]"
                  }`}
                >
                  Month Grid
                </button>
                <button
                  type="button"
                  onClick={() => setCalViewMode("list")}
                  className={`px-3 py-1.5 rounded-[4px] text-[12px] font-semibold border cursor-pointer transition-colors ${
                    calViewMode === "list"
                      ? "bg-[#16233F] text-white border-[#16233F] dark:bg-[#C99B3B] dark:text-[#16233F]"
                      : "bg-white dark:bg-[#0E1729] text-[#5B6478] dark:text-[#CBD5E1] border-[#DFD8C6] dark:border-[#253452]"
                  }`}
                >
                  Schedule List
                </button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Add / Edit Event Form */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!calTitle.trim() || !calStartDate) {
                    pushToast("error", "Title and start date required");
                    return;
                  }
                  if (calEndDate && calEndDate < calStartDate) {
                    pushToast("error", "Invalid date range", "End date cannot be earlier than start date.");
                    return;
                  }
                  const payload = {
                    title: calTitle.trim(),
                    eventType: calType,
                    startDate: calStartDate,
                    endDate: calEndDate || undefined,
                    department: calDept === "All" ? undefined : calDept,
                    classSection: calSection === "All" ? undefined : calSection,
                    description: calDesc.trim() || undefined,
                  };
                  if (editingCalId) {
                    await updateCalendarEvent(editingCalId, payload);
                    resetCalForm();
                  } else {
                    await addCalendarEvent(payload);
                    setCalTitle("");
                    setCalEndDate("");
                    setCalSection("All");
                    setCalDesc("");
                  }
                  if (/^\d{4}-\d{2}/.test(calStartDate)) {
                    setCalMonthCursor({
                      year: Number(calStartDate.slice(0, 4)),
                      month: Number(calStartDate.slice(5, 7)) - 1,
                    });
                    setSelectedCalDate(calStartDate);
                  }
                }}
                className="p-3.5 rounded-[4px] border border-[#E2DBC8] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729] space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                  <div className="lg:col-span-2">
                    <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                      Event / Holiday Title
                    </label>
                    <input
                      type="text"
                      value={calTitle}
                      onChange={(e) => setCalTitle(e.target.value)}
                      placeholder="e.g. Victory Day Holiday or Annual Science Fair"
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                      Category
                    </label>
                    <select
                      value={calType}
                      onChange={(e) => setCalType(e.target.value as AcademicCalendarEvent["eventType"])}
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13px]"
                    >
                      <option value="Holiday">Holiday</option>
                      <option value="Exam Window">Exam Window</option>
                      <option value="Academic Event">Academic Event</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={calStartDate}
                      onChange={(e) => setCalStartDate(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] font-mono text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                      End Date (Optional)
                    </label>
                    <input
                      type="date"
                      value={calEndDate}
                      onChange={(e) => setCalEndDate(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] font-mono text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                      Department
                    </label>
                    <select
                      value={calDept}
                      onChange={(e) => setCalDept(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13px]"
                    >
                      <option value="All">All Departments</option>
                      {state.departments.map((d) => (
                        <option key={d.id} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
                  <div>
                    <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                      Class / Section
                    </label>
                    <select
                      value={calSection}
                      onChange={(e) => setCalSection(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13px]"
                    >
                      <option value="All">All Sections</option>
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
                  <div className="lg:col-span-4">
                    <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                      Event Notes / Details (Optional)
                    </label>
                    <input
                      type="text"
                      value={calDesc}
                      onChange={(e) => setCalDesc(e.target.value)}
                      placeholder="e.g. Campus offices closed or annual departmental showcase details"
                      className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[13px]"
                    />
                  </div>
                  <div className="flex gap-1.5">
                    <Button type="submit" size="sm" variant="gold" className="h-[38px] flex-1">
                      <Plus className="w-3.5 h-3.5" />
                      {editingCalId ? "Update" : "Add Event"}
                    </Button>
                    {editingCalId && (
                      <Button type="button" size="sm" variant="ghost" className="h-[38px]" onClick={resetCalForm}>
                        <X className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </form>

              {/* Category Filter Chips + Month Navigation */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(["All", "Holiday", "Exam Window", "Academic Event"] as const).map((cat) => {
                    const count =
                      cat === "All"
                        ? state.calendarEvents.length
                        : state.calendarEvents.filter((e) => e.eventType === cat).length;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCalFilterType(cat)}
                        className={`px-3 py-1 rounded-[4px] text-[12px] font-semibold border cursor-pointer transition-colors ${
                          calFilterType === cat
                            ? "bg-[#16233F] text-white border-[#16233F] dark:bg-[#C99B3B] dark:text-[#16233F] dark:border-[#C99B3B]"
                            : "bg-white dark:bg-[#0E1729] text-[#5B6478] dark:text-[#CBD5E1] border-[#DFD8C6] dark:border-[#253452] hover:border-[#B8892B]"
                        }`}
                      >
                        {cat} ({count})
                      </button>
                    );
                  })}
                </div>

                {calViewMode === "calendar" && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setCalMonthCursor((prev) =>
                          prev.month === 0
                            ? { year: prev.year - 1, month: 11 }
                            : { year: prev.year, month: prev.month - 1 }
                        )
                      }
                      aria-label="Previous month"
                      className="p-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] hover:border-[#B8892B] cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const today = new Date();
                        setCalMonthCursor({ year: today.getFullYear(), month: today.getMonth() });
                        const iso = today.toISOString().slice(0, 10);
                        setSelectedCalDate(iso);
                        if (!editingCalId) setCalStartDate(iso);
                      }}
                      className="px-2.5 py-1 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12px] font-semibold hover:border-[#B8892B] cursor-pointer"
                    >
                      Today
                    </button>
                    <span className="font-display font-bold text-[14.5px] min-w-[140px] text-center text-[#16233F] dark:text-[#F1F5F9]">
                      {monthLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCalMonthCursor((prev) =>
                          prev.month === 11
                            ? { year: prev.year + 1, month: 0 }
                            : { year: prev.year, month: prev.month + 1 }
                        )
                      }
                      aria-label="Next month"
                      className="p-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] hover:border-[#B8892B] cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {calViewMode === "calendar" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-7 gap-1 text-center text-[11.5px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                      <div key={d} className="py-1.5 bg-[#FAF8F3] dark:bg-[#0E1729] rounded-[3px] border border-[#ECE7D9] dark:border-[#1E2C47]">
                        {d}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {cells.map((day, idx) => {
                      if (!day) {
                        return (
                          <div
                            key={`empty-${idx}`}
                            className="min-h-[76px] rounded-[4px] bg-[#FAF8F3]/40 dark:bg-[#0B1220]/40 border border-transparent"
                          />
                        );
                      }
                      const iso = toIso(day);
                      const dayEvents = eventsForDay(iso);
                      const isSelected = selectedCalDate === iso;
                      const isToday = iso === new Date().toISOString().slice(0, 10);
                      return (
                        <button
                          key={iso}
                          type="button"
                          onClick={() => {
                            setSelectedCalDate(iso);
                            if (!editingCalId) setCalStartDate(iso);
                          }}
                          className={`min-h-[76px] p-1.5 rounded-[4px] border text-left flex flex-col gap-1 transition-colors cursor-pointer ${
                            isSelected
                              ? "border-[#B8892B] bg-[#FAF2DE]/70 dark:bg-[#2B2210]/50"
                              : isToday
                                ? "border-[#16233F]/50 bg-[#EFF6FF]/40 dark:bg-[#172554]/30"
                                : "border-[#ECE7D9] dark:border-[#1E2C47] bg-white dark:bg-[#0E1729] hover:border-[#B8892B]/60"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={`font-mono text-[12px] font-bold ${
                                isSelected || isToday
                                  ? "text-[#16233F] dark:text-[#E9CE8E]"
                                  : "text-[#475569] dark:text-[#CBD5E1]"
                              }`}
                            >
                              {day}
                            </span>
                            {dayEvents.length > 0 && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#B8892B]" />
                            )}
                          </div>
                          <div className="space-y-0.5 overflow-hidden">
                            {dayEvents.slice(0, 2).map((ev) => (
                              <div
                                key={ev.id}
                                className={`px-1.5 py-0.5 rounded-[2px] text-[10.5px] font-semibold truncate ${
                                  ev.eventType === "Holiday"
                                    ? "bg-[#FEE2E2] text-[#991B1B] dark:bg-[#450A0A] dark:text-[#FCA5A5]"
                                    : ev.eventType === "Exam Window"
                                      ? "bg-[#E0E7FF] text-[#1E3A8A] dark:bg-[#1E1B4B] dark:text-[#A5B4FC]"
                                      : "bg-[#DCFCE7] text-[#166534] dark:bg-[#052E16] dark:text-[#86EFAC]"
                                }`}
                              >
                                {ev.title}
                              </div>
                            ))}
                            {dayEvents.length > 2 && (
                              <div className="text-[10px] font-semibold text-[#5B6478] dark:text-[#94A3B8]">
                                +{dayEvents.length - 2} more
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Date Events Inspector */}
                  <div className="p-3 rounded-[4px] border border-[#E2DBC8] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-bold text-[#16233F] dark:text-[#F1F5F9]">
                        Selected Date: <span className="font-mono text-[#B8892B]">{selectedCalDate}</span>
                      </span>
                      <span className="text-[12px] text-[#5B6478] dark:text-[#94A3B8]">
                        Click any date to set Start Date or inspect scheduled events
                      </span>
                    </div>
                    {selectedDayEvents.length === 0 ? (
                      <div className="text-[12.5px] text-[#5B6478] dark:text-[#94A3B8]">
                        No holidays or events scheduled on {selectedCalDate}. Use the form above to add one for this date.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {selectedDayEvents.map((ev) => (
                          <div
                            key={ev.id}
                            className="p-2.5 rounded-[4px] bg-white dark:bg-[#111B2E] border border-[#ECE7D9] dark:border-[#1E2C47] flex flex-wrap items-center justify-between gap-2"
                          >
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
                              <span className="font-semibold text-[13.5px]">{ev.title}</span>
                              {ev.description && (
                                <span className="text-[12px] text-[#5B6478] dark:text-[#94A3B8]">
                                  — {ev.description}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => startEditCal(ev)}
                                aria-label={`Edit ${ev.title}`}
                                className="p-1.5 rounded-[4px] text-[#8C95A8] hover:text-[#16233F] dark:hover:text-[#F1F5F9] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteCalendarEvent(ev.id)}
                                aria-label={`Delete ${ev.title}`}
                                className="p-1.5 rounded-[4px] text-[#8C95A8] hover:text-[#A6402A] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {calViewMode === "list" && (
                <div className="space-y-2">
                  {filteredCalEvents.map((ev) => (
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
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[12px] text-[#5B6478] dark:text-[#94A3B8]">
                          {ev.startDate}
                          {ev.endDate ? ` → ${ev.endDate}` : ""}
                        </span>
                        <Tooltip label="Edit event" side="top" align="right">
                          <button
                            type="button"
                            onClick={() => startEditCal(ev)}
                            aria-label={`Edit ${ev.title}`}
                            className="p-1.5 rounded-[4px] text-[#8C95A8] hover:text-[#16233F] dark:hover:text-[#F1F5F9] cursor-pointer transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        </Tooltip>
                        <Tooltip label="Delete event" side="top" align="right">
                          <button
                            type="button"
                            onClick={() => deleteCalendarEvent(ev.id)}
                            aria-label={`Delete ${ev.title}`}
                            className="p-1.5 rounded-[4px] text-[#8C95A8] hover:text-[#A6402A] hover:bg-[#FBEAE6]/60 dark:hover:bg-[#2F1512] cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </Tooltip>
                      </div>
                    </div>
                  ))}
                  {filteredCalEvents.length === 0 && (
                    <div className="p-4 rounded-[4px] border border-dashed border-[#DFD8C6] dark:border-[#253452] text-[13px] text-center text-[#5B6478] dark:text-[#94A3B8]">
                      No calendar events found in this category. Add a holiday, exam window, or academic event above.
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })()}

      <ConfirmDialog
        open={Boolean(deleteRoutineId)}
        onClose={() => setDeleteRoutineId(null)}
        onConfirm={async () => {
          if (deleteRoutineId) await deleteRoutineSlot(deleteRoutineId);
        }}
        title="Delete Routine Period"
        message="Remove this weekly period slot from the class timetable? Teachers and students will immediately see the updated schedule."
        confirmLabel="Delete Slot"
        tone="danger"
      />

      <ConfirmDialog
        open={Boolean(deleteExamId)}
        onClose={() => setDeleteExamId(null)}
        onConfirm={async () => {
          if (deleteExamId) await deleteExamSchedule(deleteExamId);
        }}
        title="Delete Exam Schedule"
        message="Remove this scheduled exam from the exam calendar?"
        confirmLabel="Delete Exam"
        tone="danger"
      />

      <PrintDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}

