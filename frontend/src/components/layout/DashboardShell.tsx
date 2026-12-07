import React, { useEffect, useState } from "react";
import {
  Bell,
  ChevronRight,
  Loader2,
  LogOut,
  Menu,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import { cn, formatExactDateTime, formatNotificationTime, useTimeGreeting } from "@/src/lib/utils";
import { CommandPalette } from "@/src/components/shared/CommandPalette";
import { ThemeToggle } from "@/src/components/ui/ThemeToggle";
import { Tooltip } from "@/src/components/ui/Tooltip";

export interface NavItemConfig {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: string | number;
}

export interface NavGroupConfig {
  title: string;
  items: NavItemConfig[];
}

export function DashboardShell({
  roleTitle,
  groups,
  activeView,
  onSelectView,
  children,
}: {
  roleTitle: string;
  groups: NavGroupConfig[];
  activeView: string;
  onSelectView: (viewId: string) => void;
  children: React.ReactNode;
}) {
  const { currentUser, logout, state, markAllNotificationsRead, pendingRequests } = useCms();
  const greeting = useTimeGreeting();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const flatNav = groups.flatMap((g) =>
    g.items.map((item) => ({ id: item.id, label: item.label, group: g.title }))
  );

  const activeNavLabel =
    flatNav.find((n) => n.id === activeView)?.label || "Overview";

  const roleNotifications = state.notifications.filter((n) => {
    if (!currentUser || !n.targetRoles.includes(currentUser.role)) return false;
    if (
      currentUser.role === "admin" &&
      Array.isArray(n.targetAdminScopes) &&
      n.targetAdminScopes.length > 0
    ) {
      const scope = currentUser.isSuperAdmin ? "Super Admin" : currentUser.adminDepartment;
      if (!scope || !n.targetAdminScopes.includes(scope)) return false;
    }
    if (
      currentUser.role !== "admin" &&
      Array.isArray(n.targetUserIds) &&
      n.targetUserIds.length > 0 &&
      !n.targetUserIds.includes(currentUser.id)
    ) {
      return false;
    }
    return true;
  });
  const unreadCount = roleNotifications.filter((n) => !n.read).length;

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ── Reusable Sidebar Navigation Markup ───────────────────────────────────────────
  const SidebarBody = () => (
    <div className="flex flex-col h-full bg-[#16233F] text-[#F5F1E7]">
      {/* Brand Header */}
      <div className="px-4 py-4 border-b border-[#25375D] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full border border-[#D6A844] bg-[#1D2D50] text-[#E9CE8E] flex items-center justify-center font-display font-bold text-[13px] shrink-0">
            DIC
          </div>
          <div className="min-w-0">
            <div className="font-display text-[15px] font-bold text-white leading-snug">
              {state.settings.institutionName}
            </div>
            <div className="text-[12px] font-semibold text-[#E9CE8E] mt-0.5">
              {roleTitle}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1 text-[#CBD5E1] hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((group) => (
          <div key={group.title}>
            <div className="px-2.5 mb-1.5 font-sans text-[12px] font-bold tracking-[0.02em] text-[#CBD5E1]">
              {group.title}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectView(item.id);
                      setSidebarOpen(false);
                    }}
                    className={cn(
                      "w-full px-2.5 py-2 rounded-[4px] flex items-center justify-between gap-2 text-left text-[13.5px] transition-all duration-150 cursor-pointer",
                      active
                        ? "bg-[#243761] text-[#E9CE8E] font-semibold border-l-2 border-[#D6A844] shadow-xs"
                        : "text-[#CBD5E1] hover:bg-[#1E2E52] hover:text-white hover:translate-x-0.5"
                    )}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="shrink-0 opacity-85">{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && Number(item.badge) > 0 && (
                      <span className="px-1.5 py-0.5 rounded-[3px] bg-[#D6A844] text-[#0B1220] text-[11.5px] font-bold tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Signed-in footer */}
      <div className="p-3.5 border-t border-[#25375D] bg-[#121D35]">
        <div className="text-[12px] text-[#CBD5E1]">Signed in as</div>
        <div className="text-[14px] font-semibold text-white truncate">
          {currentUser?.name}
        </div>
        <div className="text-[12px] text-[#E9CE8E] truncate mt-0.5">
          {currentUser?.metaLabel}
        </div>
        <button
          type="button"
          onClick={() => logout()}
          className="mt-3 w-full py-1.5 px-2.5 rounded-[4px] border border-[#2C406B] bg-[#182644] hover:bg-[#223359] text-[12.5px] font-medium text-[#E2E8F0] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F1E7] dark:bg-[#0B1220] text-[#1C2333] dark:text-[#F1F5F9]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen no-print">
        <SidebarBody />
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-[#0B1220]/60 animate-backdrop-fade"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-[265px] max-w-[85vw] h-full shadow-2xl animate-drawer-slide-left">
            <SidebarBody />
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Lockdown notice if active */}
        {state.emergencyLockdown && (
          <div className="px-4 sm:px-6 py-2 bg-[#A6402A] text-white text-[12.5px] font-medium flex items-center justify-center gap-2 no-print">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>
              Emergency Lockdown is active — Department Admin logins and modules are paused until lifted by a Super Admin.
            </span>
          </div>
        )}

        {/* Topbar */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 bg-[#FBF9F4]/95 dark:bg-[#111B2E]/95 backdrop-blur-sm border-b border-[#E2DBC8] dark:border-[#253452] flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-1.5 rounded-[4px] border border-[#E2DBC8] dark:border-[#253452] text-[#16233F] dark:text-[#F1F5F9] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="hidden sm:flex items-center gap-1.5 text-[13px] text-[#5B6478] dark:text-[#94A3B8] truncate">
              <span>Home</span>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-[#16233F] dark:text-[#F1F5F9] truncate">
                {activeNavLabel}
              </span>
            </div>
            <div className="sm:hidden font-semibold text-[14px] text-[#16233F] dark:text-[#F1F5F9] truncate">
              {activeNavLabel}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {pendingRequests > 0 && (
              <span
                role="status"
                aria-live="polite"
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] border border-[#E6D19C] dark:border-[#5C461B] bg-[#FAF2DE] dark:bg-[#2B2210] text-[#8A6216] dark:text-[#E9CE8E] text-[12px] font-semibold animate-modal-pop"
              >
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Loading...
              </span>
            )}
            {/* Command search */}
            <Tooltip label="Quick Search (Ctrl+K / ⌘K)" side="bottom" align="center">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="h-9 px-2.5 sm:px-3 rounded-[4px] border border-[#E2DBC8] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px] text-[#5B6478] dark:text-[#94A3B8] flex items-center gap-2 hover:border-[#B8892B] transition-colors cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Quick Search...</span>
                <kbd className="hidden sm:inline font-mono text-[11.5px] px-1.5 py-0.5 rounded-[3px] border border-[#E2DBC8] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#17233A]">
                  ⌘K
                </kbd>
              </button>
            </Tooltip>

            <ThemeToggle align="center" />

            {/* Notification Bell */}
            <div className="relative">
              <Tooltip label="Notifications" side="bottom" align="right">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Open notifications"
                  className="relative w-9 h-9 rounded-[4px] border border-[#E2DBC8] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[#16233F] dark:text-[#F1F5F9] flex items-center justify-center hover:border-[#B8892B] transition-colors cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#B8892B] text-white font-mono text-[10px] font-bold flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>
              </Tooltip>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    aria-hidden="true"
                    onClick={() => setNotifOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-[#FBF9F4] dark:bg-[#111B2E] border border-[#E2DBC8] dark:border-[#253452] rounded-[6px] shadow-2xl z-40 overflow-hidden animate-modal-pop">
                    <div className="px-4 py-2.5 border-b border-[#ECE7D9] dark:border-[#1E2C47] flex items-center justify-between">
                      <span className="font-display text-[14px] font-semibold">
                        Notifications
                      </span>
                      {unreadCount > 0 && currentUser && (
                        <button
                          type="button"
                          onClick={() => markAllNotificationsRead(currentUser.role)}
                          className="text-[12px] font-medium text-[#B8892B] dark:text-[#E9CE8E] hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                      {roleNotifications.length === 0 ? (
                        <div className="p-6 text-center text-[13px] text-[#5B6478] dark:text-[#94A3B8]">
                          You are all caught up.
                        </div>
                      ) : (
                        roleNotifications.slice(0, 8).map((n) => (
                          <div
                            key={n.id}
                            className={cn(
                              "px-4 py-2.5",
                              !n.read && "bg-[#FAF2DE]/50 dark:bg-[#192847]/60"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[13px] font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                                {n.title}
                              </span>
                              <span
                                className="text-[11.5px] text-[#475569] dark:text-[#CBD5E1] shrink-0"
                                title={formatExactDateTime(n.createdAtMs)}
                              >
                                {formatNotificationTime(n.createdAtMs, n.timeLabel, nowMs)}
                              </span>
                            </div>
                            <p className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1] mt-0.5 leading-snug">
                              {n.message}
                            </p>
                            {n.createdAtMs ? (
                              <div className="text-[11.5px] text-[#64748B] dark:text-[#94A3B8] mt-1">
                                {formatExactDateTime(n.createdAtMs)}
                              </div>
                            ) : null}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* User Identity Badge */}
            <div className="hidden md:flex items-center gap-2 pl-2 border-l border-[#E2DBC8] dark:border-[#253452]">
              <div className="w-8 h-8 rounded-full bg-[#16233F] dark:bg-[#253452] text-[#E9CE8E] flex items-center justify-center text-[12px] font-bold">
                {currentUser?.avatarInitials || "SC"}
              </div>
              <div className="leading-tight">
                <div className="text-[13.5px] font-bold text-[#16233F] dark:text-[#F1F5F9]">
                  {currentUser?.name}
                </div>
                <div className="text-[12px] font-medium text-[#475569] dark:text-[#CBD5E1]">
                  {currentUser?.designation || currentUser?.role}
                </div>
              </div>
            </div>

            <Tooltip label="Sign out" side="bottom" align="right">
              <button
                type="button"
                onClick={() => logout()}
                aria-label="Sign out"
                className="w-9 h-9 rounded-[4px] border border-[#E2DBC8] dark:border-[#253452] bg-white dark:bg-[#111B2E] text-[#5B6478] hover:text-[#A6402A] dark:text-[#94A3B8] dark:hover:text-[#FCA5A5] flex items-center justify-center transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </Tooltip>
          </div>
        </header>

        {/* Prominent Welcome Greeting & Session Strip */}
        <div className="px-4 sm:px-6 pt-4 pb-1.5 flex flex-wrap items-center justify-between gap-2 no-print">
          <div className="text-[17px] sm:text-[20px] font-display font-bold tracking-[-0.01em] text-[#16233F] dark:text-[#F1F5F9]">
            <span className="text-[#B8892B] dark:text-[#E9CE8E]">{greeting},</span>{" "}
            <span>
              {currentUser?.role === "admin" && currentUser?.isSuperAdmin
                ? "Chief"
                : currentUser?.name}
            </span>
            <span className="mx-2 text-[#8C95A8] font-normal">·</span>
            <span className="text-[15px] sm:text-[17px] font-semibold text-[#334155] dark:text-[#CBD5E1]">
              {state.settings.institutionName}
            </span>
          </div>
          <div className="text-[12.5px] font-medium text-[#475569] dark:text-[#CBD5E1]">
            Session {state.settings.academicSession} · EIIN {state.settings.eiin}
          </div>
        </div>

        {/* Page Content */}
        <main className="flex-1 px-4 sm:px-6 py-4">
          <div key={activeView} className="animate-view-enter">
            {children}
          </div>
        </main>

        {/* Institutional Footer */}
        <footer className="mt-8 border-t border-[#25375D] bg-[#16233F] text-[#CBD5E1] px-4 sm:px-6 py-5 no-print">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 text-[13px]">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full border border-[#D6A844] bg-[#1D2D50] text-[#E9CE8E] flex items-center justify-center font-display font-bold text-[12px] shrink-0">
                DIC
              </div>
              <div>
                <div className="font-semibold text-white">
                  {state.settings.institutionName} · Smart College Management System
                </div>
                <div className="text-[12px] text-[#CBD5E1]">
                  {state.settings.address} · Grading: {state.settings.gradingScale}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#E9CE8E]">
              <span>EIIN: {state.settings.eiin}</span>
              <span>Session: {state.settings.academicSession}</span>
              <span>© {new Date().getFullYear()} {state.settings.institutionName}</span>
            </div>
          </div>
        </footer>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        navOptions={flatNav}
        onNavigate={onSelectView}
      />
    </div>
  );
}
