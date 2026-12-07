import { jsPDF } from "jspdf";
import type { PrintableDoc } from "@/src/components/shared/PrintDocumentModal";
import { formatBDT, getSubjectBadgeColors } from "@/src/lib/utils";
import {
  type ExamSeatPlan,
  type InstitutionSettings,
} from "@/src/types/cms";

interface PdfContext {
  settings: InstitutionSettings;
  seatPlans: ExamSeatPlan[];
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "document"
  );
}

function drawBadge(
  pdf: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  colors: { bg: string; text: string; border?: string }
) {
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7.5);
  let label = text;
  while (label.length > 3 && pdf.getTextWidth(label) + 4 > maxWidth) {
    label = label.slice(0, -2) + "…";
  }
  const textW = pdf.getTextWidth(label);
  const pillW = Math.min(maxWidth, textW + 4.2);
  const pillH = 5.2;

  const [br, bg, bb] = hexToRgb(colors.bg);
  pdf.setFillColor(br, bg, bb);
  if (colors.border) {
    const [er, eg, eb] = hexToRgb(colors.border);
    pdf.setDrawColor(er, eg, eb);
    pdf.setLineWidth(0.2);
    pdf.roundedRect(x, y, pillW, pillH, 0.8, 0.8, "FD");
  } else {
    pdf.roundedRect(x, y, pillW, pillH, 0.8, 0.8, "F");
  }

  const [tr, tg, tb] = hexToRgb(colors.text);
  pdf.setTextColor(tr, tg, tb);
  pdf.text(label, x + 2.1, y + 3.7);
}

function drawTable(
  pdf: jsPDF,
  columns: string[],
  rows: string[][],
  startY: number,
  colWidths: number[],
  marginLeft: number,
  pageHeight: number,
  options: {
    routineKind?: "class" | "exam";
  } = {}
): number {
  let y = startY;
  const totalW = colWidths.reduce((a, b) => a + b, 0);
  const rowH = 8.4;
  const headerH = 8.2;

  const drawHeader = () => {
    pdf.setFillColor(245, 241, 231); // #F5F1E7
    pdf.setDrawColor(226, 219, 200); // #E2DBC8
    pdf.setLineWidth(0.25);
    pdf.rect(marginLeft, y, totalW, headerH, "FD");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8.2);
    pdf.setTextColor(22, 35, 63);
    let cx = marginLeft;
    columns.forEach((col, i) => {
      pdf.text(col, cx + 2.2, y + 5.4);
      cx += colWidths[i];
    });
    y += headerH;
  };

  drawHeader();

  if (rows.length === 0) {
    pdf.setDrawColor(236, 231, 217);
    pdf.rect(marginLeft, y, totalW, rowH, "D");
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8.5);
    pdf.setTextColor(91, 100, 120);
    pdf.text("No records scheduled.", marginLeft + totalW / 2, y + 5.5, { align: "center" });
    return y + rowH;
  }

  rows.forEach((row, rIdx) => {
    if (y + rowH > pageHeight - 20) {
      pdf.addPage();
      y = 16;
      drawHeader();
    }

    if (rIdx % 2 === 1) {
      pdf.setFillColor(252, 251, 248);
      pdf.rect(marginLeft, y, totalW, rowH, "F");
    }
    pdf.setDrawColor(236, 231, 217);
    pdf.setLineWidth(0.2);
    pdf.rect(marginLeft, y, totalW, rowH, "D");

    let cx = marginLeft;
    row.forEach((cellVal, cIdx) => {
      const colName = (columns[cIdx] || "").toLowerCase();
      const cell = String(cellVal ?? "—");
      const w = colWidths[cIdx];

      // Vertical cell divider
      if (cIdx > 0) {
        pdf.setDrawColor(236, 231, 217);
        pdf.line(cx, y, cx, y + rowH);
      }

      const isPeriodBadge = options.routineKind === "class" && colName === "period";
      const isSubjectChip =
        (options.routineKind === "class" && cIdx >= 3) ||
        (options.routineKind === "exam" && colName === "subject");

      if (isPeriodBadge) {
        drawBadge(pdf, cell, cx + 1.8, y + 1.6, w - 3.6, {
          bg: "#16233F",
          text: "#E9CE8E",
        });
      } else if (isSubjectChip) {
        const badgeColors = getSubjectBadgeColors(cell);
        if (badgeColors) {
          drawBadge(pdf, cell, cx + 1.6, y + 1.6, w - 3.2, badgeColors);
        } else {
          pdf.setFont("helvetica", "normal");
          pdf.setFontSize(8);
          pdf.setTextColor(148, 163, 184);
          pdf.text(cell, cx + 2.2, y + 5.4);
        }
      } else {
        pdf.setFont("helvetica", colName === "sl" || colName === "class" ? "bold" : "normal");
        pdf.setFontSize(8);
        pdf.setTextColor(22, 35, 63);
        let text = cell;
        while (text.length > 3 && pdf.getTextWidth(text) > w - 4) {
          text = text.slice(0, -2) + "…";
        }
        pdf.text(text, cx + 2.2, y + 5.4);
      }
      cx += w;
    });
    y += rowH;
  });

  return y;
}

