export type UserRole = "admin" | "teacher" | "student";

export type NoticeAudience =
  | "Everyone"
  | "Teachers only"
  | "Students only"
  | "Specific class"
  | "Office Admins only";

export const MAIN_EXAM_TITLES = [
  "Mid-term Exam",
  "Pre-Test Exam",
  "Test Exam",
  "Annual Exam (Final)",
  "HSC Board Exam",
  "Practical Exam",
] as const;

export const CLASS_EXAM_TITLES = [
  "Class Test (CT)",
  "Viva / Oral Exam",
] as const;

export const ALL_EXAM_TITLES = [...MAIN_EXAM_TITLES, ...CLASS_EXAM_TITLES] as const;

const EXTRA_MAIN_EXAM_ALIASES = new Set([
  "mid-term exam 2026",
  "test exam (pre-board)",
]);

export function isMainExamName(examName: string, category?: string): boolean {
  if (category === "main-exam") return true;
  if (category === "class-exam") return false;
  const clean = (examName || "").trim().toLowerCase();
  if (!clean) return false;
  if (EXTRA_MAIN_EXAM_ALIASES.has(clean)) return true;
  return MAIN_EXAM_TITLES.some((title) => {
    const t = title.toLowerCase();
    return clean === t || clean.startsWith(`${t} `);
  });
}

export type ExamType =
  | (typeof ALL_EXAM_TITLES)[number]
  | "Mid-term Exam 2026"
  | "Test Exam (Pre-Board)"
  | "Assignment"
  | "Practical";

export type PaymentMethod = "Cash" | "bKash" | "Bank Transfer" | "SSLCommerz" | "Stripe";

export type AdminDepartment =
  | "Admission Office"
  | "Accounts Office"
  | "Exam Control"
  | "Academic Office";

export const ADMIN_DEPARTMENTS: AdminDepartment[] = [
  "Admission Office",
  "Accounts Office",
  "Exam Control",
  "Academic Office",
];

export type AdminPermissionKey =
  | "dashboard"
  | "admissions"
  | "department"
  | "class"
  | "teachers"
  | "students"
  | "attendance"
  | "fees_setup"
  | "fee_collection"
  | "accounts_finance"
  | "routine"
  | "exam_seat_plan"
  | "results"
  | "assignments"
  | "academic_reports"
  | "notices"
  | "profile"
  | "settings";

export const ALL_ADMIN_PERMISSIONS: AdminPermissionKey[] = [
  "dashboard",
  "admissions",
  "department",
  "class",
  "teachers",
  "students",
  "attendance",
  "fees_setup",
  "fee_collection",
  "accounts_finance",
  "routine",
  "exam_seat_plan",
  "results",
  "assignments",
  "academic_reports",
  "notices",
  "profile",
  "settings",
];

export const ADMIN_PERMISSION_META: Record<
  AdminPermissionKey,
  { label: string; viewId: string; group: string; description: string }
> = {
  dashboard: {
    label: "Dashboard",
    viewId: "v-dashboard",
    group: "Overview",
    description: "Daily stats and quick shortcuts",
  },
  admissions: {
    label: "Admissions & Merit",
    viewId: "v-admissions",
    group: "Admission",
    description: "Applications, verification, merit & IDs",
  },
  department: {
    label: "Departments & Subjects",
    viewId: "v-department",
    group: "Academic",
    description: "Departments, subjects & teacher roles",
  },
  class: {
    label: "Class & Section",
    viewId: "v-class",
    group: "Academic",
    description: "Sections, seats & student promotion",
  },
  teachers: {
    label: "Teachers",
    viewId: "v-teachers",
    group: "Academic",
    description: "Teacher list & assigned classes",
  },
  students: {
    label: "Students",
    viewId: "v-students",
    group: "People",
    description: "Student records, profiles & sections",
  },
  attendance: {
    label: "Attendance",
    viewId: "v-attendance",
    group: "Academic",
    description: "Daily attendance & absent alerts",
  },
  fees_setup: {
    label: "Fee Structure",
    viewId: "v-fees-setup",
    group: "Finance",
    description: "Admission, monthly & exam fees",
  },
  fee_collection: {
    label: "Fee Collection & Dues",
    viewId: "v-fee-collection",
    group: "Finance",
    description: "Collect fees, receipts, dues & waivers",
  },
  accounts_finance: {
    label: "Salary & Finance",
    viewId: "v-accounts-finance",
    group: "Finance",
    description: "Staff salary, income & expense reports",
  },
  routine: {
    label: "Class Routine & Calendar",
    viewId: "v-routine",
    group: "Academic",
    description: "Class timetable, exam dates & holidays",
  },
  exam_seat_plan: {
    label: "Exam Schedule & Seat Plan",
    viewId: "v-exam-control",
    group: "Examination",
    description: "Exam dates, rooms & duty teachers",
  },
  results: {
    label: "Admit Cards & Results",
    viewId: "v-result",
    group: "Examination",
    description: "Admit cards, marks & result sheets",
  },
  assignments: {
    label: "Assignments",
    viewId: "v-assignments",
    group: "Examination",
    description: "View class homework & tasks",
  },
  academic_reports: {
    label: "Academic Reports",
    viewId: "v-academic-reports",
    group: "Academic",
    description: "Attendance & class progress reports",
  },
  notices: {
    label: "Notice Board",
    viewId: "v-notice",
    group: "Communication",
    description: "Post and read college notices",
  },
  profile: {
    label: "Profile & Password",
    viewId: "v-profile",
    group: "Account",
    description: "Your info and password settings",
  },
  settings: {
    label: "College Settings",
    viewId: "v-settings",
    group: "System",
    description: "College name, session & setup",
  },
};

