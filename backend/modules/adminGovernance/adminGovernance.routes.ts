/**
 * Super Admin Governance Routes
 * Manages 1-time invite codes, department signup approvals, granular RBAC permissions, and security policies.
 */
import { Router } from "express";
import {
  ALL_ADMIN_PERMISSIONS,
  DEPARTMENT_PERMISSION_PRESETS,
  type AdminDepartment,
  type AdminPermissionKey,
} from "../../../frontend/src/types/cms";
import {
  requireAuth,
  requireSuperAdmin,
  type AuthenticatedRequest,
} from "../../middleware/auth.middleware";
import { catchAsync } from "../../utils/catchAsync";
import { hashPassword } from "../../utils/crypto";
import { InstitutionSettingsModel } from "../settings/settings.model";
import {
  insertAuditLog,
  insertNotification,
  loadCmsStateForUser,
} from "../settings/stateSnapshot.service";
import { AdminModel } from "./admin.model";
import { AdminInviteModel } from "./adminInvite.model";
import { AdminRequestModel } from "./adminRequest.model";

export const adminGovernanceRoutes = Router();
adminGovernanceRoutes.use(requireAuth, requireSuperAdmin);

// ─── 1-TIME INVITE CODES ─────────────────────────────────────────────────────
adminGovernanceRoutes.post(
  "/invites",
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const rawDept = String(req.body?.department || "Accounts Office");
    const department = (rawDept === "Examination Cell" ? "Exam Control" : rawDept) as AdminDepartment;
    const designation = String(req.body?.designation || department).trim();
    const rawBound = typeof req.body?.boundEmail === "string" ? req.body.boundEmail : "";
    const cleanBound = rawBound.trim().toLowerCase() || undefined;
    const expiryHours = Math.max(1, Number(req.body?.expiryHours) || 48);

    const settingsRow = await InstitutionSettingsModel.findById("singleton").lean();
    if (cleanBound && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanBound)) {
      res.status(400).json({ error: "Enter a valid locked email address." });
      return;
    }
    if (cleanBound && settingsRow?.requireOfficialEmail && !cleanBound.endsWith("@college.edu")) {
      res.status(400).json({ error: "Official email policy requires @college.edu addresses." });
      return;
    }

    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let suffix = "";
    for (let i = 0; i < 5; i++) suffix += chars[Math.floor(Math.random() * chars.length)];
    const now = new Date();
    const expires = new Date(now.getTime() + expiryHours * 60 * 60 * 1000);
    const id = `inv-${Date.now()}`;
    const code = `DIC-INV-${suffix}`;

    await AdminInviteModel.create({
      _id: id,
      code,
      boundEmail: cleanBound,
      designation,
      department,
      createdBy: req.authUser!.name,
      createdAt: now.toISOString().slice(0, 10),
      expiresAt: expires.toISOString(),
      status: "Active",
    });

    await insertAuditLog({
      actorName: req.authUser!.name,
      actorId: req.authUser!.userId,
      actorRole: "Super Admin",
      action: "Invite Code Created",
      target: `${code} (${department})`,
      details: cleanBound
        ? `Locked to ${cleanBound}, valid for ${expiryHours}h.`
        : settingsRow?.requireOfficialEmail
        ? `Open to any @college.edu email, valid for ${expiryHours}h.`
        : `Open to any valid email, valid for ${expiryHours}h.`,
      severity: "info",
    });

    res.json({
      invite: {
        id,
        code,
        boundEmail: cleanBound,
        designation,
        department,
        createdBy: req.authUser!.name,
        createdAt: now.toISOString().slice(0, 10),
        expiresAt: expires.toISOString(),
        status: "Active" as const,
      },
      state: await loadCmsStateForUser(req.authUser!),
    });
  })
);

