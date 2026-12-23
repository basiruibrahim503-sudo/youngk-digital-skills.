import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PaymentCategory, PaymentMethod, PaymentRecord } from '../../types';
import {
  computeStudentBalance,
  exportTableToPDF,
  exportToExcel,
  formatCurrency,
  formatDate,
  todayISO,
} from '../../utils/storage';
import {
  BrandLogo,
  btnPrimaryCls,
  btnSecondaryCls,
  ConfirmModal,
  inputCls,
  labelCls,
  Modal,
  PageHeader,
  statusTextTone,
} from '../ui/Common';

export const PaymentsPage: React.FC = () => {
  const { db, can, addPayment, deletePayment } = useApp();
  const sym = db.settings.currencySymbol;

  const [tab, setTab] = useState<'ledger' | 'balances' | 'reports'>('ledger');
  const [search, setSearch] = useState('');
  const [reportScope, setReportScope] = useState<'daily' | 'monthly' | 'annual'>('monthly');

  const [modalOpen, setModalOpen] = useState(false);
  const [receiptPayment, setReceiptPayment] = useState<PaymentRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PaymentRecord | null>(null);

  const [form, setForm] = useState({
    studentId: db.students[0]?.id ?? '',
    category: 'Course Fee' as PaymentCategory,
    amount: 50000,
    date: todayISO(),
    method: 'Bank Transfer' as PaymentMethod,
    reference: '',
    notes: '',
  });

  const totals = useMemo(() => {
    const received = db.payments.reduce((sum, p) => sum + p.amount, 0);
    const expected = db.students.reduce(
      (sum, s) => sum + computeStudentBalance(s, db.courses, db.payments).totalFee,
      0,
    );
    const outstanding = db.students.reduce(
      (sum, s) => sum + computeStudentBalance(s, db.courses, db.payments).balance,
      0,
    );
    return { received, expected, outstanding };
  }, [db.payments, db.students, db.courses]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.payments.filter((p) => {
      if (!q) return true;
      const stu = db.students.find((s) => s.id === p.studentId);
      return (
        p.receiptNumber.toLowerCase().includes(q) ||
        p.reference.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (stu?.fullName.toLowerCase().includes(q) ?? false) ||
        (stu?.regNumber.toLowerCase().includes(q) ?? false)
      );
    });
  }, [db.payments, db.students, search]);

  const studentBalances = useMemo(() => {
    return db.students
      .map((s) => {
        const course = db.courses.find((c) => c.id === s.courseId);
        const bal = computeStudentBalance(s, db.courses, db.payments);
        return { student: s, course, ...bal };
      })
      .sort((a, b) => b.balance - a.balance);
  }, [db.students, db.courses, db.payments]);

  const reportPayments = useMemo(() => {
    const today = todayISO();
    const month = today.slice(0, 7);
    const year = today.slice(0, 4);
    return db.payments.filter((p) => {
      if (reportScope === 'daily') return p.date === today;
      if (reportScope === 'monthly') return p.date.startsWith(month);
      return p.date.startsWith(year);
    });
  }, [db.payments, reportScope]);

  const selectedStudentBal = useMemo(() => {
    const s = db.students.find((st) => st.id === form.studentId);
    if (!s) return null;
    return computeStudentBalance(s, db.courses, db.payments);
  }, [form.studentId, db.students, db.courses, db.payments]);

  const openRecordPayment = (preselectStudentId?: string) => {
    const targetId = preselectStudentId ?? db.students[0]?.id ?? '';
    const st = db.students.find((s) => s.id === targetId);
    const bal = st ? computeStudentBalance(st, db.courses, db.payments).balance : 50000;
    setForm({
      studentId: targetId,
      category: 'Course Fee',
      amount: bal > 0 ? bal : 50000,
      date: todayISO(),
      method: 'Bank Transfer',
      reference: `REF-${Date.now().toString().slice(-6)}`,
      notes: '',
    });
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const stu = db.students.find((s) => s.id === form.studentId);
    if (!stu || form.amount <= 0) return;
    const rec = addPayment({
      studentId: stu.id,
      courseId: stu.courseId,
      category: form.category,
      amount: Number(form.amount),
      date: form.date,
      method: form.method,
      reference: form.reference.trim() || `REF-${Date.now().toString().slice(-6)}`,
      notes: form.notes.trim(),
    });
    setModalOpen(false);
    setReceiptPayment(rec);
  };

  const exportFinancialExcel = () => {
    exportToExcel(
      filteredPayments.map((p) => {
        const stu = db.students.find((s) => s.id === p.studentId);
        const course = db.courses.find((c) => c.id === p.courseId);
        return {
          'Receipt No': p.receiptNumber,
          Student: stu?.fullName ?? '',
          'Reg No': stu?.regNumber ?? '',
          Course: course?.title ?? '',
          Category: p.category,
          Amount: p.amount,
          Date: p.date,
          Method: p.method,
          Reference: p.reference,
          'Recorded By': p.recordedBy,
        };
      }),
      'youngk-payments-ledger',
      'Payments',
    );
  };

  const exportFinancialPDF = () => {
    exportTableToPDF(
      `Financial Report (${reportScope.toUpperCase()})`,
      db.settings.name,
      ['Receipt', 'Date', 'Student', 'Category', 'Method', 'Amount'],
      reportPayments.map((p) => {
        const stu = db.students.find((s) => s.id === p.studentId);
        return [p.receiptNumber, p.date, stu?.fullName ?? '—', p.category, p.method, formatCurrency(p.amount, sym)];
      }),
      `youngk-financial-${reportScope}`,
      `Total collected in period: ${formatCurrency(reportPayments.reduce((a, b) => a + b.amount, 0), sym)}`,
    );
  };

  return (
    <div>
      <PageHeader
        title="Payments & Financial Management"
        description="Track tuition, registration, and training fees with automatic balance calculation and printable receipts."
        actions={
          <>
            <button type="button" onClick={exportFinancialExcel} className={btnSecondaryCls}>
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Excel
            </button>
            <button type="button" onClick={exportFinancialPDF} className={btnSecondaryCls}>
              <Printer className="h-4 w-4" />
              PDF Report
            </button>
            {can('manage_payments') && (
              <button type="button" onClick={() => openRecordPayment()} className={btnPrimaryCls}>
                <Plus className="h-4 w-4" />
                Record Payment
              </button>
            )}
          </>
        }
      />

      {/* Financial Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        <div className="p-5 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-semibold text-slate-500">Total Expected Fees</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-slate-900 dark:text-white">{formatCurrency(totals.expected, sym)}</p>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-semibold text-slate-500">Total Payments Received</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-emerald-700 dark:text-emerald-400">{formatCurrency(totals.received, sym)}</p>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-semibold text-slate-500">Total Outstanding Balance</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-red-700 dark:text-red-400">{formatCurrency(totals.outstanding, sym)}</p>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-800/70 p-1 w-fit">
          {([
            ['ledger', 'Payment History'],
            ['balances', 'Student Balances'],
            ['reports', 'Daily / Monthly / Annual'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                tab === key
                  ? 'bg-white dark:bg-[#0D1A30] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'ledger' && (
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search receipt, student, ref..."
              className={`${inputCls} pl-9`}
            />
          </div>
        )}
      </div>

      {tab === 'ledger' && (
        <div className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-[#091428] text-xs font-semibold text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="text-left px-5 py-3">Receipt No.</th>
                  <th className="text-left px-4 py-3">Student</th>
                  <th className="text-left px-4 py-3">Category</th>
                  <th className="text-left px-4 py-3">Method & Ref</th>
                  <th className="text-left px-4 py-3">Date</th>
                  <th className="text-right px-4 py-3">Amount</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredPayments.map((p) => {
                  const stu = db.students.find((s) => s.id === p.studentId);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-[#1D4ED8] dark:text-[#DFB743] whitespace-nowrap">
                        {p.receiptNumber}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-semibold text-slate-900 dark:text-white">{stu?.fullName ?? 'Deleted Student'}</p>
                        <p className="font-mono text-slate-400">{stu?.regNumber ?? '—'}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">{p.category}</td>
                      <td className="px-4 py-3 text-xs">
                        <p className="text-slate-800 dark:text-slate-200">{p.method}</p>
                        <p className="font-mono text-[11px] text-slate-400">{p.reference}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">{formatDate(p.date)}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        {formatCurrency(p.amount, sym)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setReceiptPayment(p)}
                          className="p-1.5 rounded-md text-slate-500 hover:text-[#1D4ED8]"
                          title="View & print receipt"
                          aria-label={`View receipt ${p.receiptNumber}`}
                        >
                          <Receipt className="h-4 w-4" />
                        </button>
                        {can('manage_payments') && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            className="p-1.5 rounded-md text-slate-500 hover:text-red-600"
                            title="Delete payment"
                            aria-label={`Delete ${p.receiptNumber}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'balances' && (
        <div className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-[#091428] text-xs font-semibold text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="text-left px-5 py-3">Student</th>
                  <th className="text-left px-4 py-3">Course</th>
                  <th className="text-right px-4 py-3">Total Fee</th>
                  <th className="text-right px-4 py-3">Paid</th>
                  <th className="text-right px-4 py-3">Balance</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-5 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {studentBalances.map(({ student, course, totalFee, amountPaid, balance, paymentStatus }) => (
                  <tr key={student.id}>
                    <td className="px-5 py-3 text-xs">
                      <p className="font-semibold text-slate-900 dark:text-white">{student.fullName}</p>
                      <p className="font-mono text-slate-400">{student.regNumber}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{course?.title ?? '—'}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{formatCurrency(totalFee, sym)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-emerald-700 dark:text-emerald-400">{formatCurrency(amountPaid, sym)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-bold tabular-nums text-red-700 dark:text-red-400">{formatCurrency(balance, sym)}</td>
                    <td className="px-4 py-3 text-xs"><span className={statusTextTone(paymentStatus)}>{paymentStatus}</span></td>
                    <td className="px-5 py-3 text-right">
                      {balance > 0 && can('manage_payments') ? (
                        <button
                          type="button"
                          onClick={() => openRecordPayment(student.id)}
                          className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline whitespace-nowrap"
                        >
                          Collect Fee
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Settled</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-800/70 p-1">
              {(['daily', 'monthly', 'annual'] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setReportScope(sc)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md capitalize ${
                    reportScope === sc ? 'bg-white dark:bg-[#0D1A30] shadow-sm text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {sc} Report
                </button>
              ))}
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
              Period Total: {formatCurrency(reportPayments.reduce((s, p) => s + p.amount, 0), sym)} ({reportPayments.length} receipts)
            </p>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-[#091428] text-xs font-semibold text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="text-left px-5 py-3">Date</th>
                    <th className="text-left px-4 py-3">Receipt</th>
                    <th className="text-left px-4 py-3">Student</th>
                    <th className="text-left px-4 py-3">Method</th>
                    <th className="text-right px-5 py-3">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {reportPayments.map((p) => {
                    const stu = db.students.find((s) => s.id === p.studentId);
                    return (
                      <tr key={p.id}>
                        <td className="px-5 py-3 text-xs font-mono">{formatDate(p.date)}</td>
                        <td className="px-4 py-3 text-xs font-mono font-semibold">{p.receiptNumber}</td>
                        <td className="px-4 py-3 text-xs">{stu?.fullName ?? '—'}</td>
                        <td className="px-4 py-3 text-xs">{p.method}</td>
                        <td className="px-5 py-3 text-right font-mono text-xs font-bold tabular-nums">{formatCurrency(p.amount, sym)}</td>
                      </tr>
                    );
                  })}
                  {reportPayments.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-xs text-slate-500">
                        No transactions recorded for this {reportScope} period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Student Payment"
        subtitle="Receipt number is generated automatically and student balance updates instantly."
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryCls}>Cancel</button>
            <button type="submit" form="payment-form" className={btnPrimaryCls}>Save & Generate Receipt</button>
          </>
        }
      >
        <form id="payment-form" onSubmit={handleSave} className="space-y-4">
          <div>
            <label className={labelCls}>Student *</label>
            <select
              required
              value={form.studentId}
              onChange={(e) => {
                const sid = e.target.value;
                const st = db.students.find((s) => s.id === sid);
                const bal = st ? computeStudentBalance(st, db.courses, db.payments).balance : 0;
                setForm((f) => ({ ...f, studentId: sid, amount: bal > 0 ? bal : f.amount }));
              }}
              className={inputCls}
            >
              {db.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.regNumber})
                </option>
              ))}
            </select>
            {selectedStudentBal && (
              <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
                Total Fee: {formatCurrency(selectedStudentBal.totalFee, sym)} · Paid: {formatCurrency(selectedStudentBal.amountPaid, sym)} ·{' '}
                <strong className="text-red-600 dark:text-red-400">Balance: {formatCurrency(selectedStudentBal.balance, sym)}</strong>
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Category</label>
              <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as PaymentCategory }))} className={inputCls}>
                <option>Registration Fee</option>
                <option>Course Fee</option>
                <option>Training Fee</option>
                <option>Examination Fee</option>
                <option>Certificate Fee</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Amount ({sym}) *</label>
              <input type="number" min={1} required value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: Number(e.target.value) }))} className={`${inputCls} tabular-nums`} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Payment Method</label>
              <select value={form.method} onChange={(e) => setForm((f) => ({ ...f, method: e.target.value as PaymentMethod }))} className={inputCls}>
                <option>Bank Transfer</option>
                <option>Cash</option>
                <option>POS / Card</option>
                <option>Online Payment</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Payment Date</label>
              <input type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Transaction Reference</label>
            <input value={form.reference} onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))} className={`${inputCls} font-mono`} />
          </div>
          <div>
            <label className={labelCls}>Notes</label>
            <input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} className={inputCls} placeholder="Optional payment remarks" />
          </div>
        </form>
      </Modal>

      {/* Official Printable Receipt Modal */}
      {receiptPayment && (() => {
        const stu = db.students.find((s) => s.id === receiptPayment.studentId);
        const course = db.courses.find((c) => c.id === receiptPayment.courseId);
        const bal = stu ? computeStudentBalance(stu, db.courses, db.payments) : null;
        return (
          <Modal
            open={true}
            onClose={() => setReceiptPayment(null)}
            title="Official Payment Receipt"
            subtitle={receiptPayment.receiptNumber}
            size="md"
            footer={
              <>
                <button type="button" onClick={() => setReceiptPayment(null)} className={btnSecondaryCls}>Close</button>
                <button type="button" onClick={() => window.print()} className={btnPrimaryCls}>
                  <Printer className="h-4 w-4" />
                  Print Receipt
                </button>
              </>
            }
          >
            <div className="print-surface p-6 rounded-xl border-2 border-[#0B1D3A]/15 bg-white text-slate-900">
              <div className="flex items-center justify-between pb-4 border-b-2 border-[#C59B27]">
                <div className="flex items-center gap-3">
                  <BrandLogo logoUrl={db.settings.logoUrl} size="md" />
                  <div>
                    <h3 className="text-base font-extrabold text-[#0B1D3A]">{db.settings.name}</h3>
                    <p className="text-[11px] text-slate-500">{db.settings.address}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-[#1D4ED8]">OFFICIAL RECEIPT</p>
                  <p className="font-mono text-xs font-semibold text-slate-700">{receiptPayment.receiptNumber}</p>
                </div>
              </div>

              <div className="my-5 space-y-2.5 text-xs">
                {[
                  ['Received From', stu?.fullName ?? '—'],
                  ['Registration Number', stu?.regNumber ?? '—'],
                  ['Course Programme', course?.title ?? '—'],
                  ['Payment Category', receiptPayment.category],
                  ['Payment Method', receiptPayment.method],
                  ['Transaction Reference', receiptPayment.reference],
                  ['Date Paid', formatDate(receiptPayment.date)],
                  ['Recorded By', receiptPayment.recordedBy],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 py-1 border-b border-dashed border-slate-200">
                    <span className="text-slate-500">{label}</span>
                    <span className="font-semibold text-slate-900 text-right">{value}</span>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-lg bg-[#0B1D3A] text-white flex items-center justify-between">
                <span className="text-xs font-medium text-slate-200">Amount Paid</span>
                <span className="text-xl font-bold font-mono tabular-nums text-[#DFB743]">
                  {formatCurrency(receiptPayment.amount, sym)}
                </span>
              </div>

              {bal && (
                <div className="mt-3 flex justify-between text-xs text-slate-600 tabular-nums">
                  <span>Cumulative Paid: <strong>{formatCurrency(bal.amountPaid, sym)}</strong></span>
                  <span>Remaining Balance: <strong className={bal.balance > 0 ? 'text-red-700' : 'text-emerald-700'}>{formatCurrency(bal.balance, sym)}</strong></span>
                </div>
              )}

              <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
                <span>Authorized Bursary Signature: _________________</span>
                <span>{db.settings.phone}</span>
              </div>
            </div>
          </Modal>
        );
      })()}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deletePayment(deleteTarget.id)}
        title="Delete Payment Record"
        description={`Void and remove receipt ${deleteTarget?.receiptNumber}? Student fee balance will recalculate automatically.`}
        confirmLabel="Void Payment"
      />
    </div>
  );
};
