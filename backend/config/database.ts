/**
 * MongoDB Connection, Embedded Sandbox Fallback & Initial Data Seeding
 * Uses external MONGODB_URI (e.g., MongoDB Atlas) when configured, or falls back to local Embedded MongoDB.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { INITIAL_CMS_STATE } from "../../frontend/src/data/seedData";
import { SUPER_ADMIN_BOOTSTRAP_LIST } from "../../frontend/src/data/superAdminBootstrap";
import {
  ALL_ADMIN_PERMISSIONS,
  ALL_STUDENT_PERMISSIONS,
  DEPARTMENT_PERMISSION_PRESETS,
  type AdminDepartment,
} from "../../frontend/src/types/cms";
import { hashPassword } from "../utils/crypto";
import { AdminModel } from "../modules/adminGovernance/admin.model";
import { AdminInviteModel } from "../modules/adminGovernance/adminInvite.model";
import { AdminRequestModel } from "../modules/adminGovernance/adminRequest.model";
import {
  ApplicantModel,
  ClassSectionModel,
  DepartmentModel,
  StudentModel,
  TeacherModel,
} from "../modules/academic/academic.model";
import {
  AcademicCalendarEventModel,
  AssignmentModel,
  AttendanceCondonationModel,
  AttendanceLockModel,
  AttendanceRecordModel,
  DueItemModel,
  ExamScheduleModel,
  ExamSeatPlanModel,
  FeeHeadModel,
  FeePaymentModel,
  FinanceEntryModel,
  NoticeModel,
  RoutineSlotModel,
  SalaryRecordModel,
  StudentMarkModel,
  StudyMaterialModel,
} from "../modules/operations/operations.model";
import {
  AuditLogModel,
  InstitutionSettingsModel,
  NotificationModel,
} from "../modules/settings/settings.model";

let memoryServer: MongoMemoryServer | null = null;
let activePersistentDbDir: string | null = null;
let tempMongoDir: string | null = null;
let connectionPromise: Promise<typeof mongoose> | null = null;
let disconnectPromise: Promise<void> | null = null;

const CLEAN_SHUTDOWN_MARKER = ".clean-shutdown";

function resolveBackendDir(): string {
  const cwdBackend = path.resolve(process.cwd(), "backend");
  if (fs.existsSync(cwdBackend)) return cwdBackend;
  return process.cwd();
}

// Reads external MONGODB_URI; returns null when placeholder or unset so sandbox fallback kicks in
function getConfiguredMongoUri(): string | null {
  const raw = process.env.MONGODB_URI?.trim();
  if (!raw || raw === "MY_MONGODB_URI" || raw.includes("<username>") || raw.includes("<password>")) {
    return null;
  }
  return raw;
}

function readLiveMongodPid(dbDir: string): number | null {
  const lockPath = path.join(dbDir, "mongod.lock");
  if (!fs.existsSync(lockPath)) return null;
  const raw = fs.readFileSync(lockPath, "utf8").trim();
  if (!raw) return null;
  const pid = Number.parseInt(raw, 10);
  if (!Number.isInteger(pid) || pid <= 1) return null;

  try {
    process.kill(pid, 0);
  } catch {
    return null;
  }

  const procCmdline = `/proc/${pid}/cmdline`;
  if (fs.existsSync(procCmdline)) {
    try {
      const cmd = fs.readFileSync(procCmdline, "utf8");
      if (!cmd.includes("mongod")) return null;
    } catch {
      return null;
    }
  }
  return pid;
}

function isDbDirCleanForReuse(dbDir: string): boolean {
  if (!fs.existsSync(dbDir)) return true;
  const entries = fs.readdirSync(dbDir);
  if (entries.length === 0) return true;

  const hasMarker = fs.existsSync(path.join(dbDir, CLEAN_SHUTDOWN_MARKER));
  const hasJournal = fs.existsSync(path.join(dbDir, "journal"));
  const hasTurtle = fs.existsSync(path.join(dbDir, "WiredTiger.turtle"));
  const hasWiredTiger = fs.existsSync(path.join(dbDir, "WiredTiger.wt"));
  const lockPath = path.join(dbDir, "mongod.lock");
  const lockSize = fs.existsSync(lockPath) ? fs.statSync(lockPath).size : 0;

  return hasMarker && hasJournal && hasTurtle && hasWiredTiger && lockSize === 0;
}

async function waitForLockRelease(dbDir: string, maxWaitMs = 2000): Promise<number | null> {
  const deadline = Date.now() + maxWaitMs;
  let livePid = readLiveMongodPid(dbDir);
  while (livePid !== null && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    livePid = readLiveMongodPid(dbDir);
  }
  return livePid;
}

async function startTempFallbackMongo(): Promise<{ uri: string; mode: string }> {
  activePersistentDbDir = null;
  tempMongoDir = fs.mkdtempSync(path.join(os.tmpdir(), "scms-mongo-"));
  try {
    memoryServer = await MongoMemoryServer.create({
      instance: { dbPath: tempMongoDir, storageEngine: "wiredTiger" },
    });
  } catch {
    memoryServer = await MongoMemoryServer.create();
  }
  return { uri: memoryServer.getUri(), mode: "Embedded MongoDB (Isolated Temp)" };
}

async function startEmbeddedMongo(): Promise<{ uri: string; mode: string }> {
  const dbDir = path.resolve(resolveBackendDir(), "database/mongo-data");
  fs.mkdirSync(dbDir, { recursive: true });

  const livePid = await waitForLockRelease(dbDir, 2000);
  if (livePid !== null) {
    return startTempFallbackMongo();
  }

  if (!isDbDirCleanForReuse(dbDir)) {
    fs.rmSync(dbDir, { recursive: true, force: true });
    fs.mkdirSync(dbDir, { recursive: true });
  } else {
    const markerPath = path.join(dbDir, CLEAN_SHUTDOWN_MARKER);
    if (fs.existsSync(markerPath)) {
      fs.rmSync(markerPath, { force: true });
    }
  }

  try {
    activePersistentDbDir = dbDir;
    memoryServer = await MongoMemoryServer.create({
      instance: { dbPath: dbDir, storageEngine: "wiredTiger" },
    });
    return { uri: memoryServer.getUri(), mode: `Embedded MongoDB (WiredTiger: ${dbDir})` };
  } catch (firstErr) {
    const msg = firstErr instanceof Error ? firstErr.message : String(firstErr);
    if (!msg.includes("DBPathInUse")) {
      try {
        fs.rmSync(dbDir, { recursive: true, force: true });
        fs.mkdirSync(dbDir, { recursive: true });
        memoryServer = await MongoMemoryServer.create({
          instance: { dbPath: dbDir, storageEngine: "wiredTiger" },
        });
        return { uri: memoryServer.getUri(), mode: `Embedded MongoDB (Recovered: ${dbDir})` };
      } catch {
        // Fall through to ephemeral temp directory
      }
    }

    return startTempFallbackMongo();
  }
}

// ─── PUBLIC DATABASE LIFECYCLE ──────────────────────────────────────────────
export async function connectDatabase(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) return mongoose;
  if (connectionPromise) return connectionPromise;

  connectionPromise = (async () => {
    let uri = getConfiguredMongoUri();
    let mode = "External MongoDB / Atlas";

    if (!uri) {
      const embedded = await startEmbeddedMongo();
      uri = embedded.uri;
      mode = embedded.mode;
    }

    const dbName = process.env.MONGODB_DB_NAME?.trim() || "college_cms";
    await mongoose.connect(uri, { dbName });
    console.log(`[MongoDB] Connected via Mongoose (${mode}, db: ${dbName})`);

    // Drop legacy unique index on Admin.email so optional-email staff created with Short Login ID work seamlessly
    await AdminModel.collection.dropIndex("email_1").catch(() => {});

    await ensureSeeded();
    await syncBootstrapSuperAdmin();
    await normalizeLegacyData();
    return mongoose;
  })();

  try {
    return await connectionPromise;
  } catch (err) {
    connectionPromise = null;
    throw err;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (disconnectPromise) return disconnectPromise;

  disconnectPromise = (async () => {
    try {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
      if (memoryServer) {
        await memoryServer.stop();
        memoryServer = null;
      }
      if (
        activePersistentDbDir &&
        fs.existsSync(activePersistentDbDir) &&
        readLiveMongodPid(activePersistentDbDir) === null
      ) {
        fs.writeFileSync(
          path.join(activePersistentDbDir, CLEAN_SHUTDOWN_MARKER),
          new Date().toISOString(),
          "utf8"
        );
      }
      if (tempMongoDir) {
        fs.rmSync(tempMongoDir, { recursive: true, force: true });
        tempMongoDir = null;
      }
    } finally {
      activePersistentDbDir = null;
      connectionPromise = null;
      disconnectPromise = null;
    }
  })();

  return disconnectPromise;
}

function resolveEnvSuperAdminPassword(): string | null {
  const envPass = process.env.SUPER_ADMIN_PASSWORD?.trim();
  if (!envPass || envPass === "SET_STRONG_SUPER_ADMIN_PASSWORD" || envPass.length < 6) {
    return null;
  }
  return envPass;
}

// ─── BOOTSTRAP SUPER ADMIN SYNC ─────────────────────────────────────────────
export async function syncBootstrapSuperAdmin(): Promise<void> {
  const envEmail = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const envName = process.env.SUPER_ADMIN_NAME?.trim();
  const envPhone = process.env.SUPER_ADMIN_PHONE?.trim();
  const envPass = resolveEnvSuperAdminPassword();

  const hasExternalMongo = Boolean(getConfiguredMongoUri());

  for (let i = 0; i < SUPER_ADMIN_BOOTSTRAP_LIST.length; i++) {
    const sa = SUPER_ADMIN_BOOTSTRAP_LIST[i];
    const targetId = i === 0 ? "adm-super" : `adm-super-${i + 1}`;
    const preferCliInSandbox = !hasExternalMongo && sa.provisionedVia === "CLI Script";
    const email = i === 0 && envEmail && envEmail.includes("@") ? envEmail : sa.email.toLowerCase();
    const fullName = i === 0 && envName ? envName : sa.fullName;
    const phone = i === 0 && envPhone ? envPhone : sa.phone;
    const rawPass = i === 0 && envPass && !preferCliInSandbox ? envPass : sa.password;

    const existing = await AdminModel.findById(targetId).lean();
    if (!existing) {
      await AdminModel.create({
        _id: targetId,
        adminId: sa.adminId,
        fullName,
        email,
        phone,
        designation: i === 0 ? "Primary Super Admin" : "Co-Super Admin",
        isSuperAdmin: true,
        department: "Super Admin",
        permissions: [...ALL_ADMIN_PERMISSIONS],
        status: "Active",
        employeeId: sa.employeeId,
        passwordHash: hashPassword(rawPass),
        customPasswordSet: false,
        createdAt: sa.provisionedAt,
        approvedBy: sa.provisionedVia,
      });
    } else if (
      !existing.customPasswordSet ||
      (i === 0 && envPass && !preferCliInSandbox) ||
      (preferCliInSandbox && existing.approvedBy !== "CLI Script")
    ) {
      await AdminModel.updateOne(
        { _id: targetId },
        {
          $set: {
            fullName,
            email,
            phone,
            passwordHash: hashPassword(rawPass),
            approvedBy: sa.provisionedVia,
          },
        }
      );
    }
  }
}

// ─── INITIAL SEEDING & DEMO RESET ───────────────────────────────────────────
export async function ensureSeeded(): Promise<void> {
  const [settingsCount, adminCount, teacherCount, studentCount] = await Promise.all([
    InstitutionSettingsModel.countDocuments(),
    AdminModel.countDocuments(),
    TeacherModel.countDocuments(),
    StudentModel.countDocuments(),
  ]);

  if (settingsCount === 0 && adminCount === 0 && teacherCount === 0 && studentCount === 0) {
    await seedDatabase();
    return;
  }

  if (settingsCount === 0 || adminCount === 0 || teacherCount === 0 || studentCount === 0) {
    await resetDatabaseToSeed();
  }
}

export async function resetDatabaseToSeed(): Promise<void> {
  await Promise.all([
    NotificationModel.deleteMany({}),
    NoticeModel.deleteMany({}),
    AcademicCalendarEventModel.deleteMany({}),
    StudyMaterialModel.deleteMany({}),
    AssignmentModel.deleteMany({}),
    StudentMarkModel.deleteMany({}),
    ExamSeatPlanModel.deleteMany({}),
    ExamScheduleModel.deleteMany({}),
    RoutineSlotModel.deleteMany({}),
    FinanceEntryModel.deleteMany({}),
    SalaryRecordModel.deleteMany({}),
    FeePaymentModel.deleteMany({}),
    DueItemModel.deleteMany({}),
    FeeHeadModel.deleteMany({}),
    AttendanceCondonationModel.deleteMany({}),
    AttendanceLockModel.deleteMany({}),
    AttendanceRecordModel.deleteMany({}),
    ApplicantModel.deleteMany({}),
    StudentModel.deleteMany({}),
    TeacherModel.deleteMany({}),
    ClassSectionModel.deleteMany({}),
    DepartmentModel.deleteMany({}),
    AuditLogModel.deleteMany({}),
    AdminRequestModel.deleteMany({}),
    AdminInviteModel.deleteMany({}),
    AdminModel.deleteMany({}),
    InstitutionSettingsModel.deleteMany({}),
  ]);
  await seedDatabase();
  await syncBootstrapSuperAdmin();
}

async function normalizeLegacyData(): Promise<void> {
  // 1. Rename legacy "Examination Cell" department references to "Exam Control"
  await Promise.all([
    AdminModel.updateMany({ department: "Examination Cell" } as never, { $set: { department: "Exam Control" } }),
    AdminInviteModel.updateMany({ department: "Examination Cell" } as never, { $set: { department: "Exam Control" } }),
    AdminRequestModel.updateMany(
      { requestedDepartment: "Examination Cell" } as never,
      { $set: { requestedDepartment: "Exam Control" } }
    ),
    AdminRequestModel.updateMany(
      { assignedDepartment: "Examination Cell" } as never,
      { $set: { assignedDepartment: "Exam Control" } }
    ),
    // 2. Purge all legacy system-event notifications so ONLY Notice Board & Teacher Assignment notifications remain
    NotificationModel.deleteMany({
      $or: [
        { category: { $nin: ["notice", "assignment"] } },
        {
          category: "notice",
          title: {
            $in: [
              "New student admitted",
              "Academic promotion / section transfer",
              "New admission application",
              "Admission confirmed & Student ID generated",
            ],
          },
        },
        { category: "notice", title: { $regex: /^Attendance Alert/i } },
        { category: "assignment", targetRoles: { $in: ["admin", "teacher"] } },
      ],
    }),
    // 2b. Strip removed "notices" permission from all existing Teacher & Student documents
    TeacherModel.updateMany({}, { $pull: { portalPermissions: "notices" } }),
    StudentModel.updateMany({}, { $pull: { portalPermissions: "notices" } }),
    AcademicCalendarEventModel.updateMany(
      { eventType: "Syllabus Milestone" } as never,
      { $set: { eventType: "Academic Event" } }
    ),
    ExamScheduleModel.updateMany(
      { examName: { $in: ["Unit Test", "Weekly Quiz", "Monthly Test", "Tutorial Test"] } },
      { $set: { examName: "Class Test (CT)", category: "class-exam" } }
    ),
    ExamScheduleModel.updateMany(
      { _id: "ex-2", examName: "Class Test (CT)" },
      { $set: { examName: "Viva / Oral Exam", topic: "Qualitative Chemistry & Oral Viva", totalMarks: 25 } }
    ),
    ExamScheduleModel.updateMany(
      { examName: "Practical" },
      { $set: { examName: "Practical Exam", category: "main-exam" } }
    ),
    ExamScheduleModel.updateMany(
      { examName: "Model Test Exam" },
      { $set: { examName: "Pre-Test Exam", category: "main-exam" } }
    ),
    ExamScheduleModel.updateMany(
      { examName: { $in: ["Half-Yearly Exam", "1st Term Exam", "2nd Term Exam"] } },
      { $set: { examName: "Mid-term Exam", category: "main-exam" } }
    ),
    StudentMarkModel.updateMany(
      { examName: "Model Test Exam" },
      { $set: { examName: "Pre-Test Exam" } }
    ),
    StudentMarkModel.updateMany(
      { examName: { $in: ["Half-Yearly Exam", "1st Term Exam", "2nd Term Exam"] } },
      { $set: { examName: "Mid-term Exam" } }
    ),
    StudentMarkModel.updateMany(
      { examName: { $in: ["Unit Test", "Weekly Quiz", "Monthly Test", "Tutorial Test"] } },
      { $set: { examName: "Class Test (CT)" } }
    ),
  ]);

  // 3. Seed study materials if collection is empty on existing persistent DBs
  const matCount = await StudyMaterialModel.countDocuments();
  if (matCount === 0 && INITIAL_CMS_STATE.studyMaterials.length > 0) {
    const now = Date.now();
    await StudyMaterialModel.insertMany(
      INITIAL_CMS_STATE.studyMaterials.map((m, idx) => ({
        _id: m.id,
        title: m.title,
        subject: m.subject,
        classSection: m.classSection,
        teacherId: m.teacherId,
        teacherName: m.teacherName,
        materialType: m.materialType,
        topic: m.topic,
        resourceUrl: m.resourceUrl || "",
        description: m.description,
        createdAt: m.createdAt,
        createdAtMs: now - idx * 1000,
      }))
    );
  }

  // 4. Grant new "materials" and "analytics" permissions to existing full-access teachers & migrate legacy TCH- codes to TEA-
  const legacyFullPerms = ["dashboard", "classes", "attendance", "marks", "assignments", "routine", "profile"];
  const teachers = await TeacherModel.find({}).lean();
  for (const t of teachers) {
    const updateSet: Record<string, unknown> = {};
    const perms = Array.isArray(t.portalPermissions) ? t.portalPermissions : [];
    const hasAllLegacy = legacyFullPerms.every((p) => perms.includes(p as never));
    if (hasAllLegacy && (!perms.includes("materials") || !perms.includes("analytics"))) {
      updateSet.portalPermissions = Array.from(new Set([...perms, "materials", "analytics"]));
    }
    if (/^TCH-/i.test(t.teacherCode || "")) {
      const nextCode = `TEA-${t.teacherCode.slice(4)}`.toUpperCase();
      const collision = await TeacherModel.findOne({ _id: { $ne: t._id }, teacherCode: nextCode }).lean();
      if (!collision) {
        updateSet.teacherCode = nextCode;
      }
    }
    if (Object.keys(updateSet).length > 0) {
      await TeacherModel.updateOne({ _id: t._id }, { $set: updateSet });
    }
  }

  // 5. Backfill assigned teachers & rooms onto existing seeded routine slots if missing
  for (const seedRt of INITIAL_CMS_STATE.routineSlots) {
    if (seedRt.teacherId) {
      await RoutineSlotModel.updateOne(
        { _id: seedRt.id, $or: [{ teacherId: { $exists: false } }, { teacherId: "" }] },
        { $set: { teacherId: seedRt.teacherId, teacherName: seedRt.teacherName || "" } }
      );
    }
    if (seedRt.room) {
      await RoutineSlotModel.updateOne(
        { _id: seedRt.id, $or: [{ room: { $exists: false } }, { room: "" }] },
        { $set: { room: seedRt.room } }
      );
    }
  }

  // 5b. Backfill default portalPermissions on existing students missing the field
  await StudentModel.updateMany(
    { portalPermissions: { $exists: false } },
    { $set: { portalPermissions: [...ALL_STUDENT_PERMISSIONS] } }
  );

  // 6. Backfill department onto existing class sections if missing
  const existingClasses = await ClassSectionModel.find({
    $or: [{ department: { $exists: false } }, { department: "" }],
  }).lean();
  for (const cls of existingClasses) {
    const seedCls = INITIAL_CMS_STATE.classes.find((c) => c.id === cls._id);
    let resolvedDept = seedCls?.department;
    if (!resolvedDept && cls.classTeacherId) {
      const clsTeacher = teachers.find((t) => t._id === cls.classTeacherId);
      resolvedDept = clsTeacher?.department;
    }
    await ClassSectionModel.updateOne(
      { _id: cls._id },
      { $set: { department: resolvedDept || "Science" } }
    );
  }

  // 7. Enforce strict role-based permissions on existing department admins & seed missing office collections
  const deptAdmins = await AdminModel.find({ isSuperAdmin: false }).lean();
  for (const adm of deptAdmins) {
    const deptKey = adm.department as AdminDepartment;
    const preset = DEPARTMENT_PERMISSION_PRESETS[deptKey];
    if (!preset) continue;
    const currentPerms = Array.isArray(adm.permissions) ? adm.permissions : [];
    const allowedSet = new Set(preset);
    const cleaned = currentPerms.filter((p) => allowedSet.has(p as never));
    const ensured = Array.from(
      new Set([
        ...cleaned,
        ...preset.filter((p) =>
          [
            "dashboard",
            "notices",
            "profile",
            "admissions",
            "accounts_finance",
            "exam_seat_plan",
            "academic_reports",
            "results",
          ].includes(p)
        ),
      ])
    );
    const finalPerms = ensured.length <= 3 ? [...preset] : ensured;
    if (
      finalPerms.length !== currentPerms.length ||
      finalPerms.some((p, idx) => p !== currentPerms[idx])
    ) {
      await AdminModel.updateOne({ _id: adm._id }, { $set: { permissions: finalPerms } });
    }
  }

  // 8. Seed salaries, financeEntries, seatPlans, and calendarEvents if empty on existing persistent DBs
  const now = Date.now();
  const [salCount, finCount, spCount, calCount] = await Promise.all([
    SalaryRecordModel.countDocuments(),
    FinanceEntryModel.countDocuments(),
    ExamSeatPlanModel.countDocuments(),
    AcademicCalendarEventModel.countDocuments(),
  ]);

  if (salCount === 0 && INITIAL_CMS_STATE.salaries.length > 0) {
    await SalaryRecordModel.insertMany(
      INITIAL_CMS_STATE.salaries.map((sal, idx) => ({
        _id: sal.id,
        staffId: sal.staffId,
        staffName: sal.staffName,
        staffRole: sal.staffRole,
        designation: sal.designation,
        month: sal.month,
        baseSalary: sal.baseSalary,
        allowance: sal.allowance,
        deduction: sal.deduction,
        netSalary: sal.netSalary,
        status: sal.status,
        paidDate: sal.paidDate,
        paymentMethod: sal.paymentMethod,
        note: sal.note,
        createdAtMs: now - idx * 1000,
      }))
    );
  }

  if (finCount === 0 && INITIAL_CMS_STATE.financeEntries.length > 0) {
    await FinanceEntryModel.insertMany(
      INITIAL_CMS_STATE.financeEntries.map((fe, idx) => ({
        _id: fe.id,
        type: fe.type,
        category: fe.category,
        title: fe.title,
        amount: fe.amount,
        date: fe.date,
        recordedBy: fe.recordedBy,
        note: fe.note,
        createdAtMs: now - idx * 1000,
      }))
    );
  }

  if (spCount === 0 && INITIAL_CMS_STATE.seatPlans.length > 0) {
    await ExamSeatPlanModel.insertMany(
      INITIAL_CMS_STATE.seatPlans.map((sp, idx) => ({
        _id: sp.id,
        examName: sp.examName,
        examDate: sp.examDate,
        time: sp.time,
        room: sp.room,
        classSection: sp.classSection,
        rollFrom: sp.rollFrom,
        rollTo: sp.rollTo,
        seatCount: sp.seatCount,
        invigilatorId: sp.invigilatorId || "",
        invigilatorName: sp.invigilatorName,
        createdAtMs: now - idx * 1000,
      }))
    );
  }

  if (calCount === 0 && INITIAL_CMS_STATE.calendarEvents.length > 0) {
    await AcademicCalendarEventModel.insertMany(
      INITIAL_CMS_STATE.calendarEvents.map((ev, idx) => ({
        _id: ev.id,
        title: ev.title,
        eventType: ev.eventType,
        startDate: ev.startDate,
        endDate: ev.endDate || "",
        department: ev.department || "",
        classSection: ev.classSection || "",
        description: ev.description || "",
        createdAtMs: now - idx * 1000,
      }))
    );
  }

  // 9. Normalize legacy applicant statuses and missing document checklist on existing persistent DBs
  await Promise.all([
    ApplicantModel.updateMany({ status: "Pending" } as never, { $set: { status: "New" } }),
    ApplicantModel.updateMany({ status: "Admitted" } as never, { $set: { status: "Accepted" } }),
    ApplicantModel.updateMany({ status: "Waitlisted" } as never, { $set: { status: "Under Review" } }),
  ]);

  // 10. Backfill examDate & testTag on existing marks missing dates so Year/Month & History filters work consistently
  const undatedMarks = await StudentMarkModel.find({
    $or: [{ examDate: { $exists: false } }, { examDate: "" }],
  }).lean();
  if (undatedMarks.length > 0) {
    const schedules = await ExamScheduleModel.find({}).lean();
    const defaultDateByExam: Record<string, string> = {
      "HSC Board Exam": "2026-08-25",
      "Pre-Test Exam": "2026-08-18",
      "Mid-term Exam 2026": "2026-07-15",
      "Class Test (CT)": "2026-08-10",
      "Annual Exam (Final)": "2026-12-12",
      "Test Exam (Pre-Board)": "2026-12-15",
    };
    for (const mk of undatedMarks) {
      const matchedSchedule =
        schedules.find(
          (ex) =>
            ex.examName === mk.examName &&
            ex.classSection === mk.classSection &&
            ex.subject === mk.subject
        ) || schedules.find((ex) => ex.examName === mk.examName);
      const seedMark = INITIAL_CMS_STATE.marks.find((sm) => sm.id === mk._id);
      const fallbackYearMatch = mk.examName.match(/\b(20\d{2})\b/);
      const resolvedDate =
        seedMark?.examDate ||
        matchedSchedule?.isoDate ||
        defaultDateByExam[mk.examName] ||
        (fallbackYearMatch ? `${fallbackYearMatch[1]}-06-15` : "2026-08-10");
      await StudentMarkModel.updateOne(
        { _id: mk._id },
        {
          $set: {
            examDate: resolvedDate,
            testTag: seedMark?.testTag || mk.testTag || "",
          },
        }
      );
    }
  }
}

async function seedDatabase(): Promise<void> {
  const s = INITIAL_CMS_STATE;
  const now = Date.now();

  await InstitutionSettingsModel.create({
    _id: "singleton",
    institutionName: s.settings.institutionName,
    shortName: s.settings.shortName,
    academicSession: s.settings.academicSession,
    eiin: s.settings.eiin,
    gradingScale: s.settings.gradingScale,
    address: s.settings.address,
    emergencyLockdown: s.emergencyLockdown,
    requireOfficialEmail: s.requireOfficialEmail,
    attendancePolicyThreshold: s.attendancePolicyThreshold,
  });

  if (s.admins.length > 0) {
    await AdminModel.insertMany(
      s.admins.map((a) => ({
        _id: a.id,
        adminId: a.adminId,
        fullName: a.fullName,
        email: a.email.toLowerCase(),
        phone: a.phone,
        designation: a.designation,
        isSuperAdmin: a.isSuperAdmin,
        department: a.department,
        permissions: a.permissions,
        status: a.status,
        employeeId: a.employeeId,
        passwordHash: hashPassword(a.password),
        customPasswordSet: Boolean(a.customPasswordSet),
        createdAt: a.createdAt,
        approvedBy: a.approvedBy,
        inviteCodeUsed: a.inviteCodeUsed,
      }))
    );
  }

  if (s.adminInvites.length > 0) {
    await AdminInviteModel.insertMany(
      s.adminInvites.map((inv) => ({
        _id: inv.id,
        code: inv.code.toUpperCase(),
        boundEmail: inv.boundEmail?.toLowerCase(),
        designation: inv.designation,
        department: inv.department,
        createdBy: inv.createdBy,
        createdAt: inv.createdAt,
        expiresAt: inv.expiresAt,
        status: inv.status,
        usedByEmail: inv.usedByEmail,
        usedAt: inv.usedAt,
      }))
    );
  }

  if (s.adminRequests.length > 0) {
    await AdminRequestModel.insertMany(
      s.adminRequests.map((r, idx) => ({
        _id: r.id,
        fullName: r.fullName,
        email: r.email.toLowerCase(),
        phone: r.phone,
        employeeId: r.employeeId.toUpperCase(),
        designation: r.designation,
        requestedDepartment: r.requestedDepartment,
        assignedDepartment: r.assignedDepartment,
        passwordHash: hashPassword(r.password),
        registrationMode: r.registrationMode,
        inviteCodeProvided: r.inviteCodeProvided,
        status: r.status,
        requestedAt: r.requestedAt,
        reviewedBy: r.reviewedBy,
        reviewedAt: r.reviewedAt,
        rejectionReason: r.rejectionReason,
        createdAtMs: now - idx * 1000,
      }))
    );
  }

  if (s.auditLogs.length > 0) {
    await AuditLogModel.insertMany(
      s.auditLogs.map((log, idx) => ({
        _id: log.id,
        timestamp: log.timestamp,
        actorName: log.actorName,
        actorRole: log.actorRole,
        action: log.action,
        target: log.target,
        details: log.details,
        severity: log.severity,
        createdAtMs: now - idx * 1000,
      }))
    );
  }

  if (s.departments.length > 0) {
    await DepartmentModel.insertMany(
      s.departments.map((d) => ({
        _id: d.id,
        name: d.name,
        gpaScale: d.gpaScale,
        status: d.status,
        subjects: d.subjects,
      }))
    );
  }

  if (s.classes.length > 0) {
    await ClassSectionModel.insertMany(
      s.classes.map((c) => ({
        _id: c.id,
        department: c.department || "Science",
        className: c.className,
        shortClass: c.shortClass,
        section: c.section,
        room: c.room,
        classTeacherId: c.classTeacherId,
        classTeacherName: c.classTeacherName,
        capacity: c.capacity,
      }))
    );
  }

  if (s.teachers.length > 0) {
    await TeacherModel.insertMany(
      s.teachers.map((t) => ({
        _id: t.id,
        teacherCode: t.teacherCode,
        userId: t.userId.toLowerCase(),
        email: (t.email || "").toLowerCase(),
        passwordHash: hashPassword(t.password),
        fullName: t.fullName,
        phone: t.phone,
        department: t.department,
        subject: t.subject,
        accessLevel: t.accessLevel,
        assignedClasses: t.assignedClasses,
        portalPermissions: t.portalPermissions,
        cvSummary: t.cvSummary,
        qualification: t.qualification,
        specialization: t.specialization || "",
        experience: t.experience || "",
        officeHours: t.officeHours || "",
        officeRoom: t.officeRoom || "",
        joinedDate: t.joinedDate,
      }))
    );
  }

  if (s.students.length > 0) {
    await StudentModel.insertMany(
      s.students.map((st) => ({
        _id: st.id,
        userId: st.userId.toLowerCase(),
        email: (st.email || "").toLowerCase(),
        passwordHash: hashPassword(st.password),
        roll: st.roll,
        fullName: st.fullName,
        classSection: st.classSection,
        department: st.department,
        guardianContact: st.guardianContact,
        guardianName: st.guardianName,
        bloodGroup: st.bloodGroup,
        dob: st.dob,
        address: st.address,
        sscGpa: st.sscGpa,
        prevAcademicRecord: st.prevAcademicRecord,
        status: st.status,
        admissionDate: st.admissionDate,
        portalPermissions: st.portalPermissions || [...ALL_STUDENT_PERMISSIONS],
      }))
    );
  }

  if (s.applicants.length > 0) {
    await ApplicantModel.insertMany(
      s.applicants.map((a) => ({
        _id: a.id,
        name: a.name,
        sscRoll: a.sscRoll,
        department: a.department,
        sscGpa: a.sscGpa,
        scienceMathMarks: a.scienceMathMarks,
        board: a.board,
        status: a.status,
        phone: a.phone || "",
        guardianName: a.guardianName || "",
        guardianContact: a.guardianContact || "",
        documents: a.documents || {
          sscMarksheet: false,
          sscAdmitCard: false,
          testimonial: false,
          birthCertOrNid: false,
          photo: false,
        },
        verificationStatus: a.verificationStatus || "Unverified",
        verificationNote: a.verificationNote || "",
        assignedSection: a.assignedSection || "",
        generatedStudentId: a.generatedStudentId || "",
        generatedRoll: a.generatedRoll || "",
        appliedAt: a.appliedAt || "",
      }))
    );
  }

  if (s.attendanceRecords.length > 0) {
    await AttendanceRecordModel.insertMany(
      s.attendanceRecords.map((att) => ({
        _id: att.id,
        date: att.date,
        classSection: att.classSection,
        department: att.department,
        subject: att.subject,
        teacherId: att.teacherId,
        entries: att.entries,
      }))
    );
  }

  if (s.lockedAttendanceKeys.length > 0) {
    await AttendanceLockModel.insertMany(s.lockedAttendanceKeys.map((k) => ({ _id: k })));
  }

  if (s.feeHeads.length > 0) {
    await FeeHeadModel.insertMany(
      s.feeHeads.map((fh) => ({
        _id: fh.id,
        name: fh.name,
        appliesTo: fh.appliesTo,
        amount: fh.amount,
        frequency: fh.frequency,
      }))
    );
  }

  if (s.dues.length > 0) {
    await DueItemModel.insertMany(
      s.dues.map((d) => ({
        _id: d.id,
        studentId: d.studentId,
        studentName: d.studentName,
        roll: d.roll,
        feeHead: d.feeHead,
        category: d.category || "Fee",
        amount: d.amount,
        paidAmount: d.paidAmount,
        since: d.since,
      }))
    );
  }

  if (s.payments.length > 0) {
    await FeePaymentModel.insertMany(
      s.payments.map((p, idx) => ({
        _id: p.id,
        receiptNo: p.receiptNo,
        studentId: p.studentId,
        studentName: p.studentName,
        roll: p.roll,
        classSection: p.classSection,
        feeHead: p.feeHead,
        amount: p.amount,
        method: p.method,
        date: p.date,
        note: p.note,
        createdAtMs: p.createdAtMs ?? now - idx * 1000,
      }))
    );
  }

  if (s.salaries.length > 0) {
    await SalaryRecordModel.insertMany(
      s.salaries.map((sal, idx) => ({
        _id: sal.id,
        staffId: sal.staffId,
        staffName: sal.staffName,
        staffRole: sal.staffRole,
        designation: sal.designation,
        month: sal.month,
        baseSalary: sal.baseSalary,
        allowance: sal.allowance,
        deduction: sal.deduction,
        netSalary: sal.netSalary,
        status: sal.status,
        paidDate: sal.paidDate,
        paymentMethod: sal.paymentMethod,
        note: sal.note,
        createdAtMs: now - idx * 1000,
      }))
    );
  }

  if (s.financeEntries.length > 0) {
    await FinanceEntryModel.insertMany(
      s.financeEntries.map((fe, idx) => ({
        _id: fe.id,
        type: fe.type,
        category: fe.category,
        title: fe.title,
        amount: fe.amount,
        date: fe.date,
        recordedBy: fe.recordedBy,
        note: fe.note,
        createdAtMs: now - idx * 1000,
      }))
    );
  }

  if (s.routineSlots.length > 0) {
    await RoutineSlotModel.insertMany(
      s.routineSlots.map((rt) => ({
        _id: rt.id,
        classSection: rt.classSection,
        period: rt.period,
        time: rt.time,
        room: rt.room || "",
        teacherId: rt.teacherId || "",
        teacherName: rt.teacherName || "",
        sat: rt.sat,
        sun: rt.sun,
        mon: rt.mon,
        tue: rt.tue,
        wed: rt.wed,
        thu: rt.thu || "—",
      }))
    );
  }

  if (s.examSchedule.length > 0) {
    await ExamScheduleModel.insertMany(
      s.examSchedule.map((ex) => ({
        _id: ex.id,
        examName: ex.examName,
        category: ex.category || "class-exam",
        subject: ex.subject,
        classSection: ex.classSection,
        topic: ex.topic || "",
        totalMarks: ex.totalMarks,
        room: ex.room,
        date: ex.date,
        isoDate: ex.isoDate,
        time: ex.time,
        invigilator: ex.invigilator,
        createdById: ex.createdById,
        createdByName: ex.createdByName,
        createdByRole: ex.createdByRole,
      }))
    );
  }

  if (s.marks.length > 0) {
    await StudentMarkModel.insertMany(
      s.marks.map((mk) => ({
        _id: mk.id,
        examName: mk.examName,
        examDate: mk.examDate || "",
        testTag: mk.testTag || "",
        classSection: mk.classSection,
        subject: mk.subject,
        studentId: mk.studentId,
        roll: mk.roll,
        studentName: mk.studentName,
        theory: mk.theory,
        practical: mk.practical,
        mcq: mk.mcq,
        status: mk.status,
      }))
    );
  }

  if (s.assignments.length > 0) {
    await AssignmentModel.insertMany(
      s.assignments.map((a, idx) => ({
        _id: a.id,
        title: a.title,
        subject: a.subject,
        classSection: a.classSection,
        teacherId: a.teacherId,
        teacherName: a.teacherName,
        totalMarks: a.totalMarks,
        deadline: a.deadline,
        deadlineIso: a.deadlineIso,
        attachmentName: a.attachmentName,
        instructions: a.instructions,
        status: a.status,
        submissions: a.submissions,
        createdAtMs: now - idx * 1000,
      }))
    );
  }

  if (s.notices.length > 0) {
    await NoticeModel.insertMany(
      s.notices.map((n, idx) => ({
        _id: n.id,
        title: n.title,
        details: n.details,
        visibleTo: n.visibleTo,
        targetClass: n.targetClass,
        dateLabel: n.dateLabel,
        createdAt: n.createdAt,
        pinned: n.pinned,
        createdAtMs: now - idx * 1000,
      }))
    );
  }

  if (s.seatPlans.length > 0) {
    await ExamSeatPlanModel.insertMany(
      s.seatPlans.map((sp, idx) => ({
        _id: sp.id,
        examName: sp.examName,
        examDate: sp.examDate,
        time: sp.time,
        room: sp.room,
        classSection: sp.classSection,
        rollFrom: sp.rollFrom,
        rollTo: sp.rollTo,
        seatCount: sp.seatCount,
        invigilatorId: sp.invigilatorId || "",
        invigilatorName: sp.invigilatorName,
        createdAtMs: now - idx * 1000,
      }))
    );
  }

  if (s.studyMaterials.length > 0) {
    await StudyMaterialModel.insertMany(
      s.studyMaterials.map((m, idx) => ({
        _id: m.id,
        title: m.title,
        subject: m.subject,
        classSection: m.classSection,
        teacherId: m.teacherId,
        teacherName: m.teacherName,
        materialType: m.materialType,
        topic: m.topic,
        resourceUrl: m.resourceUrl || "",
        description: m.description,
        createdAt: m.createdAt,
        createdAtMs: now - idx * 1000,
      }))
    );
  }

  if (s.calendarEvents.length > 0) {
    await AcademicCalendarEventModel.insertMany(
      s.calendarEvents.map((ev, idx) => ({
        _id: ev.id,
        title: ev.title,
        eventType: ev.eventType,
        startDate: ev.startDate,
        endDate: ev.endDate || "",
        department: ev.department || "",
        classSection: ev.classSection || "",
        description: ev.description || "",
        createdAtMs: now - idx * 1000,
      }))
    );
  }

  if (s.notifications.length > 0) {
    await NotificationModel.insertMany(
      s.notifications.map((nf, idx) => ({
        _id: nf.id,
        title: nf.title,
        message: nf.message,
        category: nf.category,
        targetRoles: nf.targetRoles,
        timeLabel: nf.timeLabel,
        read: nf.read,
        createdAtMs: now - idx * 1000,
      }))
    );
  }
}
