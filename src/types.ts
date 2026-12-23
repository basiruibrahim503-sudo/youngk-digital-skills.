export enum UserRole {
  SUPER_ADMIN = 'SUPER_ADMIN',
  ADMIN = 'ADMIN',
  INSTRUCTOR = 'INSTRUCTOR',
  ACCOUNTANT = 'ACCOUNTANT',
  REGISTRATION_OFFICER = 'REGISTRATION_OFFICER',
}

export type PermissionKey =
  | 'view_dashboard'
  | 'manage_students'
  | 'delete_students'
  | 'manage_courses'
  | 'manage_staff'
  | 'manage_attendance'
  | 'manage_payments'
  | 'manage_exams'
  | 'manage_certificates'
  | 'manage_data'
  | 'view_reports'
  | 'manage_settings'
  | 'manage_users';

export type NavPage =
  | 'dashboard'
  | 'students'
  | 'courses'
  | 'staff'
  | 'attendance'
  | 'payments'
  | 'exams'
  | 'certificates'
  | 'data'
  | 'reports'
  | 'notifications'
  | 'settings';

export type StudentStatus = 'Active' | 'Graduated' | 'Suspended' | 'Withdrawn';
export type PaymentStatus = 'Paid' | 'Partial' | 'Unpaid';
export type AttendanceStatus = 'Present' | 'Absent' | 'Late';
export type StaffStatus = 'Active' | 'On Leave' | 'Inactive';

export interface Student {
  id: string;
  studentId: string; // e.g., YKS-STU-0001
  regNumber: string; // e.g., YKS/2026/001 (unique)
  fullName: string;
  photoUrl?: string;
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
  paymentStatus: PaymentStatus;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  category: string;
  duration: string;
  fee: number;
  registrationFee: number;
  instructorId?: string;
  description: string;
  status: 'Active' | 'Inactive';
  isSample?: boolean;
}

export interface TrainingBatch {
  id: string;
  name: string;
  session: string;
  startDate: string;
  endDate: string;
  status: 'Ongoing' | 'Upcoming' | 'Completed';
}

export interface StaffMember {
  id: string;
  staffId: string; // e.g., YKS-STF-0001
  fullName: string;
  photoUrl?: string;
  phone: string;
  email: string;
  department: string;
  position: string;
  isInstructor: boolean;
  assignedCourseIds: string[];
  employmentDate: string;
  salary: number;
  status: StaffStatus;
  isSample?: boolean;
}

export interface AttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  courseId: string;
  batch: string;
  studentId: string;
  status: AttendanceStatus;
  remarks?: string;
  recordedBy: string;
  updatedAt: string;
  isSample?: boolean;
}

export type PaymentCategory = 'Registration Fee' | 'Course Fee' | 'Training Fee' | 'Examination Fee' | 'Certificate Fee';
export type PaymentMethod = 'Bank Transfer' | 'Cash' | 'POS / Card' | 'Online Payment';

export interface PaymentRecord {
  id: string;
  receiptNumber: string; // e.g., RCP-2026-0001
  studentId: string;
  courseId: string;
  category: PaymentCategory;
  amount: number;
  date: string; // YYYY-MM-DD
  method: PaymentMethod;
  reference: string;
  notes?: string;
  recordedBy: string;
  createdAt: string;
  isSample?: boolean;
}

export interface Exam {
  id: string;
  title: string;
  courseId: string;
  batch: string;
  date: string;
  maxScore: number;
  passMark: number;
  status: 'Scheduled' | 'Completed';
  assignedStudentIds: string[];
  isSample?: boolean;
}

export interface ExamResult {
  id: string;
  examId: string;
  studentId: string;
  courseId: string;
  caScore: number; // Continuous Assessment (out of 30 typically, or proportional)
  examScore: number; // Main Exam (out of 70)
  totalScore: number;
  percentage: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
  remark: string;
  recordedBy: string;
  updatedAt: string;
  isSample?: boolean;
}

export interface CertificateRecord {
  id: string;
  certificateNumber: string; // e.g., YKS-CERT-2026-0001
  studentId: string;
  courseId: string;
  studentName: string;
  courseTitle: string;
  grade?: string;
  completionDate: string;
  issuedDate: string;
  directorName: string;
  status: 'Valid' | 'Revoked';
  isSample?: boolean;
}

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  staffId?: string;
  assignedCourseIds?: string[];
  active: boolean;
  lastLogin?: string;
  photoUrl?: string;
}

export type NotificationType =
  | 'registration'
  | 'payment_success'
  | 'payment_outstanding'
  | 'exam'
  | 'attendance'
  | 'completion'
  | 'certificate';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  linkPage?: NavPage;
}

export interface ActivityLog {
  id: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityLabel: string;
  timestamp: string;
}

export interface InstitutionSettings {
  name: string;
  shortName: string;
  tagline: string;
  logoUrl: string;
  address: string;
  email: string;
  phone: string;
  website: string;
  directorName: string;
  directorTitle: string;
  currencySymbol: string;
  currentSession: string;
  academicSessions: string[];
  defaultTheme: 'light' | 'dark';
  registrationFeeDefault: number;
}

export interface AppDatabase {
  version: number;
  settings: InstitutionSettings;
  students: Student[];
  courses: Course[];
  batches: TrainingBatch[];
  staff: StaffMember[];
  attendance: AttendanceRecord[];
  payments: PaymentRecord[];
  exams: Exam[];
  results: ExamResult[];
  certificates: CertificateRecord[];
  users: UserAccount[];
  notifications: NotificationItem[];
  activityLogs: ActivityLog[];
  lastBackupAt?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}
