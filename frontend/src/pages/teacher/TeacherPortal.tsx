/**
 * Faculty / Teacher Portal Shell
 * Provides navigation for Classes, Attendance, Marks Entry, Assignments, Materials, Class Progress, Routine & Class Tests, Notices, and Profile,
 * filtered dynamically by the teacher's configured portalPermissions.
 */
import React, { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  UserCircle,
  Users,
} from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import { ALL_TEACHER_PERMISSIONS, type TeacherPermissionKey } from "@/src/types/cms";
import { DashboardShell, type NavGroupConfig } from "@/src/components/layout/DashboardShell";
import { EmptyState } from "@/src/components/ui/LedgerStates";
import {
  TeacherClassesView,
  TeacherDashboardView,
} from "@/src/pages/teacher/TeacherDashboardAndClasses";
import {
  TeacherAnalyticsView,
  TeacherAssignmentsView,
  TeacherAttendanceView,
  TeacherExamRoutineView,
  TeacherMarksView,
  TeacherMaterialsView,
  TeacherProfileView,
} from "@/src/pages/teacher/TeacherWorkViews";

const VIEW_PERMISSION_MAP: Record<string, TeacherPermissionKey> = {
  "v-dashboard": "dashboard",
  "v-classes": "classes",
  "v-attendance": "attendance",
  "v-materials": "materials",
  "v-analytics": "analytics",
  "v-marks": "marks",
  "v-assignments": "assignments",
  "v-routine": "routine",
  "v-profile": "profile",
};

export function TeacherPortal() {
  const { state, currentUser } = useCms();
  const [activeView, setActiveView] = useState("v-dashboard");

  const teacher = state.teachers.find((t) => t.id === currentUser?.id);
  const allowedPerms: TeacherPermissionKey[] = useMemo(
    () =>
      teacher?.portalPermissions ??
      currentUser?.teacherPermissions ??
      [...ALL_TEACHER_PERMISSIONS],
    [teacher?.portalPermissions, currentUser?.teacherPermissions]
  );

  const canAccess = (viewId: string) => {
    const perm = VIEW_PERMISSION_MAP[viewId];
    return !perm || allowedPerms.includes(perm);
  };

  const groups: NavGroupConfig[] = useMemo(() => {
    const raw: NavGroupConfig[] = [
      {
        title: "Teaching",
        items: [
          { id: "v-dashboard", label: "Dashboard", icon: <LayoutDashboard className="w-4 h-4" /> },
          { id: "v-classes", label: "My Classes", icon: <Users className="w-4 h-4" /> },
          {
            id: "v-attendance",
            label: "Take Attendance",
            icon: <ClipboardCheck className="w-4 h-4" />,
          },
          {
            id: "v-materials",
            label: "Study Materials",
            icon: <FileText className="w-4 h-4" />,
          },
          {
            id: "v-analytics",
            label: "Class Progress",
            icon: <BarChart3 className="w-4 h-4" />,
          },
        ],
      },
      {
        title: "Assessment & Schedule",
        items: [
          { id: "v-marks", label: "Marks Entry", icon: <FileSpreadsheet className="w-4 h-4" /> },
          { id: "v-assignments", label: "Assignments", icon: <BookOpen className="w-4 h-4" /> },
          {
            id: "v-routine",
            label: "Routine & Class Tests",
            icon: <CalendarDays className="w-4 h-4" />,
          },
        ],
      },
      {
        title: "Account",
        items: [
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
      roleTitle="Faculty Portal"
      groups={groups}
      activeView={activeView}
      onSelectView={setActiveView}
    >
      {allowedPerms.length === 0 ? (
        <EmptyState
          title="No portal sections enabled"
          description="Ask the Super Admin or Faculty Manager to enable sections for your account under Teacher Management."
        />
      ) : (
        <>
          {activeView === "v-dashboard" && canAccess("v-dashboard") && (
            <TeacherDashboardView onNavigate={setActiveView} />
          )}
          {activeView === "v-classes" && canAccess("v-classes") && <TeacherClassesView />}
          {activeView === "v-attendance" && canAccess("v-attendance") && (
            <TeacherAttendanceView />
          )}
          {activeView === "v-materials" && canAccess("v-materials") && (
            <TeacherMaterialsView />
          )}
          {activeView === "v-analytics" && canAccess("v-analytics") && (
            <TeacherAnalyticsView />
          )}
          {activeView === "v-marks" && canAccess("v-marks") && <TeacherMarksView />}
          {activeView === "v-assignments" && canAccess("v-assignments") && (
            <TeacherAssignmentsView />
          )}
          {activeView === "v-routine" && canAccess("v-routine") && <TeacherExamRoutineView />}
          {activeView === "v-profile" && canAccess("v-profile") && <TeacherProfileView />}
        </>
      )}
    </DashboardShell>
  );
}

