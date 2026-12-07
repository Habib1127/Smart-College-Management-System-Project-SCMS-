import { Router } from "express";
import {
  ALL_STUDENT_PERMISSIONS,
  ALL_TEACHER_PERMISSIONS,
  type StudentPermissionKey,
  type TeacherPermissionKey,
} from "../../../frontend/src/types/cms";
import {
  requireAdminPermission,
  requireAuth,
  type AuthenticatedRequest,
} from "../../middleware/auth.middleware";
import { catchAsync } from "../../utils/catchAsync";
import { hashPassword } from "../../utils/crypto";
import { insertAdminAudit, insertNotification, loadCmsStateForUser } from "../settings/stateSnapshot.service";
import {
  ApplicantModel,
  ClassSectionModel,
  DepartmentModel,
  StudentModel,
  TeacherModel,
} from "./academic.model";
import { AttendanceCondonationModel, DueItemModel } from "../operations/operations.model";

export const academicRoutes = Router();
academicRoutes.use(requireAuth);

// ─── DEPARTMENTS & SUBJECTS ─────────────────────────────────────────────────
academicRoutes.post(
  "/departments",
  requireAdminPermission("department"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const cleanName = String(req.body?.name || "").trim();
    if (!cleanName) {
      res.status(400).json({ error: "Department name is required" });
      return;
    }
    await DepartmentModel.create({
      _id: `dept-${Date.now()}`,
      name: cleanName,
      gpaScale: Number(req.body?.gpaScale) || 5.0,
      status: "Active",
      subjects: [],
    });
    await insertAdminAudit(req.authUser!, {
      action: "Department Created",
      target: cleanName,
      details: `Created academic department ${cleanName} (GPA scale ${Number(req.body?.gpaScale) || 5.0}).`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

academicRoutes.post(
  "/departments/:id/subjects",
  requireAdminPermission("department"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const deptId = String(req.params.id);
    const sub = {
      id: `sub-${Date.now()}`,
      code: String(req.body?.code || "").trim(),
      name: String(req.body?.name || "").trim(),
      gpaWeight: Number(req.body?.gpaWeight) || 1.0,
      theoryMax: Number(req.body?.theoryMax) || 0,
      practicalMax: Number(req.body?.practicalMax) || 0,
      mcqMax: Number(req.body?.mcqMax) || 0,
      isFourthSubject: Boolean(req.body?.isFourthSubject),
    };
    if (!sub.code || !sub.name) {
      res.status(400).json({ error: "Subject code and name are required" });
      return;
    }
    await DepartmentModel.updateOne({ _id: deptId }, { $push: { subjects: sub } });
    await insertAdminAudit(req.authUser!, {
      action: "Subject Added",
      target: `${sub.name} (${sub.code})`,
      details: `Added subject ${sub.code} · ${sub.name} to department ${deptId}.`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

academicRoutes.patch(
  "/departments/:deptId/subjects/:subId",
  requireAdminPermission("department"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const deptId = String(req.params.deptId);
    const subId = String(req.params.subId);
    const assignedTeacherId = String(req.body?.assignedTeacherId || "").trim();
    let assignedTeacherName = String(req.body?.assignedTeacherName || "").trim();

    if (assignedTeacherId) {
      const teacher = await TeacherModel.findById(assignedTeacherId).lean();
      if (teacher) {
        assignedTeacherName = teacher.fullName;
      }
    } else {
      assignedTeacherName = "";
    }

    const deptDoc = await DepartmentModel.findById(deptId).lean();
    const subDoc = deptDoc?.subjects?.find((s) => s.id === subId);

    await DepartmentModel.updateOne(
      { _id: deptId, "subjects.id": subId },
      {
        $set: {
          "subjects.$.assignedTeacherId": assignedTeacherId,
          "subjects.$.assignedTeacherName": assignedTeacherName,
        },
      }
    );
    await insertAdminAudit(req.authUser!, {
      action: "Subject Teacher Allocated",
      target: `${subDoc ? `${subDoc.name} (${subDoc.code})` : subId}`,
      details: assignedTeacherName
        ? `Assigned ${assignedTeacherName} to ${subDoc?.name || subId} (${deptDoc?.name || deptId}).`
        : `Cleared teacher assignment for ${subDoc?.name || subId}.`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

academicRoutes.delete(
  "/departments/:deptId/subjects/:subId",
  requireAdminPermission("department"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const deptId = String(req.params.deptId);
    const subId = String(req.params.subId);
    const deptDoc = await DepartmentModel.findById(deptId).lean();
    const subDoc = deptDoc?.subjects?.find((s) => s.id === subId);
    await DepartmentModel.updateOne(
      { _id: deptId },
      { $pull: { subjects: { id: subId } } }
    );
    await insertAdminAudit(req.authUser!, {
      action: "Subject Removed",
      target: subDoc ? `${subDoc.name} (${subDoc.code})` : subId,
      details: `Removed subject from ${deptDoc?.name || deptId}.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

academicRoutes.delete(
  "/departments/:id",
  requireAdminPermission("department"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const deptId = String(req.params.id);
    const deptDoc = await DepartmentModel.findById(deptId).lean();
    await DepartmentModel.deleteOne({ _id: deptId });
    await insertAdminAudit(req.authUser!, {
      action: "Department Removed",
      target: deptDoc?.name || deptId,
      details: `Deleted academic department ${deptDoc?.name || deptId}.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

// ─── CLASSES & SECTIONS ─────────────────────────────────────────────────────
academicRoutes.post(
  "/classes",
  requireAdminPermission("class"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const shortClass = String(req.body?.shortClass || "").trim();
    const section = String(req.body?.section || "").trim();
    const dept = String(req.body?.department || "Science").trim();
    await ClassSectionModel.create({
      _id: `cls-${Date.now()}`,
      department: dept,
      className: String(req.body?.className || "").trim(),
      shortClass,
      section,
      room: String(req.body?.room || "").trim(),
      classTeacherId: String(req.body?.classTeacherId || ""),
      classTeacherName: String(req.body?.classTeacherName || ""),
      capacity: Number(req.body?.capacity) || 45,
    });
    await insertAdminAudit(req.authUser!, {
      action: "Class Section Created",
      target: `${shortClass} · ${section} (${dept})`,
      details: `Created class section in ${dept} department (Room ${String(req.body?.room || "TBA").trim()}).`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

academicRoutes.patch(
  "/classes/:id",
  requireAdminPermission("class"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const clsId = String(req.params.id);
    const existing = await ClassSectionModel.findById(clsId).lean();
    if (!existing) {
      res.status(404).json({ error: "Class section not found" });
      return;
    }
    await ClassSectionModel.updateOne(
      { _id: clsId },
      {
        $set: {
          department:
            req.body?.department !== undefined
              ? String(req.body.department).trim() || "Science"
              : existing.department || "Science",
          room: req.body?.room !== undefined ? String(req.body.room).trim() : existing.room,
          classTeacherId:
            req.body?.classTeacherId !== undefined
              ? String(req.body.classTeacherId)
              : existing.classTeacherId,
          classTeacherName:
            req.body?.classTeacherName !== undefined
              ? String(req.body.classTeacherName)
              : existing.classTeacherName,
          capacity: req.body?.capacity !== undefined ? Number(req.body.capacity) : existing.capacity,
        },
      }
    );
    await insertAdminAudit(req.authUser!, {
      action: "Class Section Updated",
      target: `${existing.shortClass} · ${existing.section}`,
      details: `Updated room, capacity, or class teacher assignment for ${existing.shortClass} · ${existing.section}.`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

academicRoutes.delete(
  "/classes/:id",
  requireAdminPermission("class"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const clsId = String(req.params.id);
    const existing = await ClassSectionModel.findById(clsId).lean();
    await ClassSectionModel.deleteOne({ _id: clsId });
    await insertAdminAudit(req.authUser!, {
      action: "Class Section Removed",
      target: existing ? `${existing.shortClass} · ${existing.section}` : clsId,
      details: `Deleted class section ${existing ? `${existing.shortClass} · ${existing.section}` : clsId}.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

// ─── TEACHERS MANAGEMENT ────────────────────────────────────────────────────
academicRoutes.post(
  "/teachers",
  requireAdminPermission("teachers"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    if (!req.authUser?.isSuperAdmin) {
      res.status(403).json({ error: "Only Super Admin can create new teacher accounts." });
      return;
    }
    const cleanUserId = String(req.body?.userId || "").trim().toLowerCase();
    const cleanEmail = String(req.body?.email || "").trim().toLowerCase();
    const pw = String(req.body?.password || "");
    const fullName = String(req.body?.fullName || "").trim();
    const subject = String(req.body?.subject || "").trim();
    const department = String(req.body?.department || "Science").trim();

    if (!fullName || !cleanUserId || pw.length < 4) {
      res.status(400).json({ error: "Full name, Short Login ID, and password are required" });
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: "Enter a valid teacher email address or leave blank" });
      return;
    }

    const dupId = await TeacherModel.findOne({
      $or: [{ userId: cleanUserId }, { email: cleanUserId }],
    }).lean();
    if (dupId) {
      res.status(409).json({ error: "A teacher with this Login ID already exists" });
      return;
    }
    if (cleanEmail) {
      const dupEmail = await TeacherModel.findOne({
        $or: [{ email: cleanEmail }, { userId: cleanEmail }],
      }).lean();
      if (dupEmail) {
        res.status(409).json({ error: "A teacher with this email already exists" });
        return;
      }
    }

    const rawClasses = Array.isArray(req.body?.assignedClasses)
      ? req.body.assignedClasses.map(String).filter(Boolean)
      : ["1st Yr · A"];
    const rawPerms =
      req.authUser?.isSuperAdmin && Array.isArray(req.body?.portalPermissions)
        ? req.body.portalPermissions.filter((p: unknown): p is TeacherPermissionKey =>
            ALL_TEACHER_PERMISSIONS.includes(p as TeacherPermissionKey)
          )
        : [...ALL_TEACHER_PERMISSIONS];

    // Use explicit Teacher ID if provided, or derive from ID-like Short Login ID (e.g. TEA-121)
    let teacherCode = String(req.body?.teacherCode || "").trim().toUpperCase();
    if (!teacherCode && /[0-9]|[-_]/.test(cleanUserId) && !cleanUserId.includes("@")) {
      teacherCode = cleanUserId.toUpperCase();
    }
    if (!teacherCode) {
      teacherCode = `TEA-${Math.floor(130 + Math.random() * 860)}`;
    }
    const dupCode = await TeacherModel.findOne({ teacherCode }).lean();
    if (dupCode) {
      res.status(409).json({ error: `Teacher ID '${teacherCode}' is already assigned to ${dupCode.fullName}` });
      return;
    }

    await TeacherModel.create({
      _id: `tch-${Date.now()}`,
      teacherCode,
      userId: cleanUserId,
      email: cleanEmail,
      passwordHash: hashPassword(pw),
      fullName,
      phone: String(req.body?.phone || "").trim(),
      department,
      subject,
      accessLevel: req.body?.accessLevel === "Class Teacher" ? "Class Teacher" : "Subject Teacher",
      assignedClasses: rawClasses,
      portalPermissions: rawPerms,
      cvSummary: String(req.body?.cvSummary || "").trim() || `${subject} faculty in the ${department} department.`,
      qualification: String(req.body?.qualification || "").trim() || "M.Sc. / M.A. (Admin Verified)",
      specialization: String(req.body?.specialization || "").trim(),
      experience: String(req.body?.experience || "").trim(),
      officeHours: String(req.body?.officeHours || "").trim(),
      officeRoom: String(req.body?.officeRoom || "").trim(),
      joinedDate: new Date().toISOString().slice(0, 10),
    });

    await insertAdminAudit(req.authUser!, {
      action: "Teacher Added",
      target: `${fullName} (${teacherCode})`,
      details: `Onboarded ${fullName} to ${department} · ${subject} (${rawClasses.join(", ")}).`,
    });

    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

academicRoutes.patch(
  "/teachers/:id",
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const teacherId = String(req.params.id);
    const isAdminWithPerm =
      user.role === "admin" && (user.isSuperAdmin || user.permissions?.includes("teachers"));
    const isSelf = user.role === "teacher" && user.id === teacherId;
    if (!isAdminWithPerm && !isSelf) {
      res.status(403).json({ error: "Not authorized to update this teacher profile" });
      return;
    }

    const existing = await TeacherModel.findById(teacherId).lean();
    if (!existing) {
      res.status(404).json({ error: "Teacher not found" });
      return;
    }

    const patch = req.body || {};
    let nextTeacherCode = existing.teacherCode;
    let nextUserId = existing.userId;
    let nextEmail = existing.email || "";

    if (isAdminWithPerm && patch.teacherCode !== undefined) {
      const candidateCode = String(patch.teacherCode).trim().toUpperCase();
      if (candidateCode.length < 2 || /\s/.test(candidateCode)) {
        res.status(400).json({ error: "Teacher ID must be at least 2 characters with no spaces" });
        return;
      }
      if (candidateCode !== existing.teacherCode) {
        const dup = await TeacherModel.findOne({
          _id: { $ne: teacherId },
          teacherCode: candidateCode,
        }).lean();
        if (dup) {
          res.status(409).json({ error: `Teacher ID '${candidateCode}' is already in use` });
          return;
        }
      }
      nextTeacherCode = candidateCode;
    }

    if (isAdminWithPerm && patch.userId !== undefined) {
      const candidate = String(patch.userId).trim().toLowerCase();
      if (candidate.length < 2) {
        res.status(400).json({ error: "Short Login ID must be at least 2 characters" });
        return;
      }
      if (candidate !== existing.userId) {
        const dup = await TeacherModel.findOne({
          _id: { $ne: teacherId },
          $or: [{ userId: candidate }, { email: candidate }],
        }).lean();
        if (dup) {
          res.status(409).json({ error: "Another teacher already uses this Login ID" });
          return;
        }
      }
      nextUserId = candidate;
    }

    if (patch.email !== undefined) {
      const candidateEmail = String(patch.email).trim().toLowerCase();
      if (candidateEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidateEmail)) {
        res.status(400).json({ error: "Enter a valid email address or leave blank" });
        return;
      }
      if (candidateEmail && candidateEmail !== existing.email) {
        const dup = await TeacherModel.findOne({
          _id: { $ne: teacherId },
          $or: [{ email: candidateEmail }, { userId: candidateEmail }],
        }).lean();
        if (dup) {
          res.status(409).json({ error: "Another teacher already uses this email" });
          return;
        }
      }
      nextEmail = candidateEmail;
    }

    if (user.role === "admin" && !user.isSuperAdmin && patch.portalPermissions !== undefined) {
      res.status(403).json({
        error: "Only Super Admin can configure Teacher Portal sections & access control.",
      });
      return;
    }

    const nextPortalPerms =
      isAdminWithPerm && user.isSuperAdmin && Array.isArray(patch.portalPermissions)
        ? patch.portalPermissions.filter((p: unknown): p is TeacherPermissionKey =>
            ALL_TEACHER_PERMISSIONS.includes(p as TeacherPermissionKey)
          )
        : existing.portalPermissions;

    await TeacherModel.updateOne(
      { _id: teacherId },
      {
        $set: {
          teacherCode: nextTeacherCode,
          userId: nextUserId,
          email: nextEmail,
          fullName: patch.fullName !== undefined ? String(patch.fullName).trim() || existing.fullName : existing.fullName,
          phone: patch.phone !== undefined ? String(patch.phone) : existing.phone,
          department:
            isAdminWithPerm && patch.department !== undefined
              ? String(patch.department)
              : existing.department,
          subject:
            isAdminWithPerm && patch.subject !== undefined
              ? String(patch.subject)
              : existing.subject,
          accessLevel:
            isAdminWithPerm && patch.accessLevel !== undefined
              ? patch.accessLevel
              : existing.accessLevel,
          assignedClasses:
            isAdminWithPerm && Array.isArray(patch.assignedClasses)
              ? patch.assignedClasses.map(String)
              : existing.assignedClasses,
          portalPermissions: nextPortalPerms,
          cvSummary: patch.cvSummary !== undefined ? String(patch.cvSummary) : existing.cvSummary,
          qualification:
            patch.qualification !== undefined ? String(patch.qualification) : existing.qualification,
          specialization:
            patch.specialization !== undefined ? String(patch.specialization) : existing.specialization,
          experience:
            patch.experience !== undefined ? String(patch.experience) : existing.experience,
          officeHours:
            patch.officeHours !== undefined ? String(patch.officeHours) : existing.officeHours,
          officeRoom:
            patch.officeRoom !== undefined ? String(patch.officeRoom) : existing.officeRoom,
        },
      }
    );

    if (user.role === "admin") {
      await insertAdminAudit(user, {
        action: "Teacher Profile Updated",
        target: `${patch.fullName ? String(patch.fullName).trim() : existing.fullName} (${nextTeacherCode})`,
        details: `Updated teacher profile, subject allocation, or portal access for ${existing.fullName}.`,
      });
    }

    res.json({ state: await loadCmsStateForUser(user) });
  })
);

academicRoutes.patch(
  "/teachers/portal-permissions/bulk",
  requireAdminPermission("teachers"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    if (!req.authUser?.isSuperAdmin) {
      res.status(403).json({
        error: "Only Super Admin can bulk configure Teacher Portal sections & access control.",
      });
      return;
    }
    const rawPerms = Array.isArray(req.body?.portalPermissions)
      ? req.body.portalPermissions.filter((p: unknown): p is TeacherPermissionKey =>
          ALL_TEACHER_PERMISSIONS.includes(p as TeacherPermissionKey)
        )
      : [...ALL_TEACHER_PERMISSIONS];
    const scope = String(req.body?.scope || "ALL").trim();
    const filter = scope === "ALL" || !scope ? {} : { department: scope };
    await TeacherModel.updateMany(filter, { $set: { portalPermissions: rawPerms } });
    await insertAdminAudit(req.authUser!, {
      action: "Teacher Portal Access Updated",
      target: scope === "ALL" || !scope ? "All Teachers" : `${scope} Teachers`,
      details: `Bulk updated teacher portal permissions (${rawPerms.length}/${ALL_TEACHER_PERMISSIONS.length} sections enabled).`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

academicRoutes.delete(
  "/teachers/:id",
  requireAdminPermission("teachers"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    if (!req.authUser?.isSuperAdmin) {
      res.status(403).json({ error: "Only Super Admin can remove teacher accounts." });
      return;
    }
    const teacherId = String(req.params.id);
    const existing = await TeacherModel.findById(teacherId).lean();
    await TeacherModel.deleteOne({ _id: teacherId });
    await insertAdminAudit(req.authUser!, {
      action: "Teacher Removed",
      target: existing ? `${existing.fullName} (${existing.teacherCode})` : teacherId,
      details: `Removed teacher record ${existing ? `${existing.fullName} (${existing.teacherCode})` : teacherId}.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

// ─── STUDENTS MANAGEMENT ────────────────────────────────────────────────────
academicRoutes.post(
  "/students",
  requireAdminPermission("students"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const cleanUserId = String(req.body?.userId || "").trim().toLowerCase();
    const cleanEmail = String(req.body?.email || "").trim().toLowerCase();
    const pw = String(req.body?.password || "");
    const fullName = String(req.body?.fullName || "").trim();
    if (!fullName || !cleanUserId || pw.length < 4) {
      res.status(400).json({ error: "Full name, Short Login ID, and password are required" });
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: "Enter a valid student email address or leave blank" });
      return;
    }

    const dup = await StudentModel.findOne({
      $or: [{ userId: cleanUserId }, { email: cleanUserId }],
    }).lean();
    if (dup) {
      res.status(409).json({ error: "A student with this Login ID already exists" });
      return;
    }
    if (cleanEmail) {
      const dupEmail = await StudentModel.findOne({
        $or: [{ email: cleanEmail }, { userId: cleanEmail }],
      }).lean();
      if (dupEmail) {
        res.status(409).json({ error: "A student with this email already exists" });
        return;
      }
    }

    const rawPortalPerms =
      req.authUser?.isSuperAdmin && Array.isArray(req.body?.portalPermissions)
        ? req.body.portalPermissions.filter((p: unknown): p is StudentPermissionKey =>
            ALL_STUDENT_PERMISSIONS.includes(p as StudentPermissionKey)
          )
        : [...ALL_STUDENT_PERMISSIONS];

    const stuRoll = String(req.body?.roll || "").trim();
    const stuClass = String(req.body?.classSection || "1st Yr · A");
    const stuDept = String(req.body?.department || "Science");

    await StudentModel.create({
      _id: `stu-${Date.now()}`,
      userId: cleanUserId,
      email: cleanEmail,
      passwordHash: hashPassword(pw),
      roll: stuRoll,
      fullName,
      classSection: stuClass,
      department: stuDept,
      guardianContact: String(req.body?.guardianContact || "").trim(),
      guardianName: "Guardian on file",
      bloodGroup: "O+",
      dob: "2009-01-01",
      address: "Dhaka, Bangladesh",
      sscGpa: 4.85,
      prevAcademicRecord: "SSC 2025 · Dhaka Board",
      status: "Active",
      admissionDate: new Date().toISOString().slice(0, 10),
      portalPermissions: rawPortalPerms,
    });

    await insertAdminAudit(req.authUser!, {
      action: "Student Enrolled",
      target: `${fullName} (Roll ${stuRoll} · ${cleanUserId})`,
      details: `Direct enrollment into ${stuClass} (${stuDept}).`,
    });

    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

academicRoutes.patch(
  "/students/portal-permissions/bulk",
  requireAdminPermission("students"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    if (!req.authUser?.isSuperAdmin) {
      res.status(403).json({
        error: "Only Super Admin can configure Student Portal sections & access control.",
      });
      return;
    }
    const rawPerms = Array.isArray(req.body?.portalPermissions)
      ? req.body.portalPermissions.filter((p: unknown): p is StudentPermissionKey =>
          ALL_STUDENT_PERMISSIONS.includes(p as StudentPermissionKey)
        )
      : [...ALL_STUDENT_PERMISSIONS];
    const scope = String(req.body?.scope || "ALL").trim();
    const filter = scope === "ALL" || !scope ? {} : { classSection: scope };
    await StudentModel.updateMany(filter, { $set: { portalPermissions: rawPerms } });
    await insertAdminAudit(req.authUser!, {
      action: "Student Portal Access Updated",
      target: scope === "ALL" || !scope ? "All Students" : scope,
      details: `Bulk updated student portal permissions (${rawPerms.length}/${ALL_STUDENT_PERMISSIONS.length} sections enabled).`,
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

academicRoutes.post(
  "/students/promote",
  requireAdminPermission("students", "class"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const studentIds = Array.isArray(req.body?.studentIds)
      ? req.body.studentIds.map(String).filter(Boolean)
      : [];
    const fromClassSection = String(req.body?.fromClassSection || "").trim();
    const toClassSection = String(req.body?.toClassSection || "").trim();
    const toDepartment = String(req.body?.toDepartment || "").trim();

    if (!toClassSection) {
      res.status(400).json({ error: "Target class/section is required for promotion or transfer." });
      return;
    }

    const filter =
      studentIds.length > 0
        ? { _id: { $in: studentIds } }
        : fromClassSection
        ? { classSection: fromClassSection }
        : null;

    if (!filter) {
      res.status(400).json({ error: "Select students or source class section to promote/transfer." });
      return;
    }

    const targets = await StudentModel.find(filter).lean();
    if (targets.length === 0) {
      res.status(404).json({ error: "No matching students found for promotion." });
      return;
    }

    const updateSet: Record<string, string> = { classSection: toClassSection };
    if (toDepartment) {
      updateSet.department = toDepartment;
    }
    await StudentModel.updateMany(filter, { $set: updateSet });

    await insertAdminAudit(req.authUser!, {
      action: "Students Promoted / Transferred",
      target:
        targets.length === 1
          ? `${targets[0].fullName} (Roll ${targets[0].roll} · ${targets[0].userId})`
          : `${fromClassSection || "Selected Students"} (${targets.length} students)`,
      details: `Moved ${targets.length} student(s) to ${toClassSection}${toDepartment ? ` (${toDepartment})` : ""}.`,
    });

    res.json({ promotedCount: targets.length, state: await loadCmsStateForUser(req.authUser!) });
  })
);

academicRoutes.patch(
  "/students/:id",
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const studentId = String(req.params.id);
    const isAdminWithPerm =
      user.role === "admin" && (user.isSuperAdmin || user.permissions?.includes("students"));
    const isSelf = user.role === "student" && user.id === studentId;
    if (!isAdminWithPerm && !isSelf) {
      res.status(403).json({ error: "Not authorized to update this student profile" });
      return;
    }

    const existing = await StudentModel.findById(studentId).lean();
    if (!existing) {
      res.status(404).json({ error: "Student not found" });
      return;
    }

    const patch = req.body || {};
    let nextUserId = existing.userId;
    let nextEmail = existing.email || "";

    if (isAdminWithPerm && patch.userId !== undefined) {
      const candidate = String(patch.userId).trim().toLowerCase();
      if (candidate.length < 2) {
        res.status(400).json({ error: "Short Login ID must be at least 2 characters" });
        return;
      }
      if (candidate !== existing.userId) {
        const dup = await StudentModel.findOne({
          _id: { $ne: studentId },
          $or: [{ userId: candidate }, { email: candidate }],
        }).lean();
        if (dup) {
          res.status(409).json({ error: "Another student already uses this Login ID" });
          return;
        }
      }
      nextUserId = candidate;
    }

    if ((isAdminWithPerm || isSelf) && patch.email !== undefined) {
      const candidateEmail = String(patch.email).trim().toLowerCase();
      if (candidateEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidateEmail)) {
        res.status(400).json({ error: "Enter a valid email address or leave blank" });
        return;
      }
      if (candidateEmail && candidateEmail !== existing.email) {
        const dup = await StudentModel.findOne({
          _id: { $ne: studentId },
          $or: [{ email: candidateEmail }, { userId: candidateEmail }],
        }).lean();
        if (dup) {
          res.status(409).json({ error: "Another student already uses this email" });
          return;
        }
      }
      nextEmail = candidateEmail;
    }

    if (user.role === "admin" && !user.isSuperAdmin && patch.portalPermissions !== undefined) {
      res.status(403).json({
        error: "Only Super Admin can configure Student Portal sections & access control.",
      });
      return;
    }

    const nextPortalPerms =
      isAdminWithPerm && user.isSuperAdmin && Array.isArray(patch.portalPermissions)
        ? patch.portalPermissions.filter((p: unknown): p is StudentPermissionKey =>
            ALL_STUDENT_PERMISSIONS.includes(p as StudentPermissionKey)
          )
        : existing.portalPermissions;

    const nextFullName =
      isAdminWithPerm && patch.fullName !== undefined
        ? String(patch.fullName).trim() || existing.fullName
        : existing.fullName;
    const nextRoll =
      isAdminWithPerm && patch.roll !== undefined ? String(patch.roll) : existing.roll;

    await StudentModel.updateOne(
      { _id: studentId },
      {
        $set: {
          userId: nextUserId,
          email: nextEmail,
          fullName: nextFullName,
          guardianContact:
            patch.guardianContact !== undefined
              ? String(patch.guardianContact)
              : existing.guardianContact,
          guardianName:
            patch.guardianName !== undefined ? String(patch.guardianName) : existing.guardianName,
          bloodGroup:
            patch.bloodGroup !== undefined ? String(patch.bloodGroup) : existing.bloodGroup,
          dob: patch.dob !== undefined ? String(patch.dob) : existing.dob,
          address: patch.address !== undefined ? String(patch.address) : existing.address,
          status:
            isAdminWithPerm && patch.status !== undefined ? patch.status : existing.status,
          classSection:
            isAdminWithPerm && patch.classSection !== undefined
              ? String(patch.classSection)
              : existing.classSection,
          department:
            isAdminWithPerm && patch.department !== undefined
              ? String(patch.department)
              : existing.department,
          roll: nextRoll,
          portalPermissions: nextPortalPerms,
        },
      }
    );

    if (user.role === "admin") {
      const onlyPortalPermUpdate =
        user.isSuperAdmin &&
        patch.portalPermissions !== undefined &&
        patch.fullName === undefined &&
        patch.roll === undefined &&
        patch.classSection === undefined;
      await insertAdminAudit(user, {
        action: onlyPortalPermUpdate ? "Student Portal Access Updated" : "Student Profile Updated",
        target: `${nextFullName} (Roll ${nextRoll} · ${nextUserId})`,
        details: onlyPortalPermUpdate
          ? `Updated Student Portal access sections (${nextPortalPerms?.length ?? 0}/${ALL_STUDENT_PERMISSIONS.length} enabled).`
          : `Updated student record (${isAdminWithPerm && patch.classSection ? String(patch.classSection) : existing.classSection}).`,
      });
    }

    res.json({ state: await loadCmsStateForUser(user) });
  })
);

academicRoutes.delete(
  "/students/:id",
  requireAdminPermission("students"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const stuId = String(req.params.id);
    const existing = await StudentModel.findById(stuId).lean();
    await Promise.all([
      StudentModel.deleteOne({ _id: stuId }),
      DueItemModel.deleteMany({ studentId: stuId }),
      AttendanceCondonationModel.deleteOne({ _id: stuId }),
    ]);
    await insertAdminAudit(req.authUser!, {
      action: "Student Removed",
      target: existing
        ? `${existing.fullName} (Roll ${existing.roll} · ${existing.userId})`
        : stuId,
      details: `Removed student record and cleared associated pending dues.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

// ─── MERIT ADMISSION CONVERSION & APPLICANTS ────────────────────────────────
academicRoutes.post(
  "/applicants",
  requireAdminPermission("admissions", "students"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const name = String(req.body?.name || "").trim();
    const sscRoll = String(req.body?.sscRoll || "").trim();
    const department = String(req.body?.department || "Science").trim();
    const board = String(req.body?.board || "Dhaka").trim();
    const sscGpa = Number(req.body?.sscGpa);
    const scienceMathMarks = Number(req.body?.scienceMathMarks) || 0;

    if (!name || !sscRoll || !sscGpa || sscGpa < 1 || sscGpa > 5) {
      res.status(400).json({ error: "Enter valid applicant name, SSC roll, and SSC GPA (1.00 - 5.00)." });
      return;
    }

    const dup = await ApplicantModel.findOne({ sscRoll }).lean();
    if (dup) {
      res.status(409).json({ error: `Applicant with SSC Roll '${sscRoll}' is already in the queue.` });
      return;
    }

    await ApplicantModel.create({
      _id: `app-${Date.now()}`,
      name,
      sscRoll,
      department,
      sscGpa: Math.min(5, Math.max(1, sscGpa)),
      scienceMathMarks: Math.min(200, Math.max(0, scienceMathMarks)),
      board,
      status: "New",
      phone: String(req.body?.phone || "").trim(),
      guardianName: String(req.body?.guardianName || "").trim(),
      guardianContact: String(req.body?.guardianContact || "").trim(),
      documents: {
        sscMarksheet: Boolean(req.body?.documents?.sscMarksheet),
        sscAdmitCard: Boolean(req.body?.documents?.sscAdmitCard),
        testimonial: Boolean(req.body?.documents?.testimonial),
        birthCertOrNid: Boolean(req.body?.documents?.birthCertOrNid),
        photo: Boolean(req.body?.documents?.photo),
      },
      verificationStatus: "Unverified",
      verificationNote: String(req.body?.verificationNote || "").trim(),
      assignedSection: String(req.body?.assignedSection || "").trim(),
      appliedAt: new Date().toISOString().slice(0, 10),
    });

    await insertAdminAudit(req.authUser!, {
      action: "Application Added",
      target: `${name} (SSC ${sscRoll})`,
      details: `Submitted new admission application for ${department} (${board} Board · GPA ${sscGpa.toFixed(2)}).`,
    });

    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

academicRoutes.patch(
  "/applicants/:id/documents",
  requireAdminPermission("admissions", "students"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const appId = String(req.params.id);
    const existing = await ApplicantModel.findById(appId).lean();
    if (!existing) {
      res.status(404).json({ error: "Applicant not found" });
      return;
    }

    const rawDocs = req.body?.documents || {};
    const docs = {
      sscMarksheet: Boolean(rawDocs.sscMarksheet),
      sscAdmitCard: Boolean(rawDocs.sscAdmitCard),
      testimonial: Boolean(rawDocs.testimonial),
      birthCertOrNid: Boolean(rawDocs.birthCertOrNid),
      photo: Boolean(rawDocs.photo),
    };
    const checkedCount = Object.values(docs).filter(Boolean).length;
    const verificationStatus: "Unverified" | "Partial" | "Verified" =
      checkedCount === 5 ? "Verified" : checkedCount > 0 ? "Partial" : "Unverified";

    const nextNote =
      req.body?.verificationNote !== undefined
        ? String(req.body.verificationNote).trim()
        : existing.verificationNote || "";

    await ApplicantModel.updateOne(
      { _id: appId },
      {
        $set: {
          documents: docs,
          verificationStatus,
          verificationNote: nextNote,
          ...(existing.status === "New" && checkedCount > 0 ? { status: "Under Review" } : {}),
        },
      }
    );

    await insertAdminAudit(req.authUser!, {
      action: "Applicant Documents Verified",
      target: `${existing.name} (SSC ${existing.sscRoll})`,
      details: `Document check updated to ${verificationStatus} (${checkedCount}/5 verified)${nextNote ? ` · Note: ${nextNote}` : ""}.`,
    });

    res.json({ verificationStatus, state: await loadCmsStateForUser(req.authUser!) });
  })
);

academicRoutes.post(
  "/applicants/:id/admit",
  requireAdminPermission("admissions", "students"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const appId = String(req.params.id);
    const app = await ApplicantModel.findById(appId).lean();
    if (!app) {
      res.status(404).json({ error: "Applicant not found" });
      return;
    }
    if (app.generatedStudentId) {
      res.status(409).json({
        error: `Admission already confirmed with Student ID ${app.generatedStudentId}`,
      });
      return;
    }

    const existingStudents = await StudentModel.find({}).lean();
    const numericSuffix = 26000 + existingStudents.length + 1;
    let generatedStudentId = `STU-${numericSuffix}`;
    let counter = numericSuffix;
    while (existingStudents.some((s) => s.userId.toUpperCase() === generatedStudentId)) {
      counter += 1;
      generatedStudentId = `STU-${counter}`;
    }

    const nextRoll = String(existingStudents.length + 101).padStart(3, "0");
    const requestedSection = String(req.body?.classSection || app.assignedSection || "").trim();
    const classSection =
      requestedSection ||
      (app.department === "Commerce"
        ? "1st Yr · B"
        : app.department === "Arts"
        ? "2nd Yr · B"
        : "1st Yr · A");

    await ApplicantModel.updateOne(
      { _id: appId },
      {
        $set: {
          status: "Accepted",
          assignedSection: classSection,
          generatedStudentId,
          generatedRoll: nextRoll,
        },
      }
    );

    await StudentModel.create({
      _id: `stu-${Date.now()}`,
      userId: generatedStudentId.toLowerCase(),
      passwordHash: hashPassword("student123"),
      roll: nextRoll,
      fullName: app.name,
      classSection,
      department: app.department,
      guardianContact: app.guardianContact || app.phone || "01700-000000",
      guardianName: app.guardianName || "Guardian (Merit Admission)",
      bloodGroup: "B+",
      dob: "2009-05-01",
      address: "Dhaka, Bangladesh",
      sscGpa: Number(app.sscGpa),
      prevAcademicRecord: `SSC ${app.board} Board · GPA ${Number(app.sscGpa).toFixed(2)}`,
      status: "Active",
      admissionDate: new Date().toISOString().slice(0, 10),
      portalPermissions: [...ALL_STUDENT_PERMISSIONS],
    });

    await insertAdminAudit(req.authUser!, {
      action: "Admission Confirmed & ID Issued",
      target: `${app.name} (${generatedStudentId} · Roll ${nextRoll})`,
      details: `Confirmed admission for SSC ${app.sscRoll} into ${app.department} (${classSection}).`,
    });

    res.json({
      assignedRoll: nextRoll,
      userId: generatedStudentId,
      generatedStudentId,
      state: await loadCmsStateForUser(req.authUser!),
    });
  })
);

academicRoutes.patch(
  "/applicants/:id/status",
  requireAdminPermission("admissions", "students"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const appId = String(req.params.id);
    const existing = await ApplicantModel.findById(appId).lean();
    const raw = String(req.body?.status || "New");
    const allowed = ["New", "Under Review", "Accepted", "Rejected", "Pending", "Waitlisted", "Admitted"];
    const nextStatus = allowed.includes(raw) ? raw : "New";
    const patch: Record<string, unknown> = { status: nextStatus };
    if (req.body?.assignedSection !== undefined) {
      patch.assignedSection = String(req.body.assignedSection).trim();
    }
    await ApplicantModel.updateOne({ _id: appId }, { $set: patch });
    await insertAdminAudit(req.authUser!, {
      action: "Application Status Updated",
      target: existing ? `${existing.name} (SSC ${existing.sscRoll})` : appId,
      details: `Updated application status to ${nextStatus}${req.body?.assignedSection ? ` · Seat/Section ${String(req.body.assignedSection).trim()}` : ""}.`,
      severity: nextStatus === "Rejected" ? "warning" : "info",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

academicRoutes.delete(
  "/applicants/:id",
  requireAdminPermission("admissions", "students"),
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const appId = String(req.params.id);
    const existing = await ApplicantModel.findById(appId).lean();
    await ApplicantModel.deleteOne({ _id: appId });
    await insertAdminAudit(req.authUser!, {
      action: "Applicant Removed",
      target: existing ? `${existing.name} (SSC ${existing.sscRoll})` : appId,
      details: `Removed applicant record from admission queue.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);
