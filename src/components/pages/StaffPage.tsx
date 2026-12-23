import React, { useMemo, useState } from 'react';
import { Edit3, FileSpreadsheet, Plus, Printer, Search, Trash2, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StaffMember, StaffStatus } from '../../types';
import {
  exportTableToPDF,
  exportToExcel,
  formatCurrency,
  formatDate,
  resizeImageToDataURL,
  todayISO,
} from '../../utils/storage';
import {
  Avatar,
  btnPrimaryCls,
  btnSecondaryCls,
  ConfirmModal,
  inputCls,
  labelCls,
  Modal,
  PageHeader,
  statusTextTone,
} from '../ui/Common';

export const StaffPage: React.FC = () => {
  const { db, can, addStaff, updateStaff, deleteStaff, pushToast } = useApp();
  const sym = db.settings.currencySymbol;
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'INSTRUCTOR' | 'ADMIN'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StaffMember | null>(null);

  const [form, setForm] = useState<Omit<StaffMember, 'id' | 'staffId'>>({
    fullName: '',
    photoUrl: '',
    phone: '',
    email: '',
    department: 'Software Engineering',
    position: 'Instructor',
    isInstructor: true,
    assignedCourseIds: [],
    employmentDate: todayISO(),
    salary: 280000,
    status: 'Active',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.staff.filter((s) => {
      if (roleFilter === 'INSTRUCTOR' && !s.isInstructor) return false;
      if (roleFilter === 'ADMIN' && s.isInstructor) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.staffId.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.position.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
      );
    });
  }, [db.staff, search, roleFilter]);

  const totalPayroll = useMemo(
    () => db.staff.filter((s) => s.status === 'Active').reduce((sum, s) => sum + s.salary, 0),
    [db.staff],
  );

  const openAdd = () => {
    setEditing(null);
    setForm({
      fullName: '',
      photoUrl: '',
      phone: '',
      email: '',
      department: 'Software Engineering',
      position: 'Instructor',
      isInstructor: true,
      assignedCourseIds: [],
      employmentDate: todayISO(),
      salary: 300000,
      status: 'Active',
    });
    setModalOpen(true);
  };

  const openEdit = (s: StaffMember) => {
    setEditing(s);
    setForm({
      fullName: s.fullName,
      photoUrl: s.photoUrl ?? '',
      phone: s.phone,
      email: s.email,
      department: s.department,
      position: s.position,
      isInstructor: s.isInstructor,
      assignedCourseIds: [...s.assignedCourseIds],
      employmentDate: s.employmentDate,
      salary: s.salary,
      status: s.status,
    });
    setModalOpen(true);
  };

  const toggleCourse = (courseId: string) => {
    setForm((f) => ({
      ...f,
      assignedCourseIds: f.assignedCourseIds.includes(courseId)
        ? f.assignedCourseIds.filter((id) => id !== courseId)
        : [...f.assignedCourseIds, courseId],
    }));
  };

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await resizeImageToDataURL(file, 260);
      setForm((f) => ({ ...f, photoUrl: url }));
    } catch {
      pushToast('error', 'Failed to read image');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) return;
    if (editing) updateStaff(editing.id, form);
    else addStaff(form);
    setModalOpen(false);
  };

  const handleExportExcel = () => {
    exportToExcel(
      filtered.map((s) => ({
        'Staff ID': s.staffId,
        'Full Name': s.fullName,
        Position: s.position,
        Department: s.department,
        Instructor: s.isInstructor ? 'Yes' : 'No',
        Phone: s.phone,
        Email: s.email,
        'Employment Date': s.employmentDate,
        Salary: s.salary,
        Status: s.status,
      })),
      'youngk-staff-directory',
      'Staff',
    );
  };

  const handleExportPDF = () => {
    exportTableToPDF(
      'Staff & Instructor Directory',
      db.settings.name,
      ['Staff ID', 'Full Name', 'Department', 'Position', 'Phone', 'Salary', 'Status'],
      filtered.map((s) => [s.staffId, s.fullName, s.department, s.position, s.phone, formatCurrency(s.salary, sym), s.status]),
      'youngk-staff-report',
      `Active monthly payroll: ${formatCurrency(totalPayroll, sym)}`,
    );
  };

  return (
    <div>
      <PageHeader
        title="Staff & Instructor Management"
        description="Maintain personnel profiles, assigned courses, departments, and monthly salary records."
        actions={
          <>
            <button type="button" onClick={handleExportExcel} className={btnSecondaryCls}>
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Excel
            </button>
            <button type="button" onClick={handleExportPDF} className={btnSecondaryCls}>
              <Printer className="h-4 w-4" />
              PDF
            </button>
            {can('manage_staff') && (
              <button type="button" onClick={openAdd} className={btnPrimaryCls}>
                <Plus className="h-4 w-4" />
                Add Staff
              </button>
            )}
          </>
        }
      />

      {/* Quick Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        <div className="p-4 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Total Staff Members</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-slate-900 dark:text-white">{db.staff.length}</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Active Instructors</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-[#1D4ED8] dark:text-blue-400">
            {db.staff.filter((s) => s.isInstructor && s.status === 'Active').length}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Monthly Active Payroll</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-emerald-700 dark:text-emerald-400">
            {formatCurrency(totalPayroll, sym)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/70 w-fit">
          {([
            ['ALL', 'All Staff'],
            ['INSTRUCTOR', 'Instructors'],
            ['ADMIN', 'Administrative'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setRoleFilter(key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                roleFilter === key
                  ? 'bg-white dark:bg-[#0D1A30] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search staff name, ID, role..."
            className={`${inputCls} pl-9`}
          />
        </div>
      </div>

      {/* Staff Table */}
      <div className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-[#091428] text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="text-left px-5 py-3">Staff Member</th>
                <th className="text-left px-4 py-3">Staff ID</th>
                <th className="text-left px-4 py-3">Role & Dept.</th>
                <th className="text-left px-4 py-3">Assigned Courses</th>
                <th className="text-left px-4 py-3">Employed</th>
                <th className="text-right px-4 py-3">Monthly Salary</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-right px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((s) => {
                const courseNames = s.assignedCourseIds
                  .map((id) => db.courses.find((c) => c.id === id)?.title)
                  .filter(Boolean);
                return (
                  <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar src={s.photoUrl} name={s.fullName} size="md" />
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 dark:text-white truncate">{s.fullName}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{s.phone}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">{s.staffId}</td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-medium text-slate-900 dark:text-white">{s.position}</p>
                      <p className="text-slate-500 dark:text-slate-400">{s.department}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 max-w-[200px]">
                      {courseNames.length > 0 ? courseNames.join(', ') : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatDate(s.employmentDate)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                      {formatCurrency(s.salary, sym)}
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      <span className={statusTextTone(s.status)}>{s.status}</span>
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      {can('manage_staff') && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            className="p-1.5 rounded-md text-slate-500 hover:text-[#1D4ED8]"
                            aria-label={`Edit ${s.fullName}`}
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(s)}
                            className="p-1.5 rounded-md text-slate-500 hover:text-red-600"
                            aria-label={`Delete ${s.fullName}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Staff Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Staff Member' : 'Add Staff Member'}
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryCls}>Cancel</button>
            <button type="submit" form="staff-form" className={btnPrimaryCls}>Save Staff Record</button>
          </>
        }
      >
        <form id="staff-form" onSubmit={handleSave} className="space-y-4">
          <div className="flex items-center gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
            <Avatar src={form.photoUrl} name={form.fullName || 'Staff'} size="lg" />
            <label className={`${btnSecondaryCls} !py-1.5 !text-xs cursor-pointer`}>
              <Upload className="h-3.5 w-3.5" />
              Upload Photo
              <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className={labelCls}>Full Name *</label>
              <input required value={form.fullName} onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Phone Number *</label>
              <input required value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Email Address *</label>
              <input type="email" required value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Department</label>
              <input value={form.department} onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Position / Title</label>
              <input value={form.position} onChange={(e) => setForm((f) => ({ ...f, position: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Employment Date</label>
              <input type="date" value={form.employmentDate} onChange={(e) => setForm((f) => ({ ...f, employmentDate: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Monthly Salary ({sym})</label>
              <input type="number" min={0} value={form.salary} onChange={(e) => setForm((f) => ({ ...f, salary: Number(e.target.value) }))} className={`${inputCls} tabular-nums`} />
            </div>
            <div>
              <label className={labelCls}>Status</label>
              <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as StaffStatus }))} className={inputCls}>
                <option value="Active">Active</option>
                <option value="On Leave">On Leave</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isInstructor}
                  onChange={(e) => setForm((f) => ({ ...f, isInstructor: e.target.checked }))}
                  className="rounded border-slate-300 text-[#1D4ED8]"
                />
                Teaching Instructor
              </label>
            </div>
          </div>

          {form.isInstructor && (
            <div>
              <label className={labelCls}>Assigned Courses</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091428]">
                {db.courses.map((c) => (
                  <label key={c.id} className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.assignedCourseIds.includes(c.id)}
                      onChange={() => toggleCourse(c.id)}
                      className="rounded border-slate-300 text-[#1D4ED8]"
                    />
                    {c.title}
                  </label>
                ))}
              </div>
            </div>
          )}
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteStaff(deleteTarget.id)}
        title="Remove Staff Record"
        description={`Remove ${deleteTarget?.fullName} (${deleteTarget?.staffId}) from the staff directory?`}
        confirmLabel="Remove Staff"
      />
    </div>
  );
};
