export type UserRole = 'ADMIN' | 'BGH' | 'GVCN' | 'GVBM' | 'PARENT';

export type EducationLevel = 'THCS' | 'THPT';

export type ViolationLevel = 1 | 2 | 3 | 4;

export const LEVEL_DEDUCTION_POINTS: Record<ViolationLevel, number> = {
  1: 2,
  2: 5,
  3: 7,
  4: 10,
};

export function getEducationLevelFromGrade(gradeNumber: number): EducationLevel {
  return gradeNumber <= 9 ? 'THCS' : 'THPT';
}

export type ViolationStatus =
  | 'PENDING_VERIFICATION'
  | 'VERIFIED'
  | 'ADJUSTED'
  | 'EXPLANATION_REQUESTED'
  | 'CANCELLED';

export type AlertSeverity = 'INFO' | 'WARNING' | 'HIGH' | 'CRITICAL';
export type AlertStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

export type NotificationStatus = 'PENDING' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';

export type InterventionCategory = 'REMINDER' | 'PARENT_MEETING' | 'SUPPORT_PLAN';
export type InterventionStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'NEEDS_REVIEW';

export type CommitmentStatus = 'ACTIVE' | 'COMPLETED' | 'OVERDUE' | 'REVIEWED';

export type PageRoute =
  | 'dashboard'
  | 'violations'
  | 'verification'
  | 'students'
  | 'student-profile'
  | 'classes'
  | 'class-detail'
  | 'teachers'
  | 'users'
  | 'school-years'
  | 'violation-codes'
  | 'scores'
  | 'alerts'
  | 'notifications'
  | 'interventions'
  | 'commitments'
  | 'reports'
  | 'ai-assistant'
  | 'audit-logs'
  | 'settings'
  | 'parent-portal';

