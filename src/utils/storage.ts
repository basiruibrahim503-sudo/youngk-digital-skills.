import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AppDatabase,
  CertificateRecord,
  Course,
  PaymentRecord,
  PaymentStatus,
  PermissionKey,
  Student,
  UserRole,
} from '../types';
import { createSeedDatabase } from '../data/seed';

export const DB_STORAGE_KEY = 'youngk_digital_skills_db_v1';
export const SESSION_STORAGE_KEY = 'youngk_digital_skills_session_v1';
export const THEME_STORAGE_KEY = 'youngk_digital_skills_theme_v1';

export const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.SUPER_ADMIN]: 'Super Admin',
  [UserRole.ADMIN]: 'Admin',
  [UserRole.INSTRUCTOR]: 'Instructor',
  [UserRole.ACCOUNTANT]: 'Accountant',
  [UserRole.REGISTRATION_OFFICER]: 'Registration Officer',
};

export const ROLE_PERMISSIONS: Record<UserRole, PermissionKey[]> = {
  [UserRole.SUPER_ADMIN]: [
    'view_dashboard',
    'manage_students',
    'delete_students',
    'manage_courses',
    'manage_staff',
    'manage_attendance',
    'manage_payments',
    'manage_exams',
    'manage_certificates',
    'manage_data',
    'view_reports',
    'manage_settings',
    'manage_users',
  ],
  [UserRole.ADMIN]: [
    'view_dashboard',
    'manage_students',
    'delete_students',
    'manage_courses',
    'manage_staff',
    'manage_attendance',
    'manage_payments',
    'manage_exams',
    'manage_certificates',
    'manage_data',
    'view_reports',
  ],
  [UserRole.INSTRUCTOR]: [
    'view_dashboard',
    'manage_attendance',
    'manage_exams',
    'view_reports',
  ],
  [UserRole.ACCOUNTANT]: [
    'view_dashboard',
    'manage_payments',
    'view_reports',
  ],
  [UserRole.REGISTRATION_OFFICER]: [
    'view_dashboard',
    'manage_students',
    'manage_certificates',
    'view_reports',
  ],
};

export function loadDatabase(): AppDatabase {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) {
      const seed = createSeedDatabase();
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as AppDatabase;
    if (!parsed || !parsed.settings || !Array.isArray(parsed.students)) {
      const seed = createSeedDatabase();
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return parsed;
  } catch {
    return createSeedDatabase();
  }
}

export function saveDatabase(db: AppDatabase): void {
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    console.error('Failed to persist database to localStorage:', err);
  }
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function formatCurrency(amount: number, symbol = '₦'): string {
  const num = Number.isFinite(amount) ? amount : 0;
  return `${symbol}${num.toLocaleString('en-NG', { maximumFractionDigits: 0 })}`;
}