export const DEPARTMENT_PERMISSION_PRESETS: Record<AdminDepartment, AdminPermissionKey[]> = {
  "Admission Office": ["dashboard", "admissions", "students", "notices", "profile"],
  "Accounts Office": ["dashboard", "fees_setup", "fee_collection", "accounts_finance", "notices", "profile"],
  "Exam Control": ["dashboard", "exam_seat_plan", "results", "notices", "profile"],
  "Academic Office": [
    "dashboard",
    "department",
    "class",
    "teachers",
    "students",
    "attendance",
    "routine",
    "results",
    "academic_reports",
    "notices",
    "profile",
  ],
};

export type TeacherPermissionKey =
  | "dashboard"
  | "classes"
  | "attendance"
  | "marks"
  | "assignments"
  | "materials"
  | "analytics"
  | "routine"
  | "profile";

export const ALL_TEACHER_PERMISSIONS: TeacherPermissionKey[] = [
  "dashboard",
  "classes",
  "attendance",
  "marks",
  "assignments",
  "materials",
  "analytics",
  "routine",
  "profile",
];

export const TEACHER_PERMISSION_META: Record<
  TeacherPermissionKey,
  { label: string; viewId: string; group: string; description: string }
> = {
  dashboard: {
    label: "Dashboard",
    viewId: "v-dashboard",
    group: "Overview",
    description: "Today's classes & teaching summary",
  },
  classes: {
    label: "My Classes & Students",
    viewId: "v-classes",
    group: "Teaching",
    description: "Assigned classes & student contacts",
  },
  attendance: {
    label: "Take Attendance",
    viewId: "v-attendance",
    group: "Teaching",
    description: "Mark daily student attendance",
  },
  materials: {
    label: "Study Materials",
    viewId: "v-materials",
    group: "Teaching",
    description: "Share lecture notes & files",
  },
  analytics: {
    label: "Class Progress",
    viewId: "v-analytics",
    group: "Teaching",
    description: "Attendance & grade summary",
  },
  marks: {
    label: "Marks Entry",
    viewId: "v-marks",
    group: "Assessment",
    description: "Enter exam marks & grades",
  },
  assignments: {
    label: "Assignments",
    viewId: "v-assignments",
    group: "Assessment",
    description: "Give homework & check work",
  },
  routine: {
    label: "Routine & Tests",
    viewId: "v-routine",
    group: "Schedule",
    description: "Class timetable & test dates",
  },
  profile: {
    label: "Profile & Password",
    viewId: "v-profile",
    group: "Account",
    description: "Your profile & password",
  },
};

export type StudentPermissionKey =
  | "dashboard"
  | "attendance"
  | "results"
  | "routine"
  | "assignments"
  | "materials"
  | "subjects"
  | "fees"
  | "profile";

export const ALL_STUDENT_PERMISSIONS: StudentPermissionKey[] = [
  "dashboard",
  "attendance",
  "results",
  "routine",
  "assignments",
  "materials",
  "subjects",
  "fees",
  "profile",
];

