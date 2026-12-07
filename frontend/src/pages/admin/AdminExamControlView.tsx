import React, { useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  Download,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import {
  formatExamRoomWithStudents,
  formatExamTimeRange,
  getSubjectChipClass,
  getSubjectsForDepartment,
  matchesExamNameFilter,
  parseExamTimeRange,
} from "@/src/lib/utils";
import {
  CLASS_EXAM_TITLES,
  MAIN_EXAM_TITLES,
  isMainExamName,
  type ExamScheduleItem,
  type ExamSeatPlan,
} from "@/src/types/cms";
import { Button } from "@/src/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/src/components/ui/Card";
import { StatusTag } from "@/src/components/ui/Badge";
import { PrintDocumentModal, type PrintableDoc } from "@/src/components/shared/PrintDocumentModal";

const BASE_MAIN_EXAM_TYPES = Array.from(
  new Set([
    "Mid-term Exam 2026",
    "Test Exam (Pre-Board)",
    ...MAIN_EXAM_TITLES,
  ])
);

const BASE_CLASS_ASSESSMENT_TYPES = [...CLASS_EXAM_TITLES];

const isMainExamEntry = (ex: ExamScheduleItem) =>
  isMainExamName(ex.examName, ex.category);

/**
 * AdminExamControlView
 * --------------------
 * Dedicated Exam Controller console for:
 * 1. Scheduling Term, Board, and Assessment papers with edit & printable date sheets
 * 2. Seat Plan & Invigilator Duty Allocation with auto-roll detection & printable rosters
 */
export function AdminExamControlView() {
  const {
    state,
    currentUser,
    addExamSchedule,
    updateExamSchedule,
    deleteExamSchedule,
    addSeatPlan,
    updateSeatPlan,
    deleteSeatPlan,
  } = useCms();

  const [tab, setTab] = useState<"schedule" | "seat-plan">("schedule");
  const [printDoc, setPrintDoc] = useState<PrintableDoc | null>(null);

  const sectionOptions = useMemo(() => {
    const set = new Set(state.classes.map((c) => `${c.shortClass} · ${c.section}`));
    return Array.from(set);
  }, [state.classes]);

  const sectionDeptMap = useMemo(() => {
    const map = new Map<string, string>();
    state.classes.forEach((c) => {
      map.set(`${c.shortClass} · ${c.section}`, c.department || "Science");
    });
    return map;
  }, [state.classes]);

  const departmentOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...state.departments.map((d) => d.name),
          ...state.classes.map((c) => c.department || "Science"),
        ])
      ).filter(Boolean),
    [state.departments, state.classes]
  );

  // Exam Schedule Form State
  const [editingExam, setEditingExam] = useState<ExamScheduleItem | null>(null);
  const [examName, setExamName] = useState("Mid-term Exam 2026");
  const [formDepartment, setFormDepartment] = useState(state.classes[0]?.department || "Science");
  const [subject, setSubject] = useState(
    getSubjectsForDepartment(state.departments, state.classes[0]?.department || "Science")[0] || "Physics"
  );
  const [customSubject, setCustomSubject] = useState("");
  const [classSection, setClassSection] = useState(sectionOptions[0] || "1st Yr · A");
  const [isoDate, setIsoDate] = useState(new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState("10:00 AM");
  const [endTime, setEndTime] = useState("1:00 PM");
  const [room, setRoom] = useState("Hall A");
  const [totalMarks, setTotalMarks] = useState("100");
  const [topic, setTopic] = useState("");
  const [invigilator, setInvigilator] = useState(state.teachers[0]?.fullName || "");

  // Schedule Table Filters
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | "MAIN" | "CLASS">("ALL");
  const [filterDepartment, setFilterDepartment] = useState("ALL");
  const [filterExamType, setFilterExamType] = useState("ALL");
  const [filterClassSection, setFilterClassSection] = useState("ALL");

  // Seat Plan Form State
  const [spExamName, setSpExamName] = useState("Mid-term Exam 2026");
  const [spDate, setSpDate] = useState(new Date().toISOString().slice(0, 10));
  const [spTime, setSpTime] = useState("10:00 AM");
  const [spRoom, setSpRoom] = useState("Hall A · Room 204");
  const [spClassSection, setSpClassSection] = useState(sectionOptions[0] || "1st Yr · A");
  const [spRollFrom, setSpRollFrom] = useState("014");
  const [spRollTo, setSpRollTo] = useState("021");
  const [spSeatCount, setSpSeatCount] = useState("30");
  const [spInvigilatorId, setSpInvigilatorId] = useState(state.teachers[0]?.id || "");
  const [editingPlan, setEditingPlan] = useState<ExamSeatPlan | null>(null);
  const [spFilterExam, setSpFilterExam] = useState("ALL");

  const formDepartmentClasses = useMemo(() => {
    const list = state.classes
      .filter((c) => (c.department || "Science") === formDepartment)
      .map((c) => `${c.shortClass} · ${c.section}`);
    return list.length > 0 ? Array.from(new Set(list)) : sectionOptions;
  }, [state.classes, formDepartment, sectionOptions]);

  const filterSectionOptions = useMemo(() => {
    if (filterDepartment === "ALL") return sectionOptions;
    return Array.from(
      new Set(
        state.classes
          .filter((c) => (c.department || "Science") === filterDepartment)
          .map((c) => `${c.shortClass} · ${c.section}`)
      )
    );
  }, [state.classes, filterDepartment, sectionOptions]);

  // Subject suggestions for the selected department
  const sectionSubjectSuggestions = useMemo(
    () => getSubjectsForDepartment(state.departments, formDepartment),
    [state.departments, formDepartment]
  );

  const mainExamOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...BASE_MAIN_EXAM_TYPES,
          ...state.examSchedule.filter(isMainExamEntry).map((e) => e.examName),
          ...state.seatPlans.map((s) => s.examName),
        ])
      ),
    [state.examSchedule, state.seatPlans]
  );

  const classAssessmentOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...BASE_CLASS_ASSESSMENT_TYPES,
          ...state.examSchedule.filter((e) => !isMainExamEntry(e)).map((e) => e.examName),
        ])
      ),
    [state.examSchedule]
  );

  const allExamOptions = useMemo(
    () => Array.from(new Set([...mainExamOptions, ...classAssessmentOptions])),
    [mainExamOptions, classAssessmentOptions]
  );

  const mainExamsCount = state.examSchedule.filter(isMainExamEntry).length;
  const classTestsCount = state.examSchedule.length - mainExamsCount;
  const totalSeatsPlanned = state.seatPlans.reduce((sum, sp) => sum + sp.seatCount, 0);

  const filteredSchedule = useMemo(() => {
    return [...state.examSchedule]
      .filter((ex) => {
        if (categoryFilter === "MAIN" && !isMainExamEntry(ex)) return false;
        if (categoryFilter === "CLASS" && isMainExamEntry(ex)) return false;
        const dept = sectionDeptMap.get(ex.classSection) || "Science";
        if (filterDepartment !== "ALL" && dept !== filterDepartment) return false;
        if (!matchesExamNameFilter(ex.examName, filterExamType)) return false;
        if (filterClassSection !== "ALL" && ex.classSection !== filterClassSection) return false;
        return true;
      })
      .sort((a, b) => (a.isoDate || "").localeCompare(b.isoDate || ""));
  }, [state.examSchedule, categoryFilter, filterDepartment, filterExamType, filterClassSection, sectionDeptMap]);

  const filteredSeatPlans = useMemo(() => {
    return state.seatPlans.filter((sp) =>
      spFilterExam === "ALL" ? true : sp.examName === spFilterExam
    );
  }, [state.seatPlans, spFilterExam]);

  const handleFormDepartmentChange = (nextDept: string) => {
    setFormDepartment(nextDept);
    const firstCls = state.classes.find((c) => (c.department || "Science") === nextDept);
    if (firstCls) {
      setClassSection(`${firstCls.shortClass} · ${firstCls.section}`);
    }
    const subs = getSubjectsForDepartment(state.departments, nextDept);
    if (subs.length > 0) {
      setSubject(subs[0]);
      setCustomSubject("");
    }
  };

  const resetExamForm = () => {
    setEditingExam(null);
    setTopic("");
    setCustomSubject("");
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalSubject = subject === "__custom__" ? customSubject.trim() : subject.trim();
    const combinedTime = endTime.trim()
      ? `${startTime.trim()} – ${endTime.trim()}`
      : startTime.trim();
    if (!finalSubject || !isoDate || !startTime.trim()) return;
    const dateLabel = new Date(isoDate + "T00:00:00").toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
    });
    const isMain = isMainExamName(examName);

    if (editingExam) {
      await updateExamSchedule(editingExam.id, {
        examName,
        category: isMain ? "main-exam" : "class-exam",
        subject: finalSubject,
        classSection,
        room: room.trim() || "Hall A",
        date: dateLabel,
        isoDate,
        time: combinedTime,
        totalMarks: Number(totalMarks) || 100,
        topic: topic.trim(),
        invigilator: invigilator.trim(),
      });
      resetExamForm();
      return;
    }

    await addExamSchedule({
      examName,
      category: isMain ? "main-exam" : "class-exam",
      subject: finalSubject,
      classSection,
      room: room.trim() || "Hall A",
      date: dateLabel,
      isoDate,
      time: combinedTime,
      totalMarks: Number(totalMarks) || 100,
      topic: topic.trim(),
      invigilator: invigilator.trim(),
    });
    setTopic("");
    setCustomSubject("");
  };

  const handleStartEditExam = (ex: ExamScheduleItem) => {
    setEditingExam(ex);
    setExamName(ex.examName);
    const dept = sectionDeptMap.get(ex.classSection) || "Science";
    setFormDepartment(dept);
    const subs = getSubjectsForDepartment(state.departments, dept);
    if (subs.includes(ex.subject)) {
      setSubject(ex.subject);
      setCustomSubject("");
    } else {
      setSubject("__custom__");
      setCustomSubject(ex.subject);
    }
    setClassSection(ex.classSection);
    setIsoDate(ex.isoDate || new Date().toISOString().slice(0, 10));
    const parsedRange = parseExamTimeRange(ex.time, ex.category);
    setStartTime(parsedRange.start);
    setEndTime(parsedRange.end);
    setRoom(ex.room);
    setTotalMarks(String(ex.totalMarks || 100));
    setTopic(ex.topic || "");
    setInvigilator(ex.invigilator || "");
  };

  const activeExamLabel =
    filterExamType !== "ALL"
      ? filterExamType
      : (() => {
          const unique = Array.from(new Set(filteredSchedule.map((e) => e.examName).filter(Boolean)));
          if (unique.length === 1) return unique[0];
          if (categoryFilter === "MAIN") return "College & Board Examinations";
          if (categoryFilter === "CLASS") return "Class Tests & Viva";
          return "All Scheduled Examinations";
        })();

  const activeDeptLabel =
    filterDepartment !== "ALL"
      ? filterDepartment
      : filterClassSection !== "ALL"
        ? sectionDeptMap.get(filterClassSection) || "Science"
        : (() => {
            const depts = Array.from(
              new Set(filteredSchedule.map((e) => sectionDeptMap.get(e.classSection) || "Science"))
            );
            return depts.length === 1 ? depts[0] : "All Departments";
          })();

  const activeSectionLabel =
    filterClassSection !== "ALL"
      ? filterClassSection
      : (() => {
          const secs = Array.from(new Set(filteredSchedule.map((e) => e.classSection)));
          return secs.length === 1 ? secs[0] : "All Sections";
        })();

  const handlePrintDateSheet = () => {
    setPrintDoc({
      type: "routine",
      routineKind: "exam",
      title: "Exam Routine",
      examName: activeExamLabel,
      department: activeDeptLabel,
      section: activeSectionLabel,
      columns: ["Sl", "Subject", "Date", "Time", "Room"],
      rows: filteredSchedule.map((ex, idx) => [
        String(idx + 1),
        ex.subject,
        ex.date,
        formatExamTimeRange(ex.time, ex.category),
        formatExamRoomWithStudents(
          ex,
          state.seatPlans,
          state.classes,
          state.students
        ),
      ]),
    });
  };

  const handleSaveSeatPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const teacher = state.teachers.find((t) => t.id === spInvigilatorId);
    if (editingPlan) {
      await updateSeatPlan(editingPlan.id, {
        examName: spExamName,
        examDate: spDate,
        time: spTime.trim(),
        classSection: spClassSection,
        room: spRoom.trim(),
        rollFrom: spRollFrom.trim(),
        rollTo: spRollTo.trim(),
        seatCount: Number(spSeatCount) || 30,
        invigilatorId: spInvigilatorId,
        invigilatorName: teacher?.fullName || editingPlan.invigilatorName,
      });
      setEditingPlan(null);
      return;
    }

    await addSeatPlan({
      examName: spExamName,
      examDate: spDate,
      time: spTime.trim(),
      room: spRoom.trim(),
      classSection: spClassSection,
      rollFrom: spRollFrom.trim(),
      rollTo: spRollTo.trim(),
      seatCount: Number(spSeatCount) || 30,
      invigilatorId: spInvigilatorId,
      invigilatorName: teacher?.fullName || "Duty Invigilator",
    });
  };

  const handlePrintSeatPlan = () => {
    setPrintDoc({
      type: "report",
      title:
        spFilterExam !== "ALL"
          ? `Seat Plan & Invigilator Roster · ${spFilterExam}`
          : "Examination Seat Plan & Invigilator Roster",
      subtitle: `Prepared by Exam Controller · ${state.settings.academicSession}`,
      generatedBy: currentUser?.name || "Exam Control",
      kpis: [
        { label: "Halls / Rooms", value: String(filteredSeatPlans.length) },
        {
          label: "Allocated Seats",
          value: String(filteredSeatPlans.reduce((s, p) => s + p.seatCount, 0)),
        },
        {
          label: "Duty Invigilators",
          value: String(new Set(filteredSeatPlans.map((p) => p.invigilatorName)).size),
        },
      ],
      columns: ["Exam", "Date & Time", "Room / Hall", "Class", "Roll Range (Seats)", "Invigilator"],
      rows: filteredSeatPlans.map((sp) => [
        sp.examName,
        `${sp.examDate} · ${sp.time}`,
        sp.room,
        sp.classSection,
        `${sp.rollFrom} – ${sp.rollTo} (${sp.seatCount})`,
        sp.invigilatorName,
      ]),
      footerNote: "Invigilators must report to their assigned hall 20 minutes prior to commencement.",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="index-tab">Examination Control</div>
          <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
            Exam Schedule, Seat Plan & Invigilators
          </h1>
          <p className="text-[13.5px] text-[#5B6478] dark:text-[#94A3B8] mt-1">
            Manage Term & Board routines, assign exam halls with roll blocks, and coordinate invigilator duties.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("schedule")}
            className={`px-3.5 py-2 rounded-[4px] text-[13px] font-semibold cursor-pointer ${
              tab === "schedule"
                ? "bg-[#16233F] text-[#E9CE8E]"
                : "bg-white dark:bg-[#111B2E] border border-[#DFD8C6] dark:border-[#253452] text-[#16233F] dark:text-[#E2E8F0]"
            }`}
          >
            Exam Schedule ({state.examSchedule.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("seat-plan")}
            className={`px-3.5 py-2 rounded-[4px] text-[13px] font-semibold cursor-pointer ${
              tab === "seat-plan"
                ? "bg-[#16233F] text-[#E9CE8E]"
                : "bg-white dark:bg-[#111B2E] border border-[#DFD8C6] dark:border-[#253452] text-[#16233F] dark:text-[#E2E8F0]"
            }`}
          >
            Seat Plan & Invigilators ({state.seatPlans.length})
          </button>
        </div>
      </div>

      {/* Exam Control KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Term & Board Papers"
          value={mainExamsCount}
          sub="Mid-term, Annual, Pre-Board & HSC"
          tag="Main"
          accent="navy"
        />
        <StatCard
          label="Class & Viva Assessments"
          value={classTestsCount}
          sub="Class Tests & Viva / Oral Exams"
          tag="Class"
          accent="gold"
        />
        <StatCard
          label="Active Seat Plans"
          value={state.seatPlans.length}
          sub={`${new Set(state.seatPlans.map((s) => s.examName)).size} exam session(s) covered`}
          tag="Halls"
          accent="green"
        />
        <StatCard
          label="Allocated Hall Capacity"
          value={totalSeatsPlanned}
          sub={`${new Set(state.seatPlans.map((s) => s.invigilatorName)).size} duty invigilator(s)`}
          tag="Seats"
          accent="navy"
        />
      </div>

      {tab === "schedule" ? (
        <div className="space-y-5">
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-[#B8892B]" />
                {editingExam
                  ? `Edit Exam Paper (${editingExam.subject} · ${editingExam.classSection})`
                  : "Schedule Examination Paper"}
              </CardTitle>
              {editingExam && (
                <Button size="sm" variant="ghost" onClick={resetExamForm}>
                  <X className="w-3.5 h-3.5" />
                  Cancel Edit
                </Button>
              )}
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveExam} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Examination</label>
                  <select
                    value={examName}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setExamName(nextName);
                      if (!editingExam) {
                        const isMain = isMainExamName(nextName);
                        setStartTime(isMain ? "10:00 AM" : "9:00 AM");
                        setEndTime(isMain ? "1:00 PM" : "9:40 AM");
                      }
                    }}
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  >
                    <optgroup label="Term & Board Examinations">
                      {mainExamOptions.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Practical / Class Assessments">
                      {classAssessmentOptions.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Department</label>
                  <select
                    value={formDepartment}
                    onChange={(e) => handleFormDepartmentChange(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  >
                    {departmentOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Class & Section</label>
                  <select
                    value={classSection}
                    onChange={(e) => {
                      const nextSec = e.target.value;
                      setClassSection(nextSec);
                      const secDept = sectionDeptMap.get(nextSec);
                      if (secDept && secDept !== formDepartment) {
                        setFormDepartment(secDept);
                        const subs = getSubjectsForDepartment(state.departments, secDept);
                        if (subs.length > 0 && subject !== "__custom__") {
                          setSubject(subs[0]);
                        }
                      }
                    }}
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  >
                    {formDepartmentClasses.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">
                    Subject ({formDepartment})
                  </label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  >
                    {sectionSubjectSuggestions.map((subName) => (
                      <option key={subName} value={subName}>
                        {subName}
                      </option>
                    ))}
                    <option value="__custom__">Other Subject...</option>
                  </select>
                  {subject === "__custom__" && (
                    <input
                      type="text"
                      value={customSubject}
                      onChange={(e) => setCustomSubject(e.target.value)}
                      placeholder="Enter subject"
                      required
                      className="mt-1.5 w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Exam Date</label>
                  <input
                    type="date"
                    value={isoDate}
                    onChange={(e) => setIsoDate(e.target.value)}
                    required
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Exam Time (From – To)</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      placeholder="10:00 AM"
                      required
                      className="w-1/2 px-2 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px] font-mono"
                    />
                    <input
                      type="text"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      placeholder="1:00 PM"
                      required
                      className="w-1/2 px-2 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px] font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Hall / Room</label>
                  <input
                    type="text"
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    placeholder="Hall A"
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Chief Invigilator</label>
                  <input
                    type="text"
                    list="exam-control-invigilators"
                    value={invigilator}
                    onChange={(e) => setInvigilator(e.target.value)}
                    placeholder="Select or type invigilator"
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  />
                  <datalist id="exam-control-invigilators">
                    {state.teachers.map((t) => (
                      <option key={t.id} value={t.fullName} />
                    ))}
                  </datalist>
                </div>
                <div className="flex items-end lg:col-span-4">
                  <Button type="submit" variant="gold" className="w-full sm:w-auto px-6">
                    {editingExam ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    {editingExam ? "Update Paper" : "Schedule Exam"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Exam Routine ({filteredSchedule.length})</CardTitle>
                <div className="text-[12.5px] font-semibold text-[#B8892B] mt-0.5">
                  Department: {activeDeptLabel} · Section: {activeSectionLabel}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={filterDepartment}
                  onChange={(e) => {
                    setFilterDepartment(e.target.value);
                    setFilterClassSection("ALL");
                  }}
                  className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px]"
                >
                  <option value="ALL">All Departments</option>
                  {departmentOptions.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as "ALL" | "MAIN" | "CLASS")}
                  className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px]"
                >
                  <option value="ALL">All Categories</option>
                  <option value="MAIN">Term & Board Only</option>
                  <option value="CLASS">Class / Lab Tests</option>
                </select>
                <select
                  value={filterExamType}
                  onChange={(e) => setFilterExamType(e.target.value)}
                  className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px]"
                >
                  <option value="ALL">All Exam Types</option>
                  {allExamOptions.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <select
                  value={filterClassSection}
                  onChange={(e) => setFilterClassSection(e.target.value)}
                  className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px]"
                >
                  <option value="ALL">All Sections</option>
                  {filterSectionOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <Button size="sm" variant="gold" onClick={handlePrintDateSheet}>
                  <Download className="w-3.5 h-3.5" />
                  Download / Print Routine
                </Button>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-[11.5px] sm:text-[12.5px]">
                <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[11px] sm:text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                  <tr>
                    <th className="py-1.5 pr-2">Sl</th>
                    <th className="py-1.5 pr-2">Subject</th>
                    <th className="py-1.5 pr-2">Date</th>
                    <th className="py-1.5 pr-2">Time</th>
                    <th className="py-1.5 pr-2">Room</th>
                    <th className="py-1.5 pr-2">Invigilator</th>
                    <th className="py-1.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                  {filteredSchedule.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[#5B6478] dark:text-[#94A3B8]">
                        No scheduled papers match the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filteredSchedule.map((ex, idx) => (
                      <tr key={ex.id} className="hover:bg-[#FAF8F3]/80 dark:hover:bg-[#131F36] transition-colors">
                        <td className="py-2 pr-2 font-mono font-semibold text-[#475569] dark:text-[#CBD5E1] whitespace-nowrap">
                          {idx + 1}
                        </td>
                        <td className="py-2 pr-2 whitespace-nowrap">
                          <span className={getSubjectChipClass(ex.subject)}>{ex.subject}</span>
                        </td>
                        <td className="py-2 pr-2 whitespace-nowrap font-mono text-[11.5px] text-[#16233F] dark:text-[#F1F5F9]">
                          {ex.date}
                        </td>
                        <td className="py-2 pr-2 whitespace-nowrap font-mono text-[11.5px] text-[#475569] dark:text-[#CBD5E1]">
                          {formatExamTimeRange(ex.time, ex.category)}
                        </td>
                        <td className="py-2 pr-2 whitespace-nowrap font-medium text-[#16233F] dark:text-[#E2E8F0]">
                          {formatExamRoomWithStudents(
                            ex,
                            state.seatPlans,
                            state.classes,
                            state.students
                          )}
                        </td>
                        <td className="py-2 pr-2 whitespace-nowrap text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                          {ex.invigilator || "Unassigned"}
                        </td>
                        <td className="py-2 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => handleStartEditExam(ex)}
                              title="Edit scheduled paper"
                              className="p-1 text-[#8C95A8] hover:text-[#16233F] dark:hover:text-[#F1F5F9] hover:bg-[#ECE7D9]/60 dark:hover:bg-[#1E2C47] rounded-[4px] cursor-pointer transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteExamSchedule(ex.id)}
                              title="Delete scheduled paper"
                              className="p-1 text-[#8C95A8] hover:text-[#A6402A] hover:bg-[#FBEAE6]/60 dark:hover:bg-[#2F1512] rounded-[4px] cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-5">
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#B8892B]" />
                {editingPlan
                  ? `Edit Seat Plan (${editingPlan.room})`
                  : "Create Seat Plan & Assign Invigilator"}
              </CardTitle>
              <Button size="sm" variant="gold" onClick={handlePrintSeatPlan}>
                <Download className="w-4 h-4" />
                Download / Print Seat Plan
              </Button>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleSaveSeatPlan}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
              >
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Examination</label>
                  <select
                    value={spExamName}
                    onChange={(e) => setSpExamName(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  >
                    {mainExamOptions.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Exam Hall / Room</label>
                  <input
                    type="text"
                    value={spRoom}
                    onChange={(e) => setSpRoom(e.target.value)}
                    required
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Class & Section</label>
                  <select
                    value={spClassSection}
                    onChange={(e) => setSpClassSection(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  >
                    {sectionOptions.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Assigned Invigilator</label>
                  <select
                    value={spInvigilatorId}
                    onChange={(e) => setSpInvigilatorId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
                  >
                    {state.teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fullName} ({t.department})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Roll From – To</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={spRollFrom}
                      onChange={(e) => setSpRollFrom(e.target.value)}
                      placeholder="014"
                      className="w-1/2 px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px] font-mono"
                    />
                    <input
                      type="text"
                      value={spRollTo}
                      onChange={(e) => setSpRollTo(e.target.value)}
                      placeholder="045"
                      className="w-1/2 px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px] font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Seat Count</label>
                  <input
                    type="number"
                    min={1}
                    value={spSeatCount}
                    onChange={(e) => setSpSeatCount(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Date & Time</label>
                  <div className="flex gap-2">
                    <input
                      type="date"
                      value={spDate}
                      onChange={(e) => setSpDate(e.target.value)}
                      className="w-1/2 px-2 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12px]"
                    />
                    <input
                      type="text"
                      value={spTime}
                      onChange={(e) => setSpTime(e.target.value)}
                      className="w-1/2 px-2 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12px]"
                    />
                  </div>
                </div>
                <div className="flex items-end gap-2">
                  <Button type="submit" variant="gold" className="w-full">
                    {editingPlan ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    {editingPlan ? "Save Changes" : "Allocate Room"}
                  </Button>
                  {editingPlan && (
                    <Button type="button" variant="ghost" onClick={() => setEditingPlan(null)}>
                      Cancel
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#B8892B]" />
                Hall Seat Allocation & Invigilator Duty List ({filteredSeatPlans.length})
              </CardTitle>
              <select
                value={spFilterExam}
                onChange={(e) => setSpFilterExam(e.target.value)}
                className="px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px]"
              >
                <option value="ALL">All Examinations</option>
                {mainExamOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="bg-[#FAF8F3] dark:bg-[#0E1729] border-b border-[#E2DBC8] dark:border-[#1E2C47]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Exam & Schedule</th>
                    <th className="px-4 py-2.5 font-semibold">Room / Hall</th>
                    <th className="px-4 py-2.5 font-semibold">Class Section</th>
                    <th className="px-4 py-2.5 font-semibold">Roll Range</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Seats</th>
                    <th className="px-4 py-2.5 font-semibold">Duty Invigilator</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSeatPlans.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-[#5B6478]">
                        No hall seat plans created for this examination yet.
                      </td>
                    </tr>
                  ) : (
                    filteredSeatPlans.map((sp) => (
                      <tr key={sp.id} className="border-b border-[#ECE7D9] dark:border-[#1E2C47]">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                            {sp.examName}
                          </div>
                          <div className="text-[12px] text-[#475569] dark:text-[#CBD5E1]">
                            {sp.examDate} · {sp.time}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium">{sp.room}</td>
                        <td className="px-4 py-3 font-medium">{sp.classSection}</td>
                        <td className="px-4 py-3 font-mono">
                          {sp.rollFrom} – {sp.rollTo}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold">
                          {sp.seatCount}
                        </td>
                        <td className="px-4 py-3 font-medium">{sp.invigilatorName}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPlan(sp);
                                setSpExamName(sp.examName);
                                setSpDate(sp.examDate);
                                setSpTime(sp.time);
                                setSpRoom(sp.room);
                                setSpClassSection(sp.classSection);
                                setSpRollFrom(sp.rollFrom);
                                setSpRollTo(sp.rollTo);
                                setSpSeatCount(String(sp.seatCount));
                                setSpInvigilatorId(sp.invigilatorId || state.teachers[0]?.id || "");
                              }}
                              title="Edit seat plan"
                              className="p-1.5 text-[#16233F] dark:text-[#E2E8F0] hover:bg-[#FAF8F3] dark:hover:bg-[#1E2C47] rounded-[4px] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteSeatPlan(sp.id)}
                              title="Remove seat plan"
                              className="p-1.5 text-[#991B1B] hover:bg-red-50 dark:hover:bg-red-950/30 rounded-[4px] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}

      <PrintDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}
