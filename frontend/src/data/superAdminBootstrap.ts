export interface SuperAdminBootstrapConfig {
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
 *   node --env-file=.env backend/scripts/makeAdmin.js habibcse315@gmail.com
 */
export const SUPER_ADMIN_BOOTSTRAP: SuperAdminBootstrapConfig = {
  "adminId": "adm-2026-001",
  "fullName": "Chief Registrar",
  "email": "habibcse315@gmail.com",
  "phone": "01710-000014",
  "employeeId": "EMP-2026-001",
  "password": "admin123456",
  "accessCode": "DIC-2026",
  "provisionedVia": "CLI Script",
  "provisionedAt": "2026-11-27"
};

export const SUPER_ADMIN_BOOTSTRAP_LIST: SuperAdminBootstrapConfig[] = [
  SUPER_ADMIN_BOOTSTRAP,
];
