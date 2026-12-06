import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import type { DutyTask, TaskStatus } from '../types/task';
import {
  Clock,
  Calendar,
  MapPin,
  UserCheck,
  RefreshCw,
  Play,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  ArrowLeftRight,
  X,
  List,
  CalendarDays,
} from 'lucide-react';

import {
  CALENDAR_DAYS,
  CALENDAR_HOURS,
  getWeekdayCodeFromDate,
  slotsOverlap,
} from '../utils/calendarHelpers';

const STATUS_BADGE_MAP: Record<TaskStatus, string> = {
  PENDING: 'bg-blue-50 text-blue-700 border-blue-200',
  IN_PROGRESS: 'bg-amber-50 text-amber-700 border-amber-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  SWAPPED: 'bg-purple-50 text-purple-700 border-purple-200',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200',
};

const CALENDAR_CARD_MAP: Record<TaskStatus, string> = {
  PENDING: 'bg-blue-50/90 border-blue-200 text-blue-900',
  IN_PROGRESS: 'bg-amber-50/90 border-amber-200 text-amber-900',
  COMPLETED: 'bg-emerald-50/90 border-emerald-200 text-emerald-900',
  SWAPPED: 'bg-purple-50/90 border-purple-200 text-purple-900',
  CANCELLED: 'bg-slate-100 border-slate-200 text-slate-600',
};

function sortByDateTimeAsc(a: DutyTask, b: DutyTask): number {
  const dateCmp = a.scheduled_date.localeCompare(b.scheduled_date);
  if (dateCmp !== 0) return dateCmp;
  return a.start_time.localeCompare(b.start_time);
}

function sortByDateTimeDesc(a: DutyTask, b: DutyTask): number {
  return sortByDateTimeAsc(b, a);
}

