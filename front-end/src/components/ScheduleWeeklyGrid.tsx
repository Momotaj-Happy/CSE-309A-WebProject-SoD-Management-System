import React, { useState } from 'react';
import type { Course, UnavailableSlot } from '../services/api';
import { Calendar, PlusCircle, Trash2, Plus } from 'lucide-react';
import { UnavailableSlotModal } from './UnavailableSlotModal';
import {
  CALENDAR_DAYS,
  CALENDAR_HOURS,
  getCourseDays,
  slotsOverlap,
} from '../utils/calendarHelpers';

interface ScheduleWeeklyGridProps {
  courses: Course[];
  unavailableSlots: UnavailableSlot[];
  onRefresh: () => void;
  onDeleteSlot?: (slotId: string) => void;
  onDeleteCourse?: (courseId: string) => void;
  isReadOnly?: boolean;
}

export const ScheduleWeeklyGrid: React.FC<ScheduleWeeklyGridProps> = ({
  courses,
  unavailableSlots,
  onRefresh,
  onDeleteSlot,
  onDeleteCourse,
  isReadOnly = false,
}) => {
  const [modalSlot, setModalSlot] = useState<{
    day: string;
    startTime: string;
    endTime: string;
  } | null>(null);

  const openModalForSlot = (day: string, hour?: number) => {
    const startH = hour !== undefined ? `${String(hour).padStart(2, '0')}:00` : '10:00';
    const endH = hour !== undefined ? `${String(hour + 1).padStart(2, '0')}:00` : '12:00';
    setModalSlot({ day, startTime: startH, endTime: endH });
  };

  const getSlotItems = (day: string, hour: number) => {
    const dayCourses = courses.filter((c) => {
      if (!getCourseDays(c.days).includes(day)) return false;
      if (!c.time.includes('-')) return false;
      const [cs, ce] = c.time.split('-');
      return slotsOverlap(hour, cs, ce);
    });

    const daySlots = unavailableSlots.filter(
      (s) =>
        s.day.toUpperCase().trim() === day &&
        slotsOverlap(hour, s.start_time, s.end_time)
    );

    return { dayCourses, daySlots };
  };

  return (
    <div className="space-y-4">
      {/* Grid Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-600" />
            Weekly Academic & Availability Grid
          </h3>
          <p className="text-[11px] text-slate-500">
            Hourly view of your enrolled classes and unavailable windows
            {!isReadOnly ? ' — click any open slot to mark unavailable' : ''}
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-3 text-[11px] text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500"></span>
              Class
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-500"></span>
              Unavailable
            </span>
          </div>

          {!isReadOnly && (
            <button
              onClick={() => openModalForSlot('MON')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Mark Unavailable Slot</span>
            </button>
          )}
        </div>
      </div>

      {/* Hourly 7-Day Grid */}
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
                      const { dayCourses, daySlots } = getSlotItems(day, hour);
                      const isEmpty = dayCourses.length === 0 && daySlots.length === 0;

                      return (
                        <td
                          key={`${day}-${hour}`}
                          onClick={() => {
                            if (!isReadOnly) openModalForSlot(day, hour);
                          }}
                          className={`p-1.5 align-top h-14 transition-colors group ${
                            !isReadOnly ? 'hover:bg-rose-50/40 cursor-pointer' : ''
                          }`}
                        >
                          <div className="space-y-1">
                            {dayCourses.map((c) => (
                              <div
                                key={`${c.id}-${day}-${hour}`}
                                onClick={(e) => e.stopPropagation()}
                                title={`${c.id}: ${c.name} (${c.time}, Room ${c.room})`}
                                className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-[10px] font-semibold text-indigo-800"
                              >
                                <span className="truncate">
                                  {c.id} • {c.room}
                                </span>
                                {!isReadOnly && onDeleteCourse && (
                                  <button
                                    type="button"
                                    onClick={() => onDeleteCourse(c.id)}
                                    className="text-indigo-400 hover:text-indigo-700 cursor-pointer flex-shrink-0"
                                    title="Remove course from schedule"
                                    aria-label={`Remove ${c.id}`}
                                  >
                                    <Trash2 className="w-2.5 h-2.5" />
                                  </button>
                                )}
                              </div>
                            ))}

                            {daySlots.map((s) => (
                              <div
                                key={`${s.id}-${hour}`}
                                onClick={(e) => e.stopPropagation()}
                                title={`${s.note} (${s.start_time} - ${s.end_time})`}
                                className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-[10px] font-semibold text-rose-800"
                              >
                                <span className="truncate">{s.note || 'Unavailable'}</span>
                                {!isReadOnly && onDeleteSlot && (
                                  <button
                                    type="button"
                                    onClick={() => onDeleteSlot(s.id)}
                                    className="text-rose-400 hover:text-rose-700 cursor-pointer flex-shrink-0"
                                    title="Delete unavailable slot"
                                    aria-label="Delete unavailable slot"
                                  >
                                    <Trash2 className="w-2.5 h-2.5" />
                                  </button>
                                )}
                              </div>
                            ))}

                            {isEmpty && !isReadOnly && (
                              <div className="opacity-0 group-hover:opacity-100 flex items-center justify-center text-[10px] font-semibold text-rose-600 py-2 transition-opacity">
                                <Plus className="w-3 h-3 mr-0.5" /> Block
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
      </div>

      {/* Add Unavailable Slot Modal */}
      {modalSlot && (
        <UnavailableSlotModal
          initialDay={modalSlot.day}
          initialStartTime={modalSlot.startTime}
          initialEndTime={modalSlot.endTime}
          onClose={() => setModalSlot(null)}
          onSuccess={() => {
            setModalSlot(null);
            onRefresh();
          }}
        />
      )}
    </div>
  );
};
