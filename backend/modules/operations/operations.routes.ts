/**
 * Campus Operations REST Routes
 * Covers Attendance, Fees & Payments, Routine & Exams, Marks & Results, Assignments, Notices, and Institution Settings.
 */
import { Router } from "express";
import {
  ALL_STUDENT_PERMISSIONS,
  ALL_TEACHER_PERMISSIONS,
  isMainExamName,
  type AuthUser,
  type NoticeAudience,
  type PaymentMethod,
  type StudentPermissionKey,
  type TeacherPermissionKey,
  type UserRole,
} from "../../../frontend/src/types/cms";
import { resetDatabaseToSeed } from "../../config/database";
import {
  requireAdminPermission,
  requireAuth,
  requireRoles,
  type AuthenticatedRequest,
} from "../../middleware/auth.middleware";
import { catchAsync } from "../../utils/catchAsync";
import { StudentModel, TeacherModel } from "../academic/academic.model";
import { InstitutionSettingsModel, NotificationModel } from "../settings/settings.model";
import {
  doesNotificationMatchUser,
  insertAdminAudit,
  insertNotification,
  loadCmsStateForUser,
} from "../settings/stateSnapshot.service";
import {
  AcademicCalendarEventModel,
  AssignmentModel,
  AttendanceCondonationModel,
  AttendanceLockModel,
  AttendanceRecordModel,
  DueItemModel,
  ExamScheduleModel,
  ExamSeatPlanModel,
  FeeHeadModel,
  FeePaymentModel,
  FinanceEntryModel,
  NoticeModel,
  RoutineSlotModel,
  SalaryRecordModel,
  StudentMarkModel,
  StudyMaterialModel,
} from "./operations.model";


function ensureTeacherAccess(
  user: AuthUser,
  requiredPerm: TeacherPermissionKey,
  classSection?: string
): string | null {
  if (user.role !== "teacher") return null;
  const perms = user.teacherPermissions ?? ALL_TEACHER_PERMISSIONS;
  if (!perms.includes(requiredPerm)) {
    return `Access denied: '${requiredPerm}' section is disabled for your account by the Super Admin.`;
  }
  if (classSection) {
    const allowedClasses = user.assignedClasses || [];
    if (allowedClasses.length === 0) {
      return "Access denied: No class sections are assigned to your profile.";
    }
    if (!allowedClasses.includes(classSection)) {
      return `Access denied: You can only operate on assigned sections (${allowedClasses.join(", ")}).`;
    }
  }
  return null;
}

function ensureStudentAccess(user: AuthUser, requiredPerm: StudentPermissionKey): string | null {
  if (user.role !== "student") return null;
  const perms = user.studentPermissions ?? ALL_STUDENT_PERMISSIONS;
  if (!perms.includes(requiredPerm)) {
    return `Access denied: '${requiredPerm}' section is disabled for your student account by the Administration.`;
  }
  return null;
}

export const operationsRoutes = Router();
operationsRoutes.use(requireAuth);

// ─── ATTENDANCE ─────────────────────────────────────────────────────────────
operationsRoutes.post(
  "/attendance",
  requireRoles("teacher", "admin"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.role === "admin" && !user.isSuperAdmin && !user.permissions?.includes("attendance")) {
      res.status(403).json({ error: "Attendance permission required" });
      return;
    }
    const date = String(req.body?.date || "");
    const classSection = String(req.body?.classSection || "");
    const teacherErr = ensureTeacherAccess(user, "attendance", classSection);
    if (teacherErr) {
      res.status(403).json({ error: teacherErr });
      return;
    }
    const department = String(req.body?.department || "Science");
    const subject = String(req.body?.subject || "");
    const teacherId = req.body?.teacherId ? String(req.body.teacherId) : user.id;
    const rawEntries = req.body?.entries && typeof req.body.entries === "object" ? req.body.entries : {};
    const entries: Record<string, "P" | "A"> = {};
    for (const [k, v] of Object.entries(rawEntries)) {
      entries[String(k)] = v === "A" ? "A" : "P";
    }

    const lockKey = `${date}__${classSection}`;
    const isLocked = await AttendanceLockModel.findById(lockKey).lean();
    if (isLocked) {
      res.status(423).json({
        error: `${classSection} attendance for ${date} has been finalized and locked.`,
      });
      return;
    }

    const recordId = req.body?.id ? String(req.body.id).trim() : "";
    const existing = recordId
      ? await AttendanceRecordModel.findById(recordId).lean()
      : await AttendanceRecordModel.findOne({ date, classSection, subject }).lean();
    if (existing) {
      await AttendanceRecordModel.updateOne(
        { _id: existing._id },
        { $set: { date, classSection, department, subject, teacherId, entries } }
      );
    } else {
      await AttendanceRecordModel.create({
        _id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        date,
        classSection,
        department,
        subject,
        teacherId,
        entries,
      });
    }

    const values = Object.values(entries);
    const presentCount = values.filter((v) => v === "P").length;

    await insertAdminAudit(user, {
      action: existing ? "Attendance Updated" : "Attendance Recorded",
      target: `${classSection} · ${subject}`,
      details: `${existing ? "Updated" : "Saved"} roll call for ${date} (${presentCount}/${values.length} present).`,
    });

    res.json({ state: await loadCmsStateForUser(user) });
  })
);

