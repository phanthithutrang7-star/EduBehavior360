export type UserRole = 'ADMIN' | 'GVCN' | 'GVBM' | 'PARENT';

export type ViolationLevel = 1 | 2 | 3 | 4;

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

export type PositiveCategory =
  | 'Tiến bộ'
  | 'Tự giác'
  | 'Trách nhiệm'
  | 'Hợp tác'
  | 'Hỗ trợ bạn'
  | 'Khắc phục hậu quả'
  | 'Tích cực tham gia'
  | 'Thái độ tích cực'
  | 'Khác';

export const POSITIVE_CATEGORIES: PositiveCategory[] = [
  'Tiến bộ',
  'Tự giác',
  'Trách nhiệm',
  'Hợp tác',
  'Hỗ trợ bạn',
  'Khắc phục hậu quả',
  'Tích cực tham gia',
  'Thái độ tích cực',
  'Khác',
];

export const QUICK_LOCATIONS = [
  'Lớp học',
  'Hành lang',
  'Sân trường',
  'Nhà ăn',
  'Cổng trường',
  'Khu vực khác',
];

export interface UserAccount {
  id: string;
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  homeroomClassId?: string;
  subject?: string;
  studentIds?: string[];
  status: 'ACTIVE' | 'LOCKED';
  isDemo?: boolean;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface SemesterInfo {
  code: string;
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
  semesters: SemesterInfo[];
  isDemo?: boolean;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ClassRoom {
  id: string;
  code: string;
  name: string;
  grade: string;
  homeroomTeacherId: string;
  homeroomTeacherName: string;
  schoolYearId: string;
  status: 'ACTIVE' | 'ARCHIVED';
  isDemo?: boolean;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface Teacher {
  id: string;
  code: string;
  fullName: string;
  role: 'ADMIN' | 'GVCN' | 'GVBM';
  subject: string;
  homeroomClassId?: string;
  homeroomClassName?: string;
  userId?: string;
  email?: string;
  status: 'ACTIVE' | 'INACTIVE';
  isDemo?: boolean;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface Student {
  id: string;
  studentCode: string;
  fullName: string;
  classId: string;
  className: string;
  grade: string;
  homeroomTeacherId: string;
  homeroomTeacherName?: string;
  parentUserId: string;
  parentName?: string;
  studentEmail?: string;
  parentEmail?: string;
  parentPhone?: string;
  schoolYearId: string;
  status: 'ACTIVE' | 'TRANSFERRED' | 'INACTIVE';
  previousMonthScore: number;
  monthlyHistory?: { month: string; score: number }[];
  isDemo?: boolean;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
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
  /** -1 means Admin has not configured deduction points yet */
  points: number;
  guidance: string;
  notifyParent: boolean;
  repeatThreshold: number;
  repeatWindowDays: number;
  status: 'ACTIVE' | 'DISABLED';
  version: number;
  isDemo?: boolean;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface TimelineEvent {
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
  evidenceNote: string;
  note: string;
  reporterId: string;
  reporterName: string;
  status: ViolationStatus;
  isRepeat: boolean;
  repeatCount: number;
  verifiedBy?: string;
  adjustReason?: string;
  studentExplanation?: string;
  parentFeedback?: string;
  schoolYearId: string;
  semester: string;
  monthKey: string;
  timeline?: TimelineEvent[];
  isDemo?: boolean;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ScoreAdjustment {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  homeroomTeacherId: string;
  parentUserId: string;
  monthKey: string;
  delta: number;
  reason: string;
  isDemo?: boolean;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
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
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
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
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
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
  outcome: string;
  isDemo?: boolean;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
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
  result: string;
  isDemo?: boolean;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface PositiveRecord {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  homeroomTeacherId: string;
  parentUserId: string;
  category: PositiveCategory;
  content: string;
  occurredAt: string;
  recorderId: string;
  recorderName: string;
  evidenceNote: string;
  note: string;
  monthKey: string;
  isDemo?: boolean;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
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
  createdAt: string;
  createdBy: string;
}

export interface SystemSetting {
  id: string;
  monthlyBaseScore: number;
  goodThreshold: number;
  adjustThreshold: number;
  warningThreshold: number;
  repeatWindowDays: number;
  repeatThresholdCount: number;
  requireVerifyForSevereNotify: boolean;
  activeSchoolYearId: string;
  activeSemester: string;
  notificationTemplate: string;
  updatedAt?: string;
  updatedBy?: string;
}

export type PageRoute =
  | 'dashboard'
  | 'violations'
  | 'verification'
  | 'alerts'
  | 'positive'
  | 'students'
  | 'student-profile'
  | 'classes'
  | 'class-detail'
  | 'interventions'
  | 'commitments'
  | 'violation-codes'
  | 'scores'
  | 'notifications'
  | 'reports'
  | 'ai-assistant'
  | 'parent-portal'
  | 'teachers'
  | 'users'
  | 'school-years'
  | 'settings'
  | 'audit-logs';

export function clampText(value: string | undefined, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64);
  return cleaned.length > 0 ? cleaned : `id-${Date.now()}`;
}

export function getCurrentMonthKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getScoreTier(
  score: number,
  settings: Pick<SystemSetting, 'goodThreshold' | 'adjustThreshold' | 'warningThreshold'>,
): { label: string; tone: 'success' | 'info' | 'warning' | 'danger' } {
  if (score >= settings.goodThreshold) {
    return { label: 'Tốt', tone: 'success' };
  }
  if (score >= settings.adjustThreshold) {
    return { label: 'Cần điều chỉnh', tone: 'info' };
  }
  if (score >= settings.warningThreshold) {
    return { label: 'Cảnh báo', tone: 'warning' };
  }
  return { label: 'Đặc biệt cần quan tâm', tone: 'danger' };
}