adminGovernanceRoutes.post(
  "/invites/:id/revoke",
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const invId = String(req.params.id);
    const target = await AdminInviteModel.findById(invId).lean();
    if (!target) {
      res.status(404).json({ error: "Invite not found" });
      return;
    }
    await AdminInviteModel.updateOne(
      { _id: invId, status: "Active" },
      { $set: { status: "Revoked" } }
    );
    await insertAuditLog({
      actorName: req.authUser!.name,
      actorId: req.authUser!.userId,
      actorRole: "Super Admin",
      action: "Invite Code Cancelled",
      target: target.code,
      details: `Cancelled unused invite code for ${target.department}.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

// ─── DEPARTMENT ACCESS APPROVAL QUEUE ────────────────────────────────────────
adminGovernanceRoutes.post(
  "/requests/:id/approve",
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const reqId = String(req.params.id);
    const reqRow = await AdminRequestModel.findById(reqId).lean();
    if (!reqRow || reqRow.status !== "Pending") {
      res.status(404).json({ error: "Pending request not found" });
      return;
    }

    const rawFinalDept = String(req.body?.assignedDepartment || "") || reqRow.requestedDepartment;
    const finalDept = (rawFinalDept === "Examination Cell" ? "Exam Control" : rawFinalDept) as AdminDepartment;
    const presetPerms = [...(DEPARTMENT_PERMISSION_PRESETS[finalDept] || [])];
    const todayIso = new Date().toISOString().slice(0, 10);
    const customId = String(req.body?.customAdminId || "").trim().toLowerCase();
    const adminCode = customId || `adm-2026-${Math.floor(100 + Math.random() * 899)}`;
    if (customId.length > 0 && (customId.length < 2 || /\s/.test(customId))) {
      res.status(400).json({ error: "Short Login ID must be 2+ characters with no spaces." });
      return;
    }
    const dupId = await AdminModel.findOne({
      $or: [{ adminId: adminCode }, { email: adminCode }],
    }).lean();
    if (dupId) {
      res.status(409).json({ error: `Login ID '${adminCode}' is already in use.` });
      return;
    }
    const reviewer = req.authUser!.name;

    await AdminModel.create({
      _id: `adm-${Date.now()}`,
      adminId: adminCode,
      fullName: reqRow.fullName,
      email: reqRow.email,
      phone: reqRow.phone,
      designation: reqRow.designation,
      isSuperAdmin: false,
      department: finalDept,
      permissions: presetPerms,
      status: "Active",
      employeeId: reqRow.employeeId,
      passwordHash: reqRow.passwordHash,
      customPasswordSet: true,
      createdAt: todayIso,
      approvedBy: reviewer,
    });

    await AdminRequestModel.updateOne(
      { _id: reqId },
      { $set: { assignedDepartment: finalDept, status: "Approved", reviewedBy: reviewer, reviewedAt: todayIso } }
    );

    await insertAuditLog({
      actorName: reviewer,
      actorRole: "Super Admin",
      action: "Department Admin Approved",
      target: `${reqRow.fullName} (${finalDept})`,
      details: `Granted ${presetPerms.length} department modules · Assigned ID ${adminCode}.`,
      severity: "info",
    });

    res.json({ adminCode, state: await loadCmsStateForUser(req.authUser!) });
  })
);

adminGovernanceRoutes.post(
  "/requests/:id/reject",
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const reqId = String(req.params.id);
    const reqRow = await AdminRequestModel.findById(reqId).lean();
    if (!reqRow || reqRow.status !== "Pending") {
      res.status(404).json({ error: "Pending request not found" });
      return;
    }
    const reason = String(req.body?.reason || "").trim() || "Declined by Super Admin";
    const reviewer = req.authUser!.name;
    const todayIso = new Date().toISOString().slice(0, 10);

    await AdminRequestModel.updateOne(
      { _id: reqId },
      { $set: { status: "Rejected", reviewedBy: reviewer, reviewedAt: todayIso, rejectionReason: reason } }
    );

    await insertAuditLog({
      actorName: reviewer,
      actorRole: "Super Admin",
      action: "Access Request Rejected",
      target: `${reqRow.fullName} (${reqRow.requestedDepartment})`,
      details: reason,
      severity: "warning",
    });

    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

// ─── DEPARTMENT, PERMISSION & STATUS CONTROLS ────────────────────────────────
adminGovernanceRoutes.patch(
  "/admins/:id/department",
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const rawDept = String(req.body?.department || "");
    const department = (rawDept === "Examination Cell" ? "Exam Control" : rawDept) as AdminDepartment;
    if (!department || !DEPARTMENT_PERMISSION_PRESETS[department]) {
      res.status(400).json({ error: "Valid department required" });
      return;
    }
    const targetId = String(req.params.id);
    const target = await AdminModel.findById(targetId).lean();
    if (!target || target.isSuperAdmin) {
      res.status(400).json({ error: "Cannot reassign Super Admin department" });
      return;
    }
    const preset = DEPARTMENT_PERMISSION_PRESETS[department];
    await AdminModel.updateOne({ _id: targetId }, { $set: { department, permissions: preset } });

    await insertAuditLog({
      actorName: req.authUser!.name,
      actorId: req.authUser!.userId,
      actorRole: "Super Admin",
      action: "Department Reassigned",
      target: target.fullName,
      details: `Moved from ${target.department} to ${department} (${preset.length} preset modules applied).`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

adminGovernanceRoutes.patch(
  "/admins/:id/permissions/toggle",
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const key = String(req.body?.permissionKey || "") as AdminPermissionKey;
    if (!key || !ALL_ADMIN_PERMISSIONS.includes(key)) {
      res.status(400).json({ error: "Valid permission key required" });
      return;
    }
    const targetId = String(req.params.id);
    const target = await AdminModel.findById(targetId).lean();
    if (!target || target.isSuperAdmin) {
      res.status(400).json({ error: "Cannot modify Super Admin permissions" });
      return;
    }
    const currentPerms = target.permissions || [];
    const hasKey = currentPerms.includes(key);
    const nextPerms = hasKey ? currentPerms.filter((p) => p !== key) : [...currentPerms, key];

    await AdminModel.updateOne({ _id: targetId }, { $set: { permissions: nextPerms } });
    await insertAuditLog({
      actorName: req.authUser!.name,
      actorId: req.authUser!.userId,
      actorRole: "Super Admin",
      action: hasKey ? "Permission Removed" : "Permission Given",
      target: `${target.fullName} · ${key}`,
      details: `${hasKey ? "Turned off" : "Turned on"} '${key}' for ${target.department} admin.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

adminGovernanceRoutes.post(
  "/admins/:id/permissions/reset",
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const targetId = String(req.params.id);
    const target = await AdminModel.findById(targetId).lean();
    if (!target || target.isSuperAdmin || target.department === "Super Admin") {
      res.status(400).json({ error: "Cannot reset preset for this account" });
      return;
    }
    const dept = (String(target.department) === "Examination Cell" ? "Exam Control" : target.department) as AdminDepartment;
    const preset = DEPARTMENT_PERMISSION_PRESETS[dept] || [];
    await AdminModel.updateOne({ _id: targetId }, { $set: { permissions: preset } });
    await insertAuditLog({
      actorName: req.authUser!.name,
      actorId: req.authUser!.userId,
      actorRole: "Super Admin",
      action: "Permissions Reset to Preset",
      target: target.fullName,
      details: `Restored standard ${dept} permission bundle.`,
      severity: "info",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

adminGovernanceRoutes.patch(
  "/admins/permissions/bulk",
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const rawDept = String(req.body?.department || "");
    const department = (rawDept === "Examination Cell" ? "Exam Control" : rawDept) as AdminDepartment;
    if (!department || !DEPARTMENT_PERMISSION_PRESETS[department]) {
      res.status(400).json({ error: "Valid office department required" });
      return;
    }
    const preset = DEPARTMENT_PERMISSION_PRESETS[department];
    const requested = Array.isArray(req.body?.permissions) ? req.body.permissions : [];
    const nextPerms = requested.filter((k: unknown): k is AdminPermissionKey =>
      typeof k === "string" && preset.includes(k as AdminPermissionKey)
    );
    const result = await AdminModel.updateMany(
      { department, isSuperAdmin: false },
      { $set: { permissions: nextPerms } }
    );
    await insertAuditLog({
      actorName: req.authUser!.name,
      actorId: req.authUser!.userId,
      actorRole: "Super Admin",
      action: "Office Portal Access Updated",
      target: `${department} (${result.modifiedCount || 0} staff)`,
      details: `Applied ${nextPerms.length} portal section(s) across ${department}.`,
      severity: "warning",
    });
    res.json({ state: await loadCmsStateForUser(req.authUser!) });
  })
);

adminGovernanceRoutes.patch(
  "/admins/:id/status",
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const targetId = String(req.params.id);
    const target = await AdminModel.findById(targetId).lean();
    if (!target) {
      res.status(404).json({ error: "Admin not found" });
      return;
    }
    if (target._id === "adm-super") {
      res.status(403).json({ error: "The primary CLI Super Admin account cannot be suspended." });
      return;
    }
    const activeSuperCount = await AdminModel.countDocuments({
      isSuperAdmin: true,
      status: "Active",
    });
    if (target.isSuperAdmin && target.status === "Active" && activeSuperCount <= 1) {
      res.status(400).json({ error: "At least one active Super Admin must remain." });
      return;
    }

    const nextStatus = target.status === "Active" ? "Suspended" : "Active";
    await AdminModel.updateOne({ _id: targetId }, { $set: { status: nextStatus } });
    await insertAuditLog({
      actorName: req.authUser!.name,
      actorId: req.authUser!.userId,
      actorRole: "Super Admin",
      action: nextStatus === "Suspended" ? "Admin Suspended" : "Admin Reactivated",
      target: `${target.fullName} (${target.department})`,
      details: `Account status changed to ${nextStatus}.`,
      severity: nextStatus === "Suspended" ? "critical" : "info",
    });
    res.json({ nextStatus, state: await loadCmsStateForUser(req.authUser!) });
  })
);

// ─── DIRECT STAFF / ADMIN REGISTRATION & IDENTITY MANAGEMENT ─────────────────
adminGovernanceRoutes.post(
  "/staff",
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const cleanName = String(req.body?.fullName || "").trim();
    const customAdminId = String(req.body?.adminId || "").trim().toLowerCase();
    const cleanEmail = String(req.body?.email || "").trim().toLowerCase();
    const cleanPhone = String(req.body?.phone || "").trim() || "01700-000000";
    const cleanEmpId = String(req.body?.employeeId || "").trim().toUpperCase();
    const rawInputDept = String(req.body?.department || "Academic Office");
    const rawDept = rawInputDept === "Examination Cell" ? "Exam Control" : rawInputDept;
    const isSuper = rawDept === "Super Admin";
    const pw = String(req.body?.password || "");

    if (!cleanName) {
      res.status(400).json({ error: "Full name is required." });
      return;
    }
    if (!customAdminId && !cleanEmail) {
      res.status(400).json({ error: "Provide at least a Short Login ID or Email address." });
      return;
    }
    if (customAdminId && (customAdminId.length < 2 || /\s/.test(customAdminId))) {
      res.status(400).json({ error: "Short Login ID must be at least 2 characters with no spaces." });
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: "Enter a valid email address or leave blank." });
      return;
    }
    if (pw.length < 6) {
      res.status(400).json({ error: "Password must be at least 6 characters." });
      return;
    }
    if (!isSuper && !DEPARTMENT_PERMISSION_PRESETS[rawDept as AdminDepartment]) {
      res.status(400).json({ error: "Select a valid department or Super Admin role." });
      return;
    }

    const adminCode = customAdminId || `adm-2026-${Math.floor(100 + Math.random() * 899)}`;
    const dupId = await AdminModel.findOne({
      $or: [{ adminId: adminCode }, { email: adminCode }],
    }).lean();
    if (dupId) {
      res.status(409).json({ error: `Short Login ID '${adminCode}' is already registered.` });
      return;
    }

    if (cleanEmail) {
      const dupEmail = await AdminModel.findOne({
        $or: [{ email: cleanEmail }, { adminId: cleanEmail }],
      }).lean();
      if (dupEmail) {
        res.status(409).json({ error: `Email '${cleanEmail}' is already registered.` });
        return;
      }
    }

    if (cleanEmpId) {
      const dupEmp = await AdminModel.findOne({ employeeId: cleanEmpId }).lean();
      if (dupEmp) {
        res.status(409).json({ error: `Employee ID '${cleanEmpId}' is already assigned.` });
        return;
      }
    }

    const count = await AdminModel.countDocuments();
    const finalEmpId = cleanEmpId || `EMP-2026-${String(count + 15).padStart(3, "0")}`;
    const designation =
      String(req.body?.designation || "").trim() ||
      (isSuper ? "Co-Super Admin" : `${rawDept} Officer`);
    const perms = isSuper
      ? [...ALL_ADMIN_PERMISSIONS]
      : [...(DEPARTMENT_PERMISSION_PRESETS[rawDept as AdminDepartment] || [])];
    const todayIso = new Date().toISOString().slice(0, 10);

    await AdminModel.create({
      _id: `adm-${Date.now()}`,
      adminId: adminCode,
      fullName: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      designation,
      isSuperAdmin: isSuper,
      department: isSuper ? "Super Admin" : (rawDept as AdminDepartment),
      permissions: perms,
      status: "Active",
      employeeId: finalEmpId,
      passwordHash: hashPassword(pw),
      customPasswordSet: true,
      createdAt: todayIso,
      approvedBy: req.authUser!.name,
    });

    await insertAuditLog({
      actorName: req.authUser!.name,
      actorId: req.authUser!.userId,
      actorRole: "Super Admin",
      action: isSuper ? "Super Admin Registered Directly" : "Staff / Admin Registered Directly",
      target: `${cleanName} (${adminCode})`,
      details: `Created ${rawDept} account with Login ID '${adminCode}'${cleanEmail ? ` and email ${cleanEmail}` : ""}.`,
      severity: isSuper ? "critical" : "info",
    });

    res.json({ ok: true, adminCode, state: await loadCmsStateForUser(req.authUser!) });
  })
);

