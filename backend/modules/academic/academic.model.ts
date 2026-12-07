import mongoose, { Schema, type Model } from "mongoose";
import {
  ALL_STUDENT_PERMISSIONS,
  ALL_TEACHER_PERMISSIONS,
  type StudentPermissionKey,
  type SubjectItem,
  type TeacherPermissionKey,
} from "../../../frontend/src/types/cms";

const subjectSchema = new Schema<SubjectItem & { _id?: never }>(
  {
    id: { type: String, required: true },
    code: { type: String, required: true },
    name: { type: String, required: true },
    gpaWeight: { type: Number, default: 1.0 },
    theoryMax: { type: Number, default: 0 },
    practicalMax: { type: Number, default: 0 },
    mcqMax: { type: Number, default: 0 },
    isFourthSubject: { type: Boolean, default: false },
    assignedTeacherId: { type: String, default: "" },
    assignedTeacherName: { type: String, default: "" },
  },
  { _id: false, versionKey: false }
);

export interface IDepartmentDoc {
  _id: string;
  name: string;
  gpaScale: number;
  status: "Active" | "Inactive";
  subjects: SubjectItem[];
}

const departmentSchema = new Schema<IDepartmentDoc>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    gpaScale: { type: Number, default: 5.0 },
    status: { type: String, enum: ["Active", "Inactive"], default: "Active" },
    subjects: { type: [subjectSchema], default: [] },
  },
  { versionKey: false }
);

export interface IClassSectionDoc {
  _id: string;
  department?: string;
  className: string;
  shortClass: string;
  section: string;
  room: string;
  classTeacherId: string;
  classTeacherName: string;
  capacity: number;
}

const classSectionSchema = new Schema<IClassSectionDoc>(
  {
    _id: { type: String, required: true },
    department: { type: String, default: "Science", trim: true },
    className: { type: String, required: true },
    shortClass: { type: String, required: true },
    section: { type: String, required: true },
    room: { type: String, required: true },
    classTeacherId: { type: String, required: true },
    classTeacherName: { type: String, required: true },
    capacity: { type: Number, default: 45 },
  },
  { versionKey: false }
);

export interface ITeacherDoc {
  _id: string;
  teacherCode: string;
  userId: string;
  email?: string;
  passwordHash: string;
  fullName: string;
  phone: string;
  department: string;
  subject: string;
  accessLevel: "Class Teacher" | "Subject Teacher";
  assignedClasses: string[];
  portalPermissions?: TeacherPermissionKey[];
  cvSummary: string;
  qualification: string;
  specialization?: string;
  experience?: string;
  officeHours?: string;
  officeRoom?: string;
  joinedDate: string;
}

const teacherSchema = new Schema<ITeacherDoc>(
  {
    _id: { type: String, required: true },
    teacherCode: { type: String, required: true, unique: true, trim: true },
    userId: { type: String, required: true, unique: true, lowercase: true, trim: true },
    email: { type: String, default: "", lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, default: "" },
    department: { type: String, required: true },
    subject: { type: String, required: true },
    accessLevel: { type: String, enum: ["Class Teacher", "Subject Teacher"], default: "Subject Teacher" },
    assignedClasses: { type: [String], default: [] },
    portalPermissions: { type: [String], default: () => [...ALL_TEACHER_PERMISSIONS] },
    cvSummary: { type: String, default: "" },
    qualification: { type: String, default: "" },
    specialization: { type: String, default: "" },
    experience: { type: String, default: "" },
    officeHours: { type: String, default: "" },
    officeRoom: { type: String, default: "" },
    joinedDate: { type: String, required: true },
  },
  { versionKey: false }
);

export interface IStudentDoc {
  _id: string;
  userId: string;
  email?: string;
  passwordHash: string;
  roll: string;
  fullName: string;
  classSection: string;
  department: string;
  guardianContact: string;
  guardianName: string;
  bloodGroup: string;
  dob: string;
  address: string;
  sscGpa: number;
  prevAcademicRecord: string;
  status: "Active" | "Fee Due" | "On Leave";
  admissionDate: string;
  portalPermissions?: StudentPermissionKey[];
}

