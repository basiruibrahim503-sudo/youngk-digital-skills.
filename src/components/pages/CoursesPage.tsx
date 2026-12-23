import React, { useMemo, useState } from 'react';
import { BookOpen, Edit3, Layers, Plus, Search, Trash2, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Course, TrainingBatch } from '../../types';
import { formatCurrency, formatDate } from '../../utils/storage';
import {
  btnPrimaryCls,
  btnSecondaryCls,
  ConfirmModal,
  inputCls,
  labelCls,
  Modal,
  PageHeader,
  statusTextTone,
} from '../ui/Common';

export const CoursesPage: React.FC = () => {
  const { db, can, addCourse, updateCourse, deleteCourse, addBatch, updateBatch, deleteBatch } = useApp();
  const sym = db.settings.currencySymbol;
  const [tab, setTab] = useState<'courses' | 'batches'>('courses');
  const [search, setSearch] = useState('');

  // Course modal
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [courseForm, setCourseForm] = useState<Omit<Course, 'id'>>({
    code: '',
    title: '',
    category: 'Office Productivity',
    duration: '8 Weeks',
    fee: 50000,
    registrationFee: db.settings.registrationFeeDefault,
    instructorId: '',
    description: '',
    status: 'Active',
  });
  const [deleteCourseTarget, setDeleteCourseTarget] = useState<Course | null>(null);

  // Batch modal
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState<TrainingBatch | null>(null);
  const [batchForm, setBatchForm] = useState<Omit<TrainingBatch, 'id'>>({
    name: '',
    session: db.settings.currentSession,
    startDate: '',
    endDate: '',
    status: 'Upcoming',
  });
  const [deleteBatchTarget, setDeleteBatchTarget] = useState<TrainingBatch | null>(null);

  const instructors = useMemo(() => db.staff.filter((s) => s.isInstructor), [db.staff]);

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.courses.filter(
      (c) =>
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q),
    );
  }, [db.courses, search]);

  const openAddCourse = () => {
    setEditingCourse(null);
    setCourseForm({
      code: `YKS-${400 + db.courses.length + 1}`,
      title: '',
      category: 'Office Productivity',
      duration: '8 Weeks',
      fee: 75000,
      registrationFee: db.settings.registrationFeeDefault,
      instructorId: instructors[0]?.id ?? '',
      description: '',
      status: 'Active',
    });
    setCourseModalOpen(true);
  };

  const openEditCourse = (c: Course) => {
    setEditingCourse(c);
    setCourseForm({
      code: c.code,
      title: c.title,
      category: c.category,
      duration: c.duration,
      fee: c.fee,
      registrationFee: c.registrationFee,
      instructorId: c.instructorId ?? '',
      description: c.description,
      status: c.status,
    });
    setCourseModalOpen(true);
  };

  const saveCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseForm.title.trim()) return;
    if (editingCourse) updateCourse(editingCourse.id, courseForm);
    else addCourse(courseForm);
    setCourseModalOpen(false);
  };

  const openAddBatch = () => {
    setEditingBatch(null);
    setBatchForm({
      name: '',
      session: db.settings.currentSession,
      startDate: '2027-01-18',
      endDate: '2027-04-16',
      status: 'Upcoming',
    });
    setBatchModalOpen(true);
  };

  const saveBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchForm.name.trim()) return;
    if (editingBatch) updateBatch(editingBatch.id, batchForm);
    else addBatch(batchForm);
    setBatchModalOpen(false);
  };

  return (
    <div>
      <PageHeader
        title="Courses & Training Programmes"
        description="Manage offered digital skills courses, tuition schedules, assigned instructors, and cohort batches."
        actions={
          can('manage_courses') && (
            tab === 'courses' ? (
              <button type="button" onClick={openAddCourse} className={btnPrimaryCls}>
                <Plus className="h-4 w-4" />
                Add Course
              </button>
            ) : (
              <button type="button" onClick={openAddBatch} className={btnPrimaryCls}>
                <Plus className="h-4 w-4" />
                Add Batch
              </button>
            )
          )
        }
      />

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/70 w-fit">
          <button
            type="button"
            onClick={() => setTab('courses')}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'courses'
                ? 'bg-white dark:bg-[#0D1A30] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Courses ({db.courses.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('batches')}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'batches'
                ? 'bg-white dark:bg-[#0D1A30] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Training Batches ({db.batches.length})
          </button>
        </div>

        {tab === 'courses' && (
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter courses by title or code..."
              className={`${inputCls} pl-9`}
            />
          </div>
        )}
      </div>

      {tab === 'courses' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredCourses.map((c) => {
            const instructor = db.staff.find((s) => s.id === c.instructorId);
            const enrolled = db.students.filter((s) => s.courseId === c.id).length;
            return (
              <div
                key={c.id}
                className="p-5 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 flex flex-col"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-[#1D4ED8] dark:text-[#DFB743] font-semibold">
                      {c.code} · {c.category}
                    </p>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1">{c.title}</h3>
                  </div>
                  <span className={`text-xs shrink-0 ${statusTextTone(c.status)}`}>{c.status}</span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 mt-2.5 leading-relaxed flex-1">
                  {c.description}
                </p>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-y-2 text-xs">
                  <div>
                    <span className="text-slate-400">Course Fee</span>
                    <p className="font-bold text-slate-900 dark:text-white tabular-nums">{formatCurrency(c.fee, sym)}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Reg. Fee</span>
                    <p className="font-bold text-slate-900 dark:text-white tabular-nums">{formatCurrency(c.registrationFee, sym)}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Duration</span>
                    <p className="font-medium text-slate-700 dark:text-slate-300">{c.duration}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Enrolled</span>
                    <p className="font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1 tabular-nums">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      {enrolled} students
                    </p>
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Lead: <strong className="text-slate-700 dark:text-slate-200">{instructor?.fullName ?? 'Unassigned'}</strong>
                  </span>
                  {can('manage_courses') && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditCourse(c)}
                        className="p-1.5 rounded-md text-slate-500 hover:text-[#1D4ED8] hover:bg-blue-50 dark:hover:bg-blue-950/40"
                        aria-label={`Edit ${c.title}`}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteCourseTarget(c)}
                        className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                        aria-label={`Delete ${c.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-[#091428] text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="text-left px-5 py-3">Batch Name</th>
                  <th className="text-left px-4 py-3">Academic Session</th>
                  <th className="text-left px-4 py-3">Start Date</th>
                  <th className="text-left px-4 py-3">End Date</th>
                  <th className="text-left px-4 py-3">Students</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {db.batches.map((b) => {
                  const count = db.students.filter((s) => s.batch === b.name).length;
                  return (
                    <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">{b.name}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">{b.session}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{formatDate(b.startDate)}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{formatDate(b.endDate)}</td>
                      <td className="px-4 py-3 text-xs tabular-nums text-slate-700 dark:text-slate-300">{count}</td>
                      <td className="px-4 py-3 text-xs"><span className={statusTextTone(b.status)}>{b.status}</span></td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBatch(b);
                            setBatchForm({ name: b.name, session: b.session, startDate: b.startDate, endDate: b.endDate, status: b.status });
                            setBatchModalOpen(true);
                          }}
                          className="p-1.5 rounded-md text-slate-500 hover:text-[#1D4ED8]"
                          aria-label={`Edit ${b.name}`}
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteBatchTarget(b)}
                          className="p-1.5 rounded-md text-slate-500 hover:text-red-600"
                          aria-label={`Delete ${b.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Course Modal */}
      <Modal
        open={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        title={editingCourse ? 'Edit Course' : 'Add New Course'}
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setCourseModalOpen(false)} className={btnSecondaryCls}>Cancel</button>
            <button type="submit" form="course-form" className={btnPrimaryCls}>Save Course</button>
          </>
        }
      >
        <form id="course-form" onSubmit={saveCourse} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Course Code *</label>
            <input required value={courseForm.code} onChange={(e) => setCourseForm((f) => ({ ...f, code: e.target.value }))} className={`${inputCls} font-mono`} />
          </div>
          <div>
            <label className={labelCls}>Category</label>
            <input value={courseForm.category} onChange={(e) => setCourseForm((f) => ({ ...f, category: e.target.value }))} className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Course Title *</label>
            <input required value={courseForm.title} onChange={(e) => setCourseForm((f) => ({ ...f, title: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Duration</label>
            <input value={courseForm.duration} onChange={(e) => setCourseForm((f) => ({ ...f, duration: e.target.value }))} className={inputCls} placeholder="8 Weeks" />
          </div>
          <div>
            <label className={labelCls}>Status</label>
            <select value={courseForm.status} onChange={(e) => setCourseForm((f) => ({ ...f, status: e.target.value as Course['status'] }))} className={inputCls}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Course Fee ({sym}) *</label>
            <input type="number" min={0} required value={courseForm.fee} onChange={(e) => setCourseForm((f) => ({ ...f, fee: Number(e.target.value) }))} className={`${inputCls} tabular-nums`} />
          </div>
          <div>
            <label className={labelCls}>Registration Fee ({sym}) *</label>
            <input type="number" min={0} required value={courseForm.registrationFee} onChange={(e) => setCourseForm((f) => ({ ...f, registrationFee: Number(e.target.value) }))} className={`${inputCls} tabular-nums`} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Lead Instructor</label>
            <select value={courseForm.instructorId} onChange={(e) => setCourseForm((f) => ({ ...f, instructorId: e.target.value }))} className={inputCls}>
              <option value="">Unassigned</option>
              {instructors.map((i) => (
                <option key={i.id} value={i.id}>{i.fullName} ({i.position})</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Description</label>
            <textarea rows={3} value={courseForm.description} onChange={(e) => setCourseForm((f) => ({ ...f, description: e.target.value }))} className={inputCls} />
          </div>
        </form>
      </Modal>

      {/* Batch Modal */}
      <Modal
        open={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        title={editingBatch ? 'Edit Training Batch' : 'Add Training Batch'}
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setBatchModalOpen(false)} className={btnSecondaryCls}>Cancel</button>
            <button type="submit" form="batch-form" className={btnPrimaryCls}>Save Batch</button>
          </>
        }
      >
        <form id="batch-form" onSubmit={saveBatch} className="space-y-4">
          <div>
            <label className={labelCls}>Batch Name *</label>
            <input required value={batchForm.name} onChange={(e) => setBatchForm((f) => ({ ...f, name: e.target.value }))} className={inputCls} placeholder="Batch E — 2027" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Academic Session</label>
              <input value={batchForm.session} onChange={(e) => setBatchForm((f) => ({ ...f, session: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Status</label>
              <select value={batchForm.status} onChange={(e) => setBatchForm((f) => ({ ...f, status: e.target.value as TrainingBatch['status'] }))} className={inputCls}>
                <option value="Upcoming">Upcoming</option>
                <option value="Ongoing">Ongoing</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Start Date</label>
              <input type="date" value={batchForm.startDate} onChange={(e) => setBatchForm((f) => ({ ...f, startDate: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>End Date</label>
              <input type="date" value={batchForm.endDate} onChange={(e) => setBatchForm((f) => ({ ...f, endDate: e.target.value }))} className={inputCls} />
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteCourseTarget)}
        onClose={() => setDeleteCourseTarget(null)}
        onConfirm={() => deleteCourseTarget && deleteCourse(deleteCourseTarget.id)}
        title="Remove Course"
        description={`Remove "${deleteCourseTarget?.title}" from the course catalog?`}
        confirmLabel="Remove Course"
      />
      <ConfirmModal
        open={Boolean(deleteBatchTarget)}
        onClose={() => setDeleteBatchTarget(null)}
        onConfirm={() => deleteBatchTarget && deleteBatch(deleteBatchTarget.id)}
        title="Remove Training Batch"
        description={`Remove "${deleteBatchTarget?.name}" from training programmes?`}
        confirmLabel="Remove Batch"
      />
    </div>
  );
};
