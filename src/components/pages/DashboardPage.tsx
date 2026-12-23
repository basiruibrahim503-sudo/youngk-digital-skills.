import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarCheck,
  CreditCard,
  GraduationCap,
  Layers,
  UserPlus,
  Users,
  UserSquare2,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { computeStudentBalance, formatCurrency, formatDate } from '../../utils/storage';
import { Avatar, btnPrimaryCls, btnSecondaryCls, statusTextTone } from '../ui/Common';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const DashboardPage: React.FC = () => {
  const { db, currentUser, setActivePage, can, theme } = useApp();
  const sym = db.settings.currencySymbol;

  const stats = useMemo(() => {
    const totalStudents = db.students.length;
    const activeStudents = db.students.filter((s) => s.status === 'Active').length;
    const graduatedStudents = db.students.filter((s) => s.status === 'Graduated').length;
    const totalInstructors = db.staff.filter((s) => s.isInstructor && s.status === 'Active').length;
    const totalCourses = db.courses.filter((c) => c.status === 'Active').length;
    const totalProgrammes = db.batches.length;
    const totalStaff = db.staff.length;
    const totalPayments = db.payments.reduce((sum, p) => sum + p.amount, 0);
    const totalOutstanding = db.students.reduce(
      (sum, s) => sum + computeStudentBalance(s, db.courses, db.payments).balance,
      0,
    );

    // Daily attendance rate (latest recorded date or today)
    const dates = [...new Set(db.attendance.map((a) => a.date))].sort();
    const latestDate = dates[dates.length - 1];
    const latestAtt = latestDate ? db.attendance.filter((a) => a.date === latestDate) : [];
    const presentCount = latestAtt.filter((a) => a.status === 'Present' || a.status === 'Late').length;
    const attendanceRate = latestAtt.length ? Math.round((presentCount / latestAtt.length) * 100) : 0;

    return {
      totalStudents,
      activeStudents,
      graduatedStudents,
      totalInstructors,
      totalCourses,
      totalProgrammes,
      totalStaff,
      totalPayments,
      totalOutstanding,
      attendanceRate,
      latestDate,
      latestAttTotal: latestAtt.length,
    };
  }, [db]);

  const monthlyData = useMemo(() => {
    return MONTHS.map((label, idx) => {
      const m = idx + 1;
      const regs = db.students.filter((s) => {
        const d = new Date(s.registrationDate);
        return !Number.isNaN(d.getTime()) && d.getMonth() + 1 === m;
      }).length;
      const revenue = db.payments
        .filter((p) => {
          const d = new Date(p.date);
          return !Number.isNaN(d.getTime()) && d.getMonth() + 1 === m;
        })
        .reduce((sum, p) => sum + p.amount, 0);
      return { month: label, registrations: regs, revenue: Math.round(revenue / 1000) };
    });
  }, [db.students, db.payments]);

  const courseChartData = useMemo(() => {
    const counts = db.courses
      .map((c) => ({
        name: c.title.length > 18 ? `${c.title.slice(0, 16)}…` : c.title,
        students: db.students.filter((s) => s.courseId === c.id).length,
      }))
      .filter((x) => x.students > 0)
      .sort((a, b) => b.students - a.students)
      .slice(0, 7);
    return counts;
  }, [db.courses, db.students]);

  const paymentPieData = useMemo(() => {
    const paid = db.students.filter((s) => computeStudentBalance(s, db.courses, db.payments).paymentStatus === 'Paid').length;
    const partial = db.students.filter((s) => computeStudentBalance(s, db.courses, db.payments).paymentStatus === 'Partial').length;
    const unpaid = db.students.filter((s) => computeStudentBalance(s, db.courses, db.payments).paymentStatus === 'Unpaid').length;
    return [
      { name: 'Paid', value: paid, color: '#16A34A' },
      { name: 'Partial', value: partial, color: '#C59B27' },
      { name: 'Unpaid', value: unpaid, color: '#DC2626' },
    ];
  }, [db.students, db.courses, db.payments]);

  const axisColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const gridColor = theme === 'dark' ? '#1E293B' : '#E2E8F0';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#0B1D3A' : '#FFFFFF',
    borderColor: theme === 'dark' ? '#334155' : '#E2E8F0',
    borderRadius: '8px',
    color: theme === 'dark' ? '#F8FAFC' : '#0F172A',
    fontSize: '12px',
  };

  const kpiCards = [
    { label: 'Total Students', value: stats.totalStudents, icon: Users, sub: `${stats.activeStudents} active · ${stats.graduatedStudents} graduated`, accent: 'text-[#1D4ED8] dark:text-blue-400' },
    { label: 'Active Students', value: stats.activeStudents, icon: UserPlus, sub: 'Currently enrolled', accent: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'Graduated Students', value: stats.graduatedStudents, icon: GraduationCap, sub: `${db.certificates.length} certificates issued`, accent: 'text-[#C59B27]' },
    { label: 'Instructors', value: stats.totalInstructors, icon: UserSquare2, sub: `${stats.totalStaff} total staff`, accent: 'text-[#0B1D3A] dark:text-slate-200' },
    { label: 'Available Courses', value: stats.totalCourses, icon: BookOpen, sub: `${stats.totalProgrammes} training programmes`, accent: 'text-[#1D4ED8] dark:text-blue-400' },
    { label: 'Payments Received', value: formatCurrency(stats.totalPayments, sym), icon: Wallet, sub: `${db.payments.length} receipts logged`, accent: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'Outstanding Fees', value: formatCurrency(stats.totalOutstanding, sym), icon: CreditCard, sub: 'Pending student balances', accent: 'text-red-600 dark:text-red-400' },
    { label: 'Daily Attendance', value: `${stats.attendanceRate}%`, icon: CalendarCheck, sub: stats.latestDate ? `${formatDate(stats.latestDate)} · ${stats.latestAttTotal} logged` : 'No logs yet', accent: 'text-[#C59B27]' },
  ];

  const recentStudents = db.students.slice(0, 5);
  const recentLogs = db.activityLogs.slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Executive Welcome Banner */}
      <div className="rounded-xl bg-[#0B1D3A] text-white p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 border border-[#193A6E]">
        <div>
          <p className="text-xs font-semibold text-[#DFB743]">
            {db.settings.name} · Academic Session {db.settings.currentSession}
          </p>
          <h1 className="text-2xl font-bold mt-1">
            Welcome, {currentUser?.fullName ?? 'Administrator'}
          </h1>
          <p className="text-sm text-slate-300 mt-1 max-w-2xl">
            Live summary across {stats.totalCourses} courses, {stats.totalProgrammes} training programmes, and {stats.totalStaff} institutional staff members.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {can('manage_students') && (
            <button type="button" onClick={() => setActivePage('students')} className={btnPrimaryCls}>
              <Users className="h-4 w-4" />
              Manage Students
            </button>
          )}
          {can('manage_payments') && (
            <button type="button" onClick={() => setActivePage('payments')} className={btnSecondaryCls + ' !bg-white/10 !border-white/20 !text-white hover:!bg-white/20'}>
              <CreditCard className="h-4 w-4" />
              Payments
            </button>
          )}
          {can('manage_certificates') && (
            <button type="button" onClick={() => setActivePage('certificates')} className={btnSecondaryCls + ' !bg-white/10 !border-white/20 !text-white hover:!bg-white/20'}>
              <Award className="h-4 w-4" />
              Certificates
            </button>
          )}
        </div>
      </div>

      {/* 8-KPI Responsive Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="p-5 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{kpi.label}</p>
                <Icon className={`h-4 w-4 shrink-0 ${kpi.accent}`} />
              </div>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-3 tabular-nums tracking-tight">
                {kpi.value}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Secondary Count Strip for Staff & Programmes */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="px-5 py-3.5 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-300">
            <Layers className="h-4 w-4 text-[#1D4ED8]" />
            Total Training Programmes
          </span>
          <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">{stats.totalProgrammes}</span>
        </div>
        <div className="px-5 py-3.5 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-300">
            <UserSquare2 className="h-4 w-4 text-[#C59B27]" />
            Total Registered Staff
          </span>
          <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">{stats.totalStaff}</span>
        </div>
        <div className="px-5 py-3.5 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-300">
            <Award className="h-4 w-4 text-emerald-600" />
            Certificates Issued
          </span>
          <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">{db.certificates.length}</span>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 p-5 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Monthly Financial Revenue & Registrations</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Revenue shown in thousands ({sym}k) across 2026</p>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" stroke={axisColor} tick={{ fontSize: 11 }} />
                <YAxis stroke={axisColor} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name={`Revenue (${sym}k)`}
                  stroke="#1D4ED8"
                  strokeWidth={2.5}
                  fill="url(#revGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-4 p-5 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 flex flex-col">
          <div className="mb-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Student Payment Status</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Breakdown by fee settlement state</p>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={paymentPieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {paymentPieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            {paymentPieData.map((item) => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ backgroundColor: item.color }} />
                  {item.name}
                </span>
                <span className="font-bold text-slate-900 dark:text-white tabular-nums">{item.value} students</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Course Distribution Bar Chart + Recent Registrations + Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 p-5 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Enrollment by Course</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Most enrolled programmes right now</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={courseChartData} layout="vertical" margin={{ top: 0, right: 16, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                <XAxis type="number" allowDecimals={false} stroke={axisColor} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={112} stroke={axisColor} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="students" name="Students" fill="#C59B27" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-7 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Recent Student Registrations</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Latest enrollments recorded in the system</p>
            </div>
            {can('manage_students') && (
              <button
                type="button"
                onClick={() => setActivePage('students')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-[#091428] text-xs font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="text-left px-5 py-3">Student</th>
                  <th className="text-left px-4 py-3">Reg. No.</th>
                  <th className="text-left px-4 py-3">Course</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-5 py-3">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentStudents.map((s) => {
                  const course = db.courses.find((c) => c.id === s.courseId);
                  const { balance } = computeStudentBalance(s, db.courses, db.payments);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar src={s.photoUrl} name={s.fullName} size="sm" />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-white truncate">{s.fullName}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{formatDate(s.registrationDate)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">{s.regNumber}</td>
                      <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300 truncate max-w-[160px]">{course?.title ?? '—'}</td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        <span className={statusTextTone(s.status)}>{s.status}</span>
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {formatCurrency(balance, sym)}
                      </td>
                    </tr>
                  );
                })}
                {recentStudents.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-500">
                      No students registered yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Recent Activity Log */}
      <div className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Recent Institutional Activities</h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{db.activityLogs.length} entries logged</span>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {recentLogs.map((log) => (
            <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
              <div className="text-slate-700 dark:text-slate-300">
                <strong className="text-slate-900 dark:text-white">{log.actorName}</strong>{' '}
                <span>{log.action.toLowerCase()}</span>{' '}
                <span className="text-slate-500 dark:text-slate-400">· {log.entityType}:</span>{' '}
                <strong className="font-medium text-slate-900 dark:text-slate-100">{log.entityLabel}</strong>
              </div>
              <span className="text-[11px] font-mono text-slate-400 shrink-0">{formatDate(log.timestamp)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
