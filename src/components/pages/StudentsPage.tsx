import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Student, StudentStatus } from '../../types';
import { NIGERIAN_STATES } from '../../data/assets';
import {
  computeStudentBalance,
  exportTableToPDF,
  exportToCSV,
  exportToExcel,
  formatCurrency,
  formatDate,
  generateRegNumber,
  resizeImageToDataURL,
  todayISO,
} from '../../utils/storage';
import {
  Avatar,
  BrandLogo,
  btnPrimaryCls,
  btnSecondaryCls,
  ConfirmModal,
  EmptyState,
  inputCls,
  labelCls,
  Modal,
  PageHeader,
  Pagination,
  statusTextTone,
} from '../ui/Common';

const PAGE_SIZE = 8;

type StudentFormState = {
  regNumber: string;
  fullName: string;
  photoUrl: string;
  gender: 'Male' | 'Female' | 'Other';
  dateOfBirth: string;
  phone: string;
  email: string;
  stateOfOrigin: string;
  lga: string;
  residentialAddress: string;
  nextOfKin: string;
  emergencyContact: string;
  courseId: string;
  batch: string;
  registrationDate: string;
  status: StudentStatus;
};

const emptyForm = (courseId: string, batch: string, regNumber: string): StudentFormState => ({
  regNumber,
  fullName: '',
  photoUrl: '',
  gender: 'Male',
  dateOfBirth: '2002-01-01',
  phone: '',
  email: '',
  stateOfOrigin: 'FCT',
  lga: NIGERIAN_STATES.FCT[0],
  residentialAddress: '',
  nextOfKin: '',
  emergencyContact: '',
  courseId,
  batch,
  registrationDate: todayISO(),
  status: 'Active',
});

