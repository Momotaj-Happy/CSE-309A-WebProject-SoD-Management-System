import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { LoginForm } from './components/LoginForm';
import { RegisterForm } from './components/RegisterForm';
import { StudentDuties } from './components/StudentDuties';
import { ShiftSwapFeed } from './components/ShiftSwapFeed';
import { FacultyTaskAssignment } from './components/FacultyTaskAssignment';
import { FacultyBillVerification } from './components/FacultyBillVerification';
import { ManagerFinancialApproval } from './components/ManagerFinancialApproval';
import { SwapAuditTable } from './components/SwapAuditTable';
import { UserDirectory } from './components/UserDirectory';
import { UserProfileCard } from './components/UserProfileCard';
import { SchedulePage } from './pages/SchedulePage';
import { StudentAvailabilityPage } from './pages/StudentAvailabilityPage';
import { GlobalCalendarPage } from './pages/GlobalCalendarPage';
import { BillingPage } from './pages/BillingPage';

const MainApp: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const [authView, setAuthView] = useState<'login' | 'register'>('login');
  const [activeTab, setActiveTab] = useState<string>('student-duties');

  // Set default tab when user logs in or role changes
  useEffect(() => {
    if (user) {
      if (user.role === 'STUDENT') {
        setActiveTab('student-duties');
      } else if (user.role === 'FACULTY') {
        setActiveTab('global-calendar');
      } else {
        setActiveTab('global-calendar');
      }
    }
  }, [user?.role]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center">
          <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs text-slate-600 font-medium">Loading Workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <Navbar activeTab={activeTab} setActiveTab={setActiveTab}>
      {!isAuthenticated ? (
        authView === 'login' ? (
          <LoginForm onSwitchToRegister={() => setAuthView('register')} />
        ) : (
          <RegisterForm onSwitchToLogin={() => setAuthView('login')} />
        )
      ) : (
        <>
          {activeTab === 'student-duties' && <StudentDuties />}
          {activeTab === 'student-availability' && user?.role === 'STUDENT' && (
            <StudentAvailabilityPage />
          )}
          {activeTab === 'schedule' && user?.role === 'STUDENT' && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
              <SchedulePage />
            </div>
          )}
          {activeTab === 'shift-swaps' && <ShiftSwapFeed />}
          {activeTab === 'billing' && <BillingPage onBack={() => setActiveTab('student-duties')} />}
          {activeTab === 'global-calendar' && user?.role !== 'STUDENT' && (
            <GlobalCalendarPage />
          )}
          {activeTab === 'faculty-tasks' && <FacultyTaskAssignment />}
          {activeTab === 'bill-verification' && <FacultyBillVerification />}
          {activeTab === 'directory' && <UserDirectory />}
          {activeTab === 'financial-approvals' && <ManagerFinancialApproval />}
          {activeTab === 'audit-log' && <SwapAuditTable />}
          {activeTab === 'profile' && <UserProfileCard />}
        </>
      )}
    </Navbar>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
