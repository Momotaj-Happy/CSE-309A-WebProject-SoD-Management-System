import React, { useState } from 'react';
import { History, ShieldCheck, FileText } from 'lucide-react';

interface BillAuditTrailCardProps {
  history: any[];
  auditLogs: any[];
  showStudentColumn?: boolean;
  onSelectMonth?: (monthYear: string) => void;
}

const STATUS_BADGE_MAP: Record<string, string> = {
  DRAFT: 'bg-amber-50 text-amber-700 border-amber-200',
  SUBMITTED: 'bg-blue-50 text-blue-700 border-blue-200',
  VERIFIED: 'bg-purple-50 text-purple-700 border-purple-200',
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
};

const ACTION_BADGE_MAP: Record<string, string> = {
  SUBMITTED: 'bg-blue-50 text-blue-700 border-blue-200',
  VERIFIED: 'bg-purple-50 text-purple-700 border-purple-200',
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const BillAuditTrailCard: React.FC<BillAuditTrailCardProps> = ({
  history,
  auditLogs,
  showStudentColumn = true,
  onSelectMonth,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'history' | 'audit'>('history');

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-600" />
            Bill History & Audit Trail
          </h3>
          <p className="text-[11px] text-slate-500">
            Track monthly statement statuses and every submit, verify, approve, or reject action
          </p>
        </div>

        <div
          role="tablist"
          className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 self-start sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'history'}
            onClick={() => setActiveSubTab('history')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeSubTab === 'history'
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>History ({history.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'audit'}
            onClick={() => setActiveSubTab('audit')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeSubTab === 'audit'
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Audit Trail ({auditLogs.length})</span>
          </button>
        </div>
      </div>

      {activeSubTab === 'history' ? (
        history.length === 0 ? (
          <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500">
            No bill history records found for the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <th className="py-2.5 px-3">Month</th>
                  {showStudentColumn && <th className="py-2.5 px-3">Student</th>}
                  <th className="py-2.5 px-3">Hours</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((b) => (
                  <tr
                    key={b.bill_id}
                    onClick={() => onSelectMonth && onSelectMonth(b.month_year)}
                    className={`hover:bg-slate-50/80 transition-colors ${
                      onSelectMonth ? 'cursor-pointer' : ''
                    }`}
                  >
                    <td className="py-2.5 px-3 font-mono font-bold text-indigo-700">{b.month_year}</td>
                    {showStudentColumn && (
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{b.student_name}</td>
                    )}
                    <td className="py-2.5 px-3 font-mono text-slate-700">{b.total_hours} hrs</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-emerald-700">
                      ${Number(b.total_amount || 0).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          STATUS_BADGE_MAP[b.status] || STATUS_BADGE_MAP.DRAFT
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 max-w-xs truncate">
                      {b.rejection_reason || b.notes || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : auditLogs.length === 0 ? (
        <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500">
          No bill audit events recorded yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      ACTION_BADGE_MAP[log.action] || ACTION_BADGE_MAP.SUBMITTED
                    }`}
                  >
                    {log.action}
                  </span>
                  <span className="text-xs font-mono font-bold text-indigo-700">{log.month_year}</span>
                  {showStudentColumn && (
                    <span className="text-xs font-semibold text-slate-800">• {log.student_name}</span>
                  )}
                  <span className="text-xs font-mono font-bold text-emerald-700">
                    ${Number(log.amount || 0).toFixed(2)}
                  </span>
                </div>
                <div className="text-xs text-slate-600">
                  By <strong className="text-slate-900">{log.performed_by}</strong>{' '}
                  <span className="text-[10px] font-mono text-slate-500">({log.role})</span>
                  {log.notes ? ` — "${log.notes}"` : ''}
                </div>
              </div>
              <div className="text-[11px] font-mono text-slate-500 flex-shrink-0">
                {new Date(log.timestamp).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