export function downloadDocumentPdf(doc: PrintableDoc, ctx: PdfContext): void {
  const isLandscape =
    doc.type === "routine" &&
    (doc.routineKind === "class" || (doc.columns?.length || 0) >= 6);

  const pdf = new jsPDF({
    orientation: isLandscape ? "landscape" : "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 15;

  // Centered header for Routine, Admit Card, Marksheet; clean header for other docs
  if (doc.type === "transcript") {
    const [parsedClass, parsedSection] = doc.student.classSection
      .split("·")
      .map((part) => part.trim());
    const studentClass = parsedClass || doc.student.classSection || "—";
    const studentSection = parsedSection || "—";
    const fourthSubjectRow = doc.rows.find((r) => r.isFourthSubject);

    const gradeScaleRows: Array<[string, string, string]> = [
      ["80–100", "A+", "5.00"],
      ["70–79", "A", "4.00"],
      ["60–69", "A-", "3.50"],
      ["50–59", "B", "3.00"],
      ["40–49", "C", "2.00"],
      ["33–39", "D", "1.00"],
      ["0–32", "F", "0.00"],
    ];

    // Centered College Name, Address, Session (mixed case), Marksheet & Exam Name above the line
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(16.5);
    pdf.setTextColor(22, 35, 63);
    pdf.text(ctx.settings.institutionName, pageWidth / 2, y, {
      align: "center",
      maxWidth: contentWidth,
    });
    y += 5.8;

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9.2);
    pdf.setTextColor(91, 100, 120);
    pdf.text(`${ctx.settings.address} · EIIN: ${ctx.settings.eiin}`, pageWidth / 2, y, {
      align: "center",
      maxWidth: contentWidth,
    });
    y += 4.6;

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9.2);
    pdf.setTextColor(71, 85, 105);
    pdf.text(`Session ${ctx.settings.academicSession}`, pageWidth / 2, y, {
      align: "center",
    });
    y += 6.5;

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(15);
    pdf.setTextColor(22, 35, 63);
    pdf.text("Marksheet", pageWidth / 2, y, { align: "center" });
    y += 5.8;

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11.5);
    pdf.setTextColor(138, 98, 22);
    pdf.text(doc.examName, pageWidth / 2, y, { align: "center", maxWidth: contentWidth });
    y += 4.5;

    pdf.setDrawColor(22, 35, 63);
    pdf.setLineWidth(0.6);
    pdf.line(margin, y, pageWidth - margin, y);
    y += 5.5;

    // Below the line: Left Student Info Card (2 cols x 3 rows) & Right Compact Grading Scale Table
    const gWidths = [16.5, 11.5, 12]; // 40mm total
    const gTotalW = gWidths.reduce((a, b) => a + b, 0);
    const gap = 5;
    const infoBoxW = contentWidth - gTotalW - gap;
    const gHeaderH = 4.6;
    const gRowH = 4.4;
    const tableTotalH = gHeaderH + gradeScaleRows.length * gRowH; // 35.4mm
    const infoBoxH = Math.max(36, tableTotalH);

    // Draw Student Info Box on Left
    pdf.setFillColor(250, 248, 243);
    pdf.setDrawColor(226, 219, 200);
    pdf.setLineWidth(0.3);
    pdf.roundedRect(margin, y, infoBoxW, infoBoxH, 1.2, 1.2, "FD");

    const infoColW = infoBoxW / 2;
    const drawInfoField = (label: string, value: string, colIdx: number, rowIdx: number) => {
      const fx = margin + 4.5 + colIdx * infoColW;
      const fy = y + 5.5 + rowIdx * 11.2;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8);
      pdf.setTextColor(91, 100, 120);
      pdf.text(label, fx, fy);

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(9.5);
      pdf.setTextColor(22, 35, 63);
      let txt = value || "—";
      while (txt.length > 3 && pdf.getTextWidth(txt) > infoColW - 8) {
        txt = txt.slice(0, -2) + "…";
      }
      pdf.text(txt, fx, fy + 4.2);
    };

    drawInfoField("Student", doc.student.fullName, 0, 0);
    drawInfoField("Department", doc.student.department, 1, 0);
    drawInfoField("Student ID", doc.student.userId, 0, 1);
    drawInfoField("Roll", doc.student.roll, 1, 1);
    drawInfoField("Class", studentClass, 0, 2);
    drawInfoField("Section", studentSection, 1, 2);

    // Draw Sample Grade Table on Right beside Student Info Box
    const gx = pageWidth - margin - gTotalW;
    let gy = y;

    pdf.setFillColor(245, 241, 231);
    pdf.setDrawColor(226, 219, 200);
    pdf.setLineWidth(0.2);
    pdf.rect(gx, gy, gTotalW, gHeaderH, "FD");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7.2);
    pdf.setTextColor(22, 35, 63);
    pdf.text("Marks", gx + 1.4, gy + 3.2);
    pdf.text("Grade", gx + gWidths[0] + gWidths[1] / 2, gy + 3.2, { align: "center" });
    pdf.text("GP", gx + gTotalW - 1.4, gy + 3.2, { align: "right" });
    pdf.line(gx + gWidths[0], gy, gx + gWidths[0], gy + gHeaderH);
    pdf.line(gx + gWidths[0] + gWidths[1], gy, gx + gWidths[0] + gWidths[1], gy + gHeaderH);
    gy += gHeaderH;

    gradeScaleRows.forEach(([range, grade, gp]) => {
      pdf.setFillColor(250, 248, 243);
      pdf.setDrawColor(236, 231, 217);
      pdf.rect(gx, gy, gTotalW, gRowH, "FD");
      pdf.line(gx + gWidths[0], gy, gx + gWidths[0], gy + gRowH);
      pdf.line(gx + gWidths[0] + gWidths[1], gy, gx + gWidths[0] + gWidths[1], gy + gRowH);

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(7.2);
      pdf.setTextColor(22, 35, 63);
      pdf.text(range, gx + 1.4, gy + 3.05);
      pdf.setFont("helvetica", "bold");
      pdf.text(grade, gx + gWidths[0] + gWidths[1] / 2, gy + 3.05, { align: "center" });
      pdf.setFont("helvetica", "normal");
      pdf.text(gp, gx + gTotalW - 1.4, gy + 3.05, { align: "right" });
      gy += gRowH;
    });

    y += Math.max(infoBoxH, tableTotalH) + 6;

    // Marks Table matching preview columns: Code | Subject | CQ | MCQ | Prac | Total | Grade | GP
    const tCols = ["Code", "Subject", "CQ", "MCQ", "Prac", "Total", "Grade", "GP"];
    const tWidths = [18, contentWidth - 114, 16, 16, 16, 16, 16, 16];
    const tHeaderH = 8.2;
    const tRowH = 8.4;

    const drawTranscriptHeader = () => {
      pdf.setFillColor(245, 241, 231);
      pdf.setDrawColor(226, 219, 200);
      pdf.setLineWidth(0.25);
      pdf.rect(margin, y, contentWidth, tHeaderH, "FD");
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8.5);
      pdf.setTextColor(22, 35, 63);
      let cx = margin;
      tCols.forEach((col, i) => {
        if (i === 1) {
          pdf.text(col, cx + 2.5, y + 5.5);
        } else {
          pdf.text(col, cx + tWidths[i] / 2, y + 5.5, { align: "center" });
        }
        cx += tWidths[i];
      });
      y += tHeaderH;
    };

    drawTranscriptHeader();

    doc.rows.forEach((r) => {
      if (y + tRowH > pageHeight - 36) {
        pdf.addPage();
        y = 16;
        drawTranscriptHeader();
      }
      pdf.setDrawColor(236, 231, 217);
      pdf.setLineWidth(0.2);
      pdf.rect(margin, y, contentWidth, tRowH, "D");

      let cx = margin;
      // Code
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8.2);
      pdf.setTextColor(91, 100, 120);
      pdf.text(r.code, cx + tWidths[0] / 2, y + 5.4, { align: "center" });
      cx += tWidths[0];

      // Subject (+ 4th tag)
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8.8);
      pdf.setTextColor(22, 35, 63);
      let subj = r.subject;
      const maxSubjW = tWidths[1] - (r.isFourthSubject ? 15 : 5);
      while (subj.length > 3 && pdf.getTextWidth(subj) > maxSubjW) {
        subj = subj.slice(0, -2) + "…";
      }
      pdf.text(subj, cx + 2.5, y + 5.4);
      if (r.isFourthSubject) {
        const sw = pdf.getTextWidth(subj);
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(7.5);
        pdf.setTextColor(138, 98, 22);
        pdf.text("(4th)", cx + 2.5 + sw + 1.5, y + 5.4);
      }
      cx += tWidths[1];

      // CQ, MCQ, Prac, Total, Grade, GP
      const numCells: Array<{ val: string; bold?: boolean }> = [
        { val: String(r.theory) },
        { val: String(r.mcq) },
        { val: String(r.practical) },
        { val: String(r.total), bold: true },
        { val: r.grade, bold: true },
        { val: r.gpa.toFixed(2) },
      ];
      numCells.forEach((cell, idx) => {
        const w = tWidths[idx + 2];
        pdf.setFont("helvetica", cell.bold ? "bold" : "normal");
        pdf.setFontSize(8.8);
        pdf.setTextColor(22, 35, 63);
        pdf.text(cell.val, cx + w / 2, y + 5.4, { align: "center" });
        cx += w;
      });

      y += tRowH;
    });

    y += 6;
    if (y + 28 > pageHeight - 12) {
      pdf.addPage();
      y = 18;
    }

    // Dark Navy Summary Card matching preview
    const sumH = 19;
    pdf.setFillColor(22, 35, 63);
    pdf.roundedRect(margin, y, contentWidth, sumH, 1.2, 1.2, "F");
    const sumColW = contentWidth / 3;
    const sumItems = [
      {
        label: "GPA (Without 4th)",
        value: doc.summary.gpaWithoutFourth.toFixed(2),
        highlight: false,
      },
      {
        label: "4th Subject Grade",
        value: fourthSubjectRow
          ? `${fourthSubjectRow.gpa.toFixed(2)} (${fourthSubjectRow.grade})`
          : "—",
        highlight: false,
      },
      {
        label: "Final GPA / Grade",
        value: `${doc.summary.gpa.toFixed(2)} (${doc.summary.grade})`,
        highlight: true,
      },
    ];
    sumItems.forEach((item, idx) => {
      const sx = margin + 5 + idx * sumColW;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8.2);
      pdf.setTextColor(233, 206, 142);
      pdf.text(item.label, sx, y + 6.2);

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(14.5);
      if (item.highlight) {
        pdf.setTextColor(233, 206, 142);
      } else {
        pdf.setTextColor(245, 241, 231);
      }
      pdf.text(item.value, sx, y + 14.5);
    });
    y += sumH + 5.5;

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(91, 100, 120);
    pdf.text("Evaluated on Bangladesh NCTB HSC GPA 5.00 grading scale.", margin, y);

    pdf.save(`marksheet-${slugify(doc.student.roll)}-${slugify(doc.examName)}.pdf`);
    return;
  }

  if (doc.type === "admit-card") {
    const resolvedExamName = doc.examName?.trim() || "Term & Board Examination";
    const [parsedClass, parsedSection] = doc.student.classSection
      .split("·")
      .map((part) => part.trim());
    const studentClass = parsedClass || doc.student.classSection || "—";
    const studentSection = parsedSection || "—";

    // Centered College Name & Address (No Session)
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(17);
    pdf.setTextColor(22, 35, 63);
    pdf.text(ctx.settings.institutionName, pageWidth / 2, y, { align: "center" });
    y += 5.8;

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    pdf.setTextColor(91, 100, 120);
    pdf.text(`${ctx.settings.address} · EIIN: ${ctx.settings.eiin}`, pageWidth / 2, y, {
      align: "center",
    });
    y += 4.5;

    pdf.setDrawColor(22, 35, 63);
    pdf.setLineWidth(0.65);
    pdf.line(margin, y, pageWidth - margin, y);
    y += 8.5;

    // Centered Title ("Admit Card") and Exam Name on the next line
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(16);
    pdf.setTextColor(22, 35, 63);
    pdf.text("Admit Card", pageWidth / 2, y, { align: "center" });
    y += 6.5;

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12.5);
    pdf.setTextColor(138, 98, 22);
    pdf.text(resolvedExamName, pageWidth / 2, y, { align: "center" });
    y += 7;

    // Enlarged Student Details Card (Name, Student ID, Roll, Class, Section, Department)
    const cardH = 40;
    pdf.setFillColor(250, 248, 243);
    pdf.setDrawColor(226, 219, 200);
    pdf.setLineWidth(0.35);
    pdf.roundedRect(margin, y, contentWidth, cardH, 1.5, 1.5, "FD");

    const col1X = margin + 5;
    const col2X = margin + contentWidth * 0.54;
    const drawField = (label: string, value: string, x: number, fy: number, maxW: number) => {
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8.2);
      pdf.setTextColor(91, 100, 120);
      pdf.text(label, x, fy);

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(11.8);
      pdf.setTextColor(22, 35, 63);
      let val = value || "—";
      while (val.length > 3 && pdf.getTextWidth(val) > maxW) {
        val = val.slice(0, -2) + "…";
      }
      pdf.text(val, x, fy + 5.2);
    };

    const leftMaxW = contentWidth * 0.48;
    const rightMaxW = contentWidth * 0.42;
    drawField("Student Name", doc.student.fullName, col1X, y + 6.5, leftMaxW);
    drawField("Student ID", doc.student.userId, col2X, y + 6.5, rightMaxW);
    drawField("Roll Number", doc.student.roll, col1X, y + 19.2, leftMaxW);
    drawField("Class", studentClass, col2X, y + 19.2, rightMaxW);
    drawField("Section", studentSection, col1X, y + 31.9, leftMaxW);
    drawField("Department", doc.student.department, col2X, y + 31.9, rightMaxW);
    y += cardH + 7;

    // Registered Courses List with Course Codes (No Exam Routine)
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.setTextColor(22, 35, 63);
    pdf.text(`Registered Courses (${doc.subjects.length})`, margin, y);
    y += 3.5;

    const courseCols = ["Sl", "Course Code", "Course Name", "Type"];
    const courseRows = doc.subjects.map((sub, idx) => [
      String(idx + 1),
      sub.code,
      sub.name,
      sub.isFourthSubject ? "4th Optional" : "Compulsory",
    ]);

    if (courseRows.length === 0) {
      pdf.setDrawColor(226, 219, 200);
      pdf.rect(margin, y, contentWidth, 10, "D");
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9.5);
      pdf.setTextColor(91, 100, 120);
      pdf.text("No courses registered for this department.", pageWidth / 2, y + 6.5, {
        align: "center",
      });
      y += 14;
    } else {
      y = drawTable(
        pdf,
        courseCols,
        courseRows,
        y,
        [14, 34, contentWidth - 82, 34],
        margin,
        pageHeight
      );
    }

    y += 10;
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8.8);
    pdf.setTextColor(71, 85, 105);
    pdf.text(
      "Instructions: Bring this Admit Card and Student ID 15 minutes before the examination.",
      margin,
      y
    );

    const sigY = Math.min(pageHeight - 16, Math.max(y + 22, y + 18));
    if (sigY > pageHeight - 12) {
      pdf.addPage();
      y = 28;
    } else {
      y = sigY;
    }
    pdf.setDrawColor(148, 163, 184);
    pdf.setLineWidth(0.3);
    pdf.line(margin, y, margin + 46, y);
    pdf.line(pageWidth - margin - 50, y, pageWidth - margin, y);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8.8);
    pdf.setTextColor(91, 100, 120);
    pdf.text("Examinee Signature", margin + 23, y + 4.8, { align: "center" });
    pdf.text("Controller of Examinations", pageWidth - margin - 25, y + 4.8, {
      align: "center",
    });

    pdf.save(`admit-card-${slugify(doc.student.roll)}.pdf`);
    return;
  }

  if (doc.type === "routine") {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(16);
    pdf.setTextColor(22, 35, 63);
    pdf.text(ctx.settings.institutionName, pageWidth / 2, y, { align: "center" });
    y += 5.5;

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9.5);
    pdf.setTextColor(91, 100, 120);
    pdf.text(`${ctx.settings.address} · EIIN: ${ctx.settings.eiin}`, pageWidth / 2, y, {
      align: "center",
    });
    y += 4.8;

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(71, 85, 105);
    pdf.text(`Session ${ctx.settings.academicSession}`, pageWidth / 2, y, { align: "center" });
    y += 3.5;

    pdf.setDrawColor(22, 35, 63);
    pdf.setLineWidth(0.6);
    pdf.line(margin, y, pageWidth - margin, y);
    y += 7;

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(13.5);
    pdf.setTextColor(22, 35, 63);
    pdf.text(doc.title, pageWidth / 2, y, { align: "center" });
    y += 5.5;

    if (doc.routineKind === "exam") {
      const cleanExamName = doc.examName?.trim() || "";
      const metaSubParts = [
        doc.department ? `Department: ${doc.department}` : null,
        doc.section ? `Section: ${doc.section}` : null,
      ].filter(Boolean) as string[];

      if (cleanExamName || metaSubParts.length > 0) {
        const boxH =
          (cleanExamName ? 6.6 : 0) + (metaSubParts.length > 0 ? 5.6 : 0) + 3.0;
        pdf.setFillColor(250, 248, 243);
        pdf.setDrawColor(226, 219, 200);
        pdf.setLineWidth(0.25);
        pdf.roundedRect(margin, y, contentWidth, boxH, 1, 1, "FD");
        let textY = y + 5.8;
        if (cleanExamName) {
          pdf.setFont("helvetica", "bold");
          pdf.setFontSize(11.5);
          pdf.setTextColor(22, 35, 63);
          pdf.text(cleanExamName, pageWidth / 2, textY, { align: "center" });
          textY += 5.8;
        }
        if (metaSubParts.length > 0) {
          pdf.setFont("helvetica", "bold");
          pdf.setFontSize(9.2);
          pdf.setTextColor(71, 85, 105);
          pdf.text(metaSubParts.join("   ·   "), pageWidth / 2, textY, { align: "center" });
        }
        y += boxH + 3.5;
      }

      const cols = doc.columns || [];
      const rows = doc.rows || [];
      const weightMap: Record<string, number> = {
        sl: 0.55,
        subject: 1.65,
        class: 1.05,
        date: 1.15,
        time: 1.85,
        room: 1.85,
      };
      const weights = cols.map((c) => weightMap[c.toLowerCase()] || 1.2);
      const sumW = weights.reduce((a, b) => a + b, 0) || 1;
      const colWidths = weights.map((w) => (w / sumW) * contentWidth);

      y = drawTable(pdf, cols, rows, y, colWidths, margin, pageHeight, {
        routineKind: "exam",
      });
    } else if (doc.routineKind === "class" && doc.sections) {
      if (doc.sections.length === 0) {
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(10);
        pdf.setTextColor(91, 100, 120);
        pdf.text("No class periods scheduled.", pageWidth / 2, y + 6, { align: "center" });
        y += 14;
      } else {
        doc.sections.forEach((sec) => {
          if (y + 30 > pageHeight - 16) {
            pdf.addPage();
            y = 16;
          }
          pdf.setFillColor(250, 248, 243);
          pdf.setDrawColor(226, 219, 200);
          pdf.setLineWidth(0.25);
          pdf.roundedRect(margin, y, contentWidth, 7.8, 1, 1, "FD");
          pdf.setFont("helvetica", "bold");
          pdf.setFontSize(9.2);
          pdf.setTextColor(22, 35, 63);
          pdf.text(
            `Year: ${sec.year}   ·   Section: ${sec.section}   ·   Department: ${sec.department}`,
            margin + 3,
            y + 5.2
          );
          y += 9.5;

          const weightMap: Record<string, number> = {
            period: 0.72,
            time: 1.15,
            teacher: 1.55,
          };
          const weights = sec.columns.map((c) => weightMap[c.toLowerCase()] || 1.05);
          const sumW = weights.reduce((a, b) => a + b, 0) || 1;
          const colWidths = weights.map((w) => (w / sumW) * contentWidth);

          y = drawTable(pdf, sec.columns, sec.rows, y, colWidths, margin, pageHeight, {
            routineKind: "class",
          });
          y += 6;
        });
      }
    }

    const sigY = Math.min(pageHeight - 14, Math.max(y + 14, y + 10));
    if (sigY > pageHeight - 12) {
      pdf.addPage();
      y = 26;
    } else {
      y = sigY;
    }
    pdf.setDrawColor(148, 163, 184);
    pdf.setLineWidth(0.3);
    pdf.line(pageWidth - margin - 48, y, pageWidth - margin, y);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8.5);
    pdf.setTextColor(91, 100, 120);
    pdf.text(
      doc.routineKind === "exam" ? "Controller of Examinations" : "Principal / Registrar",
      pageWidth - margin - 24,
      y + 4.5,
      { align: "center" }
    );

    const filePrefix =
      doc.routineKind === "exam"
        ? `exam-routine-${slugify(doc.examName || "schedule")}`
        : "weekly-class-routine";
    pdf.save(`${filePrefix}.pdf`);
    return;
  }

  // Non-routine official documents (Receipt, Transcript, Admit Card, Salary Slip, Report)
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(15);
  pdf.setTextColor(22, 35, 63);
  pdf.text(ctx.settings.institutionName, margin, y);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.text(`SESSION ${ctx.settings.academicSession}`, pageWidth - margin, y, { align: "right" });
  y += 5;

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(91, 100, 120);
  pdf.text(`${ctx.settings.address} · EIIN: ${ctx.settings.eiin}`, margin, y);
  y += 4;
  pdf.setDrawColor(22, 35, 63);
  pdf.setLineWidth(0.6);
  pdf.line(margin, y, pageWidth - margin, y);
  y += 7;

  if (doc.type === "receipt") {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12.5);
    pdf.setTextColor(22, 35, 63);
    pdf.text("Official Fee Money Receipt", margin, y);
    y += 6;

    pdf.setFillColor(250, 248, 243);
    pdf.setDrawColor(226, 219, 200);
    pdf.roundedRect(margin, y, contentWidth, 14, 1, 1, "FD");
    pdf.setFontSize(9.5);
    pdf.text(`Receipt No: ${doc.payment.receiptNo}`, margin + 4, y + 5.5);
    pdf.text(`Date & Method: ${doc.payment.date} · ${doc.payment.method}`, margin + 4, y + 10.8);
    y += 18;

    pdf.setFont("helvetica", "normal");
    pdf.text(`Student Name: ${doc.payment.studentName}`, margin, y);
    pdf.text(`Roll ${doc.payment.roll} · ${doc.payment.classSection}`, pageWidth - margin, y, {
      align: "right",
    });
    y += 7;

    y = drawTable(
      pdf,
      ["Fee Particular", "Amount Paid (BDT)"],
      [
        [doc.payment.feeHead, formatBDT(doc.payment.amount)],
        ["Total Paid (BDT)", formatBDT(doc.payment.amount)],
      ],
      y,
      [contentWidth * 0.7, contentWidth * 0.3],
      margin,
      pageHeight
    );
    y += 16;
    pdf.setDrawColor(148, 163, 184);
    pdf.line(margin, y, margin + 44, y);
    pdf.line(pageWidth - margin - 44, y, pageWidth - margin, y);
    pdf.setFontSize(8.5);
    pdf.setTextColor(91, 100, 120);
    pdf.text("Accounts Officer", margin + 22, y + 4.5, { align: "center" });
    pdf.text("Guardian / Student", pageWidth - margin - 22, y + 4.5, { align: "center" });
    pdf.save(`receipt-${slugify(doc.payment.receiptNo)}.pdf`);
    return;
  }

  if (doc.type === "salary-slip") {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12.5);
    pdf.setTextColor(22, 35, 63);
    pdf.text("Official Payroll Payslip", margin, y);
    y += 6;
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9.5);
    pdf.text(`Employee: ${doc.salary.staffName} (${doc.salary.designation})`, margin, y);
    y += 5.2;
    pdf.text(`Salary Period: ${doc.salary.month} · Status: ${doc.salary.status}`, margin, y);
    y += 7;
    drawTable(
      pdf,
      ["Component", "Amount (BDT)"],
      [
        ["Basic Salary", formatBDT(doc.salary.baseSalary)],
        ["Allowances & Benefits", `+${formatBDT(doc.salary.allowance)}`],
        ["Deductions", `-${formatBDT(doc.salary.deduction)}`],
        ["Net Payable Salary", formatBDT(doc.salary.netSalary)],
      ],
      y,
      [contentWidth * 0.7, contentWidth * 0.3],
      margin,
      pageHeight
    );
    pdf.save(`salary-slip-${slugify(doc.salary.staffName)}-${slugify(doc.salary.month)}.pdf`);
    return;
  }

  // Report document (Banner + KPI cards + Tables + Extra overview tables + Footer + Signatures)
  const dateLabel = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });

  // Banner Card matching preview
  const bannerH = 16.5;
  pdf.setFillColor(250, 248, 243);
  pdf.setDrawColor(226, 219, 200);
  pdf.setLineWidth(0.3);
  pdf.roundedRect(margin, y, contentWidth, bannerH, 1.2, 1.2, "FD");

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(12);
  pdf.setTextColor(22, 35, 63);
  pdf.text(doc.title, margin + 4, y + 6.4);

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.2);
  pdf.setTextColor(91, 100, 120);
  pdf.text(doc.subtitle, margin + 4, y + 12.2, { maxWidth: contentWidth * 0.68 });

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.2);
  pdf.setTextColor(71, 85, 105);
  pdf.text(`Prepared by: ${doc.generatedBy}`, pageWidth - margin - 4, y + 6.4, { align: "right" });
  pdf.text(dateLabel, pageWidth - margin - 4, y + 12.2, { align: "right" });
  y += bannerH + 5;

  // KPI Grid (4 per row) matching preview
  if (doc.kpis && doc.kpis.length > 0) {
    const perRow = 4;
    const gap = 3;
    const cardW = (contentWidth - gap * (perRow - 1)) / perRow;
    const cardH = 15.5;

    for (let i = 0; i < doc.kpis.length; i += perRow) {
      if (y + cardH > pageHeight - 20) {
        pdf.addPage();
        y = 16;
      }
      const chunk = doc.kpis.slice(i, i + perRow);
      chunk.forEach((k, idx) => {
        const kx = margin + idx * (cardW + gap);
        pdf.setFillColor(250, 248, 243);
        pdf.setDrawColor(226, 219, 200);
        pdf.setLineWidth(0.28);
        pdf.roundedRect(kx, y, cardW, cardH, 1.2, 1.2, "FD");

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(7.5);
        pdf.setTextColor(71, 85, 105);
        let lbl = k.label;
        while (lbl.length > 3 && pdf.getTextWidth(lbl) > cardW - 5) {
          lbl = lbl.slice(0, -2) + "…";
        }
        pdf.text(lbl, kx + 2.8, y + 5.2);

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(10.5);
        pdf.setTextColor(22, 35, 63);
        let val = k.value;
        while (val.length > 3 && pdf.getTextWidth(val) > cardW - 5) {
          val = val.slice(0, -2) + "…";
        }
        pdf.text(val, kx + 2.8, y + 11.8);
      });
      y += cardH + 3.5;
    }
    y += 1.5;
  }

  const computeColWidths = (cols: string[], rows: string[][]): number[] => {
    const weights = cols.map((col, idx) => {
      const maxCellLen = rows.reduce(
        (max, r) => Math.max(max, String(r[idx] ?? "").length),
        col.length
      );
      return Math.min(34, Math.max(8, maxCellLen));
    });
    const sum = weights.reduce((a, b) => a + b, 0) || 1;
    return weights.map((w) => (w / sum) * contentWidth);
  };

  if (doc.sectionHeading) {
    if (y + 22 > pageHeight - 16) {
      pdf.addPage();
      y = 16;
    }
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9.8);
    pdf.setTextColor(22, 35, 63);
    pdf.text(doc.sectionHeading, margin, y);
    y += 3.5;
  }

  y = drawTable(
    pdf,
    doc.columns,
    doc.rows,
    y,
    computeColWidths(doc.columns, doc.rows),
    margin,
    pageHeight
  );

  if (doc.extraTables && doc.extraTables.length > 0) {
    doc.extraTables.forEach((tbl) => {
      y += 6;
      if (y + 26 > pageHeight - 18) {
        pdf.addPage();
        y = 16;
      }
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(9.8);
      pdf.setTextColor(22, 35, 63);
      pdf.text(tbl.title, margin, y);
      y += 3.5;

      y = drawTable(
        pdf,
        tbl.columns,
        tbl.rows,
        y,
        computeColWidths(tbl.columns, tbl.rows),
        margin,
        pageHeight
      );
    });
  }

  if (doc.footerNote) {
    y += 5.5;
    if (y + 12 > pageHeight - 16) {
      pdf.addPage();
      y = 16;
    }
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8.2);
    pdf.setTextColor(71, 85, 105);
    const wrappedNote = pdf.splitTextToSize(doc.footerNote, contentWidth) as string[];
    pdf.text(wrappedNote, margin, y);
    y += wrappedNote.length * 4;
  }

  const reportSigY = Math.min(pageHeight - 14, y + 16);
  if (reportSigY > pageHeight - 14 || y + 18 > pageHeight - 10) {
    pdf.addPage();
    y = 28;
  } else {
    y = reportSigY;
  }
  pdf.setDrawColor(148, 163, 184);
  pdf.setLineWidth(0.3);
  pdf.line(margin, y, margin + 46, y);
  pdf.line(pageWidth - margin - 46, y, pageWidth - margin, y);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.5);
  pdf.setTextColor(91, 100, 120);
  pdf.text("Prepared By", margin + 23, y + 4.5, { align: "center" });
  pdf.text("Principal / Registrar", pageWidth - margin - 23, y + 4.5, { align: "center" });

  pdf.save(`${slugify(doc.title)}.pdf`);
}
