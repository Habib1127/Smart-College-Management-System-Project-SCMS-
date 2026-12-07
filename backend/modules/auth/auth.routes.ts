/**
 * Authentication, Session & Department Onboarding Routes
 * Handles Teacher/Student login, Admin login, Department Admin signup/invite redemption, and password updates.
 */
import { Router } from "express";
import { DEPARTMENT_PERMISSION_PRESETS, type AdminDepartment } from "../../../frontend/src/types/cms";
import { loadLiveAuthUser, requireAuth, type AuthenticatedRequest } from "../../middleware/auth.middleware";
import { catchAsync } from "../../utils/catchAsync";
import { hashPassword, verifyPassword } from "../../utils/crypto";
import {
  issueBetterAuthSession,
  revokeBetterAuthSession,
  syncBetterAuthPassword,
} from "../../config/auth";
import { AdminModel } from "../adminGovernance/admin.model";
import { AdminInviteModel } from "../adminGovernance/adminInvite.model";
import { AdminRequestModel } from "../adminGovernance/adminRequest.model";
import { StudentModel, TeacherModel } from "../academic/academic.model";
import { InstitutionSettingsModel } from "../settings/settings.model";
import {
  insertAuditLog,
  insertNotification,
  loadCmsStateForUser,
  loadPublicBootstrap,
  resolveAuditActorRole,
} from "../settings/stateSnapshot.service";
import { RevokedTokenModel } from "./revokedToken.model";

export const authRoutes = Router();

// ─── PUBLIC BOOTSTRAP & INVITE PREVIEW ───────────────────────────────────────
authRoutes.get(
  "/public/bootstrap",
  catchAsync(async (_req, res) => {
    res.json(await loadPublicBootstrap());
  })
);

authRoutes.get(
  "/auth/invite-preview",
  catchAsync(async (req, res) => {
    const code = String(req.query.code || "").trim().toUpperCase();
    if (!code) {
      res.status(400).json({ error: "Invite code required" });
      return;
    }
    const inv = await AdminInviteModel.findOne({ code }).lean();
    if (!inv) {
      res.status(404).json({ error: "Invite code not found" });
      return;
    }

    let effectiveStatus = inv.status;
    if (effectiveStatus === "Active" && Date.now() > Date.parse(inv.expiresAt)) {
      effectiveStatus = "Expired";
    }

    res.json({
      code: inv.code,
      department: String(inv.department) === "Examination Cell" ? "Exam Control" : inv.department,
      designation: inv.designation,
      status: effectiveStatus,
      expiresAt: inv.expiresAt,
      hasBoundEmail: Boolean(inv.boundEmail),
    });
  })
);

// ─── TEACHER & STUDENT PORTAL LOGIN ──────────────────────────────────────────
authRoutes.post(
  "/auth/login",
  catchAsync(async (req, res) => {
    const role = req.body?.role;
    const cleanId = String(req.body?.userId || "").trim().toLowerCase();
    const cleanRawUpper = cleanId.toUpperCase();
    const pw = String(req.body?.password || "");
    const keepSignedIn = Boolean(req.body?.keepSignedIn);

    if (!cleanId || !pw || (role !== "teacher" && role !== "student")) {
      res.status(400).json({ error: "Valid role, ID, and password are required" });
      return;
    }

    if (role === "teacher") {
      const match = await TeacherModel.findOne({
        $or: [{ userId: cleanId }, { email: cleanId }, { teacherCode: cleanRawUpper }],
      }).lean();

      if (!match || !verifyPassword(pw, match.passwordHash)) {
        res.status(401).json({
          error: "Invalid teacher credentials. Check your Short ID / Email and password.",
        });
        return;
      }

      const { user } = await loadLiveAuthUser("teacher", match._id);
      if (!user) {
        res.status(403).json({ error: "Account unavailable" });
        return;
      }
      const ttl = keepSignedIn ? 1000 * 60 * 60 * 24 * 30 : 1000 * 60 * 60 * 12;
      const { sessionToken } = await issueBetterAuthSession({
        cmsId: user.id,
        cmsRole: "teacher",
        email: match.email,
        name: user.name,
        passwordHash: match.passwordHash,
        ttlMs: ttl,
      });
      res.json({ token: sessionToken, user, state: await loadCmsStateForUser(user) });
      return;
    }

    const match = await StudentModel.findOne({
      $or: [
        { userId: cleanId },
        { userId: cleanRawUpper },
        { email: cleanId },
        { roll: cleanId },
        { roll: cleanRawUpper },
      ],
    }).lean();

    if (!match || !verifyPassword(pw, match.passwordHash)) {
      res.status(401).json({
        error: "Invalid student credentials. Only admin-registered students can sign in.",
      });
      return;
    }

    const { user } = await loadLiveAuthUser("student", match._id);
    if (!user) {
      res.status(403).json({ error: "Account unavailable" });
      return;
    }
    const ttl = keepSignedIn ? 1000 * 60 * 60 * 24 * 30 : 1000 * 60 * 60 * 12;
    const { sessionToken } = await issueBetterAuthSession({
      cmsId: user.id,
      cmsRole: "student",
      email: match.email,
      name: user.name,
      passwordHash: match.passwordHash,
      ttlMs: ttl,
    });
    res.json({ token: sessionToken, user, state: await loadCmsStateForUser(user) });
  })
);

