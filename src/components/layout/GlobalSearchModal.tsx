import React, { useMemo, useState } from 'react';
import { Award, BookOpen, CreditCard, Search, Users, UserSquare2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency } from '../../utils/storage';

export const GlobalSearchModal: React.FC = () => {
  const { db, globalSearchOpen, setGlobalSearchOpen, jumpToRecord } = useApp();
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        students: db.students.slice(0, 4),
        courses: db.courses.slice(0, 3),
        staff: db.staff.slice(0, 2),
        payments: db.payments.slice(0, 2),
        certificates: db.certificates.slice(0, 2),
      };
    }
    return {
      students: db.students
        .filter(
          (s) =>
            s.fullName.toLowerCase().includes(q) ||
            s.regNumber.toLowerCase().includes(q) ||
            s.studentId.toLowerCase().includes(q) ||
            s.phone.toLowerCase().includes(q) ||
            s.email.toLowerCase().includes(q),
        )
        .slice(0, 6),
      courses: db.courses
        .filter(
          (c) =>
            c.title.toLowerCase().includes(q) ||
            c.code.toLowerCase().includes(q) ||
            c.category.toLowerCase().includes(q),
        )
        .slice(0, 4),
      staff: db.staff
        .filter(
          (s) =>
            s.fullName.toLowerCase().includes(q) ||
            s.staffId.toLowerCase().includes(q) ||
            s.position.toLowerCase().includes(q),
        )
        .slice(0, 4),
      payments: db.payments
        .filter(
          (p) =>
            p.receiptNumber.toLowerCase().includes(q) ||
            p.reference.toLowerCase().includes(q),
        )
        .slice(0, 4),
      certificates: db.certificates
        .filter(
          (c) =>
            c.certificateNumber.toLowerCase().includes(q) ||
            c.studentName.toLowerCase().includes(q) ||
            c.courseTitle.toLowerCase().includes(q),
        )
        .slice(0, 4),
    };
  }, [db, query]);

  if (!globalSearchOpen) return null;

  const totalMatches =
    results.students.length +
    results.courses.length +
    results.staff.length +
    results.payments.length +
    results.certificates.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 p-4 bg-slate-950/60 backdrop-blur-[2px] no-print"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setGlobalSearchOpen(false);
      }}
    >
      <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search students, registration numbers, courses, staff, receipts, certificates..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setGlobalSearchOpen(false)}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
          {totalMatches === 0 && (
            <p className="py-10 text-center text-sm text-slate-500">
              No records match "{query}".
            </p>
          )}

          {results.students.length > 0 && (
            <div>
              <p className="px-2 pb-1 text-[11px] font-semibold text-slate-400">Students</p>
              {results.students.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => jumpToRecord('students', s.id)}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Users className="h-4 w-4 text-[#1D4ED8] shrink-0" />
                    <span className="text-sm font-medium text-slate-900 dark:text-white truncate">{s.fullName}</span>
                  </span>
                  <span className="font-mono text-xs text-slate-500 shrink-0">{s.regNumber}</span>
                </button>
              ))}
            </div>
          )}

          {results.courses.length > 0 && (
            <div>
              <p className="px-2 pb-1 text-[11px] font-semibold text-slate-400">Courses</p>
              {results.courses.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => jumpToRecord('courses', c.id)}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <BookOpen className="h-4 w-4 text-[#C59B27] shrink-0" />
                    <span className="text-sm font-medium text-slate-900 dark:text-white truncate">{c.title}</span>
                  </span>
                  <span className="text-xs text-slate-500 tabular-nums shrink-0">{formatCurrency(c.fee, db.settings.currencySymbol)}</span>
                </button>
              ))}
            </div>
          )}

          {results.staff.length > 0 && (
            <div>
              <p className="px-2 pb-1 text-[11px] font-semibold text-slate-400">Staff & Instructors</p>
              {results.staff.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => jumpToRecord('staff', st.id)}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <UserSquare2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span className="text-sm font-medium text-slate-900 dark:text-white truncate">{st.fullName}</span>
                  </span>
                  <span className="text-xs text-slate-500 shrink-0">{st.position}</span>
                </button>
              ))}
            </div>
          )}

          {results.payments.length > 0 && (
            <div>
              <p className="px-2 pb-1 text-[11px] font-semibold text-slate-400">Payments</p>
              {results.payments.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => jumpToRecord('payments', p.id)}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <CreditCard className="h-4 w-4 text-blue-500 shrink-0" />
                    <span className="font-mono text-sm font-medium text-slate-900 dark:text-white">{p.receiptNumber}</span>
                  </span>
                  <span className="text-xs text-slate-500 tabular-nums shrink-0">{formatCurrency(p.amount, db.settings.currencySymbol)}</span>
                </button>
              ))}
            </div>
          )}

          {results.certificates.length > 0 && (
            <div>
              <p className="px-2 pb-1 text-[11px] font-semibold text-slate-400">Certificates</p>
              {results.certificates.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => jumpToRecord('certificates', c.id)}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Award className="h-4 w-4 text-[#C59B27] shrink-0" />
                    <span className="text-sm font-medium text-slate-900 dark:text-white truncate">{c.studentName} — {c.courseTitle}</span>
                  </span>
                  <span className="font-mono text-xs text-slate-500 shrink-0">{c.certificateNumber}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
