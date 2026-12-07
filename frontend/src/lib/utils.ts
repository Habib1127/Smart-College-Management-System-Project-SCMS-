import { useEffect, useState } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getInitials(name: string, fallback = "SC"): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatBDT(amount: number): string {
  return Number(amount || 0).toLocaleString("en-US");
}

export function getTimeGreeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

export function useTimeGreeting(): string {
  const [greeting, setGreeting] = useState(() => getTimeGreeting());
  useEffect(() => {
    const id = window.setInterval(() => {
      setGreeting(getTimeGreeting());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);
  return greeting;
}

export function formatNotificationTime(
  createdAtMs?: number,
  fallback = "Just now",
  nowMs = Date.now()
): string {
  if (!createdAtMs || !Number.isFinite(createdAtMs)) return fallback;
  const diffSec = Math.max(0, Math.floor((nowMs - createdAtMs) / 1000));
  if (diffSec < 45) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(createdAtMs).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function formatExactDateTime(createdAtMs?: number): string {
  if (!createdAtMs || !Number.isFinite(createdAtMs)) return "";
  return new Date(createdAtMs).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export interface SubjectBadgeColors {
  bg: string;
  text: string;
  border: string;
}

export function getSubjectBadgeColors(subject?: string): SubjectBadgeColors | null {
  const s = (subject || "").trim().toLowerCase();
  if (!s || s === "—" || s === "-") return null;
  if (s.includes("physics")) {
    return { bg: "#EFF6FF", text: "#1D4ED8", border: "#BFDBFE" };
  }
  if (s.includes("chem")) {
    return { bg: "#ECFDF5", text: "#047857", border: "#A7F3D0" };
  }
  if (s.includes("math")) {
    return { bg: "#FFFBEB", text: "#B45309", border: "#FDE68A" };
  }
  if (s.includes("bio")) {
    return { bg: "#FFF1F2", text: "#BE123C", border: "#FECDD3" };
  }
  if (s.includes("eng")) {
    return { bg: "#EEF2FF", text: "#4338CA", border: "#C7D2FE" };
  }
  if (s.includes("bangla")) {
    return { bg: "#F5F3FF", text: "#6D28D9", border: "#DDD6FE" };
  }
  if (s.includes("ict") || s.includes("comp")) {
    return { bg: "#ECFEFF", text: "#0E7490", border: "#A5F3FC" };
  }
  if (s.includes("account")) {
    return { bg: "#F0FDF4", text: "#15803D", border: "#BBF7D0" };
  }
  if (s.includes("fin") || s.includes("econ")) {
    return { bg: "#FFF7ED", text: "#C2410C", border: "#FED7AA" };
  }
  if (s.includes("bus")) {
    return { bg: "#F0F9FF", text: "#0369A1", border: "#BAE6FD" };
  }
  if (s.includes("hist") || s.includes("civic")) {
    return { bg: "#FDF4FF", text: "#A21CAF", border: "#F5D0FE" };
  }
  return { bg: "#F1F5F9", text: "#334155", border: "#CBD5E1" };
}

export function getSubjectChipClass(subject?: string): string {
  const s = (subject || "").trim().toLowerCase();
  if (!s || s === "—" || s === "-") {
    return "text-[#94A3B8] dark:text-[#64748B]";
  }
  if (s.includes("physics")) {
    return "inline-block px-1.5 py-0.5 rounded-[3px] text-[11px] sm:text-[11.5px] font-semibold bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] dark:bg-[#172554]/60 dark:text-[#93C5FD] dark:border-[#1E40AF]";
  }
  if (s.includes("chem")) {
    return "inline-block px-1.5 py-0.5 rounded-[3px] text-[11px] sm:text-[11.5px] font-semibold bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] dark:bg-[#064E3B]/50 dark:text-[#6EE7B7] dark:border-[#065F46]";
  }
  if (s.includes("math")) {
    return "inline-block px-1.5 py-0.5 rounded-[3px] text-[11px] sm:text-[11.5px] font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] dark:bg-[#451A03]/50 dark:text-[#FCD34D] dark:border-[#78350F]";
  }
  if (s.includes("bio")) {
    return "inline-block px-1.5 py-0.5 rounded-[3px] text-[11px] sm:text-[11.5px] font-semibold bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3] dark:bg-[#4C0519]/50 dark:text-[#FDA4AF] dark:border-[#881337]";
  }
  if (s.includes("eng")) {
    return "inline-block px-1.5 py-0.5 rounded-[3px] text-[11px] sm:text-[11.5px] font-semibold bg-[#EEF2FF] text-[#4338CA] border border-[#C7D2FE] dark:bg-[#1E1B4B]/60 dark:text-[#A5B4FC] dark:border-[#3730A3]";
  }
  if (s.includes("bangla")) {
    return "inline-block px-1.5 py-0.5 rounded-[3px] text-[11px] sm:text-[11.5px] font-semibold bg-[#F5F3FF] text-[#6D28D9] border border-[#DDD6FE] dark:bg-[#2E1065]/50 dark:text-[#C4B5FD] dark:border-[#5B21B6]";
  }
  if (s.includes("ict") || s.includes("comp")) {
    return "inline-block px-1.5 py-0.5 rounded-[3px] text-[11px] sm:text-[11.5px] font-semibold bg-[#ECFEFF] text-[#0E7490] border border-[#A5F3FC] dark:bg-[#083344]/60 dark:text-[#67E8F9] dark:border-[#155E75]";
  }
  if (s.includes("account")) {
    return "inline-block px-1.5 py-0.5 rounded-[3px] text-[11px] sm:text-[11.5px] font-semibold bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0] dark:bg-[#052E16]/60 dark:text-[#86EFAC] dark:border-[#166534]";
  }
  if (s.includes("fin") || s.includes("econ")) {
    return "inline-block px-1.5 py-0.5 rounded-[3px] text-[11px] sm:text-[11.5px] font-semibold bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA] dark:bg-[#431407]/60 dark:text-[#FDBA74] dark:border-[#9A3412]";
  }
  if (s.includes("bus")) {
    return "inline-block px-1.5 py-0.5 rounded-[3px] text-[11px] sm:text-[11.5px] font-semibold bg-[#F0F9FF] text-[#0369A1] border border-[#BAE6FD] dark:bg-[#0C4A6E]/50 dark:text-[#7DD3FC] dark:border-[#075985]";
  }
  if (s.includes("hist") || s.includes("civic")) {
    return "inline-block px-1.5 py-0.5 rounded-[3px] text-[11px] sm:text-[11.5px] font-semibold bg-[#FDF4FF] text-[#A21CAF] border border-[#F5D0FE] dark:bg-[#4A044E]/50 dark:text-[#F0ABFC] dark:border-[#86198F]";
  }
  return "inline-block px-1.5 py-0.5 rounded-[3px] text-[11px] sm:text-[11.5px] font-semibold bg-[#F1F5F9] text-[#334155] border border-[#CBD5E1] dark:bg-[#1E293B] dark:text-[#CBD5E1] dark:border-[#334155]";
}

export const RESULT_MONTH_OPTIONS = [
  { value: "ALL", label: "All Months" },
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
] as const;

export function resolveMarkYear(examDate?: string, examName?: string): string {
  if (examDate && /^\d{4}/.test(examDate)) return examDate.slice(0, 4);
  const match = (examName || "").match(/\b(20\d{2})\b/);
  return match ? match[1] : "2026";
}

export function resolveMarkMonth(examDate?: string): string {
  if (examDate && /^\d{4}-\d{2}/.test(examDate)) return examDate.slice(5, 7);
  return "";
}

export function parseClassSectionMeta(
  classSection: string,
  classes: Array<{ shortClass: string; section: string; department?: string }>
): { year: string; section: string; department: string } {
  const parts = (classSection || "").split("·").map((p) => p.trim());
  const year = parts[0] || classSection || "All Years";
  const section = parts[1] || "—";
  const matched = classes.find(
    (c) => `${c.shortClass} · ${c.section}` === classSection
  );
  return {
    year,
    section,
    department: matched?.department || "Science",
  };
}

export function formatExamRoomWithStudents(
  ex: { examName: string; classSection: string; room?: string },
  seatPlans: Array<{ examName: string; classSection: string; room: string; seatCount: number }>,
  classes: Array<{ shortClass: string; section: string; capacity: number }>,
  students: Array<{ classSection: string }>
): string {
  const rawRoom = (ex.room || "Main Hall").trim();
  const roomText = /^\d+$/.test(rawRoom) ? `Room ${rawRoom}` : rawRoom;
  const normalizedRoom = rawRoom.toLowerCase();
  const seatMatch =
    seatPlans.find(
      (sp) =>
        sp.classSection === ex.classSection &&
        (sp.examName === ex.examName || sp.room.toLowerCase().includes(normalizedRoom))
    ) ||
    seatPlans.find(
      (sp) => normalizedRoom.length > 0 && sp.room.toLowerCase().includes(normalizedRoom)
    );
  const classMatch = classes.find(
    (c) => `${c.shortClass} · ${c.section}` === ex.classSection
  );
  const enrolledCount = students.filter((s) => s.classSection === ex.classSection).length;
  const totalStudents = seatMatch?.seatCount || classMatch?.capacity || enrolledCount || 0;
  return totalStudents > 0 ? `${roomText} (${totalStudents} Students)` : roomText;
}

function addMinutesToAmPm(timeStr: string, addMinutes: number): string {
  const m = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!m) return "";
  let hours = Number(m[1]);
  const mins = Number(m[2]);
  const meridiem = m[3]?.toUpperCase();
  if (meridiem === "PM" && hours < 12) hours += 12;
  if (meridiem === "AM" && hours === 12) hours = 0;
  const totalMins = (hours * 60 + mins + addMinutes) % (24 * 60);
  const outH24 = Math.floor(totalMins / 60);
  const outM = totalMins % 60;
  const outMeridiem = outH24 >= 12 ? "PM" : "AM";
  const outH12 = outH24 % 12 === 0 ? 12 : outH24 % 12;
  return `${outH12}:${String(outM).padStart(2, "0")} ${outMeridiem}`;
}

export function parseExamTimeRange(
  time?: string,
  category?: "main-exam" | "class-exam"
): { start: string; end: string } {
  const clean = (time || "").trim();
  if (!clean) {
    return category === "class-exam"
      ? { start: "9:00 AM", end: "9:40 AM" }
      : { start: "10:00 AM", end: "1:00 PM" };
  }
  const splitParts = clean.split(/\s*[–—-]\s*|\s+to\s+/i).map((p) => p.trim()).filter(Boolean);
  if (splitParts.length >= 2) {
    return { start: splitParts[0], end: splitParts[1] };
  }
  const durationMins = category === "class-exam" ? 40 : 180;
  const computedEnd = addMinutesToAmPm(clean, durationMins);
  return {
    start: clean,
    end: computedEnd || (category === "class-exam" ? "9:40 AM" : "1:00 PM"),
  };
}

export function formatExamTimeRange(
  time?: string,
  category?: "main-exam" | "class-exam"
): string {
  const { start, end } = parseExamTimeRange(time, category);
  return end ? `${start} – ${end}` : start;
}

export function getSubjectsForDepartment(
  departments: Array<{ name: string; subjects: Array<{ name: string }> }>,
  departmentName?: string
): string[] {
  const dept = departments.find(
    (d) => d.name.toLowerCase() === (departmentName || "").trim().toLowerCase()
  );
  const list = dept?.subjects.map((s) => s.name).filter(Boolean) || [];
  if (list.length > 0) return Array.from(new Set(list));
  return Array.from(
    new Set(departments.flatMap((d) => d.subjects.map((s) => s.name).filter(Boolean)))
  );
}

export function matchesExamNameFilter(examName: string, filterValue: string): boolean {
  if (!filterValue || filterValue === "ALL") return true;
  const cleanName = (examName || "").trim().toLowerCase();
  const cleanFilter = filterValue.trim().toLowerCase();
  if (cleanName === cleanFilter) return true;
  if (cleanName.startsWith(`${cleanFilter} `) && /\b20\d{2}$/.test(cleanName)) return true;
  if (cleanFilter === "test exam" && cleanName === "test exam (pre-board)") return true;
  return false;
}
