import React, { useEffect, useMemo, useState } from "react";
import { Search, ArrowRight, User, GraduationCap, Compass, Megaphone, X } from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import { cn } from "@/src/lib/utils";

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  navOptions: Array<{ id: string; label: string; group: string }>;
  onNavigate: (viewId: string) => void;
}

export function CommandPalette({
  open,
  onClose,
  navOptions,
  onNavigate,
}: CommandPaletteProps) {
  const { state, currentUser } = useCms();
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) onClose();
      } else if (e.key === "Escape" && open) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const items: Array<{
      key: string;
      title: string;
      subtitle: string;
      badge: string;
      icon: "nav" | "student" | "teacher" | "notice";
      targetView: string;
    }> = [];

    navOptions.forEach((n) => {
      if (!q || n.label.toLowerCase().includes(q) || n.group.toLowerCase().includes(q)) {
        items.push({
          key: `nav-${n.id}`,
          title: n.label,
          subtitle: `Navigate to ${n.group}`,
          badge: "Section",
          icon: "nav",
          targetView: n.id,
        });
      }
    });

    if (currentUser?.role === "admin" || currentUser?.role === "teacher") {
      state.students
        .filter(
          (s) =>
            !q ||
            s.fullName.toLowerCase().includes(q) ||
            s.roll.toLowerCase().includes(q) ||
            s.classSection.toLowerCase().includes(q)
        )
        .slice(0, 5)
        .forEach((s) => {
          items.push({
            key: `stu-${s.id}`,
            title: `${s.fullName} (Roll ${s.roll})`,
            subtitle: `${s.classSection} · ${s.department}`,
            badge: "Student",
            icon: "student",
            targetView: currentUser.role === "admin" ? "v-students" : "v-classes",
          });
        });
    }

    if (currentUser?.role === "admin") {
      state.teachers
        .filter(
          (t) =>
            !q ||
            t.fullName.toLowerCase().includes(q) ||
            t.subject.toLowerCase().includes(q) ||
            t.teacherCode.toLowerCase().includes(q)
        )
        .slice(0, 4)
        .forEach((t) => {
          items.push({
            key: `tch-${t.id}`,
            title: t.fullName,
            subtitle: `${t.subject} · ${t.department}`,
            badge: "Faculty",
            icon: "teacher",
            targetView: "v-teachers",
          });
        });
    }

    if (currentUser?.role === "admin") {
      state.notices
        .filter((n) => !q || n.title.toLowerCase().includes(q))
        .slice(0, 3)
        .forEach((n) => {
          items.push({
            key: `not-${n.id}`,
            title: n.title,
            subtitle: `${n.dateLabel} · ${n.visibleTo}`,
            badge: "Notice",
            icon: "notice",
            targetView: "v-notice",
          });
        });
    }

    return items.slice(0, 10);
  }, [query, navOptions, currentUser?.role, state.students, state.teachers, state.notices]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[65] flex items-start justify-center pt-[12vh] px-4 bg-[#0B1220]/60 backdrop-blur-[2px] no-print animate-backdrop-fade"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#FBF9F4] dark:bg-[#111B2E] border border-[#E2DBC8] dark:border-[#253452] rounded-[6px] shadow-2xl overflow-hidden animate-modal-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#ECE7D9] dark:border-[#1E2C47] flex items-center gap-3">
          <Search className="w-4.5 h-4.5 text-[#8C95A8] shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Quick jump: type section name, student roll, teacher, or notice..."
            className="w-full bg-transparent text-[14.5px] text-[#16233F] dark:text-[#F1F5F9] placeholder-[#8C95A8] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick search"
            className="p-1 text-[#8C95A8] hover:text-[#16233F] dark:hover:text-[#F1F5F9] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[340px] overflow-y-auto divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
          {results.length === 0 ? (
            <div className="py-10 text-center text-[13.5px] text-[#5B6478] dark:text-[#94A3B8]">
              No matching pages, students, or notices found.
            </div>
          ) : (
            results.map((item) => {
              const Icon =
                item.icon === "student"
                  ? GraduationCap
                  : item.icon === "teacher"
                  ? User
                  : item.icon === "notice"
                  ? Megaphone
                  : Compass;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    onNavigate(item.targetView);
                    onClose();
                  }}
                  className="group w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#F3EFE4] dark:hover:bg-[#17233A] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-[4px] bg-white dark:bg-[#0E1729] border border-[#E2DBC8] dark:border-[#253452] flex items-center justify-center text-[#16233F] dark:text-[#E9CE8E] shrink-0 transition-colors group-hover:border-[#B8892B]/60">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-[#16233F] dark:text-[#F1F5F9] truncate">
                        {item.title}
                      </div>
                      <div className="text-[12px] text-[#5B6478] dark:text-[#94A3B8] truncate">
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={cn(
                        "text-[12px] px-2 py-0.5 rounded-[3px] border",
                        "bg-white dark:bg-[#0E1729] border-[#E2DBC8] dark:border-[#253452] text-[#475569] dark:text-[#CBD5E1]"
                      )}
                    >
                      {item.badge}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#64748B] transition-transform duration-150 group-hover:translate-x-0.5" />
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 bg-[#F5F1E7] dark:bg-[#0E1729] border-t border-[#ECE7D9] dark:border-[#1E2C47] flex items-center justify-between text-[12px] text-[#475569] dark:text-[#CBD5E1]">
          <span>Click any item to open</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
}