export const STUDENT_PERMISSION_META: Record<
  StudentPermissionKey,
  { label: string; viewId: string; group: string; description: string }
> = {
  dashboard: {
    label: "Dashboard",
    viewId: "v-dashboard",
    group: "Academics",
    description: "Attendance, GPA, fees & upcoming exams",
  },
  attendance: {
    label: "My Attendance",
    viewId: "v-attendance",
    group: "Academics",
    description: "Your daily attendance record",
  },
  results: {
    label: "Exam Results",
    viewId: "v-results",
    group: "Academics",
    description: "Marksheets, GPA & result print",
  },
  routine: {
    label: "Class & Exam Routine",
    viewId: "v-routine",
    group: "Academics",
    description: "Weekly classes & exam dates",
  },
  assignments: {
    label: "Assignments",
    viewId: "v-assignments",
    group: "Academics",
    description: "View tasks, submit work & marks",
  },
  materials: {
    label: "Study Materials",
    viewId: "v-materials",
    group: "Academics",
    description: "Lecture notes & worksheets",
  },
  subjects: {
    label: "Subjects & Admit Card",
    viewId: "v-subjects",
    group: "Academics",
    description: "Subjects, teachers & admit card",
  },
  fees: {
    label: "Fee Payments",
    viewId: "v-fees",
    group: "Finance & Campus",
    description: "View dues, pay fees & receipts",
  },
  profile: {
    label: "Profile & Password",
    viewId: "v-profile",
    group: "Finance & Campus",
    description: "Your info, guardian & password",
  },
};

export interface AuthUser {
  id: string;
  userId: string;
  name: string;
  role: UserRole;
  designation?: string;
  avatarInitials: string;
  metaLabel: string;
  isSuperAdmin?: boolean;
  adminDepartment?: AdminDepartment | "Super Admin";
  permissions?: AdminPermissionKey[];
  teacherPermissions?: TeacherPermissionKey[];
  studentPermissions?: StudentPermissionKey[];
  assignedClasses?: string[];
}

