import mongoose, { Schema, type Model } from "mongoose";
import type {
  AdminDepartment,
  AssignmentSubmission,
  NoticeAudience,
  PaymentMethod,
} from "../../../frontend/src/types/cms";

export interface IAttendanceRecordDoc {
  _id: string;
  date: string;
  classSection: string;
  department: string;
  subject: string;
  teacherId?: string;
  entries: Record<string, "P" | "A">;
}

const attendanceRecordSchema = new Schema<IAttendanceRecordDoc>(
  {
    _id: { type: String, required: true },
    date: { type: String, required: true, index: true },
    classSection: { type: String, required: true },
    department: { type: String, required: true },
    subject: { type: String, required: true },
    teacherId: { type: String },
    entries: { type: Schema.Types.Mixed, default: {} },
  },
  { versionKey: false }
);

export interface IAttendanceLockDoc {
  _id: string;
}

const attendanceLockSchema = new Schema<IAttendanceLockDoc>(
  {
    _id: { type: String, required: true },
  },
  { versionKey: false }
);

export interface IAttendanceCondonationDoc {
  _id: string;
  reason: string;
  clearedBy: string;
  clearedAt: string;
}

const attendanceCondonationSchema = new Schema<IAttendanceCondonationDoc>(
  {
    _id: { type: String, required: true },
    reason: { type: String, required: true },
    clearedBy: { type: String, required: true },
    clearedAt: { type: String, required: true },
  },
  { versionKey: false }
);

export interface IFeeHeadDoc {
  _id: string;
  name: string;
  appliesTo: string;
  amount: number;
  frequency: "One-time" | "Monthly" | "Per Term" | "Yearly";
}

const feeHeadSchema = new Schema<IFeeHeadDoc>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    appliesTo: { type: String, required: true },
    amount: { type: Number, required: true },
    frequency: { type: String, enum: ["One-time", "Monthly", "Per Term", "Yearly"], required: true },
  },
  { versionKey: false }
);

export interface IDueItemDoc {
  _id: string;
  studentId: string;
  studentName: string;
  roll: string;
  feeHead: string;
  category?: "Fee" | "Fine";
  amount: number;
  paidAmount: number;
  since: string;
}

const dueItemSchema = new Schema<IDueItemDoc>(
  {
    _id: { type: String, required: true },
    studentId: { type: String, required: true, index: true },
    studentName: { type: String, required: true },
    roll: { type: String, required: true },
    feeHead: { type: String, required: true },
    category: { type: String, enum: ["Fee", "Fine"], default: "Fee" },
    amount: { type: Number, required: true },
    paidAmount: { type: Number, default: 0 },
    since: { type: String, required: true },
  },
  { versionKey: false }
);

export interface IFeePaymentDoc {
  _id: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  roll: string;
  classSection: string;
  feeHead: string;
  amount: number;
  method: PaymentMethod;
  date: string;
  note?: string;
  createdAtMs: number;
}

const feePaymentSchema = new Schema<IFeePaymentDoc>(
  {
    _id: { type: String, required: true },
    receiptNo: { type: String, required: true, unique: true },
    studentId: { type: String, required: true, index: true },
    studentName: { type: String, required: true },
    roll: { type: String, required: true },
    classSection: { type: String, required: true },
    feeHead: { type: String, required: true },
    amount: { type: Number, required: true },
    method: { type: String, enum: ["Cash", "bKash", "Bank Transfer", "SSLCommerz", "Stripe"], required: true },
    date: { type: String, required: true },
    note: { type: String },
    createdAtMs: { type: Number, required: true, index: true },
  },
  { versionKey: false }
);

export interface IRoutineSlotDoc {
  _id: string;
  classSection: string;
  period: number;
  time: string;
  room?: string;
  teacherId?: string;
  teacherName?: string;
  sat: string;
  sun: string;
  mon: string;
  tue: string;
  wed: string;
  thu: string;
}

const routineSlotSchema = new Schema<IRoutineSlotDoc>(
  {
    _id: { type: String, required: true },
    classSection: { type: String, required: true },
    period: { type: Number, required: true },
    time: { type: String, required: true },
    room: { type: String, default: "" },
    teacherId: { type: String, default: "" },
    teacherName: { type: String, default: "" },
    sat: { type: String, required: true },
    sun: { type: String, required: true },
    mon: { type: String, required: true },
    tue: { type: String, required: true },
    wed: { type: String, required: true },
    thu: { type: String, default: "—" },
  },
  { versionKey: false }
);

