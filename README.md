# Smart College Management System · Daffodil International College

A full-stack, role-based **Smart College Management System** built with React, TypeScript, Express.js, MongoDB, and BetterAuth. It provides dedicated portals for **Super Admins**, **Department Admins**, **Teachers**, and **Students** to manage admissions, classes, attendance, exams, Bangladesh NCTB GPA 5.00 results, fees, payroll, routines, assignments, and notices from one unified workspace.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Portals & Key Features](#portals--key-features)
- [Security & Authentication](#security--authentication)
- [Project Structure](#project-structure)
- [Environment Setup](#environment-setup)
- [Getting Started & Scripts](#getting-started--scripts)

---

## Tech Stack

### Frontend & UI
- **React 19** — Component-based single-page application (SPA)
- **TypeScript** — Strong static typing across frontend and backend
- **Tailwind CSS v4** — Utility-first styling with custom Cream/Navy/Gold light mode and Dark mode
- **ShadCN UI** (`components.json`, `class-variance-authority`, `@radix-ui/react-dialog`, `@radix-ui/react-tooltip`, `@radix-ui/react-slot`) — Accessible dialogs, drawers, tooltips, badges, and button variants
- **Hero UI** (`@heroui/react`, `@heroui/styles`) — Tailwind v4 component styles and loading spinner primitives
- **Motion (`motion`) & Lucide Icons (`lucide-react`)** — Smooth transitions and crisp UI icons
- **jsPDF** — Direct client-side PDF export for marksheets, consolidated reports, routines, and fee receipts

### Backend & Architecture
- **Node.js & Express.js** — Modular REST API server (`backend/server.ts`)
- **Modular Pattern** — Domain-separated backend modules (`auth`, `adminGovernance`, `academic`, `operations`, `settings`)

### Database & ODM
- **MongoDB** — Primary persistent database (supports external MongoDB / Atlas via `MONGODB_URI`)
- **Mongoose ODM** — Typed schemas, validation, and data queries
- **Embedded MongoDB (`mongodb-memory-server`)** — Automatic zero-config local WiredTiger fallback when no external database URL is set

### Authentication & Security
- **BetterAuth (`better-auth` & `better-auth/react`)** — MongoDB-backed session management and Bearer authentication (`@better-auth/mongo-adapter`)
- **Role-Based Access Control (RBAC)** — Granular module permissions for Super Admins, Department Admins, Teachers, and Students
- **Node `scrypt` Password Hashing** — Per-user salted hashing with constant-time verification

### Tooling & Testing
- **Vite 6** — Fast frontend dev server and production bundler
- **esbuild & tsx** — Fast TypeScript execution and server bundling
- **Node Test Runner (`tsx --test`)** — Automated unit tests for GPA 5.00 logic, attendance thresholds, and crypto helpers

---

## Portals & Key Features

### 1. Super Admin & Department Admin Portal
- **Super Admin Command Center**:
  - Approve or reject Department Admin registration requests
  - Generate and revoke 1-time invite codes (with optional email binding and expiry)
  - Customize module-level permissions per Department Admin or reset to presets
  - Toggle **Emergency Lockdown** and `@college.edu` email enforcement
  - View system-wide audit logs and manage Co-Super Admins
- **Admissions Office**:
  - Manage SSC Merit Queue, verify applicant document checklists, and confirm admissions with automatic Roll & Student ID generation
- **Academic Office**:
  - Manage Departments, Subjects, Teacher allocations, Class Sections, Student promotions/transfers, and Attendance oversight (lock registers, grant exam clearance/condonation, send warnings)
  - Generate and export **Academic Office Consolidated Reports** (Print & PDF)
- **Exam Control**:
  - Schedule exams, build Exam Seat Plans & Invigilation duties, verify submitted marks, publish official results, and view/download GPA 5.00 Marksheets
- **Accounts & Finance**:
  - Configure fee heads, assign student dues/fines, collect payments with printable receipts, grant fee waivers, generate monthly staff payroll, and track income/expenses
- **Notice Board & Academic Calendar**:
  - Publish role-targeted notices and manage holiday/academic calendar events

### 2. Teacher Portal
- View assigned classes, routine slots, and upcoming exam invigilation room duties
- **Take & Edit Attendance**: Record daily Roll Call and view/edit overall attendance across Department, Class, Section, and Date in one unified screen
- **Marks Entry**: Enter CQ, MCQ, and Practical scores with automatic 1/3rd component pass checks and submit to Exam Control
- **Assignments & Study Materials**: Create assignments (with date filtering), grade student submissions, and share subject materials

### 3. Student Portal
- View live attendance percentage and exam eligibility standing
- Access published **Marksheets & Transcripts** (Bangladesh NCTB GPA 5.00 scale with 4th-subject bonus calculation)
- Check Fee Ledger, pending dues, and payment receipts
- Submit assignments, download study materials, and view class routines & exam seat plans

---

## Security & Authentication

- **Flexible Portal Sign-In**:
  - **Admins** can sign in with Short Admin ID (`adm-...`), Employee ID (`EMP-...`), or Email
  - **Teachers** can sign in with Short User ID, Teacher Code (`TEA-...`), or Email
  - **Students** can sign in with Short User ID, Roll Number, or Email
- **BetterAuth Session Tracking**: Every login issues a MongoDB-stored BetterAuth session token validated on protected `/api/*` routes and removed immediately on logout.
- **Live Server-Side RBAC**: Every protected request reloads live user status and permissions from MongoDB, so suspensions, permission changes, and Emergency Lockdown take effect right away.
- **Token Safety**: Authentication tokens stay in browser memory (`Authorization: Bearer`) and are never written to `localStorage` or `sessionStorage`.

---

## Project Structure

```text
smart-college-management-system/
├── backend/
│   ├── server.ts                         # Main Express + BetterAuth + Vite server entry
│   ├── config/
│   │   ├── auth.ts                       # BetterAuth setup with MongoDB adapter
│   │   └── database.ts                   # Mongoose connection, seeding & embedded fallback
│   ├── middleware/
│   │   └── auth.middleware.ts            # Session verification & live RBAC guards
│   ├── modules/
│   │   ├── auth/                         # Login, admin signup, password & logout routes
│   │   ├── adminGovernance/              # Admins, invites, requests & governance routes
│   │   ├── academic/                     # Departments, classes, teachers, students, admissions
│   │   ├── operations/                   # Attendance, fees, payroll, exams, marks, notices
│   │   └── settings/                     # Institution settings, audit logs & state snapshots
│   ├── scripts/
│   │   └── makeAdmin.js                  # CLI script to provision the primary Super Admin
│   ├── tests/
│   │   └── cms.test.ts                   # Automated unit tests
│   └── utils/
│       ├── catchAsync.ts                 # Express async route wrapper
│       └── crypto.ts                     # scrypt password hashing & secret helpers
├── frontend/
│   ├── index.html                        # HTML entry point
│   ├── vite.config.ts                    # Vite + Tailwind v4 configuration
│   └── src/
│       ├── App.tsx                       # Root providers & role-based portal router
│       ├── index.css                     # HeroUI styles, Tailwind v4 & custom theme tokens
│       ├── api/
│       │   ├── authClient.ts             # BetterAuth React client
│       │   └── client.ts                 # REST API fetch helper & request tracker
│       ├── components/
│       │   ├── layout/                   # Dashboard shell, sidebar & top bar
│       │   ├── shared/                   # Command palette, loading bar, print modal, toasts
│       │   └── ui/                       # ShadCN/Radix & HeroUI UI primitives
│       ├── context/                      # Global CMS state & Dark/Light theme context
│       ├── data/                         # Initial seed data & Super Admin bootstrap config
│       ├── lib/                          # Classname utilities & jsPDF export helpers
│       ├── pages/                        # Auth, Admin, Teacher & Student portal views
│       └── types/                        # Shared TypeScript interfaces & GPA 5.00 calculator
├── components.json                       # ShadCN UI configuration
├── package.json                          # Unified root scripts & dependencies
├── tsconfig.json                         # Shared TypeScript configuration
└── .env.example                          # Environment variables template
```

---

## Environment Setup

Copy `.env.example` to `.env` if running locally outside the sandbox and configure your values:

| Variable | Description |
| :--- | :--- |
| `PORT` | Server port (defaults to `3000`) |
| `APP_URL` | Base application URL used for CORS and BetterAuth trusted origins |
| `MONGODB_URI` | MongoDB connection string (leave placeholder in dev to use embedded MongoDB) |
| `MONGODB_DB_NAME` | Database name (defaults to `college_cms`) |
| `SESSION_SECRET` / `BETTER_AUTH_SECRET` | Random secret key for signing sessions |
| `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`, `SUPER_ADMIN_NAME`, `SUPER_ADMIN_PHONE` | Primary Super Admin credentials for CLI provisioning |

---

## Getting Started & Scripts

### 1. Install Dependencies
```bash
npm install
```

### 2. Run in Development Mode
Starts the Express backend, connects MongoDB, and serves the React frontend on `http://localhost:3000`:
```bash
npm run dev
```

*(Optional)* Run backend and frontend separately:
```bash
# Terminal 1 — Backend API on port 5000
npm run dev:backend

# Terminal 2 — Frontend Vite server on port 3000 (proxies /api)
npm run dev:frontend
```

### 3. Type-Check, Test & Build
```bash
# Run TypeScript type check
npm run lint

# Run automated unit tests
npm test

# Build frontend (dist/) and backend (dist/server.mjs) for production
npm run build

# Start production server
npm start
```

### 4. Provision Primary Super Admin (CLI)
```bash
npm run make-admin -- admin@college.edu StrongPassword123
```