// ─── ADMIN LOGIN & DEPARTMENT STAFF ONBOARDING ───────────────────────────────
authRoutes.post(
  "/auth/admin-login",
  catchAsync(async (req, res) => {
    const cleanId = String(req.body?.adminId || "").trim().toLowerCase();
    const cleanRawUpper = cleanId.toUpperCase();
    const pw = String(req.body?.password || "");
    const keepSignedIn = Boolean(req.body?.keepSignedIn);

    if (!cleanId || !pw) {
      res.status(400).json({ error: "Login ID / Email and password are required" });
      return;
    }

    const match = await AdminModel.findOne({
      $or: [
        { adminId: cleanId },
        { adminId: cleanRawUpper },
        { email: cleanId },
        { employeeId: cleanRawUpper },
      ],
    }).lean();

    if (!match || !verifyPassword(pw, match.passwordHash)) {
      const reqRow = await AdminRequestModel.findOne({
        $or: [{ email: cleanId }, { employeeId: cleanRawUpper }],
      })
        .sort({ createdAtMs: -1 })
        .lean();

      if (reqRow && verifyPassword(pw, reqRow.passwordHash)) {
        if (reqRow.status === "Pending") {
          res.status(403).json({
            code: "PENDING_APPROVAL",
            error: "Your department admin request is awaiting Super Admin approval.",
          });
          return;
        }
        if (reqRow.status === "Rejected") {
          res.status(403).json({
            code: "REJECTED_REQUEST",
            error:
              reqRow.rejectionReason || "Access request declined. Please contact a Super Admin.",
          });
          return;
        }
      }

      res.status(401).json({
        error: "Administrator authentication failed. Verify your Admin ID / Email and password.",
      });
      return;
    }

    const { user, blockedReason } = await loadLiveAuthUser("admin", match._id);
    if (!user) {
      res.status(403).json({ error: blockedReason || "Administrator access restricted" });
      return;
    }

    const ttl = keepSignedIn ? 1000 * 60 * 60 * 24 * 30 : 1000 * 60 * 60 * 12;
    const { sessionToken } = await issueBetterAuthSession({
      cmsId: user.id,
      cmsRole: "admin",
      email: match.email,
      name: user.name,
      passwordHash: match.passwordHash,
      ttlMs: ttl,
    });
    await insertAuditLog({
      actorName: user.name,
      actorId: user.userId,
      actorRole: resolveAuditActorRole(user),
      action: "Admin Signed In",
      target: `${user.name} (${user.userId})`,
      details: `${user.isSuperAdmin ? "Super Admin" : user.adminDepartment || "Department Admin"} signed into the portal.`,
      severity: "info",
    });
    res.json({ token: sessionToken, user, state: await loadCmsStateForUser(user) });
  })
);

