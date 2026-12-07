import React, { useEffect, useState } from "react";
import { GraduationCap, KeyRound, Printer, User, Wallet } from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import { isMainExamName } from "@/src/types/cms";
import { formatBDT } from "@/src/lib/utils";
import type { PaymentMethod } from "@/src/types/cms";
import { Button } from "@/src/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/src/components/ui/Card";
import { StatusTag } from "@/src/components/ui/Badge";
import { PasswordInput } from "@/src/components/ui/PasswordInput";
import { PrintDocumentModal, type PrintableDoc } from "@/src/components/shared/PrintDocumentModal";

/**
 * StudentPersonalAndFinanceViews
 * ------------------------------
 * 1. StudentFeeView     - Self-service fee payments, dues & printable receipts
 * 2. StudentProfileView - Academic enrollment summary, personal & guardian contact slots, ID card & password update
 */

// -----------------------------------------------------------------------------
// 1. Student Fee Ledger & Money Receipts
// -----------------------------------------------------------------------------
export function StudentFeeView() {
  const { state, currentUser, collectFeePayment } = useCms();
  const student = state.students.find((s) => s.id === currentUser?.id) || state.students[0];

  const myDues = state.dues.filter((d) => d.studentId === student?.id);
  const myPayments = state.payments.filter((p) => p.studentId === student?.id);

  const [feeHead, setFeeHead] = useState(myDues[0]?.feeHead || state.feeHeads[0]?.name || "Monthly Tuition Fee");
  const [amount, setAmount] = useState(myDues[0] ? Math.max(0, myDues[0].amount - myDues[0].paidAmount) : 2500);
  const [method, setMethod] = useState<PaymentMethod>("bKash");
  const [printDoc, setPrintDoc] = useState<PrintableDoc | null>(null);

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student || amount <= 0) return;
    try {
      await collectFeePayment({
        studentId: student.id,
        feeHead,
        amount: Number(amount),
        method,
        note: "Self-service student portal payment",
      });
    } catch {
      // toast shown by context
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="index-tab">Fee Ledger</div>
        <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
          My Fees & Payment Receipts
        </h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wallet className="w-4.5 h-4.5 text-[#B8892B]" />
            Pay Tuition / Exam Fee
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePay} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={feeHead}
              onChange={(e) => setFeeHead(e.target.value)}
              className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
            >
              {state.feeHeads.map((f) => (
                <option key={f.id} value={f.name}>
                  {f.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[14px]"
            />
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className="px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
            >
              <option value="bKash">bKash</option>
              <option value="SSLCommerz">SSLCommerz</option>
              <option value="Stripe">Stripe</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
            <Button type="submit" variant="gold">
              Pay & Generate Receipt
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Outstanding Dues ({myDues.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {myDues.length === 0 ? (
            <p className="text-[13.5px] text-[#2E7D4F] dark:text-[#4ADE80] font-medium">
              No pending dues. All fees are up to date.
            </p>
          ) : (
            <div className="space-y-2">
              {myDues.map((d) => (
                <div
                  key={d.id}
                  className="p-3 rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] flex items-center justify-between"
                >
                  <div>
                    <div className="font-semibold">{d.feeHead}</div>
                    <div className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">Since {d.since}</div>
                  </div>
                  <span className="font-mono font-bold text-[#A6402A] dark:text-[#FCA5A5]">
                    {formatBDT(Math.max(0, d.amount - d.paidAmount))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>My Money Receipts ({myPayments.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                <tr>
                  <th className="py-2 pr-4">Receipt No</th>
                  <th className="py-2 pr-4">Particular</th>
                  <th className="py-2 pr-4">Method · Date</th>
                  <th className="py-2 pr-4 text-right">Amount</th>
                  <th className="py-2 text-right">Receipt PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                {myPayments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-4 font-mono font-semibold">{p.receiptNo}</td>
                    <td className="py-2.5 pr-4">{p.feeHead}</td>
                    <td className="py-2.5 pr-4 font-mono text-[12px]">
                      {p.method} · {p.date}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono font-bold">
                      {formatBDT(p.amount)}
                    </td>
                    <td className="py-2.5 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setPrintDoc({ type: "receipt", payment: p })}
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print / PDF
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <PrintDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}

// -----------------------------------------------------------------------------
// 2. Student Profile & Account Password
// -----------------------------------------------------------------------------
const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];

export function StudentProfileView() {
  const { state, currentUser, updateStudent, changePassword, pushToast } = useCms();
  const student = state.students.find((s) => s.id === currentUser?.id) || state.students[0];

  const [guardianName, setGuardianName] = useState(student?.guardianName || "");
  const [guardianContact, setGuardianContact] = useState(student?.guardianContact || "");
  const [email, setEmail] = useState(student?.email || "");
  const [dob, setDob] = useState(student?.dob || "");
  const [bloodGroup, setBloodGroup] = useState(student?.bloodGroup || "O+");
  const [address, setAddress] = useState(student?.address || "");

  const [currentPass, setCurrentPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [printDoc, setPrintDoc] = useState<PrintableDoc | null>(null);

  useEffect(() => {
    setGuardianName(student?.guardianName || "");
    setGuardianContact(student?.guardianContact || "");
    setEmail(student?.email || "");
    setDob(student?.dob || "");
    setBloodGroup(student?.bloodGroup || "O+");
    setAddress(student?.address || "");
  }, [
    student?.id,
    student?.guardianName,
    student?.guardianContact,
    student?.email,
    student?.dob,
    student?.bloodGroup,
    student?.address,
  ]);

  const dept = state.departments.find((d) => d.name === student?.department);
  const myExams = state.examSchedule.filter((e) => e.classSection === student?.classSection);
  const unpaidBalance = student
    ? state.dues
        .filter((d) => d.studentId === student.id && d.amount - d.paidAmount > 0)
        .reduce((sum, d) => sum + (d.amount - d.paidAmount), 0)
    : 0;
  const isAdmitBlocked = Boolean(student && (unpaidBalance > 0 || student.status === "Fee Due"));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student) return;
    await updateStudent(student.id, {
      guardianName: guardianName.trim() || student.guardianName,
      guardianContact: guardianContact.trim() || student.guardianContact,
      email: email.trim(),
      dob,
      bloodGroup,
      address: address.trim() || student.address,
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="index-tab">My Profile</div>
          <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
            Student Profile & Account Password
          </h1>
        </div>
        {student && (
          <div className="flex flex-col items-end gap-1">
            <Button
              size="sm"
              variant={isAdmitBlocked ? "ghost" : "gold"}
              disabled={isAdmitBlocked}
              onClick={() => {
                if (isAdmitBlocked) return;
                const mainExams = myExams.filter((e) =>
                  isMainExamName(e.examName, e.category)
                );
                const matchedSeatPlan = state.seatPlans.find(
                  (sp) => sp.classSection === student.classSection
                );
                const activeExamName =
                  matchedSeatPlan?.examName || mainExams[0]?.examName || "Mid-term Exam 2026";
                setPrintDoc({
                  type: "admit-card",
                  student,
                  examName: activeExamName,
                  exams: mainExams.filter((e) => e.examName === activeExamName),
                  subjects: dept?.subjects || [],
                  seatPlan: matchedSeatPlan,
                });
              }}
            >
              <Printer className="w-3.5 h-3.5" />
              {isAdmitBlocked
                ? `Admit Card Blocked (Due ${unpaidBalance.toLocaleString("en-US")})`
                : "Print Admit Card"}
            </Button>
            {isAdmitBlocked && (
              <span className="text-[12.5px] font-medium text-[#A6402A] dark:text-[#FCA5A5]">
                Pay pending fees to print Admit Card.
              </span>
            )}
          </div>
        )}
      </div>

      {student && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GraduationCap className="w-4.5 h-4.5 text-[#B8892B]" />
                Academic & Enrollment Summary
              </CardTitle>
              <StatusTag
                tone={
                  student.status === "Active"
                    ? "green"
                    : student.status === "Fee Due"
                      ? "red"
                      : "gold"
                }
              >
                {student.status}
              </StatusTag>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-[13.5px]">
                <div className="p-3 rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3] dark:bg-[#0E1729]">
                  <div className="text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                    Full Name
                  </div>
                  <div className="font-semibold text-[14px] mt-0.5">{student.fullName}</div>
                </div>
                <div className="p-3 rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3] dark:bg-[#0E1729]">
                  <div className="text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                    Class Roll & Login ID
                  </div>
                  <div className="font-mono font-semibold text-[13.5px] mt-0.5">
                    Roll {student.roll} · {student.userId}
                  </div>
                </div>
                <div className="p-3 rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3] dark:bg-[#0E1729]">
                  <div className="text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                    Class & Department
                  </div>
                  <div className="font-semibold text-[13.5px] mt-0.5">
                    {student.classSection} · {student.department}
                  </div>
                </div>
                <div className="p-3 rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3] dark:bg-[#0E1729]">
                  <div className="text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                    Admission & SSC GPA
                  </div>
                  <div className="font-mono font-semibold text-[13.5px] mt-0.5">
                    {student.admissionDate} · GPA {student.sscGpa.toFixed(2)}
                  </div>
                </div>
                <div className="sm:col-span-2 lg:col-span-4 p-3 rounded-[4px] border border-[#ECE7D9] dark:border-[#1E2C47] bg-[#FAF8F3] dark:bg-[#0E1729]">
                  <div className="text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                    Previous Academic Record
                  </div>
                  <div className="font-medium text-[13.5px] mt-0.5">
                    {student.prevAcademicRecord || "SSC Board Record on file"}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="w-4.5 h-4.5 text-[#B8892B]" />
                Personal & Guardian Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                    Guardian Name
                  </label>
                  <input
                    type="text"
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    placeholder="Guardian full name"
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                    Guardian Phone Number
                  </label>
                  <input
                    type="text"
                    value={guardianContact}
                    onChange={(e) => setGuardianContact(e.target.value)}
                    placeholder="017XX-XXXXXX"
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                    Student Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@dic.edu.bd"
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                    Blood Group
                  </label>
                  <select
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                  >
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1.5">
                    Residential Address
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House, Road, City"
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <Button type="submit" variant="gold">
                    Update Profile & Contact Details
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </>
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

      <PrintDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}
