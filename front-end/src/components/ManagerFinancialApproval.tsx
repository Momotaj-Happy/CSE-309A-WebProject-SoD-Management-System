import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { BillAuditTrailCard } from './BillAuditTrailCard';
import {
  DollarSign,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Download,
  Calendar,
} from 'lucide-react';

const BASE_MONTHS = ['2026-06', '2026-07', '2026-08', '2026-09'];

export const ManagerFinancialApproval: React.FC = () => {
  const [monthFilter, setMonthFilter] = useState<string>('');
  const [bills, setBills] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [availableMonths, setAvailableMonths] = useState<string[]>(BASE_MONTHS);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionNotes, setActionNotes] = useState<{ [key: string]: string }>({});
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetchData(monthFilter);
  }, [monthFilter]);

  const fetchData = async (month: string = monthFilter) => {
    try {
      setLoading(true);
      const mParam = month || undefined;
      const [pendingData, historyData, auditData] = await Promise.all([
        api.getPendingBills(mParam),
        api.getBillHistory(mParam),
        api.getBillAuditLog(mParam),
      ]);
      setBills(pendingData);
      setHistory(historyData);
      setAuditLogs(auditData);
      if (!month) {
        const merged = new Set<string>(BASE_MONTHS);
        for (const b of [...pendingData, ...historyData]) {
          if (b.month_year) merged.add(b.month_year);
        }
        setAvailableMonths(Array.from(merged).sort());
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to fetch bills for manager signoff' });
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (billId: string) => {
    try {
      const notes = actionNotes[billId] || 'Financial payout approved';
      await api.approveBill(billId, notes);
      setFeedback({ type: 'success', text: `Bill #${billId.slice(0, 12)} granted final financial approval!` });
      fetchData(monthFilter);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Approval failed' });
    }
  };

  const handleReject = async (billId: string) => {
    try {
      const notes = actionNotes[billId] || 'Returned by department manager';
      await api.rejectBill(billId, notes);
      setFeedback({ type: 'success', text: `Bill #${billId.slice(0, 12)} returned for revision.` });
      fetchData(monthFilter);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Rejection failed' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-emerald-600" />
            Department Manager Financial Approval Console
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Final departmental budget signoff and payout authorization for verified student bills
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1.5 shadow-xs">
            <Calendar className="w-3.5 h-3.5 text-indigo-600" />
            <select
              aria-label="Filter bills by month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="text-xs font-semibold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
            >
              <option value="">All Months</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => api.downloadDutyReportCsv()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-xs transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-indigo-600" />
            <span>Export Duty CSV</span>
          </button>

          <button
            onClick={() => fetchData(monthFilter)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-xs transition-all cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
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

      {/* Verified Bills Queue */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">Verified Bills Awaiting Payout Approval</h3>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
            {bills.length} Pending Approval
          </span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs text-slate-500">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto text-indigo-600 mb-2" />
            Loading verified bills...
          </div>
        ) : bills.length === 0 ? (
          <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
            No verified student bills pending final manager financial approval.
          </div>
        ) : (
          <div className="space-y-4">
            {bills.map((bill) => {
              const periodLabel = bill.month_year || `${bill.month || ''} ${bill.year || ''}`.trim();
              return (
                <div
                  key={bill.bill_id}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4"
                >
                  <div className="flex items-start justify-between flex-wrap gap-3">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">{bill.student_name}</h4>
                      <span className="text-xs text-slate-500 font-mono">
                        Period: {periodLabel} • Total Hours: {bill.total_hours} hrs
                      </span>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-extrabold text-emerald-600">
                        ${Number(bill.total_amount || 0).toFixed(2)}
                      </div>
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                        {bill.status}
                      </span>
                    </div>
                  </div>

                  {bill.items && bill.items.length > 0 && (
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase border-b border-slate-200">
                            <th className="p-3">Duty Title</th>
                            <th className="p-3">Date</th>
                            <th className="p-3">Hours</th>
                            <th className="p-3">Rate</th>
                            <th className="p-3 text-right">Subtotal</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          {bill.items.map((item: any, idx: number) => (
                            <tr key={idx}>
                              <td className="p-3 font-medium text-slate-900">{item.title}</td>
                              <td className="p-3 font-mono">{item.scheduled_date || item.date}</td>
                              <td className="p-3 font-mono">{item.hours} hrs</td>
                              <td className="p-3 font-mono">${item.hourly_rate}/hr</td>
                              <td className="p-3 text-right font-mono font-bold text-emerald-600">
                                ${Number(item.subtotal || 0).toFixed(2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {bill.notes && (
                    <div className="p-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-600">
                      <strong>Faculty / Verification Notes:</strong> {bill.notes}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                    <input
                      type="text"
                      placeholder="Manager signoff notes / payout authorization code..."
                      value={actionNotes[bill.bill_id] || ''}
                      onChange={(e) => setActionNotes({ ...actionNotes, [bill.bill_id]: e.target.value })}
                      className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleApprove(bill.bill_id)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Authorize Payout</span>
                      </button>
                      <button
                        onClick={() => handleReject(bill.bill_id)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-all cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Department Bill History & Audit Trail */}
      <BillAuditTrailCard history={history} auditLogs={auditLogs} showStudentColumn={true} />
    </div>
  );
};
