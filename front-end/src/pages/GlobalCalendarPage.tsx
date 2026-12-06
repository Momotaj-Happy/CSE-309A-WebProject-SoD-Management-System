import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api, type Course, type UnavailableSlot } from '../services/api';
import type { User } from '../types/user';
import type { DutyTask, TaskType } from '../types/task';
import {
  CalendarRange,
  RefreshCw,
  Plus,
  X,
  CheckCircle2,
  AlertCircle,
  Clock,
  Users,
} from 'lucide-react';

import {
  CALENDAR_DAYS as DAYS,
  CALENDAR_HOURS as HOURS,
  getCourseDays,
  getNextDateForDay,
  getWeekdayCodeFromDate,
  parseTimeMinutes,
} from '../utils/calendarHelpers';

interface StudentScheduleEntry {
  student: User;
  courses: Course[];
  unavailableSlots: UnavailableSlot[];
}

export const GlobalCalendarPage: React.FC = () => {
  const { user } = useAuth();
  const [students, setStudents] = useState<User[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('ALL');
  const [schedulesByStudent, setSchedulesByStudent] = useState<Record<string, StudentScheduleEntry>>({});
  const [tasks, setTasks] = useState<DutyTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Assign modal state
  const [slotModalOpen, setSlotModalOpen] = useState(false);
  const [modalStudentId, setModalStudentId] = useState('');
  const [modalDate, setModalDate] = useState('');
  const [modalStartTime, setModalStartTime] = useState('09:00');
  const [modalEndTime, setModalEndTime] = useState('10:00');
  const [modalTitle, setModalTitle] = useState('');
  const [modalTaskType, setModalTaskType] = useState<TaskType>('LAB');
  const [modalLocation, setModalLocation] = useState('');
  const [modalHourlyRate, setModalHourlyRate] = useState('18.50');
  const [modalError, setModalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadCalendarData = async () => {
    setLoading(true);
    try {
      const [studentList, taskList] = await Promise.all([
        api.listUsers('STUDENT'),
        api.listTasks(),
      ]);
      setStudents(studentList);
      setTasks(taskList);

      const entries: Record<string, StudentScheduleEntry> = {};
      await Promise.all(
        studentList.map(async (student) => {
          try {
            const sched = await api.getStudentSchedule(student.id);
            entries[student.id] = {
              student,
              courses: sched.courses || [],
              unavailableSlots: sched.unavailable_slots || [],
            };
          } catch {
            entries[student.id] = { student, courses: [], unavailableSlots: [] };
          }
        })
      );
      setSchedulesByStudent(entries);
    } catch (err) {
      console.error('Error loading global calendar:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCalendarData();
  }, []);

  const openAssignModal = (dayCode: string, hour: number) => {
    const startH = `${String(hour).padStart(2, '0')}:00`;
    const endH = `${String(hour + 1).padStart(2, '0')}:00`;
    const defaultStudent =
      selectedStudentId !== 'ALL'
        ? selectedStudentId
        : students[0]?.id || '';

    setModalStudentId(defaultStudent);
    setModalDate(getNextDateForDay(dayCode));
    setModalStartTime(startH);
    setModalEndTime(endH);
    setModalTitle('');
    setModalTaskType('LAB');
    setModalLocation('');
    setModalHourlyRate('18.50');
    setModalError(null);
    setSlotModalOpen(true);
  };

  const handleAssignDuty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalStudentId || !modalTitle.trim() || !modalLocation.trim()) return;
    setSubmitting(true);
    setModalError(null);
    try {
      await api.createTask({
        title: modalTitle.trim(),
        task_type: modalTaskType,
        location: modalLocation.trim(),
        scheduled_date: modalDate,
        start_time: modalStartTime,
        end_time: modalEndTime,
        hourly_rate: parseFloat(modalHourlyRate) || 18.5,
        student_id: modalStudentId,
        assigned_by: user?.full_name || 'Faculty Member',
      });
      const targetStudent = students.find((s) => s.id === modalStudentId);
      setSlotModalOpen(false);
      setFeedback({
        type: 'success',
        text: `Duty "${modalTitle.trim()}" assigned to ${targetStudent?.full_name || 'student'} on ${modalDate} (${modalStartTime} - ${modalEndTime}).`,
      });
      await loadCalendarData();
      setTimeout(() => setFeedback(null), 5000);
    } catch (err: any) {
      setModalError(err.message || 'Failed to assign duty (possible schedule conflict).');
    } finally {
      setSubmitting(false);
    }
  };

  const getSlotItems = (dayCode: string, hour: number) => {
    const slotStart = hour * 60;
    const slotEnd = (hour + 1) * 60;

    const visibleEntries =
      selectedStudentId === 'ALL'
        ? Object.values(schedulesByStudent)
        : schedulesByStudent[selectedStudentId]
        ? [schedulesByStudent[selectedStudentId]]
        : [];

    const courseBlocks: Array<{ label: string; sub: string }> = [];
    const unavailableBlocks: Array<{ label: string; sub: string }> = [];

    for (const entry of visibleEntries) {
      const prefix = selectedStudentId === 'ALL' ? `${entry.student.full_name.split(' ')[0]}: ` : '';

      for (const c of entry.courses) {
        if (!getCourseDays(c.days).includes(dayCode)) continue;
        if (!c.time.includes('-')) continue;
        const [cs, ce] = c.time.split('-').map(parseTimeMinutes);
        if (cs >= 0 && ce >= 0 && slotStart < ce && slotEnd > cs) {
          courseBlocks.push({ label: `${prefix}${c.id}`, sub: c.room });
        }
      }

      for (const u of entry.unavailableSlots) {
        if (u.day.toUpperCase().trim() !== dayCode) continue;
        const us = parseTimeMinutes(u.start_time);
        const ue = parseTimeMinutes(u.end_time);
        if (us >= 0 && ue >= 0 && slotStart < ue && slotEnd > us) {
          unavailableBlocks.push({ label: `${prefix}Unavailable`, sub: u.note });
        }
      }
    }

    const dutyBlocks: Array<{ label: string; sub: string; status: string }> = [];
    for (const t of tasks) {
      if (t.status === 'CANCELLED') continue;
      if (selectedStudentId !== 'ALL') {
        const selectedStudent = students.find((s) => s.id === selectedStudentId);
        const matchesStudent =
          t.student_id === selectedStudentId ||
          (selectedStudent?.dept_id === 'SOD-2024-001' && t.student_id === 'mock-1');
        if (!matchesStudent) continue;
      }
      if (getWeekdayCodeFromDate(t.scheduled_date) !== dayCode) continue;
      const ts = parseTimeMinutes(t.start_time);
      const te = parseTimeMinutes(t.end_time);
      if (ts >= 0 && te >= 0 && slotStart < te && slotEnd > ts) {
        const studentObj = students.find((s) => s.id === t.student_id);
        const studentTag =
          selectedStudentId === 'ALL' && studentObj
            ? `${studentObj.full_name.split(' ')[0]} • `
            : '';
        dutyBlocks.push({
          label: `${studentTag}${t.title}`,
          sub: t.location,
          status: t.status,
        });
      }
    }

    return { courseBlocks, unavailableBlocks, dutyBlocks };
  };

  if (!user) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <CalendarRange className="w-5 h-5 text-indigo-600" />
            Global Weekly Availability & Duty Calendar
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Inspect student academic schedules across the department and click any time slot to assign a duty directly
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1.5 shadow-xs">
            <Users className="w-3.5 h-3.5 text-indigo-600" />
            <label htmlFor="global-student-filter" className="text-[11px] font-semibold text-slate-600">
              View:
            </label>
            <select
              id="global-student-filter"
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="text-xs font-semibold text-slate-900 bg-transparent focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Students Overview ({students.length})</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name} ({s.dept_id})
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={loadCalendarData}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-xs transition-all cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 flex-wrap text-xs bg-white border border-slate-200 rounded-xl px-4 py-2.5 shadow-2xs">
        <span className="font-semibold text-slate-500 text-[11px] uppercase tracking-wider">Legend:</span>
        <span className="flex items-center gap-1.5 text-slate-700">
          <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500"></span>
          Class / Lecture
        </span>
        <span className="flex items-center gap-1.5 text-slate-700">
          <span className="w-2.5 h-2.5 rounded-sm bg-rose-500"></span>
          Unavailable Slot
        </span>
        <span className="flex items-center gap-1.5 text-slate-700">
          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500"></span>
          Assigned Duty
        </span>
        <span className="flex items-center gap-1.5 text-slate-500 ml-auto text-[11px]">
          <Plus className="w-3.5 h-3.5 text-indigo-600" />
          Click any cell to assign a duty in that slot
        </span>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Hourly 7-Day Grid */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-500">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto text-indigo-600 mb-2" />
            Loading global academic & duty calendar...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="w-20 p-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200">
                    Time
                  </th>
                  {DAYS.map((day) => (
                    <th
                      key={day}
                      className="p-3 text-xs font-bold text-slate-800 text-center border-r border-slate-200 last:border-r-0"
                    >
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {HOURS.map((hour) => {
                  const hourLabel = `${String(hour).padStart(2, '0')}:00`;
                  return (
                    <tr key={hour} className="divide-x divide-slate-100">
                      <td className="p-2.5 text-[11px] font-mono font-semibold text-slate-500 bg-slate-50/70 align-top">
                        {hourLabel}
                      </td>
                      {DAYS.map((day) => {
                        const { courseBlocks, unavailableBlocks, dutyBlocks } = getSlotItems(day, hour);
                        const isEmpty =
                          courseBlocks.length === 0 &&
                          unavailableBlocks.length === 0 &&
                          dutyBlocks.length === 0;

                        return (
                          <td
                            key={`${day}-${hour}`}
                            onClick={() => openAssignModal(day, hour)}
                            title={`Click to assign duty on ${day} at ${hourLabel}`}
                            className="p-1.5 align-top min-h-[54px] h-14 hover:bg-indigo-50/40 transition-colors cursor-pointer group relative"
                          >
                            <div className="space-y-1">
                              {courseBlocks.map((cb, idx) => (
                                <div
                                  key={`c-${idx}`}
                                  className="px-1.5 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-[10px] font-semibold text-indigo-800 truncate"
                                  title={`${cb.label} (${cb.sub})`}
                                >
                                  {cb.label}
                                </div>
                              ))}
                              {unavailableBlocks.map((ub, idx) => (
                                <div
                                  key={`u-${idx}`}
                                  className="px-1.5 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-[10px] font-semibold text-rose-700 truncate"
                                  title={`${ub.label}: ${ub.sub}`}
                                >
                                  {ub.label}
                                </div>
                              ))}
                              {dutyBlocks.map((db, idx) => (
                                <div
                                  key={`d-${idx}`}
                                  className="px-1.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-emerald-800 truncate"
                                  title={`${db.label} @ ${db.sub} (${db.status})`}
                                >
                                  {db.label}
                                </div>
                              ))}
                              {isEmpty && (
                                <div className="opacity-0 group-hover:opacity-100 flex items-center justify-center text-[10px] font-semibold text-indigo-600 py-2 transition-opacity">
                                  <Plus className="w-3 h-3 mr-0.5" /> Assign
                                </div>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Assign Duty from Calendar Slot Modal */}
      {slotModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-600" />
                Assign Duty from Calendar Slot
              </h3>
              <button
                type="button"
                onClick={() => setSlotModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleAssignDuty} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assign to Student
                </label>
                <select
                  required
                  value={modalStudentId}
                  onChange={(e) => setModalStudentId(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.dept_id})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Duty Title
                  </label>
                  <input
                    type="text"
                    required
                    value={modalTitle}
                    onChange={(e) => setModalTitle(e.target.value)}
                    placeholder="e.g. CSE204 Lab Supervision"
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    required
                    value={modalLocation}
                    onChange={(e) => setModalLocation(e.target.value)}
                    placeholder="e.g. CENLAB2"
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Duty Type
                  </label>
                  <select
                    value={modalTaskType}
                    onChange={(e) => setModalTaskType(e.target.value as TaskType)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                  >
                    <option value="LAB">LAB DUTY</option>
                    <option value="EXAM">EXAM INVIGILATION</option>
                    <option value="FACULTY">FACULTY RESEARCH</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Hourly Rate ($)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={modalHourlyRate}
                    onChange={(e) => setModalHourlyRate(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={modalDate}
                    onChange={(e) => setModalDate(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Start</label>
                  <input
                    type="time"
                    required
                    value={modalStartTime}
                    onChange={(e) => setModalStartTime(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">End</label>
                  <input
                    type="time"
                    required
                    value={modalEndTime}
                    onChange={(e) => setModalEndTime(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSlotModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  {submitting ? 'Assigning...' : 'Assign Duty'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