adminGovernanceRoutes.patch(
  "/admins/:id/identity",
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const targetId = String(req.params.id);
    const target = await AdminModel.findById(targetId).lean();
    if (!target) {
      res.status(404).json({ error: "Admin account not found" });
      return;
    }

    const nextAdminId =
      req.body?.adminId !== undefined
        ? String(req.body.adminId).trim().toLowerCase()
        : target.adminId;
    const nextEmail =
      req.body?.email !== undefined ? String(req.body.email).trim().toLowerCase() : target.email;
    const nextEmpId =
      req.body?.employeeId !== undefined
        ? String(req.body.employeeId).trim().toUpperCase()
        : target.employeeId || "";

    if (!nextAdminId || nextAdminId.length < 2 || /\s/.test(nextAdminId)) {
      res.status(400).json({ error: "Short Login ID must be at least 2 characters with no spaces." });
      return;
    }
    if (nextEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
      res.status(400).json({ error: "Enter a valid email address or leave blank." });
      return;
    }

    const dupId = await AdminModel.findOne({
      _id: { $ne: targetId },
      $or: [{ adminId: nextAdminId }, { email: nextAdminId }],
    }).lean();
    if (dupId) {
      res.status(409).json({ error: `Login ID '${nextAdminId}' is already used by another admin.` });
      return;
    }

    if (nextEmail) {
      const dupEmail = await AdminModel.findOne({
        _id: { $ne: targetId },
        $or: [{ email: nextEmail }, { adminId: nextEmail }],
      }).lean();
      if (dupEmail) {
        res.status(409).json({ error: `Email '${nextEmail}' is already used by another admin.` });
        return;
      }
    }

    await AdminModel.updateOne(
      { _id: targetId },
      { $set: { adminId: nextAdminId, email: nextEmail, employeeId: nextEmpId } }
    );

    await insertAuditLog({
      actorName: req.authUser!.name,
      actorId: req.authUser!.userId,
      actorRole: "Super Admin",
      action: "Login ID Updated",
      target: target.fullName,
      details: `Updated Short Login ID to '${nextAdminId}'${nextEmail ? ` (${nextEmail})` : ""}.`,
      severity: "warning",
    });

    res.json({ ok: true, state: await loadCmsStateForUser(req.authUser!) });
  })
);

