import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AppDatabase,
  AttendanceRecord,
  CertificateRecord,
  Course,
  Exam,
  ExamResult,
  InstitutionSettings,
  NavPage,
  NotificationItem,
  NotificationType,
  PaymentRecord,
  PermissionKey,
  StaffMember,
  Student,
  ToastMessage,
  TrainingBatch,
  UserAccount,
  UserRole,
} from '../types';
import { createSeedDatabase, hashPassword } from '../data/seed';
import {
  computeStudentBalance,
  generateCertificateNumber,
  generateReceiptNumber,
  generateRegNumber,
  generateStaffId,
  generateStudentId,
  loadDatabase,
  ROLE_PERMISSIONS,
  saveDatabase,
  SESSION_STORAGE_KEY,
  THEME_STORAGE_KEY,
  todayISO,
  uid,
} from '../utils/storage';

interface AppContextValue {
  db: AppDatabase;
  currentUser: UserAccount | null;
  activePage: NavPage;
  setActivePage: (page: NavPage) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
  can: (perm: PermissionKey) => boolean;
  login: (email: string, password: string) => { ok: boolean; error?: string };
  logout: () => void;
  switchRoleQuick: (userId: string) => void;
  toasts: ToastMessage[];
  pushToast: (type: ToastMessage['type'], title: string, description?: string) => void;
  dismissToast: (id: string) => void;
  globalSearchOpen: boolean;
  setGlobalSearchOpen: (open: boolean) => void;
  focusedRecord: { page: NavPage; id: string } | null;
  clearFocusedRecord: () => void;
  jumpToRecord: (page: NavPage, id: string) => void;

  // Students
  addStudent: (data: Omit<Student, 'id' | 'studentId' | 'paymentStatus' | 'createdAt' | 'updatedAt'> & { studentId?: string }) => { ok: boolean; error?: string; student?: Student };
  updateStudent: (id: string, patch: Partial<Student>) => { ok: boolean; error?: string };
  deleteStudent: (id: string) => void;
  bulkImportStudents: (rows: Array<Partial<Student>>) => { added: number; skippedDuplicates: number; errors: number };

  // Courses & Batches
  addCourse: (data: Omit<Course, 'id'>) => Course;
  updateCourse: (id: string, patch: Partial<Course>) => void;
  deleteCourse: (id: string) => void;
  addBatch: (data: Omit<TrainingBatch, 'id'>) => TrainingBatch;
  updateBatch: (id: string, patch: Partial<TrainingBatch>) => void;
  deleteBatch: (id: string) => void;

  // Staff
  addStaff: (data: Omit<StaffMember, 'id' | 'staffId'> & { staffId?: string }) => StaffMember;
  updateStaff: (id: string, patch: Partial<StaffMember>) => void;
  deleteStaff: (id: string) => void;

  // Attendance
  saveAttendanceBatch: (records: Array<{ date: string; courseId: string; batch: string; studentId: string; status: AttendanceRecord['status']; remarks?: string }>) => void;

  // Payments
  addPayment: (data: Omit<PaymentRecord, 'id' | 'receiptNumber' | 'createdAt' | 'recordedBy'>) => PaymentRecord;
  deletePayment: (id: string) => void;

  // Exams & Results
  addExam: (data: Omit<Exam, 'id'>) => Exam;
  updateExam: (id: string, patch: Partial<Exam>) => void;
  deleteExam: (id: string) => void;
  saveExamResult: (data: Omit<ExamResult, 'id' | 'updatedAt' | 'recordedBy'>) => void;

  // Certificates
  issueCertificate: (studentId: string, completionDate: string, gradeOverride?: string) => { ok: boolean; error?: string; cert?: CertificateRecord };
  revokeCertificate: (id: string) => void;
  deleteCertificate: (id: string) => void;

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (id: string) => void;

  // Users & Settings
  addUser: (data: { fullName: string; email: string; password: string; role: UserRole; assignedCourseIds?: string[]; staffId?: string }) => { ok: boolean; error?: string };
  updateUser: (id: string, patch: Partial<UserAccount>) => void;
  changePassword: (userId: string, currentPassword: string, newPassword: string) => { ok: boolean; error?: string };
  updateSettings: (patch: Partial<InstitutionSettings>) => void;