export interface IExamScheduleDoc {
  _id: string;
  examName: string;
  category?: "class-exam" | "main-exam";
  subject: string;
  classSection: string;
  topic?: string;
  totalMarks?: number;
  room: string;
  date: string;
  isoDate: string;
  time: string;
  invigilator?: string;
  createdById?: string;
  createdByName?: string;
  createdByRole?: "admin" | "teacher" | "student";
}

const examScheduleSchema = new Schema<IExamScheduleDoc>(
  {
    _id: { type: String, required: true },
    examName: { type: String, required: true },
    category: { type: String, enum: ["class-exam", "main-exam"], default: "class-exam" },
    subject: { type: String, required: true },
    classSection: { type: String, required: true },
    topic: { type: String, default: "" },
    totalMarks: { type: Number },
    room: { type: String, required: true },
    date: { type: String, required: true },
    isoDate: { type: String, required: true, index: true },
    time: { type: String, required: true },
    invigilator: { type: String },
    createdById: { type: String },
    createdByName: { type: String },
    createdByRole: { type: String, enum: ["admin", "teacher", "student"] },
  },
  { versionKey: false }
);

export interface IStudentMarkDoc {
  _id: string;
  examName: string;
  examDate?: string;
  testTag?: string;
  classSection: string;
  subject: string;
  studentId: string;
  roll: string;
  studentName: string;
  theory: number;
  practical: number;
  mcq: number;
  status: "Draft" | "Submitted" | "Verified" | "Published";
}

const studentMarkSchema = new Schema<IStudentMarkDoc>(
  {
    _id: { type: String, required: true },
    examName: { type: String, required: true },
    examDate: { type: String, default: "" },
    testTag: { type: String, default: "" },
    classSection: { type: String, required: true },
    subject: { type: String, required: true },
    studentId: { type: String, required: true },
    roll: { type: String, required: true },
    studentName: { type: String, required: true },
    theory: { type: Number, default: 0 },
    practical: { type: Number, default: 0 },
    mcq: { type: Number, default: 0 },
    status: { type: String, enum: ["Draft", "Submitted", "Verified", "Published"], default: "Draft" },
  },
  { versionKey: false }
);

const submissionSchema = new Schema<AssignmentSubmission & { _id?: never }>(
  {
    id: { type: String, required: true },
    assignmentId: { type: String, required: true },
    studentId: { type: String, required: true },
    studentName: { type: String, required: true },
    roll: { type: String, required: true },
    fileName: { type: String, required: true },
    submissionType: { type: String, enum: ["file", "link", "text"], default: "file" },
    submissionUrl: { type: String, default: "" },
    notes: { type: String, default: "" },
    fileSizeLabel: { type: String, default: "" },
    submittedAt: { type: String, required: true },
    marks: { type: Number },
    feedback: { type: String },
  },
  { _id: false, versionKey: false }
);

export interface IAssignmentDoc {
  _id: string;
  title: string;
  subject: string;
  classSection: string;
  teacherId: string;
  teacherName: string;
  totalMarks: number;
  deadline: string;
  deadlineIso: string;
  attachmentName?: string;
  instructions: string;
  status: "Active" | "Closed";
  submissions: AssignmentSubmission[];
  createdAtMs: number;
}

const assignmentSchema = new Schema<IAssignmentDoc>(
  {
    _id: { type: String, required: true },
    title: { type: String, required: true },
    subject: { type: String, required: true },
    classSection: { type: String, required: true },
    teacherId: { type: String, required: true },
    teacherName: { type: String, required: true },
    totalMarks: { type: Number, default: 20 },
    deadline: { type: String, required: true },
    deadlineIso: { type: String, required: true },
    attachmentName: { type: String },
    instructions: { type: String, default: "" },
    status: { type: String, enum: ["Active", "Closed"], default: "Active" },
    submissions: { type: [submissionSchema], default: [] },
    createdAtMs: { type: Number, required: true, index: true },
  },
  { versionKey: false }
);

export interface INoticeDoc {
  _id: string;
  title: string;
  details: string;
  visibleTo: NoticeAudience;
  targetClass?: string;
  targetAdminScopes?: Array<AdminDepartment | "Super Admin">;
  createdById?: string;
  createdByName?: string;
  dateLabel: string;
  createdAt: string;
  pinned?: boolean;
  createdAtMs: number;
}