// ─── SUPER ADMIN PROVISIONING & ROLE PROMOTION ───────────────────────────────
adminGovernanceRoutes.post(
  "/super-admins",
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const cleanName = String(req.body?.fullName || "").trim();
    const customAdminId = String(req.body?.customAdminId || "").trim().toLowerCase();
    const cleanEmail = String(req.body?.email || "").trim().toLowerCase();
    const cleanPhone = String(req.body?.phone || "").trim() || "01700-000000";
    const pw = String(req.body?.password || "");

    if (!cleanName || (!customAdminId && !cleanEmail)) {
      res.status(400).json({ error: "Name and either Short Login ID or Email are required." });
      return;
    }
    if (customAdminId && (customAdminId.length < 2 || /\s/.test(customAdminId))) {
      res.status(400).json({ error: "Short Login ID must be 2+ characters with no spaces." });
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: "Valid email address required (or leave blank if using Short ID)." });
      return;
    }
    if (pw.length < 6) {
      res.status(400).json({ error: "Password must be at least 6 characters." });
      return;
    }

    if (cleanEmail) {
      const dup = await AdminModel.findOne({
        $or: [{ email: cleanEmail }, { adminId: cleanEmail }],
      }).lean();
      if (dup) {
        res.status(409).json({ error: "An admin with this email is already registered." });
        return;
      }
    }

    const superCount = await AdminModel.countDocuments({ isSuperAdmin: true });
    const nextSeq = superCount + 1;
    const adminCode = customAdminId || `adm-2026-0${String(nextSeq).padStart(2, "0")}`;
    const dupId = await AdminModel.findOne({
      $or: [{ adminId: adminCode }, { email: adminCode }],
    }).lean();
    if (dupId) {
      res.status(409).json({ error: `Short Login ID '${adminCode}' is already in use.` });
      return;
    }
    const empId = `EMP-2026-0${String(nextSeq).padStart(2, "0")}`;
    const todayIso = new Date().toISOString().slice(0, 10);

    await AdminModel.create({
      _id: `adm-co-${Date.now()}`,
      adminId: adminCode,
      fullName: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      designation: "Co-Super Admin",
      isSuperAdmin: true,
      department: "Super Admin",
      permissions: [...ALL_ADMIN_PERMISSIONS],
      status: "Active",
      employeeId: empId,
      passwordHash: hashPassword(pw),
      customPasswordSet: true,
      createdAt: todayIso,
      approvedBy: req.authUser!.name,
    });

    await insertAuditLog({
      actorName: req.authUser!.name,
      actorId: req.authUser!.userId,
      actorRole: "Super Admin",
      action: "Co-Super Admin Added",
      target: `${cleanName} (${adminCode})`,
      details: `Provisioned full Super Admin access (${adminCode}).`,
      severity: "critical",
    });

    res.json({ ok: true, adminCode, state: await loadCmsStateForUser(req.authUser!) });
  })
);

