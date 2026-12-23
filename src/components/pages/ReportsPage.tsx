import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  computeStudentBalance,
  exportTableToPDF,
  exportToCSV,
  exportToExcel,
  formatCurrency,
  formatDate,
} from '../../utils/storage';
import { btnPrimaryCls, btnSecondaryCls, PageHeader } from '../ui/Common';

type ReportType =
  | 'student_registration'
  | 'course_registration'
  | 'attendance'
  | 'payments'
  | 'outstanding'
  | 'staff'
  | 'examinations'
  | 'graduation'
  | 'certificates';

const REPORT_DEFS: Array<{ id: ReportType; title: string; description: string }> = [
  { id: 'student_registration', title: 'Student Registration Report', description: 'Complete roster with registration details' },
  { id: 'course_registration', title: 'Course Registration Report', description: 'Enrollment totals and revenue per course' },
  { id: 'attendance', title: 'Attendance Report', description: 'Cumulative attendance counts per student' },
  { id: 'payments', title: 'Payment Report', description: 'All receipts and fee collections' },
  { id: 'outstanding', title: 'Outstanding Balance Report', description: 'Students with pending fee balances' },
  { id: 'staff', title: 'Staff & Payroll Report', description: 'Personnel roster and salary summary' },
  { id: 'examinations', title: 'Examination Results Report', description: 'Recorded CA, exam scores, and grades' },
  { id: 'graduation', title: 'Graduation Report', description: 'Students who have completed training' },
  { id: 'certificates', title: 'Certificate Report', description: 'Issued certificates and verification codes' },
];

