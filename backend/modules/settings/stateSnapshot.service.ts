import type { CmsState } from "../../../frontend/src/data/seedData";
import {
  ALL_STUDENT_PERMISSIONS,
  ALL_TEACHER_PERMISSIONS,
  type AdminDepartment,
  type AuditActorRole,
  type AuthUser,
  type StudentPermissionKey,
  type TeacherPermissionKey,
  type UserRole,
} from "../../../frontend/src/types/cms";
import { AdminModel } from "../adminGovernance/admin.model";
import { AdminInviteModel } from "../adminGovernance/adminInvite.model";
import { AdminRequestModel } from "../adminGovernance/adminRequest.model";
import {
  ApplicantModel,
  ClassSectionModel,
  DepartmentModel,
  StudentModel,
  TeacherModel,
} from "../academic/academic.model";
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
} from "../operations/operations.model";
import { AuditLogModel, InstitutionSettingsModel, NotificationModel } from "./settings.model";

export async function insertAuditLog(entry: {
  actorName: string;
  actorId?: string;
  actorRole: AuditActorRole;
  action: string;
  target: string;
  details: string;
  severity: "info" | "warning" | "critical";
}) {
  const id = `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const timestamp = `${new Date().toISOString().slice(0, 10)} · ${new Date().toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
  await AuditLogModel.create({
    _id: id,
    timestamp,
    actorName: entry.actorName,
    actorId: entry.actorId,
    actorRole: entry.actorRole,
    action: entry.action,
    target: entry.target,
    details: entry.details,
    severity: entry.severity,
    createdAtMs: Date.now(),
  });
}

export function resolveAuditActorRole(user: AuthUser): AuditActorRole {
  if (user.isSuperAdmin) return "Super Admin";
  const dept = user.adminDepartment;
  if (
    dept === "Admission Office" ||
    dept === "Accounts Office" ||
    dept === "Exam Control" ||
    dept === "Academic Office"
  ) {
    return dept;
  }
  return "Department Admin";
}

export async function insertAdminAudit(
  user: AuthUser,
  entry: {
    action: string;
    target: string;
    details: string;
    severity?: "info" | "warning" | "critical";
  }
) {
  if (user.role !== "admin") return;
  await insertAuditLog({
    actorName: user.name,
    actorId: user.userId,
    actorRole: resolveAuditActorRole(user),
    action: entry.action,
    target: entry.target,
    details: entry.details,
    severity: entry.severity ?? "info",
  });
}

export function doesNotificationMatchUser(
  nf: {
    targetRoles: UserRole[];
    targetAdminScopes?: Array<AdminDepartment | "Super Admin">;
    targetUserIds?: string[];
    targetClass?: string;
  },
  user: AuthUser,
  studentClass?: string
): boolean {
  if (!nf.targetRoles.includes(user.role)) return false;

  if (user.role === "admin") {
    if (Array.isArray(nf.targetAdminScopes) && nf.targetAdminScopes.length > 0) {
      const adminScope: (AdminDepartment | "Super Admin") | undefined = user.isSuperAdmin
        ? "Super Admin"
        : user.adminDepartment;
      if (!adminScope || !nf.targetAdminScopes.includes(adminScope)) {
        return false;
      }
    }
    return true;
  }

  if (Array.isArray(nf.targetUserIds) && nf.targetUserIds.length > 0) {
    if (!nf.targetUserIds.includes(user.id)) return false;
  }

  if (nf.targetClass) {
    if (user.role === "student" && (!studentClass || nf.targetClass !== studentClass)) {
      return false;
    }
    if (user.role === "teacher" && !(user.assignedClasses || []).includes(nf.targetClass)) {
      return false;
    }
  }

  return true;
}

export async function insertNotification(notif: {
  title: string;
  message: string;
  category:
    | "login"
    | "notice"
    | "assignment"
    | "result"
    | "fee"
    | "grading"
    | "security"
    | "attendance"
    | "exam"
    | "material";
  targetRoles: UserRole[];
  targetAdminScopes?: Array<AdminDepartment | "Super Admin">;
  targetUserIds?: string[];
  targetClass?: string;
}) {
  const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  await NotificationModel.create({
    _id: id,
    title: notif.title,
    message: notif.message,
    category: notif.category,
    targetRoles: notif.targetRoles,
    targetAdminScopes: notif.targetAdminScopes?.length ? notif.targetAdminScopes : undefined,
    targetUserIds: notif.targetUserIds?.length ? notif.targetUserIds : undefined,
    targetClass: notif.targetClass || undefined,
    readBy: [],
    timeLabel: "Just now",
    read: false,
    createdAtMs: Date.now(),
  });
}

export async function loadPublicBootstrap() {
  const row = await InstitutionSettingsModel.findById("singleton").lean();
  const activeInvite = await AdminInviteModel.findOne({
    status: "Active",
    $or: [{ boundEmail: null }, { boundEmail: "" }, { boundEmail: { $exists: false } }],
  })
    .sort({ createdAt: -1 })
    .lean();

  return {
    settings: {
      institutionName: row?.institutionName || "Daffodil International College",
      shortName: row?.shortName || "Daffodil College",
      academicSession: row?.academicSession || "2025 – 2026",
      eiin: row?.eiin || "108452",
      gradingScale: row?.gradingScale || "GPA 5.0 (Bangladesh HSC NCTB Standard)",
      address: row?.address || "Mirpur Road, Dhanmondi, Dhaka-1207",
    },
    emergencyLockdown: Boolean(row?.emergencyLockdown),
    requireOfficialEmail: Boolean(row?.requireOfficialEmail),
    attendancePolicyThreshold: Number(row?.attendancePolicyThreshold ?? 75),
    sampleInviteHint: activeInvite
      ? {
          code: activeInvite.code,
          department: (String(activeInvite.department) === "Examination Cell"
            ? "Exam Control"
            : activeInvite.department) as AdminDepartment,
          designation: activeInvite.designation,
          expiresAt: activeInvite.expiresAt,
        }
      : null,
  };
}

export async function loadCmsStateForUser(user: AuthUser): Promise<CmsState> {
  const [
    settingsRow,
    deptDocs,
    classDocs,
    teacherDocs,
    studentDocs,
    applicantDocs,
    attDocs,
    lockDocs,
    condDocs,
    feeHeadDocs,
    dueDocs,
    paymentDocs,
    salaryDocs,
    financeDocs,
    routineDocs,
    examDocs,
    seatPlanDocs,
    markDocs,
    assignmentDocs,
    materialDocs,
    calendarDocs,
    noticeDocs,
    notifDocs,
    adminDocs,
    inviteDocs,
    requestDocs,
    auditDocs,
  ] = await Promise.all([
    InstitutionSettingsModel.findById("singleton").lean(),
    DepartmentModel.find({}).lean(),
    ClassSectionModel.find({}).lean(),
    TeacherModel.find({}).lean(),
    user.role === "student" ? StudentModel.find({ _id: user.id }).lean() : StudentModel.find({}).lean(),
    user.role === "admin" ? ApplicantModel.find({}).lean() : Promise.resolve([]),
    AttendanceRecordModel.find({}).sort({ date: -1 }).lean(),
    AttendanceLockModel.find({}).lean(),
    user.role === "student"
      ? AttendanceCondonationModel.find({ _id: user.id }).lean()
      : AttendanceCondonationModel.find({}).lean(),
    FeeHeadModel.find({}).lean(),
    user.role === "admin"
      ? DueItemModel.find({}).lean()
      : user.role === "student"
      ? DueItemModel.find({ studentId: user.id }).lean()
      : Promise.resolve([]),
    user.role === "admin"
      ? FeePaymentModel.find({}).sort({ createdAtMs: -1 }).lean()
      : user.role === "student"
      ? FeePaymentModel.find({ studentId: user.id }).sort({ createdAtMs: -1 }).lean()
      : Promise.resolve([]),
    user.role === "admin"
      ? SalaryRecordModel.find({}).sort({ createdAtMs: -1 }).lean()
      : Promise.resolve([]),
    user.role === "admin"
      ? FinanceEntryModel.find({}).sort({ createdAtMs: -1 }).lean()
      : Promise.resolve([]),
    RoutineSlotModel.find({}).sort({ period: 1 }).lean(),
    ExamScheduleModel.find({}).sort({ isoDate: 1 }).lean(),
    ExamSeatPlanModel.find({}).sort({ examDate: 1, createdAtMs: -1 }).lean(),
    user.role === "student"
      ? StudentMarkModel.find({ studentId: user.id, status: "Published" }).lean()
      : user.role === "teacher" ||
        user.isSuperAdmin ||
        (user.role === "admin" && user.adminDepartment === "Exam Control")
      ? StudentMarkModel.find({}).lean()
      : StudentMarkModel.find({ status: "Published" }).lean(),
    AssignmentModel.find({}).sort({ createdAtMs: -1 }).lean(),
    StudyMaterialModel.find({}).sort({ createdAtMs: -1 }).lean(),
    AcademicCalendarEventModel.find({}).sort({ startDate: 1, createdAtMs: -1 }).lean(),
    NoticeModel.find({}).sort({ createdAtMs: -1 }).lean(),
    NotificationModel.find({ targetRoles: user.role }).sort({ createdAtMs: -1 }).lean(),
    user.role === "admin"
      ? AdminModel.find({}).sort({ isSuperAdmin: -1, createdAt: 1 }).lean()
      : Promise.resolve([]),
    user.role === "admin" ? AdminInviteModel.find({}).sort({ createdAt: -1 }).lean() : Promise.resolve([]),
    user.role === "admin"
      ? AdminRequestModel.find({}).sort({ createdAtMs: -1 }).lean()
      : Promise.resolve([]),
    user.role === "admin"
      ? AuditLogModel.find({}).sort({ createdAtMs: -1 }).limit(400).lean()
      : Promise.resolve([]),
  ]);

  const attendanceCondonations: CmsState["attendanceCondonations"] = {};
  for (const c of condDocs) {
    attendanceCondonations[c._id] = {
      studentId: c._id,
      reason: c.reason,
      clearedBy: c.clearedBy,
      clearedAt: c.clearedAt,
    };
  }

  return {
    settings: {
      institutionName: settingsRow?.institutionName || "Daffodil International College",
      shortName: settingsRow?.shortName || "Daffodil College",
      academicSession: settingsRow?.academicSession || "2025 – 2026",
      eiin: settingsRow?.eiin || "108452",
      gradingScale: settingsRow?.gradingScale || "GPA 5.0 (Bangladesh HSC NCTB Standard)",
      address: settingsRow?.address || "Mirpur Road, Dhanmondi, Dhaka-1207",
    },
    emergencyLockdown: Boolean(settingsRow?.emergencyLockdown),
    requireOfficialEmail: Boolean(settingsRow?.requireOfficialEmail),
    attendancePolicyThreshold: Number(settingsRow?.attendancePolicyThreshold ?? 75),
    lockedAttendanceKeys: lockDocs.map((l) => l._id),
    attendanceCondonations,
    admins: adminDocs.map((a) => ({
      id: a._id,
      adminId: a.adminId,
      fullName: a.fullName,
      email: a.email,
      phone: a.phone,
      designation: a.designation,
      isSuperAdmin: Boolean(a.isSuperAdmin),
      department: a.department === "Examination Cell" ? "Exam Control" : a.department,
      permissions: a.permissions,
      status: a.status,
      employeeId: a.employeeId,
      password: "",
      customPasswordSet: Boolean(a.customPasswordSet),
      createdAt: a.createdAt,
      approvedBy: a.approvedBy,
      inviteCodeUsed: a.inviteCodeUsed,
      officeRoom: a.officeRoom || "",
      officeHours: a.officeHours || "",
      emergencyContact: a.emergencyContact || "",
      address: a.address || "",
      qualification: a.qualification || "",
      bio: a.bio || "",
    })),
    adminInvites: inviteDocs.map((inv) => ({
      id: inv._id,
      code: inv.code,
      boundEmail: inv.boundEmail,
      designation: inv.designation,
      department: inv.department === "Examination Cell" ? "Exam Control" : inv.department,
      createdBy: inv.createdBy,
      createdAt: inv.createdAt,
      expiresAt: inv.expiresAt,
      status: inv.status,
      usedByEmail: inv.usedByEmail,
      usedAt: inv.usedAt,
    })),
    adminRequests: requestDocs.map((r) => ({
      id: r._id,
      fullName: r.fullName,
      email: r.email,
      phone: r.phone,
      employeeId: r.employeeId,
      designation: r.designation,
      requestedDepartment: r.requestedDepartment === "Examination Cell" ? "Exam Control" : r.requestedDepartment,
      assignedDepartment: r.assignedDepartment === "Examination Cell" ? "Exam Control" : r.assignedDepartment,
      password: "",
      registrationMode: r.registrationMode,
      inviteCodeProvided: r.inviteCodeProvided,
      status: r.status,
      requestedAt: r.requestedAt,
      reviewedBy: r.reviewedBy,
      reviewedAt: r.reviewedAt,
      rejectionReason: r.rejectionReason,
    })),
    auditLogs: auditDocs.map((l) => ({
      id: l._id,
      timestamp: l.timestamp,
      actorName: l.actorName,
      actorId: l.actorId || undefined,
      actorRole: l.actorRole,
      action: l.action,
      target: l.target,
      details: l.details,
      severity: l.severity,
    })),
    departments: deptDocs.map((d) => ({
      id: d._id,
      name: d.name,
      gpaScale: Number(d.gpaScale),
      status: d.status,
      subjects: (d.subjects || []).map((s) => ({
        id: s.id,
        code: s.code,
        name: s.name,
        gpaWeight: Number(s.gpaWeight ?? 1.0),
        theoryMax: Number(s.theoryMax ?? 0),
        practicalMax: Number(s.practicalMax ?? 0),
        mcqMax: Number(s.mcqMax ?? 0),
        isFourthSubject: Boolean(s.isFourthSubject),
        assignedTeacherId: s.assignedTeacherId || "",
        assignedTeacherName: s.assignedTeacherName || "",
      })),
    })),
    classes: classDocs.map((c) => ({
      id: c._id,
      department: c.department || "Science",
      className: c.className,
      shortClass: c.shortClass,
      section: c.section,
      room: c.room,
      classTeacherId: c.classTeacherId,
      classTeacherName: c.classTeacherName,
      capacity: Number(c.capacity),
    })),
    teachers: teacherDocs.map((t) => ({
      id: t._id,
      teacherCode: t.teacherCode,
      userId: t.userId,
      email: t.email || "",
      password: "",
      fullName: t.fullName,
      phone: t.phone,
      department: t.department,
      subject: t.subject,
      accessLevel: t.accessLevel,
      assignedClasses: t.assignedClasses || [],
      portalPermissions: Array.isArray(t.portalPermissions)
        ? (t.portalPermissions as TeacherPermissionKey[])
        : [...ALL_TEACHER_PERMISSIONS],
      cvSummary: t.cvSummary,
      qualification: t.qualification,
      specialization: t.specialization || "",
      experience: t.experience || "",
      officeHours: t.officeHours || "",
      officeRoom: t.officeRoom || "",
      joinedDate: t.joinedDate,
    })),
    students: studentDocs.map((st) => ({
      id: st._id,
      userId: st.userId,
      email: st.email || "",
      password: "",
      roll: st.roll,
      fullName: st.fullName,
      classSection: st.classSection,
      department: st.department,
      guardianContact: st.guardianContact,
      guardianName: st.guardianName,
      bloodGroup: st.bloodGroup,
      dob: st.dob,
      address: st.address,
      sscGpa: Number(st.sscGpa),
      prevAcademicRecord: st.prevAcademicRecord,
      status: st.status,
      admissionDate: st.admissionDate,
      portalPermissions: Array.isArray(st.portalPermissions)
        ? (st.portalPermissions as StudentPermissionKey[])
        : [...ALL_STUDENT_PERMISSIONS],
    })),
    applicants: applicantDocs.map((a) => ({
      id: a._id,
      name: a.name,
      sscRoll: a.sscRoll,
      department: a.department,
      sscGpa: Number(a.sscGpa),
      scienceMathMarks: Number(a.scienceMathMarks),
      board: a.board,
      status: a.status,
      phone: a.phone || "",
      guardianName: a.guardianName || "",
      guardianContact: a.guardianContact || "",
      documents: a.documents || {
        sscMarksheet: false,
        sscAdmitCard: false,
        testimonial: false,
        birthCertOrNid: false,
        photo: false,
      },
      verificationStatus: a.verificationStatus || "Unverified",
      verificationNote: a.verificationNote || "",
      assignedSection: a.assignedSection || "",
      generatedStudentId: a.generatedStudentId || "",
      generatedRoll: a.generatedRoll || "",
      appliedAt: a.appliedAt || "",
    })),
    attendanceRecords: attDocs.map((r) => ({
      id: r._id,
      date: r.date,
      classSection: r.classSection,
      department: r.department,
      subject: r.subject,
      teacherId: r.teacherId,
      entries: r.entries || {},
    })),
    feeHeads: feeHeadDocs.map((f) => ({
      id: f._id,
      name: f.name,
      appliesTo: f.appliesTo,
      amount: Number(f.amount),
      frequency: f.frequency,
    })),
    dues: dueDocs.map((d) => ({
      id: d._id,
      studentId: d.studentId,
      studentName: d.studentName,
      roll: d.roll,
      feeHead: d.feeHead,
      category: d.category || "Fee",
      amount: Number(d.amount),
      paidAmount: Number(d.paidAmount),
      since: d.since,
    })),
    payments: paymentDocs.map((p) => ({
      id: p._id,
      receiptNo: p.receiptNo,
      studentId: p.studentId,
      studentName: p.studentName,
      roll: p.roll,
      classSection: p.classSection,
      feeHead: p.feeHead,
      amount: Number(p.amount),
      method: p.method,
      date: p.date,
      note: p.note,
      createdAtMs: Number(p.createdAtMs || 0),
    })),
    salaries: salaryDocs.map((sal) => ({
      id: sal._id,
      staffId: sal.staffId,
      staffName: sal.staffName,
      staffRole: sal.staffRole,
      designation: sal.designation,
      month: sal.month,
      baseSalary: Number(sal.baseSalary),
      allowance: Number(sal.allowance),
      deduction: Number(sal.deduction),
      netSalary: Number(sal.netSalary),
      status: sal.status,
      paidDate: sal.paidDate,
      paymentMethod: sal.paymentMethod,
      note: sal.note,
    })),
    financeEntries: financeDocs.map((fe) => ({
      id: fe._id,
      type: fe.type,
      category: fe.category,
      title: fe.title,
      amount: Number(fe.amount),
      date: fe.date,
      recordedBy: fe.recordedBy,
      note: fe.note,
    })),
    routineSlots: routineDocs.map((rt) => ({
      id: rt._id,
      classSection: rt.classSection,
      period: Number(rt.period),
      time: rt.time,
      room: rt.room || "",
      teacherId: rt.teacherId || "",
      teacherName: rt.teacherName || "",
      sat: rt.sat,
      sun: rt.sun,
      mon: rt.mon,
      tue: rt.tue,
      wed: rt.wed,
      thu: rt.thu || "—",
    })),
    examSchedule: examDocs.map((ex) => ({
      id: ex._id,
      examName: ex.examName,
      category: ex.category || "class-exam",
      subject: ex.subject,
      classSection: ex.classSection,
      topic: ex.topic || "",
      totalMarks: ex.totalMarks !== undefined ? Number(ex.totalMarks) : undefined,
      room: ex.room,
      date: ex.date,
      isoDate: ex.isoDate,
      time: ex.time,
      invigilator: ex.invigilator,
      createdById: ex.createdById,
      createdByName: ex.createdByName,
      createdByRole: ex.createdByRole,
    })),
    seatPlans: seatPlanDocs.map((sp) => ({
      id: sp._id,
      examName: sp.examName,
      examDate: sp.examDate,
      time: sp.time,
      room: sp.room,
      classSection: sp.classSection,
      rollFrom: sp.rollFrom,
      rollTo: sp.rollTo,
      seatCount: Number(sp.seatCount),
      invigilatorId: sp.invigilatorId || "",
      invigilatorName: sp.invigilatorName,
    })),
    marks: markDocs.map((m) => ({
      id: m._id,
      examName: m.examName,
      examDate: m.examDate || "",
      testTag: m.testTag || "",
      classSection: m.classSection,
      subject: m.subject,
      studentId: m.studentId,
      roll: m.roll,
      studentName: m.studentName,
      theory: Number(m.theory),
      practical: Number(m.practical),
      mcq: Number(m.mcq),
      status: m.status,
    })),
    assignments: assignmentDocs.map((a) => ({
      id: a._id,
      title: a.title,
      subject: a.subject,
      classSection: a.classSection,
      teacherId: a.teacherId,
      teacherName: a.teacherName,
      totalMarks: Number(a.totalMarks),
      deadline: a.deadline,
      deadlineIso: a.deadlineIso,
      attachmentName: a.attachmentName,
      instructions: a.instructions,
      status: a.status,
      submissions: (a.submissions || []).filter(
        (s) => user.role !== "student" || s.studentId === user.id
      ),
    })),
    studyMaterials: materialDocs.map((m) => ({
      id: m._id,
      title: m.title,
      subject: m.subject,
      classSection: m.classSection,
      teacherId: m.teacherId,
      teacherName: m.teacherName,
      materialType: m.materialType,
      topic: m.topic || "",
      resourceUrl: m.resourceUrl || "",
      description: m.description || "",
      createdAt: m.createdAt,
    })),
    calendarEvents: calendarDocs.map((ev) => ({
      id: ev._id,
      title: ev.title,
      eventType:
        (ev.eventType as string) === "Syllabus Milestone" ? "Academic Event" : ev.eventType,
      startDate: ev.startDate,
      endDate: ev.endDate || "",
      department: ev.department || "",
      classSection: ev.classSection || "",
      description: ev.description || "",
    })),
    notices: noticeDocs
      .filter((n) => {
        if (user.role === "student") {
          const myClass = studentDocs[0]?.classSection;
          return (
            n.visibleTo === "Everyone" ||
            n.visibleTo === "Students only" ||
            (n.visibleTo === "Specific class" && Boolean(myClass && n.targetClass === myClass))
          );
        }
        if (user.role === "teacher") {
          return n.visibleTo === "Everyone" || n.visibleTo === "Teachers only";
        }
        if (user.role === "admin") {
          const adminScope = user.isSuperAdmin ? "Super Admin" : user.adminDepartment;
          const matchesAdminScope =
            !Array.isArray(n.targetAdminScopes) ||
            n.targetAdminScopes.length === 0 ||
            Boolean(adminScope && n.targetAdminScopes.includes(adminScope));
          const isTargetedToAdmin =
            n.visibleTo === "Everyone" || (n.visibleTo === "Office Admins only" && matchesAdminScope);
          const isCreator = Boolean(n.createdById && n.createdById === user.id);
          return isTargetedToAdmin || isCreator;
        }
        return false;
      })
      .map((n) => ({
        id: n._id,
        title: n.title,
        details: n.details,
        visibleTo: n.visibleTo,
        targetClass: n.targetClass,
        targetAdminScopes: n.targetAdminScopes,
        createdById: n.createdById,
        createdByName: n.createdByName,
        dateLabel: n.dateLabel,
        createdAt: n.createdAt,
        pinned: Boolean(n.pinned),
      })),
    notifications: notifDocs
      .filter((nf) => doesNotificationMatchUser(nf, user, studentDocs[0]?.classSection))
      .map((nf) => {
        const hasReadBy = Array.isArray(nf.readBy) && nf.readBy.length > 0;
        const isRead = hasReadBy ? nf.readBy!.includes(user.id) : Boolean(nf.read);
        return {
          id: nf._id,
          title: nf.title,
          message: nf.message,
          category: nf.category,
          targetRoles: nf.targetRoles,
          targetAdminScopes: nf.targetAdminScopes,
          targetUserIds: nf.targetUserIds,
          targetClass: nf.targetClass,
          readBy: nf.readBy,
          timeLabel: nf.timeLabel,
          read: isRead,
          createdAtMs: Number(nf.createdAtMs || Date.now()),
        };
      }),
  };
}
