import React, { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  Database,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AppDatabase, Student } from '../../types';
import {
  downloadJSONBackup,
  exportTableToPDF,
  exportToCSV,
  exportToExcel,
  formatDate,
} from '../../utils/storage';
import { btnPrimaryCls, btnSecondaryCls, ConfirmModal, PageHeader } from '../ui/Common';

export const DataManagementPage: React.FC = () => {
  const {
    db,
    bulkImportStudents,
    restoreDatabase,
    clearSampleData,
    resetToSampleData,
    markBackupTimestamp,
    pushToast,
  } = useApp();

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const [previewRows, setPreviewRows] = useState<Array<Partial<Student>>>([]);
  const [importSummary, setImportSummary] = useState<string>('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const sampleCount =
    db.students.filter((s) => s.isSample).length +
    db.staff.filter((s) => s.isSample).length +
    db.courses.filter((c) => c.isSample).length;

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const workbook = XLSX.read(buf, { type: 'array' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
      if (raw.length === 0) {
        pushToast('warning', 'Empty file', 'No rows found in the uploaded spreadsheet.');
        return;
      }

      const mapped: Array<Partial<Student>> = raw.map((r) => {
        const get = (...keys: string[]) => {
          for (const k of keys) {
            const matchKey = Object.keys(r).find((rk) => rk.toLowerCase().trim() === k.toLowerCase());
            if (matchKey && r[matchKey] !== undefined && r[matchKey] !== null) {
              return String(r[matchKey]).trim();
            }
          }
          return '';
        };
        const courseName = get('Course', 'course', 'Course Enrolled');
        const matchedCourse = db.courses.find(
          (c) => c.title.toLowerCase() === courseName.toLowerCase() || c.code.toLowerCase() === courseName.toLowerCase(),
        );
        const genderRaw = get('Gender', 'gender');
        return {
          regNumber: get('Reg Number', 'Reg. No.', 'regNumber', 'Registration Number'),
          fullName: get('Full Name', 'Name', 'fullName', 'Student Name'),
          gender: genderRaw === 'Female' || genderRaw === 'Other' ? genderRaw : 'Male',
          phone: get('Phone', 'Phone Number', 'phone'),
          email: get('Email', 'Email Address', 'email'),
          stateOfOrigin: get('State', 'State of Origin', 'stateOfOrigin') || 'FCT',
          lga: get('LGA', 'Local Government Area', 'lga') || 'Abuja Municipal (AMAC)',
          residentialAddress: get('Address', 'Residential Address'),
          nextOfKin: get('Next of Kin', 'nextOfKin'),
          emergencyContact: get('Emergency Contact', 'emergencyContact'),
          courseId: matchedCourse?.id ?? db.courses[0]?.id,
          batch: get('Batch', 'Training Batch') || db.batches[0]?.name,
        };
      });

      setPreviewRows(mapped);
      setImportSummary('');
      pushToast('info', `${mapped.length} row(s) loaded for preview`, 'Review and click Confirm Import to save.');
    } catch {
      pushToast('error', 'Failed to parse file', 'Please upload a valid .xlsx or .csv file.');
    } finally {
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };

  const confirmImport = () => {
    const res = bulkImportStudents(previewRows);
    setImportSummary(
      `Imported ${res.added} student(s). Skipped ${res.skippedDuplicates} duplicate registration number(s). ${res.errors} invalid row(s) ignored.`,
    );
    setPreviewRows([]);
    pushToast('success', 'Student import complete', `${res.added} added · ${res.skippedDuplicates} duplicates skipped`);
  };

  const downloadTemplate = () => {
    exportToExcel(
      [
        {
          'Reg Number': 'YKS/2026/101',
          'Full Name': 'Sample Student Name',
          Gender: 'Female',
          Phone: '+234 803 000 0001',
          Email: 'sample@example.com',
          State: 'Lagos',
          LGA: 'Ikeja',
          Address: '10 Sample Street',
          'Next of Kin': 'Parent Name',
          'Emergency Contact': '+234 803 000 0002',
          Course: 'Web Development',
          Batch: 'Batch C — 2026',
        },
      ],
      'youngk-student-import-template',
      'Students',
    );
  };

  const handleBackup = () => {
    downloadJSONBackup(db);
    markBackupTimestamp();
    pushToast('success', 'Database backup downloaded', 'Store this JSON file in a safe location.');
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AppDatabase;
      const res = restoreDatabase(parsed);
      if (!res.ok) pushToast('error', 'Restore failed', res.error);
    } catch {
      pushToast('error', 'Invalid backup JSON file');
    } finally {
      if (restoreInputRef.current) restoreInputRef.current.value = '';
    }
  };

  const exportFullStudentDB = (format: 'excel' | 'csv' | 'pdf') => {
    const rows = db.students.map((s) => ({
      'Student ID': s.studentId,
      'Reg Number': s.regNumber,
      'Full Name': s.fullName,
      Gender: s.gender,
      Phone: s.phone,
      Email: s.email,
      State: s.stateOfOrigin,
      Course: db.courses.find((c) => c.id === s.courseId)?.title ?? '',
      Batch: s.batch,
      Status: s.status,
      'Payment Status': s.paymentStatus,
    }));
    if (format === 'excel') exportToExcel(rows, 'youngk-full-student-database', 'Students');
    else if (format === 'csv') exportToCSV(rows, 'youngk-full-student-database');
    else {
      exportTableToPDF(
        'Complete Student Database Export',
        db.settings.name,
        ['Student ID', 'Reg. No.', 'Full Name', 'Course', 'Phone', 'Status'],
        rows.map((r) => [r['Student ID'], r['Reg Number'], r['Full Name'], r.Course, r.Phone, r.Status]),
        'youngk-full-student-database',
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data Management & Backups"
        description="Import Excel/CSV rosters with duplicate validation, export complete databases, back up and restore JSON snapshots, or clear sample data."
      />

      {/* Import Section */}
      <div className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Import Students from Excel or CSV</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Upload `.xlsx`, `.xls`, or `.csv` files. Duplicate registration numbers are automatically detected and skipped.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button type="button" onClick={downloadTemplate} className={btnSecondaryCls}>
              <Download className="h-4 w-4" />
              Sample Template
            </button>
            <label className={`${btnPrimaryCls} cursor-pointer`}>
              <Upload className="h-4 w-4" />
              Upload Excel / CSV
              <input
                ref={importInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileImport}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {importSummary && (
          <div className="mt-4 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300 font-medium">
            {importSummary}
          </div>
        )}

        {previewRows.length > 0 && (
          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Previewing {previewRows.length} uploaded row(s)
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setPreviewRows([])} className={btnSecondaryCls + ' !py-1.5 !text-xs'}>
                  Cancel
                </button>
                <button type="button" onClick={confirmImport} className={btnPrimaryCls + ' !py-1.5 !text-xs'}>
                  Confirm Import
                </button>
              </div>
            </div>
            <div className="overflow-x-auto max-h-64 rounded-lg border border-slate-200 dark:border-slate-700">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-[#091428] font-semibold text-slate-500">
                  <tr>
                    <th className="text-left px-3 py-2">Reg. No.</th>
                    <th className="text-left px-3 py-2">Full Name</th>
                    <th className="text-left px-3 py-2">Gender</th>
                    <th className="text-left px-3 py-2">Phone</th>
                    <th className="text-left px-3 py-2">State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {previewRows.slice(0, 15).map((r, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2 font-mono">{r.regNumber || '(auto)'}</td>
                      <td className="px-3 py-2 font-medium">{r.fullName || '— Missing Name'}</td>
                      <td className="px-3 py-2">{r.gender}</td>
                      <td className="px-3 py-2">{r.phone}</td>
                      <td className="px-3 py-2">{r.stateOfOrigin}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Export + Backup Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Download Student Database</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Export all {db.students.length} student records in spreadsheet or PDF format for external reporting.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 mt-5">
            <button type="button" onClick={() => exportFullStudentDB('excel')} className={btnSecondaryCls}>
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Export Excel (.xlsx)
            </button>
            <button type="button" onClick={() => exportFullStudentDB('csv')} className={btnSecondaryCls}>
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            <button type="button" onClick={() => exportFullStudentDB('pdf')} className={btnSecondaryCls}>
              <Download className="h-4 w-4 text-[#1D4ED8]" />
              Export PDF
            </button>
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Full Database Backup & Restore</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Save a complete JSON snapshot of all students, staff, courses, payments, exams, certificates, and settings.
            </p>
            {db.lastBackupAt && (
              <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium mt-2">
                Last backup: {formatDate(db.lastBackupAt)}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2.5 mt-5">
            <button type="button" onClick={handleBackup} className={btnPrimaryCls}>
              <Database className="h-4 w-4" />
              Download Backup JSON
            </button>
            <label className={`${btnSecondaryCls} cursor-pointer`}>
              <Upload className="h-4 w-4" />
              Restore from Backup
              <input
                ref={restoreInputRef}
                type="file"
                accept=".json"
                onChange={handleRestore}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Sample Data Controls */}
      <div className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Testing & Sample Data Controls</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Currently tracking <strong className="text-slate-800 dark:text-slate-200 tabular-nums">{sampleCount}</strong> sample record(s) across students, staff, and courses. Administrators may remove all sample data before live institutional use or reload the test dataset.
            </p>
            <div className="flex flex-wrap gap-2.5 mt-4">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className={`${btnSecondaryCls} !text-red-600 !border-red-200 dark:!border-red-900 hover:!bg-red-50 dark:hover:!bg-red-950/40`}
              >
                <Trash2 className="h-4 w-4" />
                Remove Sample Data
              </button>
              <button type="button" onClick={() => setConfirmResetOpen(true)} className={btnSecondaryCls}>
                <RefreshCw className="h-4 w-4" />
                Reload Sample Data
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={clearSampleData}
        title="Remove All Sample Data"
        description="This will remove all pre-loaded sample students, courses, staff, attendance, payments, exams, and certificates. Records you created manually will remain safe."
        confirmLabel="Remove Sample Data"
      />

      <ConfirmModal
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={resetToSampleData}
        title="Reload Sample Dataset"
        description="This will replace the current database with the default YoungK Digital Skills sample records."
        confirmLabel="Reload Sample Data"
        danger={false}
      />
    </div>
  );
};
