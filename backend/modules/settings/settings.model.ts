import mongoose, { Schema, type Model } from "mongoose";
import type { AdminDepartment, AuditLogEntry, InstitutionSettings, UserRole } from "../../../frontend/src/types/cms";

export interface IInstitutionSettingsDoc extends InstitutionSettings {
  _id: string;
  emergencyLockdown: boolean;
  requireOfficialEmail: boolean;
  attendancePolicyThreshold: number;
}

const institutionSettingsSchema = new Schema<IInstitutionSettingsDoc>(
  {
    _id: { type: String, default: "singleton" },
    institutionName: { type: String, required: true },
    shortName: { type: String, required: true },
    academicSession: { type: String, required: true },
    eiin: { type: String, required: true },
    gradingScale: { type: String, required: true },
    address: { type: String, required: true },
    emergencyLockdown: { type: Boolean, default: false },
    requireOfficialEmail: { type: Boolean, default: false },
    attendancePolicyThreshold: { type: Number, default: 75 },
  },
  { versionKey: false }
);

export interface IAuditLogDoc extends Omit<AuditLogEntry, "id"> {
  _id: string;
  createdAtMs: number;
}

const auditLogSchema = new Schema<IAuditLogDoc>(
  {
    _id: { type: String, required: true },
    timestamp: { type: String, required: true },
    actorName: { type: String, required: true },
    actorId: { type: String },
    actorRole: {
      type: String,
      enum: [
        "Super Admin",
        "Admission Office",
        "Accounts Office",
        "Exam Control",
        "Academic Office",
        "Department Admin",
        "CLI System",
      ],
      required: true,
    },
    action: { type: String, required: true },
    target: { type: String, required: true },
    details: { type: String, required: true },
    severity: { type: String, enum: ["info", "warning", "critical"], required: true },
    createdAtMs: { type: Number, required: true, index: true },
  },
  { versionKey: false }
);

export interface INotificationDoc {
  _id: string;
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
  readBy?: string[];
  timeLabel: string;
  read: boolean;
  createdAtMs: number;
}

const notificationSchema = new Schema<INotificationDoc>(
  {
    _id: { type: String, required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    category: {
      type: String,
      enum: ["login", "notice", "assignment", "result", "fee", "grading", "security", "attendance", "exam", "material"],
      required: true,
    },
    targetRoles: { type: [String], required: true },
    targetAdminScopes: { type: [String], default: undefined },
    targetUserIds: { type: [String], default: undefined },
    targetClass: { type: String },
    readBy: { type: [String], default: [] },
    timeLabel: { type: String, default: "Just now" },
    read: { type: Boolean, default: false },
    createdAtMs: { type: Number, required: true, index: true },
  },
  { versionKey: false }
);

export const InstitutionSettingsModel: Model<IInstitutionSettingsDoc> =
  mongoose.models.InstitutionSettings ||
  mongoose.model<IInstitutionSettingsDoc>("InstitutionSettings", institutionSettingsSchema);

export const AuditLogModel: Model<IAuditLogDoc> =
  mongoose.models.AuditLog || mongoose.model<IAuditLogDoc>("AuditLog", auditLogSchema);

export const NotificationModel: Model<INotificationDoc> =
  mongoose.models.Notification || mongoose.model<INotificationDoc>("Notification", notificationSchema);
