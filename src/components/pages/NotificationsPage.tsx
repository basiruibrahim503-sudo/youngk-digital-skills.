import React, { useMemo, useState } from 'react';
import {
  Award,
  Bell,
  CalendarCheck,
  CheckCheck,
  CreditCard,
  GraduationCap,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { NotificationType } from '../../types';
import { formatDate } from '../../utils/storage';
import { btnSecondaryCls, EmptyState, PageHeader } from '../ui/Common';

const TYPE_META: Record<NotificationType, { label: string; icon: React.FC<{ className?: string }>; tone: string }> = {
  registration: { label: 'Registrations', icon: UserPlus, tone: 'text-[#1D4ED8]' },
  payment_success: { label: 'Payments', icon: CreditCard, tone: 'text-emerald-600' },
  payment_outstanding: { label: 'Outstanding', icon: CreditCard, tone: 'text-red-600' },
  exam: { label: 'Examinations', icon: GraduationCap, tone: 'text-amber-600' },
  attendance: { label: 'Attendance', icon: CalendarCheck, tone: 'text-slate-600 dark:text-slate-300' },
  completion: { label: 'Completions', icon: GraduationCap, tone: 'text-[#C59B27]' },
  certificate: { label: 'Certificates', icon: Award, tone: 'text-[#C59B27]' },
};

export const NotificationsPage: React.FC = () => {
  const { db, markNotificationRead, markAllNotificationsRead, deleteNotification, setActivePage } = useApp();
  const [filter, setFilter] = useState<'ALL' | 'UNREAD' | NotificationType>('ALL');

  const items = useMemo(() => {
    return db.notifications.filter((n) => {
      if (filter === 'UNREAD') return !n.read;
      if (filter !== 'ALL') return n.type === filter;
      return true;
    });
  }, [db.notifications, filter]);

  return (
    <div>
      <PageHeader
        title="Notifications Center"
        description="Alerts for student registrations, payments, outstanding balances, upcoming exams, attendance, completions, and certificates."
        actions={
          <button type="button" onClick={markAllNotificationsRead} className={btnSecondaryCls}>
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </button>
        }
      />

      <div className="flex flex-wrap gap-1.5 mb-5">
        {([
          ['ALL', 'All'],
          ['UNREAD', 'Unread'],
          ['registration', 'Registrations'],
          ['payment_success', 'Payments'],
          ['payment_outstanding', 'Balances'],
          ['exam', 'Exams'],
          ['attendance', 'Attendance'],
          ['certificate', 'Certificates'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
              filter === key
                ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                : 'bg-white dark:bg-[#0D1A30] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No notifications in this category"
          description="Institutional alerts will appear here automatically as activities happen."
        />
      ) : (
        <div className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {items.map((n) => {
            const meta = TYPE_META[n.type];
            const Icon = meta.icon;
            return (
              <div
                key={n.id}
                className={`p-4 flex items-start justify-between gap-4 ${!n.read ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''}`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`p-2 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0 ${meta.tone}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">{n.title}</p>
                      <span className="text-[11px] text-slate-400">· {meta.label} · {formatDate(n.createdAt)}</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{n.message}</p>
                    <div className="flex items-center gap-3 mt-2 text-xs">
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => markNotificationRead(n.id)}
                          className="font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline"
                        >
                          Mark read
                        </button>
                      )}
                      {n.linkPage && (
                        <button
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            setActivePage(n.linkPage!);
                          }}
                          className="font-medium text-slate-600 dark:text-slate-400 hover:underline"
                        >
                          Open module
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => deleteNotification(n.id)}
                  className="p-1.5 text-slate-400 hover:text-red-600 shrink-0"
                  aria-label="Delete notification"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
