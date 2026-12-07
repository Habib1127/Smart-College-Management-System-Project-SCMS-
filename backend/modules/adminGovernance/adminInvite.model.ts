import mongoose, { Schema, type Model } from "mongoose";
import type { AdminDepartment } from "../../../frontend/src/types/cms";

export interface IAdminInviteDoc {
  _id: string;
  code: string;
  boundEmail?: string;
  designation: string;
  department: AdminDepartment;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  status: "Active" | "Used" | "Revoked" | "Expired";
  usedByEmail?: string;
  usedAt?: string;
}

const adminInviteSchema = new Schema<IAdminInviteDoc>(
  {
    _id: { type: String, required: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    boundEmail: { type: String, lowercase: true, trim: true },
    designation: { type: String, required: true },
    department: { type: String, required: true },
    createdBy: { type: String, required: true },
    createdAt: { type: String, required: true },
    expiresAt: { type: String, required: true },
    status: { type: String, enum: ["Active", "Used", "Revoked", "Expired"], default: "Active" },
    usedByEmail: { type: String },
    usedAt: { type: String },
  },
  { versionKey: false }
);

export const AdminInviteModel: Model<IAdminInviteDoc> =
  mongoose.models.AdminInvite || mongoose.model<IAdminInviteDoc>("AdminInvite", adminInviteSchema);
