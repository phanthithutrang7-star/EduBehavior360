export type UserRole = 'ADMIN' | 'BGH' | 'GVCN' | 'GVBM' | 'PARENT';

export type EducationLevel = 'THCS' | 'THPT';

export type ViolationLevel = 1 | 2 | 3 | 4;

// Default base deduction per level (individual codes L01-L34 carry exact points from QĐ 67 proposal)
export const LEVEL_DEDUCTION_POINTS: Record<ViolationLevel, number> = {
  1: 2,
  2: 5,
  3: 10,
  4: 20,
};

export const LEVEL_RANGE_LABELS: Record<ViolationLevel, string> = {
  1: '-2 đến -3đ',
  2: '-5 đến -8đ',
  3: '-10 đến -15đ',
  4: '-20đ*',
};

export type StudentQuality = 'YEU_NUOC' | 'NHAN_AI' | 'CHAM_CHI' | 'TRUNG_THUC' | 'TRACH_NHIEM';

export interface StudentQualityMeta {
  key: StudentQuality;
  label: string;
  criteria: string;
  violationCodesSummary: string;
}

export const STUDENT_QUALITIES: StudentQualityMeta[] = [
  {
    key: 'YEU_NUOC',
    label: 'Yêu nước',
    criteria: 'Có ý thức giữ gìn tài sản, môi trường, thực hiện nội quy và trách nhiệm với tập thể',
    violationCodesSummary: 'L06, L11, L13, L22, L30',
  },
  {
    key: 'NHAN_AI',
    label: 'Nhân ái',
    criteria: 'Tôn trọng, yêu thương, giúp đỡ bạn bè; không xúc phạm, kỳ thị, cô lập người khác',
    violationCodesSummary: 'L01, L25, L29, L31',
  },
  {
    key: 'CHAM_CHI',
    label: 'Chăm chỉ',
    criteria: 'Có ý thức học tập, chuẩn bị bài, tham gia hoạt động và nỗ lực tiến bộ',
    violationCodesSummary: 'L07, L08, L09',
  },
  {
    key: 'TRUNG_THUC',
    label: 'Trung thực',
    criteria: 'Trung thực trong học tập, kiểm tra, thi cử; biết nhận lỗi và sửa lỗi',
    violationCodesSummary: 'L10, L18, L24, L26',
  },
  {
    key: 'TRACH_NHIEM',
    label: 'Trách nhiệm',
    criteria: 'Chấp hành nội quy, bảo đảm an toàn, giữ gìn tài sản và thực hiện trách nhiệm với bản thân, tập thể',
    violationCodesSummary: 'L02–L05, L12, L14–L17, L19–L23, L27, L28, L32–L34',
  },
];

export type MonthlyRankKey =
  | 'XUAT_SAC'
  | 'TOT'
  | 'KHA'
  | 'DAT'
  | 'CAN_CO_GANG'
  | 'CAN_THEO_DOI_DAC_BIET';

export interface MonthlyRankTier {
  key: MonthlyRankKey;
  label: string;
  rangeLabel: string;
  minScore: number;
  maxScore: number;
  guidance: string;
  tone: 'success' | 'info' | 'warning' | 'danger';
}