authRoutes.post(
  "/auth/admin-signup",
  catchAsync(async (req, res) => {
    const mode = req.body?.mode === "one-time-invite" ? "one-time-invite" : "approval-request";
    const cleanName = String(req.body?.fullName || "").trim();
    const cleanEmail = String(req.body?.email || "").trim().toLowerCase();
    const cleanPhone = String(req.body?.phone || "").trim();
    const cleanEmpId = String(req.body?.employeeId || "").trim().toUpperCase();
    const rawDept = String(req.body?.department || "Academic Office");
    const department = (rawDept === "Examination Cell" ? "Exam Control" : rawDept) as AdminDepartment;
    const pw = String(req.body?.password || "");
    const resolvedDesignation = String(req.body?.designation || "").trim() || `${department} Officer`;

    if (!cleanName) {
      res.status(400).json({ error: "Full name is required." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({
        error: "Enter a valid email address (e.g. name@gmail.com or name@college.edu).",
      });
      return;
    }

    const settingsRow = await InstitutionSettingsModel.findById("singleton").lean();
    if (settingsRow?.requireOfficialEmail && !cleanEmail.endsWith("@college.edu")) {
      res.status(400).json({ error: "Super Admin currently requires an @college.edu email address." });
      return;
    }
    if (cleanEmpId.length < 4) {
      res.status(400).json({
        error: "Enter your valid college Employee ID (4+ characters, e.g. EMP-2026-031).",
      });
      return;
    }
    if (pw.length < 6) {
      res.status(400).json({ error: "Use at least 6 characters for office accounts." });
      return;
    }

    const [dupEmpAdmin, dupEmpReq, dupEmailAdmin, dupEmailReq] = await Promise.all([
      AdminModel.findOne({ employeeId: cleanEmpId }).lean(),
      AdminRequestModel.findOne({ employeeId: cleanEmpId, status: "Pending" }).lean(),
      AdminModel.findOne({ email: cleanEmail }).lean(),
      AdminRequestModel.findOne({ email: cleanEmail, status: "Pending" }).lean(),
    ]);

    if (dupEmpAdmin) {
      res.status(409).json({
        error: `Employee ID ${cleanEmpId} is already linked to an active admin account.`,
      });
      return;
    }
    if (dupEmpReq) {
      res.status(409).json({
        error: `A request using Employee ID ${cleanEmpId} is already awaiting Super Admin review.`,
      });
      return;
    }
    if (dupEmailAdmin) {
      res.status(409).json({ error: "An admin account with this email is already registered." });
      return;
    }
    if (dupEmailReq) {
      res.status(409).json({ error: "Your pending request is already in the approval queue." });
      return;
    }

    const pwHash = hashPassword(pw);

    if (mode === "approval-request") {
      const reqId = `REQ-${Math.floor(1000 + Math.random() * 8999)}`;
      await AdminRequestModel.create({
        _id: reqId,
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        employeeId: cleanEmpId,
        designation: resolvedDesignation,
        requestedDepartment: department,
        passwordHash: pwHash,
        registrationMode: "approval-request",
        status: "Pending",
        requestedAt: "Just now",
        createdAtMs: Date.now(),
      });

      await insertAuditLog({
        actorName: cleanName,
        actorId: cleanEmpId,
        actorRole: department,
        action: "Department Access Requested",
        target: `${department} · ${cleanEmail}`,
        details: `Submitted approval request (${reqId}) for ${department}.`,
        severity: "info",
      });

      res.json({ ok: true, outcome: "pending", referenceId: reqId });
      return;
    }

    const cleanCode = String(req.body?.inviteCode || "").trim().toUpperCase();
    const inv = await AdminInviteModel.findOne({ code: cleanCode }).lean();
    if (!inv) {
      res.status(404).json({
        error: "No matching 1-time invite code was found. Ask Super Admin to create one.",
      });
      return;
    }
    if (inv.status === "Used") {
      res.status(400).json({ error: "1-time invite codes expire immediately after one registration." });
      return;
    }
    if (inv.status === "Revoked") {
      res.status(400).json({ error: "This invite code was cancelled by the Super Admin." });
      return;
    }
    if (inv.status === "Expired" || Date.now() > Date.parse(inv.expiresAt)) {
      await AdminInviteModel.updateOne({ _id: inv._id }, { $set: { status: "Expired" } });
      res.status(400).json({
        error: "Invite code expired. Ask the Super Admin to create a fresh invite code.",
      });
      return;
    }
    if (inv.boundEmail && inv.boundEmail.trim().toLowerCase() !== cleanEmail) {
      res.status(403).json({ error: `This invite code only works with ${inv.boundEmail}.` });
      return;
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const adminIdNum = `adm-2026-${Math.floor(100 + Math.random() * 899)}`;
    const newAdminRowId = `adm-${Date.now()}`;
    const invDept = (String(inv.department) === "Examination Cell" ? "Exam Control" : inv.department) as AdminDepartment;
    const assignedPerms = [...(DEPARTMENT_PERMISSION_PRESETS[invDept] || [])];

    await AdminModel.create({
      _id: newAdminRowId,
      adminId: adminIdNum,
      fullName: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      designation: inv.designation,
      isSuperAdmin: false,
      department: invDept,
      permissions: assignedPerms,
      status: "Active",
      employeeId: cleanEmpId,
      passwordHash: pwHash,
      customPasswordSet: true,
      createdAt: todayIso,
      approvedBy: inv.createdBy,
      inviteCodeUsed: inv.code,
    });

    const reqId = `REQ-${Math.floor(1000 + Math.random() * 8999)}`;
    await AdminRequestModel.create({
      _id: reqId,
      fullName: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      employeeId: cleanEmpId,
      designation: inv.designation,
      requestedDepartment: invDept,
      assignedDepartment: invDept,
      passwordHash: pwHash,
      registrationMode: "one-time-invite",
      inviteCodeProvided: inv.code,
      status: "Approved",
      requestedAt: todayIso,
      reviewedBy: inv.createdBy,
      reviewedAt: todayIso,
      createdAtMs: Date.now(),
    });

    await AdminInviteModel.updateOne(
      { _id: inv._id },
      { $set: { status: "Used", usedByEmail: cleanEmail, usedAt: todayIso } }
    );

    await insertAuditLog({
      actorName: cleanName,
      actorId: adminIdNum,
      actorRole: invDept,
      action: "Invite Token Redeemed",
      target: `${invDept} · ${adminIdNum}`,
      details: `Activated department admin via 1-time invite ${inv.code} (${assignedPerms.length} preset modules).`,
      severity: "info",
    });

    const { user } = await loadLiveAuthUser("admin", newAdminRowId);
    const { sessionToken } = user
      ? await issueBetterAuthSession({
          cmsId: newAdminRowId,
          cmsRole: "admin",
          email: cleanEmail,
          name: cleanName,
          passwordHash: pwHash,
          ttlMs: 1000 * 60 * 60 * 24 * 7,
        })
      : { sessionToken: "" };
    res.json({
      ok: true,
      outcome: "activated",
      referenceId: adminIdNum,
      token: sessionToken,
      user,
      state: user ? await loadCmsStateForUser(user) : undefined,
    });
  })
);

// ─── ACTIVE SESSION, LOGOUT & PASSWORD CHANGE ────────────────────────────────
authRoutes.get(
  "/auth/me",
  requireAuth,
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    res.json({ user, state: await loadCmsStateForUser(user) });
  })
);

authRoutes.get(
  "/state",
  requireAuth,
  catchAsync(async (req: AuthenticatedRequest, res) => {
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

authRoutes.post(
  "/auth/logout",
  requireAuth,
  catchAsync(async (req: AuthenticatedRequest, res) => {
    if (req.betterAuthToken) {
      await revokeBetterAuthSession(req.betterAuthToken);
    }
    if (req.tokenPayload) {
      const payload = req.tokenPayload;
      await RevokedTokenModel.updateOne(
        { _id: payload.jti },
        { $set: { expiresAt: new Date(payload.exp) } },
        { upsert: true }
      );
    }
    res.json({ ok: true });
  })
);

authRoutes.post(
  "/auth/change-password",
  requireAuth,
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const curr = String(req.body?.currentPass || "");
    const next = String(req.body?.newPass || "");

    if (next.length < 6) {
      res.status(400).json({ error: "New password must be at least 6 characters." });
      return;
    }

    const nextHash = hashPassword(next);
    let syncedEmail: string | undefined;

    if (user.role === "student") {
      const row = await StudentModel.findById(user.id).lean();
      if (!row || !verifyPassword(curr, row.passwordHash)) {
        res.status(401).json({ error: "Incorrect current password." });
        return;
      }
      syncedEmail = row.email;
      await StudentModel.updateOne({ _id: user.id }, { $set: { passwordHash: nextHash } });
    } else if (user.role === "teacher") {
      const row = await TeacherModel.findById(user.id).lean();
      if (!row || !verifyPassword(curr, row.passwordHash)) {
        res.status(401).json({ error: "Incorrect current password." });
        return;
      }
      syncedEmail = row.email;
      await TeacherModel.updateOne({ _id: user.id }, { $set: { passwordHash: nextHash } });
    } else {
      const row = await AdminModel.findById(user.id).lean();
      if (!row || !verifyPassword(curr, row.passwordHash)) {
        res.status(401).json({ error: "Incorrect current password." });
        return;
      }
      syncedEmail = row.email;
      await AdminModel.updateOne(
        { _id: row._id },
        { $set: { passwordHash: nextHash, customPasswordSet: true } }
      );
      await insertAuditLog({
        actorName: row.fullName,
        actorId: row.adminId,
        actorRole: row.isSuperAdmin
          ? "Super Admin"
          : ((String(row.department) === "Examination Cell" ? "Exam Control" : row.department) as any) ||
            "Department Admin",
        action: "Account Password Changed",
        target: `${row.fullName} (${row.email || row.adminId})`,
        details: "Updated login password from Portal Profile & Security.",
        severity: "warning",
      });
    }

    await syncBetterAuthPassword({
      cmsId: user.id,
      cmsRole: user.role,
      email: syncedEmail,
      name: user.name,
      passwordHash: nextHash,
    });

    res.json({ ok: true, state: await loadCmsStateForUser(user) });
  })
);

authRoutes.patch(
  "/auth/profile",
  requireAuth,
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const fullName = String(req.body?.fullName || "").trim();
    const phone = String(req.body?.phone || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: "Enter a valid email address" });
      return;
    }

    if (user.role === "admin") {
      const existing = await AdminModel.findById(user.id).lean();
      if (!existing) {
        res.status(404).json({ error: "Admin account not found" });
        return;
      }
      if (email && email !== existing.email) {
        const dup = await AdminModel.findOne({ _id: { $ne: existing._id }, email }).lean();
        if (dup) {
          res.status(409).json({ error: "Another admin already uses this email address" });
          return;
        }
      }
      const trimField = (val: unknown, maxLen: number) =>
        String(val ?? "")
          .trim()
          .slice(0, maxLen);

      await AdminModel.updateOne(
        { _id: existing._id },
        {
          $set: {
            fullName: fullName || existing.fullName,
            phone: req.body?.phone !== undefined ? phone : existing.phone,
            email: email || existing.email,
            officeRoom:
              req.body?.officeRoom !== undefined
                ? trimField(req.body.officeRoom, 120)
                : existing.officeRoom || "",
            officeHours:
              req.body?.officeHours !== undefined
                ? trimField(req.body.officeHours, 120)
                : existing.officeHours || "",
            emergencyContact:
              req.body?.emergencyContact !== undefined
                ? trimField(req.body.emergencyContact, 120)
                : existing.emergencyContact || "",
            address:
              req.body?.address !== undefined
                ? trimField(req.body.address, 240)
                : existing.address || "",
            qualification:
              req.body?.qualification !== undefined
                ? trimField(req.body.qualification, 180)
                : existing.qualification || "",
            bio:
              req.body?.bio !== undefined ? trimField(req.body.bio, 400) : existing.bio || "",
          },
        }
      );
      await insertAuditLog({
        actorName: fullName || existing.fullName,
        actorId: existing.adminId,
        actorRole: existing.isSuperAdmin
          ? "Super Admin"
          : ((String(existing.department) === "Examination Cell"
              ? "Exam Control"
              : existing.department) as any) || "Department Admin",
        action: "Profile Updated",
        target: `${fullName || existing.fullName} (${existing.department})`,
        details: "Updated personal profile details from Portal Profile & Security.",
        severity: "info",
      });
    } else if (user.role === "teacher") {
      const existing = await TeacherModel.findById(user.id).lean();
      if (!existing) {
        res.status(404).json({ error: "Teacher account not found" });
        return;
      }
      await TeacherModel.updateOne(
        { _id: existing._id },
        {
          $set: {
            fullName: fullName || existing.fullName,
            phone: req.body?.phone !== undefined ? phone : existing.phone,
            email: req.body?.email !== undefined ? email : existing.email,
          },
        }
      );
    } else if (user.role === "student") {
      const existing = await StudentModel.findById(user.id).lean();
      if (!existing) {
        res.status(404).json({ error: "Student account not found" });
        return;
      }
      await StudentModel.updateOne(
        { _id: existing._id },
        {
          $set: {
            email: req.body?.email !== undefined ? email : existing.email,
            guardianContact: req.body?.phone !== undefined ? phone : existing.guardianContact,
          },
        }
      );
    }

    res.json({ ok: true, state: await loadCmsStateForUser(user) });
  })
);

