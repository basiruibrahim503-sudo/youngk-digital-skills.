import React from 'react';
import {
  Award,
  Bell,
  BookOpen,
  CalendarCheck,
  CreditCard,
  Database,
  FileBarChart2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Settings,
  Users,
  UserSquare2,
  X,
} from 'lucide-react';
import { NavPage, PermissionKey } from '../../types';
import { useApp } from '../../context/AppContext';
import { BrandLogo } from '../ui/Common';
import { ROLE_LABELS } from '../../utils/storage';

interface NavItemDef {
  id: NavPage;
  label: string;
  icon: React.FC<{ className?: string }>;
  permission?: PermissionKey;
}

const NAV_GROUPS: Array<{ title: string; items: NavItemDef[] }> = [
  {
    title: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'view_dashboard' },
      { id: 'notifications', label: 'Notifications', icon: Bell },
    ],
  },
  {
    title: 'Academic Records',
    items: [
      { id: 'students', label: 'Students', icon: Users, permission: 'manage_students' },
      { id: 'courses', label: 'Courses & Batches', icon: BookOpen, permission: 'manage_courses' },
      { id: 'staff', label: 'Staff & Instructors', icon: UserSquare2, permission: 'manage_staff' },
      { id: 'attendance', label: 'Attendance', icon: CalendarCheck, permission: 'manage_attendance' },
      { id: 'exams', label: 'Examinations', icon: GraduationCap, permission: 'manage_exams' },
      { id: 'certificates', label: 'Certificates', icon: Award, permission: 'manage_certificates' },
    ],
  },
  {
    title: 'Administration',
    items: [
      { id: 'payments', label: 'Payments & Finance', icon: CreditCard, permission: 'manage_payments' },
      { id: 'reports', label: 'Reports', icon: FileBarChart2, permission: 'view_reports' },
      { id: 'data', label: 'Data Management', icon: Database, permission: 'manage_data' },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const Sidebar: React.FC<{
  mobileOpen: boolean;
  onCloseMobile: () => void;
}> = ({ mobileOpen, onCloseMobile }) => {
  const { db, currentUser, activePage, setActivePage, can, logout } = useApp();
  const unreadCount = db.notifications.filter((n) => !n.read).length;

  const content = (
    <div className="flex flex-col h-full bg-[#0B1D3A] text-slate-200 select-none">
      {/* Brand header */}
      <div className="flex items-center justify-between gap-2 px-5 py-5 border-b border-white/10">
        <button
          type="button"
          onClick={() => {
            setActivePage('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-3 min-w-0 text-left"
        >
          <BrandLogo logoUrl={db.settings.logoUrl} size="md" />
          <div className="min-w-0">
            <p className="text-sm font-extrabold tracking-tight text-white truncate">
              {db.settings.shortName}
            </p>
            <p className="text-[11px] font-medium text-[#DFB743] truncate">
              Digital Skills Portal
            </p>
          </div>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter(
            (item) => !item.permission || can(item.permission) || item.id === 'settings',
          );
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.title}>
              <p className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-slate-400/90">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActivePage(item.id);
                        onCloseMobile();
                      }}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                        active
                          ? 'bg-[#1D4ED8] text-white shadow-sm'
                          : 'text-slate-300 hover:text-white hover:bg-white/8'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#DFB743]' : 'text-slate-400'}`} />
                        <span className="truncate whitespace-nowrap">{item.label}</span>
                      </span>
                      {item.id === 'notifications' && unreadCount > 0 && (
                        <span className="text-[11px] font-semibold tabular-nums text-[#DFB743]">
                          {unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Bottom user summary & sign out */}
      <div className="p-4 border-t border-white/10 bg-[#08162D]">
        {currentUser && (
          <div className="mb-3">
            <p className="text-xs font-semibold text-white truncate">{currentUser.fullName}</p>
            <p className="text-[11px] text-[#DFB743] truncate">{ROLE_LABELS[currentUser.role]}</p>
          </div>
        )}
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg border border-white/15 text-slate-200 hover:bg-white/10 hover:text-white transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0 no-print border-r border-slate-200/10">
        {content}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-950/60 backdrop-blur-[2px] no-print"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onCloseMobile();
          }}
        >
          <aside className="w-68 max-w-[85vw] h-full shadow-2xl">{content}</aside>
        </div>
      )}
    </>
  );
};