const studentSchema = new Schema<IStudentDoc>(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, unique: true, lowercase: true, trim: true },
    email: { type: String, default: "", lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    roll: { type: String, required: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    classSection: { type: String, required: true },
    department: { type: String, required: true },
    guardianContact: { type: String, default: "" },
    guardianName: { type: String, default: "Guardian on file" },
    bloodGroup: { type: String, default: "O+" },
    dob: { type: String, default: "2009-01-01" },
    address: { type: String, default: "Dhaka, Bangladesh" },
    sscGpa: { type: Number, default: 4.85 },
    prevAcademicRecord: { type: String, default: "SSC 2025 · Dhaka Board" },
    status: { type: String, enum: ["Active", "Fee Due", "On Leave"], default: "Active" },
    admissionDate: { type: String, required: true },
    portalPermissions: { type: [String], default: () => [...ALL_STUDENT_PERMISSIONS] },
  },
  { versionKey: false }
);

export interface IApplicantDoc {
  _id: string;
  name: string;
  sscRoll: string;
  department: string;
  sscGpa: number;
  scienceMathMarks: number;
  board: string;
  status: "New" | "Under Review" | "Accepted" | "Rejected" | "Pending" | "Waitlisted" | "Admitted";
  phone?: string;
  guardianName?: string;
  guardianContact?: string;
  documents?: {
    sscMarksheet: boolean;
    sscAdmitCard: boolean;
    testimonial: boolean;
    birthCertOrNid: boolean;
    photo: boolean;
  };
  verificationStatus?: "Unverified" | "Partial" | "Verified";
  verificationNote?: string;
  assignedSection?: string;
  generatedStudentId?: string;
  generatedRoll?: string;
  appliedAt?: string;
}

const applicantDocumentsSchema = new Schema(
  {
    sscMarksheet: { type: Boolean, default: false },
    sscAdmitCard: { type: Boolean, default: false },
    testimonial: { type: Boolean, default: false },
    birthCertOrNid: { type: Boolean, default: false },
    photo: { type: Boolean, default: false },
  },
  { _id: false, versionKey: false }
);

const applicantSchema = new Schema<IApplicantDoc>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    sscRoll: { type: String, required: true },
    department: { type: String, required: true },
    sscGpa: { type: Number, required: true },
    scienceMathMarks: { type: Number, required: true },
    board: { type: String, required: true },
    status: {
      type: String,
      enum: ["New", "Under Review", "Accepted", "Rejected", "Pending", "Waitlisted", "Admitted"],
      default: "New",
    },
    phone: { type: String, default: "" },
    guardianName: { type: String, default: "" },
    guardianContact: { type: String, default: "" },
    documents: {
      type: applicantDocumentsSchema,
      default: () => ({
        sscMarksheet: false,
        sscAdmitCard: false,
        testimonial: false,
        birthCertOrNid: false,
        photo: false,
      }),
    },
    verificationStatus: {
      type: String,
      enum: ["Unverified", "Partial", "Verified"],
      default: "Unverified",
    },
    verificationNote: { type: String, default: "" },
    assignedSection: { type: String, default: "" },
    generatedStudentId: { type: String, default: "" },
    generatedRoll: { type: String, default: "" },
    appliedAt: { type: String, default: "" },
  },
  { versionKey: false }
);

export const DepartmentModel: Model<IDepartmentDoc> =
  mongoose.models.Department || mongoose.model<IDepartmentDoc>("Department", departmentSchema);

export const ClassSectionModel: Model<IClassSectionDoc> =
  mongoose.models.ClassSection || mongoose.model<IClassSectionDoc>("ClassSection", classSectionSchema);

export const TeacherModel: Model<ITeacherDoc> =
  mongoose.models.Teacher || mongoose.model<ITeacherDoc>("Teacher", teacherSchema);

export const StudentModel: Model<IStudentDoc> =
  mongoose.models.Student || mongoose.model<IStudentDoc>("Student", studentSchema);

export const ApplicantModel: Model<IApplicantDoc> =
  mongoose.models.Applicant || mongoose.model<IApplicantDoc>("Applicant", applicantSchema);
