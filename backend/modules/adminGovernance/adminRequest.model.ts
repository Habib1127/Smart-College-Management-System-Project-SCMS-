import mongoose, { Schema, type Model } from "mongoose";
import type { AdminDepartment } from "../../../frontend/src/types/cms";

export interface IAdminRequestDoc {
  _id: string;
  fullName: string;
  email: string;
  phone: string;
  employeeId: string;
  designation: string;
  requestedDepartment: AdminDepartment;
  assignedDepartment?: AdminDepartment;
  passwordHash: string;
  registrationMode: "approval-request" | "one-time-invite";
  inviteCodeProvided?: string;
  status: "Pending" | "Approved" | "Rejected";
  requestedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  createdAtMs: number;
}

const adminRequestSchema = new Schema<IAdminRequestDoc>(
  {
    _id: { type: String, required: true },
    fullName: { type: String, required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true },
    employeeId: { type: String, required: true, uppercase: true, trim: true },
    designation: { type: String, required: true },
    requestedDepartment: { type: String, required: true },
    assignedDepartment: { type: String },
    passwordHash: { type: String, required: true },
    registrationMode: { type: String, enum: ["approval-request", "one-time-invite"], required: true },
    inviteCodeProvided: { type: String },
    status: { type: String, enum: ["Pending", "Approved", "Rejected"], default: "Pending" },
    requestedAt: { type: String, required: true },
    reviewedBy: { type: String },
    reviewedAt: { type: String },
    rejectionReason: { type: String },
    createdAtMs: { type: Number, default: () => Date.now(), index: true },
  },
  { versionKey: false }
);

export const AdminRequestModel: Model<IAdminRequestDoc> =
  mongoose.models.AdminRequest ||
  mongoose.model<IAdminRequestDoc>("AdminRequest", adminRequestSchema);