export const StudentDuties: React.FC = () => {
  const { user } = useAuth();
  const [duties, setDuties] = useState<DutyTask[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [expandedNoteId, setExpandedNoteId] = useState<string | null>(null);
  const [swapModalTask, setSwapModalTask] = useState<DutyTask | null>(null);
  const [selectedDutyModal, setSelectedDutyModal] = useState<DutyTask | null>(null);
  const [swapReason, setSwapReason] = useState<string>('');
  const [submittingSwap, setSubmittingSwap] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchStudentDuties = async () => {
    setLoading(true);
    try {
      const data = await api.listTasks();
      const myDuties = user
        ? data.filter(
            (t) =>
              !t.student_id ||
              t.student_id === user.id ||
              (user.dept_id === 'SOD-2024-001' && t.student_id === 'mock-1')
          )
        : data;
      setDuties(myDuties);
    } catch (err) {
      console.error('Error fetching student duties:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudentDuties();
  }, [user?.id]);

  const handleStatusUpdate = async (taskId: string, newStatus: TaskStatus) => {
    setUpdatingTaskId(taskId);
    setFeedback(null);
    try {
      const customNote = noteInputs[taskId]?.trim();
      const updated = await api.updateTaskStatus(
        taskId,
        newStatus,
        customNote ? customNote : undefined
      );
      setDuties((prev) => prev.map((d) => (d.id === taskId ? updated : d)));
      setNoteInputs((prev) => ({ ...prev, [taskId]: '' }));
      setExpandedNoteId(null);
      setFeedback({
        type: 'success',
        text: `Task "${updated.title}" marked as ${newStatus.replace('_', ' ')}.`,
      });
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err.message || 'Failed to update task status.',
      });
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const handleSwapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!swapModalTask || !swapReason.trim()) return;
    setSubmittingSwap(true);
    setFeedback(null);
    try {
      await api.createSwap(swapModalTask.id, swapReason.trim());
      setDuties((prev) =>
        prev.map((d) => (d.id === swapModalTask.id ? { ...d, status: 'SWAPPED' } : d))
      );
      setFeedback({
        type: 'success',
        text: `Shift swap request broadcasted for "${swapModalTask.title}".`,
      });
      setSwapModalTask(null);
      setSwapReason('');
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err.message || 'Failed to create shift swap request.',
      });
    } finally {
      setSubmittingSwap(false);
    }
  };

  if (!user) return null;

  const upcomingDuties = duties
    .filter((d) => d.status !== 'COMPLETED' && d.status !== 'CANCELLED')
    .sort(sortByDateTimeAsc);

  const completedDuties = duties
    .filter((d) => d.status === 'COMPLETED' || d.status === 'CANCELLED')
    .sort(sortByDateTimeDesc);

  const renderDutyCard = (duty: DutyTask) => {
    const isUpdating = updatingTaskId === duty.id;
    const canStart = duty.status === 'PENDING';
    const canComplete = duty.status === 'PENDING' || duty.status === 'IN_PROGRESS';
    const canSwap = duty.status === 'PENDING';
    const isNoteOpen = expandedNoteId === duty.id;

    return (
      <div key={duty.id} className="p-5 hover:bg-slate-50/80 transition-colors">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                {duty.task_type} DUTY
              </span>
              <h3 className="text-sm font-bold text-slate-900">{duty.title}</h3>
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-600 flex-wrap">
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                Location: <strong className="text-slate-800">{duty.location}</strong>
              </span>
              <span className="flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                Supervisor: <strong className="text-slate-800">{duty.assigned_by}</strong>
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs font-mono text-slate-700 pt-1 flex-wrap">
              <span className="flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                Date: {duty.scheduled_date}
              </span>
              <span className="flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                Timing: {duty.start_time} - {duty.end_time}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-start md:items-end gap-2 self-start md:self-auto">
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold border ${
                STATUS_BADGE_MAP[duty.status] || STATUS_BADGE_MAP.PENDING
              }`}
            >
              {duty.status.replace('_', ' ')}
            </span>

            {(canStart || canComplete || canSwap) && (
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setExpandedNoteId(isNoteOpen ? null : duty.id)}
                  disabled={isUpdating}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white text-slate-600 border border-slate-200 hover:bg-slate-100 transition-all cursor-pointer disabled:opacity-50"
                >
                  <MessageSquare className="w-3 h-3" />
                  <span>{isNoteOpen ? 'Hide Note' : 'Add Note'}</span>
                </button>

                {canSwap && (
                  <button
                    type="button"
                    onClick={() => {
                      setSwapModalTask(duty);
                      setSwapReason('');
                    }}
                    disabled={isUpdating}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <ArrowLeftRight className="w-3 h-3" />
                    <span>Request Swap</span>
                  </button>
                )}

                {canStart && (
                  <button
                    type="button"
                    onClick={() => handleStatusUpdate(duty.id, 'IN_PROGRESS')}
                    disabled={isUpdating}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-2xs transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Play className="w-3 h-3" />
                    <span>{isUpdating ? 'Updating...' : 'Start Duty'}</span>
                  </button>
                )}

                {canComplete && (
                  <button
                    type="button"
                    onClick={() => handleStatusUpdate(duty.id, 'COMPLETED')}
                    disabled={isUpdating}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition-all cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>{isUpdating ? 'Updating...' : 'Mark Completed'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {isNoteOpen && (canStart || canComplete) && (
          <div className="mt-3 p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
            <label
              htmlFor={`note-${duty.id}`}
              className="block text-[11px] font-semibold text-slate-700"
            >
              Optional Log / Completion Notes
            </label>
            <input
              id={`note-${duty.id}`}
              type="text"
              value={noteInputs[duty.id] || ''}
              onChange={(e) =>
                setNoteInputs((prev) => ({ ...prev, [duty.id]: e.target.value }))
              }
              placeholder="e.g., Calibrated lab oscilloscopes and logged attendance..."
              className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        )}

        {duty.log_notes && (
          <div className="mt-3 p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600">
            <strong>Notes / Instructions:</strong> {duty.log_notes}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Clock className="w-5 h-5 text-indigo-600" />
            My Duty Schedule & Timetable
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track upcoming duties, update progress, log completion notes, or switch to calendar view
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {/* List / Calendar Tab Switcher */}
          <div
            role="tablist"
            aria-label="Duty view mode"
            className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>List</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'calendar'}
              onClick={() => setViewMode('calendar')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'calendar'
                  ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Calendar</span>
            </button>
          </div>

          <button
            onClick={fetchStudentDuties}
            className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300 shadow-xs transition-all cursor-pointer"
            title="Refresh Duties"
            aria-label="Refresh Duties"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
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

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 shadow-xs">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
          <p className="text-xs">Loading duty schedule...</p>
        </div>
      ) : duties.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 shadow-xs">
          <Clock className="w-8 h-8 mx-auto text-slate-400 mb-2" />
          <p className="text-xs">No duty tasks currently assigned.</p>
        </div>
      ) : viewMode === 'list' ? (
        <div className="space-y-6">
          {/* Upcoming & Active Duties (Top) */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-indigo-600"></span>
                Upcoming & Active Duties
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                {upcomingDuties.length}
              </span>
            </div>

            {upcomingDuties.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No upcoming or in-progress duties right now.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {upcomingDuties.map(renderDutyCard)}
              </div>
            )}
          </div>

          {/* Completed & Past Duties (Bottom) */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                Completed & Past Duties
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                {completedDuties.length}
              </span>
            </div>

            {completedDuties.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No completed duties yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {completedDuties.map(renderDutyCard)}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Hourly Calendar Grid View */
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-indigo-600" />
                Weekly Duty Timetable Grid
              </h3>
              <p className="text-[11px] text-slate-500">
                Click any duty block to view details, log notes, or update status
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-blue-500"></span> Pending
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500"></span> In Progress
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500"></span> Completed
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-purple-500"></span> Swapped
              </span>
            </div>
          </div>

          <div className="border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="w-20 p-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200">
                      Time
                    </th>
                    {CALENDAR_DAYS.map((day) => (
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
                  {CALENDAR_HOURS.map((hour) => {
                    const hourLabel = `${String(hour).padStart(2, '0')}:00`;
                    return (
                      <tr key={hour} className="divide-x divide-slate-100">
                        <td className="p-2.5 text-[11px] font-mono font-semibold text-slate-500 bg-slate-50/70 align-top">
                          {hourLabel}
                        </td>
                        {CALENDAR_DAYS.map((day) => {
                          const slotDuties = duties.filter(
                            (d) =>
                              getWeekdayCodeFromDate(d.scheduled_date) === day &&
                              slotsOverlap(hour, d.start_time, d.end_time)
                          );

                          return (
                            <td key={`${day}-${hour}`} className="p-1.5 align-top h-14">
                              <div className="space-y-1">
                                {slotDuties.map((duty) => (
                                  <button
                                    key={`${duty.id}-${hour}`}
                                    type="button"
                                    onClick={() => setSelectedDutyModal(duty)}
                                    title={`${duty.title} (${duty.start_time} - ${duty.end_time}) • ${duty.location}`}
                                    className={`w-full text-left px-2 py-1 rounded-md border text-[10px] font-semibold truncate cursor-pointer hover:brightness-95 transition-all ${
                                      CALENDAR_CARD_MAP[duty.status] || CALENDAR_CARD_MAP.PENDING
                                    }`}
                                  >
                                    {duty.title}
                                  </button>
                                ))}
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
          </div>
        </div>
      )}

      {/* Quick Duty Action Modal (from Calendar Grid) */}
      {selectedDutyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {selectedDutyModal.task_type}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                    STATUS_BADGE_MAP[selectedDutyModal.status] || STATUS_BADGE_MAP.PENDING
                  }`}
                >
                  {selectedDutyModal.status.replace('_', ' ')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDutyModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close duty modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <h3 className="text-base font-bold text-slate-900">{selectedDutyModal.title}</h3>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">Date</span>
                  <span className="font-mono font-semibold text-slate-800">{selectedDutyModal.scheduled_date}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">Timing</span>
                  <span className="font-mono font-semibold text-slate-800">
                    {selectedDutyModal.start_time} - {selectedDutyModal.end_time}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">Location</span>
                  <span className="font-semibold text-slate-800">{selectedDutyModal.location}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">Supervisor</span>
                  <span className="font-semibold text-slate-800">{selectedDutyModal.assigned_by}</span>
                </div>
              </div>

              {selectedDutyModal.log_notes && (
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600">
                  <strong>Notes:</strong> {selectedDutyModal.log_notes}
                </div>
              )}
            </div>

            {(selectedDutyModal.status === 'PENDING' || selectedDutyModal.status === 'IN_PROGRESS') && (
              <div className="space-y-3 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Optional Log / Completion Notes
                  </label>
                  <input
                    type="text"
                    value={noteInputs[selectedDutyModal.id] || ''}
                    onChange={(e) =>
                      setNoteInputs((prev) => ({
                        ...prev,
                        [selectedDutyModal.id]: e.target.value,
                      }))
                    }
                    placeholder="e.g., Completed lab prep and attendance log..."
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 flex-wrap">
                  {selectedDutyModal.status === 'PENDING' && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = selectedDutyModal;
                        setSelectedDutyModal(null);
                        setSwapModalTask(target);
                        setSwapReason('');
                      }}
                      className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>Request Swap</span>
                    </button>
                  )}

                  {selectedDutyModal.status === 'PENDING' && (
                    <button
                      type="button"
                      disabled={updatingTaskId === selectedDutyModal.id}
                      onClick={async () => {
                        const id = selectedDutyModal.id;
                        await handleStatusUpdate(id, 'IN_PROGRESS');
                        setSelectedDutyModal(null);
                      }}
                      className="flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white cursor-pointer disabled:opacity-50"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Start Duty</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={updatingTaskId === selectedDutyModal.id}
                    onClick={async () => {
                      const id = selectedDutyModal.id;
                      await handleStatusUpdate(id, 'COMPLETED');
                      setSelectedDutyModal(null);
                    }}
                    className="flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Mark Completed</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Shift Swap Request Modal */}
      {swapModalTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ArrowLeftRight className="w-4 h-4 text-indigo-600" />
                Request Shift Swap
              </h3>
              <button
                type="button"
                onClick={() => setSwapModalTask(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
              <div className="font-bold text-slate-900">{swapModalTask.title}</div>
              <div className="text-slate-500 font-mono">
                {swapModalTask.scheduled_date} • {swapModalTask.start_time} - {swapModalTask.end_time}
              </div>
            </div>

            <form onSubmit={handleSwapSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason for Swap Broadcast
                </label>
                <textarea
                  rows={3}
                  required
                  value={swapReason}
                  onChange={(e) => setSwapReason(e.target.value)}
                  placeholder="e.g., Schedule overlap with PHY202 makeup lecture..."
                  className="w-full p-3 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSwapModalTask(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingSwap || !swapReason.trim()}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  {submittingSwap ? 'Broadcasting...' : 'Broadcast Swap Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