const noticeSchema = new Schema<INoticeDoc>(
  {
    _id: { type: String, required: true },
    title: { type: String, required: true },
    details: { type: String, required: true },
    visibleTo: {
      type: String,
      enum: ["Everyone", "Teachers only", "Students only", "Specific class", "Office Admins only"],
      required: true,
    },
    targetClass: { type: String },
    targetAdminScopes: { type: [String], default: undefined },
    createdById: { type: String },
    createdByName: { type: String },
    dateLabel: { type: String, required: true },
    createdAt: { type: String, required: true },
    pinned: { type: Boolean, default: false },
    createdAtMs: { type: Number, required: true, index: true },
  },
  { versionKey: false }
);

export const AttendanceRecordModel: Model<IAttendanceRecordDoc> =
  mongoose.models.AttendanceRecord ||
  mongoose.model<IAttendanceRecordDoc>("AttendanceRecord", attendanceRecordSchema);

export const AttendanceLockModel: Model<IAttendanceLockDoc> =
  mongoose.models.AttendanceLock ||
  mongoose.model<IAttendanceLockDoc>("AttendanceLock", attendanceLockSchema);

export const AttendanceCondonationModel: Model<IAttendanceCondonationDoc> =
  mongoose.models.AttendanceCondonation ||
  mongoose.model<IAttendanceCondonationDoc>("AttendanceCondonation", attendanceCondonationSchema);

export const FeeHeadModel: Model<IFeeHeadDoc> =
  mongoose.models.FeeHead || mongoose.model<IFeeHeadDoc>("FeeHead", feeHeadSchema);

export const DueItemModel: Model<IDueItemDoc> =
  mongoose.models.DueItem || mongoose.model<IDueItemDoc>("DueItem", dueItemSchema);

export const FeePaymentModel: Model<IFeePaymentDoc> =
  mongoose.models.FeePayment || mongoose.model<IFeePaymentDoc>("FeePayment", feePaymentSchema);

export const RoutineSlotModel: Model<IRoutineSlotDoc> =
  mongoose.models.RoutineSlot || mongoose.model<IRoutineSlotDoc>("RoutineSlot", routineSlotSchema);

export const ExamScheduleModel: Model<IExamScheduleDoc> =
  mongoose.models.ExamSchedule ||
  mongoose.model<IExamScheduleDoc>("ExamSchedule", examScheduleSchema);

export const StudentMarkModel: Model<IStudentMarkDoc> =
  mongoose.models.StudentMark || mongoose.model<IStudentMarkDoc>("StudentMark", studentMarkSchema);

export const AssignmentModel: Model<IAssignmentDoc> =
  mongoose.models.Assignment || mongoose.model<IAssignmentDoc>("Assignment", assignmentSchema);

export interface IStudyMaterialDoc {
  _id: string;
  title: string;
  subject: string;
  classSection: string;
  teacherId: string;
  teacherName: string;
  materialType: "Lecture Note" | "Lesson Plan" | "Syllabus" | "Worksheet" | "Reference Link";
  topic: string;
  resourceUrl?: string;
  description: string;
  createdAt: string;
  createdAtMs: number;
}

const studyMaterialSchema = new Schema<IStudyMaterialDoc>(
  {
    _id: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    subject: { type: String, required: true },
    classSection: { type: String, required: true },
    teacherId: { type: String, required: true },
    teacherName: { type: String, required: true },
    materialType: {
      type: String,
      enum: ["Lecture Note", "Lesson Plan", "Syllabus", "Worksheet", "Reference Link"],
      default: "Lecture Note",
    },
    topic: { type: String, default: "" },
    resourceUrl: { type: String, default: "" },
    description: { type: String, default: "" },
    createdAt: { type: String, required: true },
    createdAtMs: { type: Number, required: true, index: true },
  },
  { versionKey: false }
);

export interface ISalaryRecordDoc {
  _id: string;
  staffId: string;
  staffName: string;
  staffRole: "Teacher" | "Staff";
  designation: string;
  month: string;
  baseSalary: number;
  allowance: number;
  deduction: number;
  netSalary: number;
  status: "Pending" | "Paid";
  paidDate?: string;
  paymentMethod?: PaymentMethod;
  note?: string;
  createdAtMs: number;
}