export interface UserAccount {
  id: string;
  uid: string;
  username?: string;
  displayName: string;
  email: string;
  role: UserRole;
  homeroomClassId?: string;
  assignedClassIds?: string[];
  subject?: string;
  studentIds?: string[];
  status: 'ACTIVE' | 'LOCKED';
  mustChangePassword?: boolean;
  passwordResetAt?: string;
  isDemo?: boolean;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface SemesterConfig {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: 'ACTIVE' | 'ARCHIVED' | 'UPCOMING';
}

export interface SchoolYear {
  id: string;
  code: string;
  name: string;
  startDate: string;
  endDate: string;
  status: 'ACTIVE' | 'ARCHIVED' | 'UPCOMING';
  semesters: SemesterConfig[];
  isDemo?: boolean;
  createdAt?: string;
  createdBy?: string;
}

export interface ClassRoom {
  id: string;
  code: string;
  name: string;
  grade: string;
  gradeNumber: number;
  educationLevel: EducationLevel;
  homeroomTeacherId: string;
  homeroomTeacherName: string;
  schoolYearId: string;
  status: 'ACTIVE' | 'ARCHIVED';
  isDemo?: boolean;
}

export interface Teacher {
  id: string;
  code: string;
  fullName: string;
  role: 'ADMIN' | 'BGH' | 'GVCN' | 'GVBM';
  subject: string;
  homeroomClassId?: string;
  homeroomClassName?: string;
  assignedClassIds?: string[];
  userId?: string;
  email?: string;
  status: 'ACTIVE' | 'INACTIVE';
  isDemo?: boolean;
}

export interface Student {
  id: string;
  studentCode: string;
  fullName: string;
  classId: string;
  className: string;
  grade: string;
  gradeNumber: number;
  educationLevel: EducationLevel;
  homeroomTeacherId: string;
  homeroomTeacherName?: string;
  parentUserId: string;
  parentName?: string;
  parentEmail?: string;
  parentPhone?: string;
  studentEmail?: string;
  schoolYearId: string;
  status: 'ACTIVE' | 'TRANSFERRED' | 'INACTIVE';
  previousMonthScore: number;
  monthlyHistory?: { month: string; score: number }[];
  isDemo?: boolean;
}

export interface ViolationCode {
  id: string;
  code: string;
  level: ViolationLevel;
  groupCode: string;
  groupName: string;
  nameVi: string;
  nameEn: string;
  description: string;
  example: string;
  points: number; // Fixed default: L1=2, L2=5, L3=7, L4=10
  guidance: string;
  notifyParent: boolean;
  repeatThreshold: number;
  repeatWindowDays: number;
  status: 'ACTIVE' | 'DISABLED';
  version: number;
  isDemo?: boolean;
}

export interface ViolationTimelineEvent {
  at: string;
  actor: string;
  label: string;
  detail?: string;
}

export interface ViolationRecord {
  id: string;
  recordCode: string;
  studentId: string;
  studentCode: string;
  studentName: string;
  classId: string;
  className: string;
  grade: string;
  gradeNumber?: number;
  educationLevel?: EducationLevel;
  homeroomTeacherId: string;
  parentUserId: string;
  violationCodeId: string;
  violationCode: string;
  violationNameVi: string;
  violationNameEn: string;
  level: ViolationLevel;
  groupName: string;
  pointsDeducted: number;
  occurredAt: string;
  location: string;
  description: string;
  evidenceNote?: string;
  note?: string;
  reporterId: string;
  reporterName: string;
  reporterSubject?: string;
  parentMessageSent?: string;
  status: ViolationStatus;
  isRepeat: boolean;
  repeatCount: number;
  verifiedBy?: string;
  adjustReason?: string;
  studentExplanation?: string;
  parentFeedback?: string;
  schoolYearId: string;
  semester: string;
  monthKey: string; // YYYY-MM
  timeline?: ViolationTimelineEvent[];
  isDemo?: boolean;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
}

export interface AlertItem {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  homeroomTeacherId: string;
  parentUserId: string;
  type: string;
  severity: AlertSeverity;
  reason: string;
  suggestedAction: string;
  assigneeName: string;
  status: AlertStatus;
  isDemo?: boolean;
  createdAt?: string;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  recipientRole: UserRole;
  recipientName: string;
  studentId?: string;
  studentName?: string;
  classId?: string;
  title: string;
  body: string;
  coordinationNote?: string;
  status: NotificationStatus;
  parentAcknowledged?: boolean;
  parentReply?: string;
  isDemo?: boolean;
  createdAt?: string;
}

export interface InterventionItem {
  id: string;
  category: InterventionCategory;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  homeroomTeacherId: string;
  parentUserId: string;
  title: string;
  issue: string;
  goal: string;
  actions: string;
  channel?: string;
  parentOpinion?: string;
  ownerName: string;
  startDate: string;
  dueDate: string;
  progress: number;
  status: InterventionStatus;
  outcome?: string;
  isDemo?: boolean;
}

export interface CommitmentItem {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  homeroomTeacherId: string;
  parentUserId: string;
  content: string;
  createdDate: string;
  dueDate: string;
  participants: string;
  parentConfirmed: boolean;
  parentComment?: string;
  status: CommitmentStatus;
  result?: string;
  isDemo?: boolean;
}

export interface AuditLogItem {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  objectType: string;
  objectId: string;
  objectLabel?: string;
  beforeSummary?: string;
  afterSummary?: string;
  reason?: string;
  isDemo?: boolean;
  createdAt?: string;
  createdBy?: string;
}

export interface SystemSetting {
  id: string;
  monthlyBaseScore: number; // Always 100
  goodThreshold: number;
  adjustThreshold: number;
  warningThreshold: number;
  repeatWindowDays: number;
  repeatThresholdCount: number;
  requireVerifyForSevereNotify: boolean;
  activeSchoolYearId: string;
  activeSemester: string;
  notificationTemplate: string;
}

export const QUICK_LOCATIONS = [
  'Lớp học',
  'Hành lang',
  'Sân trường',
  'Nhà ăn',
  'Phòng chức năng',
  'Hoạt động ngoại khóa',
];

export const PARENT_TEMPLATE_VARIABLES = [
  { key: '{studentName}', label: 'Tên học sinh' },
  { key: '{className}', label: 'Lớp' },
  { key: '{violationCode}', label: 'Mã lỗi' },
  { key: '{violationName}', label: 'Tên lỗi vi phạm' },
  { key: '{level}', label: 'Cấp độ (1–4)' },
  { key: '{points}', label: 'Điểm trừ' },
  { key: '{repeatCount}', label: 'Số lần vi phạm trong tháng' },
  { key: '{remainingScore}', label: 'Điểm văn minh còn lại' },
  { key: '{teacherName}', label: 'Giáo viên ghi nhận' },
  { key: '{subject}', label: 'Môn học' },
  { key: '{time}', label: 'Thời gian' },
];

export function renderParentMessageTemplate(
  template: string,
  vars: {
    studentName: string;
    className: string;
    violationCode: string;
    violationName: string;
    level: number;
    points: number;
    repeatCount: number;
    remainingScore: number;
    teacherName: string;
    subject: string;
    time: string;
  },
): string {
  return template
    .replaceAll('{studentName}', vars.studentName)
    .replaceAll('{className}', vars.className)
    .replaceAll('{violationCode}', vars.violationCode)
    .replaceAll('{violationName}', vars.violationName)
    .replaceAll('{level}', String(vars.level))
    .replaceAll('{points}', String(vars.points))
    .replaceAll('{repeatCount}', String(vars.repeatCount))
    .replaceAll('{remainingScore}', String(vars.remainingScore))
    .replaceAll('{teacherName}', vars.teacherName)
    .replaceAll('{subject}', vars.subject || 'Giáo dục')
    .replaceAll('{time}', vars.time);
}

export function getCurrentMonthKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getWeekOfMonth(isoDate: string): number {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return 1;
  return Math.min(4, Math.max(1, Math.ceil(d.getDate() / 7)));
}

export function getScoreTier(
  score: number,
  settings: Pick<SystemSetting, 'goodThreshold' | 'adjustThreshold' | 'warningThreshold'>,
): { label: string; tone: 'success' | 'info' | 'warning' | 'danger' } {
  if (score >= settings.goodThreshold) return { label: 'Văn minh tốt', tone: 'success' };
  if (score >= settings.adjustThreshold) return { label: 'Cần nhắc nhở', tone: 'info' };
  if (score >= settings.warningThreshold) return { label: 'Cảnh báo', tone: 'warning' };
  return { label: 'Cần phối hợp gấp', tone: 'danger' };
}

export function sanitizeId(input: string): string {
  return input.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120) || `id-${Date.now()}`;
}

export function clampText(input: string | undefined, max: number): string {
  if (!input) return '';
  return input.trim().slice(0, max);
}
