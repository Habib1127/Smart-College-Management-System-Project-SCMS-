import React, { useEffect, useMemo, useState } from "react";
import {
  BadgePercent,
  Banknote,
  BellRing,
  CheckCircle2,
  FileSpreadsheet,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import { formatBDT } from "@/src/lib/utils";
import type { PaymentMethod, SalaryRecord } from "@/src/types/cms";
import { Button } from "@/src/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/src/components/ui/Card";
import { StatusTag } from "@/src/components/ui/Badge";
import { PrintDocumentModal, type PrintableDoc } from "@/src/components/shared/PrintDocumentModal";

/**
 * AdminAccountsFinanceView
 * ------------------------
 * Dedicated Accounts Office workspace for:
 * 1. Salary Management (Teachers & Non-Teaching Staff payroll, pay disbursement, printable payslip)
 * 2. Income–Expense Ledger & Consolidated Financial Reports
 */
export function AdminAccountsFinanceView({
  initialTab = "salary",
}: {
  initialTab?: "salary" | "reports" | "clearance";
}) {
  const {
    state,
    currentUser,
    addSalaryRecord,
    generateMonthlySalaries,
    paySalaryRecord,
    deleteSalaryRecord,
    addFinanceEntry,
    deleteFinanceEntry,
    waiveFeeDue,
    deleteFeeDue,
    sendFeeReminder,
  } = useCms();

  const [tab, setTab] = useState<"salary" | "reports" | "clearance">(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [printDoc, setPrintDoc] = useState<PrintableDoc | null>(null);

  // Defaulters, Waivers & Clearance state
  const [clearanceClassFilter, setClearanceClassFilter] = useState("ALL");
  const [clearanceStatusFilter, setClearanceStatusFilter] = useState<"ALL" | "BLOCKED" | "CLEARED">("ALL");
  const [clearanceSearch, setClearanceSearch] = useState("");
  const [selectedDueId, setSelectedDueId] = useState(state.dues[0]?.id || "");
  const [waiveAmountInput, setWaiveAmountInput] = useState("");
  const [waiveReason, setWaiveReason] = useState("Merit Scholarship / Concession");

  // Salary Form State
  const defaultMonth = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const [payrollMonth, setPayrollMonth] = useState(
    state.salaries[0]?.month || defaultMonth
  );
  const [statusFilter, setStatusFilter] = useState<"All" | "Pending" | "Paid">("All");
  const [staffRole, setStaffRole] = useState<"Teacher" | "Staff">("Teacher");
  const [selectedTeacherId, setSelectedTeacherId] = useState(state.teachers[0]?.id || "");
  const [staffName, setStaffName] = useState("");
  const [designation, setDesignation] = useState("");
  const [baseSalary, setBaseSalary] = useState("40000");
  const [allowance, setAllowance] = useState("5000");
  const [deduction, setDeduction] = useState("0");
  const [payMethods, setPayMethods] = useState<Record<string, PaymentMethod>>({});

  // Finance Ledger Form State
  const [entryType, setEntryType] = useState<"Income" | "Expense">("Expense");
  const [entryCategory, setEntryCategory] = useState("Utilities");
  const [entryTitle, setEntryTitle] = useState("");
  const [entryAmount, setEntryAmount] = useState("");
  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));
  const [entryNote, setEntryNote] = useState("");

  // Financial Metrics
  const totalFeeCollected = useMemo(
    () => state.payments.reduce((sum, p) => sum + p.amount, 0),
    [state.payments]
  );
  const otherIncome = useMemo(
    () => state.financeEntries.filter((f) => f.type === "Income").reduce((s, f) => s + f.amount, 0),
    [state.financeEntries]
  );
  const paidSalariesTotal = useMemo(
    () => state.salaries.filter((s) => s.status === "Paid").reduce((sum, s) => sum + s.netSalary, 0),
    [state.salaries]
  );
  const pendingSalariesTotal = useMemo(
    () => state.salaries.filter((s) => s.status === "Pending").reduce((sum, s) => sum + s.netSalary, 0),
    [state.salaries]
  );
  const otherExpenses = useMemo(
    () => state.financeEntries.filter((f) => f.type === "Expense").reduce((s, f) => s + f.amount, 0),
    [state.financeEntries]
  );
  const totalRevenue = totalFeeCollected + otherIncome;
  const totalExpenses = paidSalariesTotal + otherExpenses;
  const netBalance = totalRevenue - totalExpenses;

  const filteredSalaries = useMemo(() => {
    return state.salaries.filter((s) => (statusFilter === "All" ? true : s.status === statusFilter));
  }, [state.salaries, statusFilter]);

  const paymentChannelBreakdown = useMemo(() => {
    const methods: PaymentMethod[] = ["Cash", "bKash", "Bank Transfer", "SSLCommerz", "Stripe"];
    return methods.map((method) => {
      const items = state.payments.filter((p) => p.method === method);
      return {
        method,
        count: items.length,
        total: items.reduce((sum, p) => sum + p.amount, 0),
      };
    });
  }, [state.payments]);

  const activeDueTarget = useMemo(
    () => state.dues.find((d) => d.id === selectedDueId) || state.dues[0] || null,
    [state.dues, selectedDueId]
  );

  const studentClearanceRows = useMemo(() => {
    return state.students.map((stu) => {
      const openDues = state.dues.filter((d) => d.studentId === stu.id);
      const dueTotal = openDues.reduce((sum, d) => sum + Math.max(0, d.amount - d.paidAmount), 0);
      const paidTotal = state.payments
        .filter((p) => p.studentId === stu.id)
        .reduce((sum, p) => sum + p.amount, 0);
      const blocked = stu.status === "Fee Due" || dueTotal > 0;
      return { stu, openDues, dueTotal, paidTotal, blocked };
    });
  }, [state.students, state.dues, state.payments]);

  const filteredClearanceRows = useMemo(() => {
    const q = clearanceSearch.trim().toLowerCase();
    return studentClearanceRows.filter(({ stu, blocked }) => {
      if (clearanceClassFilter !== "ALL" && stu.classSection !== clearanceClassFilter) return false;
      if (clearanceStatusFilter === "BLOCKED" && !blocked) return false;
      if (clearanceStatusFilter === "CLEARED" && blocked) return false;
      if (!q) return true;
      return (
        stu.fullName.toLowerCase().includes(q) ||
        stu.roll.toLowerCase().includes(q) ||
        stu.userId.toLowerCase().includes(q)
      );
    });
  }, [studentClearanceRows, clearanceClassFilter, clearanceStatusFilter, clearanceSearch]);

  const handleAddSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    let finalName = staffName.trim();
    let finalDesig = designation.trim();
    let finalStaffId: string | undefined;

    if (staffRole === "Teacher" && selectedTeacherId) {
      const t = state.teachers.find((x) => x.id === selectedTeacherId);
      if (t) {
        finalName = t.fullName;
        finalDesig = finalDesig || `${t.accessLevel} · ${t.subject}`;
        finalStaffId = t.id;
      }
    }
    if (!finalName || Number(baseSalary) <= 0) return;

    await addSalaryRecord({
      staffId: finalStaffId,
      staffName: finalName,
      staffRole,
      designation: finalDesig || (staffRole === "Teacher" ? "Faculty Member" : "Administrative Staff"),
      month: payrollMonth.trim() || defaultMonth,
      baseSalary: Number(baseSalary) || 0,
      allowance: Number(allowance) || 0,
      deduction: Number(deduction) || 0,
    });
    setStaffName("");
    setDesignation("");
  };

  const handleAddFinanceEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryTitle.trim() || Number(entryAmount) <= 0) return;
    await addFinanceEntry({
      type: entryType,
      category: entryCategory.trim() || "General",
      title: entryTitle.trim(),
      amount: Number(entryAmount),
      date: entryDate,
      note: entryNote.trim(),
    });
    setEntryTitle("");
    setEntryAmount("");
    setEntryNote("");
  };

  const handlePrintFinancialReport = () => {
    const rows: string[][] = [
      ["Student Fee & Fine Collections", "Fee Revenue", "Income", formatBDT(totalFeeCollected)],
      ...state.financeEntries.map((f) => [
        `${f.title} (${f.date})`,
        f.category,
        f.type,
        formatBDT(f.amount),
      ]),
      ["Disbursed Faculty & Staff Payroll", "Payroll", "Expense", formatBDT(paidSalariesTotal)],
    ];

    setPrintDoc({
      type: "report",
      title: "Income–Expense & Financial Statement",
      subtitle: `Consolidated Accounts Office Ledger · ${state.settings.academicSession}`,
      generatedBy: currentUser?.name || "Accounts Office",
      kpis: [
        { label: "Total Income", value: formatBDT(totalRevenue) },
        { label: "Fee Collections", value: formatBDT(totalFeeCollected) },
        { label: "Total Expenses", value: formatBDT(totalExpenses) },
        { label: "Net Balance", value: formatBDT(netBalance) },
      ],
      columns: ["Particular", "Category", "Type", "Amount (BDT)"],
      rows,
      footerNote: `Pending uncollected student dues: ${formatBDT(
        state.dues.reduce((s, d) => s + Math.max(0, d.amount - d.paidAmount), 0)
      )} · Pending payroll: ${formatBDT(pendingSalariesTotal)}.`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="index-tab">Accounts & Payroll</div>
          <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
            Salary Management & Financial Reports
          </h1>
          <p className="text-[13.5px] text-[#5B6478] dark:text-[#94A3B8] mt-1">
            Disburse faculty & staff monthly payroll, log campus income/expenses, and print consolidated statements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("salary")}
            className={`px-3.5 py-2 rounded-[4px] text-[13px] font-semibold transition-colors cursor-pointer ${
              tab === "salary"
                ? "bg-[#16233F] text-[#E9CE8E]"
                : "bg-white dark:bg-[#111B2E] border border-[#DFD8C6] dark:border-[#253452] text-[#16233F] dark:text-[#E2E8F0]"
            }`}
          >
            Salary Management ({state.salaries.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("reports")}
            className={`px-3.5 py-2 rounded-[4px] text-[13px] font-semibold transition-colors cursor-pointer ${
              tab === "reports"
                ? "bg-[#16233F] text-[#E9CE8E]"
                : "bg-white dark:bg-[#111B2E] border border-[#DFD8C6] dark:border-[#253452] text-[#16233F] dark:text-[#E2E8F0]"
            }`}
          >
            Income–Expense & Financial Reports
          </button>
          <button
            type="button"
            onClick={() => setTab("clearance")}
            className={`px-3.5 py-2 rounded-[4px] text-[13px] font-semibold transition-colors cursor-pointer ${
              tab === "clearance"
                ? "bg-[#16233F] text-[#E9CE8E]"
                : "bg-white dark:bg-[#111B2E] border border-[#DFD8C6] dark:border-[#253452] text-[#16233F] dark:text-[#E2E8F0]"
            }`}
          >
            Defaulters, Waivers & Clearance ({studentClearanceRows.filter((r) => r.blocked).length})
          </button>
        </div>
      </div>

      {/* Top Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-[12px] font-semibold text-[#5B6478] dark:text-[#94A3B8]">
              <span>Total Revenue (Fees + Grants)</span>
              <TrendingUp className="w-4 h-4 text-[#1D5E3A]" />
            </div>
            <div className="font-display text-[24px] font-bold text-[#1D5E3A] dark:text-[#4ADE80] mt-1">
              {formatBDT(totalRevenue)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-[12px] font-semibold text-[#5B6478] dark:text-[#94A3B8]">
              <span>Total Expenditure (Payroll + Ops)</span>
              <TrendingDown className="w-4 h-4 text-[#991B1B]" />
            </div>
            <div className="font-display text-[24px] font-bold text-[#991B1B] dark:text-[#F87171] mt-1">
              {formatBDT(totalExpenses)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-[12px] font-semibold text-[#5B6478] dark:text-[#94A3B8]">
              <span>Pending Monthly Payroll</span>
              <Users className="w-4 h-4 text-[#B8892B]" />
            </div>
            <div className="font-display text-[24px] font-bold text-[#8A6216] dark:text-[#E9CE8E] mt-1">
              {formatBDT(pendingSalariesTotal)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-[12px] font-semibold text-[#5B6478] dark:text-[#94A3B8]">
              <span>Net Institutional Balance</span>
              <Banknote className="w-4 h-4 text-[#16233F] dark:text-[#E2E8F0]" />
            </div>
            <div className="font-display text-[24px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
              {formatBDT(netBalance)}
            </div>
          </CardContent>
        </Card>
      </div>

      {tab === "salary" ? (
        <div className="space-y-5">
          {/* Quick Generate + Add Salary Voucher */}
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Add Salary Voucher & Generate Monthly Faculty Payroll</CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={payrollMonth}
                  onChange={(e) => setPayrollMonth(e.target.value)}
                  placeholder="Month (e.g. November 2026)"
                  className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px] w-44"
                />
                <Button size="sm" variant="gold" onClick={() => generateMonthlySalaries(payrollMonth)}>
                  <Plus className="w-3.5 h-3.5" />
                  Generate Faculty Payroll
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddSalary} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Staff Type</label>
                  <select
                    value={staffRole}
                    onChange={(e) => setStaffRole(e.target.value as "Teacher" | "Staff")}
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  >
                    <option value="Teacher">Teacher (Directory)</option>
                    <option value="Staff">Non-Teaching Staff</option>
                  </select>
                </div>

                {staffRole === "Teacher" ? (
                  <div className="lg:col-span-2">
                    <label className="block text-[12px] font-semibold mb-1">Select Teacher</label>
                    <select
                      value={selectedTeacherId}
                      onChange={(e) => setSelectedTeacherId(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                    >
                      {state.teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.fullName} ({t.subject})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-[12px] font-semibold mb-1">Staff Full Name</label>
                      <input
                        type="text"
                        value={staffName}
                        onChange={(e) => setStaffName(e.target.value)}
                        placeholder="e.g. Kamal Uddin"
                        required
                        className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold mb-1">Designation</label>
                      <input
                        type="text"
                        value={designation}
                        onChange={(e) => setDesignation(e.target.value)}
                        placeholder="e.g. Lab Assistant"
                        className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-[12px] font-semibold mb-1">Base (BDT)</label>
                  <input
                    type="number"
                    min={1000}
                    value={baseSalary}
                    onChange={(e) => setBaseSalary(e.target.value)}
                    required
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Allowance / Ded.</label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      min={0}
                      value={allowance}
                      onChange={(e) => setAllowance(e.target.value)}
                      placeholder="+Allow"
                      className="w-1/2 px-2 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px] font-mono"
                    />
                    <input
                      type="number"
                      min={0}
                      value={deduction}
                      onChange={(e) => setDeduction(e.target.value)}
                      placeholder="-Ded"
                      className="w-1/2 px-2 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px] font-mono"
                    />
                  </div>
                </div>
                <div>
                  <Button type="submit" variant="primary" className="w-full">
                    <Plus className="w-4 h-4" />
                    Add Voucher
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Salary Register Table */}
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Teacher & Staff Salary Ledger ({filteredSalaries.length})</CardTitle>
              <div className="flex gap-1.5">
                {(["All", "Pending", "Paid"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatusFilter(s)}
                    className={`px-2.5 py-1 rounded-[4px] text-[12px] font-semibold cursor-pointer ${
                      statusFilter === s
                        ? "bg-[#16233F] text-[#E9CE8E]"
                        : "bg-[#FAF8F3] dark:bg-[#0E1729] border border-[#DFD8C6] dark:border-[#253452] text-[#5B6478]"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="bg-[#FAF8F3] dark:bg-[#0E1729] border-b border-[#E2DBC8] dark:border-[#1E2C47]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Employee</th>
                    <th className="px-4 py-2.5 font-semibold">Month</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Base</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Allow / Ded</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Net Payable</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSalaries.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-[#5B6478]">
                        No salary records found for this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredSalaries.map((sal: SalaryRecord) => (
                      <tr key={sal.id} className="border-b border-[#ECE7D9] dark:border-[#1E2C47]">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                            {sal.staffName}
                          </div>
                          <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">
                            {sal.staffRole} · {sal.designation}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[12.5px]">{sal.month}</td>
                        <td className="px-4 py-3 text-right font-mono">{formatBDT(sal.baseSalary)}</td>
                        <td className="px-4 py-3 text-right font-mono text-[12.5px]">
                          <span className="text-[#1D5E3A]">+{sal.allowance}</span> /{" "}
                          <span className="text-[#991B1B]">-{sal.deduction}</span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-[#16233F] dark:text-[#E9CE8E]">
                          {formatBDT(sal.netSalary)}
                        </td>
                        <td className="px-4 py-3">
                          {sal.status === "Paid" ? (
                            <div>
                              <StatusTag tone="green">Paid</StatusTag>
                              <div className="text-[12px] text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                                {sal.paidDate} · {sal.paymentMethod}
                              </div>
                            </div>
                          ) : (
                            <StatusTag tone="gold">Pending</StatusTag>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            {sal.status === "Pending" && (
                              <>
                                <select
                                  value={payMethods[sal.id] || "Bank Transfer"}
                                  onChange={(e) =>
                                    setPayMethods((prev) => ({
                                      ...prev,
                                      [sal.id]: e.target.value as PaymentMethod,
                                    }))
                                  }
                                  className="px-2 py-1 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12px]"
                                >
                                  <option value="Bank Transfer">Bank</option>
                                  <option value="bKash">bKash</option>
                                  <option value="Cash">Cash</option>
                                  <option value="SSLCommerz">SSLCommerz</option>
                                  <option value="Stripe">Stripe</option>
                                </select>
                                <Button
                                  size="sm"
                                  variant="gold"
                                  onClick={() =>
                                    paySalaryRecord(sal.id, payMethods[sal.id] || "Bank Transfer")
                                  }
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Pay
                                </Button>
                              </>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setPrintDoc({ type: "salary-slip", salary: sal })}
                            >
                              <Printer className="w-3.5 h-3.5" />
                              Payslip
                            </Button>
                            <button
                              type="button"
                              onClick={() => deleteSalaryRecord(sal.id)}
                              title="Delete voucher"
                              className="p-1.5 text-[#991B1B] hover:bg-red-50 dark:hover:bg-red-950/30 rounded-[4px] cursor-pointer"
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
        </div>
      ) : tab === "reports" ? (
        <div className="space-y-5">
          {/* Payment Channel & Gateway Reconciliation */}
          <Card>
            <CardHeader>
              <CardTitle>Fee Collection Channel & Gateway Reconciliation</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {paymentChannelBreakdown.map((ch) => (
                  <div
                    key={ch.method}
                    className="p-3 rounded-[4px] border border-[#E2DBC8] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729]"
                  >
                    <div className="text-[12.5px] font-semibold text-[#475569] dark:text-[#CBD5E1]">
                      {ch.method}
                    </div>
                    <div className="font-mono text-[18px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-0.5">
                      {formatBDT(ch.total)}
                    </div>
                    <div className="text-[12px] text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                      {ch.count} receipt(s)
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Add Income / Expense Form */}
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Record Campus Income or Expense Entry</CardTitle>
              <Button size="sm" variant="gold" onClick={handlePrintFinancialReport}>
                <FileSpreadsheet className="w-4 h-4" />
                Print Financial Report
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddFinanceEntry} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Entry Type</label>
                  <select
                    value={entryType}
                    onChange={(e) => setEntryType(e.target.value as "Income" | "Expense")}
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  >
                    <option value="Expense">Expense</option>
                    <option value="Income">Income / Grant</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Category</label>
                  <input
                    type="text"
                    value={entryCategory}
                    onChange={(e) => setEntryCategory(e.target.value)}
                    placeholder="Utilities, Maintenance, Grant..."
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-[12px] font-semibold mb-1">Description / Particular</label>
                  <input
                    type="text"
                    value={entryTitle}
                    onChange={(e) => setEntryTitle(e.target.value)}
                    placeholder="e.g. Science Lab Equipment Purchase"
                    required
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Amount (BDT)</label>
                  <input
                    type="number"
                    min={1}
                    value={entryAmount}
                    onChange={(e) => setEntryAmount(e.target.value)}
                    placeholder="5000"
                    required
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px] font-mono"
                  />
                </div>
                <div>
                  <Button type="submit" variant="primary" className="w-full">
                    <Plus className="w-4 h-4" />
                    Record Entry
                  </Button>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[12px] font-semibold mb-1">Date</label>
                  <input
                    type="date"
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  />
                </div>
                <div className="lg:col-span-4">
                  <label className="block text-[12px] font-semibold mb-1">Memo / Voucher Note (Optional)</label>
                  <input
                    type="text"
                    value={entryNote}
                    onChange={(e) => setEntryNote(e.target.value)}
                    placeholder="Optional voucher reference..."
                    className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  />
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Consolidated Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle>Consolidated Income–Expense Ledger</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="bg-[#FAF8F3] dark:bg-[#0E1729] border-b border-[#E2DBC8] dark:border-[#1E2C47]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Date</th>
                    <th className="px-4 py-2.5 font-semibold">Title & Source</th>
                    <th className="px-4 py-2.5 font-semibold">Category</th>
                    <th className="px-4 py-2.5 font-semibold">Type</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Amount</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3]/60 dark:bg-[#0E1729]/40">
                    <td className="px-4 py-3 font-mono text-[12px]">Live</td>
                    <td className="px-4 py-3 font-semibold">
                      Student Fee & Fine Receipts ({state.payments.length} transactions)
                    </td>
                    <td className="px-4 py-3">Student Fees</td>
                    <td className="px-4 py-3">
                      <StatusTag tone="green">Income</StatusTag>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-[#1D5E3A]">
                      +{formatBDT(totalFeeCollected)}
                    </td>
                    <td className="px-4 py-3 text-right text-[12px] text-[#475569] dark:text-[#CBD5E1]">Auto-synced</td>
                  </tr>
                  <tr className="border-b border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3]/60 dark:bg-[#0E1729]/40">
                    <td className="px-4 py-3 font-mono text-[12.5px]">Live</td>
                    <td className="px-4 py-3 font-semibold">
                      Disbursed Teacher & Staff Payroll ({state.salaries.filter((s) => s.status === "Paid").length} paid)
                    </td>
                    <td className="px-4 py-3">Payroll</td>
                    <td className="px-4 py-3">
                      <StatusTag tone="red">Expense</StatusTag>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-[#991B1B]">
                      -{formatBDT(paidSalariesTotal)}
                    </td>
                    <td className="px-4 py-3 text-right text-[12px] text-[#475569] dark:text-[#CBD5E1]">Auto-synced</td>
                  </tr>

                  {state.financeEntries.map((fe) => (
                    <tr key={fe.id} className="border-b border-[#ECE7D9] dark:border-[#1E2C47]">
                      <td className="px-4 py-3 font-mono text-[12.5px]">{fe.date}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#16233F] dark:text-[#F1F5F9]">{fe.title}</div>
                        {fe.note && <div className="text-[12px] text-[#475569] dark:text-[#CBD5E1]">{fe.note}</div>}
                      </td>
                      <td className="px-4 py-3">{fe.category}</td>
                      <td className="px-4 py-3">
                        <StatusTag tone={fe.type === "Income" ? "green" : "red"}>{fe.type}</StatusTag>
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono font-bold ${
                          fe.type === "Income" ? "text-[#1D5E3A]" : "text-[#991B1B]"
                        }`}
                      >
                        {fe.type === "Income" ? "+" : "-"}
                        {formatBDT(fe.amount)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => deleteFinanceEntry(fe.id)}
                          className="p-1.5 text-[#991B1B] hover:bg-red-50 dark:hover:bg-red-950/30 rounded-[4px] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Fee Waiver & Scholarship Concession Desk */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BadgePercent className="w-4.5 h-4.5 text-[#B8892B]" />
                Fee Waiver, Scholarship & Concession Desk
              </CardTitle>
            </CardHeader>
            <CardContent>
              {state.dues.length === 0 ? (
                <p className="text-[13.5px] text-[#2E7D4F] dark:text-[#4ADE80] font-medium">
                  No pending student invoices require waivers or adjustments right now.
                </p>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!activeDueTarget) return;
                    const remaining = Math.max(0, activeDueTarget.amount - activeDueTarget.paidAmount);
                    const amt = Number(waiveAmountInput) > 0 ? Number(waiveAmountInput) : remaining;
                    await waiveFeeDue(activeDueTarget.id, {
                      waiveAmount: amt,
                      reason: waiveReason.trim() || "Scholarship / Fee Waiver",
                    });
                    setWaiveAmountInput("");
                  }}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
                >
                  <div className="lg:col-span-2">
                    <label className="block text-[12px] font-semibold mb-1">Open Student Invoice</label>
                    <select
                      value={activeDueTarget?.id || ""}
                      onChange={(e) => {
                        setSelectedDueId(e.target.value);
                        const found = state.dues.find((d) => d.id === e.target.value);
                        if (found) {
                          setWaiveAmountInput(String(Math.max(0, found.amount - found.paidAmount)));
                        }
                      }}
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                    >
                      {state.dues.map((d) => {
                        const rem = Math.max(0, d.amount - d.paidAmount);
                        return (
                          <option key={d.id} value={d.id}>
                            Roll {d.roll} · {d.studentName} — {d.feeHead} ({formatBDT(rem)})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold mb-1">Waive Amount (BDT)</label>
                    <input
                      type="number"
                      min={1}
                      max={activeDueTarget ? Math.max(1, activeDueTarget.amount - activeDueTarget.paidAmount) : undefined}
                      value={waiveAmountInput}
                      onChange={(e) => setWaiveAmountInput(e.target.value)}
                      placeholder={
                        activeDueTarget
                          ? String(Math.max(0, activeDueTarget.amount - activeDueTarget.paidAmount))
                          : "Amount"
                      }
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold mb-1">Concession / Reason</label>
                    <input
                      type="text"
                      value={waiveReason}
                      onChange={(e) => setWaiveReason(e.target.value)}
                      placeholder="Merit Scholarship, Hardship..."
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                    />
                  </div>
                  <div className="flex gap-1.5">
                    <Button type="submit" variant="gold" className="flex-1">
                      Apply Waiver
                    </Button>
                    {activeDueTarget && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => deleteFeeDue(activeDueTarget.id)}
                        title="Cancel erroneous invoice"
                      >
                        <Trash2 className="w-4 h-4 text-[#A6402A]" />
                      </Button>
                    )}
                  </div>
                </form>
              )}
            </CardContent>
          </Card>

          {/* Student Fee Defaulters & Admit Card Clearance Ledger */}
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="w-4.5 h-4.5 text-[#1D5E3A]" />
                Fee Defaulters & Exam Admit Card Clearance ({filteredClearanceRows.length})
              </CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={clearanceClassFilter}
                  onChange={(e) => setClearanceClassFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px]"
                >
                  <option value="ALL">All Classes</option>
                  {state.classes.map((c) => {
                    const lbl = `${c.shortClass} · ${c.section}`;
                    return (
                      <option key={c.id} value={lbl}>
                        {lbl}
                      </option>
                    );
                  })}
                </select>
                <select
                  value={clearanceStatusFilter}
                  onChange={(e) =>
                    setClearanceStatusFilter(e.target.value as "ALL" | "BLOCKED" | "CLEARED")
                  }
                  className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px]"
                >
                  <option value="ALL">All Students</option>
                  <option value="BLOCKED">Fee Due (Blocked)</option>
                  <option value="CLEARED">Cleared</option>
                </select>
                <input
                  type="text"
                  value={clearanceSearch}
                  onChange={(e) => setClearanceSearch(e.target.value)}
                  placeholder="Search name, roll, ID..."
                  className="w-44 px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px]"
                />
                <Button
                  size="sm"
                  variant="gold"
                  onClick={() =>
                    setPrintDoc({
                      type: "report",
                      title: "Student Fee Defaulters & Admit Clearance Report",
                      subtitle: `Accounts Office Clearance Register · ${state.settings.academicSession}`,
                      generatedBy: currentUser?.name || "Accounts Office",
                      kpis: [
                        {
                          label: "Total Students",
                          value: String(filteredClearanceRows.length),
                        },
                        {
                          label: "Cleared",
                          value: String(filteredClearanceRows.filter((r) => !r.blocked).length),
                        },
                        {
                          label: "Blocked (Fee Due)",
                          value: String(filteredClearanceRows.filter((r) => r.blocked).length),
                        },
                        {
                          label: "Outstanding Total",
                          value: formatBDT(
                            filteredClearanceRows.reduce((s, r) => s + r.dueTotal, 0)
                          ),
                        },
                      ],
                      columns: ["Roll / ID", "Student Name", "Class", "Total Paid", "Pending Due", "Admit Clearance"],
                      rows: filteredClearanceRows.map((r) => [
                        `${r.stu.roll} (${r.stu.userId})`,
                        r.stu.fullName,
                        r.stu.classSection,
                        formatBDT(r.paidTotal),
                        formatBDT(r.dueTotal),
                        r.blocked ? "Blocked · Fee Due" : "Cleared",
                      ]),
                    })
                  }
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Clearance Report
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="bg-[#FAF8F3] dark:bg-[#0E1729] border-b border-[#E2DBC8] dark:border-[#1E2C47]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Student & Class</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Total Paid</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Open Dues</th>
                    <th className="px-4 py-2.5 font-semibold">Admit Card Clearance</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredClearanceRows.map(({ stu, openDues, dueTotal, paidTotal, blocked }) => (
                    <tr key={stu.id} className="border-b border-[#ECE7D9] dark:border-[#1E2C47]">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                          {stu.fullName}
                        </div>
                        <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">
                          Roll {stu.roll} · {stu.userId} · {stu.classSection}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-[#1D5E3A] dark:text-[#4ADE80]">
                        {formatBDT(paidTotal)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-[#A6402A] dark:text-[#FCA5A5]">
                        {formatBDT(dueTotal)}
                        {openDues.length > 0 && (
                          <span className="ml-1 text-[12px] font-normal text-[#475569] dark:text-[#CBD5E1]">
                            ({openDues.length})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusTag tone={blocked ? "red" : "green"}>
                          {blocked ? "Blocked · Fee Due" : "Cleared"}
                        </StatusTag>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {dueTotal > 0 ? (
                          <Button
                            size="sm"
                            variant="gold"
                            onClick={() => sendFeeReminder(stu.id)}
                          >
                            <BellRing className="w-3.5 h-3.5" />
                            Send Reminder
                          </Button>
                        ) : (
                          <span className="text-[12.5px] font-semibold text-[#2E7D4F] dark:text-[#4ADE80]">
                            No Dues
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}

      <PrintDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}
