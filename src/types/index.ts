export type UserRole = 'ADMIN' | 'BGH' | 'GVCN' | 'GVBM' | 'PARENT';
export type TeacherMode = 'GVCN' | 'GVBM';
export type LoginRoleGroup = 'BGH' | 'TEACHER' | 'ADMIN' | 'PARENT';

export type EducationLevel = 'THCS' | 'THPT';

export type ViolationLevel = 1 | 2 | 3 | 4;

// Default base deduction per group (codes VM01–VM47 carry exact point or min–max range from the unified catalog)
export const LEVEL_DEDUCTION_POINTS: Record<ViolationLevel, number> = {
  1: 2,
  2: 5,
  3: 15,
  4: 30,
};

export const LEVEL_RANGE_LABELS: Record<ViolationLevel, string> = {
  1: '-2đ/lần',
  2: '-5 đến -8đ',
  3: '-10 đến -20đ',
  4: '-20 đến -50đ',
};

export const VIOLATION_GROUP_META: Record<
  ViolationLevel,
  { name: string; rangeLabel: string; description: string }
> = {
  1: {
    name: 'Nhóm 1 – Vi phạm thông thường',
    rangeLabel: '2 điểm/lần',
    description:
      'Lỗi thông thường, không cố ý, xuất phát từ thói quen chưa phù hợp, chưa gây hậu quả nghiêm trọng; nhắc nhở và hướng dẫn điều chỉnh.',
  },
  2: {
    name: 'Nhóm 2 – Vi phạm cần can thiệp',
    rangeLabel: '5 điểm/lần (một số lỗi 5–8 điểm)',
    description:
      'Hành vi có khả năng gây ảnh hưởng xấu, cần yêu cầu dừng và điều chỉnh ngay; ghi nhận, thông báo GVCN khi cần.',
  },
  3: {
    name: 'Nhóm 3 – Vi phạm nghiêm trọng',
    rangeLabel: '10–20 điểm/lần',
    description:
      'Hành vi gây hậu quả hoặc ảnh hưởng xấu rõ rệt; xác minh, báo GVCN/BGH, phối hợp phụ huynh và yêu cầu khắc phục.',
  },
  4: {
    name: 'Nhóm 4 – Vi phạm đặc biệt nghiêm trọng',
    rangeLabel: '20–50 điểm/lần',
    description:
      'Hành vi đặc biệt nghiêm trọng, đe dọa an toàn, sức khỏe, danh dự, tài sản hoặc quyền lợi người khác; báo cáo ngay BGH và xử lý theo quy định.',
  },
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
    violationCodesSummary: 'VM08, VM09, VM36, VM44',
  },
  {
    key: 'NHAN_AI',
    label: 'Nhân ái',
    criteria: 'Tôn trọng, yêu thương, giúp đỡ bạn bè; không xúc phạm, kỳ thị, cô lập người khác',
    violationCodesSummary: 'VM05, VM11, VM20, VM33, VM34, VM37, VM38, VM43',
  },
  {
    key: 'CHAM_CHI',
    label: 'Chăm chỉ',
    criteria: 'Có ý thức học tập, chuẩn bị bài, tham gia hoạt động và nỗ lực tiến bộ',
    violationCodesSummary: 'VM01, VM02, VM10, VM17, VM18, VM25',
  },
  {
    key: 'TRUNG_THUC',
    label: 'Trung thực',
    criteria: 'Trung thực trong học tập, kiểm tra, thi cử; biết nhận lỗi và sửa lỗi',
    violationCodesSummary: 'VM30, VM31, VM32, VM39, VM40, VM45',
  },
  {
    key: 'TRACH_NHIEM',
    label: 'Trách nhiệm',
    criteria: 'Chấp hành nội quy, bảo đảm an toàn, giữ gìn tài sản và thực hiện trách nhiệm với bản thân, tập thể',
    violationCodesSummary: 'VM03, VM04, VM06, VM07, VM12–VM16, VM19, VM21–VM28, VM35, VM41, VM42, VM46, VM47',
  },
];

export type MonthlyRankKey = 'DUY_TRI' | 'NHAC_NHO' | 'CANH_BAO' | 'THEO_DOI_DAC_BIET';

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
    key: 'DUY_TRI',
    label: 'Duy trì, phát huy',
    rangeLabel: '90–100',
    minScore: 90,
    maxScore: 100,
    guidance: 'Ghi nhận, tuyên dương hành vi tích cực; tiếp tục duy trì nề nếp.',
    tone: 'success',
  },
  {
    key: 'NHAC_NHO',
    label: 'Nhắc nhở, cải thiện',
    rangeLabel: '80–89',
    minScore: 80,
    maxScore: 89,
    guidance: 'Thông báo mã lỗi; xác định mục tiêu cải thiện; theo dõi trong tuần tiếp theo.',
    tone: 'info',
  },
  {
    key: 'CANH_BAO',
    label: 'Cảnh báo, phối hợp',
    rangeLabel: '70–79',
    minScore: 70,
    maxScore: 79,
    guidance: 'Trao đổi riêng; học sinh tự nhận xét/cam kết; phối hợp phụ huynh; mục tiêu cải thiện theo tuần.',
    tone: 'warning',
  },
  {
    key: 'THEO_DOI_DAC_BIET',
    label: 'Theo dõi đặc biệt',
    rangeLabel: 'Dưới 70',
    minScore: 0,
    maxScore: 69,
    guidance: 'Báo bộ phận quản lý; lập kế hoạch hỗ trợ; phối hợp phụ huynh; theo dõi hằng tuần.',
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
  teacherRoles?: TeacherMode[];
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
  teacherRoles?: TeacherMode[];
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
  monthlyHistory?: MonthlyScoreEntry[];
  isDemo?: boolean;
}

