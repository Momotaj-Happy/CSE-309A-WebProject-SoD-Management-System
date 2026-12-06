import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { BillAuditTrailCard } from './BillAuditTrailCard';
import {
  DollarSign,
  Clock,
  CheckCircle2,
  FileText,
  Send,
  RefreshCw,
  AlertCircle,
  Calendar,
} from 'lucide-react';

const STATUS_BADGE_MAP: Record<string, string> = {
  DRAFT: 'bg-amber-50 text-amber-700 border-amber-200',
  SUBMITTED: 'bg-blue-50 text-blue-700 border-blue-200',
  VERIFIED: 'bg-purple-50 text-purple-700 border-purple-200',
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
};

const QUICK_MONTHS = [
  { value: '2026-06', label: 'June 2026' },
  { value: '2026-07', label: 'July 2026' },
  { value: '2026-08', label: 'August 2026' },
  { value: '2026-09', label: 'September 2026' },
];

export const StudentBillSummary: React.FC = () => {
  const { user } = useAuth();
  const [monthYear, setMonthYear] = useState<string>('2026-07');
  const [bill, setBill] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [editedHours, setEditedHours] = useState<Record<string, number>>({});
  const [submitNotes, setSubmitNotes] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadBillingData = async (targetMonth: string = monthYear) => {
    setLoading(true);
    try {
      const [currentData, historyData, auditData] = await Promise.all([
        api.getCurrentBill(targetMonth),
        api.getBillHistory(),
        api.getBillAuditLog(),
      ]);
      setBill(currentData);
      setHistory(historyData);
      setAuditLogs(auditData);
      const initialHours: Record<string, number> = {};
      for (const item of currentData?.items || []) {
        initialHours[item.task_id] = Number(item.hours) || 0;
      }
      setEditedHours(initialHours);
      setSubmitNotes(currentData?.status === 'DRAFT' ? currentData?.notes || '' : '');
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to load monthly bill' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBillingData(monthYear);
  }, [monthYear]);

  const isEditable = bill?.status === 'DRAFT' || bill?.status === 'REJECTED';

  const handleHoursChange = (taskId: string, rawVal: string) => {
    const parsed = parseFloat(rawVal);
    setEditedHours((prev) => ({
      ...prev,
      [taskId]: Number.isNaN(parsed) || parsed < 0 ? 0 : parsed,
    }));
  };

  const handleSubmitBill = async () => {
    if (!bill) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await api.submitBill(monthYear, submitNotes.trim() || undefined, editedHours);
      setFeedback({
        type: 'success',
        text: `Monthly duty bill for ${monthYear} submitted for Faculty verification!`,
      });
      await loadBillingData(monthYear);
      setTimeout(() => setFeedback(null), 5000);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to submit monthly bill' });
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) return null;

  const items = bill?.items || [];
  const computedTotalHours = items.reduce(
    (sum: number, item: any) => sum + (isEditable ? editedHours[item.task_id] ?? item.hours : item.hours),
    0
  );
  const computedTotalAmount = items.reduce((sum: number, item: any) => {
    const hrs = isEditable ? editedHours[item.task_id] ?? item.hours : item.hours;
    return sum + hrs * Number(item.hourly_rate || 0);
  }, 0);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-6">
        {/* Top Controls: Month Selection, Status & Refresh */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
              <Calendar className="w-3.5 h-3.5 text-indigo-600" />
              <label htmlFor="bill-month-select" className="text-[11px] font-semibold text-slate-600">
                Month:
              </label>
              <select
                id="bill-month-select"
                value={QUICK_MONTHS.some((m) => m.value === monthYear) ? monthYear : 'CUSTOM'}
                onChange={(e) => {
                  if (e.target.value !== 'CUSTOM') setMonthYear(e.target.value);
                }}
                className="text-xs font-bold text-slate-900 bg-transparent focus:outline-none cursor-pointer"
              >
                {QUICK_MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
                {!QUICK_MONTHS.some((m) => m.value === monthYear) && (
                  <option value="CUSTOM">{monthYear}</option>
                )}
              </select>
            </div>

            <input
              type="month"
              aria-label="Custom billing month"
              value={monthYear}
              onChange={(e) => setMonthYear(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            />

            <span className="text-xs text-slate-500">
              ID: <strong className="font-mono text-indigo-600">{user.dept_id}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {bill && (
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold border ${
                  STATUS_BADGE_MAP[bill.status] || STATUS_BADGE_MAP.DRAFT
                }`}
              >
                {bill.status}
              </span>
            )}

            <button
              type="button"
              onClick={() => loadBillingData(monthYear)}
              className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer transition-all"
              title="Refresh Statement"
              aria-label="Refresh Statement"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Rejection Reason Notice */}
        {bill?.status === 'REJECTED' && (bill?.rejection_reason || bill?.notes) && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
            <div>
              <strong>Returned for Revision:</strong> {bill.rejection_reason || bill.notes}
            </div>
          </div>
        )}

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400 font-medium">
            Loading monthly billing statement...
          </div>
        ) : !bill ? (
          <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500">
            No active billing statement found.
          </div>
        ) : (
          <div className="space-y-6">
            {/* 3 Simple Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-emerald-100 flex items-center justify-center">
                  <DollarSign className="w-4 h-4 text-emerald-700" />
                </div>
                <div>
                  <div className="text-lg font-bold text-slate-900">${computedTotalAmount.toFixed(2)}</div>
                  <div className="text-[11px] text-slate-500">Total Stipend</div>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-indigo-100 flex items-center justify-center">
                  <Clock className="w-4 h-4 text-indigo-700" />
                </div>
                <div>
                  <div className="text-lg font-bold text-slate-900">{computedTotalHours.toFixed(2)} hrs</div>
                  <div className="text-[11px] text-slate-500">Total Billable Hours</div>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-purple-100 flex items-center justify-center">
                  <FileText className="w-4 h-4 text-purple-700" />
                </div>
                <div>
                  <div className="text-lg font-bold text-slate-900">{items.length}</div>
                  <div className="text-[11px] text-slate-500">Completed Duties</div>
                </div>
              </div>
            </div>

            {/* Itemized Receipts Table */}
            {items.length === 0 ? (
              <div className="p-6 bg-slate-50 border border-dashed border-slate-200 rounded-xl text-xs text-slate-500 text-center">
                No completed duties recorded for {monthYear} yet. Complete a duty in{' '}
                <strong>My Duty Timetable</strong> to include it here.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                      <th className="py-2.5 px-3">Duty Task</th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Hours</th>
                      <th className="py-2.5 px-3">Rate</th>
                      <th className="py-2.5 px-3 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {items.map((item: any, idx: number) => {
                      const hrs = isEditable ? editedHours[item.task_id] ?? item.hours : item.hours;
                      const rowSubtotal = hrs * Number(item.hourly_rate || 0);
                      return (
                        <tr key={item.task_id || idx} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-2.5 px-3 font-semibold text-slate-900">{item.title}</td>
                          <td className="py-2.5 px-3 text-slate-500 font-mono">
                            {item.scheduled_date || item.date}
                          </td>
                          <td className="py-2.5 px-3">
                            {isEditable ? (
                              <input
                                type="number"
                                min="0.25"
                                max="24"
                                step="0.25"
                                aria-label={`Hours for ${item.title}`}
                                value={hrs}
                                onChange={(e) => handleHoursChange(item.task_id, e.target.value)}
                                className="w-20 px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            ) : (
                              <span className="font-mono text-slate-700">{hrs} hrs</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-700">${item.hourly_rate}/hr</td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                            ${rowSubtotal.toFixed(2)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Submission Footer */}
            {isEditable ? (
              <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center gap-3">
                <input
                  type="text"
                  value={submitNotes}
                  onChange={(e) => setSubmitNotes(e.target.value)}
                  placeholder="Optional note for faculty reviewer..."
                  className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={handleSubmitBill}
                  disabled={submitting || items.length === 0 || computedTotalHours <= 0}
                  className="flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer transition-all disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {submitting
                      ? 'Submitting...'
                      : bill.status === 'REJECTED'
                      ? 'Resubmit Monthly Bill'
                      : 'Submit Monthly Bill'}
                  </span>
                </button>
              </div>
            ) : (
              <div className="pt-4 border-t border-slate-200 flex items-center justify-between flex-wrap gap-2 text-xs text-slate-500">
                <span>
                  Status: <strong className="text-slate-800">{bill.status}</strong>
                  {bill.notes ? ` • Note: ${bill.notes}` : ''}
                </span>
                {bill.submitted_at && (
                  <span className="font-mono text-[11px]">
                    Submitted: {new Date(bill.submitted_at).toLocaleString()}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Student Bill History & Audit Trail */}
      <BillAuditTrailCard
        history={history}
        auditLogs={auditLogs}
        showStudentColumn={false}
        onSelectMonth={(m) => setMonthYear(m)}
      />
    </div>
  );
};
