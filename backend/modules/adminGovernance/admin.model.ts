import mongoose, { Schema, type Model } from "mongoose";
import type { AdminDepartment, AdminPermissionKey } from "../../../frontend/src/types/cms";

export interface IAdminDoc {
  _id: string;
  adminId: string;
  fullName: string;
  email: string;
  phone: string;
  designation: string;
  isSuperAdmin: boolean;
  department: AdminDepartment | "Super Admin";
  permissions: AdminPermissionKey[];
  status: "Active" | "Suspended";
  employeeId?: string;
  passwordHash: string;
  customPasswordSet: boolean;
  createdAt: string;
  approvedBy?: string;
  inviteCodeUsed?: string;
  officeRoom?: string;
  officeHours?: string;
  emergencyContact?: string;
  address?: string;
  qualification?: string;
  bio?: string;
}

const adminSchema = new Schema<IAdminDoc>(
  {
    _id: { type: String, required: true },
    adminId: { type: String, required: true, unique: true, lowercase: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, default: "", lowercase: true, trim: true },
    phone: { type: String, default: "", trim: true },
    designation: { type: String, required: true, trim: true },
    isSuperAdmin: { type: Boolean, default: false },
    department: { type: String, required: true },
    permissions: { type: [String], default: [] },
    status: { type: String, enum: ["Active", "Suspended"], default: "Active" },
    employeeId: { type: String, trim: true },
    passwordHash: { type: String, required: true },
    customPasswordSet: { type: Boolean, default: false },
    createdAt: { type: String, required: true },
    approvedBy: { type: String },
    inviteCodeUsed: { type: String },
    officeRoom: { type: String, default: "", trim: true },
    officeHours: { type: String, default: "", trim: true },
    emergencyContact: { type: String, default: "", trim: true },
    address: { type: String, default: "", trim: true },
    qualification: { type: String, default: "", trim: true },
    bio: { type: String, default: "", trim: true },
  },
  { versionKey: false }
);

export const AdminModel: Model<IAdminDoc> =
  mongoose.models.Admin || mongoose.model<IAdminDoc>("Admin", adminSchema);
