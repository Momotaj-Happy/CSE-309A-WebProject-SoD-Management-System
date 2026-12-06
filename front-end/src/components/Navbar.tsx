import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types/user';
import {
  LogOut,
  User as UserIcon,
  Building,
  Layers,
  Calendar,
  CalendarDays,
  CalendarRange,
  Clock,
  UserCheck,
  DollarSign,
  ArrowLeftRight,
  FileCheck2,
  ShieldCheck,
  Menu,
  X,
} from 'lucide-react';

export interface NavItem {
  id: string;
  label: string;
  section: 'Operations' | 'Finance & Audit' | 'Workspace';
  icon: React.ComponentType<{ className?: string }>;
}

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  children?: React.ReactNode;
}

export function getNavItemsForRole(role?: UserRole): NavItem[] {
  const items: NavItem[] = [];

  if (role === 'STUDENT') {
    items.push(
      { id: 'student-duties', label: 'My Duty Timetable', section: 'Operations', icon: Clock },
      { id: 'student-availability', label: 'Weekly Availability', section: 'Operations', icon: CalendarDays },
      { id: 'schedule', label: 'IRAS Parser', section: 'Operations', icon: Calendar },
      { id: 'shift-swaps', label: 'Shift Swaps', section: 'Operations', icon: ArrowLeftRight },
      { id: 'billing', label: 'Monthly Billing', section: 'Finance & Audit', icon: DollarSign }
    );
  }

  if (role === 'FACULTY') {
    items.push(
      { id: 'global-calendar', label: 'Global Calendar', section: 'Operations', icon: CalendarRange },
      { id: 'faculty-tasks', label: 'Assign Tasks', section: 'Operations', icon: UserCheck },
      { id: 'bill-verification', label: 'Bill Verification', section: 'Finance & Audit', icon: FileCheck2 }
    );
  }

  if (role === 'LAB_MGR' || role === 'DEPT_MGR') {
    items.push(
      { id: 'global-calendar', label: 'Global Calendar', section: 'Operations', icon: CalendarRange },
      { id: 'faculty-tasks', label: 'Assign Tasks', section: 'Operations', icon: UserCheck },
      { id: 'directory', label: 'User Directory', section: 'Operations', icon: Layers },
      { id: 'financial-approvals', label: 'Financial Approvals', section: 'Finance & Audit', icon: DollarSign },
      { id: 'audit-log', label: 'Swap Audit Log', section: 'Finance & Audit', icon: ShieldCheck }
    );
  }

  items.push(
    { id: 'profile', label: 'My Profile', section: 'Workspace', icon: UserIcon }
  );

  return items;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab, children }) => {
  const { user, logout, quickDemoLogin, isLoading } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = getNavItemsForRole(user?.role);
  const currentNavItem = navItems.find((item) => item.id === activeTab);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const getRoleBadgeStyle = (role?: UserRole) => {
    switch (role) {
      case 'STUDENT':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'FACULTY':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'LAB_MGR':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'DEPT_MGR':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      default:
        return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  };

  const getRoleLabel = (role?: UserRole) => {
    switch (role) {
      case 'STUDENT':
        return 'Student (SoD)';
      case 'FACULTY':
        return 'Faculty Member';
      case 'LAB_MGR':
        return 'Lab Manager';
      case 'DEPT_MGR':
        return 'Dept Manager';
      default:
        return 'Guest';
    }
  };

  const handleSelectTab = (tabId: string) => {
    setActiveTab(tabId);
    setMobileOpen(false);
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-xs">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
                <Building className="w-4 h-4" />
              </div>
              <div>
                <h1 className="font-bold text-sm text-slate-900 leading-tight">
                  SoD Management System
                </h1>
                <p className="text-[11px] text-slate-500">Departmental Duty & Control</p>
              </div>
            </div>
            <div className="text-xs font-medium text-slate-500 bg-slate-100 px-3 py-1 rounded-xl border border-slate-200">
              Guest Access
            </div>
          </div>
        </header>
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>
    );
  }

  const sections: Array<NavItem['section']> = ['Operations', 'Finance & Audit', 'Workspace'];

  const renderNavLinks = () => (
    <nav aria-label="Primary Sidebar Navigation" className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
      {sections.map((section) => {
        const sectionItems = navItems.filter((item) => item.section === section);
        if (sectionItems.length === 0) return null;

        return (
          <div key={section}>
            <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {section}
            </div>
            <div className="space-y-1">
              {sectionItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleSelectTab(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
                    }`}
                  >
                    <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Persistent Left Sidebar (Desktop) & Slide-Over Drawer (Mobile) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0 shadow-xl' : '-translate-x-full'
        }`}
      >
        {/* Sidebar Brand */}
        <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white flex-shrink-0">
              <Building className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-sm text-slate-900 leading-tight truncate">
                SoD Management
              </h1>
              <p className="text-[10px] text-slate-500 truncate">Departmental Duty & Control</p>
            </div>
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        {renderNavLinks()}

        {/* Sidebar Footer: User & Sign Out */}
        <div className="p-3 border-t border-slate-200 bg-slate-50/70 space-y-2.5 flex-shrink-0">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <div className="w-8 h-8 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center flex-shrink-0">
              {user.full_name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-900 truncate">{user.full_name}</div>
              <span
                className={`inline-block text-[9px] font-bold px-1.5 py-0.2 rounded-full border ${getRoleBadgeStyle(
                  user.role
                )} mt-0.5`}
              >
                {getRoleLabel(user.role)}
              </span>
            </div>
          </div>

          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl bg-white text-slate-600 border border-slate-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200 text-xs font-semibold transition-all cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area with Compact Top Bar */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="p-2 -ml-2 rounded-xl text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm font-bold text-slate-900 truncate">
                {currentNavItem?.label || 'Dashboard'}
              </span>
              <span
                className={`hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${getRoleBadgeStyle(
                  user.role
                )}`}
              >
                {getRoleLabel(user.role)}
              </span>
            </div>
          </div>

          {/* Demo Role Switcher & Quick Sign Out */}
          <div className="flex items-center gap-2.5">
            <div className="hidden md:flex items-center gap-1 bg-slate-100 px-2 py-1 rounded-xl border border-slate-200">
              <span className="text-[11px] text-slate-500 font-medium px-1">Role:</span>
              {(['STUDENT', 'FACULTY', 'LAB_MGR', 'DEPT_MGR'] as UserRole[]).map((r) => (
                <button
                  key={r}
                  disabled={isLoading}
                  onClick={() => quickDemoLogin(r)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold transition-all cursor-pointer ${
                    user.role === r
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'bg-white text-slate-600 hover:bg-slate-200 border border-slate-200'
                  }`}
                >
                  {r.split('_')[0]}
                </button>
              ))}
            </div>

            <button
              onClick={logout}
              className="p-2 rounded-xl bg-slate-100 text-slate-600 border border-slate-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-all cursor-pointer lg:hidden"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>
    </div>
  );
};