export interface AdminAccount {
  id: string;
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
  password: string;
  customPasswordSet?: boolean;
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

export interface AdminInviteToken {
  id: string;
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

export interface AdminAccessRequest {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  employeeId: string;
  designation: string;
  requestedDepartment: AdminDepartment;
  assignedDepartment?: AdminDepartment;
  password: string;
  registrationMode: "approval-request" | "one-time-invite";
  inviteCodeProvided?: string;
  status: "Pending" | "Approved" | "Rejected";
  requestedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
}

export type AuditActorRole =
  | "Super Admin"
  | "Admission Office"
  | "Accounts Office"
  | "Exam Control"
  | "Academic Office"
  | "Department Admin"
  | "CLI System";

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorId?: string;
  actorRole: AuditActorRole;
  action: string;
  target: string;
  details: string;
  severity: "info" | "warning" | "critical";
}

export interface SubjectItem {
  id: string;
  code: string;
  name: string;
  gpaWeight: number;
  theoryMax: number;
  practicalMax: number;
  mcqMax: number;
  isFourthSubject?: boolean;
  assignedTeacherId?: string;
  assignedTeacherName?: string;
}

export interface Department {
  id: string;
  name: "Science" | "Commerce" | "Arts" | string;
  gpaScale: number;
  status: "Active" | "Inactive";
  subjects: SubjectItem[];
}

export interface ClassSection {
  id: string;
  department?: string;
  className: string;
  shortClass: string;
  section: string;
  room: string;
  classTeacherId: string;
  classTeacherName: string;
  capacity: number;
}

export interface Teacher {
  id: string;
  teacherCode: string;
  userId: string;
  email?: string;
  password: string;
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

export interface Student {
  id: string;
  userId: string;
  email?: string;
  password: string;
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

export interface ApplicantDocumentsChecklist {
  sscMarksheet: boolean;
  sscAdmitCard: boolean;
  testimonial: boolean;
  birthCertOrNid: boolean;
  photo: boolean;
}

export interface AdmissionApplicant {
  id: string;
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
  documents?: ApplicantDocumentsChecklist;
  verificationStatus?: "Unverified" | "Partial" | "Verified";
  verificationNote?: string;
  assignedSection?: string;
  generatedStudentId?: string;
  generatedRoll?: string;
  appliedAt?: string;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  classSection: string;
  department: string;
  subject: string;
  teacherId?: string;
  entries: Record<string, "P" | "A">;
}

export interface AttendanceCondonation {
  studentId: string;
  reason: string;
  clearedBy: string;
  clearedAt: string;
}

export interface FeeHead {
  id: string;
  name: string;
  appliesTo: string;
  amount: number;
  frequency: "One-time" | "Monthly" | "Per Term" | "Yearly";
}

export interface DueItem {
  id: string;
  studentId: string;
  studentName: string;
  roll: string;
  feeHead: string;
  category?: "Fee" | "Fine";
  amount: number;
  paidAmount: number;
  since: string;
}

export interface FeePayment {
  id: string;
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
  createdAtMs?: number;
}

export interface SalaryRecord {
  id: string;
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
}

export interface FinanceEntry {
  id: string;
  type: "Income" | "Expense";
  category: string;
  title: string;
  amount: number;
  date: string;
  recordedBy: string;
  note?: string;
}

export interface ExamSeatPlan {
  id: string;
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
}

export interface AcademicCalendarEvent {
  id: string;
  title: string;
  eventType: "Holiday" | "Academic Event" | "Exam Window";
  startDate: string;
  endDate?: string;
  department?: string;
  classSection?: string;
  description?: string;
}

export interface RoutineSlot {
  id: string;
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

export interface ExamScheduleItem {
  id: string;
  examName: ExamType | string;
  category?: "class-exam" | "main-exam";
  subject: string;
  topic?: string;
  totalMarks?: number;
  classSection: string;
  room: string;
  date: string;
  isoDate: string;
  time: string;
  invigilator?: string;
  createdById?: string;
  createdByName?: string;
  createdByRole?: UserRole;
}

export interface StudyMaterial {
  id: string;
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
}

export interface StudentMarkEntry {
  id: string;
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

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  studentId: string;
  studentName: string;
  roll: string;
  fileName: string;
  submissionType?: "file" | "link" | "text";
  submissionUrl?: string;
  notes?: string;
  fileSizeLabel?: string;
  submittedAt: string;
  marks?: number;
  feedback?: string;
}

export interface Assignment {
  id: string;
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
}

export interface Notice {
  id: string;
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
}

export interface NotificationItem {
  id: string;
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
  createdAtMs?: number;
  read: boolean;
}

export interface InstitutionSettings {
  institutionName: string;
  shortName: string;
  academicSession: string;
  eiin: string;
  gradingScale: string;
  address: string;
}

export interface SubjectScoreInput {
  theory: number;
  practical: number;
  mcq: number;
  theoryMax?: number;
  practicalMax?: number;
  mcqMax?: number;
  isFourthSubject?: boolean;
}

export class GpaCalculator {
  static findSubjectConfig(
    departments: Department[],
    subjectName: string,
    departmentName?: string
  ): SubjectItem {
    const clean = subjectName.trim().toLowerCase();
    const scopedDepts = departmentName
      ? [
          ...departments.filter((d) => d.name.toLowerCase() === departmentName.toLowerCase()),
          ...departments.filter((d) => d.name.toLowerCase() !== departmentName.toLowerCase()),
        ]
      : departments;

    for (const dept of scopedDepts) {
      const found = dept.subjects.find((s) => s.name.toLowerCase() === clean);
      if (found) return found;
    }

    return {
      id: "sub-fallback",
      code: "—",
      name: subjectName,
      gpaWeight: 1.0,
      theoryMax: 70,
      practicalMax: 0,
      mcqMax: 30,
      isFourthSubject: false,
    };
  }

  static minPassForMax(maxMarks: number): number {
    if (maxMarks <= 0) return 0;
    return Math.round(maxMarks / 3);
  }

  static checkComponentPass(input: SubjectScoreInput): {
    passedAll: boolean;
    failedComponents: string[];
  } {
    const failedComponents: string[] = [];
    const tMax = input.theoryMax ?? 100;
    const pMax = input.practicalMax ?? 0;
    const mMax = input.mcqMax ?? 0;

    if (tMax > 0 && input.theory < this.minPassForMax(tMax)) {
      failedComponents.push(`CQ/Written (<${this.minPassForMax(tMax)})`);
    }
    if (pMax > 0 && input.practical < this.minPassForMax(pMax)) {
      failedComponents.push(`Practical (<${this.minPassForMax(pMax)})`);
    }
    if (mMax > 0 && input.mcq < this.minPassForMax(mMax)) {
      failedComponents.push(`MCQ (<${this.minPassForMax(mMax)})`);
    }
    return { passedAll: failedComponents.length === 0, failedComponents };
  }

