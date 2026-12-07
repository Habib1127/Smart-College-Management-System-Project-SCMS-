/**
 * Admin & Super Admin Portal Shell
 * Dynamically builds sidebar modules from active RBAC permissions and renders the selected workspace view.
 */
import React, { useMemo, useState } from "react";
import {
  Banknote,
  BookOpen,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  FileBarChart2,
  FileCheck2,
  FileSpreadsheet,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Megaphone,
  Receipt,
  Settings,
  ShieldCheck,
  UserCircle2,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import { DashboardShell, type NavGroupConfig } from "@/src/components/layout/DashboardShell";
import type { AdminPermissionKey } from "@/src/types/cms";
import { AdminDashboardView } from "@/src/pages/admin/AdminDashboardView";
import { AdminClassView, AdminDepartmentView } from "@/src/pages/admin/AdminAcademicViews";
import {
  AdminAdmissionView,
  AdminStudentView,
  AdminTeacherView,
} from "@/src/pages/admin/AdminPeopleViews";
import {
  AdminAttendanceView,
  AdminFeeCollectionView,
  AdminFeesSetupView,
  AdminRoutineView,
} from "@/src/pages/admin/AdminOperationsViews";
import {
  AdminAssignmentsView,
  AdminNoticeView,
  AdminResultView,
  AdminSettingsView,
} from "@/src/pages/admin/AdminManagementViews";
import { AdminProfileView } from "@/src/pages/admin/AdminProfileView";
import { AdminAccountsFinanceView } from "@/src/pages/admin/AdminAccountsFinanceView";
import { AdminExamControlView } from "@/src/pages/admin/AdminExamControlView";
import { AdminAcademicReportsView } from "@/src/pages/admin/AdminAcademicReportsView";
import { SuperAdminCommandView } from "@/src/pages/admin/SuperAdminCommandView";

export function AdminPortal() {
  const { state, currentUser, isSuperAdmin, hasAdminPermission } = useCms();
  const adminDept = !isSuperAdmin ? currentUser?.adminDepartment : undefined;

  const pendingStaffCount = state.adminRequests.filter((r) => r.status === "Pending").length;
  const pendingApplicantsCount = state.applicants.filter(
    (a) =>
      a.status === "New" ||
      a.status === "Under Review" ||
      a.status === "Pending" ||
      a.status === "Waitlisted"
  ).length;

  const groups: NavGroupConfig[] = useMemo(() => {
    const can = (perm: AdminPermissionKey) => {
      // Keep Super Admin's governance & academic oversight focused without Attendance or Fees Setup
      if (isSuperAdmin) {
        if (
          perm === "admissions" ||
          perm === "assignments" ||
          perm === "accounts_finance" ||
          perm === "exam_seat_plan" ||
          perm === "academic_reports" ||
          perm === "profile" ||
          perm === "attendance" ||
          perm === "fees_setup"
        ) {
          return false;
        }
        return hasAdminPermission(perm);
      }
      if (perm === "admissions") {
        return adminDept === "Admission Office" && hasAdminPermission("admissions");
      }
      if (perm === "assignments") {
        return adminDept !== "Admission Office" && hasAdminPermission("assignments");
      }
      return hasAdminPermission(perm);
    };

    const rawGroups: NavGroupConfig[] = [
      {
        title: "Overview",
        items: can("dashboard")
          ? [{ id: "v-dashboard", label: "Dashboard", icon: <LayoutDashboard className="w-4 h-4" /> }]
          : [],
      },
      {
        title: "Academic Structure",
        items: [
          ...(can("department")
            ? [{ id: "v-department", label: "Departments", icon: <BookOpen className="w-4 h-4" /> }]
            : []),
          ...(can("class")
            ? [{ id: "v-class", label: "Class & Section", icon: <Layers className="w-4 h-4" /> }]
            : []),
        ],
      },
      {
        title: "People",
        items: [
          ...(can("admissions")
            ? [
                {
                  id: "v-admissions",
                  label: "Admissions & Merit",
                  icon: <UserPlus className="w-4 h-4" />,
                  badge: pendingApplicantsCount > 0 ? pendingApplicantsCount : undefined,
                },
              ]
            : []),
          ...(can("teachers")
            ? [{ id: "v-teachers", label: "Teachers", icon: <Users className="w-4 h-4" /> }]
            : []),
          ...(can("students")
            ? [{ id: "v-students", label: "Students", icon: <GraduationCap className="w-4 h-4" /> }]
            : []),
        ],
      },
      {
        title: "Operations & Finance",
        items: [
          ...(can("attendance")
            ? [{ id: "v-attendance", label: "Attendance", icon: <ClipboardCheck className="w-4 h-4" /> }]
            : []),
          ...(can("fees_setup")
            ? [{ id: "v-fees-setup", label: "Fees Setup", icon: <Receipt className="w-4 h-4" /> }]
            : []),
          ...(can("fee_collection")
            ? [{ id: "v-fee-collection", label: "Fee Collection & Dues", icon: <Wallet className="w-4 h-4" /> }]
            : []),
          ...(can("accounts_finance")
            ? [{ id: "v-accounts-finance", label: "Salary & Finance", icon: <Banknote className="w-4 h-4" /> }]
            : []),
          ...(!isSuperAdmin && adminDept === "Accounts Office" && hasAdminPermission("fee_collection")
            ? [
                {
                  id: "v-accounts-clearance",
                  label: "Defaulters & Waivers",
                  icon: <ShieldCheck className="w-4 h-4" />,
                  badge: state.dues.length > 0 ? state.dues.length : undefined,
                },
              ]
            : []),
          ...(can("routine")
            ? [
                {
                  id: "v-routine",
                  label: isSuperAdmin ? "Routine & Exams" : "Routine & Calendar",
                  icon: <CalendarDays className="w-4 h-4" />,
                },
              ]
            : []),
          ...(can("academic_reports")
            ? [
                {
                  id: "v-academic-reports",
                  label: "Academic Reports",
                  icon: <FileBarChart2 className="w-4 h-4" />,
                },
              ]
            : []),
        ],
      },
      {
        title: "Examination",
        items: [
          ...(can("exam_seat_plan")
            ? [
                {
                  id: "v-exam-control",
                  label: "Schedule & Seat Plan",
                  icon: <CalendarRange className="w-4 h-4" />,
                },
              ]
            : []),
          ...(can("results")
            ? [
                {
                  id: "v-result",
                  label: isSuperAdmin
                    ? "Results Overview"
                    : adminDept === "Academic Office"
                      ? "Student Results"
                      : "Admit, Marks & Results",
                  icon: <FileSpreadsheet className="w-4 h-4" />,
                },
              ]
            : []),
          ...(can("assignments")
            ? [{ id: "v-assignments", label: "Assignments Oversight", icon: <FileCheck2 className="w-4 h-4" /> }]
            : []),
        ],
      },
      {
        title: "Communication & System",
        items: [
          ...(can("notices")
            ? [{ id: "v-notice", label: "Notice Board", icon: <Megaphone className="w-4 h-4" /> }]
            : []),
          ...(can("profile")
            ? [{ id: "v-profile", label: "Profile & Security", icon: <UserCircle2 className="w-4 h-4" /> }]
            : []),
          ...(can("settings")
            ? [{ id: "v-settings", label: "Settings & Utility", icon: <Settings className="w-4 h-4" /> }]
            : []),
        ],
      },
      ...(isSuperAdmin
        ? [
            {
              title: "Super Admin Governance",
              items: [
                {
                  id: "v-super-admin",
                  label: "Super Admin Command",
                  icon: <ShieldCheck className="w-4 h-4" />,
                  badge: pendingStaffCount > 0 ? pendingStaffCount : undefined,
                },
              ],
            },
          ]
        : []),
    ];

    return rawGroups.filter((g) => g.items.length > 0);
  }, [adminDept, hasAdminPermission, isSuperAdmin, pendingStaffCount, pendingApplicantsCount, state.dues.length]);

  const availableIds = groups.flatMap((g) => g.items.map((i) => i.id));
  const [activeView, setActiveView] = useState<string>(availableIds[0] || "v-dashboard");

  const resolvedView = availableIds.includes(activeView)
    ? activeView
    : availableIds[0] || "v-dashboard";

  return (
    <DashboardShell
      roleTitle={isSuperAdmin ? "Super Admin" : adminDept || "Department Admin"}
      groups={groups}
      activeView={resolvedView}
      onSelectView={setActiveView}
    >
      {resolvedView === "v-dashboard" && <AdminDashboardView onNavigate={setActiveView} />}
      {resolvedView === "v-admissions" && !isSuperAdmin && adminDept === "Admission Office" && (
        <AdminAdmissionView />
      )}
      {resolvedView === "v-department" && <AdminDepartmentView />}
      {resolvedView === "v-class" && <AdminClassView />}
      {resolvedView === "v-teachers" && <AdminTeacherView />}
      {resolvedView === "v-students" && <AdminStudentView />}
      {resolvedView === "v-attendance" && !isSuperAdmin && <AdminAttendanceView />}
      {resolvedView === "v-fees-setup" && !isSuperAdmin && <AdminFeesSetupView />}
      {resolvedView === "v-fee-collection" && <AdminFeeCollectionView />}
      {resolvedView === "v-accounts-finance" && !isSuperAdmin && (
        <AdminAccountsFinanceView initialTab="salary" />
      )}
      {resolvedView === "v-accounts-clearance" && !isSuperAdmin && adminDept === "Accounts Office" && (
        <AdminAccountsFinanceView initialTab="clearance" />
      )}
      {resolvedView === "v-routine" && <AdminRoutineView />}
      {resolvedView === "v-academic-reports" && !isSuperAdmin && <AdminAcademicReportsView />}
      {resolvedView === "v-exam-control" && !isSuperAdmin && <AdminExamControlView />}
      {resolvedView === "v-result" && <AdminResultView />}
      {resolvedView === "v-assignments" && !isSuperAdmin && adminDept !== "Admission Office" && (
        <AdminAssignmentsView />
      )}
      {resolvedView === "v-notice" && <AdminNoticeView />}
      {resolvedView === "v-profile" && !isSuperAdmin && <AdminProfileView />}
      {resolvedView === "v-settings" && <AdminSettingsView />}
      {resolvedView === "v-super-admin" && isSuperAdmin && <SuperAdminCommandView />}
    </DashboardShell>
  );
}