const salaryRecordSchema = new Schema<ISalaryRecordDoc>(
  {
    _id: { type: String, required: true },
    staffId: { type: String, required: true },
    staffName: { type: String, required: true },
    staffRole: { type: String, enum: ["Teacher", "Staff"], default: "Teacher" },
    designation: { type: String, default: "" },
    month: { type: String, required: true },
    baseSalary: { type: Number, required: true },
    allowance: { type: Number, default: 0 },
    deduction: { type: Number, default: 0 },
    netSalary: { type: Number, required: true },
    status: { type: String, enum: ["Pending", "Paid"], default: "Pending" },
    paidDate: { type: String },
    paymentMethod: { type: String, enum: ["Cash", "bKash", "Bank Transfer", "SSLCommerz", "Stripe"] },
    note: { type: String },
    createdAtMs: { type: Number, required: true, index: true },
  },
  { versionKey: false }
);

export interface IFinanceEntryDoc {
  _id: string;
  type: "Income" | "Expense";
  category: string;
  title: string;
  amount: number;
  date: string;
  recordedBy: string;
  note?: string;
  createdAtMs: number;
}

const financeEntrySchema = new Schema<IFinanceEntryDoc>(
  {
    _id: { type: String, required: true },
    type: { type: String, enum: ["Income", "Expense"], required: true },
    category: { type: String, required: true },
    title: { type: String, required: true },
    amount: { type: Number, required: true },
    date: { type: String, required: true },
    recordedBy: { type: String, required: true },
    note: { type: String },
    createdAtMs: { type: Number, required: true, index: true },
  },
  { versionKey: false }
);

export interface IExamSeatPlanDoc {
  _id: string;
  examName: string;
  examDate: string;
  time: string;
  room: string;
  classSection: string;
  rollFrom: string;
  rollTo: string;
  seatCount: number;
  invigilatorId?: string;
  invigilatorName: string;
  createdAtMs: number;
}

const examSeatPlanSchema = new Schema<IExamSeatPlanDoc>(
  {
    _id: { type: String, required: true },
    examName: { type: String, required: true },
    examDate: { type: String, required: true },
    time: { type: String, required: true },
    room: { type: String, required: true },
    classSection: { type: String, required: true },
    rollFrom: { type: String, required: true },
    rollTo: { type: String, required: true },
    seatCount: { type: Number, default: 30 },
    invigilatorId: { type: String, default: "" },
    invigilatorName: { type: String, required: true },
    createdAtMs: { type: Number, required: true, index: true },
  },
  { versionKey: false }
);

export interface IAcademicCalendarEventDoc {
  _id: string;
  title: string;
  eventType: "Holiday" | "Academic Event" | "Exam Window";
  startDate: string;
  endDate?: string;
  department?: string;
  classSection?: string;
  description?: string;
  createdAtMs: number;
}

const academicCalendarEventSchema = new Schema<IAcademicCalendarEventDoc>(
  {
    _id: { type: String, required: true },
    title: { type: String, required: true },
    eventType: {
      type: String,
      enum: ["Holiday", "Academic Event", "Exam Window"],
      default: "Academic Event",
    },
    startDate: { type: String, required: true },
    endDate: { type: String, default: "" },
    department: { type: String, default: "" },
    classSection: { type: String, default: "" },
    description: { type: String, default: "" },
    createdAtMs: { type: Number, required: true, index: true },
  },
  { versionKey: false }
);

export const NoticeModel: Model<INoticeDoc> =
  mongoose.models.Notice || mongoose.model<INoticeDoc>("Notice", noticeSchema);

export const StudyMaterialModel: Model<IStudyMaterialDoc> =
  mongoose.models.StudyMaterial ||
  mongoose.model<IStudyMaterialDoc>("StudyMaterial", studyMaterialSchema);

export const SalaryRecordModel: Model<ISalaryRecordDoc> =
  mongoose.models.SalaryRecord ||
  mongoose.model<ISalaryRecordDoc>("SalaryRecord", salaryRecordSchema);

export const FinanceEntryModel: Model<IFinanceEntryDoc> =
  mongoose.models.FinanceEntry ||
  mongoose.model<IFinanceEntryDoc>("FinanceEntry", financeEntrySchema);

export const ExamSeatPlanModel: Model<IExamSeatPlanDoc> =
  mongoose.models.ExamSeatPlan ||
  mongoose.model<IExamSeatPlanDoc>("ExamSeatPlan", examSeatPlanSchema);

export const AcademicCalendarEventModel: Model<IAcademicCalendarEventDoc> =
  mongoose.models.AcademicCalendarEvent ||
  mongoose.model<IAcademicCalendarEventDoc>("AcademicCalendarEvent", academicCalendarEventSchema);
