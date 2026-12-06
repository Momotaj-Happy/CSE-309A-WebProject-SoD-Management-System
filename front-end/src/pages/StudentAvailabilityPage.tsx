import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api, type Course, type UnavailableSlot } from '../services/api';
import { ScheduleWeeklyGrid } from '../components/ScheduleWeeklyGrid';
import { CalendarDays, RefreshCw } from 'lucide-react';

export const StudentAvailabilityPage: React.FC = () => {
  const { user } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [unavailableSlots, setUnavailableSlots] = useState<UnavailableSlot[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSchedule = async () => {
    setLoading(true);
    try {
      const res = await api.getSchedule();
      setCourses(res.courses || []);
      setUnavailableSlots(res.unavailable_slots || []);
    } catch (err) {
      console.error('Error loading student schedule:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchSchedule();
    }
  }, [user?.id]);

  const handleDeleteSlot = async (slotId: string) => {
    try {
      await api.deleteUnavailableSlot(slotId);
      fetchSchedule();
    } catch (err: any) {
      alert(err.message || 'Failed to delete unavailable slot');
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    try {
      await api.deleteCourse(courseId);
      fetchSchedule();
    } catch (err: any) {
      alert(err.message || 'Failed to remove course');
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-indigo-600" />
            My Weekly Academic & Availability Grid
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage your enrolled IRAS classes and custom unavailable windows used for duty conflict detection
          </p>
        </div>

        <button
          onClick={fetchSchedule}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-xs transition-all cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Grid</span>
        </button>
      </div>

      {/* Weekly Grid Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-xs text-slate-500">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto text-indigo-600 mb-2" />
            Loading your weekly academic & availability grid...
          </div>
        ) : (
          <ScheduleWeeklyGrid
            courses={courses}
            unavailableSlots={unavailableSlots}
            onRefresh={fetchSchedule}
            onDeleteSlot={handleDeleteSlot}
            onDeleteCourse={handleDeleteCourse}
          />
        )}
      </div>
    </div>
  );
};