export const ReportsPage: React.FC = () => {
  const { db } = useApp();
  const sym = db.settings.currencySymbol;
  const [selected, setSelected] = useState<ReportType>('student_registration');

  const reportData = useMemo((): { title: string; headers: string[]; rows: (string | number)[][] } => {
    switch (selected) {
      case 'student_registration':
        return {
          title: 'Student Registration Report',
          headers: ['Reg. No.', 'Full Name', 'Gender', 'Course', 'Batch', 'Reg. Date', 'Status'],
          rows: db.students.map((s) => [
            s.regNumber,
            s.fullName,
            s.gender,
            db.courses.find((c) => c.id === s.courseId)?.title ?? '—',
            s.batch,
            formatDate(s.registrationDate),
            s.status,
          ]),
        };
      case 'course_registration':
        return {
          title: 'Course Registration Report',
          headers: ['Code', 'Course Title', 'Duration', 'Fee', 'Enrolled', 'Potential Revenue'],
          rows: db.courses.map((c) => {
            const count = db.students.filter((s) => s.courseId === c.id).length;
            return [c.code, c.title, c.duration, formatCurrency(c.fee + c.registrationFee, sym), count, formatCurrency((c.fee + c.registrationFee) * count, sym)];
          }),
        };
      case 'attendance':
        return {
          title: 'Attendance Summary Report',
          headers: ['Reg. No.', 'Student Name', 'Present', 'Late', 'Absent', 'Total Sessions', 'Rate'],
          rows: db.students.map((s) => {
            const logs = db.attendance.filter((a) => a.studentId === s.id);
            const p = logs.filter((a) => a.status === 'Present').length;
            const l = logs.filter((a) => a.status === 'Late').length;
            const ab = logs.filter((a) => a.status === 'Absent').length;
            const rate = logs.length ? `${Math.round(((p + l) / logs.length) * 100)}%` : '—';
            return [s.regNumber, s.fullName, p, l, ab, logs.length, rate];
          }),
        };
      case 'payments':
        return {
          title: 'Payment Transactions Report',
          headers: ['Receipt No.', 'Date', 'Student', 'Category', 'Method', 'Amount'],
          rows: db.payments.map((p) => [
            p.receiptNumber,
            formatDate(p.date),
            db.students.find((s) => s.id === p.studentId)?.fullName ?? '—',
            p.category,
            p.method,
            formatCurrency(p.amount, sym),
          ]),
        };
      case 'outstanding':
        return {
          title: 'Outstanding Balances Report',
          headers: ['Reg. No.', 'Student Name', 'Course', 'Total Fee', 'Paid', 'Balance'],
          rows: db.students
            .map((s) => ({ s, bal: computeStudentBalance(s, db.courses, db.payments) }))
            .filter((x) => x.bal.balance > 0)
            .map(({ s, bal }) => [
              s.regNumber,
              s.fullName,
              db.courses.find((c) => c.id === s.courseId)?.title ?? '—',
              formatCurrency(bal.totalFee, sym),
              formatCurrency(bal.amountPaid, sym),
              formatCurrency(bal.balance, sym),
            ]),
        };
      case 'staff':
        return {
          title: 'Staff & Payroll Report',
          headers: ['Staff ID', 'Full Name', 'Department', 'Position', 'Salary', 'Status'],
          rows: db.staff.map((st) => [st.staffId, st.fullName, st.department, st.position, formatCurrency(st.salary, sym), st.status]),
        };
      case 'examinations':
        return {
          title: 'Examination Results Report',
          headers: ['Exam', 'Student', 'CA', 'Exam', 'Total', 'Grade', 'Remark'],
          rows: db.results.map((r) => [
            db.exams.find((e) => e.id === r.examId)?.title ?? '—',
            db.students.find((s) => s.id === r.studentId)?.fullName ?? '—',
            r.caScore,
            r.examScore,
            r.totalScore,
            r.grade,
            r.remark,
          ]),
        };
      case 'graduation':
        return {
          title: 'Graduation Report',
          headers: ['Reg. No.', 'Full Name', 'Course', 'Batch', 'Phone', 'Payment'],
          rows: db.students
            .filter((s) => s.status === 'Graduated')
            .map((s) => [
              s.regNumber,
              s.fullName,
              db.courses.find((c) => c.id === s.courseId)?.title ?? '—',
              s.batch,
              s.phone,
              s.paymentStatus,
            ]),
        };
      case 'certificates':
        return {
          title: 'Certificate Register Report',
          headers: ['Certificate No.', 'Student Name', 'Course', 'Grade', 'Completed', 'Status'],
          rows: db.certificates.map((c) => [
            c.certificateNumber,
            c.studentName,
            c.courseTitle,
            c.grade ?? 'Pass',
            formatDate(c.completionDate),
            c.status,
          ]),
        };
    }
  }, [selected, db, sym]);

  const asObjects = () =>
    reportData.rows.map((row) =>
      Object.fromEntries(reportData.headers.map((h, i) => [h, row[i]])),
    );

  return (
    <div>
      <PageHeader
        title="Institutional Reports Center"
        description="Preview, download in Excel, CSV, or PDF, and print all 9 institutional reports."
        actions={
          <>
            <button type="button" onClick={() => exportToExcel(asObjects(), `youngk-${selected}`, reportData.title)} className={btnSecondaryCls}>
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Excel
            </button>
            <button type="button" onClick={() => exportToCSV(asObjects(), `youngk-${selected}`)} className={btnSecondaryCls}>
              <Download className="h-4 w-4" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => exportTableToPDF(reportData.title, db.settings.name, reportData.headers, reportData.rows, `youngk-${selected}`, `Total records: ${reportData.rows.length}`)}
              className={btnPrimaryCls}
            >
              <Printer className="h-4 w-4" />
              Download PDF
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-4 space-y-1.5 no-print">
          {REPORT_DEFS.map((r) => {
            const active = selected === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelected(r.id)}
                className={`w-full text-left px-4 py-3 rounded-xl border transition-colors ${
                  active
                    ? 'border-[#1D4ED8] bg-blue-50/70 dark:bg-blue-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A30] hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{r.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{r.description}</p>
              </button>
            );
          })}
        </div>

        <div className="xl:col-span-8">
          <div className="print-surface rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">{reportData.title}</h2>
                <p className="text-xs text-slate-500 tabular-nums">{reportData.rows.length} record(s)</p>
              </div>
              <button type="button" onClick={() => window.print()} className={`${btnSecondaryCls} !py-1.5 !text-xs no-print`}>
                <Printer className="h-3.5 w-3.5" />
                Print View
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-[#091428] font-semibold text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    {reportData.headers.map((h) => (
                      <th key={h} className="text-left px-4 py-3 whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {reportData.rows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      {row.map((val, cIdx) => (
                        <td key={cIdx} className="px-4 py-3 text-slate-800 dark:text-slate-200 whitespace-nowrap tabular-nums">
                          {val}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {reportData.rows.length === 0 && (
                    <tr>
                      <td colSpan={reportData.headers.length} className="py-10 text-center text-slate-500">
                        No records available for this report.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