export function formatDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function todayISO(): string {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

export function generateStudentId(existing: Student[]): string {
  const nums = existing
    .map((s) => {
      const m = s.studentId.match(/(\d+)$/);
      return m ? parseInt(m[1], 10) : 0;
    })
    .filter((n) => !Number.isNaN(n));
  const next = (nums.length ? Math.max(...nums) : 0) + 1;
  return `YKS-STU-${String(next).padStart(4, '0')}`;
}

export function generateRegNumber(existing: Student[]): string {
  const year = new Date().getFullYear();
  const nums = existing
    .map((s) => {
      const m = s.regNumber.match(/(\d+)$/);
      return m ? parseInt(m[1], 10) : 0;
    })
    .filter((n) => !Number.isNaN(n));
  const next = (nums.length ? Math.max(...nums) : 0) + 1;
  return `YKS/${year}/${String(next).padStart(3, '0')}`;
}

export function generateStaffId(existingIds: string[]): string {
  const nums = existingIds
    .map((id) => {
      const m = id.match(/(\d+)$/);
      return m ? parseInt(m[1], 10) : 0;
    })
    .filter((n) => !Number.isNaN(n));
  const next = (nums.length ? Math.max(...nums) : 0) + 1;
  return `YKS-STF-${String(next).padStart(4, '0')}`;
}

export function generateReceiptNumber(existing: PaymentRecord[]): string {
  const year = new Date().getFullYear();
  const nums = existing
    .map((p) => {
      const m = p.receiptNumber.match(/(\d+)$/);
      return m ? parseInt(m[1], 10) : 0;
    })
    .filter((n) => !Number.isNaN(n));
  const next = (nums.length ? Math.max(...nums) : 0) + 1;
  return `RCP-${year}-${String(next).padStart(4, '0')}`;
}

export function generateCertificateNumber(existing: CertificateRecord[]): string {
  const year = new Date().getFullYear();
  const nums = existing
    .map((c) => {
      const m = c.certificateNumber.match(/(\d+)$/);
      return m ? parseInt(m[1], 10) : 0;
    })
    .filter((n) => !Number.isNaN(n));
  const next = (nums.length ? Math.max(...nums) : 0) + 1;
  return `YKS-CERT-${year}-${String(next).padStart(4, '0')}`;
}

export function calculateGrade(percentage: number): {
  grade: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
  remark: string;
} {
  if (percentage >= 75) return { grade: 'A', remark: 'Distinction' };
  if (percentage >= 65) return { grade: 'B', remark: 'Very Good' };
  if (percentage >= 55) return { grade: 'C', remark: 'Credit' };
  if (percentage >= 50) return { grade: 'D', remark: 'Pass' };
  if (percentage >= 40) return { grade: 'E', remark: 'Fair' };
  return { grade: 'F', remark: 'Fail' };
}

export function computeStudentBalance(
  student: Student,
  courses: Course[],
  payments: PaymentRecord[],
): { totalFee: number; amountPaid: number; balance: number; paymentStatus: PaymentStatus } {
  const course = courses.find((c) => c.id === student.courseId);
  const totalFee = course ? course.fee + course.registrationFee : 0;
  const amountPaid = payments
    .filter((p) => p.studentId === student.id)
    .reduce((sum, p) => sum + p.amount, 0);
  const balance = Math.max(0, totalFee - amountPaid);
  let paymentStatus: PaymentStatus = 'Unpaid';
  if (totalFee > 0 && amountPaid >= totalFee) paymentStatus = 'Paid';
  else if (amountPaid > 0) paymentStatus = 'Partial';
  return { totalFee, amountPaid, balance, paymentStatus };
}

export function exportToExcel(rows: Record<string, unknown>[], fileName: string, sheetName = 'Sheet1'): void {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${fileName}.xlsx`);
}

export function exportToCSV(rows: Record<string, unknown>[], fileName: string): void {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileName}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportTableToPDF(
  title: string,
  institutionName: string,
  headers: string[],
  rows: (string | number)[][],
  fileName: string,
  subtitle?: string,
): void {
  const doc = new jsPDF({ orientation: headers.length > 6 ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(11, 29, 58);
  doc.rect(0, 0, pageWidth, 68, 'F');
  doc.setFillColor(197, 155, 39);
  doc.rect(0, 68, pageWidth, 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(institutionName, 32, 32);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(220, 230, 245);
  doc.text(title, 32, 50);

  if (subtitle) {
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(9);
    doc.text(subtitle, 32, 90);
  }

  autoTable(doc, {
    startY: subtitle ? 102 : 88,
    head: [headers],
    body: rows.map((r) => r.map((v) => String(v ?? ''))),
    theme: 'striped',
    headStyles: {
      fillColor: [29, 78, 216],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    styles: {
      fontSize: 8,
      cellPadding: 6,
      textColor: [15, 23, 42],
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 32, right: 32 },
  });

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Generated on ${new Date().toLocaleDateString('en-GB')} · Page ${i} of ${pageCount}`,
      32,
      doc.internal.pageSize.getHeight() - 18,
    );
  }

  doc.save(`${fileName}.pdf`);
}