operationsRoutes.patch(
  "/attendance/threshold",
  requireAdminPermission("attendance"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const threshold = Math.max(50, Math.min(95, Math.round(Number(req.body?.threshold) || 75)));
    await InstitutionSettingsModel.updateOne(
      { _id: "singleton" },
      { $set: { attendancePolicyThreshold: threshold } }
    );
    await insertAdminAudit(req.authUser!, {
      action: "Attendance Policy Updated",
      target: `Threshold ${threshold}%`,
      details: `Updated campus exam attendance minimum threshold to ${threshold}%.`,
    });
    res.json({ threshold, state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.post(
  "/attendance/lock",
  requireAdminPermission("attendance"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const date = String(req.body?.date || "");
    const classSection = String(req.body?.classSection || "");
    const key = `${date}__${classSection}`;
    const existing = await AttendanceLockModel.findById(key).lean();
    if (existing) {
      await AttendanceLockModel.deleteOne({ _id: key });
    } else {
      await AttendanceLockModel.create({ _id: key });
    }
    await insertAdminAudit(req.authUser!, {
      action: existing ? "Attendance Register Unlocked" : "Attendance Register Locked",
      target: `${classSection} (${date})`,
      details: `${existing ? "Unlocked" : "Finalized and locked"} attendance sheet for ${date}.`,
    });
    res.json({ locked: !existing, state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.post(
  "/attendance/condonations",
  requireAdminPermission("attendance"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const studentId = String(req.body?.studentId || "");
    const cleanReason = String(req.body?.reason || "").trim() || "Medical / Special Administrative Leave";
    const clearedAt = new Date().toISOString().slice(0, 10);
    const student = await StudentModel.findById(studentId).lean();

    await AttendanceCondonationModel.updateOne(
      { _id: studentId },
      { $set: { reason: cleanReason, clearedBy: req.authUser!.name, clearedAt } },
      { upsert: true }
    );
    await insertAdminAudit(req.authUser!, {
      action: "Attendance Condonation Granted",
      target: student ? `${student.fullName} (Roll ${student.roll} · ${student.userId})` : studentId,
      details: `Approved attendance shortage clearance: ${cleanReason}.`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.delete(
  "/attendance/condonations/:studentId",
  requireAdminPermission("attendance"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const studentId = String(req.params.studentId);
    const student = await StudentModel.findById(studentId).lean();
    await AttendanceCondonationModel.deleteOne({ _id: studentId });
    await insertAdminAudit(req.authUser!, {
      action: "Attendance Condonation Revoked",
      target: student ? `${student.fullName} (Roll ${student.roll} · ${student.userId})` : studentId,
      details: `Removed attendance shortage clearance.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.post(
  "/attendance/warning/:studentId",
  requireAdminPermission("attendance"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const student = await StudentModel.findById(String(req.params.studentId)).lean();
    if (!student) {
      res.status(404).json({ error: "Student not found" });
      return;
    }
    const settings = await InstitutionSettingsModel.findById("singleton").lean();
    await insertAdminAudit(req.authUser!, {
      action: "Attendance Warning Sent",
      target: `${student.fullName} (Roll ${student.roll} · ${student.userId})`,
      details: `Issued low-attendance alert below ${settings?.attendancePolicyThreshold ?? 75}% threshold.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

// ─── FEES & PAYMENTS ─────────────────────────────────────────────────────────
operationsRoutes.post(
  "/fee-heads",
  requireAdminPermission("fees_setup"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const name = String(req.body?.name || "").trim();
    const appliesTo = String(req.body?.appliesTo || "All Students");
    const amount = Number(req.body?.amount) || 0;
    const frequency = req.body?.frequency || "Monthly";
    await FeeHeadModel.create({
      _id: `fh-${Date.now()}`,
      name,
      appliesTo,
      amount,
      frequency,
    });
    await insertAdminAudit(req.authUser!, {
      action: "Fee Structure Created",
      target: `${name} (${appliesTo})`,
      details: `Added ${frequency} fee head of BDT ${amount.toLocaleString()}.`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.patch(
  "/fee-heads/:id",
  requireAdminPermission("fees_setup"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const existing = await FeeHeadModel.findById(id).lean();
    if (!existing) {
      res.status(404).json({ error: "Fee head not found" });
      return;
    }
    const patch = req.body || {};
    const nextName = patch.name !== undefined ? String(patch.name) : existing.name;
    const nextAmount = patch.amount !== undefined ? Number(patch.amount) : existing.amount;
    await FeeHeadModel.updateOne(
      { _id: id },
      {
        $set: {
          name: nextName,
          appliesTo: patch.appliesTo !== undefined ? String(patch.appliesTo) : existing.appliesTo,
          amount: nextAmount,
          frequency: patch.frequency !== undefined ? patch.frequency : existing.frequency,
        },
      }
    );
    await insertAdminAudit(req.authUser!, {
      action: "Fee Structure Updated",
      target: nextName,
      details: `Updated fee head amount to BDT ${Number(nextAmount).toLocaleString()}.`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.delete(
  "/fee-heads/:id",
  requireAdminPermission("fees_setup"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const existing = await FeeHeadModel.findById(id).lean();
    await FeeHeadModel.deleteOne({ _id: id });
    await insertAdminAudit(req.authUser!, {
      action: "Fee Structure Deleted",
      target: existing?.name || id,
      details: `Removed fee head ${existing?.name || id} from fee structure.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.post(
  "/dues",
  requireAdminPermission("fees_setup", "fee_collection"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const feeHead = String(req.body?.feeHead || "").trim();
    const amount = Number(req.body?.amount);
    const studentId = String(req.body?.studentId || "").trim();
    const classSection = String(req.body?.classSection || "").trim();
    const since =
      String(req.body?.since || "").trim() ||
      new Date().toLocaleDateString("en-US", { month: "short", year: "numeric" });

    if (!feeHead || !amount || amount <= 0) {
      res.status(400).json({ error: "Fee head and positive amount are required." });
      return;
    }

    const targets = studentId
      ? await StudentModel.find({ _id: studentId }).lean()
      : classSection
        ? await StudentModel.find({ classSection }).lean()
        : [];

    if (targets.length === 0) {
      res.status(404).json({ error: "No matching student(s) found for fee invoice." });
      return;
    }

    const baseTs = Date.now();
    const category = req.body?.category === "Fine" ? "Fine" : "Fee";
    await DueItemModel.insertMany(
      targets.map((stu, idx) => ({
        _id: `due-${baseTs}-${idx}`,
        studentId: stu._id,
        studentName: stu.fullName,
        roll: stu.roll,
        feeHead,
        category,
        amount,
        paidAmount: 0,
        since,
      }))
    );

    await StudentModel.updateMany(
      { _id: { $in: targets.map((s) => s._id) }, status: "Active" },
      { $set: { status: "Fee Due" } }
    );

    await insertAdminAudit(req.authUser!, {
      action: category === "Fine" ? "Fine Issued" : "Fee Due Issued",
      target:
        targets.length === 1
          ? `${targets[0].fullName} (Roll ${targets[0].roll} · ${targets[0].userId})`
          : `${classSection} (${targets.length} students)`,
      details: `Issued ${feeHead} (${category}) of BDT ${amount.toLocaleString()} for ${since}.`,
    });

    res.json({ count: targets.length, state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.post(
  "/payments",
  requireRoles("admin", "student"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const studentId = String(req.body?.studentId || "");
    const feeHead = String(req.body?.feeHead || "");
    const numericAmount = Number(req.body?.amount);
    const rawMethod = String(req.body?.method || "Cash");
    const allowedMethods: PaymentMethod[] = ["Cash", "bKash", "Bank Transfer", "SSLCommerz", "Stripe"];
    if (!allowedMethods.includes(rawMethod as PaymentMethod)) {
      res.status(400).json({ error: "Unsupported payment method" });
      return;
    }
    const method = rawMethod as PaymentMethod;
    const note = req.body?.note ? String(req.body.note) : undefined;

    if (user.role === "admin" && !user.isSuperAdmin && !user.permissions?.includes("fee_collection")) {
      res.status(403).json({ error: "Fee collection permission required" });
      return;
    }
    if (user.role === "student") {
      const studentPermErr = ensureStudentAccess(user, "fees");
      if (studentPermErr) {
        res.status(403).json({ error: studentPermErr });
        return;
      }
      if (user.id !== studentId) {
        res.status(403).json({ error: "Students can only submit payments for their own account" });
        return;
      }
    }
    if (!numericAmount || numericAmount <= 0) {
      res.status(400).json({ error: "Valid payment amount is required" });
      return;
    }

    const student = await StudentModel.findById(studentId).lean();
    if (!student) {
      res.status(404).json({ error: "Student not found" });
      return;
    }

    const receiptNo = `RCP-2026-${Math.floor(8100 + Math.random() * 1899)}`;
    const todayLabel = new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });

    await FeePaymentModel.create({
      _id: `pay-${Date.now()}`,
      receiptNo,
      studentId: student._id,
      studentName: student.fullName,
      roll: student.roll,
      classSection: student.classSection,
      feeHead,
      amount: numericAmount,
      method,
      date: todayLabel,
      note,
      createdAtMs: Date.now(),
    });

    const dues = await DueItemModel.find({ studentId: student._id }).sort({ createdAt: 1 }).lean();
    const targetDueId = req.body?.dueId ? String(req.body.dueId) : "";
    const payAllDues = Boolean(req.body?.payAllDues);
    let leftToApply = numericAmount;

    const applyToDue = async (d: (typeof dues)[number]) => {
      if (leftToApply <= 0) return;
      const unpaid = Math.max(0, Number(d.amount) - Number(d.paidAmount));
      if (unpaid <= 0) {
        await DueItemModel.deleteOne({ _id: d._id });
        return;
      }
      const applied = Math.min(unpaid, leftToApply);
      leftToApply -= applied;
      if (unpaid - applied <= 0) {
        await DueItemModel.deleteOne({ _id: d._id });
      } else {
        await DueItemModel.updateOne(
          { _id: d._id },
          { $set: { paidAmount: Number(d.paidAmount) + applied } }
        );
      }
    };

    if (targetDueId) {
      const exact = dues.find((d) => String(d._id) === targetDueId);
      if (exact) await applyToDue(exact);
    } else if (payAllDues) {
      for (const d of dues) {
        if (leftToApply <= 0) break;
        await applyToDue(d);
      }
    } else {
      for (const d of dues) {
        if (leftToApply <= 0) break;
        if (d.feeHead === feeHead || feeHead.includes(d.feeHead) || d.feeHead.includes(feeHead)) {
          await applyToDue(d);
        }
      }
    }

    const leftDue = await DueItemModel.findOne({ studentId: student._id }).lean();
    if (!leftDue && student.status === "Fee Due") {
      await StudentModel.updateOne({ _id: student._id }, { $set: { status: "Active" } });
    }

    await insertAdminAudit(user, {
      action: "Fee Payment Collected",
      target: `${student.fullName} (Roll ${student.roll} · ${student.userId})`,
      details: `Collected BDT ${numericAmount.toLocaleString()} for ${feeHead} via ${method} (Receipt ${receiptNo}).`,
    });

    res.json({ receiptNo, state: await loadCmsStateForUser(user) });
  })
);

operationsRoutes.patch(
  "/dues/:id/waive",
  requireAdminPermission("fee_collection", "fees_setup"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const due = await DueItemModel.findById(id).lean();
    if (!due) {
      res.status(404).json({ error: "Due invoice not found." });
      return;
    }

    const remaining = Math.max(0, Number(due.amount) - Number(due.paidAmount));
    const requestedWaiver = Number(req.body?.waiveAmount);
    const waiveAmount =
      requestedWaiver > 0 ? Math.min(remaining, Math.round(requestedWaiver)) : remaining;
    const reason = String(req.body?.reason || "").trim() || "Scholarship / Fee Waiver";

    if (waiveAmount <= 0) {
      res.status(400).json({ error: "Provide a valid waiver amount." });
      return;
    }

    const afterRemaining = remaining - waiveAmount;
    if (afterRemaining <= 0) {
      await DueItemModel.deleteOne({ _id: id });
    } else {
      await DueItemModel.updateOne(
        { _id: id },
        { $set: { paidAmount: Number(due.paidAmount) + waiveAmount } }
      );
    }

    const leftDue = await DueItemModel.findOne({ studentId: due.studentId }).lean();
    if (!leftDue) {
      await StudentModel.updateOne(
        { _id: due.studentId, status: "Fee Due" },
        { $set: { status: "Active" } }
      );
    }

    const student = await StudentModel.findById(due.studentId).lean();

    await insertAdminAudit(req.authUser!, {
      action: "Fee Waiver / Concession Applied",
      target: student
        ? `${student.fullName} (Roll ${student.roll} · ${student.userId})`
        : `${due.studentName} (Roll ${due.roll})`,
      details: `Waived BDT ${waiveAmount.toLocaleString()} on ${due.feeHead} (${reason}).`,
    });

    res.json({ waivedAmount: waiveAmount, state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.delete(
  "/dues/:id",
  requireAdminPermission("fee_collection", "fees_setup"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const due = await DueItemModel.findById(id).lean();
    if (!due) {
      res.status(404).json({ error: "Due invoice not found." });
      return;
    }

    await DueItemModel.deleteOne({ _id: id });
    const leftDue = await DueItemModel.findOne({ studentId: due.studentId }).lean();
    if (!leftDue) {
      await StudentModel.updateOne(
        { _id: due.studentId, status: "Fee Due" },
        { $set: { status: "Active" } }
      );
    }

    const student = await StudentModel.findById(due.studentId).lean();
    await insertAdminAudit(req.authUser!, {
      action: "Due Invoice Cancelled",
      target: student
        ? `${student.fullName} (Roll ${student.roll} · ${student.userId})`
        : `${due.studentName} (Roll ${due.roll})`,
      details: `Cancelled open ${due.category || "Fee"} invoice for ${due.feeHead} (BDT ${Math.max(
        0,
        Number(due.amount) - Number(due.paidAmount)
      ).toLocaleString()}).`,
      severity: "warning",
    });

    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.post(
  "/dues/:studentId/remind",
  requireAdminPermission("fee_collection", "fees_setup"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const studentId = String(req.params.studentId);
    const student = await StudentModel.findById(studentId).lean();
    if (!student) {
      res.status(404).json({ error: "Student not found." });
      return;
    }

    const dues = await DueItemModel.find({ studentId }).lean();
    const totalPending = dues.reduce(
      (sum, d) => sum + Math.max(0, Number(d.amount) - Number(d.paidAmount)),
      0
    );
    if (totalPending <= 0) {
      res.status(400).json({ error: "This student has no pending dues to remind." });
      return;
    }

    await insertAdminAudit(req.authUser!, {
      action: "Fee Reminder Dispatched",
      target: `${student.fullName} (Roll ${student.roll} · ${student.userId})`,
      details: `Sent payment reminder for outstanding balance of BDT ${totalPending.toLocaleString()}.`,
    });

    res.json({ totalPending, state: await loadCmsStateForUser(req.authUser!) });
  })
);

// ─── ROUTINE & EXAMS ─────────────────────────────────────────────────────────
function canManageRoutineOrSection(user: AuthUser): boolean {
  return (
    user.role === "admin" &&
    (Boolean(user.isSuperAdmin) ||
      Boolean(user.permissions?.includes("routine")) ||
      Boolean(user.permissions?.includes("class")))
  );
}

operationsRoutes.post(
  "/routine",
  requireRoles("admin"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (!canManageRoutineOrSection(user)) {
      res.status(403).json({ error: "Class & Section or Routine permission required" });
      return;
    }

    const teacherId = String(req.body?.teacherId || "").trim();
    let teacherName = String(req.body?.teacherName || "").trim();
    if (teacherId) {
      const teacherDoc = await TeacherModel.findById(teacherId).lean();
      if (teacherDoc) {
        teacherName = teacherDoc.fullName;
      }
    }

    const classSection = String(req.body?.classSection || "").trim();
    const period = Number(req.body?.period) || 1;
    const time = String(req.body?.time || "").trim();
    const room = String(req.body?.room || "").trim();
    if (!classSection || !time) {
      res.status(400).json({ error: "Class section and time slot are required" });
      return;
    }

    await RoutineSlotModel.create({
      _id: `rt-${Date.now()}`,
      classSection,
      period,
      time,
      room,
      teacherId,
      teacherName,
      sat: String(req.body?.sat || "—"),
      sun: String(req.body?.sun || "—"),
      mon: String(req.body?.mon || "—"),
      tue: String(req.body?.tue || "—"),
      wed: String(req.body?.wed || "—"),
      thu: String(req.body?.thu || "—"),
    });
    await insertAdminAudit(user, {
      action: "Class Routine Updated",
      target: `${classSection} · Period ${period}`,
      details: `Added routine period ${period} (${time}${room ? ` · Room ${room}` : ""}).`,
    });
    res.json({ state: await loadCmsStateForUser(user) });
  })
);

operationsRoutes.patch(
  "/routine/:id",
  requireRoles("admin"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (!canManageRoutineOrSection(user)) {
      res.status(403).json({ error: "Class & Section or Routine permission required" });
      return;
    }

    const id = String(req.params.id);
    const existing = await RoutineSlotModel.findById(id).lean();
    if (!existing) {
      res.status(404).json({ error: "Routine period slot not found" });
      return;
    }

    let nextTeacherId = existing.teacherId || "";
    let nextTeacherName = existing.teacherName || "";
    if (req.body?.teacherId !== undefined) {
      nextTeacherId = String(req.body.teacherId || "").trim();
      if (!nextTeacherId) {
        nextTeacherName = "";
      } else {
        const teacherDoc = await TeacherModel.findById(nextTeacherId).lean();
        nextTeacherName = teacherDoc
          ? teacherDoc.fullName
          : String(req.body?.teacherName || existing.teacherName || "").trim();
      }
    } else if (req.body?.teacherName !== undefined) {
      nextTeacherName = String(req.body.teacherName || "").trim();
    }

    await RoutineSlotModel.updateOne(
      { _id: id },
      {
        $set: {
          classSection:
            req.body?.classSection !== undefined
              ? String(req.body.classSection).trim()
              : existing.classSection,
          period:
            req.body?.period !== undefined
              ? Number(req.body.period) || existing.period
              : existing.period,
          time: req.body?.time !== undefined ? String(req.body.time).trim() : existing.time,
          room: req.body?.room !== undefined ? String(req.body.room).trim() : existing.room || "",
          teacherId: nextTeacherId,
          teacherName: nextTeacherName,
          sat: req.body?.sat !== undefined ? String(req.body.sat || "—") : existing.sat,
          sun: req.body?.sun !== undefined ? String(req.body.sun || "—") : existing.sun,
          mon: req.body?.mon !== undefined ? String(req.body.mon || "—") : existing.mon,
          tue: req.body?.tue !== undefined ? String(req.body.tue || "—") : existing.tue,
          wed: req.body?.wed !== undefined ? String(req.body.wed || "—") : existing.wed,
          thu: req.body?.thu !== undefined ? String(req.body.thu || "—") : existing.thu,
        },
      }
    );

    await insertAdminAudit(user, {
      action: "Class Routine Updated",
      target: `${existing.classSection} · Period ${existing.period}`,
      details: `Updated timetable subjects/room/teacher for ${existing.classSection} Period ${existing.period}.`,
    });

    res.json({ state: await loadCmsStateForUser(user) });
  })
);

operationsRoutes.delete(
  "/routine/:id",
  requireRoles("admin"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (!canManageRoutineOrSection(user)) {
      res.status(403).json({ error: "Class & Section or Routine permission required" });
      return;
    }
    const id = String(req.params.id);
    const existing = await RoutineSlotModel.findById(id).lean();
    await RoutineSlotModel.deleteOne({ _id: id });
    await insertAdminAudit(user, {
      action: "Class Routine Slot Removed",
      target: existing ? `${existing.classSection} · Period ${existing.period}` : id,
      details: `Removed routine period slot.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(user) });
  })
);

operationsRoutes.post(
  "/exams",
  requireRoles("teacher", "admin"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (
      user.role === "admin" &&
      !user.isSuperAdmin &&
      !user.permissions?.includes("routine") &&
      !user.permissions?.includes("exam_seat_plan")
    ) {
      res.status(403).json({ error: "Routine or Exam Control permission required" });
      return;
    }

    const examName = String(req.body?.examName || "").trim();
    const subject = String(req.body?.subject || "").trim();
    const classSection = String(req.body?.classSection || "").trim();
    const room = String(req.body?.room || "").trim();
    const date = String(req.body?.date || "").trim();
    const isoDate = String(req.body?.isoDate || "").trim();
    const time = String(req.body?.time || "").trim();
    const topic = String(req.body?.topic || "").trim();
    const totalMarks =
      req.body?.totalMarks !== undefined && req.body?.totalMarks !== ""
        ? Number(req.body.totalMarks)
        : undefined;

    if (!examName || !subject || !classSection || !time || (!date && !isoDate)) {
      res.status(400).json({ error: "Exam type, subject, class, date, and time are required" });
      return;
    }

    const requestedCategory =
      req.body?.category === "main-exam" || isMainExamName(examName) ? "main-exam" : "class-exam";

    if (user.role === "teacher") {
      const teacherErr = ensureTeacherAccess(user, "routine", classSection);
      if (teacherErr) {
        res.status(403).json({ error: teacherErr });
        return;
      }
      if (requestedCategory === "main-exam" || isMainExamName(examName)) {
        res.status(403).json({
          error: "Board and main term exams are scheduled by Exam Control. Teachers can schedule Class Tests and Viva / Oral Exams.",
        });
        return;
      }
    }

    const formattedDate =
      date ||
      new Date(isoDate + "T00:00:00").toLocaleDateString("en-US", {
        month: "short",
        day: "2-digit",
        year: "numeric",
      });

    await ExamScheduleModel.create({
      _id: `ex-${Date.now()}`,
      examName,
      category: user.role === "teacher" ? "class-exam" : requestedCategory,
      subject,
      classSection,
      topic,
      totalMarks,
      room: room || "Classroom",
      date: formattedDate,
      isoDate: isoDate || formattedDate,
      time,
      invigilator:
        req.body?.invigilator !== undefined
          ? String(req.body.invigilator).trim()
          : user.role === "teacher"
          ? user.name
          : "",
      createdById: user.id,
      createdByName: user.name,
      createdByRole: user.role,
    });

    await insertAdminAudit(user, {
      action: "Exam Scheduled",
      target: `${examName} · ${subject} (${classSection})`,
      details: `Scheduled for ${formattedDate} at ${time} in ${room || "Classroom"}.`,
    });

    res.json({ state: await loadCmsStateForUser(user) });
  })
);

operationsRoutes.patch(
  "/exams/:id",
  requireRoles("teacher", "admin"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (
      user.role === "admin" &&
      !user.isSuperAdmin &&
      !user.permissions?.includes("routine") &&
      !user.permissions?.includes("exam_seat_plan")
    ) {
      res.status(403).json({ error: "Routine or Exam Control permission required" });
      return;
    }
    const id = String(req.params.id);
    const existing = await ExamScheduleModel.findById(id).lean();
    if (!existing) {
      res.status(404).json({ error: "Exam entry not found" });
      return;
    }

    const nextClass = req.body?.classSection !== undefined ? String(req.body.classSection).trim() : existing.classSection;
    const nextExamName = req.body?.examName !== undefined ? String(req.body.examName).trim() : existing.examName;

    if (user.role === "teacher") {
      if (isMainExamName(existing.examName, existing.category)) {
        res.status(403).json({ error: "Only Exam Control / Admin can modify Board or main term exam dates." });
        return;
      }
      const errPrev = ensureTeacherAccess(user, "routine", existing.classSection);
      const errNext = ensureTeacherAccess(user, "routine", nextClass);
      if (errPrev || errNext) {
        res.status(403).json({ error: errPrev || errNext! });
        return;
      }
      if (isMainExamName(nextExamName, req.body?.category)) {
        res.status(403).json({ error: "Teachers can only manage Class Tests and Viva / Oral Exams." });
        return;
      }
    }

    const nextIso = req.body?.isoDate !== undefined ? String(req.body.isoDate).trim() : existing.isoDate;
    const nextDate =
      req.body?.date !== undefined
        ? String(req.body.date).trim()
        : req.body?.isoDate
        ? new Date(nextIso + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" })
        : existing.date;

    await ExamScheduleModel.updateOne(
      { _id: id },
      {
        $set: {
          examName: nextExamName,
          category:
            user.role === "teacher"
              ? "class-exam"
              : req.body?.category !== undefined
              ? req.body.category
              : existing.category || "class-exam",
          subject: req.body?.subject !== undefined ? String(req.body.subject).trim() : existing.subject,
          classSection: nextClass,
          topic: req.body?.topic !== undefined ? String(req.body.topic).trim() : existing.topic,
          totalMarks:
            req.body?.totalMarks !== undefined
              ? req.body.totalMarks === "" || req.body.totalMarks === null
                ? undefined
                : Number(req.body.totalMarks)
              : existing.totalMarks,
          room: req.body?.room !== undefined ? String(req.body.room).trim() : existing.room,
          date: nextDate,
          isoDate: nextIso,
          time: req.body?.time !== undefined ? String(req.body.time).trim() : existing.time,
          invigilator:
            req.body?.invigilator !== undefined ? String(req.body.invigilator).trim() : existing.invigilator,
        },
      }
    );

    await insertAdminAudit(user, {
      action: "Exam Schedule Updated",
      target: `${nextExamName} · ${req.body?.subject || existing.subject} (${nextClass})`,
      details: `Updated schedule to ${nextDate} at ${req.body?.time || existing.time} (${req.body?.room || existing.room}).`,
    });

    res.json({ state: await loadCmsStateForUser(user) });
  })
);

operationsRoutes.delete(
  "/exams/:id",
  requireRoles("teacher", "admin"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (
      user.role === "admin" &&
      !user.isSuperAdmin &&
      !user.permissions?.includes("routine") &&
      !user.permissions?.includes("exam_seat_plan")
    ) {
      res.status(403).json({ error: "Routine or Exam Control permission required" });
      return;
    }
    const existing = await ExamScheduleModel.findById(String(req.params.id)).lean();
    if (!existing) {
      res.status(404).json({ error: "Exam entry not found" });
      return;
    }
    if (user.role === "teacher") {
      if (isMainExamName(existing.examName, existing.category)) {
        res.status(403).json({ error: "Only Exam Control / Admin can delete Board or main term exam dates." });
        return;
      }
      const err = ensureTeacherAccess(user, "routine", existing.classSection);
      if (err) {
        res.status(403).json({ error: err });
        return;
      }
    }
    await ExamScheduleModel.deleteOne({ _id: existing._id });
    await insertAdminAudit(user, {
      action: "Exam Schedule Removed",
      target: `${existing.examName} · ${existing.subject} (${existing.classSection})`,
      details: `Removed exam slot scheduled for ${existing.date}.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(user) });
  })
);

// ─── STUDY MATERIALS & LESSON PLANS ──────────────────────────────────────────
operationsRoutes.post(
  "/materials",
  requireRoles("teacher", "admin"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (
      user.role === "admin" &&
      !user.isSuperAdmin &&
      !user.permissions?.includes("routine") &&
      !user.permissions?.includes("class") &&
      !user.permissions?.includes("teachers")
    ) {
      res.status(403).json({ error: "Academic permission required to post study materials" });
      return;
    }
    const title = String(req.body?.title || "").trim();
    const subject = String(req.body?.subject || "").trim();
    const classSection = String(req.body?.classSection || "").trim();
    const materialType = String(req.body?.materialType || "Lecture Note");
    const topic = String(req.body?.topic || "").trim();
    const resourceUrl = String(req.body?.resourceUrl || "").trim();
    const description = String(req.body?.description || "").trim();

    if (!title || !subject || !classSection) {
      res.status(400).json({ error: "Title, subject, and class section are required" });
      return;
    }
    const teacherErr = ensureTeacherAccess(user, "materials", classSection);
    if (teacherErr) {
      res.status(403).json({ error: teacherErr });
      return;
    }

    const allowedTypes = ["Lecture Note", "Lesson Plan", "Syllabus", "Worksheet", "Reference Link"] as const;
    type MaterialType = (typeof allowedTypes)[number];
    const safeType: MaterialType = allowedTypes.includes(materialType as MaterialType)
      ? (materialType as MaterialType)
      : "Lecture Note";

    await StudyMaterialModel.create({
      _id: `mat-${Date.now()}`,
      title,
      subject,
      classSection,
      teacherId: user.id,
      teacherName: user.name,
      materialType: safeType,
      topic,
      resourceUrl,
      description,
      createdAt: new Date().toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" }),
      createdAtMs: Date.now(),
    });

    res.json({ state: await loadCmsStateForUser(user) });
  })
);

operationsRoutes.delete(
  "/materials/:id",
  requireRoles("teacher", "admin"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const existing = await StudyMaterialModel.findById(String(req.params.id)).lean();
    if (!existing) {
      res.status(404).json({ error: "Study material not found" });
      return;
    }
    const teacherErr = ensureTeacherAccess(user, "materials", existing.classSection);
    if (teacherErr) {
      res.status(403).json({ error: teacherErr });
      return;
    }
    await StudyMaterialModel.deleteOne({ _id: existing._id });
    res.json({ state: await loadCmsStateForUser(user) });
  })
);

// ─── MARKS & RESULTS ─────────────────────────────────────────────────────────
const isExamControlAdmin = (u: AuthUser) =>
  u.role === "admin" && !u.isSuperAdmin && u.adminDepartment === "Exam Control";

operationsRoutes.post(
  "/marks/upsert",
  requireRoles("teacher", "admin"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.role === "admin" && user.isSuperAdmin) {
      res.status(403).json({
        error: "Super Admin has read-only oversight over results. Exam Control Office manages marks and publishing.",
      });
      return;
    }
    if (user.role === "admin" && !user.permissions?.includes("results")) {
      res.status(403).json({ error: "Results permission required" });
      return;
    }
    if (req.body?.status === "Published" && !isExamControlAdmin(user)) {
      res.status(403).json({ error: "Only Exam Control Office can publish official exam results." });
      return;
    }

    const examName = String(req.body?.examName || "");
    const classSection = String(req.body?.classSection || "");
    const teacherErr = ensureTeacherAccess(user, "marks", classSection);
    if (teacherErr) {
      res.status(403).json({ error: teacherErr });
      return;
    }
    const subject = String(req.body?.subject || "");
    const studentId = String(req.body?.studentId || "");
    const roll = String(req.body?.roll || "");
    const studentName = String(req.body?.studentName || "");
    const theory = Number(req.body?.theory) || 0;
    const practical = Number(req.body?.practical) || 0;
    const mcq = Number(req.body?.mcq) || 0;
    const testTag = String(req.body?.testTag || "").trim();
    let examDate = String(req.body?.examDate || "").trim();
    if (!examDate) {
      const matchedExam =
        (await ExamScheduleModel.findOne({ examName, classSection, subject }).lean()) ||
        (await ExamScheduleModel.findOne({ examName }).lean());
      examDate = matchedExam?.isoDate || new Date().toISOString().slice(0, 10);
    }

    const status =
      req.body?.status === "Published"
        ? "Published"
        : req.body?.status === "Verified"
        ? "Verified"
        : req.body?.status === "Submitted"
        ? "Submitted"
        : "Draft";

    const tagMatch = testTag
      ? { testTag }
      : { $or: [{ testTag: "" }, { testTag: { $exists: false } }] };

    const existing = await StudentMarkModel.findOne({
      examName,
      classSection,
      subject,
      studentId,
      ...tagMatch,
    }).lean();

    if (existing) {
      await StudentMarkModel.updateOne(
        { _id: existing._id },
        { $set: { theory, practical, mcq, status, roll, studentName, examDate, testTag } }
      );
    } else {
      await StudentMarkModel.create({
        _id: `mk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        examName,
        examDate,
        testTag,
        classSection,
        subject,
        studentId,
        roll,
        studentName,
        theory,
        practical,
        mcq,
        status,
      });
    }

    await insertAdminAudit(user, {
      action: "Exam Marks Entered",
      target: `${studentName} (Roll ${roll}) · ${examName} ${subject}`,
      details: `Saved marks (CQ ${theory} + MCQ ${mcq} + Prac ${practical}) for ${classSection}${testTag ? ` [${testTag}]` : ""} (${status}).`,
    });

    res.json({ state: await loadCmsStateForUser(user) });
  })
);

operationsRoutes.post(
  "/marks/submit",
  requireRoles("teacher", "admin"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.role === "admin" && !user.isSuperAdmin && !user.permissions?.includes("results")) {
      res.status(403).json({ error: "Results permission required" });
      return;
    }
    const examName = String(req.body?.examName || "");
    const classSection = String(req.body?.classSection || "");
    const teacherErr = ensureTeacherAccess(user, "marks", classSection);
    if (teacherErr) {
      res.status(403).json({ error: teacherErr });
      return;
    }
    const subject = String(req.body?.subject || "").trim();
    const testTag = String(req.body?.testTag || "").trim();

    const query: Record<string, unknown> = { examName, classSection };
    if (subject) query.subject = subject;
    if (testTag) query.testTag = testTag;

    await StudentMarkModel.updateMany(query, { $set: { status: "Submitted" } });
    await insertAdminAudit(user, {
      action: "Exam Marks Submitted",
      target: `${examName}${subject ? ` · ${subject}` : ""} (${classSection})`,
      details: `Submitted marks ledger to Exam Control Office for verification & publishing.`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.post(
  "/marks/verify",
  requireAdminPermission("results"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    if (!isExamControlAdmin(req.authUser!)) {
      res.status(403).json({ error: "Only Exam Control Office can verify examination marks." });
      return;
    }
    const examName = String(req.body?.examName || "");
    const classSection = String(req.body?.classSection || "");
    const subject = String(req.body?.subject || "").trim();
    const testTag = String(req.body?.testTag || "").trim();
    if (!examName || !classSection) {
      res.status(400).json({ error: "Exam name and class section are required to verify marks." });
      return;
    }
    const query: Record<string, unknown> = {
      examName,
      classSection,
      status: { $in: ["Draft", "Submitted"] },
    };
    if (subject) query.subject = subject;
    if (testTag) query.testTag = testTag;
    await StudentMarkModel.updateMany(query, { $set: { status: "Verified" } });
    await insertAdminAudit(req.authUser!, {
      action: "Exam Marks Verified",
      target: `${examName} · ${classSection}${subject ? ` · ${subject}` : ""}`,
      details: `Verified marks ledger at Exam Control Office ahead of result publication.`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.post(
  "/marks/publish",
  requireAdminPermission("results"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    if (!isExamControlAdmin(req.authUser!)) {
      res.status(403).json({
        error: "Only Exam Control Office can publish official exam results.",
      });
      return;
    }
    const examName = String(req.body?.examName || "");
    const classSection = String(req.body?.classSection || "");
    const subject = String(req.body?.subject || "").trim();
    const testTag = String(req.body?.testTag || "").trim();
    if (!examName || !classSection) {
      res.status(400).json({ error: "Exam name and class section are required to publish results." });
      return;
    }
    const query: Record<string, unknown> = { examName, classSection };
    if (subject) query.subject = subject;
    if (testTag) query.testTag = testTag;

    await StudentMarkModel.updateMany(query, { $set: { status: "Published" } });
    await insertAdminAudit(req.authUser!, {
      action: "Exam Results Published",
      target: `${examName} · ${classSection}${subject ? ` · ${subject}` : ""}`,
      details: `Published official exam results and marksheets for ${classSection}${testTag ? ` [${testTag}]` : ""}.`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.post(
  "/marks/return",
  requireAdminPermission("results"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    if (!isExamControlAdmin(req.authUser!)) {
      res.status(403).json({
        error: "Only Exam Control Office can return submitted result sheets for correction.",
      });
      return;
    }
    const examName = String(req.body?.examName || "");
    const classSection = String(req.body?.classSection || "");
    const subject = String(req.body?.subject || "").trim();
    const testTag = String(req.body?.testTag || "").trim();
    if (!examName || !classSection) {
      res.status(400).json({ error: "Exam name and class section are required." });
      return;
    }
    const query: Record<string, unknown> = { examName, classSection };
    if (subject) query.subject = subject;
    if (testTag) query.testTag = testTag;

    await StudentMarkModel.updateMany(query, { $set: { status: "Draft" } });
    await insertAdminAudit(req.authUser!, {
      action: "Exam Results Returned",
      target: `${examName} · ${classSection}${subject ? ` · ${subject}` : ""}`,
      details: `Returned marks ledger to Draft for review or correction.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

// ─── ASSIGNMENTS ─────────────────────────────────────────────────────────────
operationsRoutes.post(
  "/assignments",
  requireRoles("teacher", "admin"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.role === "admin" && !user.isSuperAdmin && !user.permissions?.includes("assignments")) {
      res.status(403).json({ error: "Assignments permission required" });
      return;
    }

    const title = String(req.body?.title || "");
    const subject = String(req.body?.subject || "");
    const classSection = String(req.body?.classSection || "");
    const teacherErr = ensureTeacherAccess(user, "assignments", classSection);
    if (teacherErr) {
      res.status(403).json({ error: teacherErr });
      return;
    }
    const deadline = String(req.body?.deadline || "");
    await AssignmentModel.create({
      _id: `asg-${Date.now()}`,
      title,
      subject,
      classSection,
      teacherId: String(req.body?.teacherId || user.id),
      teacherName: String(req.body?.teacherName || user.name),
      totalMarks: Number(req.body?.totalMarks) || 20,
      deadline,
      deadlineIso: String(req.body?.deadlineIso || deadline),
      attachmentName: req.body?.attachmentName ? String(req.body.attachmentName) : undefined,
      instructions: String(req.body?.instructions || ""),
      status: "Active",
      submissions: [],
      createdAtMs: Date.now(),
    });

    if (user.role === "teacher") {
      await insertNotification({
        title: "New assignment posted",
        message: `${title} (${subject} · ${classSection}) due ${deadline}.`,
        category: "assignment",
        targetRoles: ["student"],
        targetClass: classSection,
      });
    }
    res.json({ state: await loadCmsStateForUser(user) });
  })
);

operationsRoutes.patch(
  "/assignments/:id/status",
  requireRoles("teacher", "admin"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.role === "admin" && !user.isSuperAdmin && !user.permissions?.includes("assignments")) {
      res.status(403).json({ error: "Assignments permission required" });
      return;
    }
    const existingAsg = await AssignmentModel.findById(String(req.params.id)).lean();
    const teacherErr = ensureTeacherAccess(user, "assignments", existingAsg?.classSection);
    if (teacherErr) {
      res.status(403).json({ error: teacherErr });
      return;
    }
    const status = req.body?.status === "Closed" ? "Closed" : "Active";
    await AssignmentModel.updateOne({ _id: String(req.params.id) }, { $set: { status } });
    res.json({ state: await loadCmsStateForUser(user) });
  })
);

operationsRoutes.delete(
  "/assignments/:id",
  requireRoles("teacher", "admin"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.role === "admin" && !user.isSuperAdmin && !user.permissions?.includes("assignments")) {
      res.status(403).json({ error: "Assignments permission required" });
      return;
    }
    const existingAsg = await AssignmentModel.findById(String(req.params.id)).lean();
    const teacherErr = ensureTeacherAccess(user, "assignments", existingAsg?.classSection);
    if (teacherErr) {
      res.status(403).json({ error: teacherErr });
      return;
    }
    await AssignmentModel.deleteOne({ _id: String(req.params.id) });
    res.json({ state: await loadCmsStateForUser(user) });
  })
);

operationsRoutes.post(
  "/assignments/:id/submit",
  requireRoles("student"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const studentPermErr = ensureStudentAccess(user, "assignments");
    if (studentPermErr) {
      res.status(403).json({ error: studentPermErr });
      return;
    }

    const rawType = String(req.body?.submissionType || "file");
    const submissionType: "file" | "link" | "text" =
      rawType === "link" || rawType === "text" ? rawType : "file";
    const submissionUrl = String(req.body?.submissionUrl || "").trim();
    const notes = String(req.body?.notes || "").trim();
    const fileSizeLabel = String(req.body?.fileSizeLabel || "").trim();
    let fileName = String(req.body?.fileName || "").trim();

    if (submissionType === "link") {
      if (!submissionUrl || !/^https?:\/\/\S+/i.test(submissionUrl)) {
        res.status(400).json({ error: "Enter a valid https:// or http:// link for link submission" });
        return;
      }
      if (!fileName) {
        try {
          fileName = new URL(submissionUrl).hostname.replace(/^www\./, "") + " link";
        } catch {
          fileName = "Shared Web / Drive Link";
        }
      }
    } else if (submissionType === "text") {
      if (!notes && !fileName) {
        res.status(400).json({ error: "Please write your answer or submission note before submitting" });
        return;
      }
      if (!fileName) fileName = "Written Answer";
    } else {
      if (!fileName) {
        res.status(400).json({ error: "Select a file or enter the submission file name" });
        return;
      }
    }

    const asgId = String(req.params.id);
    const student = await StudentModel.findById(user.id).lean();
    if (!student) {
      res.status(404).json({ error: "Student profile not found" });
      return;
    }

    const asg = await AssignmentModel.findById(asgId);
    if (!asg) {
      res.status(404).json({ error: "Assignment not found" });
      return;
    }
    if (asg.status === "Closed") {
      res.status(400).json({ error: "This assignment is closed and no longer accepts submissions." });
      return;
    }

    const nowLabel =
      new Date().toLocaleDateString("en-US", { month: "short", day: "2-digit" }) +
      ", " +
      new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

    const existingIdx = asg.submissions.findIndex((s) => s.studentId === student._id);
    if (existingIdx >= 0) {
      if (asg.submissions[existingIdx].marks !== undefined) {
        res.status(400).json({ error: "Graded submissions cannot be modified." });
        return;
      }
      asg.submissions[existingIdx].fileName = fileName;
      asg.submissions[existingIdx].submissionType = submissionType;
      asg.submissions[existingIdx].submissionUrl = submissionUrl;
      asg.submissions[existingIdx].notes = notes;
      asg.submissions[existingIdx].fileSizeLabel = fileSizeLabel;
      asg.submissions[existingIdx].submittedAt = nowLabel;
    } else {
      asg.submissions.push({
        id: `subm-${Date.now()}`,
        assignmentId: asgId,
        studentId: student._id,
        studentName: student.fullName,
        roll: student.roll,
        fileName,
        submissionType,
        submissionUrl,
        notes,
        fileSizeLabel,
        submittedAt: nowLabel,
      });
    }
    await asg.save();

    res.json({ submittedAt: nowLabel, state: await loadCmsStateForUser(user) });
  })
);

operationsRoutes.post(
  "/assignments/:id/submissions/:subId/grade",
  requireRoles("teacher", "admin"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.role === "admin" && !user.isSuperAdmin && !user.permissions?.includes("assignments")) {
      res.status(403).json({ error: "Assignments permission required" });
      return;
    }
    const marks = Number(req.body?.marks);
    const feedback = String(req.body?.feedback ?? "");
    const asgId = String(req.params.id);
    const subId = String(req.params.subId);

    const existingAsg = await AssignmentModel.findById(asgId).lean();
    const teacherErr = ensureTeacherAccess(user, "assignments", existingAsg?.classSection);
    if (teacherErr) {
      res.status(403).json({ error: teacherErr });
      return;
    }

    await AssignmentModel.updateOne(
      { _id: asgId, "submissions.id": subId },
      { $set: { "submissions.$.marks": marks, "submissions.$.feedback": feedback } }
    );

    res.json({ state: await loadCmsStateForUser(user) });
  })
);

// ─── NOTICES & NOTIFICATIONS ─────────────────────────────────────────────────
operationsRoutes.post(
  "/notices",
  requireAdminPermission("notices"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const title = String(req.body?.title || "").trim();
    const details = String(req.body?.details || "").trim();
    const visibleTo = String(req.body?.visibleTo || "Everyone") as NoticeAudience;
    const targetClass =
      visibleTo === "Specific class" && req.body?.targetClass
        ? String(req.body.targetClass).trim()
        : undefined;
    const rawScopes = Array.isArray(req.body?.targetAdminScopes)
      ? req.body.targetAdminScopes.map(String).filter(Boolean)
      : [];
    const targetAdminScopes =
      visibleTo === "Office Admins only" && rawScopes.length > 0 ? rawScopes : undefined;
    const pinned = Boolean(req.body?.pinned);

    if (!title || !details) {
      res.status(400).json({ error: "Notice title and details are required." });
      return;
    }
    if (visibleTo === "Specific class" && !targetClass) {
      res.status(400).json({ error: "Select a target class section for class-specific notices." });
      return;
    }

    const dateLabel = new Date().toLocaleDateString("en-US", { month: "short", day: "2-digit" });
    const createdAt = new Date().toISOString().slice(0, 10);

    await NoticeModel.create({
      _id: `not-${Date.now()}`,
      title,
      details,
      visibleTo,
      targetClass,
      targetAdminScopes,
      createdById: req.authUser!.id,
      createdByName: req.authUser!.name,
      dateLabel,
      createdAt,
      pinned,
      createdAtMs: Date.now(),
    });

    const targets: UserRole[] =
      visibleTo === "Teachers only"
        ? ["teacher"]
        : visibleTo === "Students only" || visibleTo === "Specific class"
        ? ["student"]
        : visibleTo === "Office Admins only"
        ? ["admin"]
        : ["admin", "teacher", "student"];

    await insertNotification({
      title,
      message: `${details.slice(0, 140)}${details.length > 140 ? "…" : ""}`,
      category: "notice",
      targetRoles: targets,
      targetAdminScopes:
        visibleTo === "Office Admins only" ? (targetAdminScopes as never) : undefined,
      targetClass: visibleTo === "Specific class" ? targetClass : undefined,
    });
    await insertAdminAudit(req.authUser!, {
      action: "Notice Published",
      target: title,
      details: `Published ${pinned ? "pinned " : ""}notice to ${visibleTo}${targetClass ? ` (${targetClass})` : ""}.`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.delete(
  "/notices/:id",
  requireAdminPermission("notices"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const existing = await NoticeModel.findById(id).lean();
    await NoticeModel.deleteOne({ _id: id });
    await insertAdminAudit(req.authUser!, {
      action: "Notice Deleted",
      target: existing?.title || id,
      details: `Deleted notice from campus notice board.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.post(
  "/notifications/mark-read",
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const [allForRole, studentDoc] = await Promise.all([
      NotificationModel.find({ targetRoles: user.role }).lean(),
      user.role === "student" ? StudentModel.findById(user.id).lean() : Promise.resolve(null),
    ]);
    const matchingIds = allForRole
      .filter((nf) => doesNotificationMatchUser(nf, user, studentDoc?.classSection))
      .map((nf) => nf._id);

    if (matchingIds.length > 0) {
      await NotificationModel.updateMany(
        { _id: { $in: matchingIds } },
        { $addToSet: { readBy: user.id } }
      );
    }
    res.json({ state: await loadCmsStateForUser(user) });
  })
);

// ─── INSTITUTION SETTINGS & DEMO RESET ───────────────────────────────────────
operationsRoutes.patch(
  "/settings",
  requireAdminPermission("settings"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const existing = await InstitutionSettingsModel.findById("singleton").lean();
    const patch = req.body || {};
    await InstitutionSettingsModel.updateOne(
      { _id: "singleton" },
      {
        $set: {
          institutionName:
            patch.institutionName !== undefined
              ? String(patch.institutionName)
              : existing?.institutionName,
          shortName:
            patch.shortName !== undefined ? String(patch.shortName) : existing?.shortName,
          academicSession:
            patch.academicSession !== undefined
              ? String(patch.academicSession)
              : existing?.academicSession,
          eiin: patch.eiin !== undefined ? String(patch.eiin) : existing?.eiin,
          gradingScale:
            patch.gradingScale !== undefined
              ? String(patch.gradingScale)
              : existing?.gradingScale,
          address: patch.address !== undefined ? String(patch.address) : existing?.address,
        },
      }
    );
    await insertAdminAudit(req.authUser!, {
      action: "Institution Settings Updated",
      target: patch.institutionName ? String(patch.institutionName) : existing?.institutionName || "Campus Settings",
      details: `Updated institution configuration and academic session metadata.`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.post(
  "/reset-demo",
  requireAdminPermission("settings"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    await resetDatabaseToSeed();
    await insertAdminAudit(req.authUser!, {
      action: "Demo Ledger Reset",
      target: "Database Snapshot",
      details: `Restored campus database to baseline demo seed state.`,
      severity: "critical",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

// ─── ACCOUNTS: SALARY MANAGEMENT & FINANCIAL LEDGER ─────────────────────────
operationsRoutes.post(
  "/salaries",
  requireAdminPermission("accounts_finance", "fee_collection"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const staffName = String(req.body?.staffName || "").trim();
    const month = String(req.body?.month || "").trim();
    const baseSalary = Number(req.body?.baseSalary) || 0;
    const allowance = Number(req.body?.allowance) || 0;
    const deduction = Number(req.body?.deduction) || 0;
    if (!staffName || !month || baseSalary <= 0) {
      res.status(400).json({ error: "Staff name, month, and positive base salary are required." });
      return;
    }
    const netSalary = Math.max(0, baseSalary + allowance - deduction);
    const staffRole = req.body?.staffRole === "Staff" ? "Staff" : "Teacher";
    await SalaryRecordModel.create({
      _id: `sal-${Date.now()}`,
      staffId: String(req.body?.staffId || `stf-${Date.now()}`),
      staffName,
      staffRole,
      designation: String(req.body?.designation || "Faculty / Staff").trim(),
      month,
      baseSalary,
      allowance,
      deduction,
      netSalary,
      status: "Pending",
      note: req.body?.note ? String(req.body.note).trim() : "",
      createdAtMs: Date.now(),
    });
    await insertAdminAudit(req.authUser!, {
      action: "Salary Record Created",
      target: `${staffName} (${month})`,
      details: `Prepared ${staffRole} payroll of BDT ${netSalary.toLocaleString()} for ${month}.`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.post(
  "/salaries/generate-month",
  requireAdminPermission("accounts_finance", "fee_collection"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const month = String(req.body?.month || "").trim();
    if (!month) {
      res.status(400).json({ error: "Payroll month is required." });
      return;
    }
    const [teachers, existing] = await Promise.all([
      TeacherModel.find({}).lean(),
      SalaryRecordModel.find({ month }).lean(),
    ]);
    const existingIds = new Set(existing.map((e) => e.staffId));
    const toCreate = teachers
      .filter((t) => !existingIds.has(t._id))
      .map((t, idx) => {
        const baseSalary = t.accessLevel === "Class Teacher" ? 40000 : 35000;
        const allowance = t.accessLevel === "Class Teacher" ? 5000 : 3500;
        return {
          _id: `sal-${Date.now()}-${idx}`,
          staffId: t._id,
          staffName: t.fullName,
          staffRole: "Teacher" as const,
          designation: `${t.accessLevel} · ${t.subject}`,
          month,
          baseSalary,
          allowance,
          deduction: 0,
          netSalary: baseSalary + allowance,
          status: "Pending" as const,
          createdAtMs: Date.now() - idx,
        };
      });

    if (toCreate.length > 0) {
      await SalaryRecordModel.insertMany(toCreate);
    }
    await insertAdminAudit(req.authUser!, {
      action: "Monthly Payroll Generated",
      target: `${month} (${toCreate.length} staff)`,
      details: `Generated ${toCreate.length} pending teacher payroll record(s) for ${month}.`,
    });
    res.json({ createdCount: toCreate.length, state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.patch(
  "/salaries/:id/pay",
  requireAdminPermission("accounts_finance", "fee_collection"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const existing = await SalaryRecordModel.findById(id).lean();
    if (!existing) {
      res.status(404).json({ error: "Salary record not found" });
      return;
    }
    const paidDate = new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });
    const method = (req.body?.paymentMethod || "Bank Transfer") as PaymentMethod;
    await SalaryRecordModel.updateOne(
      { _id: id },
      { $set: { status: "Paid", paidDate, paymentMethod: method } }
    );
    await insertAdminAudit(req.authUser!, {
      action: "Salary Disbursed",
      target: `${existing.staffName} (${existing.month})`,
      details: `Paid net salary BDT ${Number(existing.netSalary).toLocaleString()} via ${method}.`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.delete(
  "/salaries/:id",
  requireAdminPermission("accounts_finance", "fee_collection"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const existing = await SalaryRecordModel.findById(id).lean();
    await SalaryRecordModel.deleteOne({ _id: id });
    await insertAdminAudit(req.authUser!, {
      action: "Salary Record Deleted",
      target: existing ? `${existing.staffName} (${existing.month})` : id,
      details: `Deleted salary record from payroll register.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.post(
  "/finance-entries",
  requireAdminPermission("accounts_finance", "fee_collection"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const title = String(req.body?.title || "").trim();
    const category = String(req.body?.category || "General").trim();
    const type = req.body?.type === "Income" ? "Income" : "Expense";
    const amount = Number(req.body?.amount) || 0;
    const date = String(req.body?.date || new Date().toISOString().slice(0, 10)).trim();
    if (!title || amount <= 0) {
      res.status(400).json({ error: "Title and positive amount are required." });
      return;
    }
    await FinanceEntryModel.create({
      _id: `fin-${Date.now()}`,
      type,
      category,
      title,
      amount,
      date,
      recordedBy: req.authUser!.name,
      note: req.body?.note ? String(req.body.note).trim() : "",
      createdAtMs: Date.now(),
    });
    await insertAdminAudit(req.authUser!, {
      action: `${type} Entry Recorded`,
      target: `${title} (${category})`,
      details: `Recorded ${type.toLowerCase()} of BDT ${amount.toLocaleString()} dated ${date}.`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.delete(
  "/finance-entries/:id",
  requireAdminPermission("accounts_finance", "fee_collection"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const existing = await FinanceEntryModel.findById(id).lean();
    await FinanceEntryModel.deleteOne({ _id: id });
    await insertAdminAudit(req.authUser!, {
      action: "Finance Entry Deleted",
      target: existing?.title || id,
      details: `Removed ${existing?.type || "ledger"} entry from income-expense ledger.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

// ─── EXAM CONTROL: SEAT PLANS & INVIGILATORS ─────────────────────────────────
operationsRoutes.post(
  "/seat-plans",
  requireAdminPermission("exam_seat_plan", "routine", "results"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const examName = String(req.body?.examName || "").trim();
    const examDate = String(req.body?.examDate || "").trim();
    const time = String(req.body?.time || "").trim();
    const room = String(req.body?.room || "").trim();
    const classSection = String(req.body?.classSection || "").trim();
    const rollFrom = String(req.body?.rollFrom || "").trim();
    const rollTo = String(req.body?.rollTo || "").trim();
    const seatCount = Number(req.body?.seatCount) || 30;
    const invigilatorId = String(req.body?.invigilatorId || "").trim();
    let invigilatorName = String(req.body?.invigilatorName || "").trim();

    if (invigilatorId) {
      const t = await TeacherModel.findById(invigilatorId).lean();
      if (t) invigilatorName = t.fullName;
    }

    if (!examName || !room || !classSection || !invigilatorName) {
      res.status(400).json({ error: "Exam, room, class section, and invigilator are required." });
      return;
    }

    await ExamSeatPlanModel.create({
      _id: `sp-${Date.now()}`,
      examName,
      examDate: examDate || new Date().toISOString().slice(0, 10),
      time: time || "10:00 AM",
      room,
      classSection,
      rollFrom: rollFrom || "001",
      rollTo: rollTo || "040",
      seatCount,
      invigilatorId,
      invigilatorName,
      createdAtMs: Date.now(),
    });
    await insertAdminAudit(req.authUser!, {
      action: "Exam Seat Plan Created",
      target: `${examName} · ${room} (${classSection})`,
      details: `Assigned rolls ${rollFrom || "001"}–${rollTo || "040"} (${seatCount} seats) · Invigilator: ${invigilatorName}.`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.patch(
  "/seat-plans/:id",
  requireAdminPermission("exam_seat_plan", "routine", "results"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const existing = await ExamSeatPlanModel.findById(id).lean();
    if (!existing) {
      res.status(404).json({ error: "Seat plan not found" });
      return;
    }
    let invigilatorName =
      req.body?.invigilatorName !== undefined
        ? String(req.body.invigilatorName).trim()
        : existing.invigilatorName;
    const invigilatorId =
      req.body?.invigilatorId !== undefined
        ? String(req.body.invigilatorId).trim()
        : existing.invigilatorId || "";
    if (invigilatorId) {
      const t = await TeacherModel.findById(invigilatorId).lean();
      if (t) invigilatorName = t.fullName;
    }

    await ExamSeatPlanModel.updateOne(
      { _id: id },
      {
        $set: {
          examName: req.body?.examName !== undefined ? String(req.body.examName).trim() : existing.examName,
          examDate: req.body?.examDate !== undefined ? String(req.body.examDate).trim() : existing.examDate,
          time: req.body?.time !== undefined ? String(req.body.time).trim() : existing.time,
          classSection:
            req.body?.classSection !== undefined ? String(req.body.classSection).trim() : existing.classSection,
          room: req.body?.room !== undefined ? String(req.body.room).trim() : existing.room,
          rollFrom: req.body?.rollFrom !== undefined ? String(req.body.rollFrom).trim() : existing.rollFrom,
          rollTo: req.body?.rollTo !== undefined ? String(req.body.rollTo).trim() : existing.rollTo,
          seatCount: req.body?.seatCount !== undefined ? Number(req.body.seatCount) : existing.seatCount,
          invigilatorId,
          invigilatorName,
        },
      }
    );
    await insertAdminAudit(req.authUser!, {
      action: "Exam Seat Plan Updated",
      target: `${existing.examName} · ${req.body?.room || existing.room}`,
      details: `Updated seat range or invigilator (${invigilatorName}) for ${existing.classSection}.`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.delete(
  "/seat-plans/:id",
  requireAdminPermission("exam_seat_plan", "routine", "results"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const existing = await ExamSeatPlanModel.findById(id).lean();
    await ExamSeatPlanModel.deleteOne({ _id: id });
    await insertAdminAudit(req.authUser!, {
      action: "Exam Seat Plan Removed",
      target: existing ? `${existing.examName} · ${existing.room}` : id,
      details: `Deleted seat plan allocation.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

// ─── ACADEMIC & HOLIDAY CALENDAR ──────────────────────────────────────────────
operationsRoutes.post(
  "/calendar-events",
  requireAdminPermission("routine", "class", "department"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const title = String(req.body?.title || "").trim();
    const startDate = String(req.body?.startDate || "").trim();
    if (!title || !startDate) {
      res.status(400).json({ error: "Event title and start date are required." });
      return;
    }
    const allowedTypes = ["Holiday", "Academic Event", "Exam Window"] as const;
    const rawType = String(req.body?.eventType || "Academic Event");
    const eventType = allowedTypes.includes(rawType as (typeof allowedTypes)[number])
      ? (rawType as (typeof allowedTypes)[number])
      : "Academic Event";

    await AcademicCalendarEventModel.create({
      _id: `cal-${Date.now()}`,
      title,
      eventType,
      startDate,
      endDate: String(req.body?.endDate || startDate).trim(),
      department: String(req.body?.department || "").trim(),
      classSection: String(req.body?.classSection || "").trim(),
      description: String(req.body?.description || "").trim(),
      createdAtMs: Date.now(),
    });
    await insertAdminAudit(req.authUser!, {
      action: "Academic Calendar Updated",
      target: `${title} (${eventType})`,
      details: `Scheduled ${eventType} starting ${startDate}.`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.patch(
  "/calendar-events/:id",
  requireAdminPermission("routine", "class", "department"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const existing = await AcademicCalendarEventModel.findById(id).lean();
    if (!existing) {
      res.status(404).json({ error: "Calendar event not found." });
      return;
    }
    const allowedTypes = ["Holiday", "Academic Event", "Exam Window"] as const;
    const patch = req.body || {};
    const title = patch.title !== undefined ? String(patch.title).trim() : existing.title;
    const startDate =
      patch.startDate !== undefined ? String(patch.startDate).trim() : existing.startDate;
    if (!title || !startDate) {
      res.status(400).json({ error: "Event title and start date are required." });
      return;
    }
    const rawType = patch.eventType !== undefined ? String(patch.eventType) : existing.eventType;
    const eventType = allowedTypes.includes(rawType as (typeof allowedTypes)[number])
      ? (rawType as (typeof allowedTypes)[number])
      : "Academic Event";

    await AcademicCalendarEventModel.updateOne(
      { _id: id },
      {
        $set: {
          title,
          eventType,
          startDate,
          endDate: patch.endDate !== undefined ? String(patch.endDate).trim() || startDate : existing.endDate || startDate,
          department: patch.department !== undefined ? String(patch.department).trim() : existing.department || "",
          classSection: patch.classSection !== undefined ? String(patch.classSection).trim() : existing.classSection || "",
          description: patch.description !== undefined ? String(patch.description).trim() : existing.description || "",
        },
      }
    );
    await insertAdminAudit(req.authUser!, {
      action: "Academic Calendar Updated",
      target: `${title} (${eventType})`,
      details: `Updated calendar event starting ${startDate}.`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

operationsRoutes.delete(
  "/calendar-events/:id",
  requireAdminPermission("routine", "class", "department"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const existing = await AcademicCalendarEventModel.findById(id).lean();
    await AcademicCalendarEventModel.deleteOne({ _id: id });
    await insertAdminAudit(req.authUser!, {
      action: "Calendar Event Removed",
      target: existing?.title || id,
      details: `Removed academic calendar entry.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

