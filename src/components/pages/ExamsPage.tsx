import React, { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { GraduationCap, Plus, Printer, Save, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { calculateGrade, exportTableToPDF, formatDate, todayISO } from '../../utils/storage';
import {
  btnPrimaryCls,
  btnSecondaryCls,
  ConfirmModal,
  EmptyState,
  inputCls,
  labelCls,
  Modal,
  PageHeader,
  statusTextTone,
} from '../ui/Common';

export const ExamsPage: React.FC = () => {
  const { db, can, addExam, updateExam, deleteExam, saveExamResult, pushToast, theme } = useApp();
  const [selectedExamId, setSelectedExamId] = useState<string>(db.exams[0]?.id ?? '');
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const [examForm, setExamForm] = useState({
    title: '',
    courseId: db.courses[0]?.id ?? '',
    batch: db.batches.find((b) => b.status === 'Ongoing')?.name ?? db.batches[0]?.name ?? 'Batch C — 2026',
    date: todayISO(),
    maxScore: 100,
    passMark: 50,
  });

  const [scoreDrafts, setScoreDrafts] = useState<Record<string, { ca: number; exam: number }>>({});

  const selectedExam = useMemo(
    () => db.exams.find((e) => e.id === selectedExamId) ?? db.exams[0] ?? null,
    [db.exams, selectedExamId],
  );

  const eligibleStudents = useMemo(() => {
    if (!selectedExam) return [];
    return db.students.filter(
      (s) => s.courseId === selectedExam.courseId || selectedExam.assignedStudentIds.includes(s.id),
    );
  }, [selectedExam, db.students]);

  const getDraft = (studentId: string) => {
    if (scoreDrafts[studentId]) return scoreDrafts[studentId];
    const existing = selectedExam
      ? db.results.find((r) => r.examId === selectedExam.id && r.studentId === studentId)
      : undefined;
    return { ca: existing?.caScore ?? 0, exam: existing?.examScore ?? 0 };
  };

  const handleSaveScores = () => {
    if (!selectedExam) return;
    eligibleStudents.forEach((s) => {
      const d = getDraft(s.id);
      const ca = Math.max(0, Math.min(30, Number(d.ca) || 0));
      const ex = Math.max(0, Math.min(70, Number(d.exam) || 0));
      const total = ca + ex;
      const pct = Math.round((total / (selectedExam.maxScore || 100)) * 100);
      const { grade, remark } = calculateGrade(pct);
      saveExamResult({
        examId: selectedExam.id,
        studentId: s.id,
        courseId: selectedExam.courseId,
        caScore: ca,
        examScore: ex,
        totalScore: total,
        percentage: pct,
        grade,
        remark,
      });
    });
    updateExam(selectedExam.id, { status: 'Completed' });
    pushToast('success', 'Examination scores saved', `${eligibleStudents.length} result(s) graded`);
  };

  const handleCreateExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examForm.title.trim()) return;
    const assigned = db.students
      .filter((s) => s.courseId === examForm.courseId)
      .map((s) => s.id);
    const created = addExam({
      title: examForm.title.trim(),
      courseId: examForm.courseId,
      batch: examForm.batch,
      date: examForm.date,
      maxScore: Number(examForm.maxScore) || 100,
      passMark: Number(examForm.passMark) || 50,
      status: 'Scheduled',
      assignedStudentIds: assigned,
    });
    setSelectedExamId(created.id);
    setExamForm((f) => ({ ...f, title: '' }));
    setCreateOpen(false);
  };

  const printResultSheet = () => {
    if (!selectedExam) return;
    exportTableToPDF(
      `Result Sheet — ${selectedExam.title}`,
      db.settings.name,
      ['Reg. No.', 'Student Name', 'CA (30)', 'Exam (70)', 'Total (100)', 'Grade', 'Remark'],
      eligibleStudents.map((s) => {
        const d = getDraft(s.id);
        const total = d.ca + d.exam;
        const pct = Math.round((total / (selectedExam.maxScore || 100)) * 100);
        const { grade, remark } = calculateGrade(pct);
        return [s.regNumber, s.fullName, d.ca, d.exam, total, grade, remark];
      }),
      `youngk-results-${selectedExam.id}`,
      `Date: ${formatDate(selectedExam.date)} · Batch: ${selectedExam.batch}`,
    );
  };

  const performanceData = useMemo(() => {
    return ['A', 'B', 'C', 'D', 'E', 'F'].map((grade) => ({
      grade: `Grade ${grade}`,
      count: db.results.filter((r) => r.grade === grade).length,
    }));
  }, [db.results]);

  return (
    <div>
      <PageHeader
        title="Examinations & Results"
        description="Schedule examinations, assign students, enter CA & exam scores, auto-calculate grades, and print result sheets."
        actions={
          <>
            {selectedExam && (
              <button type="button" onClick={printResultSheet} className={btnSecondaryCls}>
                <Printer className="h-4 w-4" />
                Result Sheet PDF
              </button>
            )}
            {can('manage_exams') && (
              <button type="button" onClick={() => setCreateOpen(true)} className={btnPrimaryCls}>
                <Plus className="h-4 w-4" />
                New Examination
              </button>
            )}
          </>
        }
      />

      {db.exams.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="h-6 w-6" />}
          title="No examinations created yet"
          description="Create an examination to assign students and start recording scores."
          action={
            <button type="button" onClick={() => setCreateOpen(true)} className={btnPrimaryCls}>
              <Plus className="h-4 w-4" />
              Create First Exam
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Exam List Sidebar */}
          <div className="xl:col-span-4 space-y-2.5">
            {db.exams.map((ex) => {
              const course = db.courses.find((c) => c.id === ex.courseId)?.title ?? '—';
              const active = selectedExam?.id === ex.id;
              return (
                <div
                  key={ex.id}
                  onClick={() => {
                    setSelectedExamId(ex.id);
                    setScoreDrafts({});
                  }}
                  className={`p-4 rounded-xl border cursor-pointer transition-colors ${
                    active
                      ? 'border-[#1D4ED8] bg-blue-50/60 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A30] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">{ex.title}</h3>
                    {can('manage_exams') && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTargetId(ex.id);
                        }}
                        className="p-1 text-slate-400 hover:text-red-600"
                        aria-label="Delete exam"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{course} · {ex.batch}</p>
                  <div className="flex items-center justify-between text-xs mt-2">
                    <span className="font-mono text-slate-500">{formatDate(ex.date)}</span>
                    <span className={statusTextTone(ex.status)}>{ex.status}</span>
                  </div>
                </div>
              );
            })}

            {/* Grade distribution chart */}
            <div className="p-4 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 mt-4">
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-3">Overall Grade Distribution</h4>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={performanceData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1E293B' : '#E2E8F0'} vertical={false} />
                    <XAxis dataKey="grade" tick={{ fontSize: 10, fill: theme === 'dark' ? '#94A3B8' : '#64748B' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: theme === 'dark' ? '#94A3B8' : '#64748B' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Students" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Score Entry Table */}
          <div className="xl:col-span-8">
            {selectedExam && (
              <div className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">{selectedExam.title}</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      CA (max 30) + Exam (max 70) = Total 100 · Pass mark {selectedExam.passMark}
                    </p>
                  </div>
                  {can('manage_exams') && eligibleStudents.length > 0 && (
                    <button type="button" onClick={handleSaveScores} className={btnPrimaryCls}>
                      <Save className="h-4 w-4" />
                      Save Scores
                    </button>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 dark:bg-[#091428] text-xs font-semibold text-slate-500 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="text-left px-5 py-3">Student</th>
                        <th className="text-center px-3 py-3">CA (30)</th>
                        <th className="text-center px-3 py-3">Exam (70)</th>
                        <th className="text-right px-4 py-3">Total</th>
                        <th className="text-center px-4 py-3">Grade</th>
                        <th className="text-left px-5 py-3">Remark</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {eligibleStudents.map((s) => {
                        const d = getDraft(s.id);
                        const total = d.ca + d.exam;
                        const { grade, remark } = calculateGrade(total);
                        return (
                          <tr key={s.id}>
                            <td className="px-5 py-3 text-xs">
                              <p className="font-semibold text-slate-900 dark:text-white">{s.fullName}</p>
                              <p className="font-mono text-slate-400">{s.regNumber}</p>
                            </td>
                            <td className="px-3 py-2 text-center">
                              <input
                                type="number"
                                min={0}
                                max={30}
                                value={d.ca}
                                onChange={(e) =>
                                  setScoreDrafts((prev) => ({
                                    ...prev,
                                    [s.id]: { ca: Number(e.target.value), exam: d.exam },
                                  }))
                                }
                                className={`${inputCls} !w-20 text-center tabular-nums !py-1.5 mx-auto`}
                              />
                            </td>
                            <td className="px-3 py-2 text-center">
                              <input
                                type="number"
                                min={0}
                                max={70}
                                value={d.exam}
                                onChange={(e) =>
                                  setScoreDrafts((prev) => ({
                                    ...prev,
                                    [s.id]: { ca: d.ca, exam: Number(e.target.value) },
                                  }))
                                }
                                className={`${inputCls} !w-20 text-center tabular-nums !py-1.5 mx-auto`}
                              />
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                              {total}
                            </td>
                            <td className="px-4 py-3 text-center font-bold text-[#1D4ED8] dark:text-[#DFB743]">{grade}</td>
                            <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">{remark}</td>
                          </tr>
                        );
                      })}
                      {eligibleStudents.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-xs text-slate-500">
                            No students enrolled in this course yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Exam Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Schedule New Examination"
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondaryCls}>Cancel</button>
            <button type="submit" form="exam-form" className={btnPrimaryCls}>Create Examination</button>
          </>
        }
      >
        <form id="exam-form" onSubmit={handleCreateExam} className="space-y-4">
          <div>
            <label className={labelCls}>Examination Title *</label>
            <input required value={examForm.title} onChange={(e) => setExamForm((f) => ({ ...f, title: e.target.value }))} className={inputCls} placeholder="e.g. Web Development Final Exam" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Course</label>
              <select value={examForm.courseId} onChange={(e) => setExamForm((f) => ({ ...f, courseId: e.target.value }))} className={inputCls}>
                {db.courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Batch</label>
              <select value={examForm.batch} onChange={(e) => setExamForm((f) => ({ ...f, batch: e.target.value }))} className={inputCls}>
                {db.batches.map((b) => <option key={b.id} value={b.name}>{b.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Exam Date</label>
              <input type="date" value={examForm.date} onChange={(e) => setExamForm((f) => ({ ...f, date: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Pass Mark</label>
              <input type="number" min={1} max={100} value={examForm.passMark} onChange={(e) => setExamForm((f) => ({ ...f, passMark: Number(e.target.value) }))} className={`${inputCls} tabular-nums`} />
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTargetId)}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={() => {
          if (deleteTargetId) deleteExam(deleteTargetId);
        }}
        title="Delete Examination"
        description="Delete this examination and its recorded scores?"
        confirmLabel="Delete Exam"
      />
    </div>
  );
};