export function generateCertificatePDF(
  cert: CertificateRecord,
  institutionName: string,
  tagline: string,
  address: string,
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();

  // Crisp ivory-white background
  doc.setFillColor(255, 253, 248);
  doc.rect(0, 0, w, h, 'F');

  // Outer Navy frame
  doc.setDrawColor(11, 29, 58);
  doc.setLineWidth(12);
  doc.rect(20, 20, w - 40, h - 40);

  // Inner Gold frame
  doc.setDrawColor(197, 155, 39);
  doc.setLineWidth(2.5);
  doc.rect(36, 36, w - 72, h - 72);

  // Fine inner royal rule
  doc.setDrawColor(29, 78, 216);
  doc.setLineWidth(0.75);
  doc.rect(44, 44, w - 88, h - 88);

  // Corner gold diamonds
  const corners = [
    [36, 36],
    [w - 36, 36],
    [36, h - 36],
    [w - 36, h - 36],
  ];
  doc.setFillColor(197, 155, 39);
  corners.forEach(([cx, cy]) => {
    doc.circle(cx, cy, 5, 'F');
  });

  // Top Header
  doc.setTextColor(11, 29, 58);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(institutionName.toUpperCase(), w / 2, 108, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(tagline, w / 2, 128, { align: 'center' });

  // Gold Divider
  doc.setDrawColor(197, 155, 39);
  doc.setLineWidth(1.5);
  doc.line(w / 2 - 110, 142, w / 2 + 110, 142);

  // Certificate Title
  doc.setTextColor(29, 78, 216);
  doc.setFont('times', 'bold');
  doc.setFontSize(34);
  doc.text('Certificate of Completion', w / 2, 196, { align: 'center' });

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.text('This is to certify that', w / 2, 232, { align: 'center' });

  // Student Full Name
  doc.setTextColor(11, 29, 58);
  doc.setFont('times', 'bolditalic');
  doc.setFontSize(38);
  doc.text(cert.studentName, w / 2, 286, { align: 'center' });

  // Subtle underline under student name
  doc.setDrawColor(197, 155, 39);
  doc.setLineWidth(1);
  doc.line(w / 2 - 180, 298, w / 2 + 180, 298);

  // Body statement
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12.5);
  doc.text('has successfully completed the intensive professional training programme in', w / 2, 334, { align: 'center' });

  // Course Title
  doc.setTextColor(29, 78, 216);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(cert.courseTitle, w / 2, 372, { align: 'center' });

  if (cert.grade) {
    doc.setTextColor(11, 29, 58);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`Final Standing: ${cert.grade}`, w / 2, 398, { align: 'center' });
  }

  // Date & Certificate Number
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(`Completed on ${formatDate(cert.completionDate)}   |   Certificate No: ${cert.certificateNumber}`, w / 2, 428, {
    align: 'center',
  });

  // Signatures area
  const sigY = 505;
  doc.setDrawColor(11, 29, 58);
  doc.setLineWidth(1);
  doc.line(120, sigY, 320, sigY);
  doc.line(w - 320, sigY, w - 120, sigY);

  doc.setTextColor(11, 29, 58);
  doc.setFont('times', 'italic');
  doc.setFontSize(15);
  doc.text(cert.directorName, 220, sigY - 8, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('EXECUTIVE DIRECTOR', 220, sigY + 15, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(cert.directorName, 220, sigY + 28, { align: 'center' });

  // Right signature
  doc.setTextColor(11, 29, 58);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('DATE ISSUED', w - 220, sigY + 15, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(formatDate(cert.issuedDate), w - 220, sigY - 8, { align: 'center' });
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Verified Institutional Record', w - 220, sigY + 28, { align: 'center' });

  // Official Gold Seal circle center bottom
  doc.setFillColor(197, 155, 39);
  doc.circle(w / 2, sigY - 2, 32, 'F');
  doc.setDrawColor(11, 29, 58);
  doc.setLineWidth(1.5);
  doc.circle(w / 2, sigY - 2, 26, 'S');
  doc.setTextColor(11, 29, 58);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('OFFICIAL', w / 2, sigY - 6, { align: 'center' });
  doc.text('SEAL', w / 2, sigY + 4, { align: 'center' });

  // Footer address
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(address, w / 2, h - 54, { align: 'center' });

  doc.save(`${cert.certificateNumber}-${cert.studentName.replace(/\s+/g, '_')}.pdf`);
}

export function resizeImageToDataURL(file: File, maxSize = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Could not decode image'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function downloadJSONBackup(db: AppDatabase): void {
  const payload = JSON.stringify({ ...db, lastBackupAt: new Date().toISOString() }, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `youngk-digital-skills-backup-${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