export const MONTHLY_RANK_TIERS: MonthlyRankTier[] = [
  {
    key: 'XUAT_SAC',
    label: 'Xuất sắc',
    rangeLabel: '95–100',
    minScore: 95,
    maxScore: 100,
    guidance: 'Gương mẫu, chấp hành tốt nội quy, tích cực và có đóng góp.',
    tone: 'success',
  },
  {
    key: 'TOT',
    label: 'Tốt',
    rangeLabel: '90–94',
    minScore: 90,
    maxScore: 94,
    guidance: 'Chấp hành tốt, có một vài vi phạm nhỏ.',
    tone: 'success',
  },
  {
    key: 'KHA',
    label: 'Khá',
    rangeLabel: '80–89',
    minScore: 80,
    maxScore: 89,
    guidance: 'Có vi phạm cần nhắc nhở, cần cải thiện một số mặt.',
    tone: 'info',
  },
  {
    key: 'DAT',
    label: 'Đạt',
    rangeLabel: '65–79',
    minScore: 65,
    maxScore: 79,
    guidance: 'Vi phạm nhiều lần hoặc có lỗi ảnh hưởng tập thể.',
    tone: 'warning',
  },
  {
    key: 'CAN_CO_GANG',
    label: 'Cần cố gắng',
    rangeLabel: '50–64',
    minScore: 50,
    maxScore: 64,
    guidance: 'Nề nếp chưa tốt; cần phối hợp giáo viên và phụ huynh.',
    tone: 'warning',
  },
  {
    key: 'CAN_THEO_DOI_DAC_BIET',
    label: 'Cần theo dõi đặc biệt',
    rangeLabel: 'Dưới 50',
    minScore: 0,
    maxScore: 49,
    guidance: 'Có nhiều vi phạm hoặc vi phạm nghiêm trọng; cần xem xét hỗ trợ/xử lý.',
    tone: 'danger',
  },
];

export type TT22Rating = 'TOT' | 'KHA' | 'DAT' | 'CHUA_DAT';

export interface TT22RatingMeta {
  key: TT22Rating;
  label: string;
  criteria: string;
  tone: 'success' | 'info' | 'warning' | 'danger';
}

export const TT22_RATINGS: TT22RatingMeta[] = [
  {
    key: 'TOT',
    label: 'Tốt',
    criteria: 'Đáp ứng tốt yêu cầu cần đạt về phẩm chất và có nhiều biểu hiện nổi bật.',
    tone: 'success',
  },
  {
    key: 'KHA',
    label: 'Khá',
    criteria: 'Đáp ứng yêu cầu cần đạt về phẩm chất, có biểu hiện nổi bật nhưng chưa đạt mức Tốt.',
    tone: 'info',
  },
  {
    key: 'DAT',
    label: 'Đạt',
    criteria: 'Đáp ứng yêu cầu cần đạt về phẩm chất.',
    tone: 'warning',
  },
  {
    key: 'CHUA_DAT',
    label: 'Chưa đạt',
    criteria: 'Chưa đáp ứng yêu cầu cần đạt về phẩm chất.',
    tone: 'danger',
  },
];

export interface StudentTT22Evaluation {
  id: string;
  studentId: string;
  monthKey: string;
  tt22Rating: TT22Rating;
  qualityLevels: Record<StudentQuality, TT22Rating>;
  teacherComment: string;
  studentSelfReview?: string;
  parentFeedbackSummary?: string;
  updatedAt: string;
  updatedBy: string;
}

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
  points: number; // Exact base deduction points per QĐ 67 proposal (2, 3, 5, 7, 8, 10, 15, 20)
  requiresOfficialHandling?: boolean; // Marked with (*) in QĐ 67: point deduction does not replace official disciplinary handling
  qualities?: StudentQuality[]; // Linked GDPT 2018 qualities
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
  basePoints?: number;
  repeatMultiplier?: number;
  pointsDeducted: number;
  requiresOfficialHandling?: boolean;
  qualities?: StudentQuality[];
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

export interface RepeatDeductionResult {
  points: number;
  basePoints: number;
  multiplier: number;
  ruleLabel: string;
  requiresParentEscalation: boolean;
}

/**
 * Mục V – Quy tắc tái phạm:
 * - Lần 1 trong tháng: 1x điểm trừ cơ bản
 * - Lần 2 cùng lỗi trong tháng: 1,5x điểm trừ cơ bản (làm tròn lên số nguyên)
 * - Lần 3 cùng lỗi trong tháng: 2x điểm trừ cơ bản
 * - Từ lần 4 trở lên: 2x điểm trừ cơ bản + GVCN phối hợp phụ huynh & xử lý theo QĐ 67
 */