adminGovernanceRoutes.patch(
  "/admins/:id/role",
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const targetId = String(req.params.id);
    const target = await AdminModel.findById(targetId).lean();
    if (!target) {
      res.status(404).json({ error: "Admin not found" });
      return;
    }
    if (target._id === "adm-super") {
      res.status(403).json({ error: "The primary CLI Super Admin cannot be demoted." });
      return;
    }
    const activeSuperCount = await AdminModel.countDocuments({
      isSuperAdmin: true,
      status: "Active",
    });
    if (target.isSuperAdmin && activeSuperCount <= 1) {
      res.status(400).json({ error: "At least one active Super Admin must remain." });
      return;
    }

    const rawDemote = String(req.body?.demoteToDept || "") || "Academic Office";
    const demoteToDept = (rawDemote === "Examination Cell" ? "Exam Control" : rawDemote) as AdminDepartment;
    const promoting = !target.isSuperAdmin;

    await AdminModel.updateOne(
      { _id: targetId },
      {
        $set: {
          isSuperAdmin: promoting,
          department: promoting ? "Super Admin" : demoteToDept,
          designation: promoting ? "Co-Super Admin" : `${demoteToDept} Officer`,
          permissions: promoting
            ? [...ALL_ADMIN_PERMISSIONS]
            : [...(DEPARTMENT_PERMISSION_PRESETS[demoteToDept] || [])],
        },
      }
    );

    await insertAuditLog({
      actorName: req.authUser!.name,
      actorId: req.authUser!.userId,
      actorRole: "Super Admin",
      action: promoting ? "Promoted to Super Admin" : "Stepped Down to Dept Admin",
      target: `${target.fullName} (${target.email})`,
      details: promoting
        ? "Elevated from Department Admin to full Super Admin."
        : `Reassigned from Super Admin to ${demoteToDept}.`,
      severity: "critical",
    });

    res.json({ promoting, state: await loadCmsStateForUser(req.authUser!) });
  })
);