  // Data Management
  restoreDatabase: (incoming: AppDatabase) => { ok: boolean; error?: string };
  clearSampleData: () => void;
  resetToSampleData: () => void;
  markBackupTimestamp: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function appendLog(
  prev: AppDatabase,
  actor: UserAccount | null,
  action: string,
  entityType: string,
  entityLabel: string,
) {
  return [
    {
      id: uid('log'),
      actorName: actor?.fullName ?? 'System',
      actorRole: actor?.role ?? UserRole.SUPER_ADMIN,
      action,
      entityType,
      entityLabel,
      timestamp: new Date().toISOString(),
    },
    ...prev.activityLogs,
  ].slice(0, 120);
}

function appendNotification(
  prev: AppDatabase,
  type: NotificationType,
  title: string,
  message: string,
  linkPage?: NavPage,
): NotificationItem[] {
  return [
    {
      id: uid('ntf'),
      type,
      title,
      message,
      createdAt: new Date().toISOString(),
      read: false,
      linkPage,
    },
    ...prev.notifications,
  ].slice(0, 80);
}

function syncStudentPaymentStatuses(
  students: Student[],
  courses: Course[],
  payments: PaymentRecord[],
): Student[] {
  return students.map((s) => {
    const { paymentStatus } = computeStudentBalance(s, courses, payments);
    if (s.paymentStatus === paymentStatus) return s;
    return { ...s, paymentStatus };
  });
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<AppDatabase>(() => loadDatabase());
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(SESSION_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [theme, setThemeState] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [focusedRecord, setFocusedRecord] = useState<{ page: NavPage; id: string } | null>(null);

  useEffect(() => {
    saveDatabase(db);
  }, [db]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Global keyboard shortcut Cmd/Ctrl+K for search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setGlobalSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const currentUser = useMemo(() => {
    if (!currentUserId) return null;
    const found = db.users.find((u) => u.id === currentUserId && u.active);
    return found ?? null;
  }, [currentUserId, db.users]);

  const setTheme = useCallback((t: 'light' | 'dark') => setThemeState(t), []);
  const toggleTheme = useCallback(() => setThemeState((t) => (t === 'dark' ? 'light' : 'dark')), []);

  const pushToast = useCallback((type: ToastMessage['type'], title: string, description?: string) => {
    const id = uid('tst');
    setToasts((prev) => [...prev, { id, type, title, description }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const can = useCallback(
    (perm: PermissionKey) => {
      if (!currentUser) return false;
      return ROLE_PERMISSIONS[currentUser.role].includes(perm);
    },
    [currentUser],
  );

  const login = useCallback(
    (email: string, password: string) => {
      const normalized = email.trim().toLowerCase();
      const user = db.users.find((u) => u.email.toLowerCase() === normalized);
      if (!user) return { ok: false, error: 'No account found with that email address.' };
      if (!user.active) return { ok: false, error: 'This account has been deactivated. Contact the Super Admin.' };
      if (user.passwordHash !== hashPassword(password)) {
        return { ok: false, error: 'Incorrect password. Please try again.' };
      }
      setCurrentUserId(user.id);
      setActivePage('dashboard');
      try {
        localStorage.setItem(SESSION_STORAGE_KEY, user.id);
      } catch {
        // ignore
      }
      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === user.id ? { ...u, lastLogin: new Date().toISOString() } : u)),
        activityLogs: appendLog(prev, user, 'Signed In', 'Session', user.email),
      }));
      pushToast('success', `Welcome back, ${user.fullName}`);
      return { ok: true };
    },
    [db.users, pushToast],
  );

  const switchRoleQuick = useCallback(
    (userId: string) => {
      const user = db.users.find((u) => u.id === userId && u.active);
      if (!user) return;
      setCurrentUserId(user.id);
      setActivePage('dashboard');
      try {
        localStorage.setItem(SESSION_STORAGE_KEY, user.id);
      } catch {
        // ignore
      }
      pushToast('info', `Switched to ${user.fullName}`, user.role.replace(/_/g, ' '));
    },
    [db.users, pushToast],
  );

  const logout = useCallback(() => {
    setCurrentUserId(null);
    setActivePage('dashboard');
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // ignore
    }
    pushToast('info', 'Signed out successfully');
  }, [pushToast]);

  const jumpToRecord = useCallback((page: NavPage, id: string) => {
    setFocusedRecord({ page, id });
    setActivePage(page);
    setGlobalSearchOpen(false);
  }, []);

  const clearFocusedRecord = useCallback(() => setFocusedRecord(null), []);

  // STUDENT CRUD
  const addStudent: AppContextValue['addStudent'] = useCallback(
    (data) => {
      const reg = data.regNumber.trim() || generateRegNumber(db.students);
      const duplicate = db.students.some((s) => s.regNumber.toLowerCase() === reg.toLowerCase());
      if (duplicate) {
        return { ok: false, error: `Registration number "${reg}" already exists. Duplicates are not allowed.` };
      }
      const now = new Date().toISOString();
      const student: Student = {
        ...data,
        id: uid('stu'),
        studentId: data.studentId?.trim() || generateStudentId(db.students),
        regNumber: reg,
        paymentStatus: 'Unpaid',
        createdAt: now,
        updatedAt: now,
      };
      setDb((prev) => {
        const nextStudents = [student, ...prev.students];
        const courseTitle = prev.courses.find((c) => c.id === student.courseId)?.title ?? 'Selected Course';
        return {
          ...prev,
          students: nextStudents,
          notifications: appendNotification(
            prev,
            'registration',
            'New Student Registered',
            `${student.fullName} (${student.regNumber}) enrolled in ${courseTitle}.`,
            'students',
          ),
          activityLogs: appendLog(prev, currentUser, 'Registered Student', 'Student', `${student.fullName} (${student.regNumber})`),
        };
      });
      pushToast('success', 'Student registered', `${student.fullName} · ${student.regNumber}`);
      return { ok: true, student };
    },
    [db.students, currentUser, pushToast],
  );

  const updateStudent: AppContextValue['updateStudent'] = useCallback(
    (id, patch) => {
      if (patch.regNumber) {
        const dup = db.students.some(
          (s) => s.id !== id && s.regNumber.toLowerCase() === patch.regNumber!.trim().toLowerCase(),
        );
        if (dup) {
          return { ok: false, error: `Registration number "${patch.regNumber}" is already assigned to another student.` };
        }
      }
      setDb((prev) => {
        const target = prev.students.find((s) => s.id === id);
        if (!target) return prev;
        const updatedList = prev.students.map((s) =>
          s.id === id ? { ...s, ...patch, updatedAt: new Date().toISOString() } : s,
        );
        const synced = syncStudentPaymentStatuses(updatedList, prev.courses, prev.payments);
        const graduatedNow = patch.status === 'Graduated' && target.status !== 'Graduated';
        return {
          ...prev,
          students: synced,
          notifications: graduatedNow
            ? appendNotification(
                prev,
                'completion',
                'Training Completed',
                `${target.fullName} has been marked as Graduated and is eligible for a certificate.`,
                'certificates',
              )
            : prev.notifications,
          activityLogs: appendLog(prev, currentUser, 'Updated Student', 'Student', target.fullName),
        };
      });
      pushToast('success', 'Student record updated');
      return { ok: true };
    },
    [db.students, currentUser, pushToast],
  );

  const deleteStudent = useCallback(
    (id: string) => {
      setDb((prev) => {
        const target = prev.students.find((s) => s.id === id);
        if (!target) return prev;
        return {
          ...prev,
          students: prev.students.filter((s) => s.id !== id),
          attendance: prev.attendance.filter((a) => a.studentId !== id),
          results: prev.results.filter((r) => r.studentId !== id),
          activityLogs: appendLog(prev, currentUser, 'Deleted Student', 'Student', `${target.fullName} (${target.regNumber})`),
        };
      });
      pushToast('success', 'Student record removed');
    },
    [currentUser, pushToast],
  );

  const bulkImportStudents: AppContextValue['bulkImportStudents'] = useCallback(
    (rows) => {
      let added = 0;
      let skippedDuplicates = 0;
      let errors = 0;
      const now = new Date().toISOString();
      const existingRegs = new Set(db.students.map((s) => s.regNumber.toLowerCase()));
      const newStudents: Student[] = [];
      let workingList = [...db.students];

      rows.forEach((row) => {
        const name = String(row.fullName ?? '').trim();
        if (!name) {
          errors++;
          return;
        }
        const rawReg = String(row.regNumber ?? '').trim();
        const reg = rawReg || generateRegNumber(workingList);
        if (existingRegs.has(reg.toLowerCase())) {
          skippedDuplicates++;
          return;
        }
        existingRegs.add(reg.toLowerCase());
        const student: Student = {
          id: uid('stu'),
          studentId: generateStudentId(workingList),
          regNumber: reg,
          fullName: name,
          gender: row.gender === 'Female' || row.gender === 'Other' ? row.gender : 'Male',
          dateOfBirth: row.dateOfBirth || '2002-01-01',
          phone: row.phone || '',
          email: row.email || '',
          stateOfOrigin: row.stateOfOrigin || 'FCT',
          lga: row.lga || 'Abuja Municipal (AMAC)',
          residentialAddress: row.residentialAddress || '',
          nextOfKin: row.nextOfKin || '',
          emergencyContact: row.emergencyContact || '',
          courseId: row.courseId || db.courses[0]?.id || '',
          batch: row.batch || db.batches[0]?.name || 'Batch C — 2026',
          registrationDate: row.registrationDate || todayISO(),
          status: row.status || 'Active',
          paymentStatus: 'Unpaid',
          createdAt: now,
          updatedAt: now,
        };
        workingList.push(student);
        newStudents.push(student);
        added++;
      });

      if (newStudents.length > 0) {
        setDb((prev) => ({
          ...prev,
          students: [...newStudents, ...prev.students],
          notifications: appendNotification(
            prev,
            'registration',
            'Bulk Student Import',
            `Imported ${added} student records (${skippedDuplicates} duplicate(s) skipped).`,
            'students',
          ),
          activityLogs: appendLog(prev, currentUser, 'Imported Students', 'Data Import', `${added} imported, ${skippedDuplicates} skipped`),
        }));
      }
      return { added, skippedDuplicates, errors };
    },
    [db.students, db.courses, db.batches, currentUser],
  );

  // COURSES & BATCHES
  const addCourse: AppContextValue['addCourse'] = useCallback(
    (data) => {
      const course: Course = { ...data, id: uid('crs') };
      setDb((prev) => ({
        ...prev,
        courses: [...prev.courses, course],
        activityLogs: appendLog(prev, currentUser, 'Created Course', 'Course', course.title),
      }));
      pushToast('success', 'Course added', course.title);
      return course;
    },
    [currentUser, pushToast],
  );

  const updateCourse: AppContextValue['updateCourse'] = useCallback(
    (id, patch) => {
      setDb((prev) => {
        const nextCourses = prev.courses.map((c) => (c.id === id ? { ...c, ...patch } : c));
        const synced = syncStudentPaymentStatuses(prev.students, nextCourses, prev.payments);
        return {
          ...prev,
          courses: nextCourses,
          students: synced,
          activityLogs: appendLog(prev, currentUser, 'Updated Course', 'Course', patch.title ?? id),
        };
      });
      pushToast('success', 'Course updated');
    },
    [currentUser, pushToast],
  );

  const deleteCourse = useCallback(
    (id: string) => {
      setDb((prev) => {
        const target = prev.courses.find((c) => c.id === id);
        return {
          ...prev,
          courses: prev.courses.filter((c) => c.id !== id),
          activityLogs: appendLog(prev, currentUser, 'Removed Course', 'Course', target?.title ?? id),
        };
      });
      pushToast('success', 'Course removed');
    },
    [currentUser, pushToast],
  );

  const addBatch: AppContextValue['addBatch'] = useCallback(
    (data) => {
      const batch: TrainingBatch = { ...data, id: uid('bat') };
      setDb((prev) => ({
        ...prev,
        batches: [...prev.batches, batch],
        activityLogs: appendLog(prev, currentUser, 'Added Batch', 'Training Batch', batch.name),
      }));
      pushToast('success', 'Training batch created', batch.name);
      return batch;
    },
    [currentUser, pushToast],
  );

  const updateBatch: AppContextValue['updateBatch'] = useCallback(
    (id, patch) => {
      setDb((prev) => ({
        ...prev,
        batches: prev.batches.map((b) => (b.id === id ? { ...b, ...patch } : b)),
      }));
      pushToast('success', 'Training batch updated');
    },
    [pushToast],
  );

  const deleteBatch = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        batches: prev.batches.filter((b) => b.id !== id),
      }));
      pushToast('success', 'Training batch removed');
    },
    [pushToast],
  );

  // STAFF
  const addStaff: AppContextValue['addStaff'] = useCallback(
    (data) => {
      const staff: StaffMember = {
        ...data,
        id: uid('stf'),
        staffId: data.staffId?.trim() || generateStaffId(db.staff.map((s) => s.staffId)),
      };
      setDb((prev) => ({
        ...prev,
        staff: [staff, ...prev.staff],
        activityLogs: appendLog(prev, currentUser, 'Added Staff', 'Staff', `${staff.fullName} (${staff.position})`),
      }));
      pushToast('success', 'Staff member added', staff.fullName);
      return staff;
    },
    [db.staff, currentUser, pushToast],
  );

  const updateStaff: AppContextValue['updateStaff'] = useCallback(
    (id, patch) => {
      setDb((prev) => ({
        ...prev,
        staff: prev.staff.map((s) => (s.id === id ? { ...s, ...patch } : s)),
        activityLogs: appendLog(prev, currentUser, 'Updated Staff', 'Staff', patch.fullName ?? id),
      }));
      pushToast('success', 'Staff record updated');
    },
    [currentUser, pushToast],
  );

  const deleteStaff = useCallback(
    (id: string) => {
      setDb((prev) => {
        const target = prev.staff.find((s) => s.id === id);
        return {
          ...prev,
          staff: prev.staff.filter((s) => s.id !== id),
          activityLogs: appendLog(prev, currentUser, 'Removed Staff', 'Staff', target?.fullName ?? id),
        };
      });
      pushToast('success', 'Staff member removed');
    },
    [currentUser, pushToast],
  );

  // ATTENDANCE
  const saveAttendanceBatch: AppContextValue['saveAttendanceBatch'] = useCallback(
    (records) => {
      if (records.length === 0) return;
      const now = new Date().toISOString();
      const recordedBy = currentUser?.fullName ?? 'Instructor';
      setDb((prev) => {
        const next = [...prev.attendance];
        records.forEach((rec) => {
          const idx = next.findIndex(
            (a) => a.date === rec.date && a.courseId === rec.courseId && a.studentId === rec.studentId,
          );
          if (idx >= 0) {
            next[idx] = { ...next[idx], status: rec.status, remarks: rec.remarks, recordedBy, updatedAt: now };
          } else {
            next.unshift({
              id: uid('att'),
              date: rec.date,
              courseId: rec.courseId,
              batch: rec.batch,
              studentId: rec.studentId,
              status: rec.status,
              remarks: rec.remarks,
              recordedBy,
              updatedAt: now,
            });
          }
        });
        const present = records.filter((r) => r.status === 'Present').length;
        const late = records.filter((r) => r.status === 'Late').length;
        const absent = records.filter((r) => r.status === 'Absent').length;
        return {
          ...prev,
          attendance: next,
          notifications: appendNotification(
            prev,
            'attendance',
            'Attendance Updated',
            `${records[0].date}: ${present} Present, ${late} Late, ${absent} Absent.`,
            'attendance',
          ),
          activityLogs: appendLog(prev, currentUser, 'Saved Attendance', 'Attendance', `${records[0].date} (${records.length} students)`),
        };
      });
      pushToast('success', 'Attendance saved', `${records.length} student(s) updated`);
    },
    [currentUser, pushToast],
  );

  // PAYMENTS
  const addPayment: AppContextValue['addPayment'] = useCallback(
    (data) => {
      const payment: PaymentRecord = {
        ...data,
        id: uid('pay'),
        receiptNumber: generateReceiptNumber(db.payments),
        recordedBy: currentUser?.fullName ?? 'Accountant',
        createdAt: new Date().toISOString(),
      };
      setDb((prev) => {
        const nextPayments = [payment, ...prev.payments];
        const nextStudents = syncStudentPaymentStatuses(prev.students, prev.courses, nextPayments);
        const stu = nextStudents.find((s) => s.id === payment.studentId);
        return {
          ...prev,
          payments: nextPayments,
          students: nextStudents,
          notifications: appendNotification(
            prev,
            'payment_success',
            'Payment Recorded',
            `${prev.settings.currencySymbol}${payment.amount.toLocaleString()} received from ${stu?.fullName ?? 'Student'} (${payment.receiptNumber}).`,
            'payments',
          ),
          activityLogs: appendLog(
            prev,
            currentUser,
            'Recorded Payment',
            'Payment',
            `${payment.receiptNumber} · ${prev.settings.currencySymbol}${payment.amount.toLocaleString()}`,
          ),
        };
      });
      pushToast('success', 'Payment recorded', `Receipt ${payment.receiptNumber}`);
      return payment;
    },
    [db.payments, currentUser, pushToast],
  );

  const deletePayment = useCallback(
    (id: string) => {
      setDb((prev) => {
        const target = prev.payments.find((p) => p.id === id);
        const nextPayments = prev.payments.filter((p) => p.id !== id);
        const nextStudents = syncStudentPaymentStatuses(prev.students, prev.courses, nextPayments);
        return {
          ...prev,
          payments: nextPayments,
          students: nextStudents,
          activityLogs: appendLog(prev, currentUser, 'Voided Payment', 'Payment', target?.receiptNumber ?? id),
        };
      });
      pushToast('success', 'Payment record removed');
    },
    [currentUser, pushToast],
  );

  // EXAMS & RESULTS
  const addExam: AppContextValue['addExam'] = useCallback(
    (data) => {
      const exam: Exam = { ...data, id: uid('exm') };
      setDb((prev) => ({
        ...prev,
        exams: [exam, ...prev.exams],
        notifications: appendNotification(
          prev,
          'exam',
          'Examination Scheduled',
          `${exam.title} scheduled for ${exam.date}.`,
          'exams',
        ),
        activityLogs: appendLog(prev, currentUser, 'Created Exam', 'Examination', exam.title),
      }));
      pushToast('success', 'Examination created', exam.title);
      return exam;
    },
    [currentUser, pushToast],
  );

  const updateExam: AppContextValue['updateExam'] = useCallback(
    (id, patch) => {
      setDb((prev) => ({
        ...prev,
        exams: prev.exams.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      }));
      pushToast('success', 'Examination updated');
    },
    [pushToast],
  );

  const deleteExam = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        exams: prev.exams.filter((e) => e.id !== id),
        results: prev.results.filter((r) => r.examId !== id),
      }));
      pushToast('success', 'Examination deleted');
    },
    [pushToast],
  );

  const saveExamResult: AppContextValue['saveExamResult'] = useCallback(
    (data) => {
      const now = new Date().toISOString();
      const recordedBy = currentUser?.fullName ?? 'Instructor';
      setDb((prev) => {
        const next = [...prev.results];
        const idx = next.findIndex((r) => r.examId === data.examId && r.studentId === data.studentId);
        if (idx >= 0) {
          next[idx] = { ...next[idx], ...data, recordedBy, updatedAt: now };
        } else {
          next.unshift({ ...data, id: uid('res'), recordedBy, updatedAt: now });
        }
        return {
          ...prev,
          results: next,
          activityLogs: appendLog(prev, currentUser, 'Recorded Score', 'Exam Result', `${data.totalScore} (${data.grade})`),
        };
      });
    },
    [currentUser],
  );

  // CERTIFICATES
  const issueCertificate: AppContextValue['issueCertificate'] = useCallback(
    (studentId, completionDate, gradeOverride) => {
      const student = db.students.find((s) => s.id === studentId);
      if (!student) return { ok: false, error: 'Student not found.' };
      const course = db.courses.find((c) => c.id === student.courseId);
      if (!course) return { ok: false, error: 'Student has no assigned course.' };
      const existingValid = db.certificates.find(
        (c) => c.studentId === studentId && c.courseId === course.id && c.status === 'Valid',
      );
      if (existingValid) {
        return { ok: false, error: `A valid certificate (${existingValid.certificateNumber}) already exists for this student.` };
      }

      const studentResults = db.results.filter((r) => r.studentId === studentId && r.courseId === course.id);
      const bestResult = studentResults.sort((a, b) => b.percentage - a.percentage)[0];
      const computedGrade = gradeOverride || (bestResult ? `${bestResult.grade} (${bestResult.remark})` : 'Pass');

      const cert: CertificateRecord = {
        id: uid('crt'),
        certificateNumber: generateCertificateNumber(db.certificates),
        studentId: student.id,
        courseId: course.id,
        studentName: student.fullName,
        courseTitle: course.title,
        grade: computedGrade,
        completionDate: completionDate || todayISO(),
        issuedDate: todayISO(),
        directorName: db.settings.directorName,
        status: 'Valid',
      };

      setDb((prev) => ({
        ...prev,
        certificates: [cert, ...prev.certificates],
        students: prev.students.map((s) =>
          s.id === student.id ? { ...s, status: 'Graduated', updatedAt: new Date().toISOString() } : s,
        ),
        notifications: appendNotification(
          prev,
          'certificate',
          'Certificate Available',
          `Certificate ${cert.certificateNumber} issued to ${student.fullName}.`,
          'certificates',
        ),
        activityLogs: appendLog(prev, currentUser, 'Issued Certificate', 'Certificate', `${cert.certificateNumber} · ${student.fullName}`),
      }));
      pushToast('success', 'Certificate generated', cert.certificateNumber);
      return { ok: true, cert };
    },
    [db.students, db.courses, db.certificates, db.results, db.settings.directorName, currentUser, pushToast],
  );

  const revokeCertificate = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        certificates: prev.certificates.map((c) => (c.id === id ? { ...c, status: 'Revoked' } : c)),
        activityLogs: appendLog(prev, currentUser, 'Revoked Certificate', 'Certificate', id),
      }));
      pushToast('warning', 'Certificate revoked');
    },
    [currentUser, pushToast],
  );

  const deleteCertificate = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        certificates: prev.certificates.filter((c) => c.id !== id),
      }));
      pushToast('success', 'Certificate deleted');
    },
    [pushToast],
  );

  // NOTIFICATIONS
  const markNotificationRead = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setDb((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    pushToast('info', 'All notifications marked as read');
  }, [pushToast]);

  const deleteNotification = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      notifications: prev.notifications.filter((n) => n.id !== id),
    }));
  }, []);

  // USERS & SETTINGS
  const addUser: AppContextValue['addUser'] = useCallback(
    (data) => {
      const exists = db.users.some((u) => u.email.toLowerCase() === data.email.trim().toLowerCase());
      if (exists) return { ok: false, error: 'A user account with this email already exists.' };
      const user: UserAccount = {
        id: uid('usr'),
        fullName: data.fullName.trim(),
        email: data.email.trim().toLowerCase(),
        passwordHash: hashPassword(data.password),
        role: data.role,
        assignedCourseIds: data.assignedCourseIds,
        staffId: data.staffId,
        active: true,
      };
      setDb((prev) => ({
        ...prev,
        users: [...prev.users, user],
        activityLogs: appendLog(prev, currentUser, 'Created User Account', 'User', `${user.email} (${user.role})`),
      }));
      pushToast('success', 'User account created', user.email);
      return { ok: true };
    },
    [db.users, currentUser, pushToast],
  );

  const updateUser: AppContextValue['updateUser'] = useCallback(
    (id, patch) => {
      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === id ? { ...u, ...patch } : u)),
        activityLogs: appendLog(prev, currentUser, 'Updated User', 'User', id),
      }));
      pushToast('success', 'User account updated');
    },
    [currentUser, pushToast],
  );

  const changePassword: AppContextValue['changePassword'] = useCallback(
    (userId, currentPassword, newPassword) => {
      const user = db.users.find((u) => u.id === userId);
      if (!user) return { ok: false, error: 'User not found.' };
      if (user.passwordHash !== hashPassword(currentPassword)) {
        return { ok: false, error: 'Current password is incorrect.' };
      }
      if (newPassword.length < 6) {
        return { ok: false, error: 'New password must be at least 6 characters.' };
      }
      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, passwordHash: hashPassword(newPassword) } : u)),
        activityLogs: appendLog(prev, currentUser, 'Changed Password', 'Security', user.email),
      }));
      pushToast('success', 'Password updated securely');
      return { ok: true };
    },
    [db.users, currentUser, pushToast],
  );

  const updateSettings: AppContextValue['updateSettings'] = useCallback(
    (patch) => {
      setDb((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
        activityLogs: appendLog(prev, currentUser, 'Updated Settings', 'Settings', Object.keys(patch).join(', ')),
      }));
      pushToast('success', 'Institution settings saved');
    },
    [currentUser, pushToast],
  );

  // DATA MANAGEMENT
  const restoreDatabase: AppContextValue['restoreDatabase'] = useCallback(
    (incoming) => {
      if (!incoming || !incoming.settings || !Array.isArray(incoming.students) || !Array.isArray(incoming.courses)) {
        return { ok: false, error: 'Invalid backup file format.' };
      }
      setDb(incoming);
      pushToast('success', 'Database restored successfully', `${incoming.students.length} student records loaded`);
      return { ok: true };
    },
    [pushToast],
  );

  const clearSampleData = useCallback(() => {
    setDb((prev) => ({
      ...prev,
      students: prev.students.filter((s) => !s.isSample),
      courses: prev.courses.filter((c) => !c.isSample),
      staff: prev.staff.filter((s) => !s.isSample),
      attendance: prev.attendance.filter((a) => !a.isSample),
      payments: prev.payments.filter((p) => !p.isSample),
      exams: prev.exams.filter((e) => !e.isSample),
      results: prev.results.filter((r) => !r.isSample),
      certificates: prev.certificates.filter((c) => !c.isSample),
      notifications: [],
      activityLogs: appendLog(prev, currentUser, 'Cleared Sample Data', 'Database', 'Removed all sample records'),
    }));
    pushToast('warning', 'Sample data removed', 'Your real records have been preserved.');
  }, [currentUser, pushToast]);

  const resetToSampleData = useCallback(() => {
    const seed = createSeedDatabase();
    setDb(seed);
    pushToast('info', 'Sample dataset restored', 'All demo students, courses, and records reloaded.');
  }, [pushToast]);

  const markBackupTimestamp = useCallback(() => {
    setDb((prev) => ({ ...prev, lastBackupAt: new Date().toISOString() }));
  }, []);

  const value: AppContextValue = {
    db,
    currentUser,
    activePage,
    setActivePage,
    theme,
    toggleTheme,
    setTheme,
    can,
    login,
    logout,
    switchRoleQuick,
    toasts,
    pushToast,
    dismissToast,
    globalSearchOpen,
    setGlobalSearchOpen,
    focusedRecord,
    clearFocusedRecord,
    jumpToRecord,
    addStudent,
    updateStudent,
    deleteStudent,
    bulkImportStudents,
    addCourse,
    updateCourse,
    deleteCourse,
    addBatch,
    updateBatch,
    deleteBatch,
    addStaff,
    updateStaff,
    deleteStaff,
    saveAttendanceBatch,
    addPayment,
    deletePayment,
    addExam,
    updateExam,
    deleteExam,
    saveExamResult,
    issueCertificate,
    revokeCertificate,
    deleteCertificate,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    addUser,
    updateUser,
    changePassword,
    updateSettings,
    restoreDatabase,
    clearSampleData,
    resetToSampleData,
    markBackupTimestamp,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
