/**
 * Sole Super Admin CLI Provisioning Script (MongoDB + Bootstrap Sync)
 *
 * Usage from terminal:
 *   node --env-file=.env backend/scripts/makeAdmin.js habibcse315@gmail.com
 *   node --env-file=.env backend/scripts/makeAdmin.js habibcse315@gmail.com MyStrongPassword@2026
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const cliEmail = process.argv[2]?.trim().toLowerCase();
const cliPassword = process.argv[3]?.trim();

const email = cliEmail || process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
const password = cliPassword || process.env.SUPER_ADMIN_PASSWORD?.trim();
const fullName = process.env.SUPER_ADMIN_NAME?.trim() || "Chief Registrar";
const phone = process.env.SUPER_ADMIN_PHONE?.trim() || "01710-000014";
const accessCode = (process.env.SUPER_ADMIN_ACCESS_CODE?.trim() || "DIC-2026").toUpperCase();

if (!email || !email.includes("@")) {
  console.error("\nError: Provide a valid Super Admin email.");
  console.error("Example: node --env-file=.env backend/scripts/makeAdmin.js habibcse315@gmail.com MyPass@2026\n");
  process.exit(1);
}

if (!password || password === "SET_STRONG_SUPER_ADMIN_PASSWORD" || password.length < 6) {
  console.error(
    "\nError: Set a valid password (6+ chars) via SUPER_ADMIN_PASSWORD in .env or as the 2nd CLI argument."
  );
  console.error(
    "Example: node --env-file=.env backend/scripts/makeAdmin.js habibcse315@gmail.com MyPass@2026\n"
  );
  process.exit(1);
}

const todayIso = new Date().toISOString().slice(0, 10);
const bootstrapTarget = path.resolve(__dirname, "../../frontend/src/data/superAdminBootstrap.ts");

const config = {
  adminId: "adm-2026-001",
  fullName,
  email,
  phone,
  employeeId: "EMP-2026-001",
  password,
  accessCode,
  provisionedVia: "CLI Script",
  provisionedAt: todayIso,
};

const fileContent = `export interface SuperAdminBootstrapConfig {
  adminId: string;
  fullName: string;
  email: string;
  phone: string;
  employeeId: string;
  password: string;
  accessCode: string;
  provisionedVia: "CLI Script" | "Environment Default";
  provisionedAt: string;
}

/**
 * Single CLI-Provisioned Super Admin Configuration.
 * Update via:
 *   node --env-file=.env backend/scripts/makeAdmin.js ${email}
 */
export const SUPER_ADMIN_BOOTSTRAP: SuperAdminBootstrapConfig = ${JSON.stringify(
  config,
  null,
  2
)};

export const SUPER_ADMIN_BOOTSTRAP_LIST: SuperAdminBootstrapConfig[] = [
  SUPER_ADMIN_BOOTSTRAP,
];
`;

if (fs.existsSync(path.dirname(bootstrapTarget))) {
  fs.writeFileSync(bootstrapTarget, fileContent, "utf8");
}

// Sync directly into MongoDB if MONGODB_URI is configured
const rawUri = process.env.MONGODB_URI?.trim();
const isRealMongoUri =
  Boolean(rawUri) &&
  rawUri !== "MY_MONGODB_URI" &&
  !rawUri.includes("<username>") &&
  !rawUri.includes("<password>");

let mongoSynced = false;
if (isRealMongoUri && rawUri) {
  try {
    const dbName = process.env.MONGODB_DB_NAME?.trim() || "college_cms";
    await mongoose.connect(rawUri, { dbName, serverSelectionTimeoutMS: 5000 });
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(password, salt, 64).toString("hex");
    await mongoose.connection.collection("admins").updateOne(
      { _id: "adm-super" },
      {
        $set: {
          fullName,
          email,
          phone,
          passwordHash: `${salt}:${hash}`,
          customPasswordSet: true,
          approvedBy: "CLI Script",
        },
      }
    );
    await mongoose.disconnect();
    mongoSynced = true;
  } catch (err) {
    console.warn("[Warning] Could not connect directly to MONGODB_URI:", err instanceof Error ? err.message : err);
  }
}

console.log("\nSuper Admin provisioned successfully:");
console.log(`  Email     : ${config.email}`);
console.log(`  Admin ID  : ${config.adminId}`);
console.log(`  Scope     : Full System (13/13 tools)`);
console.log(`  MongoDB   : ${mongoSynced ? "Updated live collection" : "Will auto-sync on server boot"}`);
console.log(`  Synced To : ${bootstrapTarget}\n`);
