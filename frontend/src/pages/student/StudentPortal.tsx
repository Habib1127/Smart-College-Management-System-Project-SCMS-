/**
 * Student Portal Shell
 * Provides navigation for Dashboard, Attendance, Exam Results, Routine, Assignments,
 * Study Materials, Subjects & Admit Card, Fee Payments, Notices, and Profile,
 * filtered dynamically by the student's configured portalPermissions.
 */
import React, { useEffect, useMemo, useState } from "react";
import {
  Award,
  BookMarked,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  LayoutDashboard,
  Library,
  UserCircle,
  Wallet,
} from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import { ALL_STUDENT_PERMISSIONS, type StudentPermissionKey } from "@/src/types/cms";
import { DashboardShell, type NavGroupConfig } from "@/src/components/layout/DashboardShell";
import { EmptyState } from "@/src/components/ui/LedgerStates";
import {
  StudentAssignmentsView,
  StudentAttendanceView,
  StudentDashboardView,
  StudentMaterialsView,
  StudentResultsView,
  StudentRoutineView,
  StudentSubjectsAndCardView,
} from "@/src/pages/student/StudentAcademicsViews";
import {
  StudentFeeView,
  StudentProfileView,
} from "@/src/pages/student/StudentPersonalAndFinanceViews";

const VIEW_PERMISSION_MAP: Record<string, StudentPermissionKey> = {
  "v-dashboard": "dashboard",
  "v-attendance": "attendance",
  "v-results": "results",
  "v-routine": "routine",
  "v-assignments": "assignments",
  "v-materials": "materials",
  "v-subjects": "subjects",
  "v-fees": "fees",
  "v-profile": "profile",
};

export function StudentPortal() {
  const { state, currentUser } = useCms();
  const [activeView, setActiveView] = useState("v-dashboard");

  const student = state.students.find((s) => s.id === currentUser?.id);
  const allowedPerms: StudentPermissionKey[] = useMemo(
    () =>
      student?.portalPermissions ??
      currentUser?.studentPermissions ??
      [...ALL_STUDENT_PERMISSIONS],
    [student?.portalPermissions, currentUser?.studentPermissions]
  );

  const canAccess = (viewId: string) => {
    const perm = VIEW_PERMISSION_MAP[viewId];
    return !perm || allowedPerms.includes(perm);
  };

  const groups: NavGroupConfig[] = useMemo(() => {
    const raw: NavGroupConfig[] = [
      {
        title: "Academics",
        items: [
          { id: "v-dashboard", label: "Dashboard", icon: <LayoutDashboard className="w-4 h-4" /> },
          { id: "v-attendance", label: "My Attendance", icon: <ClipboardCheck className="w-4 h-4" /> },
          { id: "v-results", label: "Exam Results", icon: <Award className="w-4 h-4" /> },
          { id: "v-routine", label: "Class & Exam Routine", icon: <CalendarDays className="w-4 h-4" /> },
          { id: "v-assignments", label: "Assignments", icon: <BookOpen className="w-4 h-4" /> },
          { id: "v-materials", label: "Study Materials", icon: <BookMarked className="w-4 h-4" /> },
          { id: "v-subjects", label: "Subjects & Admit Card", icon: <Library className="w-4 h-4" /> },
        ],
      },
      {
        title: "Finance & Account",
        items: [
          { id: "v-fees", label: "Fee Payments & Receipts", icon: <Wallet className="w-4 h-4" /> },
          { id: "v-profile", label: "Profile & Security", icon: <UserCircle className="w-4 h-4" /> },
        ],
      },
    ];

    return raw
      .map((g) => ({
        ...g,
        items: g.items.filter((item) => {
          const perm = VIEW_PERMISSION_MAP[item.id];
          return !perm || allowedPerms.includes(perm);
        }),
      }))
      .filter((g) => g.items.length > 0);
  }, [allowedPerms]);

  useEffect(() => {
    const visibleIds = groups.flatMap((g) => g.items.map((i) => i.id));
    if (visibleIds.length > 0 && !visibleIds.includes(activeView)) {
      setActiveView(visibleIds[0]);
    }
  }, [groups, activeView]);

  return (
    <DashboardShell
      roleTitle="Student Portal"
      groups={groups}
      activeView={activeView}
      onSelectView={setActiveView}
    >
      {allowedPerms.length === 0 ? (
        <EmptyState
          title="No portal sections enabled"
          description="Ask your college administrator to enable Student Portal sections for your account under Student Management."
        />
      ) : (
        <>
          {activeView === "v-dashboard" && canAccess("v-dashboard") && (
            <StudentDashboardView onNavigate={setActiveView} allowedPerms={allowedPerms} />
          )}
          {activeView === "v-attendance" && canAccess("v-attendance") && <StudentAttendanceView />}
          {activeView === "v-results" && canAccess("v-results") && <StudentResultsView />}
          {activeView === "v-routine" && canAccess("v-routine") && <StudentRoutineView />}
          {activeView === "v-assignments" && canAccess("v-assignments") && (
            <StudentAssignmentsView />
          )}
          {activeView === "v-materials" && canAccess("v-materials") && <StudentMaterialsView />}
          {activeView === "v-subjects" && canAccess("v-subjects") && (
            <StudentSubjectsAndCardView />
          )}
          {activeView === "v-fees" && canAccess("v-fees") && <StudentFeeView />}
          {activeView === "v-profile" && canAccess("v-profile") && <StudentProfileView />}
        </>
      )}
    </DashboardShell>
  );
}
