import React from 'react';
import { StudentBillSummary } from '../components/StudentBillSummary';
import { DollarSign, ArrowLeft } from 'lucide-react';

interface BillingPageProps {
  onBack?: () => void;
}

export const BillingPage: React.FC<BillingPageProps> = ({ onBack }) => {
  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-emerald-600" />
            Monthly Duty Billing & Stipend Portal
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Review completed duty task receipts, verify calculated stipend amounts, and submit your monthly bill
          </p>
        </div>

        {onBack && (
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-xs transition-all cursor-pointer self-start sm:self-auto"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to My Duties</span>
          </button>
        )}
      </div>

      {/* Main Student Bill Component */}
      <StudentBillSummary />
    </div>
  );
};
