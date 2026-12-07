import React, { useState } from "react";
import { BookOpen, Clock, Pencil, Plus, Trash2, UserCheck } from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import type { ClassSection, Department, RoutineSlot } from "@/src/types/cms";
import { Button } from "@/src/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/src/components/ui/Card";
import { StatusTag } from "@/src/components/ui/Badge";
import { ConfirmDialog, Dialog } from "@/src/components/ui/Dialog";
import { Tooltip } from "@/src/components/ui/Tooltip";

/**
 * AdminAcademicViews
 * ------------------
 * 1. AdminDepartmentView - Manage academic streams, GPA scale, and subject configs
 * 2. AdminClassView      - Create class sections and assign Class Teachers
 */

// -----------------------------------------------------------------------------
// 1. Departments & Subjects Configuration
// -----------------------------------------------------------------------------
export function AdminDepartmentView() {
  const {
    state,
    addDepartment,
    deleteDepartment,
    addSubjectToDepartment,
    updateSubjectTeacher,
    removeSubjectFromDepartment,
    pushToast,
  } = useCms();

  const [deptName, setDeptName] = useState("");
  const [gpaScale, setGpaScale] = useState(5.0);

  const [subjectModalDeptId, setSubjectModalDeptId] = useState<string | null>(null);
  const [deleteDeptTarget, setDeleteDeptTarget] = useState<Department | null>(null);
  const [subCode, setSubCode] = useState("");
  const [subName, setSubName] = useState("");
  const [theoryMax, setTheoryMax] = useState(50);
  const [mcqMax, setMcqMax] = useState(25);
  const [practicalMax, setPracticalMax] = useState(25);
  const [isFourth, setIsFourth] = useState(false);

  const handleAddDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptName.trim()) {
      pushToast("error", "Department name required");
      return;
    }
    await addDepartment(deptName.trim(), Number(gpaScale) || 5.0);
    setDeptName("");
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectModalDeptId || !subCode.trim() || !subName.trim()) {
      pushToast("error", "Code and Subject name required");
      return;
    }
    await addSubjectToDepartment(subjectModalDeptId, {
      code: subCode.trim(),
      name: subName.trim(),
      gpaWeight: 1.0,
      theoryMax: Number(theoryMax) || 0,
      mcqMax: Number(mcqMax) || 0,
      practicalMax: Number(practicalMax) || 0,
      isFourthSubject: isFourth,
    });
    setSubCode("");
    setSubName("");
    setSubjectModalDeptId(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="index-tab">Academic Structure</div>
        <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
          Departments & Subjects
        </h1>
      </div>

      {/* Add Department */}
      <Card>
        <CardHeader>
          <CardTitle>Add Academic Department</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddDept} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-6">
              <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                Department Name
              </label>
              <input
                type="text"
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                placeholder="e.g. Humanities / Vocational"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                GPA Scale (e.g. 5.00)
              </label>
              <input
                type="number"
                min={1}
                max={10}
                step="0.5"
                value={gpaScale}
                onChange={(e) => setGpaScale(Number(e.target.value))}
                placeholder="5.00"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono tabular-nums text-[14px]"
              />
            </div>
            <div className="sm:col-span-3">
              <Button type="submit" variant="gold" className="w-full">
                <Plus className="w-4 h-4" />
                Create Department
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Department Cards */}
      <div className="space-y-4">
        {state.departments.map((dept) => {
          const allocatedCount = dept.subjects.filter((sub) => Boolean(sub.assignedTeacherId)).length;
          return (
          <Card key={dept.id}>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2.5">
                <BookOpen className="w-4.5 h-4.5 text-[#B8892B]" />
                <CardTitle>{dept.name}</CardTitle>
                <StatusTag tone="green">Scale {dept.gpaScale.toFixed(2)}</StatusTag>
                <StatusTag tone={allocatedCount === dept.subjects.length ? "navy" : "gold"}>
                  {allocatedCount}/{dept.subjects.length} allocated
                </StatusTag>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" onClick={() => setSubjectModalDeptId(dept.id)}>
                  <Plus className="w-3.5 h-3.5" />
                  Add Subject
                </Button>
                <Tooltip label="Delete department" side="top" align="right">
                  <button
                    type="button"
                    onClick={() => setDeleteDeptTarget(dept)}
                    aria-label={`Delete ${dept.name}`}
                    className="p-1.5 rounded-[4px] text-[#8C95A8] hover:text-[#A6402A] hover:bg-[#FBEAE6]/60 dark:hover:bg-[#2F1512] cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </Tooltip>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13.5px]">
                  <thead className="border-b border-[#E2DBC8] dark:border-[#253452] text-[12px] font-bold text-[#16233F] dark:text-[#CBD5E1]">
                    <tr>
                      <th className="py-2 pr-4 w-20 text-center">Code</th>
                      <th className="py-2 pr-4">Subject Title</th>
                      <th className="py-2 px-3 w-24 text-center">CQ Max</th>
                      <th className="py-2 px-3 w-24 text-center">MCQ Max</th>
                      <th className="py-2 px-3 w-24 text-center">Prac Max</th>
                      <th className="py-2 pl-4 pr-4 w-32">Type</th>
                      <th className="py-2 pr-4">Allocated Teacher</th>
                      <th className="py-2 w-16 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECE7D9] dark:divide-[#1E2C47]">
                    {dept.subjects.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2.5 pr-4 font-mono tabular-nums text-center">{s.code}</td>
                        <td className="py-2.5 pr-4 font-semibold">{s.name}</td>
                        <td className="py-2.5 px-3 text-center font-mono tabular-nums">{s.theoryMax}</td>
                        <td className="py-2.5 px-3 text-center font-mono tabular-nums">{s.mcqMax}</td>
                        <td className="py-2.5 px-3 text-center font-mono tabular-nums">{s.practicalMax}</td>
                        <td className="py-2.5 pl-4 pr-4">
                          <StatusTag tone={s.isFourthSubject ? "gold" : "navy"}>
                            {s.isFourthSubject ? "4th Optional" : "Compulsory"}
                          </StatusTag>
                        </td>
                        <td className="py-2.5 pr-4">
                          <select
                            value={s.assignedTeacherId || ""}
                            onChange={(e) => {
                              const teacherId = e.target.value;
                              const teacherObj = state.teachers.find((t) => t.id === teacherId);
                              updateSubjectTeacher(
                                dept.id,
                                s.id,
                                teacherId,
                                teacherObj?.fullName || ""
                              );
                            }}
                            className="px-2 py-1 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px] max-w-[190px]"
                          >
                            <option value="">Unassigned</option>
                            {state.teachers.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.fullName} · {t.teacherCode} ({t.department})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 text-right">
                          <Tooltip label="Remove subject" side="top" align="right">
                            <button
                              type="button"
                              onClick={() => removeSubjectFromDepartment(dept.id, s.id)}
                              aria-label="Remove subject"
                              className="p-1.5 text-[#8C95A8] hover:text-[#A6402A] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </Tooltip>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
          );
        })}
      </div>

      <Dialog
        open={Boolean(subjectModalDeptId)}
        onClose={() => setSubjectModalDeptId(null)}
        title="Add Subject to Department"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAddSubject} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                Board Code
              </label>
              <input
                type="text"
                value={subCode}
                onChange={(e) => setSubCode(e.target.value)}
                placeholder="174"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13.5px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                Subject Name
              </label>
              <input
                type="text"
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="Physics"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[14px]"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                CQ Max
              </label>
              <input
                type="number"
                value={theoryMax}
                onChange={(e) => setTheoryMax(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                MCQ Max
              </label>
              <input
                type="number"
                value={mcqMax}
                onChange={(e) => setMcqMax(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                Prac Max
              </label>
              <input
                type="number"
                value={practicalMax}
                onChange={(e) => setPracticalMax(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-[13px] pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={isFourth}
              onChange={(e) => setIsFourth(e.target.checked)}
            />
            Mark as 4th Optional Subject (bonus points above GPA 2.00)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setSubjectModalDeptId(null)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" variant="gold">
              Save Subject
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteDeptTarget)}
        onClose={() => setDeleteDeptTarget(null)}
        onConfirm={async () => {
          if (deleteDeptTarget) await deleteDepartment(deleteDeptTarget.id);
        }}
        title="Delete Department"
        message={`Delete the "${deleteDeptTarget?.name || ""}" department and all of its configured subjects? Existing student records will keep their text label.`}
        confirmLabel="Delete Department"
        tone="danger"
      />
    </div>
  );
}

// -----------------------------------------------------------------------------
// 2. Class & Section Allocation
// -----------------------------------------------------------------------------
export function AdminClassView() {
  const {
    state,
    addClassSection,
    updateClassSection,
    deleteClassSection,
    addRoutineSlot,
    updateRoutineSlot,
    deleteRoutineSlot,
    pushToast,
  } = useCms();

  const defaultDept = state.departments[0]?.name || "Science";
  const [department, setDepartment] = useState(defaultDept);
  const [deptFilter, setDeptFilter] = useState<string>("All");
  const [className, setClassName] = useState(`HSC ${defaultDept}`);
  const [shortClass, setShortClass] = useState("1st Yr");
  const [section, setSection] = useState("C");
  const [room, setRoom] = useState("305");
  const [capacity, setCapacity] = useState(45);
  const [teacherId, setTeacherId] = useState(state.teachers[0]?.id || "");
  const [deleteClassTarget, setDeleteClassTarget] = useState<ClassSection | null>(null);

  // Edit Section (Room & Capacity) quick modal state
  const [editClassTarget, setEditClassTarget] = useState<ClassSection | null>(null);
  const [editRoom, setEditRoom] = useState("");
  const [editCapacity, setEditCapacity] = useState(45);

  // Per-section Period, Time Slot & Assigned Teacher modal state
  const [periodModalSection, setPeriodModalSection] = useState<string | null>(null);
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null);
  const [slotPeriod, setSlotPeriod] = useState(1);
  const [slotTime, setSlotTime] = useState("9:00–9:45");
  const [slotRoom, setSlotRoom] = useState("");
  const [slotTeacherId, setSlotTeacherId] = useState(state.teachers[0]?.id || "");
  const [slotSat, setSlotSat] = useState("Physics");
  const [slotSun, setSlotSun] = useState("Chemistry");
  const [slotMon, setSlotMon] = useState("Math");
  const [slotTue, setSlotTue] = useState("English");
  const [slotWed, setSlotWed] = useState("Bangla");
  const [slotThu, setSlotThu] = useState("ICT");
  const [deletePeriodTarget, setDeletePeriodTarget] = useState<RoutineSlot | null>(null);

  const departmentOptions = Array.from(
    new Set([
      ...state.departments.map((d) => d.name),
      ...state.classes.map((c) => c.department || "Science"),
    ])
  ).filter(Boolean);

  const filteredClasses =
    deptFilter === "All"
      ? state.classes
      : state.classes.filter((c) => (c.department || "Science") === deptFilter);

  const applySubjectToAllDays = (subj: string) => {
    const clean = subj.trim() || "—";
    setSlotSat(clean);
    setSlotSun(clean);
    setSlotMon(clean);
    setSlotTue(clean);
    setSlotWed(clean);
    setSlotThu(clean);
  };

  const openAddPeriodModal = (sectionCode: string, existingCount: number, defaultTeacherId: string) => {
    setPeriodModalSection(sectionCode);
    setEditingSlotId(null);
    setSlotPeriod(existingCount + 1);
    setSlotTime("9:00–9:45");
    setSlotRoom("");
    setSlotTeacherId(defaultTeacherId || state.teachers[0]?.id || "");
    const tObj = state.teachers.find((t) => t.id === defaultTeacherId) || state.teachers[0];
    applySubjectToAllDays(tObj?.subject || "Physics");
  };

  const openEditPeriodModal = (slot: RoutineSlot) => {
    setPeriodModalSection(slot.classSection);
    setEditingSlotId(slot.id);
    setSlotPeriod(slot.period);
    setSlotTime(slot.time);
    setSlotRoom(slot.room || "");
    setSlotTeacherId(slot.teacherId || "");
    setSlotSat(slot.sat);
    setSlotSun(slot.sun);
    setSlotMon(slot.mon);
    setSlotTue(slot.tue);
    setSlotWed(slot.wed);
    setSlotThu(slot.thu || "—");
  };

  const handleSavePeriodSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!periodModalSection || !slotTime.trim()) {
      pushToast("error", "Time slot required", "Please provide a valid period time slot.");
      return;
    }
    const assignedTeacher = state.teachers.find((t) => t.id === slotTeacherId);
    const payload = {
      classSection: periodModalSection,
      period: Number(slotPeriod) || 1,
      time: slotTime.trim(),
      room: slotRoom.trim(),
      teacherId: assignedTeacher?.id || "",
      teacherName: assignedTeacher?.fullName || "",
      sat: slotSat.trim() || "—",
      sun: slotSun.trim() || "—",
      mon: slotMon.trim() || "—",
      tue: slotTue.trim() || "—",
      wed: slotWed.trim() || "—",
      thu: slotThu.trim() || "—",
    };

    if (editingSlotId) {
      await updateRoutineSlot(editingSlotId, payload);
    } else {
      await addRoutineSlot(payload);
    }
    setPeriodModalSection(null);
    setEditingSlotId(null);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = state.teachers.find((x) => x.id === teacherId) || state.teachers[0];
    if (!className.trim() || !shortClass.trim() || !section.trim()) {
      pushToast("error", "Class details required");
      return;
    }
    await addClassSection({
      department: department.trim() || "Science",
      className: className.trim(),
      shortClass: shortClass.trim(),
      section: section.trim(),
      room: room.trim() || "TBD",
      classTeacherId: t?.id || "t-1",
      classTeacherName: t?.fullName || "Assigned Faculty",
      capacity: Number(capacity) || 40,
    });
  };

  const handleSaveClassEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editClassTarget) return;
    await updateClassSection(editClassTarget.id, {
      room: editRoom.trim() || editClassTarget.room,
      capacity: Number(editCapacity) || editClassTarget.capacity,
    });
    setEditClassTarget(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="index-tab">Academic Sections</div>
        <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
          Class & Section Allocation
        </h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create Class / Section</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                Department
              </label>
              <select
                value={department}
                onChange={(e) => {
                  const nextDept = e.target.value;
                  setDepartment(nextDept);
                  if (className.startsWith("HSC ")) {
                    setClassName(`HSC ${nextDept}`);
                  }
                }}
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
              >
                {departmentOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                Class / Program
              </label>
              <input
                type="text"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="e.g. HSC Science"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                Year / Level
              </label>
              <input
                type="text"
                value={shortClass}
                onChange={(e) => setShortClass(e.target.value)}
                placeholder="e.g. 1st Yr"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                Section
              </label>
              <input
                type="text"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                placeholder="e.g. A, B, C"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                Room No
              </label>
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="e.g. 305"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                Seat Capacity
              </label>
              <input
                type="number"
                min={5}
                max={200}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                placeholder="45"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13.5px]"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                Class Teacher
              </label>
              <select
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
              >
                {state.teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} ({t.department})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <Button type="submit" variant="gold" className="w-full">
                <Plus className="w-4 h-4" />
                Add Section
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Department filter strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setDeptFilter("All")}
            className={`px-3 py-1.5 rounded-[4px] text-[12.5px] font-semibold border cursor-pointer transition-colors ${
              deptFilter === "All"
                ? "bg-[#16233F] text-white border-[#16233F] dark:bg-[#C99B3B] dark:text-[#16233F] dark:border-[#C99B3B]"
                : "bg-white dark:bg-[#111B2E] text-[#5B6478] dark:text-[#CBD5E1] border-[#DFD8C6] dark:border-[#253452] hover:border-[#B8892B]"
            }`}
          >
            All Departments ({state.classes.length})
          </button>
          {departmentOptions.map((dept) => {
            const count = state.classes.filter((c) => (c.department || "Science") === dept).length;
            return (
              <button
                key={dept}
                type="button"
                onClick={() => setDeptFilter(dept)}
                className={`px-3 py-1.5 rounded-[4px] text-[12.5px] font-semibold border cursor-pointer transition-colors ${
                  deptFilter === dept
                    ? "bg-[#16233F] text-white border-[#16233F] dark:bg-[#C99B3B] dark:text-[#16233F] dark:border-[#C99B3B]"
                    : "bg-white dark:bg-[#111B2E] text-[#5B6478] dark:text-[#CBD5E1] border-[#DFD8C6] dark:border-[#253452] hover:border-[#B8892B]"
                }`}
              >
                {dept} ({count})
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
        {filteredClasses.map((c) => {
          const sectionCode = `${c.shortClass} · ${c.section}`;
          const sectionDept = c.department || "Science";
          const enrolled = state.students.filter((s) => s.classSection === sectionCode).length;
          const sectionSlots = state.routineSlots
            .filter((r) => r.classSection === sectionCode)
            .sort((a, b) => a.period - b.period);

          return (
            <Card key={c.id}>
              <CardHeader>
                <div className="flex items-center gap-2 min-w-0">
                  <CardTitle className="truncate">{sectionCode}</CardTitle>
                  <StatusTag tone="gold">{sectionDept}</StatusTag>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <StatusTag tone="navy">Room {c.room}</StatusTag>
                  <Tooltip label="Edit room & capacity" side="top" align="right">
                    <button
                      type="button"
                      onClick={() => {
                        setEditClassTarget(c);
                        setEditRoom(c.room);
                        setEditCapacity(c.capacity);
                      }}
                      aria-label={`Edit ${sectionCode} room and capacity`}
                      className="p-1 rounded-[4px] text-[#8C95A8] hover:text-[#16233F] dark:hover:text-[#F1F5F9] hover:bg-[#ECE7D9]/70 dark:hover:bg-[#1E2C47] cursor-pointer transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </Tooltip>
                  <Tooltip label="Delete class section" side="top" align="right">
                    <button
                      type="button"
                      onClick={() => setDeleteClassTarget(c)}
                      aria-label={`Delete ${sectionCode}`}
                      className="p-1 rounded-[4px] text-[#8C95A8] hover:text-[#A6402A] hover:bg-[#FBEAE6]/60 dark:hover:bg-[#2F1512] cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </Tooltip>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-[13.5px]">
                <div className="flex items-center justify-between text-[13px] px-2.5 py-1.5 rounded-[4px] bg-[#FAF8F3] dark:bg-[#0E1729] border border-[#ECE7D9] dark:border-[#1E2C47]">
                  <span className="font-medium text-[#16233F] dark:text-[#E2E8F0] truncate">
                    {c.className}
                  </span>
                  <span className="font-mono font-semibold text-[#5B6478] dark:text-[#94A3B8] shrink-0">
                    {enrolled} / {c.capacity} seats
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                      Department
                    </label>
                    <select
                      value={sectionDept}
                      onChange={(e) => {
                        updateClassSection(c.id, { department: e.target.value });
                      }}
                      className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px]"
                    >
                      {departmentOptions.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                      Class Teacher
                    </label>
                    <select
                      value={c.classTeacherId}
                      onChange={(e) => {
                        const nextTeacher = state.teachers.find((t) => t.id === e.target.value);
                        if (nextTeacher) {
                          updateClassSection(c.id, {
                            classTeacherId: nextTeacher.id,
                            classTeacherName: nextTeacher.fullName,
                          });
                        }
                      }}
                      className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[12.5px]"
                    >
                      {state.teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Compact Section Period, Time Slot & Assigned Teacher Schedule */}
                <div className="pt-2.5 border-t border-[#ECE7D9] dark:border-[#1E2C47] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-bold text-[#16233F] dark:text-[#E2E8F0] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#B8892B]" />
                      Periods & Teachers ({sectionSlots.length})
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => openAddPeriodModal(sectionCode, sectionSlots.length, c.classTeacherId)}
                      className="h-7 px-2 text-[12px]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Slot
                    </Button>
                  </div>

                  {sectionSlots.length === 0 ? (
                    <div className="p-2.5 rounded-[4px] border border-dashed border-[#DFD8C6] dark:border-[#253452] text-[12px] text-[#5B6478] dark:text-[#94A3B8]">
                      No periods assigned yet. Click Add Slot to set period, time & teacher.
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {sectionSlots.map((slot) => (
                        <div
                          key={slot.id}
                          title={`Sat: ${slot.sat} | Sun: ${slot.sun} | Mon: ${slot.mon} | Tue: ${slot.tue} | Wed: ${slot.wed} | Thu: ${slot.thu || "—"}`}
                          className="px-2.5 py-1.5 rounded-[4px] border border-[#E2DBC8] dark:border-[#253452] bg-[#FAF8F3] dark:bg-[#0E1729] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded-[3px] bg-[#16233F] text-[#E9CE8E] shrink-0">
                              P{slot.period}
                            </span>
                            <div className="min-w-0">
                              <div className="text-[13px] font-semibold text-[#16233F] dark:text-[#E2E8F0] truncate flex items-center gap-1">
                                <UserCheck className="w-3.5 h-3.5 text-[#2E7D4F] shrink-0" />
                                <span className="truncate">{slot.teacherName || "Unassigned"}</span>
                              </div>
                              <div className="text-[12px] text-[#B8892B] font-medium">
                                {slot.time}
                                {slot.room ? ` · ${slot.room}` : ""}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <Tooltip label="Edit period & teacher" side="top" align="right">
                              <button
                                type="button"
                                onClick={() => openEditPeriodModal(slot)}
                                aria-label={`Edit Period ${slot.period}`}
                                className="p-1 rounded-[4px] text-[#8C95A8] hover:text-[#16233F] dark:hover:text-[#F1F5F9] hover:bg-[#ECE7D9]/70 dark:hover:bg-[#1E2C47] cursor-pointer transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </Tooltip>
                            <Tooltip label="Delete period slot" side="top" align="right">
                              <button
                                type="button"
                                onClick={() => setDeletePeriodTarget(slot)}
                                aria-label={`Delete Period ${slot.period}`}
                                className="p-1 rounded-[4px] text-[#8C95A8] hover:text-[#A6402A] hover:bg-[#FBEAE6]/60 dark:hover:bg-[#2F1512] cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </Tooltip>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Quick Edit Room & Capacity Modal */}
      <Dialog
        open={Boolean(editClassTarget)}
        onClose={() => setEditClassTarget(null)}
        title={`Edit Section Details · ${editClassTarget ? `${editClassTarget.shortClass} · ${editClassTarget.section}` : ""}`}
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleSaveClassEdit} className="space-y-3">
          <div>
            <label className="block text-[12px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
              Room Number
            </label>
            <input
              type="text"
              value={editRoom}
              onChange={(e) => setEditRoom(e.target.value)}
              className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
              Seat Capacity
            </label>
            <input
              type="number"
              min={5}
              max={200}
              value={editCapacity}
              onChange={(e) => setEditCapacity(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13.5px]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditClassTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="gold" size="sm">
              Save Changes
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Add / Edit Section Period, Time Slot & Assigned Teacher Modal */}
      <Dialog
        open={Boolean(periodModalSection)}
        onClose={() => {
          setPeriodModalSection(null);
          setEditingSlotId(null);
        }}
        title={
          editingSlotId
            ? `Edit Period & Teacher · ${periodModalSection}`
            : `Assign Period, Time & Teacher · ${periodModalSection}`
        }
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSavePeriodSlot} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[12px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                Period No
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={slotPeriod}
                onChange={(e) => setSlotPeriod(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13.5px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                Time Slot
              </label>
              <input
                type="text"
                value={slotTime}
                onChange={(e) => setSlotTime(e.target.value)}
                placeholder="e.g. 9:00–9:45"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] font-mono text-[13.5px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                Room / Lab
              </label>
              <input
                type="text"
                value={slotRoom}
                onChange={(e) => setSlotRoom(e.target.value)}
                placeholder="e.g. Room 204 / Lab 2"
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-bold text-[#16233F] dark:text-[#E2E8F0] mb-1">
                Assigned Teacher
              </label>
              <select
                value={slotTeacherId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSlotTeacherId(nextId);
                  if (!editingSlotId) {
                    const tObj = state.teachers.find((t) => t.id === nextId);
                    if (tObj?.subject) applySubjectToAllDays(tObj.subject);
                  }
                }}
                className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              >
                <option value="">Unassigned</option>
                {state.teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} ({t.subject})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[12px] font-bold text-[#16233F] dark:text-[#E2E8F0]">
              Weekly Subject Mapping (Sat – Thu)
            </span>
            <button
              type="button"
              onClick={() => applySubjectToAllDays(slotSat)}
              className="text-[12.5px] font-semibold text-[#B8892B] hover:underline cursor-pointer"
            >
              Apply "{slotSat || "Subject"}" to all 6 days
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                Saturday
              </label>
              <input
                value={slotSat}
                onChange={(e) => setSlotSat(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                Sunday
              </label>
              <input
                value={slotSun}
                onChange={(e) => setSlotSun(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                Monday
              </label>
              <input
                value={slotMon}
                onChange={(e) => setSlotMon(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                Tuesday
              </label>
              <input
                value={slotTue}
                onChange={(e) => setSlotTue(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                Wednesday
              </label>
              <input
                value={slotWed}
                onChange={(e) => setSlotWed(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                Thursday
              </label>
              <input
                value={slotThu}
                onChange={(e) => setSlotThu(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13px]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setPeriodModalSection(null);
                setEditingSlotId(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" variant="gold">
              {editingSlotId ? "Update Period & Teacher" : "Save Period & Teacher"}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteClassTarget)}
        onClose={() => setDeleteClassTarget(null)}
        onConfirm={async () => {
          if (deleteClassTarget) await deleteClassSection(deleteClassTarget.id);
        }}
        title="Delete Class Section"
        message={`Remove section "${deleteClassTarget ? `${deleteClassTarget.shortClass} · ${deleteClassTarget.section}` : ""}"? Student profiles will remain in the ledger.`}
        confirmLabel="Delete Section"
        tone="danger"
      />

      <ConfirmDialog
        open={Boolean(deletePeriodTarget)}
        onClose={() => setDeletePeriodTarget(null)}
        onConfirm={async () => {
          if (deletePeriodTarget) await deleteRoutineSlot(deletePeriodTarget.id);
        }}
        title="Delete Section Period Slot"
        message={`Remove Period ${deletePeriodTarget?.period || ""} (${deletePeriodTarget?.time || ""}) from ${deletePeriodTarget?.classSection || ""}? This will also update the Weekly Class Routine.`}
        confirmLabel="Delete Slot"
        tone="danger"
      />
    </div>
  );
}

