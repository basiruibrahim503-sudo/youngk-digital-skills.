import React, { useState } from 'react';
import { Bell, Menu, Moon, Search, Sun } from 'lucide-react';
import { NavPage } from '../../types';
import { useApp } from '../../context/AppContext';
import { Avatar } from '../ui/Common';
import { formatDate, ROLE_LABELS } from '../../utils/storage';

const PAGE_TITLES: Record<NavPage, string> = {
  dashboard: 'Executive Dashboard',
  students: 'Student Management',
  courses: 'Courses & Training Batches',
  staff: 'Staff & Instructor Directory',
  attendance: 'Attendance Management',
  payments: 'Payments & Financial Management',
  exams: 'Examinations & Results',
  certificates: 'Certificate Management',
  data: 'Data Management & Backups',
  reports: 'Institutional Reports',
  notifications: 'Notifications Center',
  settings: 'System Settings',
};

export const Topbar: React.FC<{ onOpenMobile: () => void }> = ({ onOpenMobile }) => {
  const {
    db,
    currentUser,
    activePage,
    setActivePage,
    theme,
    toggleTheme,
    setGlobalSearchOpen,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp();
  const [notifOpen, setNotifOpen] = useState(false);

  const unread = db.notifications.filter((n) => !n.read);

  return (
    <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 bg-white/95 dark:bg-[#0B1D3A]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 no-print">
      {/* Left: mobile menu + breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobile}
          className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {db.settings.name} · {db.settings.currentSession}
          </p>
          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
            {PAGE_TITLES[activePage]}
          </p>
        </div>
      </div>

      {/* Right: search, theme, notifications, profile */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={() => setGlobalSearchOpen(true)}
          className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091428] text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-600 transition-colors whitespace-nowrap"
          aria-label="Open global search"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Search records</span>
          <kbd className="hidden lg:inline px-1.5 py-0.5 text-[10px] rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">
            Ctrl+K
          </kbd>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4 text-[#DFB743]" /> : <Moon className="h-4 w-4" />}
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((o) => !o)}
            className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unread.length > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#C59B27] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unread.length > 9 ? '9+' : unread.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
              <div className="absolute right-0 mt-2 w-80 sm:w-96 z-50 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    Notifications ({unread.length} unread)
                  </span>
                  {unread.length > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-xs font-medium text-[#1D4ED8] dark:text-blue-400 hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {db.notifications.slice(0, 6).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        markNotificationRead(n.id);
                        if (n.linkPage) setActivePage(n.linkPage);
                        setNotifOpen(false);
                      }}
                      className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                        !n.read ? 'bg-blue-50/50 dark:bg-blue-950/20' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{n.title}</p>
                        <span className="text-[10px] text-slate-400 shrink-0">{formatDate(n.createdAt)}</span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">{n.message}</p>
                    </button>
                  ))}
                  {db.notifications.length === 0 && (
                    <p className="p-6 text-center text-xs text-slate-500">No notifications yet.</p>
                  )}
                </div>
                <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#091428]">
                  <button
                    type="button"
                    onClick={() => {
                      setActivePage('notifications');
                      setNotifOpen(false);
                    }}
                    className="w-full text-center text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline"
                  >
                    View all notifications
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {currentUser && (
          <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-slate-200 dark:border-slate-800">
            <Avatar src={currentUser.photoUrl} name={currentUser.fullName} size="sm" />
            <div className="leading-tight hidden md:block">
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate max-w-[140px]">
                {currentUser.fullName}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {ROLE_LABELS[currentUser.role]}
              </p>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