export function calculateRepeatDeduction(
  basePoints: number,
  repeatCount: number,
): RepeatDeductionResult {
  const safeBase = Math.max(0, Math.round(basePoints));
  if (repeatCount <= 1) {
    return {
      points: safeBase,
      basePoints: safeBase,
      multiplier: 1,
      ruleLabel: 'Lần 1 trong tháng (1× cơ bản)',
      requiresParentEscalation: false,
    };
  }
  if (repeatCount === 2) {
    return {
      points: Math.ceil(safeBase * 1.5),
      basePoints: safeBase,
      multiplier: 1.5,
      ruleLabel: 'Lần 2 cùng lỗi trong tháng (1,5× làm tròn lên)',
      requiresParentEscalation: false,
    };
  }
  if (repeatCount === 3) {
    return {
      points: safeBase * 2,
      basePoints: safeBase,
      multiplier: 2,
      ruleLabel: 'Lần 3 cùng lỗi trong tháng (2× cơ bản)',
      requiresParentEscalation: true,
    };
  }
  return {
    points: safeBase * 2,
    basePoints: safeBase,
    multiplier: 2,
    ruleLabel: `Lần ${repeatCount} trong tháng (2× + phối hợp PHHS & xử lý theo QĐ 67)`,
    requiresParentEscalation: true,
  };
}

export interface MonthlyRankEvaluation extends MonthlyRankTier {
  rawKey: MonthlyRankKey;
  isCapped: boolean;
  capReason?: string;
}

/**
 * Mục II & Mục VII – Thang xếp loại 6 mức hàng tháng + Điều kiện giới hạn xếp loại
 */
export function evaluateMonthlyRank(
  score: number,
  opts?: {
    hasLevel3OrAbove?: boolean;
    hasOfficialHandlingViolation?: boolean;
    maxRepeatCount?: number;
  },
): MonthlyRankEvaluation {
  const safeScore = Math.max(0, Math.min(100, score));
  let baseTier: MonthlyRankTier = MONTHLY_RANK_TIERS[MONTHLY_RANK_TIERS.length - 1];
  if (safeScore >= 95) baseTier = MONTHLY_RANK_TIERS[0];
  else if (safeScore >= 90) baseTier = MONTHLY_RANK_TIERS[1];
  else if (safeScore >= 80) baseTier = MONTHLY_RANK_TIERS[2];
  else if (safeScore >= 65) baseTier = MONTHLY_RANK_TIERS[3];
  else if (safeScore >= 50) baseTier = MONTHLY_RANK_TIERS[4];

  const capNotes: string[] = [];
  let finalTier = baseTier;
  let isCapped = false;

  if (opts?.hasLevel3OrAbove && finalTier.key === 'XUAT_SAC') {
    finalTier = MONTHLY_RANK_TIERS[1]; // Cap to Tốt (không xếp Xuất sắc)
    isCapped = true;
    capNotes.push('Có vi phạm Mức độ 3–4 trong tháng: không xếp loại Xuất sắc (Mục VII).');
  }

  if (opts?.hasOfficialHandlingViolation) {
    capNotes.push('Có hành vi nghiêm trọng (*) theo QĐ 67: xem xét giới hạn xếp loại và biện pháp xử lý.');
  }

  if ((opts?.maxRepeatCount ?? 0) >= 4) {
    if (finalTier.key === 'XUAT_SAC') {
      finalTier = MONTHLY_RANK_TIERS[1];
      isCapped = true;
    }
    capNotes.push(`Tái phạm ${opts?.maxRepeatCount} lần cùng mã lỗi: xem xét giới hạn xếp loại dù tổng điểm cao.`);
  }

  return {
    ...finalTier,
    rawKey: baseTier.key,
    isCapped,
    capReason: capNotes.length > 0 ? capNotes.join(' ') : undefined,
  };
}

export function getScoreTier(
  score: number,
  _settings?: Pick<SystemSetting, 'goodThreshold' | 'adjustThreshold' | 'warningThreshold'>,
  opts?: {
    hasLevel3OrAbove?: boolean;
    hasOfficialHandlingViolation?: boolean;
    maxRepeatCount?: number;
  },
): MonthlyRankEvaluation {
  return evaluateMonthlyRank(score, opts);
}

export function sanitizeId(input: string): string {
  return input.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120) || `id-${Date.now()}`;
}

export function clampText(input: string | undefined, max: number): string {
  if (!input) return '';
  return input.trim().slice(0, max);
}