  static getGradeAndPoint(
    totalMarks: number,
    componentInput?: SubjectScoreInput
  ): { grade: string; gpa: number; isPass: boolean; failedComponents: string[] } {
    if (componentInput) {
      const check = this.checkComponentPass(componentInput);
      if (!check.passedAll) {
        return { grade: "F", gpa: 0.0, isPass: false, failedComponents: check.failedComponents };
      }
    }
    if (totalMarks >= 80) return { grade: "A+", gpa: 5.0, isPass: true, failedComponents: [] };
    if (totalMarks >= 70) return { grade: "A", gpa: 4.0, isPass: true, failedComponents: [] };
    if (totalMarks >= 60) return { grade: "A-", gpa: 3.5, isPass: true, failedComponents: [] };
    if (totalMarks >= 50) return { grade: "B", gpa: 3.0, isPass: true, failedComponents: [] };
    if (totalMarks >= 40) return { grade: "C", gpa: 2.0, isPass: true, failedComponents: [] };
    if (totalMarks >= 33) return { grade: "D", gpa: 1.0, isPass: true, failedComponents: [] };
    return { grade: "F", gpa: 0.0, isPass: false, failedComponents: [] };
  }

  static pointToGrade(gpa: number): string {
    if (gpa >= 5.0) return "A+";
    if (gpa >= 4.0) return "A";
    if (gpa >= 3.5) return "A-";
    if (gpa >= 3.0) return "B";
    if (gpa >= 2.0) return "C";
    if (gpa >= 1.0) return "D";
    return "F";
  }

  static calculateTermGpa(
    items: Array<number | SubjectScoreInput>
  ): { gpa: number; gpaWithoutFourth: number; grade: string; bonusPoints: number } {
    if (items.length === 0) {
      return { gpa: 0, gpaWithoutFourth: 0, grade: "N/A", bonusPoints: 0 };
    }

    const normalized = items.map((item) => {
      if (typeof item === "number") {
        return { ...this.getGradeAndPoint(item), isFourth: false };
      }
      const total = item.theory + item.practical + item.mcq;
      return {
        ...this.getGradeAndPoint(total, item),
        isFourth: Boolean(item.isFourthSubject),
      };
    });

    const compulsory = normalized.filter((x) => !x.isFourth);
    const fourth = normalized.find((x) => x.isFourth);

    const activeCompulsory = compulsory.length > 0 ? compulsory : normalized;
    if (activeCompulsory.some((r) => !r.isPass)) {
      return { gpa: 0.0, gpaWithoutFourth: 0.0, grade: "F", bonusPoints: 0 };
    }

    const baseSum = activeCompulsory.reduce((sum, r) => sum + r.gpa, 0);
    const baseAvg = Math.round((baseSum / activeCompulsory.length) * 100) / 100;
    const bonusPoints = fourth && fourth.isPass ? Math.max(0, fourth.gpa - 2.0) : 0;
    const finalGpa = Math.min(
      5.0,
      Math.round(((baseSum + bonusPoints) / activeCompulsory.length) * 100) / 100
    );

    return {
      gpa: finalGpa,
      gpaWithoutFourth: baseAvg,
      grade: this.pointToGrade(finalGpa),
      bonusPoints: Math.round(bonusPoints * 100) / 100,
    };
  }

  static getAttendanceStanding(percentage: number): {
    label: "Regular" | "Low Attendance" | "Critical Shortage";
    tone: "green" | "gold" | "red";
  } {
    if (percentage >= 75) return { label: "Regular", tone: "green" };
    if (percentage >= 60) return { label: "Low Attendance", tone: "gold" };
    return { label: "Critical Shortage", tone: "red" };
  }

  static sortMeritList(applicants: AdmissionApplicant[]): AdmissionApplicant[] {
    return [...applicants].sort((a, b) => {
      if (b.sscGpa !== a.sscGpa) return b.sscGpa - a.sscGpa;
      return b.scienceMathMarks - a.scienceMathMarks;
    });
  }
}