// ─── EMERGENCY LOCKDOWN & EMAIL POLICY SWITCHES ──────────────────────────────
adminGovernanceRoutes.post(
  "/policy/lockdown",
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const row = await InstitutionSettingsModel.findById("singleton").lean();
    const nextLock = !row?.emergencyLockdown;
    await InstitutionSettingsModel.updateOne(
      { _id: "singleton" },
      { $set: { emergencyLockdown: nextLock } }
    );

    await insertAuditLog({
      actorName: req.authUser!.name,
      actorId: req.authUser!.userId,
      actorRole: "Super Admin",
      action: nextLock ? "Emergency Lockdown Enabled" : "Emergency Lockdown Lifted",
      target: "All Department Admins",
      details: nextLock
        ? "Temporarily froze all non-Super-Admin logins and portal writes."
        : "Restored normal portal operations for active Department Admins.",
      severity: "critical",
    });

    res.json({ emergencyLockdown: nextLock, state: await loadCmsStateForUser(req.authUser!) });
  })
);

adminGovernanceRoutes.post(
  "/policy/official-email",
  catchAsync(async (req: AuthenticatedRequest, res) => {
    const row = await InstitutionSettingsModel.findById("singleton").lean();
    const nextVal = !row?.requireOfficialEmail;
    await InstitutionSettingsModel.updateOne(
      { _id: "singleton" },
      { $set: { requireOfficialEmail: nextVal } }
    );

    await insertAuditLog({
      actorName: req.authUser!.name,
      actorId: req.authUser!.userId,
      actorRole: "Super Admin",
      action: nextVal ? "Official Email Policy Enabled" : "All Valid Emails Allowed",
      target: "Department Registration",
      details: nextVal
        ? "Department admin sign-ups now require @college.edu email."
        : "Department admin sign-ups accept both normal (e.g. @gmail.com) and @college.edu emails.",
      severity: "warning",
    });

    res.json({ requireOfficialEmail: nextVal, state: await loadCmsStateForUser(req.authUser!) });
  })
);
