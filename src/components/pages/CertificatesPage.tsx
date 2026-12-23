import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Download, Eye, Plus, Printer, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CertificateRecord } from '../../types';
import { formatDate, generateCertificatePDF, todayISO } from '../../utils/storage';
import {
  BrandLogo,
  btnGoldCls,
  btnPrimaryCls,
  btnSecondaryCls,
  ConfirmModal,
  inputCls,
  labelCls,
  Modal,
  PageHeader,
  statusTextTone,
} from '../ui/Common';

export const CertificatesPage: React.FC = () => {
  const { db, can, issueCertificate, revokeCertificate, deleteCertificate, focusedRecord, clearFocusedRecord } = useApp();
  const [tab, setTab] = useState<'list' | 'verify'>('list');
  const [issueOpen, setIssueOpen] = useState(false);
  const [studentId, setStudentId] = useState(db.students[0]?.id ?? '');
  const [completionDate, setCompletionDate] = useState(todayISO());
  const [gradeOverride, setGradeOverride] = useState('');
  const [issueError, setIssueError] = useState('');

  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CertificateRecord | null>(null);

  const [verifyQuery, setVerifyQuery] = useState('');
  const [verifyResult, setVerifyResult] = useState<{ searched: boolean; cert: CertificateRecord | null }>({
    searched: false,
    cert: null,
  });

  useEffect(() => {
    if (focusedRecord?.page === 'certificates') {
      const target = db.certificates.find((c) => c.id === focusedRecord.id);
      if (target) setPreviewCert(target);
      clearFocusedRecord();
    }
  }, [focusedRecord, db.certificates, clearFocusedRecord]);

  const handleIssue = (e: React.FormEvent) => {
    e.preventDefault();
    setIssueError('');
    const res = issueCertificate(studentId, completionDate, gradeOverride.trim() || undefined);
    if (!res.ok) {
      setIssueError(res.error ?? 'Could not issue certificate');
      return;
    }
    setIssueOpen(false);
    if (res.cert) setPreviewCert(res.cert);
  };

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    const q = verifyQuery.trim().toLowerCase();
    const match = db.certificates.find((c) => c.certificateNumber.toLowerCase() === q) ?? null;
    setVerifyResult({ searched: true, cert: match });
  };

  return (
    <div>
      <PageHeader
        title="Certificate Management"
        description="Generate official certificates, download print-ready PDFs, and verify certificate numbers."
        actions={
          can('manage_certificates') && (
            <button type="button" onClick={() => { setIssueError(''); setIssueOpen(true); }} className={btnGoldCls}>
              <Plus className="h-4 w-4" />
              Issue Certificate
            </button>
          )
        }
      />

      <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-800/70 p-1 mb-5">
        <button
          type="button"
          onClick={() => setTab('list')}
          className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md ${
            tab === 'list' ? 'bg-white dark:bg-[#0D1A30] shadow-sm text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Award className="h-3.5 w-3.5" />
          Issued Certificates ({db.certificates.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('verify')}
          className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md ${
            tab === 'verify' ? 'bg-white dark:bg-[#0D1A30] shadow-sm text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          Verify Certificate Number
        </button>
      </div>

      {tab === 'list' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {db.certificates.map((cert) => (
            <div
              key={cert.id}
              className="p-5 rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 flex flex-col"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="font-mono text-xs font-bold text-[#1D4ED8] dark:text-[#DFB743]">{cert.certificateNumber}</p>
                <span className={`text-xs ${statusTextTone(cert.status)}`}>{cert.status}</span>
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mt-2">{cert.studentName}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">{cert.courseTitle}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Completed {formatDate(cert.completionDate)} · {cert.grade || 'Pass'}
              </p>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewCert(cert)}
                  className={`${btnSecondaryCls} !py-1.5 !px-3 !text-xs flex-1`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  Preview
                </button>
                <button
                  type="button"
                  onClick={() =>
                    generateCertificatePDF(cert, db.settings.name, db.settings.tagline, db.settings.address)
                  }
                  className={`${btnPrimaryCls} !py-1.5 !px-3 !text-xs flex-1`}
                >
                  <Download className="h-3.5 w-3.5" />
                  PDF
                </button>
                {can('manage_certificates') && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(cert)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-red-600"
                    title="Delete certificate"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="max-w-xl rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Certificate Authenticity Verification</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
            Enter a certificate number (e.g. <span className="font-mono">YKS-CERT-2026-0001</span>) to verify its institutional record.
          </p>
          <form onSubmit={handleVerify} className="flex gap-2.5">
            <input
              required
              value={verifyQuery}
              onChange={(e) => setVerifyQuery(e.target.value)}
              placeholder="YKS-CERT-2026-0001"
              className={`${inputCls} font-mono`}
            />
            <button type="submit" className={btnPrimaryCls}>Verify</button>
          </form>

          {verifyResult.searched && (
            verifyResult.cert ? (
              <div className={`mt-5 p-4 rounded-xl border ${verifyResult.cert.status === 'Valid' ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/30' : 'border-red-200 bg-red-50/60 dark:border-red-900 dark:bg-red-950/30'}`}>
                <div className="flex items-start gap-3">
                  {verifyResult.cert.status === 'Valid' ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <ShieldAlert className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                  )}
                  <div className="text-xs space-y-1">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {verifyResult.cert.status === 'Valid' ? 'Authentic Certificate Verified' : 'Certificate Revoked'}
                    </p>
                    <p>Holder: <strong>{verifyResult.cert.studentName}</strong></p>
                    <p>Course: <strong>{verifyResult.cert.courseTitle}</strong></p>
                    <p>Certificate No: <strong className="font-mono">{verifyResult.cert.certificateNumber}</strong></p>
                    <p>Completion Date: <strong>{formatDate(verifyResult.cert.completionDate)}</strong></p>
                    <p>Signed By: <strong>{verifyResult.cert.directorName}</strong></p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-5 p-4 rounded-xl border border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2.5">
                <ShieldAlert className="h-5 w-5 shrink-0" />
                No certificate matching "{verifyQuery}" was found in the official register.
              </div>
            )
          )}
        </div>
      )}

      {/* Issue Certificate Modal */}
      <Modal
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        title="Generate Official Certificate"
        subtitle="Automatically assigns a unique certificate number and updates student status to Graduated."
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setIssueOpen(false)} className={btnSecondaryCls}>Cancel</button>
            <button type="submit" form="cert-form" className={btnGoldCls}>Generate Certificate</button>
          </>
        }
      >
        <form id="cert-form" onSubmit={handleIssue} className="space-y-4">
          {issueError && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 text-xs text-red-700 dark:text-red-300">
              {issueError}
            </div>
          )}
          <div>
            <label className={labelCls}>Select Student *</label>
            <select required value={studentId} onChange={(e) => setStudentId(e.target.value)} className={inputCls}>
              {db.students.map((s) => {
                const course = db.courses.find((c) => c.id === s.courseId)?.title ?? '';
                return (
                  <option key={s.id} value={s.id}>
                    {s.fullName} — {course} ({s.regNumber})
                  </option>
                );
              })}
            </select>
          </div>
          <div>
            <label className={labelCls}>Date of Completion *</label>
            <input type="date" required value={completionDate} onChange={(e) => setCompletionDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Grade / Standing (optional override)</label>
            <input value={gradeOverride} onChange={(e) => setGradeOverride(e.target.value)} className={inputCls} placeholder="Auto-filled from exam result, or e.g. A (Distinction)" />
          </div>
        </form>
      </Modal>

      {/* Official Certificate Preview Modal */}
      {previewCert && (
        <Modal
          open={true}
          onClose={() => setPreviewCert(null)}
          title="Official Certificate Preview"
          subtitle={previewCert.certificateNumber}
          size="2xl"
          footer={
            <>
              {previewCert.status === 'Valid' && can('manage_certificates') && (
                <button type="button" onClick={() => { revokeCertificate(previewCert.id); setPreviewCert({ ...previewCert, status: 'Revoked' }); }} className={`${btnSecondaryCls} !text-red-600`}>
                  Revoke
                </button>
              )}
              <button type="button" onClick={() => window.print()} className={btnSecondaryCls}>
                <Printer className="h-4 w-4" />
                Print
              </button>
              <button
                type="button"
                onClick={() => generateCertificatePDF(previewCert, db.settings.name, db.settings.tagline, db.settings.address)}
                className={btnGoldCls}
              >
                <Download className="h-4 w-4" />
                Download PDF
              </button>
            </>
          }
        >
          <div className="print-surface bg-[#FFFDF8] text-[#0B1D3A] p-6 sm:p-10 rounded-lg border-[10px] border-[#0B1D3A] shadow-inner relative">
            <div className="border-2 border-[#C59B27] p-6 sm:p-10 text-center">
              <div className="flex flex-col items-center">
                <BrandLogo logoUrl={db.settings.logoUrl} size="lg" />
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-wide text-[#0B1D3A] mt-3">
                  {db.settings.name}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{db.settings.tagline}</p>
                <div className="w-36 h-[2px] bg-[#C59B27] my-4" />
              </div>

              <h3
                className="text-2xl sm:text-4xl font-bold text-[#1D4ED8] tracking-wide"
                style={{ fontFamily: 'var(--font-serif-cert)' }}
              >
                Certificate of Completion
              </h3>
              <p className="text-sm text-slate-600 mt-4">This is to certify that</p>
              <p
                className="text-2xl sm:text-4xl font-bold text-[#0B1D3A] mt-2 pb-2 border-b border-[#C59B27] inline-block px-8"
                style={{ fontFamily: 'var(--font-serif-cert)' }}
              >
                {previewCert.studentName}
              </p>

              <p className="text-sm text-slate-600 mt-5 max-w-xl mx-auto">
                has successfully fulfilled all academic and practical requirements for the professional training programme in
              </p>
              <p className="text-xl sm:text-2xl font-bold text-[#1D4ED8] mt-2">{previewCert.courseTitle}</p>
              {previewCert.grade && (
                <p className="text-xs font-semibold text-[#0B1D3A] mt-2">Final Standing: {previewCert.grade}</p>
              )}
              <p className="text-xs text-slate-500 mt-4 font-mono">
                Completed: {formatDate(previewCert.completionDate)} · Certificate No: {previewCert.certificateNumber}
              </p>

              <div className="mt-10 grid grid-cols-3 items-end gap-4 max-w-2xl mx-auto">
                <div className="text-center">
                  <p className="italic font-semibold text-sm text-[#0B1D3A] pb-1 border-b border-[#0B1D3A]">
                    {previewCert.directorName}
                  </p>
                  <p className="text-[10px] font-bold tracking-wider mt-1">EXECUTIVE DIRECTOR</p>
                </div>
                <div className="flex justify-center">
                  <div className="h-16 w-16 rounded-full bg-[#C59B27] border-4 border-[#0B1D3A] flex flex-col items-center justify-center text-[8px] font-extrabold text-[#0B1D3A] leading-tight">
                    <span>OFFICIAL</span>
                    <span>SEAL</span>
                  </div>
                </div>
                <div className="text-center">
                  <p className="font-mono text-xs font-semibold text-[#0B1D3A] pb-1 border-b border-[#0B1D3A]">
                    {formatDate(previewCert.issuedDate)}
                  </p>
                  <p className="text-[10px] font-bold tracking-wider mt-1">DATE ISSUED</p>
                </div>
              </div>

              {previewCert.status === 'Revoked' && (
                <p className="mt-4 text-xs font-bold text-red-700">THIS CERTIFICATE HAS BEEN REVOKED</p>
              )}
            </div>
          </div>
        </Modal>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteCertificate(deleteTarget.id)}
        title="Delete Certificate"
        description={`Permanently delete certificate ${deleteTarget?.certificateNumber}?`}
        confirmLabel="Delete Certificate"
      />
    </div>
  );
};