export interface MonthlyScoreEntry {
  month: string; // YYYY-MM
  score: number; // 0..100
  deductedPoints?: number;
  violationCount?: number;
  rankLabel?: string;
  archivedAt?: string;
  resetType?: 'AUTO_MONTHLY' | 'MANUAL';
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
  points: number; // Default base deduction points (e.g., 2, 5, 10, 15, 30)
  minPoints?: number; // Lower bound for ranged codes (e.g., 5 for 5–8, 10 for 10–20, 20 for 20–50)
  maxPoints?: number; // Upper bound for ranged codes (e.g., 8 for 5–8, 20 for 10–20, 50 for 20–50)
  sourceRef?: string; // Source cross-reference (e.g., "Excel: L1; Word cũ: L08 (đi trễ)")
  requiresOfficialHandling?: boolean; // Nhóm 4 / nghiêm trọng: điểm văn minh không thay thế quy trình xử lý chính thức theo QĐ 67
  qualities?: StudentQuality[]; // Linked GDPT 2018 qualities
  guidance: string;
  notifyParent: boolean;
  repeatThreshold: number;
  repeatWindowDays: number;
  status: 'ACTIVE' | 'DISABLED';
  version: number;
  isDemo?: boolean;
}

export function formatViolationPointsRange(vc: Pick<ViolationCode, 'points' | 'minPoints' | 'maxPoints' | 'level'>): string {
  const base = vc.points >= 0 ? vc.points : LEVEL_DEDUCTION_POINTS[vc.level];
  const min = vc.minPoints ?? base;
  const max = vc.maxPoints ?? base;
  return min < max ? `-${min}–${max}đ` : `-${base}đ`;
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
  autoResetMonthlyEnabled?: boolean;
  lastAutoResetMonth?: string; // YYYY-MM
  lastResetAt?: string;
  lastResetType?: 'AUTO_MONTHLY' | 'MANUAL';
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

export function getCurrentMonthKey(date: Date = new Date()): string {
  // Always align monthly cycle with Vietnam timezone (UTC+7) so reset triggers at 00:00 on the 1st in Vietnam
  const vnTime = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return `${vnTime.getUTCFullYear()}-${String(vnTime.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function getPreviousMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) {
    return getCurrentMonthKey();
  }
  const prevY = m === 1 ? y - 1 : y;
  const prevM = m === 1 ? 12 : m - 1;
  return `${prevY}-${String(prevM).padStart(2, '0')}`;
}

export function getNextMonthlyResetDateLabel(monthKey: string = getCurrentMonthKey()): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) {
    return '01 tháng sau';
  }
  const nextY = m === 12 ? y + 1 : y;
  const nextM = m === 12 ? 1 : m + 1;
  return `01/${String(nextM).padStart(2, '0')}/${nextY}`;
}

export function formatMonthKeyVi(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  if (!yStr || !mStr) return monthKey;
  return `Tháng ${Number(mStr)}/${yStr}`;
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
 * Mục VI – Ngưỡng theo dõi và hỗ trợ điểm văn minh (4 mức quản lý nội bộ, không phải xếp loại rèn luyện)
 * - 90–100: Duy trì, phát huy
 * - 80–89: Nhắc nhở, cải thiện
 * - 70–79: Cảnh báo, phối hợp
 * - Dưới 70: Theo dõi đặc biệt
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
  let baseTier: MonthlyRankTier = MONTHLY_RANK_TIERS[3]; // Dưới 70: Theo dõi đặc biệt
  if (safeScore >= 90) baseTier = MONTHLY_RANK_TIERS[0]; // 90–100: Duy trì, phát huy
  else if (safeScore >= 80) baseTier = MONTHLY_RANK_TIERS[1]; // 80–89: Nhắc nhở, cải thiện
  else if (safeScore >= 70) baseTier = MONTHLY_RANK_TIERS[2]; // 70–79: Cảnh báo, phối hợp

  const capNotes: string[] = [];
  let isCapped = false;

  if (opts?.hasOfficialHandlingViolation) {
    isCapped = true;
    capNotes.push(
      'Có hành vi Nhóm 4 đặc biệt nghiêm trọng: điểm văn minh chỉ là công cụ theo dõi nội bộ, cần báo ngay BGH và xử lý theo QĐ 67/QĐ-PTFPT.',
    );
  } else if (opts?.hasLevel3OrAbove) {
    capNotes.push(
      'Có vi phạm Nhóm 3 nghiêm trọng trong tháng: cần xác minh, báo GVCN/BGH, phối hợp phụ huynh và yêu cầu khắc phục.',
    );
  }

  if ((opts?.maxRepeatCount ?? 0) >= 4) {
    isCapped = true;
    capNotes.push(
      `Tái phạm ${opts?.maxRepeatCount} lần cùng mã lỗi trong tháng: GVCN phối hợp phụ huynh và xem xét biện pháp giáo dục/xử lý; không chỉ xử lý bằng điểm.`,
    );
  }

  return {
    ...baseTier,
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