export const StudentsPage: React.FC = () => {
  const {
    db,
    can,
    addStudent,
    updateStudent,
    deleteStudent,
    pushToast,
    focusedRecord,
    clearFocusedRecord,
  } = useApp();

  const sym = db.settings.currencySymbol;
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState<StudentFormState>(() =>
    emptyForm(db.courses[0]?.id ?? '', db.batches[0]?.name ?? 'Batch C — 2026', generateRegNumber(db.students)),
  );
  const [formError, setFormError] = useState('');

  const [profileStudent, setProfileStudent] = useState<Student | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);

  useEffect(() => {
    if (focusedRecord?.page === 'students') {
      const target = db.students.find((s) => s.id === focusedRecord.id);
      if (target) setProfileStudent(target);
      clearFocusedRecord();
    }
  }, [focusedRecord, db.students, clearFocusedRecord]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.students.filter((s) => {
      if (courseFilter !== 'ALL' && s.courseId !== courseFilter) return false;
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      const bal = computeStudentBalance(s, db.courses, db.payments);
      if (paymentFilter !== 'ALL' && bal.paymentStatus !== paymentFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.regNumber.toLowerCase().includes(q) ||
        s.studentId.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.stateOfOrigin.toLowerCase().includes(q)
      );
    });
  }, [db.students, db.courses, db.payments, search, courseFilter, statusFilter, paymentFilter]);

  const paged = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm(db.courses[0]?.id ?? '', db.batches.find((b) => b.status === 'Ongoing')?.name ?? db.batches[0]?.name ?? 'Batch C — 2026', generateRegNumber(db.students)));
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditing(s);
    setForm({
      regNumber: s.regNumber,
      fullName: s.fullName,
      photoUrl: s.photoUrl ?? '',
      gender: s.gender,
      dateOfBirth: s.dateOfBirth,
      phone: s.phone,
      email: s.email,
      stateOfOrigin: s.stateOfOrigin,
      lga: s.lga,
      residentialAddress: s.residentialAddress,
      nextOfKin: s.nextOfKin,
      emergencyContact: s.emergencyContact,
      courseId: s.courseId,
      batch: s.batch,
      registrationDate: s.registrationDate,
      status: s.status,
    });
    setFormError('');
    setFormOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataURL(file, 260);
      setForm((prev) => ({ ...prev, photoUrl: dataUrl }));
    } catch {
      pushToast('error', 'Could not load image file');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.fullName.trim()) {
      setFormError('Full name is required.');
      return;
    }
    if (!form.courseId) {
      setFormError('Please select a course.');
      return;
    }
    if (editing) {
      const res = updateStudent(editing.id, { ...form });
      if (!res.ok) {
        setFormError(res.error ?? 'Update failed');
        return;
      }
    } else {
      const res = addStudent({ ...form });
      if (!res.ok) {
        setFormError(res.error ?? 'Registration failed');
        return;
      }
    }
    setFormOpen(false);
  };

  const exportRows = () =>
    filtered.map((s) => {
      const course = db.courses.find((c) => c.id === s.courseId)?.title ?? '';
      const bal = computeStudentBalance(s, db.courses, db.payments);
      return {
        'Student ID': s.studentId,
        'Reg Number': s.regNumber,
        'Full Name': s.fullName,
        Gender: s.gender,
        'Date of Birth': s.dateOfBirth,
        Phone: s.phone,
        Email: s.email,
        State: s.stateOfOrigin,
        LGA: s.lga,
        Address: s.residentialAddress,
        'Next of Kin': s.nextOfKin,
        'Emergency Contact': s.emergencyContact,
        Course: course,
        Batch: s.batch,
        'Registration Date': s.registrationDate,
        Status: s.status,
        'Payment Status': bal.paymentStatus,
        'Amount Paid': bal.amountPaid,
        Balance: bal.balance,
      };
    });

  const handleExportPDF = () => {
    exportTableToPDF(
      'Student Directory Report',
      db.settings.name,
      ['Reg. No.', 'Full Name', 'Course', 'Batch', 'Phone', 'Status', 'Payment', 'Balance'],
      filtered.map((s) => {
        const course = db.courses.find((c) => c.id === s.courseId)?.title ?? '';
        const bal = computeStudentBalance(s, db.courses, db.payments);
        return [s.regNumber, s.fullName, course, s.batch, s.phone, s.status, bal.paymentStatus, formatCurrency(bal.balance, sym)];
      }),
      'youngk-students-report',
      `Total records: ${filtered.length}`,
    );
  };

  const lgasForState = NIGERIAN_STATES[form.stateOfOrigin] ?? [];

  return (
    <div>
      <PageHeader
        title="Student Management"
        description="Register, search, update, print, and export complete student profiles."
        actions={
          <>
            <button type="button" onClick={() => exportToExcel(exportRows(), 'youngk-students', 'Students')} className={btnSecondaryCls}>
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Excel
            </button>
            <button type="button" onClick={() => exportToCSV(exportRows(), 'youngk-students')} className={btnSecondaryCls}>
              <Download className="h-4 w-4" />
              CSV
            </button>
            <button type="button" onClick={handleExportPDF} className={btnSecondaryCls}>
              <Printer className="h-4 w-4" />
              PDF
            </button>
            {can('manage_students') && (
              <button type="button" onClick={openAdd} className={btnPrimaryCls}>
                <Plus className="h-4 w-4" />
                Register Student
              </button>
            )}
          </>
        }
      />

      {/* Search & Filter Toolbar */}
      <div className="mb-4 p-4 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, reg no, phone..."
            className={`${inputCls} pl-9`}
          />
        </div>
        <select
          value={courseFilter}
          onChange={(e) => {
            setCourseFilter(e.target.value);
            setPage(1);
          }}
          className={inputCls}
          aria-label="Filter by course"
        >
          <option value="ALL">All Courses</option>
          {db.courses.map((c) => (
            <option key={c.id} value={c.id}>{c.title}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className={inputCls}
          aria-label="Filter by student status"
        >
          <option value="ALL">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Graduated">Graduated</option>
          <option value="Suspended">Suspended</option>
          <option value="Withdrawn">Withdrawn</option>
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => {
            setPaymentFilter(e.target.value);
            setPage(1);
          }}
          className={inputCls}
          aria-label="Filter by payment status"
        >
          <option value="ALL">All Payment States</option>
          <option value="Paid">Paid</option>
          <option value="Partial">Partial</option>
          <option value="Unpaid">Unpaid</option>
        </select>
      </div>

      {/* Students Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No student records found"
          description="Try adjusting your filters or register a new student to begin building your institutional roster."
          action={
            can('manage_students') && (
              <button type="button" onClick={openAdd} className={btnPrimaryCls}>
                <Plus className="h-4 w-4" />
                Register First Student
              </button>
            )
          }
        />
      ) : (
        <div className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-[#091428] text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="text-left px-5 py-3">Student</th>
                  <th className="text-left px-4 py-3">ID / Reg. No.</th>
                  <th className="text-left px-4 py-3">Course & Batch</th>
                  <th className="text-left px-4 py-3">Contact</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-left px-4 py-3">Payment</th>
                  <th className="text-right px-4 py-3">Balance</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paged.map((s) => {
                  const course = db.courses.find((c) => c.id === s.courseId);
                  const bal = computeStudentBalance(s, db.courses, db.payments);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar src={s.photoUrl} name={s.fullName} size="md" />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-white truncate">{s.fullName}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {s.gender} · {s.stateOfOrigin}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                        <p className="text-slate-900 dark:text-slate-100 font-medium">{s.regNumber}</p>
                        <p className="text-slate-400">{s.studentId}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-medium text-slate-900 dark:text-white">{course?.title ?? '—'}</p>
                        <p className="text-slate-500 dark:text-slate-400">{s.batch}</p>
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        <p className="text-slate-800 dark:text-slate-200 tabular-nums">{s.phone}</p>
                        <p className="text-slate-500 dark:text-slate-400 truncate max-w-[160px]">{s.email}</p>
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        <span className={statusTextTone(s.status)}>{s.status}</span>
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        <span className={statusTextTone(bal.paymentStatus)}>{bal.paymentStatus}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatCurrency(bal.balance, sym)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setProfileStudent(s)}
                            className="p-1.5 rounded-md text-slate-500 hover:text-[#1D4ED8] hover:bg-blue-50 dark:hover:bg-blue-950/50"
                            title="View profile"
                            aria-label={`View ${s.fullName}`}
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {can('manage_students') && (
                            <button
                              type="button"
                              onClick={() => openEdit(s)}
                              className="p-1.5 rounded-md text-slate-500 hover:text-[#C59B27] hover:bg-amber-50 dark:hover:bg-amber-950/40"
                              title="Edit student"
                              aria-label={`Edit ${s.fullName}`}
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                          )}
                          {can('delete_students') && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(s)}
                              className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                              title="Delete student"
                              aria-label={`Delete ${s.fullName}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
        </div>
      )}

      {/* Add / Edit Student Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Student Record' : 'Register New Student'}
        subtitle={editing ? `${editing.studentId} · ${editing.regNumber}` : 'Student ID is generated automatically upon saving.'}
        size="xl"
        footer={
          <>
            <button type="button" onClick={() => setFormOpen(false)} className={btnSecondaryCls}>
              Cancel
            </button>
            <button type="submit" form="student-form" className={btnPrimaryCls}>
              {editing ? 'Save Changes' : 'Register Student'}
            </button>
          </>
        }
      >
        <form id="student-form" onSubmit={handleSave} className="space-y-5">
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-300">
              {formError}
            </div>
          )}

          {/* Passport photo upload */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <Avatar src={form.photoUrl} name={form.fullName || 'Student'} size="xl" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Passport Photograph</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-2">
                Upload a clear JPEG or PNG portrait (resized automatically).
              </p>
              <label className={`${btnSecondaryCls} !py-1.5 !text-xs cursor-pointer`}>
                <Upload className="h-3.5 w-3.5" />
                Upload Photo
                <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>Registration Number *</label>
              <input
                required
                value={form.regNumber}
                onChange={(e) => setForm((f) => ({ ...f, regNumber: e.target.value }))}
                className={`${inputCls} font-mono`}
                placeholder="YKS/2026/011"
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Full Name *</label>
              <input
                required
                value={form.fullName}
                onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                className={inputCls}
                placeholder="Enter student full name"
              />
            </div>

            <div>
              <label className={labelCls}>Gender *</label>
              <select
                value={form.gender}
                onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value as StudentFormState['gender'] }))}
                className={inputCls}
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Date of Birth</label>
              <input
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => setForm((f) => ({ ...f, dateOfBirth: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Phone Number *</label>
              <input
                required
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                className={inputCls}
                placeholder="+234 800 000 0000"
              />
            </div>

            <div>
              <label className={labelCls}>Email Address</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className={inputCls}
                placeholder="student@email.com"
              />
            </div>
            <div>
              <label className={labelCls}>State of Origin</label>
              <select
                value={form.stateOfOrigin}
                onChange={(e) => {
                  const st = e.target.value;
                  setForm((f) => ({ ...f, stateOfOrigin: st, lga: NIGERIAN_STATES[st]?.[0] ?? '' }));
                }}
                className={inputCls}
              >
                {Object.keys(NIGERIAN_STATES).map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Local Government Area (LGA)</label>
              <input
                list="lga-options"
                value={form.lga}
                onChange={(e) => setForm((f) => ({ ...f, lga: e.target.value }))}
                className={inputCls}
                placeholder="Enter or choose LGA"
              />
              <datalist id="lga-options">
                {lgasForState.map((l) => (
                  <option key={l} value={l} />
                ))}
              </datalist>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className={labelCls}>Residential Address</label>
              <input
                value={form.residentialAddress}
                onChange={(e) => setForm((f) => ({ ...f, residentialAddress: e.target.value }))}
                className={inputCls}
                placeholder="Street address, area, city"
              />
            </div>

            <div>
              <label className={labelCls}>Next of Kin</label>
              <input
                value={form.nextOfKin}
                onChange={(e) => setForm((f) => ({ ...f, nextOfKin: e.target.value }))}
                className={inputCls}
                placeholder="Full name of next of kin"
              />
            </div>
            <div>
              <label className={labelCls}>Emergency Contact</label>
              <input
                value={form.emergencyContact}
                onChange={(e) => setForm((f) => ({ ...f, emergencyContact: e.target.value }))}
                className={inputCls}
                placeholder="+234 800 000 0000"
              />
            </div>
            <div>
              <label className={labelCls}>Registration Date</label>
              <input
                type="date"
                value={form.registrationDate}
                onChange={(e) => setForm((f) => ({ ...f, registrationDate: e.target.value }))}
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Course Enrolled *</label>
              <select
                required
                value={form.courseId}
                onChange={(e) => setForm((f) => ({ ...f, courseId: e.target.value }))}
                className={inputCls}
              >
                {db.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({formatCurrency(c.fee + c.registrationFee, sym)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Training Batch</label>
              <select
                value={form.batch}
                onChange={(e) => setForm((f) => ({ ...f, batch: e.target.value }))}
                className={inputCls}
              >
                {db.batches.map((b) => (
                  <option key={b.id} value={b.name}>{b.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Student Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as StudentStatus }))}
                className={inputCls}
              >
                <option value="Active">Active</option>
                <option value="Graduated">Graduated</option>
                <option value="Suspended">Suspended</option>
                <option value="Withdrawn">Withdrawn</option>
              </select>
            </div>
          </div>
        </form>
      </Modal>

      {/* Printable Student Profile Modal */}
      {profileStudent && (() => {
        const course = db.courses.find((c) => c.id === profileStudent.courseId);
        const bal = computeStudentBalance(profileStudent, db.courses, db.payments);
        const stuPayments = db.payments.filter((p) => p.studentId === profileStudent.id);
        const stuResults = db.results.filter((r) => r.studentId === profileStudent.id);
        const stuAtt = db.attendance.filter((a) => a.studentId === profileStudent.id);
        const presentCount = stuAtt.filter((a) => a.status === 'Present' || a.status === 'Late').length;
        const attRate = stuAtt.length ? Math.round((presentCount / stuAtt.length) * 100) : 0;

        return (
          <Modal
            open={true}
            onClose={() => setProfileStudent(null)}
            title="Student Academic Profile"
            subtitle={`${profileStudent.studentId} · ${profileStudent.regNumber}`}
            size="lg"
            footer={
              <>
                <button type="button" onClick={() => setProfileStudent(null)} className={btnSecondaryCls}>
                  Close
                </button>
                <button type="button" onClick={() => window.print()} className={btnPrimaryCls}>
                  <Printer className="h-4 w-4" />
                  Print Profile
                </button>
              </>
            }
          >
            <div className="print-surface space-y-6">
              <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-4">
                  <Avatar src={profileStudent.photoUrl} name={profileStudent.fullName} size="xl" />
                  <div>
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">{profileStudent.fullName}</h3>
                    <p className="font-mono text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {profileStudent.regNumber} · {profileStudent.studentId}
                    </p>
                    <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">
                      {course?.title ?? '—'} · {profileStudent.batch}
                    </p>
                    <p className="text-xs mt-1">
                      <span className={statusTextTone(profileStudent.status)}>{profileStudent.status}</span>
                      <span className="mx-2 text-slate-300">·</span>
                      <span className={statusTextTone(bal.paymentStatus)}>{bal.paymentStatus}</span>
                    </p>
                  </div>
                </div>
                <div className="hidden sm:block">
                  <BrandLogo logoUrl={db.settings.logoUrl} size="lg" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
                {[
                  ['Gender', profileStudent.gender],
                  ['Date of Birth', formatDate(profileStudent.dateOfBirth)],
                  ['Phone Number', profileStudent.phone],
                  ['Email Address', profileStudent.email || '—'],
                  ['State of Origin', profileStudent.stateOfOrigin],
                  ['Local Gov. Area', profileStudent.lga],
                  ['Residential Address', profileStudent.residentialAddress || '—'],
                  ['Registration Date', formatDate(profileStudent.registrationDate)],
                  ['Next of Kin', profileStudent.nextOfKin || '—'],
                  ['Emergency Contact', profileStudent.emergencyContact || '—'],
                ].map(([label, val]) => (
                  <div key={label} className="flex justify-between gap-4 py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                    <span className="text-xs text-slate-500 dark:text-slate-400">{label}</span>
                    <span className="text-xs font-medium text-slate-900 dark:text-white text-right">{val}</span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#091428] border border-slate-200 dark:border-slate-800">
                  <p className="text-[11px] text-slate-500">Total Fee</p>
                  <p className="text-sm font-bold tabular-nums mt-0.5">{formatCurrency(bal.totalFee, sym)}</p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#091428] border border-slate-200 dark:border-slate-800">
                  <p className="text-[11px] text-slate-500">Amount Paid</p>
                  <p className="text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">{formatCurrency(bal.amountPaid, sym)}</p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#091428] border border-slate-200 dark:border-slate-800">
                  <p className="text-[11px] text-slate-500">Outstanding</p>
                  <p className="text-sm font-bold tabular-nums text-red-700 dark:text-red-400 mt-0.5">{formatCurrency(bal.balance, sym)}</p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#091428] border border-slate-200 dark:border-slate-800">
                  <p className="text-[11px] text-slate-500">Attendance</p>
                  <p className="text-sm font-bold tabular-nums mt-0.5">{attRate}% ({stuAtt.length})</p>
                </div>
              </div>

              {stuPayments.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">Payment History</h4>
                  <div className="space-y-1.5 text-xs">
                    {stuPayments.map((p) => (
                      <div key={p.id} className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                        <span className="font-mono">{p.receiptNumber} · {p.category} ({formatDate(p.date)})</span>
                        <span className="font-semibold tabular-nums">{formatCurrency(p.amount, sym)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {stuResults.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">Examination Results</h4>
                  <div className="space-y-1.5 text-xs">
                    {stuResults.map((r) => {
                      const exam = db.exams.find((e) => e.id === r.examId);
                      return (
                        <div key={r.id} className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                          <span>{exam?.title ?? 'Assessment'}</span>
                          <span className="font-semibold tabular-nums">{r.totalScore} / 100 · Grade {r.grade} ({r.remark})</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </Modal>
        );
      })()}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteStudent(deleteTarget.id);
        }}
        title="Delete Student Record"
        description={`Are you sure you want to permanently remove ${deleteTarget?.fullName} (${deleteTarget?.regNumber}) and their attendance/result links?`}
        confirmLabel="Delete Student"
      />
    </div>
  );
};
