import React from "react";
import { Download, Printer, X } from "lucide-react";
import { Button } from "@/src/components/ui/Button";
import { useCms } from "@/src/context/CmsContext";
import { formatBDT, getSubjectChipClass } from "@/src/lib/utils";
import { downloadDocumentPdf } from "@/src/lib/pdfExport";
import {
  isMainExamName,
  type ExamScheduleItem,
  type ExamSeatPlan,
  type FeePayment,
  type SalaryRecord,
  type Student,
  type SubjectItem,
} from "@/src/types/cms";

export type PrintableDoc =
  | { type: "receipt"; payment: FeePayment }
  | {
      type: "transcript";
      student: Student;
      examName: string;
      rows: Array<{
        subject: string;
        code: string;
        theory: number;
        practical: number;
        mcq: number;
        total: number;
        grade: string;
        gpa: number;
        isFourthSubject?: boolean;
      }>;
      summary: { gpa: number; gpaWithoutFourth: number; grade: string; bonusPoints: number };
    }
  | {
      type: "admit-card";
      student: Student;
      examName?: string;
      exams: ExamScheduleItem[];
      subjects: SubjectItem[];
      seatPlan?: ExamSeatPlan;
    }
  | {
      type: "salary-slip";
      salary: SalaryRecord;
    }
  | {
      type: "report";
      title: string;
      subtitle: string;
      generatedBy: string;
      kpis?: Array<{ label: string; value: string }>;
      sectionHeading?: string;
      columns: string[];
      rows: string[][];
      extraTables?: Array<{
        title: string;
        columns: string[];
        rows: string[][];
      }>;
      footerNote?: string;
    }
  | {
      type: "routine";
      routineKind: "class" | "exam";
      title: string;
      examName?: string;
      department?: string;
      section?: string;
      sections?: Array<{
        year: string;
        section: string;
        department: string;
        columns: string[];
        rows: string[][];
      }>;
      columns?: string[];
      rows?: string[][];
    };

