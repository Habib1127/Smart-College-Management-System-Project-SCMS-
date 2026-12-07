/**
 * Root Application Entry & Portal Router
 * Routes unauthenticated users to Login / Admin Auth pages and logged-in users to their role portal.
 */
import React from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { ThemeProvider } from "@/src/context/ThemeContext";
import { CmsProvider, useCms } from "@/src/context/CmsContext";
import { ToastContainer } from "@/src/components/shared/ToastContainer";
import { GlobalLoadingIndicator } from "@/src/components/shared/GlobalLoadingIndicator";
import { LoginPage } from "@/src/pages/auth/LoginPage";
import { AdminLoginPage } from "@/src/pages/auth/AdminLoginPage";
import { AdminSignupPage } from "@/src/pages/auth/AdminSignupPage";
import { AdminPortal } from "@/src/pages/admin/AdminPortal";
import { TeacherPortal } from "@/src/pages/teacher/TeacherPortal";
import { StudentPortal } from "@/src/pages/student/StudentPortal";

// Switches view cleanly between Auth flows and Admin / Teacher / Student portals
function PortalRouter() {
  const { currentUser, authScreen } = useCms();

  if (!currentUser) {
    if (authScreen === "admin-login") return <AdminLoginPage />;
    if (authScreen === "admin-signup") return <AdminSignupPage />;
    return <LoginPage />;
  }

  if (currentUser.role === "admin") return <AdminPortal />;
  if (currentUser.role === "teacher") return <TeacherPortal />;
  return <StudentPortal />;
}

export default function App() {
  return (
    <ThemeProvider>
      <TooltipPrimitive.Provider delayDuration={150}>
        <CmsProvider>
          <GlobalLoadingIndicator />
          <PortalRouter />
          <ToastContainer />
        </CmsProvider>
      </TooltipPrimitive.Provider>
    </ThemeProvider>
  );
}
