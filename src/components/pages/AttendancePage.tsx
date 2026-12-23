import React, { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, CheckCheck, FileSpreadsheet, Printer, Save } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AttendanceStatus } from '../../types';
import { exportTableToPDF, exportToExcel, formatDate, todayISO } from '../../utils/storage';
import {
  Avatar,
  btnPrimaryCls,
  btnSecondaryCls,
  EmptyState,
  inputCls,
  PageHeader,
  statusTextTone,
} from '../ui/Common';

export const AttendancePage: React.FC = () => {
  const { db, saveAttendanceBatch } = useApp();
  const [tab, setTab] = useState<'mark' | 'history' | 'reports'>('mark');
  const [date, setDate] = useState(todayISO());
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [reportPeriod, setReportPeriod] = useState<'weekly' | 'monthly'>('weekly');

  const [draft, setDraft] = useState<Record<string, { status: AttendanceStatus; remarks: string }>>({});

  const rosterStudents = useMemo(() => {
    return db.students.filter((s) => {
      if (s.status !== 'Active') return false;
      if (courseFilter !== 'ALL' && s.courseId !== courseFilter) return false;
      if (batchFilter !== 'ALL' && s.batch !== batchFilter) return false;
      return true;
    });
  }, [db.students, courseFilter, batchFilter]);

  // Pre-fill existing attendance marks for the selected date
  useEffect(() => {
    const next: Record<string, { status: AttendanceStatus; remarks: string }> = {};
    rosterStudents.forEach((s) => {
      const existing = db.attendance.find((a) => a.date === date && a.studentId === s.id);
      next[s.id] = {
        status: existing?.status ?? 'Present',
        remarks: existing?.remarks ?? '',
      };
    });
    setDraft(next);
  }, [date, rosterStudents, db.attendance]);

  const setStudentStatus = (studentId: string, status: AttendanceStatus) => {
    setDraft((prev) => ({
      ...prev,
      [studentId]: { status, remarks: prev[studentId]?.remarks ?? '' },
    }));
  };

  const markAllPresent = () => {
    const next: Record<string, { status: AttendanceStatus; remarks: string }> = {};
    rosterStudents.forEach((s) => {
      next[s.id] = { status: 'Present', remarks: draft[s.id]?.remarks ?? '' };
    });
    setDraft(next);
  };

  const handleSave = () => {
    const records = rosterStudents.map((s) => ({
      date,
      courseId: s.courseId,
      batch: s.batch,
      studentId: s.id,
      status: draft[s.id]?.status ?? 'Present',
      remarks: draft[s.id]?.remarks ?? '',
    }));
    saveAttendanceBatch(records);
  };

  const summaryCounts = useMemo(() => {
    const vals = rosterStudents.map((s) => draft[s.id]?.status ?? 'Present');
    return {
      present: vals.filter((v) => v === 'Present').length,
      late: vals.filter((v) => v === 'Late').length,
      absent: vals.filter((v) => v === 'Absent').length,
    };
  }, [rosterStudents, draft]);

  const historyRecords = useMemo(() => {
    return db.attendance
      .filter((a) => {
        if (courseFilter !== 'ALL' && a.courseId !== courseFilter) return false;
        if (batchFilter !== 'ALL' && a.batch !== batchFilter) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [db.attendance, courseFilter, batchFilter]);

  const periodReportRows = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - (reportPeriod === 'weekly' ? 7 : 30));
    const cutoffStr = cutoff.toISOString().slice(0, 10);

    return db.students.map((s) => {
      const logs = db.attendance.filter((a) => a.studentId === s.id && a.date >= cutoffStr);
      const present = logs.filter((a) => a.status === 'Present').length;
      const late = logs.filter((a) => a.status === 'Late').length;
      const absent = logs.filter((a) => a.status === 'Absent').length;
      const total = logs.length;
      const rate = total ? Math.round(((present + late) / total) * 100) : 0;
      const course = db.courses.find((c) => c.id === s.courseId)?.title ?? '—';
      return { student: s, course, present, late, absent, total, rate };
    });
  }, [db.students, db.attendance, db.courses, reportPeriod]);

  const printSheet = () => {
    exportTableToPDF(
      `Daily Attendance Sheet — ${formatDate(date)}`,
      db.settings.name,
      ['Reg. No.', 'Student Name', 'Course', 'Batch', 'Status', 'Remarks'],
      rosterStudents.map((s) => {
        const course = db.courses.find((c) => c.id === s.courseId)?.title ?? '—';
        const d = draft[s.id];
        return [s.regNumber, s.fullName, course, s.batch, d?.status ?? 'Present', d?.remarks ?? ''];
      }),
      `youngk-attendance-${date}`,
      `Present: ${summaryCounts.present} · Late: ${summaryCounts.late} · Absent: ${summaryCounts.absent}`,
    );
  };

  const exportReportExcel = () => {
    exportToExcel(
      periodReportRows.map((r) => ({
        'Reg Number': r.student.regNumber,
        'Student Name': r.student.fullName,
        Course: r.course,
        Present: r.present,
        Late: r.late,
        Absent: r.absent,
        'Sessions Logged': r.total,
        'Attendance Rate (%)': r.rate,
      })),
      `youngk-attendance-${reportPeriod}-report`,
      'Attendance',
    );
  };

  return (
    <div>
      <PageHeader
        title="Attendance Management"
        description="Record daily student attendance, review historical logs, and generate weekly or monthly reports."
        actions={
          <>
            <button type="button" onClick={printSheet} className={btnSecondaryCls}>
              <Printer className="h-4 w-4" />
              Print Sheet
            </button>
            {tab === 'mark' && rosterStudents.length > 0 && (
              <button type="button" onClick={handleSave} className={btnPrimaryCls}>
                <Save className="h-4 w-4" />
                Save Attendance
              </button>
            )}
          </>
        }
      />

      {/* Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/70 w-fit">
          {([
            ['mark', 'Daily Attendance'],
            ['history', 'History Log'],
            ['reports', 'Weekly / Monthly Reports'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                tab === id
                  ? 'bg-white dark:bg-[#0D1A30] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {tab === 'mark' && (
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${inputCls} !w-auto`}
              aria-label="Training date"
            />
          )}
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className={`${inputCls} !w-auto`}
            aria-label="Filter by course"
          >
            <option value="ALL">All Courses</option>
            {db.courses.map((c) => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
          <select
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            className={`${inputCls} !w-auto`}
            aria-label="Filter by batch"
          >
            <option value="ALL">All Batches</option>
            {db.batches.map((b) => (
              <option key={b.id} value={b.name}>{b.name}</option>
            ))}
          </select>
        </div>
      </div>

      {tab === 'mark' && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            <div className="p-4 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500">Roster Size</p>
              <p className="text-xl font-bold tabular-nums mt-0.5">{rosterStudents.length}</p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500">Present</p>
              <p className="text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">{summaryCounts.present}</p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500">Late</p>
              <p className="text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">{summaryCounts.late}</p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500">Absent</p>
              <p className="text-xl font-bold tabular-nums text-red-600 dark:text-red-400 mt-0.5">{summaryCounts.absent}</p>
            </div>
          </div>

          {rosterStudents.length === 0 ? (
            <EmptyState
              icon={<CalendarCheck className="h-6 w-6" />}
              title="No active students match this filter"
              description="Choose another course or batch to mark attendance."
            />
          ) : (
            <div className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#091428]">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Attendance Register · {formatDate(date)}
                </span>
                <button
                  type="button"
                  onClick={markAllPresent}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all present
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="text-left px-5 py-3">Student</th>
                      <th className="text-left px-4 py-3">Course</th>
                      <th className="text-left px-4 py-3">Attendance Status</th>
                      <th className="text-left px-5 py-3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {rosterStudents.map((s) => {
                      const course = db.courses.find((c) => c.id === s.courseId)?.title ?? '—';
                      const curr = draft[s.id]?.status ?? 'Present';
                      return (
                        <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-2.5">
                              <Avatar src={s.photoUrl} name={s.fullName} size="sm" />
                              <div>
                                <p className="font-semibold text-slate-900 dark:text-white">{s.fullName}</p>
                                <p className="font-mono text-[11px] text-slate-500">{s.regNumber}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{course}</td>
                          <td className="px-4 py-3">
                            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-[#091428]">
                              {(['Present', 'Late', 'Absent'] as AttendanceStatus[]).map((st) => {
                                const active = curr === st;
                                const activeCls =
                                  st === 'Present'
                                    ? 'bg-emerald-600 text-white'
                                    : st === 'Late'
                                      ? 'bg-amber-500 text-white'
                                      : 'bg-red-600 text-white';
                                return (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() => setStudentStatus(s.id, st)}
                                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                                      active ? activeCls : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                  >
                                    {st}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                          <td className="px-5 py-3">
                            <input
                              value={draft[s.id]?.remarks ?? ''}
                              onChange={(e) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  [s.id]: { status: curr, remarks: e.target.value },
                                }))
                              }
                              placeholder="Optional note..."
                              className={`${inputCls} !py-1.5 !text-xs`}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'history' && (
        <div className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-[#091428] text-xs font-semibold text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="text-left px-5 py-3">Date</th>
                  <th className="text-left px-4 py-3">Student</th>
                  <th className="text-left px-4 py-3">Course</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-left px-4 py-3">Remarks</th>
                  <th className="text-left px-5 py-3">Recorded By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {historyRecords.map((a) => {
                  const stu = db.students.find((s) => s.id === a.studentId);
                  const course = db.courses.find((c) => c.id === a.courseId)?.title ?? '—';
                  return (
                    <tr key={a.id}>
                      <td className="px-5 py-3 text-xs font-mono whitespace-nowrap">{formatDate(a.date)}</td>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-900 dark:text-white">{stu?.fullName ?? '—'}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{course}</td>
                      <td className="px-4 py-3 text-xs"><span className={statusTextTone(a.status)}>{a.status}</span></td>
                      <td className="px-4 py-3 text-xs text-slate-500">{a.remarks || '—'}</td>
                      <td className="px-5 py-3 text-xs text-slate-500">{a.recordedBy}</td>
                    </tr>
                  );
                })}
                {historyRecords.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-xs text-slate-500">No attendance history logged yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-800/70 p-1">
              <button
                type="button"
                onClick={() => setReportPeriod('weekly')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md ${reportPeriod === 'weekly' ? 'bg-white dark:bg-[#0D1A30] shadow-sm text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'}`}
              >
                Weekly Report (Last 7 Days)
              </button>
              <button
                type="button"
                onClick={() => setReportPeriod('monthly')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md ${reportPeriod === 'monthly' ? 'bg-white dark:bg-[#0D1A30] shadow-sm text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'}`}
              >
                Monthly Report (Last 30 Days)
              </button>
            </div>
            <button type="button" onClick={exportReportExcel} className={btnSecondaryCls}>
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Export Report Excel
            </button>
          </div>

          <div className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-[#091428] text-xs font-semibold text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="text-left px-5 py-3">Student</th>
                    <th className="text-left px-4 py-3">Course</th>
                    <th className="text-right px-4 py-3">Present</th>
                    <th className="text-right px-4 py-3">Late</th>
                    <th className="text-right px-4 py-3">Absent</th>
                    <th className="text-right px-5 py-3">Attendance Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {periodReportRows.map((r) => (
                    <tr key={r.student.id}>
                      <td className="px-5 py-3 text-xs font-semibold text-slate-900 dark:text-white">
                        {r.student.fullName}
                        <span className="block font-mono font-normal text-slate-400">{r.student.regNumber}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{r.course}</td>
                      <td className="px-4 py-3 text-right text-xs tabular-nums text-emerald-600 font-semibold">{r.present}</td>
                      <td className="px-4 py-3 text-right text-xs tabular-nums text-amber-600 font-semibold">{r.late}</td>
                      <td className="px-4 py-3 text-right text-xs tabular-nums text-red-600 font-semibold">{r.absent}</td>
                      <td className="px-5 py-3 text-right text-xs tabular-nums font-bold text-slate-900 dark:text-white">
                        {r.total > 0 ? `${r.rate}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
