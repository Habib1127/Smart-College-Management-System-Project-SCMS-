/**
 * Authentication & Role-Based Access Control (RBAC) Middleware
 * Resolves live user accounts from MongoDB and enforces Super Admin / module permissions.
 */
import type { NextFunction, Request, Response } from "express";
import { verifySessionToken, type SessionTokenPayload } from "../utils/crypto";
import {
  ALL_ADMIN_PERMISSIONS,
  ALL_STUDENT_PERMISSIONS,
  ALL_TEACHER_PERMISSIONS,
  type AdminDepartment,
  type AdminPermissionKey,
  type AuthUser,
  type StudentPermissionKey,
  type TeacherPermissionKey,
  type UserRole,
} from "../../frontend/src/types/cms";
import { resolveBetterAuthSession } from "../config/auth";
import { AdminModel } from "../modules/adminGovernance/admin.model";
import { StudentModel, TeacherModel } from "../modules/academic/academic.model";
import { RevokedTokenModel } from "../modules/auth/revokedToken.model";
import { InstitutionSettingsModel } from "../modules/settings/settings.model";

export interface AuthenticatedRequest extends Request {
  authUser?: AuthUser;
  tokenPayload?: SessionTokenPayload;
  betterAuthToken?: string;
}

function getInitials(name: string, fallback = "SC"): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// Loads fresh account state from DB so suspensions, lockdowns, and permissions apply immediately
export async function loadLiveAuthUser(
  role: UserRole,
  userId: string
): Promise<{ user: AuthUser | null; blockedReason?: string }> {
  const cleanId = String(userId || "").trim();
  const settingsRow = await InstitutionSettingsModel.findById("singleton").lean();
  const emergencyLockdown = Boolean(settingsRow?.emergencyLockdown);

  if (role === "admin") {
    const row = await AdminModel.findById(cleanId).lean();
    if (!row) return { user: null, blockedReason: "Account not found" };
    if (row.status === "Suspended") {
      return { user: null, blockedReason: "Your office access is currently suspended by the Super Admin." };
    }
    const isSuper = Boolean(row.isSuperAdmin);
    if (emergencyLockdown && !isSuper) {
      return {
        user: null,
        blockedReason: "Emergency Lockdown active. Non-Super-Admin access is temporarily frozen.",
      };
    }
    const perms = isSuper ? [...ALL_ADMIN_PERMISSIONS] : (row.permissions || []);
    const deptName = (String(row.department) === "Examination Cell" ? "Exam Control" : row.department) as AuthUser["adminDepartment"];

    return {
      user: {
        id: row._id,
        userId: row.adminId,
        name: row.fullName,
        role: "admin",
        designation: row.designation,
        avatarInitials: getInitials(row.fullName, isSuper ? "SA" : "DA"),
        metaLabel: isSuper ? "Super Admin" : `${String(row.adminId).toUpperCase()} · ${deptName}`,
        isSuperAdmin: isSuper,
        adminDepartment: deptName as AdminDepartment | "Super Admin",
        permissions: perms,
      },
    };
  }

  if (role === "teacher") {
    const row = await TeacherModel.findById(cleanId).lean();
    if (!row) return { user: null, blockedReason: "Teacher account not found" };
    const teacherPermissions = Array.isArray(row.portalPermissions)
      ? (row.portalPermissions as TeacherPermissionKey[])
      : [...ALL_TEACHER_PERMISSIONS];
    return {
      user: {
        id: row._id,
        userId: row.userId,
        name: row.fullName,
        role: "teacher",
        designation: row.accessLevel,
        avatarInitials: getInitials(row.fullName, "TC"),
        metaLabel: `${row.teacherCode} · ${row.subject}`,
        teacherPermissions,
        assignedClasses: row.assignedClasses || [],
      },
    };
  }

  const row = await StudentModel.findById(cleanId).lean();
  if (!row) return { user: null, blockedReason: "Student account not found" };
  const studentPermissions = Array.isArray(row.portalPermissions)
    ? (row.portalPermissions as StudentPermissionKey[])
    : [...ALL_STUDENT_PERMISSIONS];
  return {
    user: {
      id: row._id,
      userId: row.userId,
      name: row.fullName,
      role: "student",
      avatarInitials: getInitials(row.fullName, "ST"),
      metaLabel: `Roll ${row.roll} · ${row.classSection}`,
      studentPermissions,
    },
  };
}

// Verifies BetterAuth MongoDB session or signed Bearer token and blocks revoked/suspended access
export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";

    // 1. Verify BetterAuth session (Bearer token or BetterAuth cookie)
    const baSession = await resolveBetterAuthSession(req.headers, token || undefined);
    if (baSession) {
      const { user, blockedReason } = await loadLiveAuthUser(baSession.cmsRole, baSession.cmsId);
      if (!user) {
        res.status(403).json({ error: blockedReason || "Access denied" });
        return;
      }
      req.authUser = user;
      req.betterAuthToken = baSession.token;
      next();
      return;
    }

    if (!token) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    // 2. Fallback: verify HMAC-signed session token
    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ error: "Session expired or invalid" });
      return;
    }

    const revoked = await RevokedTokenModel.findById(String(payload.jti)).lean();
    if (revoked) {
      res.status(401).json({ error: "Session signed out" });
      return;
    }

    const { user, blockedReason } = await loadLiveAuthUser(payload.role, payload.sub);
    if (!user) {
      res.status(403).json({ error: blockedReason || "Access denied" });
      return;
    }

    req.authUser = user;
    req.tokenPayload = payload;
    next();
  } catch (err) {
    next(err);
  }
}

// Restricts route to Super Admin accounts only
export function requireSuperAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.role !== "admin" || !req.authUser.isSuperAdmin) {
    res.status(403).json({ error: "Super Admin privileges required" });
    return;
  }
  next();
}

// Checks whether the active admin holds at least one required module permission (Super Admins bypass)
export function requireAdminPermission(...permissions: AdminPermissionKey[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const u = req.authUser;
    if (!u || u.role !== "admin") {
      res.status(403).json({ error: "Administrator access required" });
      return;
    }
    if (u.isSuperAdmin || (u.permissions && permissions.some((p) => u.permissions!.includes(p)))) {
      next();
      return;
    }
    res.status(403).json({
      error: `Permission '${permissions.join(" or ")}' required for this action`,
    });
  };
}

// Allows access to any of the specified portal roles
export function requireRoles(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser || !roles.includes(req.authUser.role)) {
      res.status(403).json({ error: "You are not authorized for this action" });
      return;
    }
    next();
  };
}