const GRADING_SCALE_ROWS = [
  { range: "80–100", grade: "A+", gp: "5.00" },
  { range: "70–79", grade: "A", gp: "4.00" },
  { range: "60–69", grade: "A-", gp: "3.50" },
  { range: "50–59", grade: "B", gp: "3.00" },
  { range: "40–49", grade: "C", gp: "2.00" },
  { range: "33–39", grade: "D", gp: "1.00" },
  { range: "0–32", grade: "F", gp: "0.00" },
];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function downloadReportAsHtml(
  report: Extract<PrintableDoc, { type: "report" }>,
  institutionName: string,
  address: string,
  eiin: string,
  academicSession: string
) {
  const kpiHtml =
    report.kpis && report.kpis.length > 0
      ? `<div class="kpis">${report.kpis
          .map(
            (k) =>
              `<div class="kpi"><div class="kpi-label">${escapeHtml(k.label)}</div><div class="kpi-val">${escapeHtml(k.value)}</div></div>`
          )
          .join("")}</div>`
      : "";
  const headHtml = `<tr>${report.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join("")}</tr>`;
  const bodyHtml =
    report.rows.length === 0
      ? `<tr><td colspan="${report.columns.length}" style="text-align:center;color:#5B6478;">No records in this report.</td></tr>`
      : report.rows
          .map(
            (row) =>
              `<tr>${row.map((cell) => `<td>${escapeHtml(String(cell ?? "—"))}</td>`).join("")}</tr>`
          )
          .join("");
  const extraTablesHtml = (report.extraTables || [])
    .map((tbl) => {
      const tHead = `<tr>${tbl.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join("")}</tr>`;
      const tBody =
        tbl.rows.length === 0
          ? `<tr><td colspan="${tbl.columns.length}" style="text-align:center;color:#5B6478;">No records in this section.</td></tr>`
          : tbl.rows
              .map(
                (row) =>
                  `<tr>${row.map((cell) => `<td>${escapeHtml(String(cell ?? "—"))}</td>`).join("")}</tr>`
              )
              .join("");
      return `<div class="section-block"><div class="section-title">${escapeHtml(tbl.title)}</div><table><thead>${tHead}</thead><tbody>${tBody}</tbody></table></div>`;
    })
    .join("");
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(report.title)} — ${escapeHtml(institutionName)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #16233F; margin: 28px; background: #fff; }
    .header { border-bottom: 2px solid #16233F; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .inst { font-size: 20px; font-weight: 700; margin: 0; }
    .sub { font-size: 12.5px; color: #5B6478; margin: 4px 0 0; }
    .meta { text-align: right; font-size: 12px; color: #475569; }
    .banner { background: #FAF8F3; border: 1px solid #E2DBC8; border-radius: 4px; padding: 12px 14px; margin-bottom: 14px; display: flex; justify-content: space-between; gap: 12px; }
    .banner-title { font-size: 16px; font-weight: 700; }
    .kpis { display: grid; grid-template-columns: repeat(4, minmax(120px, 1fr)); gap: 10px; margin-bottom: 14px; }
    .kpi { border: 1px solid #E2DBC8; background: #FAF8F3; border-radius: 4px; padding: 8px 12px; }
    .kpi-label { font-size: 11px; font-weight: 700; color: #475569; }
    .kpi-val { font-size: 15px; font-weight: 700; margin-top: 2px; }
    .section-block { margin-top: 18px; }
    .section-title { font-size: 13.5px; font-weight: 700; color: #16233F; margin-bottom: 6px; }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    th, td { border: 1px solid #E2DBC8; padding: 7px 10px; text-align: left; }
    th { background: #F5F1E7; font-weight: 700; }
    tr:nth-child(even) td { background: #FCFBF8; }
    .footer { margin-top: 12px; font-size: 12px; color: #475569; }
    .sigs { margin-top: 40px; display: flex; justify-content: space-between; font-size: 12px; color: #5B6478; }
    .sig { border-top: 1px solid #94A3B8; width: 170px; text-align: center; padding-top: 5px; }
    @media print { body { margin: 12px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="inst">${escapeHtml(institutionName)}</h1>
      <p class="sub">${escapeHtml(address)} · EIIN: ${escapeHtml(eiin)}</p>
    </div>
    <div class="meta">
      <div><strong>SESSION ${escapeHtml(academicSession)}</strong></div>
      <div>${new Date().toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" })}</div>
    </div>
  </div>
  <div class="banner">
    <div>
      <div class="banner-title">${escapeHtml(report.title)}</div>
      <div class="sub">${escapeHtml(report.subtitle)}</div>
    </div>
    <div class="meta">Prepared by: ${escapeHtml(report.generatedBy)}</div>
  </div>
  ${kpiHtml}
  ${report.sectionHeading ? `<div class="section-title">${escapeHtml(report.sectionHeading)}</div>` : ""}
  <table>
    <thead>${headHtml}</thead>
    <tbody>${bodyHtml}</tbody>
  </table>
  ${extraTablesHtml}
  ${report.footerNote ? `<div class="footer">${escapeHtml(report.footerNote)}</div>` : ""}
  <div class="sigs">
    <div class="sig">Prepared By</div>
    <div class="sig">Principal / Registrar</div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const slug = report.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug || "routine-report"}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * PrintDocumentModal
 * ------------------
 * Renders printable Fee Money Receipts and Official Academic Transcripts
 * using browser print-to-PDF support (`window.print()`).
 */
export function PrintDocumentModal({
  doc,
  onClose,
}: {
  doc: PrintableDoc | null;
  onClose: () => void;
}) {
  const { state } = useCms();
  if (!doc) return null;

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-2 sm:p-4 bg-[#0B1220]/70 backdrop-blur-[2px]">
      <div
        className={`w-full ${
          doc.type === "routine" || doc.type === "transcript" ? "max-w-3xl" : "max-w-2xl"
        } bg-white text-[#16233F] border border-[#DFD8C6] rounded-[6px] shadow-2xl overflow-hidden`}
      >
        {/* Controls (hidden when printing) */}
        <div className="px-3.5 sm:px-5 py-2.5 sm:py-3 bg-[#16233F] text-[#F5F1E7] flex items-center justify-between gap-2 no-print">
          <div className="text-[13px] sm:text-[14px] font-bold text-[#E9CE8E] truncate">
            {doc.type === "receipt"
              ? "Official Fee Money Receipt"
              : doc.type === "admit-card"
                ? "Admit Card"
                : doc.type === "salary-slip"
                  ? "Official Payroll Payslip"
                  : doc.type === "routine" || doc.type === "report"
                    ? doc.title
                    : "Marksheet"}
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {doc.type === "report" && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  downloadReportAsHtml(
                    doc,
                    state.settings.institutionName,
                    state.settings.address,
                    state.settings.eiin,
                    state.settings.academicSession
                  )
                }
              >
                <Download className="w-3.5 h-3.5" />
                Download File
              </Button>
            )}
            {doc.type === "routine" ? (
              <>
                <Button size="sm" variant="ghost" onClick={() => window.print()}>
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </Button>
                <Button
                  size="sm"
                  variant="gold"
                  onClick={() =>
                    downloadDocumentPdf(doc, {
                      settings: state.settings,
                      seatPlans: state.seatPlans,
                    })
                  }
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </Button>
              </>
            ) : (
              <>
                <Button size="sm" variant="ghost" onClick={() => window.print()}>
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </Button>
                <Button
                  size="sm"
                  variant="gold"
                  onClick={() => {
                    const resolvedDoc =
                      doc.type === "admit-card" && doc.subjects.length === 0
                        ? {
                            ...doc,
                            subjects:
                              state.departments.find((d) => d.name === doc.student.department)
                                ?.subjects || [],
                          }
                        : doc;
                    downloadDocumentPdf(resolvedDoc, {
                      settings: state.settings,
                      seatPlans: state.seatPlans,
                    });
                  }}
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </Button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close print preview"
              className="p-1.5 text-[#CBD5E1] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div
          id="print-document-sheet"
          className={`${
            doc.type === "routine" ? "p-3 sm:p-5" : "p-6 sm:p-8"
          } bg-white text-[#16233F] max-h-[85vh] overflow-y-auto`}
        >
          {doc.type === "transcript" ? (
            <div className="border-b-2 border-[#16233F] pb-3.5 mb-5 text-center">
              <h2 className="font-display text-[19px] sm:text-[21px] font-bold text-[#16233F] leading-tight">
                {state.settings.institutionName}
              </h2>
              <p className="text-[11.5px] sm:text-[12.5px] text-[#5B6478] mt-0.5">
                {state.settings.address} · EIIN: {state.settings.eiin}
              </p>
              <div className="text-[11.5px] font-medium text-[#475569] mt-0.5">
                Session {state.settings.academicSession}
              </div>
              <div className="font-display text-[17px] sm:text-[19px] font-bold text-[#16233F] mt-2">
                Marksheet
              </div>
              <div className="text-[13.5px] sm:text-[15px] font-bold text-[#8A6216] mt-0.5">
                {doc.examName}
              </div>
            </div>
          ) : doc.type === "routine" || doc.type === "admit-card" ? (
            <div className="border-b-2 border-[#16233F] pb-3 mb-4 text-center">
              <h2 className="font-display text-[18px] sm:text-[21px] font-bold text-[#16233F]">
                {state.settings.institutionName}
              </h2>
              <p className="text-[12px] sm:text-[13px] text-[#5B6478] mt-0.5">
                {state.settings.address} · EIIN: {state.settings.eiin}
              </p>
              {doc.type === "routine" && (
                <div className="text-[11px] font-mono font-semibold text-[#475569] mt-0.5">
                  Session {state.settings.academicSession}
                </div>
              )}
            </div>
          ) : (
            <div className="border-b-2 border-[#16233F] pb-4 mb-5 flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full border-2 border-[#B8892B] bg-[#16233F] text-[#E9CE8E] flex items-center justify-center font-display font-bold text-[15px]">
                  DIC
                </div>
                <div>
                  <h2 className="font-display text-[20px] font-bold text-[#16233F]">
                    {state.settings.institutionName}
                  </h2>
                  <p className="text-[12.5px] text-[#5B6478]">
                    {state.settings.address} · EIIN: {state.settings.eiin}
                  </p>
                </div>
              </div>
              <div className="text-right font-mono text-[11.5px]">
                <div className="font-semibold text-[#16233F]">SESSION {state.settings.academicSession}</div>
                <div className="text-[#5B6478]">Generated by Smart CMS</div>
              </div>
            </div>
          )}

          {doc.type === "receipt" ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between bg-[#FAF8F3] border border-[#E2DBC8] px-4 py-3 rounded-[4px]">
                <div>
                  <div className="text-[12px] font-bold text-[#5B6478]">
                    Receipt Number
                  </div>
                  <div className="font-mono text-[16px] font-bold text-[#16233F]">
                    {doc.payment.receiptNo}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[12px] font-bold text-[#5B6478]">
                    Date & Method
                  </div>
                  <div className="text-[13.5px] font-semibold text-[#16233F]">
                    {doc.payment.date} · {doc.payment.method}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-[13.5px]">
                <div>
                  <div className="text-[12px] font-bold text-[#5B6478]">Student Name</div>
                  <div className="font-semibold mt-0.5">{doc.payment.studentName}</div>
                </div>
                <div>
                  <div className="text-[12px] font-bold text-[#5B6478]">Class Roll & Section</div>
                  <div className="font-semibold mt-0.5">
                    Roll {doc.payment.roll} · {doc.payment.classSection}
                  </div>
                </div>
              </div>

              <table className="w-full border border-[#E2DBC8] text-[13.5px]">
                <thead className="bg-[#F5F1E7] text-left">
                  <tr>
                    <th className="px-4 py-2.5 border-b border-[#E2DBC8]">Fee Particular</th>
                    <th className="px-4 py-2.5 border-b border-[#E2DBC8] text-right">Amount Paid</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-4 py-3 border-b border-[#E2DBC8]">
                      <div className="font-medium">{doc.payment.feeHead}</div>
                      {doc.payment.note && (
                        <div className="text-[12px] text-[#5B6478] mt-0.5">Note: {doc.payment.note}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 border-b border-[#E2DBC8] text-right font-mono font-semibold">
                      {formatBDT(doc.payment.amount)}
                    </td>
                  </tr>
                  <tr className="bg-[#FAF8F3]">
                    <td className="px-4 py-2.5 font-semibold">Total Paid (BDT)</td>
                    <td className="px-4 py-2.5 text-right font-mono text-[15px] font-bold text-[#1D5E3A]">
                      {formatBDT(doc.payment.amount)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="pt-8 flex justify-between text-[12px] text-[#5B6478]">
                <div className="border-t border-[#94A3B8] pt-1.5 w-44 text-center">Accounts Officer</div>
                <div className="border-t border-[#94A3B8] pt-1.5 w-44 text-center">Guardian / Student</div>
              </div>
            </div>
          ) : doc.type === "transcript" ? (
            (() => {
              const [parsedClass, parsedSection] = doc.student.classSection
                .split("·")
                .map((part) => part.trim());
              const studentClass = parsedClass || doc.student.classSection || "—";
              const studentSection = parsedSection || "—";
              const fourthSubjectRow = doc.rows.find((r) => r.isFourthSubject);
              return (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] print:grid-cols-[1fr_auto] gap-4 items-stretch">
                <div className="grid grid-cols-2 gap-x-5 gap-y-2.5 bg-[#FAF8F3] border border-[#E2DBC8] p-3.5 rounded-[4px] text-[13px] content-center">
                  <div>
                    <div className="text-[12px] font-bold text-[#5B6478]">Student</div>
                    <div className="font-semibold text-[#16233F]">{doc.student.fullName}</div>
                  </div>
                  <div>
                    <div className="text-[12px] font-bold text-[#5B6478]">Department</div>
                    <div className="font-semibold text-[#16233F]">{doc.student.department}</div>
                  </div>
                  <div>
                    <div className="text-[12px] font-bold text-[#5B6478]">Student ID</div>
                    <div className="font-mono font-semibold text-[#16233F]">{doc.student.userId}</div>
                  </div>
                  <div>
                    <div className="text-[12px] font-bold text-[#5B6478]">Roll</div>
                    <div className="font-mono font-semibold text-[#16233F]">{doc.student.roll}</div>
                  </div>
                  <div>
                    <div className="text-[12px] font-bold text-[#5B6478]">Class</div>
                    <div className="font-semibold text-[#16233F]">{studentClass}</div>
                  </div>
                  <div>
                    <div className="text-[12px] font-bold text-[#5B6478]">Section</div>
                    <div className="font-semibold text-[#16233F]">{studentSection}</div>
                  </div>
                </div>

                <div className="justify-self-center sm:justify-self-end print:justify-self-end flex items-stretch">
                  <table className="border border-[#E2DBC8] text-[10px] leading-tight bg-[#FAF8F3] h-full">
                    <thead>
                      <tr className="bg-[#F5F1E7] text-[#16233F]">
                        <th className="px-2 py-1 border-b border-r border-[#E2DBC8] font-bold text-left">
                          Marks
                        </th>
                        <th className="px-2 py-1 border-b border-r border-[#E2DBC8] font-bold text-center">
                          Grade
                        </th>
                        <th className="px-2 py-1 border-b border-[#E2DBC8] font-bold text-right">
                          GP
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {GRADING_SCALE_ROWS.map((g) => (
                        <tr key={g.grade} className="border-b last:border-b-0 border-[#ECE7D9]">
                          <td className="px-2 py-0.5 border-r border-[#ECE7D9] font-mono whitespace-nowrap">
                            {g.range}
                          </td>
                          <td className="px-2 py-0.5 border-r border-[#ECE7D9] font-bold text-center">
                            {g.grade}
                          </td>
                          <td className="px-2 py-0.5 font-mono text-right">{g.gp}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <table className="w-full border border-[#E2DBC8] text-[13px]">
                <thead className="bg-[#F5F1E7] text-left">
                  <tr>
                    <th className="w-16 px-3 py-2 border-b border-[#E2DBC8] text-center">Code</th>
                    <th className="px-3 py-2 border-b border-[#E2DBC8]">Subject</th>
                    <th className="w-16 px-2.5 py-2 border-b border-[#E2DBC8] text-center">CQ</th>
                    <th className="w-16 px-2.5 py-2 border-b border-[#E2DBC8] text-center">MCQ</th>
                    <th className="w-16 px-2.5 py-2 border-b border-[#E2DBC8] text-center">Prac</th>
                    <th className="w-16 px-2.5 py-2 border-b border-[#E2DBC8] text-center">Total</th>
                    <th className="w-16 px-2.5 py-2 border-b border-[#E2DBC8] text-center">Grade</th>
                    <th className="w-16 px-2.5 py-2 border-b border-[#E2DBC8] text-center">GP</th>
                  </tr>
                </thead>
                <tbody>
                  {doc.rows.map((r, i) => (
                    <tr key={i} className="border-b border-[#ECE7D9]">
                      <td className="px-3 py-2 text-center font-mono tabular-nums text-[12px] text-[#5B6478]">
                        {r.code}
                      </td>
                      <td className="px-3 py-2 font-medium">
                        {r.subject}
                        {r.isFourthSubject && (
                          <span className="ml-1.5 text-[10.5px] font-mono text-[#8A6216]">(4th)</span>
                        )}
                      </td>
                      <td className="px-2.5 py-2 text-center font-mono tabular-nums">{r.theory}</td>
                      <td className="px-2.5 py-2 text-center font-mono tabular-nums">{r.mcq}</td>
                      <td className="px-2.5 py-2 text-center font-mono tabular-nums">{r.practical}</td>
                      <td className="px-2.5 py-2 text-center font-mono tabular-nums font-semibold">
                        {r.total}
                      </td>
                      <td className="px-2.5 py-2 text-center font-mono font-semibold">{r.grade}</td>
                      <td className="px-2.5 py-2 text-center font-mono tabular-nums">
                        {r.gpa.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="grid grid-cols-3 gap-3 bg-[#16233F] text-[#F5F1E7] p-4 rounded-[4px]">
                <div>
                  <div className="text-[12px] font-bold text-[#E9CE8E]">GPA (Without 4th)</div>
                  <div className="font-display text-[22px] font-bold">
                    {doc.summary.gpaWithoutFourth.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-[12px] font-bold text-[#E9CE8E]">4th Subject Grade</div>
                  <div className="font-display text-[22px] font-bold">
                    {fourthSubjectRow
                      ? `${fourthSubjectRow.gpa.toFixed(2)} (${fourthSubjectRow.grade})`
                      : "—"}
                  </div>
                </div>
                <div>
                  <div className="text-[12px] font-bold text-[#E9CE8E]">Final GPA / Grade</div>
                  <div className="font-display text-[22px] font-bold text-[#E9CE8E]">
                    {doc.summary.gpa.toFixed(2)} ({doc.summary.grade})
                  </div>
                </div>
              </div>

              <div className="text-[11.5px] text-[#5B6478]">
                Evaluated on Bangladesh NCTB HSC GPA 5.00 grading scale.
              </div>
            </div>
              );
            })()
          ) : doc.type === "admit-card" ? (
            (() => {
              const resolvedExamName =
                doc.examName?.trim() ||
                doc.exams.find((ex) => isMainExamName(ex.examName, ex.category))?.examName ||
                doc.exams[0]?.examName ||
                "Term Examination";

              const [parsedClass, parsedSection] = doc.student.classSection
                .split("·")
                .map((part) => part.trim());
              const studentClass = parsedClass || doc.student.classSection || "—";
              const studentSection = parsedSection || "—";

              const registeredSubjects =
                doc.subjects.length > 0
                  ? doc.subjects
                  : state.departments.find((d) => d.name === doc.student.department)?.subjects || [];

              return (
                <div className="space-y-5">
                  {/* Centered Admit Card Title & Exam Name on Next Line */}
                  <div className="text-center space-y-1">
                    <h3 className="font-display text-[21px] sm:text-[24px] font-bold text-[#16233F] leading-tight">
                      Admit Card
                    </h3>
                    <div className="text-[15px] sm:text-[17px] font-bold text-[#8A6216]">
                      {resolvedExamName}
                    </div>
                  </div>

                  {/* Enlarged Student Identity Fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5 bg-[#FAF8F3] border border-[#E2DBC8] p-4 sm:p-5 rounded-[4px]">
                    <div>
                      <div className="text-[11.5px] font-bold text-[#5B6478]">Student Name</div>
                      <div className="text-[16px] sm:text-[18px] font-bold text-[#16233F] mt-0.5">
                        {doc.student.fullName}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11.5px] font-bold text-[#5B6478]">Student ID</div>
                      <div className="font-mono text-[16px] sm:text-[18px] font-bold text-[#16233F] mt-0.5">
                        {doc.student.userId}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11.5px] font-bold text-[#5B6478]">Roll Number</div>
                      <div className="font-mono text-[16px] sm:text-[18px] font-bold text-[#16233F] mt-0.5">
                        {doc.student.roll}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11.5px] font-bold text-[#5B6478]">Class</div>
                      <div className="text-[16px] sm:text-[18px] font-bold text-[#16233F] mt-0.5">
                        {studentClass}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11.5px] font-bold text-[#5B6478]">Section</div>
                      <div className="text-[16px] sm:text-[18px] font-bold text-[#16233F] mt-0.5">
                        {studentSection}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11.5px] font-bold text-[#5B6478]">Department</div>
                      <div className="text-[16px] sm:text-[18px] font-bold text-[#16233F] mt-0.5">
                        {doc.student.department}
                      </div>
                    </div>
                  </div>

                  {/* Registered Courses List with Course Codes (No Exam Routine) */}
                  <div>
                    <div className="text-[13px] font-bold text-[#16233F] mb-2">
                      Registered Courses ({registeredSubjects.length})
                    </div>
                    {registeredSubjects.length === 0 ? (
                      <p className="text-[13px] text-[#5B6478] border border-dashed border-[#E2DBC8] p-3 rounded-[4px] text-center">
                        No courses registered for this department.
                      </p>
                    ) : (
                      <table className="w-full border border-[#E2DBC8] text-[13px]">
                        <thead className="bg-[#F5F1E7] text-left">
                          <tr>
                            <th className="w-12 px-3 py-2 border-b border-[#E2DBC8] font-bold">Sl</th>
                            <th className="w-32 px-3 py-2 border-b border-[#E2DBC8] font-bold">
                              Course Code
                            </th>
                            <th className="px-3 py-2 border-b border-[#E2DBC8] font-bold">
                              Course Name
                            </th>
                            <th className="w-32 px-3 py-2 border-b border-[#E2DBC8] font-bold">
                              Type
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {registeredSubjects.map((sub, idx) => (
                            <tr key={sub.id} className="border-b border-[#ECE7D9]">
                              <td className="px-3 py-2 font-mono font-bold text-[#16233F]">
                                {idx + 1}
                              </td>
                              <td className="px-3 py-2 font-mono font-semibold text-[#16233F]">
                                {sub.code}
                              </td>
                              <td className="px-3 py-2 font-semibold text-[#16233F]">
                                {sub.name}
                              </td>
                              <td className="px-3 py-2 text-[12px] font-medium text-[#475569]">
                                {sub.isFourthSubject ? "4th Optional" : "Compulsory"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>

                  {/* Exam Instructions & Official Signatures */}
                  <div className="bg-[#FAF8F3] border border-[#ECE7D9] rounded-[4px] px-3 py-2 text-[12px] text-[#475569] leading-relaxed">
                    <span className="font-bold text-[#16233F]">Instructions:</span> Bring this Admit Card and Student ID 15 minutes before the examination.
                  </div>

                  <div className="pt-6 flex justify-between text-[12px] text-[#5B6478]">
                    <div className="border-t border-[#94A3B8] pt-1.5 w-44 text-center">
                      Examinee Signature
                    </div>
                    <div className="border-t border-[#94A3B8] pt-1.5 w-48 text-center font-medium text-[#16233F]">
                      Controller of Examinations
                    </div>
                  </div>
                </div>
              );
            })()
          ) : doc.type === "salary-slip" ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between bg-[#FAF8F3] border border-[#E2DBC8] px-4 py-3 rounded-[4px]">
                <div>
                  <div className="text-[12px] font-bold text-[#5B6478]">Salary Period</div>
                  <div className="font-mono text-[16px] font-bold text-[#16233F]">{doc.salary.month}</div>
                </div>
                <div className="text-right">
                  <div className="text-[12px] font-bold text-[#5B6478]">Disbursement Status</div>
                  <div className="text-[13.5px] font-semibold text-[#16233F]">
                    {doc.salary.status} {doc.salary.paidDate ? `· ${doc.salary.paidDate}` : ""}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-[13.5px]">
                <div>
                  <div className="text-[12px] font-bold text-[#5B6478]">Employee Name</div>
                  <div className="font-semibold mt-0.5">{doc.salary.staffName}</div>
                </div>
                <div>
                  <div className="text-[12px] font-bold text-[#5B6478]">Role & Designation</div>
                  <div className="font-semibold mt-0.5">
                    {doc.salary.staffRole} · {doc.salary.designation}
                  </div>
                </div>
              </div>

              <table className="w-full border border-[#E2DBC8] text-[13.5px]">
                <thead className="bg-[#F5F1E7] text-left">
                  <tr>
                    <th className="px-4 py-2.5 border-b border-[#E2DBC8]">Component</th>
                    <th className="px-4 py-2.5 border-b border-[#E2DBC8] text-right">Amount (BDT)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-4 py-2.5 border-b border-[#E2DBC8]">Basic Salary</td>
                    <td className="px-4 py-2.5 border-b border-[#E2DBC8] text-right font-mono">
                      {formatBDT(doc.salary.baseSalary)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 border-b border-[#E2DBC8]">Allowances & Benefits</td>
                    <td className="px-4 py-2.5 border-b border-[#E2DBC8] text-right font-mono text-[#1D5E3A]">
                      +{formatBDT(doc.salary.allowance)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 border-b border-[#E2DBC8]">Deductions</td>
                    <td className="px-4 py-2.5 border-b border-[#E2DBC8] text-right font-mono text-[#991B1B]">
                      -{formatBDT(doc.salary.deduction)}
                    </td>
                  </tr>
                  <tr className="bg-[#FAF8F3]">
                    <td className="px-4 py-2.5 font-semibold">Net Payable Salary</td>
                    <td className="px-4 py-2.5 text-right font-mono text-[15px] font-bold text-[#16233F]">
                      {formatBDT(doc.salary.netSalary)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="pt-8 flex justify-between text-[12px] text-[#5B6478]">
                <div className="border-t border-[#94A3B8] pt-1.5 w-44 text-center">Accounts Officer</div>
                <div className="border-t border-[#94A3B8] pt-1.5 w-44 text-center">Employee Signature</div>
              </div>
            </div>
          ) : doc.type === "report" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FAF8F3] border border-[#E2DBC8] px-4 py-3 rounded-[4px]">
                <div>
                  <div className="font-display text-[17px] font-bold text-[#16233F]">{doc.title}</div>
                  <div className="text-[12.5px] text-[#5B6478] mt-0.5">{doc.subtitle}</div>
                </div>
                <div className="text-right text-[12px] text-[#475569]">
                  <div>Prepared by: {doc.generatedBy}</div>
                  <div>{new Date().toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" })}</div>
                </div>
              </div>

              {doc.kpis && doc.kpis.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {doc.kpis.map((k, idx) => (
                    <div key={idx} className="border border-[#E2DBC8] bg-[#FAF8F3] rounded-[4px] px-3 py-2">
                      <div className="text-[12px] font-bold text-[#475569]">{k.label}</div>
                      <div className="font-display text-[16px] font-bold text-[#16233F] mt-0.5">{k.value}</div>
                    </div>
                  ))}
                </div>
              )}

              {doc.sectionHeading && (
                <div className="text-[13px] font-bold text-[#16233F] pt-1">
                  {doc.sectionHeading}
                </div>
              )}

              <table className="w-full border border-[#E2DBC8] text-[12.5px]">
                <thead className="bg-[#F5F1E7] text-left">
                  <tr>
                    {doc.columns.map((col, idx) => (
                      <th key={idx} className="px-3 py-2 border-b border-[#E2DBC8] font-semibold">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {doc.rows.length === 0 ? (
                    <tr>
                      <td colSpan={doc.columns.length} className="px-3 py-4 text-center text-[#5B6478]">
                        No records in this report.
                      </td>
                    </tr>
                  ) : (
                    doc.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="border-b border-[#ECE7D9]">
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="px-3 py-2">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              {doc.extraTables &&
                doc.extraTables.map((tbl, tIdx) => (
                  <div key={tIdx} className="space-y-1.5 pt-2">
                    <div className="text-[13px] font-bold text-[#16233F]">{tbl.title}</div>
                    <table className="w-full border border-[#E2DBC8] text-[12.5px]">
                      <thead className="bg-[#F5F1E7] text-left">
                        <tr>
                          {tbl.columns.map((col, cIdx) => (
                            <th
                              key={cIdx}
                              className="px-3 py-2 border-b border-[#E2DBC8] font-semibold"
                            >
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {tbl.rows.length === 0 ? (
                          <tr>
                            <td
                              colSpan={tbl.columns.length}
                              className="px-3 py-4 text-center text-[#5B6478]"
                            >
                              No records in this section.
                            </td>
                          </tr>
                        ) : (
                          tbl.rows.map((row, rIdx) => (
                            <tr key={rIdx} className="border-b border-[#ECE7D9]">
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="px-3 py-2">
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                ))}

              {doc.footerNote && (
                <div className="text-[12px] text-[#475569] pt-1">{doc.footerNote}</div>
              )}

              <div className="pt-8 flex justify-between text-[12px] text-[#5B6478]">
                <div className="border-t border-[#94A3B8] pt-1.5 w-44 text-center">Prepared By</div>
                <div className="border-t border-[#94A3B8] pt-1.5 w-44 text-center">Principal / Registrar</div>
              </div>
            </div>
          ) : doc.type === "routine" ? (
            <div className="space-y-3">
              <div className="text-center space-y-2">
                <div className="font-display text-[15px] sm:text-[17px] font-bold text-[#16233F]">
                  {doc.title}
                </div>
                {doc.routineKind === "exam" && (doc.examName || doc.department || doc.section) && (
                  <div className="inline-flex flex-col items-center justify-center gap-1 bg-[#FAF8F3] border border-[#E2DBC8] px-4 py-2 rounded-[4px] text-[#16233F]">
                    {doc.examName && (
                      <div className="font-display text-[15px] sm:text-[16.5px] font-bold text-[#16233F] leading-snug">
                        {doc.examName}
                      </div>
                    )}
                    {(doc.department || doc.section) && (
                      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-[11.5px] sm:text-[12.5px] text-[#475569]">
                        {doc.department && (
                          <span>
                            <span className="font-bold text-[#16233F]">Department:</span> {doc.department}
                          </span>
                        )}
                        {doc.section && (
                          <span>
                            <span className="font-bold text-[#16233F]">Section:</span> {doc.section}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {doc.routineKind === "class" && doc.sections ? (
                <div className="space-y-4">
                  {doc.sections.length === 0 ? (
                    <div className="py-4 text-center text-[12px] text-[#5B6478] border border-dashed border-[#E2DBC8] rounded-[4px]">
                      No class periods scheduled.
                    </div>
                  ) : (
                    doc.sections.map((sec, sIdx) => (
                      <div key={sIdx} className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FAF8F3] border border-[#E2DBC8] px-2.5 py-1.5 rounded-[4px] text-[11.5px] sm:text-[12.5px]">
                          <div>
                            <span className="font-bold text-[#16233F]">Year:</span>{" "}
                            <span className="font-medium">{sec.year}</span>
                            <span className="mx-1.5 text-[#94A3B8]">·</span>
                            <span className="font-bold text-[#16233F]">Section:</span>{" "}
                            <span className="font-medium">{sec.section}</span>
                            <span className="mx-1.5 text-[#94A3B8]">·</span>
                            <span className="font-bold text-[#16233F]">Department:</span>{" "}
                            <span className="font-medium">{sec.department}</span>
                          </div>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full border border-[#E2DBC8] text-[10.5px] sm:text-[11.5px]">
                            <thead className="bg-[#F5F1E7] text-left">
                              <tr>
                                {sec.columns.map((col, cIdx) => (
                                  <th
                                    key={cIdx}
                                    className="px-1.5 py-1 sm:px-2 sm:py-1.5 border-b border-[#E2DBC8] font-semibold whitespace-nowrap"
                                  >
                                    {col}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {sec.rows.map((row, rIdx) => (
                                <tr key={rIdx} className="border-b border-[#ECE7D9]">
                                  {row.map((cell, cIdx) => {
                                    const colLower = (sec.columns[cIdx] || "").toLowerCase();
                                    return (
                                      <td key={cIdx} className="px-1.5 py-1 sm:px-2 sm:py-1.5 whitespace-nowrap">
                                        {colLower === "period" ? (
                                          <span className="inline-block px-1.5 py-0.5 rounded-[3px] bg-[#16233F] text-[#E9CE8E] font-mono text-[10.5px] font-bold">
                                            {cell}
                                          </span>
                                        ) : cIdx >= 3 ? (
                                          <span className={getSubjectChipClass(cell)}>{cell}</span>
                                        ) : (
                                          cell
                                        )}
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border border-[#E2DBC8] text-[10.5px] sm:text-[11.5px]">
                    <thead className="bg-[#F5F1E7] text-left">
                      <tr>
                        {(doc.columns || []).map((col, idx) => (
                          <th
                            key={idx}
                            className="px-1.5 py-1 sm:px-2 sm:py-1.5 border-b border-[#E2DBC8] font-semibold whitespace-nowrap"
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {!doc.rows || doc.rows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={(doc.columns || []).length || 1}
                            className="px-2 py-3 text-center text-[#5B6478]"
                          >
                            No records in this routine.
                          </td>
                        </tr>
                      ) : (
                        doc.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="border-b border-[#ECE7D9]">
                            {row.map((cell, cIdx) => {
                              const colLower = ((doc.columns || [])[cIdx] || "").toLowerCase();
                              return (
                                <td key={cIdx} className="px-1.5 py-1 sm:px-2 sm:py-1.5 whitespace-nowrap">
                                  {colLower === "subject" ? (
                                    <span className={getSubjectChipClass(cell)}>{cell}</span>
                                  ) : (
                                    cell
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="pt-6 flex justify-end text-[11.5px] text-[#5B6478]">
                <div className="border-t border-[#94A3B8] pt-1 w-40 text-center">
                  {doc.routineKind === "exam" ? "Controller of Examinations" : "Principal / Registrar"}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
