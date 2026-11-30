import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  loginWithGoogle,
  logoutFirebase,
  OperationType,
  testConnection,
} from '../firebase';
import {
  AlertItem,
  AuditLogItem,
  ClassRoom,
  CommitmentItem,
  InterventionItem,
  LEVEL_DEDUCTION_POINTS,
  LoginRoleGroup,
  MonthlyRankEvaluation,
  NotificationItem,
  PageRoute,
  SchoolYear,
  Student,
  StudentQuality,
  StudentTT22Evaluation,
  SystemSetting,
  Teacher,
  TeacherMode,
  UserAccount,
  UserRole,
  ViolationCode,
  ViolationRecord,
  calculateRepeatDeduction,
  clampText,
  evaluateMonthlyRank,
  getCurrentMonthKey,
  getEducationLevelFromGrade,
  renderParentMessageTemplate,
  sanitizeId,
} from '../types';
import {
  DEFAULT_SYSTEM_SETTINGS,
  DEMO_ALERTS,
  DEMO_AUDIT_LOGS,
  DEMO_CLASSES,
  DEMO_COMMITMENTS,
  DEMO_INTERVENTIONS,
  DEMO_NOTIFICATIONS,
  DEMO_SCHOOL_YEARS,
  DEMO_STUDENTS,
  DEMO_TEACHERS,
  DEMO_USERS,
  DEMO_VIOLATION_CODES,
  DEMO_VIOLATION_RECORDS,
} from '../data/demoSeed';
import { ToastItem, ToastStack } from '../components/ui/Primitives';

export interface ActiveUser {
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
  mustChangePassword?: boolean;
  isFirebaseAuth: boolean;
  isDemoSession: boolean;
}

export interface StudentMetrics {
  student: Student;
  currentScore: number;
  scoreDelta: number;
  deductedThisMonth: number;
  violationCountMonth: number;
  repeatCountMonth: number;
  openAlertsCount: number;
  hasLevel3OrAbove: boolean;
  hasOfficialHandlingViolation: boolean;
  maxRepeatCount: number;
  monthlyRank: MonthlyRankEvaluation;
  qualityViolationCounts: Record<StudentQuality, number>;
  needsAttention: boolean;
  attentionReason: string;
}

interface AppContextValue {
  // Auth & Navigation
  authReady: boolean;
  authToken: string | null;
  adminClaimed: boolean;
  hasEnvTeacherPassword: boolean;
  isPersistentStorage: boolean;
  refreshBootstrapStatus: () => Promise<void>;
  firebaseUser: FirebaseUser | null;
  activeUser: ActiveUser | null;
  needsWorkspaceChoice: boolean;
  switchTeacherWorkspace: (mode: TeacherMode) => void;
  openWorkspaceChooser: () => void;
  isFirestoreSynced: boolean;
  firestoreConnected: boolean;
  isLoadingData: boolean;
  currentPage: PageRoute;
  selectedStudentId: string | null;
  selectedClassId: string | null;
  selectedViolationId: string | null;
  quickEntryOpen: boolean;
  globalSearch: string;
  setGlobalSearch: (v: string) => void;
  navigate: (page: PageRoute, opts?: { studentId?: string; classId?: string }) => void;
  setSelectedViolationId: (id: string | null) => void;
  setQuickEntryOpen: (open: boolean) => void;
  bootstrapAdmin: (payload: {
    username: string;
    displayName: string;
    email?: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  loginWithCredentials: (
    role: LoginRoleGroup | UserRole,
    username: string,
    password: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  refreshServerUsers: () => Promise<void>;
  signOutAll: () => Promise<void>;
  seedDemoDataToFirestore: () => Promise<void>;

  // Data Collections
  users: UserAccount[];
  schoolYears: SchoolYear[];
  classes: ClassRoom[];
  teachers: Teacher[];
  students: Student[];
  violationCodes: ViolationCode[];
  violationRecords: ViolationRecord[];
  alerts: AlertItem[];
  notifications: NotificationItem[];
  interventions: InterventionItem[];
  commitments: CommitmentItem[];
  auditLogs: AuditLogItem[];
  settings: SystemSetting;
  tt22Evaluations: Record<string, StudentTT22Evaluation>;

  // Derived RBAC-filtered data
  visibleStudents: Student[];
  visibleClasses: ClassRoom[];
  visibleViolations: ViolationRecord[];
  visibleAlerts: AlertItem[];
  visibleInterventions: InterventionItem[];
  visibleCommitments: CommitmentItem[];
  visibleNotifications: NotificationItem[];
  studentMetricsMap: Record<string, StudentMetrics>;
  unreadNotificationsCount: number;

  // Helpers
  getMonthlyCodeCount: (studentId: string, violationCodeId: string, monthKey?: string) => number;
  checkDuplicateViolations: (
    studentIds: string[],
    violationCodeId: string,
    occurredAt: string,
  ) => { studentId: string; studentName: string; existingAt: string; recordCode: string }[];

  // Mutations
  addToast: (type: ToastItem['type'], message: string) => void;
  createViolationRecords: (payload: {
    studentIds: string[];
    violationCodeId: string;
    customBasePoints?: number;
    occurredAt: string;
    location: string;
    description?: string;
    evidenceNote?: string;
    note?: string;
    parentMessageOverride?: string;
    sendParentNotification?: boolean;
    allowDuplicate?: boolean;
  }) => Promise<{ created: number; skippedDuplicates: number }>;
  updateViolationStatus: (
    recordId: string,
    status: ViolationRecord['status'],
    reason: string,
    extra?: { pointsDeducted?: number; note?: string },
  ) => Promise<void>;
  addViolationFeedback: (
    recordId: string,
    fields: { studentExplanation?: string; parentFeedback?: string },
  ) => Promise<void>;
  saveStudent: (student: Omit<Student, 'id'> & { id?: string }) => Promise<void>;
  bulkImportStudents: (rows: Omit<Student, 'id'>[]) => Promise<number>;
  deleteStudent: (studentId: string) => Promise<void>;
  saveClassRoom: (cls: Omit<ClassRoom, 'id'> & { id?: string }) => Promise<void>;
  saveTeacher: (
    tch: Omit<Teacher, 'id'> & { id?: string },
    accountOptions?: {
      autoProvisionAccount?: boolean;
      initialPassword?: string;
    },
  ) => Promise<{
    ok: boolean;
    error?: string;
    createdUsername?: string;
    syncedAccount?: boolean;
  }>;
  saveUserAccount: (
    usr: Omit<UserAccount, 'id'> & { id?: string; initialPassword?: string },
  ) => Promise<{ ok: boolean; error?: string }>;
  resetUserPassword: (
    userId: string,
    newTemporaryPassword: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  completeFirstLoginPasswordChange: (newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  saveSchoolYear: (sy: Omit<SchoolYear, 'id'> & { id?: string }) => Promise<void>;
  saveViolationCode: (vc: Omit<ViolationCode, 'id'> & { id?: string }) => Promise<void>;
  bulkImportViolationCodes: (rows: Omit<ViolationCode, 'id'>[]) => Promise<number>;
  resetMonthlyScores: (reason: string, targetMonthKey?: string) => Promise<void>;
  updateAlertStatus: (alertId: string, status: AlertItem['status'], note?: string) => Promise<void>;
  saveIntervention: (item: Omit<InterventionItem, 'id'> & { id?: string }) => Promise<void>;
  saveCommitment: (item: Omit<CommitmentItem, 'id'> & { id?: string }) => Promise<void>;
  confirmCommitmentByParent: (commitId: string, comment: string) => Promise<void>;
  createNotification: (item: Omit<NotificationItem, 'id'>) => Promise<void>;
  markNotificationRead: (notifId: string, parentReply?: string) => Promise<void>;
  updateSystemSettings: (next: Partial<SystemSetting>, reason: string) => Promise<void>;
  saveTT22Evaluation: (
    payload: Omit<StudentTT22Evaluation, 'id' | 'updatedAt' | 'updatedBy'>,
  ) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function normalizeTs(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  return sanitizeId(`${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
}

const ROLE_DISPLAY_NAMES: Record<UserRole, string> = {
  ADMIN: 'Quản trị viên (Admin)',
  BGH: 'Ban Giám Hiệu (BGH)',
  GVCN: 'Giáo viên Chủ nhiệm',
  GVBM: 'Giáo viên Bộ môn',
  PARENT: 'Phụ huynh',
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [adminClaimed, setAdminClaimed] = useState(false);
  const [hasEnvTeacherPassword, setHasEnvTeacherPassword] = useState(false);
  const [isPersistentStorage, setIsPersistentStorage] = useState(true);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [activeUser, setActiveUser] = useState<ActiveUser | null>(null);
  const [needsWorkspaceChoice, setNeedsWorkspaceChoice] = useState(false);
  const [firestoreConnected, setFirestoreConnected] = useState(true);
  const [isFirestoreSynced, setIsFirestoreSynced] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [datastoreReady, setDatastoreReady] = useState(false);
  const datastoreInitPromiseRef = useRef<Promise<void> | null>(null);
  const ephemeralWarnedRef = useRef(false);

  const [currentPage, setCurrentPage] = useState<PageRoute>('dashboard');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [selectedViolationId, setSelectedViolationId] = useState<string | null>(null);
  const [quickEntryOpen, setQuickEntryOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [users, setUsers] = useState<UserAccount[]>([]);
  const [schoolYears, setSchoolYears] = useState<SchoolYear[]>(DEMO_SCHOOL_YEARS);
  const [classes, setClasses] = useState<ClassRoom[]>(DEMO_CLASSES);
  const [teachers, setTeachers] = useState<Teacher[]>(DEMO_TEACHERS);
  const [students, setStudents] = useState<Student[]>(DEMO_STUDENTS);
  const [violationCodes, setViolationCodes] = useState<ViolationCode[]>(DEMO_VIOLATION_CODES);
  const [violationRecords, setViolationRecords] = useState<ViolationRecord[]>(DEMO_VIOLATION_RECORDS);
  const [alerts, setAlerts] = useState<AlertItem[]>(DEMO_ALERTS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(DEMO_NOTIFICATIONS);
  const [interventions, setInterventions] = useState<InterventionItem[]>(DEMO_INTERVENTIONS);
  const [commitments, setCommitments] = useState<CommitmentItem[]>(DEMO_COMMITMENTS);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(DEMO_AUDIT_LOGS);
  const [settings, setSettings] = useState<SystemSetting>(DEFAULT_SYSTEM_SETTINGS);
  const [tt22Evaluations, setTt22Evaluations] = useState<Record<string, StudentTT22Evaluation>>({});

  const LOCAL_BACKUP_KEY = 'edubehavior360_datastore_backup_v2';

  interface DatastorePayload {
    schoolYears: SchoolYear[];
    classes: ClassRoom[];
    teachers: Teacher[];
    students: Student[];
    violationCodes: ViolationCode[];
    violationRecords: ViolationRecord[];
    alerts: AlertItem[];
    notifications: NotificationItem[];
    interventions: InterventionItem[];
    commitments: CommitmentItem[];
    auditLogs: AuditLogItem[];
    settings: SystemSetting | null;
    tt22Evaluations: Record<string, StudentTT22Evaluation>;
    savedByAdmin?: boolean;
    savedAt?: string;
  }

  const readLocalDatastoreBackup = (): DatastorePayload | null => {
    try {
      const raw = window.localStorage.getItem(LOCAL_BACKUP_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<DatastorePayload>;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.students)) return null;
      return {
        schoolYears: Array.isArray(parsed.schoolYears) ? parsed.schoolYears : DEMO_SCHOOL_YEARS,
        classes: Array.isArray(parsed.classes) ? parsed.classes : DEMO_CLASSES,
        teachers: Array.isArray(parsed.teachers) ? parsed.teachers : DEMO_TEACHERS,
        students: parsed.students,
        violationCodes:
          Array.isArray(parsed.violationCodes) && parsed.violationCodes.length > 0
            ? parsed.violationCodes
            : DEMO_VIOLATION_CODES,
        violationRecords: Array.isArray(parsed.violationRecords) ? parsed.violationRecords : [],
        alerts: Array.isArray(parsed.alerts) ? parsed.alerts : [],
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
        interventions: Array.isArray(parsed.interventions) ? parsed.interventions : [],
        commitments: Array.isArray(parsed.commitments) ? parsed.commitments : [],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        settings: parsed.settings ? { ...DEFAULT_SYSTEM_SETTINGS, ...parsed.settings } : DEFAULT_SYSTEM_SETTINGS,
        tt22Evaluations: parsed.tt22Evaluations && typeof parsed.tt22Evaluations === 'object' ? parsed.tt22Evaluations : {},
        savedByAdmin: Boolean(parsed.savedByAdmin),
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : undefined,
      };
    } catch {
      return null;
    }
  };

  const writeLocalDatastoreBackup = (payload: DatastorePayload) => {
    try {
      window.localStorage.setItem(LOCAL_BACKUP_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors in restricted browser modes
    }
  };

  const applyDatastorePayload = (data: Partial<DatastorePayload>) => {
    if (Array.isArray(data.schoolYears)) setSchoolYears(data.schoolYears);
    if (Array.isArray(data.classes)) setClasses(data.classes);
    if (Array.isArray(data.teachers)) setTeachers(data.teachers);
    if (Array.isArray(data.students)) setStudents(data.students);
    if (Array.isArray(data.violationCodes) && data.violationCodes.length > 0) {
      setViolationCodes(data.violationCodes);
    }
    if (Array.isArray(data.violationRecords)) setViolationRecords(data.violationRecords);
    if (Array.isArray(data.alerts)) setAlerts(data.alerts);
    if (Array.isArray(data.notifications)) setNotifications(data.notifications);
    if (Array.isArray(data.interventions)) setInterventions(data.interventions);
    if (Array.isArray(data.commitments)) setCommitments(data.commitments);
    if (Array.isArray(data.auditLogs)) setAuditLogs(data.auditLogs);
    if (data.settings && typeof data.settings === 'object') {
      setSettings({ ...DEFAULT_SYSTEM_SETTINGS, ...data.settings, id: 'default' });
    }
    if (data.tt22Evaluations && typeof data.tt22Evaluations === 'object') {
      setTt22Evaluations(data.tt22Evaluations);
    }
  };

  const loadServerDatastore = async (token: string, role: UserRole) => {
    setIsLoadingData(true);
    try {
      const res = await fetch('/api/data/state', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const stateJson = await parseJsonSafe<{
        initialized?: boolean;
        version?: number;
        isPersistentStorage?: boolean;
        autoRolledOver?: boolean;
        archivedMonths?: string[];
        data?: Partial<DatastorePayload> | null;
      }>(res);

      const serverPersistent =
        typeof stateJson?.isPersistentStorage === 'boolean'
          ? stateJson.isPersistentStorage
          : isPersistentStorage;
      if (typeof stateJson?.isPersistentStorage === 'boolean') {
        setIsPersistentStorage(stateJson.isPersistentStorage);
      }

      if (role === 'ADMIN' && !serverPersistent && !ephemeralWarnedRef.current) {
        ephemeralWarnedRef.current = true;
        addToast(
          'error',
          'Vercel chưa kết nối Cơ sở dữ liệu (Storage). Hãy vào Vercel → Storage → kết nối Upstash Redis hoặc Neon Postgres rồi Redeploy để dữ liệu lưu vĩnh viễn.',
        );
      }

      const localBackup = role === 'ADMIN' ? readLocalDatastoreBackup() : null;
      const shouldRestoreAdminBackupOverColdDemo =
        Boolean(
          res.ok &&
            role === 'ADMIN' &&
            !serverPersistent &&
            stateJson?.initialized &&
            stateJson.version === 1 &&
            localBackup?.savedByAdmin,
        );

      if (res.ok && stateJson?.initialized && stateJson.data && !shouldRestoreAdminBackupOverColdDemo) {
        applyDatastorePayload(stateJson.data);
        setDatastoreReady(true);
        if (stateJson.autoRolledOver && Array.isArray(stateJson.archivedMonths) && stateJson.archivedMonths.length > 0) {
          addToast(
            'success',
            `Đã tự động chốt lưu điểm tháng ${stateJson.archivedMonths.join(', ')} và đặt lại toàn bộ học sinh về 100 điểm đầu tháng mới!`,
          );
        }
        return;
      }

      if (
        res.ok &&
        stateJson &&
        ((!stateJson.initialized && role !== 'PARENT') || shouldRestoreAdminBackupOverColdDemo)
      ) {
        const seedPayload: DatastorePayload = localBackup ?? {
          schoolYears: DEMO_SCHOOL_YEARS,
          classes: DEMO_CLASSES,
          teachers: DEMO_TEACHERS,
          students: DEMO_STUDENTS,
          violationCodes: DEMO_VIOLATION_CODES,
          violationRecords: DEMO_VIOLATION_RECORDS,
          alerts: DEMO_ALERTS,
          notifications: DEMO_NOTIFICATIONS,
          interventions: DEMO_INTERVENTIONS,
          commitments: DEMO_COMMITMENTS,
          auditLogs: DEMO_AUDIT_LOGS,
          settings: DEFAULT_SYSTEM_SETTINGS,
          tt22Evaluations: {},
        };

        const seedRes = await fetch('/api/data/bootstrap-seed', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            forceRestore: shouldRestoreAdminBackupOverColdDemo,
            data: seedPayload,
          }),
        });
        const seededJson = await parseJsonSafe<{ data?: Partial<DatastorePayload> }>(seedRes);
        if (seedRes.ok && seededJson?.data) {
          applyDatastorePayload(seededJson.data);
        } else {
          applyDatastorePayload(seedPayload);
        }
        setDatastoreReady(true);
      }
    } catch (err) {
      console.warn('Could not load server datastore:', err);
      if (role !== 'PARENT') {
        const fallback = readLocalDatastoreBackup();
        if (fallback) applyDatastorePayload(fallback);
      }
      setDatastoreReady(true);
    } finally {
      setIsLoadingData(false);
    }
  };

  // Keep Admin's browser disaster-recovery snapshot synced (strictly non-secret app collections, never tokens/passwords)
  useEffect(() => {
    if (!datastoreReady || !activeUser || activeUser.role !== 'ADMIN') return;
    writeLocalDatastoreBackup({
      schoolYears,
      classes,
      teachers,
      students,
      violationCodes,
      violationRecords,
      alerts,
      notifications,
      interventions,
      commitments,
      auditLogs,
      settings,
      tt22Evaluations,
      savedByAdmin: true,
      savedAt: new Date().toISOString(),
    });
  }, [
    datastoreReady,
    activeUser?.role,
    schoolYears,
    classes,
    teachers,
    students,
    violationCodes,
    violationRecords,
    alerts,
    notifications,
    interventions,
    commitments,
    auditLogs,
    settings,
    tt22Evaluations,
  ]);

  const addToast = (type: ToastItem['type'], message: string) => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  };

  const parseJsonSafe = async <T,>(res: Response): Promise<T | null> => {
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return null;
    try {
      return (await res.json()) as T;
    } catch {
      return null;
    }
  };

  const refreshBootstrapStatus = async () => {
    try {
      const res = await fetch('/api/auth/bootstrap-status', { cache: 'no-store' });
      const data = await parseJsonSafe<{
        adminClaimed?: boolean;
        hasEnvTeacherPassword?: boolean;
        isPersistentStorage?: boolean;
      }>(res);
      if (data) {
        setAdminClaimed(Boolean(data.adminClaimed));
        setHasEnvTeacherPassword(Boolean(data.hasEnvTeacherPassword));
        if (typeof data.isPersistentStorage === 'boolean') {
          setIsPersistentStorage(data.isPersistentStorage);
        }
      }
    } catch {
      // Keep last known status on transient network hiccup
    }
  };

  useEffect(() => {
    testConnection().then((ok) => setFirestoreConnected(ok));
    refreshBootstrapStatus().finally(() => {
      setAuthReady(true);
    });
  }, []);

  // Load server-managed accounts list whenever an Admin signs in
  const refreshServerUsers = async (tokenOverride?: string | null) => {
    const tok = tokenOverride ?? authToken;
    if (!tok) return;
    try {
      const res = await fetch('/api/auth/users', {
        headers: { Authorization: `Bearer ${tok}` },
      });
      if (!res.ok) return;
      const data = await parseJsonSafe<{ users?: UserAccount[] }>(res);
      if (Array.isArray(data?.users)) {
        setUsers(data.users);
      }
    } catch (err) {
      console.warn('Could not fetch server users:', err);
    }
  };

  // Auth listener (kept passive for optional Firebase state sync)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setAuthReady(true);
        setIsFirestoreSynced(false);
        return;
      }

      const isBootstrap =
        fbUser.emailVerified && fbUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

      let resolvedRole: UserRole = isBootstrap ? 'ADMIN' : 'PARENT';
      let homeroomClassId: string | undefined;
      let assignedClassIds: string[] | undefined;
      let subject: string | undefined;
      let studentIds: string[] | undefined;
      let mustChangePassword = false;

      try {
        const userSnap = await getDoc(doc(db, 'users', fbUser.uid));
        if (userSnap.exists()) {
          const data = userSnap.data();
          resolvedRole = (data.role as UserRole) || resolvedRole;
          homeroomClassId = data.homeroomClassId;
          assignedClassIds = data.assignedClassIds;
          subject = data.subject;
          studentIds = data.studentIds;
          mustChangePassword = Boolean(data.mustChangePassword);
        } else {
          await setDoc(doc(db, 'users', fbUser.uid), {
            uid: fbUser.uid,
            displayName: clampText(fbUser.displayName || fbUser.email || 'Người dùng', 120),
            email: clampText(fbUser.email || '', 160),
            role: resolvedRole,
            status: 'ACTIVE',
            mustChangePassword: false,
            isDemo: false,
            createdAt: serverTimestamp(),
            createdBy: fbUser.uid,
            updatedAt: serverTimestamp(),
            updatedBy: fbUser.uid,
          });
        }
      } catch (err) {
        console.warn('Could not read/create user profile doc:', err);
      }

      setActiveUser({
        uid: fbUser.uid,
        displayName: fbUser.displayName || fbUser.email || 'Quản trị viên',
        email: fbUser.email || '',
        role: resolvedRole,
        homeroomClassId,
        assignedClassIds,
        subject,
        studentIds,
        mustChangePassword,
        isFirebaseAuth: true,
        isDemoSession: false,
      });
      setCurrentPage(resolvedRole === 'PARENT' ? 'parent-portal' : 'dashboard');
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Live Firestore subscriptions when signed in with Firebase Auth
  useEffect(() => {
    if (!firebaseUser || !activeUser?.isFirebaseAuth) {
      setIsFirestoreSynced(false);
      return;
    }

    const uid = firebaseUser.uid;
    const isBootstrap =
      firebaseUser.emailVerified &&
      firebaseUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

    setIsLoadingData(true);
    const unsubs: (() => void)[] = [];

    const listenCollection = <T extends { id: string }>(
      colName: string,
      qRef: ReturnType<typeof query> | ReturnType<typeof collection>,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      fallbackDemo: T[],
    ) => {
      const u = onSnapshot(
        qRef,
        (snap) => {
          if (snap.empty) {
            setter((prev) => (prev.some((x) => !(x as { isDemo?: boolean }).isDemo) ? [] : fallbackDemo));
          } else {
            const list = snap.docs.map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return {
                ...raw,
                id: d.id,
                createdAt: raw.createdAt ? normalizeTs(raw.createdAt) : undefined,
                updatedAt: raw.updatedAt ? normalizeTs(raw.updatedAt) : undefined,
              } as unknown as T;
            });
            setter(list);
            setIsFirestoreSynced(true);
          }
          setIsLoadingData(false);
        },
        (err) => {
          setIsLoadingData(false);
          if (String(err).includes('Missing or insufficient permissions')) {
            console.warn(`Scoped read info on ${colName}:`, err.message);
          } else {
            handleFirestoreError(err, OperationType.LIST, colName);
          }
        },
      );
      unsubs.push(u);
    };

    const byScope = (colName: string) => {
      const col = collection(db, colName);
      if (isBootstrap) return col;
      if (activeUser.role === 'PARENT') {
        return colName === 'notifications'
          ? query(col, where('recipientId', '==', uid))
          : query(col, where('parentUserId', '==', uid));
      }
      if (activeUser.role === 'GVCN') {
        return colName === 'notifications'
          ? query(col, where('recipientId', '==', uid))
          : query(col, where('homeroomTeacherId', '==', uid));
      }
      if (activeUser.role === 'GVBM') {
        if (colName === 'violationRecords') return query(col, where('reporterId', '==', uid));
        if (colName === 'notifications') return query(col, where('recipientId', '==', uid));
        return query(col, where('createdBy', '==', uid));
      }
      return col;
    };

    listenCollection<SchoolYear>('schoolYears', collection(db, 'schoolYears'), setSchoolYears, DEMO_SCHOOL_YEARS);
    listenCollection<ViolationCode>('violationCodes', collection(db, 'violationCodes'), setViolationCodes, DEMO_VIOLATION_CODES);
    listenCollection<ClassRoom>('classes', byScope('classes'), setClasses, DEMO_CLASSES);
    listenCollection<Student>('students', byScope('students'), setStudents, DEMO_STUDENTS);
    listenCollection<ViolationRecord>('violationRecords', byScope('violationRecords'), setViolationRecords, DEMO_VIOLATION_RECORDS);
    listenCollection<AlertItem>('alerts', byScope('alerts'), setAlerts, DEMO_ALERTS);
    listenCollection<NotificationItem>('notifications', byScope('notifications'), setNotifications, DEMO_NOTIFICATIONS);
    listenCollection<InterventionItem>('interventions', byScope('interventions'), setInterventions, DEMO_INTERVENTIONS);
    listenCollection<CommitmentItem>('commitments', byScope('commitments'), setCommitments, DEMO_COMMITMENTS);

    if (isBootstrap) {
      listenCollection<Teacher>('teachers', collection(db, 'teachers'), setTeachers, DEMO_TEACHERS);
      listenCollection<UserAccount>('users', collection(db, 'users'), setUsers, DEMO_USERS);
      listenCollection<AuditLogItem>('auditLogs', collection(db, 'auditLogs'), setAuditLogs, DEMO_AUDIT_LOGS);
    }

    const settingUnsub = onSnapshot(
      doc(db, 'systemSettings', 'default'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as SystemSetting;
          setSettings({ ...DEFAULT_SYSTEM_SETTINGS, ...data, id: 'default' });
        }
      },
      (err) => console.warn('Settings snapshot:', err.message),
    );
    unsubs.push(settingUnsub);

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [firebaseUser, activeUser?.isFirebaseAuth, activeUser?.role]);

  const canPersistToFirestore = Boolean(firebaseUser && activeUser?.isFirebaseAuth);
  const isPersistedSession = Boolean(authToken || canPersistToFirestore);

  const persistServerItem = async (
    colName: string,
    docId: string,
    item: unknown,
    silent = false,
  ): Promise<boolean> => {
    if (!authToken) return false;
    if (datastoreInitPromiseRef.current) {
      await datastoreInitPromiseRef.current;
    }
    try {
      const res = await fetch(
        `/api/data/collections/${encodeURIComponent(colName)}/${encodeURIComponent(docId)}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(item),
        },
      );
      if (!res.ok) {
        const errData = await parseJsonSafe<{ error?: string }>(res);
        if (!silent) {
          addToast('error', errData?.error || 'Không thể lưu dữ liệu lên máy chủ.');
        }
        return false;
      }
      return true;
    } catch (err) {
      console.warn(`Server persist failed for ${colName}/${docId}:`, err);
      if (!silent) {
        addToast('error', 'Lỗi kết nối máy chủ khi lưu dữ liệu.');
      }
      return false;
    }
  };

  const persistServerBulk = async (colName: string, items: unknown[]): Promise<boolean> => {
    if (!authToken || items.length === 0) return false;
    if (datastoreInitPromiseRef.current) {
      await datastoreInitPromiseRef.current;
    }
    try {
      const res = await fetch(`/api/data/collections/${encodeURIComponent(colName)}/bulk`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ items }),
      });
      if (!res.ok) {
        const errData = await parseJsonSafe<{ error?: string }>(res);
        addToast('error', errData?.error || 'Không thể lưu danh sách dữ liệu lên máy chủ.');
        return false;
      }
      return true;
    } catch (err) {
      console.warn(`Server bulk persist failed for ${colName}:`, err);
      addToast('error', 'Lỗi kết nối máy chủ khi nhập hàng loạt dữ liệu.');
      return false;
    }
  };

  const persistDoc = async (colName: string, docId: string, payload: Record<string, unknown>, isCreate = true) => {
    if (!canPersistToFirestore || !firebaseUser) return;
    try {
      const ref = doc(db, colName, docId);
      const cleanPayload: Record<string, unknown> = {};
      Object.entries(payload).forEach(([k, v]) => {
        if (v !== undefined) cleanPayload[k] = v;
      });
      if (isCreate) {
        await setDoc(ref, {
          ...cleanPayload,
          createdAt: serverTimestamp(),
          createdBy: firebaseUser.uid,
          updatedAt: serverTimestamp(),
          updatedBy: firebaseUser.uid,
        });
      } else {
        await updateDoc(ref, {
          ...cleanPayload,
          updatedAt: serverTimestamp(),
          updatedBy: firebaseUser.uid,
        });
      }
      setIsFirestoreSynced(true);
    } catch (error) {
      handleFirestoreError(error, isCreate ? OperationType.CREATE : OperationType.UPDATE, `${colName}/${docId}`);
    }
  };

  const writeAuditLog = async (entry: {
    action: string;
    objectType: string;
    objectId: string;
    objectLabel?: string;
    beforeSummary?: string;
    afterSummary?: string;
    reason?: string;
  }) => {
    const actorId = firebaseUser?.uid ?? activeUser?.uid ?? 'demo-admin';
    const actorName = activeUser?.displayName ?? 'Hệ thống';
    const actorRole = activeUser?.role ?? 'ADMIN';
    const id = makeId('aud');
    const newLog: AuditLogItem = {
      id,
      actorId,
      actorName: clampText(actorName, 120),
      actorRole,
      action: clampText(entry.action, 80),
      objectType: clampText(entry.objectType, 64),
      objectId: clampText(entry.objectId, 128),
      objectLabel: clampText(entry.objectLabel, 200),
      beforeSummary: clampText(entry.beforeSummary, 500),
      afterSummary: clampText(entry.afterSummary, 500),
      reason: clampText(entry.reason, 500),
      isDemo: !isPersistedSession,
      createdAt: new Date().toISOString(),
      createdBy: actorId,
    };
    setAuditLogs((prev) => [newLog, ...prev]);

    if (authToken) {
      void persistServerItem('auditLogs', id, newLog, true);
    }

    if (canPersistToFirestore && firebaseUser) {
      try {
        await setDoc(doc(db, 'auditLogs', id), {
          actorId: firebaseUser.uid,
          actorName: newLog.actorName,
          actorRole: newLog.actorRole,
          action: newLog.action,
          objectType: newLog.objectType,
          objectId: newLog.objectId,
          objectLabel: newLog.objectLabel ?? '',
          beforeSummary: newLog.beforeSummary ?? '',
          afterSummary: newLog.afterSummary ?? '',
          reason: newLog.reason ?? '',
          isDemo: false,
          createdAt: serverTimestamp(),
          createdBy: firebaseUser.uid,
        });
      } catch (err) {
        console.warn('Audit log write skipped:', err);
      }
    }
  };

  const seedDemoDataToFirestore = async () => {
    if (!firebaseUser) {
      addToast('error', 'Vui lòng đăng nhập bằng tài khoản Google Quản trị để khởi tạo dữ liệu vào Firestore.');
      return;
    }
    try {
      const uid = firebaseUser.uid;
      const batch = writeBatch(db);
      const baseMeta = {
        isDemo: true,
        createdAt: serverTimestamp(),
        createdBy: uid,
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      };

      DEMO_SCHOOL_YEARS.forEach((sy) => {
        const { id, ...rest } = sy;
        batch.set(doc(db, 'schoolYears', id), { ...rest, ...baseMeta });
      });
      DEMO_CLASSES.forEach((c) => {
        const { id, ...rest } = c;
        batch.set(doc(db, 'classes', id), { ...rest, ...baseMeta });
      });
      DEMO_TEACHERS.forEach((t) => {
        const { id, email: _email, ...rest } = t;
        batch.set(doc(db, 'teachers', id), { ...rest, ...baseMeta });
      });
      DEMO_STUDENTS.forEach((s) => {
        const { id, studentEmail: _se, parentEmail: _pe, parentPhone: _pp, monthlyHistory: _mh, ...rest } = s;
        batch.set(doc(db, 'students', id), { ...rest, ...baseMeta });
      });
      DEMO_VIOLATION_CODES.forEach((vc) => {
        const { id, ...rest } = vc;
        batch.set(doc(db, 'violationCodes', id), { ...rest, ...baseMeta });
      });
      DEMO_VIOLATION_RECORDS.forEach((vr) => {
        const { id, timeline: _tl, ...rest } = vr;
        batch.set(doc(db, 'violationRecords', id), { ...rest, ...baseMeta });
      });
      DEMO_ALERTS.forEach((a) => {
        const { id, ...rest } = a;
        batch.set(doc(db, 'alerts', id), { ...rest, ...baseMeta });
      });
      DEMO_NOTIFICATIONS.forEach((n) => {
        const { id, ...rest } = n;
        batch.set(doc(db, 'notifications', id), { ...rest, ...baseMeta });
      });
      DEMO_INTERVENTIONS.forEach((i) => {
        const { id, ...rest } = i;
        batch.set(doc(db, 'interventions', id), { ...rest, ...baseMeta });
      });
      DEMO_COMMITMENTS.forEach((cm) => {
        const { id, ...rest } = cm;
        batch.set(doc(db, 'commitments', id), { ...rest, ...baseMeta });
      });
      batch.set(doc(db, 'systemSettings', 'default'), {
        monthlyBaseScore: DEFAULT_SYSTEM_SETTINGS.monthlyBaseScore,
        goodThreshold: DEFAULT_SYSTEM_SETTINGS.goodThreshold,
        adjustThreshold: DEFAULT_SYSTEM_SETTINGS.adjustThreshold,
        warningThreshold: DEFAULT_SYSTEM_SETTINGS.warningThreshold,
        repeatWindowDays: DEFAULT_SYSTEM_SETTINGS.repeatWindowDays,
        repeatThresholdCount: DEFAULT_SYSTEM_SETTINGS.repeatThresholdCount,
        requireVerifyForSevereNotify: DEFAULT_SYSTEM_SETTINGS.requireVerifyForSevereNotify,
        activeSchoolYearId: DEFAULT_SYSTEM_SETTINGS.activeSchoolYearId,
        activeSemester: DEFAULT_SYSTEM_SETTINGS.activeSemester,
        notificationTemplate: DEFAULT_SYSTEM_SETTINGS.notificationTemplate,
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      });

      await batch.commit();
      setIsFirestoreSynced(true);
      await writeAuditLog({
        action: 'SEED_DEMO_DATA',
        objectType: 'system',
        objectId: 'firestore-seed',
        objectLabel: 'Khởi tạo dữ liệu mẫu THCS & THPT EduBehavior 360',
        afterSummary: 'Đã đồng bộ dữ liệu mẫu có gắn nhãn Demo lên Cloud Firestore',
        reason: 'Khởi tạo hệ thống ban đầu',
      });
      addToast('success', 'Đã đồng bộ toàn bộ dữ liệu mẫu THCS & THPT lên Cloud Firestore!');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'batch-seed');
    }
  };

  const applyAuthenticatedSession = (token: string, user: UserAccount) => {
    setDatastoreReady(false);
    setAuthToken(token);
    const isTeacher = user.role === 'GVCN' || user.role === 'GVBM';
    const resolvedTeacherRoles: TeacherMode[] | undefined = isTeacher
      ? user.teacherRoles && user.teacherRoles.length > 0
        ? user.teacherRoles
        : user.role === 'GVCN'
          ? ['GVCN', 'GVBM']
          : ['GVBM']
      : undefined;
    const initialRole: UserRole =
      isTeacher && resolvedTeacherRoles && resolvedTeacherRoles.length > 0
        ? resolvedTeacherRoles[0]
        : user.role;

    setActiveUser({
      uid: user.uid,
      username: user.username,
      displayName: user.displayName,
      email: user.email,
      role: initialRole,
      teacherRoles: resolvedTeacherRoles,
      homeroomClassId: user.homeroomClassId,
      assignedClassIds: user.assignedClassIds,
      subject: user.subject,
      studentIds: user.studentIds,
      mustChangePassword: Boolean(user.mustChangePassword),
      isFirebaseAuth: false,
      isDemoSession: false,
    });
    setNeedsWorkspaceChoice(Boolean(resolvedTeacherRoles && resolvedTeacherRoles.length > 1));
    setCurrentPage(initialRole === 'PARENT' ? 'parent-portal' : 'dashboard');
    const initPromise = loadServerDatastore(token, initialRole).finally(() => {
      if (datastoreInitPromiseRef.current === initPromise) {
        datastoreInitPromiseRef.current = null;
      }
    });
    datastoreInitPromiseRef.current = initPromise;
    if (initialRole === 'ADMIN') {
      void refreshServerUsers(token);
    }
  };

  const switchTeacherWorkspace = (mode: TeacherMode) => {
    setActiveUser((prev) => {
      if (!prev) return prev;
      if (!prev.teacherRoles?.includes(mode)) return prev;
      return { ...prev, role: mode };
    });
    setNeedsWorkspaceChoice(false);
    setSelectedStudentId(null);
    setSelectedClassId(null);
    setSelectedViolationId(null);
    setCurrentPage('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    addToast(
      'info',
      mode === 'GVCN'
        ? 'Đang làm việc ở phân hệ Giáo viên Chủ nhiệm (GVCN).'
        : 'Đang làm việc ở phân hệ Giáo viên Bộ môn (GVBM).',
    );
  };

  const openWorkspaceChooser = () => {
    if (activeUser?.teacherRoles && activeUser.teacherRoles.length > 1) {
      setNeedsWorkspaceChoice(true);
    }
  };

  const bootstrapAdmin: AppContextValue['bootstrapAdmin'] = async (payload) => {
    try {
      const res = await fetch('/api/auth/bootstrap-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await parseJsonSafe<{ token?: string; user?: UserAccount; error?: string }>(res);
      if (!data) {
        return {
          ok: false,
          error: `Máy chủ xác thực không phản hồi JSON (HTTP ${res.status}). Vui lòng kiểm tra lại cấu hình triển khai API.`,
        };
      }
      if (!res.ok || !data.token || !data.user) {
        if (res.status === 409) {
          setAdminClaimed(true);
        }
        return { ok: false, error: data.error || 'Không thể khởi tạo tài khoản Quản trị.' };
      }
      setAdminClaimed(true);
      applyAuthenticatedSession(data.token, data.user);
      addToast('success', 'Đã khởi tạo tài khoản Quản trị hệ thống thành công!');
      return { ok: true };
    } catch {
      return { ok: false, error: 'Lỗi kết nối máy chủ xác thực.' };
    }
  };

  const loginWithCredentials: AppContextValue['loginWithCredentials'] = async (
    role,
    username,
    password,
  ) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ role, username, password }),
      });
      const data = await parseJsonSafe<{
        token?: string;
        user?: UserAccount;
        error?: string;
        adminClaimed?: boolean;
        isPersistentStorage?: boolean;
      }>(res);
      if (!data) {
        return {
          ok: false,
          error: `Máy chủ xác thực không phản hồi JSON (HTTP ${res.status}). Vui lòng kiểm tra lại cấu hình triển khai API.`,
        };
      }
      if (typeof data.adminClaimed === 'boolean') {
        setAdminClaimed(data.adminClaimed);
      }
      if (typeof data.isPersistentStorage === 'boolean') {
        setIsPersistentStorage(data.isPersistentStorage);
      }
      if (!res.ok || !data.token || !data.user) {
        return { ok: false, error: data.error || 'Đăng nhập thất bại.' };
      }
      applyAuthenticatedSession(data.token, data.user);
      const isDualTeacher = Boolean(data.user.teacherRoles && data.user.teacherRoles.length > 1);
      addToast(
        'success',
        isDualTeacher
          ? 'Đăng nhập thành công! Vui lòng chọn phân hệ GVCN hoặc GVBM.'
          : `Đăng nhập thành công (${ROLE_DISPLAY_NAMES[data.user.role]}).`,
      );
      return { ok: true };
    } catch {
      return { ok: false, error: 'Không thể kết nối máy chủ xác thực.' };
    }
  };

  const signOutAll = async () => {
    if (firebaseUser) {
      await logoutFirebase();
    }
    setDatastoreReady(false);
    setNeedsWorkspaceChoice(false);
    setAuthToken(null);
    setActiveUser(null);
    setUsers([]);
    setSelectedStudentId(null);
    setSelectedClassId(null);
    setSelectedViolationId(null);
    setCurrentPage('dashboard');
    void refreshBootstrapStatus();
  };

  const navigate = (page: PageRoute, opts?: { studentId?: string; classId?: string }) => {
    if (opts?.studentId) setSelectedStudentId(opts.studentId);
    if (opts?.classId) setSelectedClassId(opts.classId);
    setCurrentPage(page);
    if (activeUser?.role === 'ADMIN' && authToken && (page === 'users' || page === 'teachers')) {
      void refreshServerUsers(authToken);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Strict monthly civilization score calculation:
  // Starts at 100 each month, ONLY deductions (no positive points), floor at 0.
  const currentMonthKey = getCurrentMonthKey();

  const studentMetricsMap = useMemo<Record<string, StudentMetrics>>(() => {
    const map: Record<string, StudentMetrics> = {};
    const baseScore = 100;
    const codeLookup = new Map(violationCodes.map((c) => [c.id, c]));
    students.forEach((stu) => {
      const stuRecordsMonth = violationRecords.filter(
        (v) => v.studentId === stu.id && v.monthKey === currentMonthKey && v.status !== 'CANCELLED',
      );
      const deducted = stuRecordsMonth.reduce((sum, v) => sum + (v.pointsDeducted > 0 ? v.pointsDeducted : 0), 0);
      const currentScore = Math.max(0, baseScore - deducted);
      const scoreDelta = currentScore - stu.previousMonthScore;
      const repeatCountMonth = stuRecordsMonth.filter((v) => v.isRepeat).length;
      const openAlertsCount = alerts.filter((a) => a.studentId === stu.id && a.status !== 'RESOLVED').length;

      const hasLevel3OrAbove = stuRecordsMonth.some((v) => v.level >= 3);
      const hasOfficialHandlingViolation = stuRecordsMonth.some(
        (v) => Boolean(v.requiresOfficialHandling || codeLookup.get(v.violationCodeId)?.requiresOfficialHandling),
      );
      const codeCounts = new Map<string, number>();
      const qualityViolationCounts: Record<StudentQuality, number> = {
        YEU_NUOC: 0,
        NHAN_AI: 0,
        CHAM_CHI: 0,
        TRUNG_THUC: 0,
        TRACH_NHIEM: 0,
      };
      stuRecordsMonth.forEach((v) => {
        codeCounts.set(v.violationCodeId, (codeCounts.get(v.violationCodeId) || 0) + 1);
        const quals = v.qualities?.length ? v.qualities : codeLookup.get(v.violationCodeId)?.qualities || [];
        quals.forEach((q) => {
          qualityViolationCounts[q] = (qualityViolationCounts[q] || 0) + 1;
        });
      });
      const maxRepeatCount = Math.max(
        0,
        ...Array.from(codeCounts.values()),
        ...stuRecordsMonth.map((v) => v.repeatCount || 1),
      );

      const monthlyRank = evaluateMonthlyRank(currentScore, {
        hasLevel3OrAbove,
        hasOfficialHandlingViolation,
        maxRepeatCount,
      });

      const reasons: string[] = [];
      if (currentScore < 70) {
        reasons.push(`Điểm (${currentScore}) thuộc mức Theo dõi đặc biệt`);
      } else if (currentScore < 80) {
        reasons.push(`Điểm (${currentScore}) thuộc mức Cảnh báo, phối hợp`);
      } else if (currentScore < 90) {
        reasons.push(`Điểm (${currentScore}) cần nhắc nhở, cải thiện`);
      }
      if (hasOfficialHandlingViolation) reasons.push('Có hành vi Nhóm 4 đặc biệt nghiêm trọng (xử lý theo QĐ 67)');
      if (maxRepeatCount >= 4) reasons.push(`Tái phạm ${maxRepeatCount} lần cùng lỗi (phối hợp PHHS & xử lý)`);
      else if (repeatCountMonth > 0) reasons.push(`Tái phạm ${repeatCountMonth} lượt trong tháng`);
      if (hasLevel3OrAbove && !hasOfficialHandlingViolation) reasons.push('Có vi phạm Nhóm 3 nghiêm trọng');

      map[stu.id] = {
        student: stu,
        currentScore,
        scoreDelta,
        deductedThisMonth: deducted,
        violationCountMonth: stuRecordsMonth.length,
        repeatCountMonth,
        openAlertsCount,
        hasLevel3OrAbove,
        hasOfficialHandlingViolation,
        maxRepeatCount,
        monthlyRank,
        qualityViolationCounts,
        needsAttention: reasons.length > 0,
        attentionReason: reasons.join(' · ') || 'Ổn định',
      };
    });
    return map;
  }, [students, violationRecords, violationCodes, alerts, settings, currentMonthKey]);

  // Strict 5-Role RBAC visibility selectors
  const visibleClasses = useMemo(() => {
    if (!activeUser) return [];
    if (activeUser.role === 'ADMIN' || activeUser.role === 'BGH') return classes;
    if (activeUser.role === 'GVCN') {
      return classes.filter(
        (c) => c.id === activeUser.homeroomClassId || c.homeroomTeacherId === activeUser.uid,
      );
    }
    if (activeUser.role === 'GVBM') {
      const assigned = activeUser.assignedClassIds;
      if (assigned && assigned.length > 0) {
        return classes.filter((c) => assigned.includes(c.id));
      }
      return classes;
    }
    const parentClassIds = new Set(
      students
        .filter((s) => s.parentUserId === activeUser.uid || (activeUser.studentIds ?? []).includes(s.id))
        .map((s) => s.classId),
    );
    return classes.filter((c) => parentClassIds.has(c.id));
  }, [activeUser, classes, students]);

  const visibleClassIdSet = useMemo(() => new Set(visibleClasses.map((c) => c.id)), [visibleClasses]);

  const visibleStudents = useMemo(() => {
    if (!activeUser) return [];
    if (activeUser.role === 'ADMIN' || activeUser.role === 'BGH') return students;
    if (activeUser.role === 'GVCN') {
      return students.filter(
        (s) => s.classId === activeUser.homeroomClassId || s.homeroomTeacherId === activeUser.uid,
      );
    }
    if (activeUser.role === 'GVBM') {
      return students.filter((s) => visibleClassIdSet.has(s.classId));
    }
    // PARENT strictly sees ONLY their own linked children
    return students.filter(
      (s) => s.parentUserId === activeUser.uid || (activeUser.studentIds ?? []).includes(s.id),
    );
  }, [activeUser, students, visibleClassIdSet]);

  const visibleStudentIdSet = useMemo(() => new Set(visibleStudents.map((s) => s.id)), [visibleStudents]);

  const visibleViolations = useMemo(() => {
    if (!activeUser) return [];
    if (activeUser.role === 'ADMIN' || activeUser.role === 'BGH') return violationRecords;
    if (activeUser.role === 'GVCN') {
      // GVCN sees ALL violations recorded by ALL teachers for students in their homeroom class
      return violationRecords.filter(
        (v) =>
          visibleStudentIdSet.has(v.studentId) ||
          v.classId === activeUser.homeroomClassId ||
          v.homeroomTeacherId === activeUser.uid,
      );
    }
    if (activeUser.role === 'GVBM') {
      return violationRecords.filter(
        (v) => v.reporterId === activeUser.uid || visibleClassIdSet.has(v.classId),
      );
    }
    return violationRecords.filter((v) => visibleStudentIdSet.has(v.studentId));
  }, [activeUser, violationRecords, visibleStudentIdSet, visibleClassIdSet]);

  const visibleAlerts = useMemo(() => {
    if (!activeUser) return [];
    if (activeUser.role === 'ADMIN' || activeUser.role === 'BGH') return alerts;
    if (activeUser.role === 'GVCN' || activeUser.role === 'PARENT') {
      return alerts.filter((a) => visibleStudentIdSet.has(a.studentId));
    }
    return [];
  }, [activeUser, alerts, visibleStudentIdSet]);

  const visibleInterventions = useMemo(() => {
    if (!activeUser) return [];
    if (activeUser.role === 'ADMIN' || activeUser.role === 'BGH') return interventions;
    return interventions.filter((i) => visibleStudentIdSet.has(i.studentId));
  }, [activeUser, interventions, visibleStudentIdSet]);

  const visibleCommitments = useMemo(() => {
    if (!activeUser) return [];
    if (activeUser.role === 'ADMIN' || activeUser.role === 'BGH') return commitments;
    return commitments.filter((c) => visibleStudentIdSet.has(c.studentId));
  }, [activeUser, commitments, visibleStudentIdSet]);

  const visibleNotifications = useMemo(() => {
    if (!activeUser) return [];
    if (activeUser.role === 'ADMIN' || activeUser.role === 'BGH') return notifications;
    return notifications.filter(
      (n) =>
        n.recipientId === activeUser.uid ||
        (n.studentId && visibleStudentIdSet.has(n.studentId) && n.recipientRole === activeUser.role),
    );
  }, [activeUser, notifications, visibleStudentIdSet]);

  const unreadNotificationsCount = useMemo(
    () => visibleNotifications.filter((n) => n.status !== 'READ').length,
    [visibleNotifications],
  );

  // Count how many times student violated same code in a given month
  const getMonthlyCodeCount = (
    studentId: string,
    violationCodeId: string,
    monthKey = currentMonthKey,
  ): number => {
    return violationRecords.filter(
      (v) =>
        v.studentId === studentId &&
        v.violationCodeId === violationCodeId &&
        v.monthKey === monthKey &&
        v.status !== 'CANCELLED',
    ).length;
  };

  // Detect duplicate violation warnings (same student + same code on the same calendar day / within 12 hours)
  const checkDuplicateViolations: AppContextValue['checkDuplicateViolations'] = (
    studentIds,
    violationCodeId,
    occurredAt,
  ) => {
    const targetDay = occurredAt.slice(0, 10);
    const targetMs = new Date(occurredAt).getTime();
    const duplicates: { studentId: string; studentName: string; existingAt: string; recordCode: string }[] = [];

    studentIds.forEach((sid) => {
      const found = violationRecords.find(
        (v) =>
          v.studentId === sid &&
          v.violationCodeId === violationCodeId &&
          v.status !== 'CANCELLED' &&
          (v.occurredAt.slice(0, 10) === targetDay ||
            Math.abs(new Date(v.occurredAt).getTime() - targetMs) < 12 * 3600 * 1000),
      );
      if (found) {
        duplicates.push({
          studentId: sid,
          studentName: found.studentName,
          existingAt: found.occurredAt,
          recordCode: found.recordCode,
        });
      }
    });
    return duplicates;
  };

  // =========================================================================
  // MUTATIONS WITH FULL BUSINESS LOGIC & AUDIT LOGGING
  // =========================================================================
  const createViolationRecords: AppContextValue['createViolationRecords'] = async (payload) => {
    const vc = violationCodes.find((c) => c.id === payload.violationCodeId);
    if (!vc) throw new Error('Không tìm thấy mã lỗi vi phạm.');
    const reporterId = activeUser?.uid ?? 'demo-gvbm-1';
    const reporterName = activeUser?.displayName ?? 'Giáo viên';
    const reporterSubject =
      activeUser?.subject ||
      teachers.find((t) => t.userId === reporterId)?.subject ||
      'Giáo dục';
    const monthKey = payload.occurredAt.slice(0, 7) || currentMonthKey;
    const defaultBase = vc.points >= 0 ? vc.points : LEVEL_DEDUCTION_POINTS[vc.level];
    const minBase = vc.minPoints ?? defaultBase;
    const maxBase = vc.maxPoints ?? defaultBase;
    const basePoints =
      typeof payload.customBasePoints === 'number' && !Number.isNaN(payload.customBasePoints)
        ? Math.max(minBase, Math.min(maxBase, Math.round(payload.customBasePoints)))
        : defaultBase;

    let created = 0;
    let skippedDuplicates = 0;

    for (const sid of payload.studentIds) {
      const stu = students.find((s) => s.id === sid);
      if (!stu) continue;

      const occTime = new Date(payload.occurredAt).getTime();
      if (!payload.allowDuplicate) {
        const strictDuplicate = violationRecords.some(
          (v) =>
            v.studentId === sid &&
            v.violationCodeId === vc.id &&
            v.status !== 'CANCELLED' &&
            Math.abs(new Date(v.occurredAt).getTime() - occTime) < 3 * 60 * 1000,
        );
        if (strictDuplicate) {
          skippedDuplicates += 1;
          continue;
        }
      }

      // Count monthly occurrences of the same violation code & apply Mục V repeat multiplier
      const priorSameMonth = violationRecords.filter(
        (v) =>
          v.studentId === sid &&
          v.violationCodeId === vc.id &&
          v.monthKey === monthKey &&
          v.status !== 'CANCELLED',
      );
      const repeatCount = priorSameMonth.length + 1;
      const isRepeat = repeatCount >= 2;
      const repeatCalc = calculateRepeatDeduction(basePoints, repeatCount);
      const points = repeatCalc.points;

      const beforeScore = studentMetricsMap[stu.id]?.currentScore ?? 100;
      const projectedScore = Math.max(0, beforeScore - points);

      const formattedTime = new Date(payload.occurredAt).toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });

      const defaultParentMsg = renderParentMessageTemplate(settings.notificationTemplate, {
        studentName: stu.fullName,
        className: stu.className,
        violationCode: vc.code,
        violationName: vc.nameVi,
        level: vc.level,
        points,
        repeatCount,
        remainingScore: projectedScore,
        teacherName: reporterName,
        subject: reporterSubject,
        time: formattedTime,
      });

      // If teacher edited message for a single student or batch, personalize if template vars remain
      const parentMsgFinal = payload.parentMessageOverride?.trim()
        ? payload.studentIds.length > 1
          ? renderParentMessageTemplate(payload.parentMessageOverride.trim(), {
              studentName: stu.fullName,
              className: stu.className,
              violationCode: vc.code,
              violationName: vc.nameVi,
              level: vc.level,
              points,
              repeatCount,
              remainingScore: projectedScore,
              teacherName: reporterName,
              subject: reporterSubject,
              time: formattedTime,
            })
          : payload.parentMessageOverride.trim()
        : defaultParentMsg;

      const id = makeId('vr');
      const recordCode = `SV-${monthKey.replace('-', '').slice(2)}-${String(
        violationRecords.length + created + 1,
      ).padStart(3, '0')}`;

      const newRecord: ViolationRecord = {
        id,
        recordCode,
        studentId: stu.id,
        studentCode: stu.studentCode,
        studentName: stu.fullName,
        classId: stu.classId,
        className: stu.className,
        grade: stu.grade,
        gradeNumber: stu.gradeNumber,
        educationLevel: stu.educationLevel,
        homeroomTeacherId: stu.homeroomTeacherId,
        parentUserId: stu.parentUserId,
        violationCodeId: vc.id,
        violationCode: vc.code,
        violationNameVi: vc.nameVi,
        violationNameEn: vc.nameEn,
        level: vc.level,
        groupName: vc.groupName,
        basePoints,
        repeatMultiplier: repeatCalc.multiplier,
        pointsDeducted: points,
        requiresOfficialHandling: Boolean(vc.requiresOfficialHandling),
        qualities: vc.qualities,
        occurredAt: payload.occurredAt,
        location: clampText(payload.location || 'Lớp học', 100),
        description: clampText(payload.description || vc.nameVi, 1000),
        evidenceNote: clampText(payload.evidenceNote, 400),
        note: clampText(payload.note, 500),
        reporterId,
        reporterName,
        reporterSubject,
        parentMessageSent: clampText(parentMsgFinal, 1000),
        status: 'VERIFIED',
        isRepeat,
        repeatCount,
        verifiedBy: reporterName,
        schoolYearId: settings.activeSchoolYearId,
        semester: settings.activeSemester,
        monthKey,
        timeline: [
          {
            at: new Date().toISOString(),
            actor: `${reporterName} (${reporterSubject})`,
            label: 'Ghi nhận vi phạm & trừ điểm văn minh',
            detail: `${vc.code} · Nhóm ${vc.level} (-${points}đ, ${repeatCalc.ruleLabel})${
              vc.requiresOfficialHandling ? ' · Nhóm 4: xử lý chính thức theo QĐ 67/QĐ-PTFPT' : ''
            }`,
          },
        ],
        isDemo: !isPersistedSession,
        createdAt: new Date().toISOString(),
        createdBy: reporterId,
      };

      setViolationRecords((prev) => [newRecord, ...prev]);
      await persistServerItem('violationRecords', id, newRecord);
      const { id: _id, timeline: _tl, ...fsPayload } = newRecord;
      await persistDoc('violationRecords', id, fsPayload as unknown as Record<string, unknown>, true);

      // Alert generation check (including Mục V escalation, Nhóm 3–4, and 90/80/70 thresholds)
      if (
        isRepeat ||
        vc.level >= 3 ||
        vc.requiresOfficialHandling ||
        repeatCalc.requiresParentEscalation ||
        projectedScore < 80
      ) {
        const alertId = makeId('al');
        const severity: AlertItem['severity'] =
          projectedScore < 70 ||
          vc.level === 4 ||
          vc.requiresOfficialHandling ||
          repeatCount >= 4
            ? 'CRITICAL'
            : vc.level === 3 || repeatCount === 3 || projectedScore < 80
              ? 'HIGH'
              : 'WARNING';
        const reasonText = vc.requiresOfficialHandling
          ? `Hành vi Nhóm 4 đặc biệt nghiêm trọng (${vc.code} – ${vc.nameVi}, -${points}đ). Điểm văn minh chỉ là công cụ theo dõi nội bộ, cần báo ngay BGH và xử lý theo QĐ 67/QĐ-PTFPT.`
          : repeatCount >= 4
            ? `Tái phạm mã ${vc.code} lần thứ ${repeatCount} trong tháng (-${points}đ, 2×). GVCN phối hợp phụ huynh và xem xét biện pháp giáo dục/xử lý; không chỉ xử lý bằng điểm (điểm còn ${projectedScore}/100).`
            : isRepeat
              ? `Tái phạm mã ${vc.code} lần thứ ${repeatCount} trong tháng (${repeatCalc.multiplier}× → -${points}đ, điểm còn ${projectedScore}/100).`
              : vc.level >= 3
                ? `Vi phạm Nhóm ${vc.level} (${vc.code}, -${points}đ). Điểm văn minh còn ${projectedScore}/100; cần xác minh, báo GVCN/BGH và phối hợp phụ huynh.`
                : `Điểm văn minh giảm xuống ${projectedScore}/100 (${projectedScore < 70 ? 'Theo dõi đặc biệt' : 'Cảnh báo, phối hợp'}).`;
        const newAlert: AlertItem = {
          id: alertId,
          studentId: stu.id,
          studentName: stu.fullName,
          classId: stu.classId,
          className: stu.className,
          homeroomTeacherId: stu.homeroomTeacherId,
          parentUserId: stu.parentUserId,
          type: vc.requiresOfficialHandling
            ? `Nhóm 4 – Đặc biệt nghiêm trọng · ${vc.code}`
            : isRepeat
              ? `Tái phạm mã ${vc.code} (lần ${repeatCount})`
              : vc.level >= 3
                ? `Vi phạm Nhóm ${vc.level} · ${vc.code}`
                : projectedScore < 70
                  ? 'Theo dõi đặc biệt (< 70đ)'
                  : 'Cảnh báo, phối hợp (70–79đ)',
          severity,
          reason: reasonText,
          suggestedAction:
            vc.requiresOfficialHandling || repeatCount >= 4
              ? `${vc.guidance || 'GVCN phối hợp phụ huynh và BGH áp dụng biện pháp giáo dục/xử lý theo QĐ 67/QĐ-PTFPT.'}`
              : vc.guidance || 'GVCN trao đổi nhắc nhở học sinh và phối hợp phụ huynh.',
          assigneeName: stu.homeroomTeacherName || 'GVCN',
          status: 'OPEN',
          isDemo: !isPersistedSession,
          createdAt: new Date().toISOString(),
        };
        setAlerts((prev) => [newAlert, ...prev]);
        await persistServerItem('alerts', alertId, newAlert, true);
        const { id: _aid, ...alertFs } = newAlert;
        await persistDoc('alerts', alertId, alertFs as unknown as Record<string, unknown>, true);
      }

      // Automatically notify GVCN
      const gvcnNotifId = makeId('ntf');
      const gvcnNotif: NotificationItem = {
        id: gvcnNotifId,
        recipientId: stu.homeroomTeacherId,
        recipientRole: 'GVCN',
        recipientName: stu.homeroomTeacherName || 'GVCN',
        studentId: stu.id,
        studentName: stu.fullName,
        classId: stu.classId,
        title: `Ghi nhận lỗi ${vc.code}${vc.requiresOfficialHandling ? ' (Nhóm 4)' : ''} (-${points}đ) — ${stu.fullName} (${stu.className})`,
        body: `${reporterName} (Môn ${reporterSubject}) đã ghi nhận lỗi ${vc.code} – ${vc.nameVi} (Nhóm ${vc.level}, lần ${repeatCount} trong tháng, ${repeatCalc.ruleLabel}). Điểm văn minh hiện tại của em là ${projectedScore}/100.`,
        coordinationNote: payload.description ? `Mô tả thêm: ${payload.description}` : vc.guidance,
        status: 'SENT',
        isDemo: !isPersistedSession,
        createdAt: new Date().toISOString(),
      };
      setNotifications((prev) => [gvcnNotif, ...prev]);
      await persistServerItem('notifications', gvcnNotifId, gvcnNotif, true);
      const { id: _gnid, ...gvcnNotifFs } = gvcnNotif;
      await persistDoc('notifications', gvcnNotifId, gvcnNotifFs as unknown as Record<string, unknown>, true);

      // Automatically notify Parent (when enabled)
      if (payload.sendParentNotification !== false) {
        const parentNotifId = makeId('ntf');
        const parentNotif: NotificationItem = {
          id: parentNotifId,
          recipientId: stu.parentUserId,
          recipientRole: 'PARENT',
          recipientName: stu.parentName || 'Phụ huynh',
          studentId: stu.id,
          studentName: stu.fullName,
          classId: stu.classId,
          title: `Thông báo vi phạm văn minh — ${stu.fullName} (${stu.className})`,
          body: parentMsgFinal,
          coordinationNote: vc.guidance,
          status: 'SENT',
          parentAcknowledged: false,
          isDemo: !isPersistedSession,
          createdAt: new Date().toISOString(),
        };
        setNotifications((prev) => [parentNotif, ...prev]);
        await persistServerItem('notifications', parentNotifId, parentNotif, true);
        const { id: _pnid, ...parentNotifFs } = parentNotif;
        await persistDoc('notifications', parentNotifId, parentNotifFs as unknown as Record<string, unknown>, true);
      }

      await writeAuditLog({
        action: 'CREATE_VIOLATION',
        objectType: 'violationRecords',
        objectId: id,
        objectLabel: `${recordCode} (${stu.fullName} · ${stu.className})`,
        beforeSummary: `Điểm văn minh: ${beforeScore}/100`,
        afterSummary: `${vc.code} · Nhóm ${vc.level} · -${points}đ (${repeatCalc.multiplier}×) · Còn ${projectedScore}/100 · Lần ${repeatCount}/tháng`,
        reason: payload.description || 'Ghi nhận vi phạm văn minh & thông báo GVCN + Phụ huynh',
      });

      created += 1;
    }

    if (created > 0) {
      addToast(
        'success',
        `Đã ghi nhận ${created} lỗi vi phạm, cập nhật điểm văn minh và gửi thông báo tới GVCN & Phụ huynh.${
          skippedDuplicates > 0 ? ` Bỏ qua ${skippedDuplicates} bản ghi trùng lặp.` : ''
        }`,
      );
    } else if (skippedDuplicates > 0) {
      addToast('info', 'Bản ghi trùng lặp vừa được chặn tự động.');
    }

    return { created, skippedDuplicates };
  };

  const updateViolationStatus: AppContextValue['updateViolationStatus'] = async (
    recordId,
    status,
    reason,
    extra,
  ) => {
    const existing = violationRecords.find((v) => v.id === recordId);
    if (!existing) return;
    const actor = activeUser?.displayName ?? 'Giáo viên';
    const nextPoints =
      status === 'CANCELLED'
        ? 0
        : extra?.pointsDeducted !== undefined
          ? extra.pointsDeducted
          : existing.pointsDeducted;
    const statusLabelMap: Record<ViolationRecord['status'], string> = {
      PENDING_VERIFICATION: 'Chờ xác minh',
      VERIFIED: 'Đã xác minh',
      ADJUSTED: 'Đã điều chỉnh',
      EXPLANATION_REQUESTED: 'Yêu cầu giải trình',
      CANCELLED: 'Đã hủy lỗi (hoàn điểm)',
    };

    const updated: ViolationRecord = {
      ...existing,
      status,
      pointsDeducted: nextPoints,
      verifiedBy: status === 'VERIFIED' ? actor : existing.verifiedBy,
      adjustReason: clampText(reason, 500),
      note: extra?.note !== undefined ? clampText(extra.note, 500) : existing.note,
      timeline: [
        ...(existing.timeline ?? []),
        {
          at: new Date().toISOString(),
          actor,
          label: statusLabelMap[status],
          detail: reason,
        },
      ],
      updatedAt: new Date().toISOString(),
    };

    setViolationRecords((prev) => prev.map((v) => (v.id === recordId ? updated : v)));
    await persistServerItem('violationRecords', recordId, updated);
    await persistDoc(
      'violationRecords',
      recordId,
      {
        status,
        pointsDeducted: nextPoints,
        verifiedBy: updated.verifiedBy ?? '',
        adjustReason: updated.adjustReason ?? '',
        note: updated.note ?? '',
      },
      false,
    );

    await writeAuditLog({
      action: status === 'CANCELLED' ? 'CANCEL_VIOLATION' : 'UPDATE_VIOLATION_STATUS',
      objectType: 'violationRecords',
      objectId: recordId,
      objectLabel: `${existing.recordCode} (${existing.studentName})`,
      beforeSummary: `${existing.status} · -${existing.pointsDeducted}đ`,
      afterSummary: `${status} · -${nextPoints}đ`,
      reason,
    });

    addToast(
      'success',
      status === 'CANCELLED'
        ? `Đã hủy lỗi ${existing.recordCode}, hoàn điểm văn minh và lưu Audit Log.`
        : `Đã cập nhật trạng thái ${existing.recordCode}: ${statusLabelMap[status]}.`,
    );
  };

  const addViolationFeedback: AppContextValue['addViolationFeedback'] = async (recordId, fields) => {
    const existing = violationRecords.find((v) => v.id === recordId);
    if (!existing) return;
    const actor = activeUser?.displayName ?? 'Phụ huynh';
    const updated: ViolationRecord = {
      ...existing,
      studentExplanation: fields.studentExplanation ?? existing.studentExplanation,
      parentFeedback: fields.parentFeedback ?? existing.parentFeedback,
      timeline: [
        ...(existing.timeline ?? []),
        {
          at: new Date().toISOString(),
          actor,
          label: fields.parentFeedback ? 'Phụ huynh gửi phản hồi' : 'Học sinh gửi giải trình',
          detail: fields.parentFeedback || fields.studentExplanation,
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    setViolationRecords((prev) => prev.map((v) => (v.id === recordId ? updated : v)));
    await persistServerItem('violationRecords', recordId, updated);
    await persistDoc(
      'violationRecords',
      recordId,
      {
        ...(fields.studentExplanation ? { studentExplanation: clampText(fields.studentExplanation, 800) } : {}),
        ...(fields.parentFeedback ? { parentFeedback: clampText(fields.parentFeedback, 800) } : {}),
      },
      false,
    );
    addToast('success', 'Đã lưu phản hồi vào hồ sơ sự việc.');
  };

  const saveStudent: AppContextValue['saveStudent'] = async (stu) => {
    const isCreate = !stu.id;
    const id = stu.id || makeId('stu');
    const cls = classes.find((c) => c.id === stu.classId);
    const gradeNumber = stu.gradeNumber || cls?.gradeNumber || Number(stu.grade.replace(/\D/g, '')) || 10;
    const educationLevel = stu.educationLevel || cls?.educationLevel || getEducationLevelFromGrade(gradeNumber);

    const full: Student = {
      ...stu,
      id,
      className: cls?.code ?? stu.className,
      grade: cls?.grade ?? stu.grade,
      gradeNumber,
      educationLevel,
      homeroomTeacherId: cls?.homeroomTeacherId ?? stu.homeroomTeacherId ?? 'demo-gvcn-10a1',
      homeroomTeacherName: cls?.homeroomTeacherName ?? stu.homeroomTeacherName ?? 'GVCN',
      parentUserId: stu.parentUserId || `parent-${sanitizeId(stu.studentCode.toLowerCase())}`,
      schoolYearId: stu.schoolYearId || settings.activeSchoolYearId,
      isDemo: !isPersistedSession,
    };

    if (authToken) {
      const savedOk = await persistServerItem('students', id, full);
      if (!savedOk) return;
    }

    setStudents((prev) => (isCreate ? [full, ...prev] : prev.map((s) => (s.id === id ? full : s))));
    const { id: _id, studentEmail: _se, parentEmail: _pe, parentPhone: _pp, monthlyHistory: _mh, ...fsData } = full;
    await persistDoc('students', id, fsData as unknown as Record<string, unknown>, isCreate);

    await writeAuditLog({
      action: isCreate ? 'CREATE_STUDENT' : 'UPDATE_STUDENT',
      objectType: 'students',
      objectId: id,
      objectLabel: `${full.studentCode} · ${full.fullName}`,
      afterSummary: `Lớp ${full.className} (${full.educationLevel}) · ${full.status}`,
      reason: isCreate ? 'Thêm mới hồ sơ học sinh' : 'Cập nhật hồ sơ học sinh',
    });
    addToast('success', isCreate ? `Đã thêm và lưu học sinh ${full.fullName}.` : `Đã cập nhật và lưu hồ sơ ${full.fullName}.`);
  };

  const bulkImportStudents: AppContextValue['bulkImportStudents'] = async (rows) => {
    if (rows.length === 0) return 0;
    const prepared: Student[] = rows.map((stu, idx) => {
      const id = sanitizeId(`stu-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`);
      const cls = classes.find((c) => c.id === stu.classId);
      const gradeNumber = stu.gradeNumber || cls?.gradeNumber || Number(stu.grade.replace(/\D/g, '')) || 10;
      const educationLevel = stu.educationLevel || cls?.educationLevel || getEducationLevelFromGrade(gradeNumber);
      return {
        ...stu,
        id,
        className: cls?.code ?? stu.className,
        grade: cls?.grade ?? stu.grade,
        gradeNumber,
        educationLevel,
        homeroomTeacherId: cls?.homeroomTeacherId ?? stu.homeroomTeacherId ?? 'demo-gvcn-10a1',
        homeroomTeacherName: cls?.homeroomTeacherName ?? stu.homeroomTeacherName ?? 'GVCN',
        parentUserId: stu.parentUserId || `parent-${sanitizeId(stu.studentCode.toLowerCase())}`,
        schoolYearId: stu.schoolYearId || settings.activeSchoolYearId,
        isDemo: !isPersistedSession,
      };
    });

    if (authToken) {
      const savedOk = await persistServerBulk('students', prepared);
      if (!savedOk) return 0;
    }

    setStudents((prev) => [...prepared, ...prev]);

    if (canPersistToFirestore) {
      for (const full of prepared) {
        const { id: _id, studentEmail: _se, parentEmail: _pe, parentPhone: _pp, monthlyHistory: _mh, ...fsData } = full;
        await persistDoc('students', full.id, fsData as unknown as Record<string, unknown>, true);
      }
    }

    await writeAuditLog({
      action: 'BULK_IMPORT_STUDENTS',
      objectType: 'students',
      objectId: `bulk-${Date.now()}`,
      objectLabel: `Nhập hàng loạt ${prepared.length} học sinh`,
      afterSummary: `Đã thêm và lưu ${prepared.length} hồ sơ học sinh từ tệp Excel`,
      reason: 'Nhập danh sách học sinh từ Excel',
    });
    addToast('success', `Đã nhập và lưu thành công ${prepared.length} học sinh từ tệp Excel.`);
    return prepared.length;
  };

  const deleteStudent: AppContextValue['deleteStudent'] = async (studentId) => {
    const target = students.find((s) => s.id === studentId);
    if (!target) return;
    const archived: Student = { ...target, status: 'INACTIVE' };
    if (authToken) {
      const savedOk = await persistServerItem('students', studentId, archived);
      if (!savedOk) return;
    }
    setStudents((prev) => prev.map((s) => (s.id === studentId ? archived : s)));
    await persistDoc('students', studentId, { status: 'INACTIVE' }, false);
    await writeAuditLog({
      action: 'ARCHIVE_STUDENT',
      objectType: 'students',
      objectId: studentId,
      objectLabel: `${target.studentCode} · ${target.fullName}`,
      beforeSummary: target.status,
      afterSummary: 'INACTIVE',
      reason: 'Lưu trữ hồ sơ học sinh (bảo toàn toàn bộ lịch sử vi phạm)',
    });
    addToast('info', `Đã chuyển hồ sơ ${target.fullName} sang trạng thái lưu trữ.`);
  };

  const saveClassRoom: AppContextValue['saveClassRoom'] = async (cls) => {
    const isCreate = !cls.id;
    const id = cls.id || makeId('cls');
    const gradeNumber = cls.gradeNumber || Number(cls.grade.replace(/\D/g, '')) || 10;
    const educationLevel = cls.educationLevel || getEducationLevelFromGrade(gradeNumber);
    const full: ClassRoom = {
      ...cls,
      id,
      gradeNumber,
      educationLevel,
      schoolYearId: cls.schoolYearId || settings.activeSchoolYearId,
      isDemo: !isPersistedSession,
    };
    if (authToken) {
      const savedOk = await persistServerItem('classes', id, full);
      if (!savedOk) return;
    }
    setClasses((prev) => (isCreate ? [full, ...prev] : prev.map((c) => (c.id === id ? full : c))));
    const { id: _id, ...fsData } = full;
    await persistDoc('classes', id, fsData as unknown as Record<string, unknown>, isCreate);
    await writeAuditLog({
      action: isCreate ? 'CREATE_CLASS' : 'UPDATE_CLASS',
      objectType: 'classes',
      objectId: id,
      objectLabel: full.name,
      afterSummary: `${full.educationLevel} · ${full.grade} · GVCN: ${full.homeroomTeacherName}`,
      reason: 'Quản lý danh mục lớp học',
    });
    addToast('success', isCreate ? `Đã tạo và lưu ${full.name}.` : `Đã cập nhật và lưu ${full.name}.`);
  };

  const saveTeacher: AppContextValue['saveTeacher'] = async (tch, accountOptions) => {
    const isCreate = !tch.id;
    const id = tch.id || makeId('tch');
    const derivedUsername = tch.code
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._@-]/g, '')
      .slice(0, 80);

    const existingAccount = users.find(
      (u) =>
        (tch.userId && (u.uid === tch.userId || u.id === tch.userId)) ||
        (derivedUsername && u.username?.toLowerCase() === derivedUsername),
    );

    let linkedUserId = tch.userId || existingAccount?.uid;
    let createdUsername: string | undefined;
    let syncedAccount = false;

    const isTeacherRoleInput = tch.role === 'GVCN' || tch.role === 'GVBM';
    const effectiveTeacherRoles: TeacherMode[] | undefined = isTeacherRoleInput
      ? tch.teacherRoles && tch.teacherRoles.length > 0
        ? tch.teacherRoles
        : tch.role === 'GVCN'
          ? ['GVCN', 'GVBM']
          : ['GVBM']
      : undefined;
    const hasGvcn = Boolean(effectiveTeacherRoles?.includes('GVCN'));
    const hasGvbm = Boolean(effectiveTeacherRoles?.includes('GVBM'));
    const normalizedRole: Teacher['role'] = isTeacherRoleInput
      ? hasGvcn
        ? 'GVCN'
        : 'GVBM'
      : tch.role;

    const shouldSyncOrProvision =
      Boolean(authToken && activeUser?.role === 'ADMIN') &&
      (Boolean(existingAccount) || accountOptions?.autoProvisionAccount !== false);

    if (shouldSyncOrProvision && authToken) {
      if (!derivedUsername || derivedUsername.length < 3) {
        const errMsg = 'Mã giáo viên cần ít nhất 3 ký tự hợp lệ (chữ/số) để tự tạo tên đăng nhập.';
        addToast('error', errMsg);
        return { ok: false, error: errMsg };
      }

      try {
        const res = await fetch('/api/auth/users', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            id: existingAccount?.id,
            username: derivedUsername,
            displayName: tch.fullName.trim(),
            email: (tch.email || existingAccount?.email || '').trim(),
            role: normalizedRole,
            teacherRoles: effectiveTeacherRoles,
            homeroomClassId: hasGvcn ? tch.homeroomClassId : undefined,
            assignedClassIds: hasGvbm ? tch.assignedClassIds || [] : undefined,
            subject: tch.subject.trim(),
            status: tch.status === 'ACTIVE' ? 'ACTIVE' : 'LOCKED',
            initialPassword: existingAccount ? undefined : accountOptions?.initialPassword || undefined,
          }),
        });
        const data = await parseJsonSafe<{ user?: UserAccount; error?: string }>(res);
        if (!res.ok || !data?.user) {
          const errMsg =
            data?.error || 'Không thể tự động tạo/đồng bộ tài khoản đăng nhập cho giáo viên.';
          addToast('error', errMsg);
          return { ok: false, error: errMsg };
        }
        const savedAcc = data.user;
        linkedUserId = savedAcc.uid;
        syncedAccount = true;
        if (!existingAccount) {
          createdUsername = savedAcc.username;
        }
        setUsers((prev) =>
          existingAccount
            ? prev.map((u) => (u.id === savedAcc.id ? savedAcc : u))
            : [savedAcc, ...prev],
        );
        void refreshServerUsers(authToken);
      } catch {
        const errMsg = 'Lỗi kết nối máy chủ khi tạo tài khoản giáo viên.';
        addToast('error', errMsg);
        return { ok: false, error: errMsg };
      }
    }

    const full: Teacher = {
      ...tch,
      id,
      role: normalizedRole,
      teacherRoles: effectiveTeacherRoles,
      homeroomClassId: hasGvcn ? tch.homeroomClassId : undefined,
      homeroomClassName: hasGvcn ? tch.homeroomClassName : undefined,
      assignedClassIds: hasGvbm ? tch.assignedClassIds || [] : [],
      userId: linkedUserId,
      isDemo: !isPersistedSession,
    };

    if (authToken) {
      const savedOk = await persistServerItem('teachers', id, full);
      if (!savedOk) {
        return { ok: false, error: 'Không thể lưu hồ sơ giáo viên lên máy chủ.' };
      }
    }

    setTeachers((prev) => (isCreate ? [full, ...prev] : prev.map((t) => (t.id === id ? full : t))));

    // Sync homeroom class assignment when assigning GVCN so they immediately see their class on login
    if (hasGvcn && full.homeroomClassId && linkedUserId) {
      const targetClass = classes.find((c) => c.id === full.homeroomClassId);
      if (targetClass) {
        const updatedClass: ClassRoom = {
          ...targetClass,
          homeroomTeacherId: linkedUserId,
          homeroomTeacherName: full.fullName,
        };
        setClasses((prev) => prev.map((c) => (c.id === updatedClass.id ? updatedClass : c)));
        if (authToken) {
          void persistServerItem('classes', updatedClass.id, updatedClass, true);
        }
      }
    }

    const { id: _id, email: _email, ...fsData } = full;
    await persistDoc('teachers', id, fsData as unknown as Record<string, unknown>, isCreate);
    const roleLabelSummary = effectiveTeacherRoles?.length
      ? effectiveTeacherRoles.join(' + ')
      : full.role;
    await writeAuditLog({
      action: createdUsername
        ? 'CREATE_TEACHER_WITH_ACCOUNT'
        : isCreate
          ? 'CREATE_TEACHER'
          : 'UPDATE_TEACHER',
      objectType: 'teachers',
      objectId: id,
      objectLabel: createdUsername ? `${full.fullName} (TK: ${createdUsername})` : full.fullName,
      afterSummary: `${roleLabelSummary} · Môn ${full.subject} · ${full.assignedClassIds?.length ?? 0} lớp giảng dạy${
        createdUsername ? ` · Tự động tạo TK "${createdUsername}" (buộc đổi MK lần đầu)` : ''
      }`,
      reason: 'Phân công giáo viên GVCN/GVBM (1 tài khoản)',
    });

    if (createdUsername) {
      addToast(
        'success',
        `Đã lưu GV ${full.fullName} & tự động tạo 1 tài khoản "${createdUsername}" (${roleLabelSummary}).`,
      );
    } else {
      addToast('success', `Đã lưu phân công giáo viên ${full.fullName}.`);
    }

    return { ok: true, createdUsername, syncedAccount };
  };

  const saveUserAccount: AppContextValue['saveUserAccount'] = async (usr) => {
    if (!authToken) {
      return { ok: false, error: 'Phiên đăng nhập không hợp lệ.' };
    }
    try {
      const isCreate = !usr.id;
      const res = await fetch('/api/auth/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(usr),
      });
      const data = await parseJsonSafe<{ user?: UserAccount; error?: string }>(res);
      if (!res.ok || !data?.user) {
        const errMsg = data?.error || 'Không thể lưu tài khoản.';
        addToast('error', errMsg);
        return { ok: false, error: errMsg };
      }
      const saved = data.user;
      setUsers((prev) =>
        isCreate ? [saved, ...prev] : prev.map((u) => (u.id === saved.id ? saved : u)),
      );
      void refreshServerUsers(authToken);
      if (
        (saved.role === 'GVCN' || saved.teacherRoles?.includes('GVCN')) &&
        saved.homeroomClassId
      ) {
        const targetClass = classes.find((c) => c.id === saved.homeroomClassId);
        if (targetClass) {
          const updatedClass: ClassRoom = {
            ...targetClass,
            homeroomTeacherId: saved.uid,
            homeroomTeacherName: saved.displayName,
          };
          setClasses((prev) => prev.map((c) => (c.id === updatedClass.id ? updatedClass : c)));
          void persistServerItem('classes', updatedClass.id, updatedClass, true);
        }
      }
      await writeAuditLog({
        action: isCreate ? 'CREATE_USER' : 'UPDATE_USER_RBAC',
        objectType: 'users',
        objectId: saved.uid,
        objectLabel: `${saved.displayName} (TK: ${saved.username})`,
        afterSummary: `Vai trò: ${saved.role} · Trạng thái: ${saved.status}`,
        reason: isCreate
          ? 'Quản trị hệ thống tạo tài khoản mới'
          : 'Quản trị hệ thống cập nhật phân quyền tài khoản',
      });
      addToast(
        'success',
        isCreate
          ? `Đã tạo tài khoản "${saved.username}" (${saved.role}). Người dùng có thể đăng nhập ngay.`
          : `Đã cập nhật tài khoản "${saved.username}" (${saved.role}).`,
      );
      return { ok: true };
    } catch {
      addToast('error', 'Lỗi kết nối máy chủ khi lưu tài khoản.');
      return { ok: false, error: 'Lỗi kết nối máy chủ.' };
    }
  };

  // Admin password reset policy: hashes new temporary password on server & forces change on next login
  const resetUserPassword: AppContextValue['resetUserPassword'] = async (
    userId,
    newTemporaryPassword,
  ) => {
    if (!authToken) return { ok: false, error: 'Phiên đăng nhập không hợp lệ.' };
    try {
      const res = await fetch(`/api/auth/users/${encodeURIComponent(userId)}/reset-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ newTemporaryPassword }),
      });
      const data = await parseJsonSafe<{ user?: UserAccount; error?: string }>(res);
      if (!res.ok || !data?.user) {
        const errMsg = data?.error || 'Không thể cấp lại mật khẩu.';
        addToast('error', errMsg);
        return { ok: false, error: errMsg };
      }
      const updated = data.user;
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      await writeAuditLog({
        action: 'RESET_USER_PASSWORD',
        objectType: 'users',
        objectId: updated.uid,
        objectLabel: `${updated.displayName} (TK: ${updated.username})`,
        beforeSummary: 'Mật khẩu cũ (ẩn bảo mật)',
        afterSummary: 'Đã cấp lại mật khẩu tạm thời · Bắt buộc đổi ở lần đăng nhập kế tiếp',
        reason: 'Admin cấp lại mật khẩu cho người dùng',
      });
      addToast(
        'success',
        `Đã cấp lại mật khẩu cho "${updated.username}". Người dùng sẽ phải đổi mật khẩu mới khi đăng nhập lần tới.`,
      );
      return { ok: true };
    } catch {
      addToast('error', 'Lỗi kết nối máy chủ khi cấp lại mật khẩu.');
      return { ok: false, error: 'Lỗi kết nối máy chủ.' };
    }
  };

  const completeFirstLoginPasswordChange: AppContextValue['completeFirstLoginPasswordChange'] = async (
    newPassword,
  ) => {
    if (!activeUser || !authToken) return { ok: false, error: 'Phiên đăng nhập không hợp lệ.' };
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ newPassword }),
      });
      const data = await parseJsonSafe<{ user?: UserAccount; error?: string }>(res);
      if (!res.ok || !data?.user) {
        return { ok: false, error: data?.error || 'Không thể cập nhật mật khẩu mới.' };
      }
      setActiveUser((prev) => (prev ? { ...prev, mustChangePassword: false } : null));
      setUsers((prev) =>
        prev.map((u) => (u.uid === activeUser.uid ? { ...u, mustChangePassword: false } : u)),
      );
      await writeAuditLog({
        action: 'CHANGE_PASSWORD_FIRST_LOGIN',
        objectType: 'users',
        objectId: activeUser.uid,
        objectLabel: activeUser.displayName,
        afterSummary: 'Người dùng đã hoàn tất đổi mật khẩu cá nhân',
        reason: 'Tuân thủ chính sách đổi mật khẩu lần đăng nhập đầu tiên',
      });
      addToast('success', 'Đã cập nhật mật khẩu cá nhân thành công!');
      return { ok: true };
    } catch {
      return { ok: false, error: 'Lỗi kết nối máy chủ.' };
    }
  };

  const saveSchoolYear: AppContextValue['saveSchoolYear'] = async (sy) => {
    const isCreate = !sy.id;
    const id = sy.id || makeId('sy');
    const full: SchoolYear = { ...sy, id, isDemo: !isPersistedSession };
    if (authToken) {
      const savedOk = await persistServerItem('schoolYears', id, full);
      if (!savedOk) return;
    }
    setSchoolYears((prev) => (isCreate ? [full, ...prev] : prev.map((y) => (y.id === id ? full : y))));
    const { id: _id, ...fsData } = full;
    await persistDoc('schoolYears', id, fsData as unknown as Record<string, unknown>, isCreate);
    addToast('success', `Đã lưu ${full.name}.`);
  };

  const saveViolationCode: AppContextValue['saveViolationCode'] = async (vc) => {
    const isCreate = !vc.id;
    const id = vc.id || makeId('vc');
    const points = vc.points >= 0 ? vc.points : LEVEL_DEDUCTION_POINTS[vc.level];
    const full: ViolationCode = {
      ...vc,
      id,
      points,
      version: isCreate ? 1 : (vc.version || 1) + 1,
      isDemo: !isPersistedSession,
    };
    if (authToken) {
      const savedOk = await persistServerItem('violationCodes', id, full);
      if (!savedOk) return;
    }
    setViolationCodes((prev) => (isCreate ? [full, ...prev] : prev.map((c) => (c.id === id ? full : c))));
    const { id: _id, ...fsData } = full;
    await persistDoc('violationCodes', id, fsData as unknown as Record<string, unknown>, isCreate);
    await writeAuditLog({
      action: isCreate ? 'CREATE_VIOLATION_CODE' : 'UPDATE_VIOLATION_CODE',
      objectType: 'violationCodes',
      objectId: id,
      objectLabel: `${full.code} · ${full.nameVi}`,
      afterSummary: `Nhóm ${full.level} · Trừ ${full.points}đ · Phiên bản v${full.version}`,
      reason: 'Cập nhật danh mục mã lỗi chuẩn',
    });
    addToast('success', `Đã lưu mã lỗi ${full.code} (-${full.points} điểm).`);
  };

  const bulkImportViolationCodes: AppContextValue['bulkImportViolationCodes'] = async (rows) => {
    if (rows.length === 0) return 0;
    const prepared: ViolationCode[] = rows.map((vc, idx) => ({
      ...vc,
      id: sanitizeId(`vc-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`),
      points: vc.points >= 0 ? vc.points : LEVEL_DEDUCTION_POINTS[vc.level],
      version: 1,
      isDemo: !isPersistedSession,
    }));
    if (authToken) {
      const savedOk = await persistServerBulk('violationCodes', prepared);
      if (!savedOk) return 0;
    }
    setViolationCodes((prev) => [...prepared, ...prev]);
    if (canPersistToFirestore) {
      for (const full of prepared) {
        const { id: _id, ...fsData } = full;
        await persistDoc('violationCodes', full.id, fsData as unknown as Record<string, unknown>, true);
      }
    }
    addToast('success', `Đã nhập và lưu ${prepared.length} mã lỗi vào danh mục.`);
    return prepared.length;
  };

  const resetMonthlyScores: AppContextValue['resetMonthlyScores'] = async (reason, targetMonthKey) => {
    const archiveMonth = targetMonthKey || currentMonthKey;
    const now = new Date().toISOString();
    const studentScores: Record<string, number> = {};
    const studentSummaries: Record<
      string,
      { score: number; deductedPoints: number; violationCount: number; rankLabel: string }
    > = {};

    students.forEach((s) => {
      if (archiveMonth === currentMonthKey && studentMetricsMap[s.id]) {
        const m = studentMetricsMap[s.id];
        studentScores[s.id] = m.currentScore;
        studentSummaries[s.id] = {
          score: m.currentScore,
          deductedPoints: m.deductedThisMonth,
          violationCount: m.violationCountMonth,
          rankLabel: m.monthlyRank.label,
        };
      } else {
        const monthRecs = violationRecords.filter(
          (v) => v.studentId === s.id && v.monthKey === archiveMonth && v.status !== 'CANCELLED',
        );
        const deductedPoints = monthRecs.reduce(
          (sum, v) => sum + (v.pointsDeducted > 0 ? v.pointsDeducted : 0),
          0,
        );
        const score = Math.max(0, 100 - deductedPoints);
        const rankLabel = evaluateMonthlyRank(score).label;
        studentScores[s.id] = score;
        studentSummaries[s.id] = {
          score,
          deductedPoints,
          violationCount: monthRecs.length,
          rankLabel,
        };
      }
    });

    if (authToken) {
      try {
        const res = await fetch('/api/data/reset-month', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ monthKey: archiveMonth, studentScores, studentSummaries }),
        });
        if (!res.ok) {
          addToast('error', 'Không thể lưu thao tác chốt sổ & chuyển tháng lên máy chủ.');
          return;
        }
        const json = await parseJsonSafe<{
          students?: Student[];
          settings?: SystemSetting;
        }>(res);
        if (Array.isArray(json?.students)) {
          setStudents(json.students);
        }
        if (json?.settings && typeof json.settings === 'object') {
          setSettings((prev) => ({ ...prev, ...json.settings, id: 'default' }));
        }
      } catch {
        addToast('error', 'Lỗi kết nối máy chủ khi chốt sổ tháng.');
        return;
      }
    } else {
      setStudents((prev) =>
        prev.map((s) => {
          const sum = studentSummaries[s.id] ?? {
            score: 100,
            deductedPoints: 0,
            violationCount: 0,
            rankLabel: 'Duy trì, phát huy',
          };
          const existing = [...(s.monthlyHistory ?? [])];
          const idx = existing.findIndex((h) => h.month === archiveMonth);
          const entry = {
            month: archiveMonth,
            score: sum.score,
            deductedPoints: sum.deductedPoints,
            violationCount: sum.violationCount,
            rankLabel: sum.rankLabel,
            archivedAt: now,
            resetType: 'MANUAL' as const,
          };
          if (idx >= 0) existing[idx] = entry;
          else existing.push(entry);
          existing.sort((a, b) => a.month.localeCompare(b.month));
          return {
            ...s,
            previousMonthScore: sum.score,
            monthlyHistory: existing.slice(-36),
          };
        }),
      );
      setSettings((prev) => ({
        ...prev,
        lastAutoResetMonth: currentMonthKey,
        lastResetAt: now,
        lastResetType: 'MANUAL',
      }));
    }

    await writeAuditLog({
      action: 'MONTHLY_SCORE_RESET',
      objectType: 'system',
      objectId: archiveMonth,
      objectLabel: `Chốt sổ lưu trữ điểm tháng ${archiveMonth}`,
      afterSummary: `Đã chốt & lưu trữ điểm tháng ${archiveMonth} cho ${students.length} học sinh (mùng 01 hàng tháng tự động khởi tạo 100 điểm)`,
      reason,
    });
    addToast(
      'success',
      `Đã chốt và lưu trữ điểm tháng ${archiveMonth} cho toàn bộ ${students.length} học sinh vào Kho lưu trữ từng tháng.`,
    );
  };

  const updateAlertStatus: AppContextValue['updateAlertStatus'] = async (alertId, status, note) => {
    const existing = alerts.find((a) => a.id === alertId);
    const updatedAlert = existing
      ? { ...existing, status, suggestedAction: note || existing.suggestedAction }
      : { id: alertId, status, ...(note ? { suggestedAction: note } : {}) };
    setAlerts((prev) =>
      prev.map((a) => (a.id === alertId ? { ...a, status, suggestedAction: note || a.suggestedAction } : a)),
    );
    await persistServerItem('alerts', alertId, updatedAlert);
    await persistDoc('alerts', alertId, { status, ...(note ? { suggestedAction: note } : {}) }, false);
    addToast('success', 'Đã cập nhật trạng thái cảnh báo.');
  };

  const saveIntervention: AppContextValue['saveIntervention'] = async (item) => {
    const isCreate = !item.id;
    const id = item.id || makeId('int');
    const stu = students.find((s) => s.id === item.studentId);
    const full: InterventionItem = {
      ...item,
      id,
      studentName: stu?.fullName ?? item.studentName,
      classId: stu?.classId ?? item.classId,
      className: stu?.className ?? item.className,
      homeroomTeacherId: stu?.homeroomTeacherId ?? item.homeroomTeacherId,
      parentUserId: stu?.parentUserId ?? item.parentUserId,
      ownerName: item.ownerName || activeUser?.displayName || 'GVCN',
      isDemo: !isPersistedSession,
    };
    if (authToken) {
      const savedOk = await persistServerItem('interventions', id, full);
      if (!savedOk) return;
    }
    setInterventions((prev) => (isCreate ? [full, ...prev] : prev.map((x) => (x.id === id ? full : x))));
    const { id: _id, ...fsData } = full;
    await persistDoc('interventions', id, fsData as unknown as Record<string, unknown>, isCreate);
    addToast('success', isCreate ? 'Đã tạo bản ghi nhắc nhở / phối hợp.' : 'Đã cập nhật tiến độ.');
  };

  const saveCommitment: AppContextValue['saveCommitment'] = async (item) => {
    const isCreate = !item.id;
    const id = item.id || makeId('cmt');
    const stu = students.find((s) => s.id === item.studentId);
    const full: CommitmentItem = {
      ...item,
      id,
      studentName: stu?.fullName ?? item.studentName,
      classId: stu?.classId ?? item.classId,
      className: stu?.className ?? item.className,
      homeroomTeacherId: stu?.homeroomTeacherId ?? item.homeroomTeacherId,
      parentUserId: stu?.parentUserId ?? item.parentUserId,
      isDemo: !isPersistedSession,
    };
    if (authToken) {
      const savedOk = await persistServerItem('commitments', id, full);
      if (!savedOk) return;
    }
    setCommitments((prev) => (isCreate ? [full, ...prev] : prev.map((x) => (x.id === id ? full : x))));
    const { id: _id, ...fsData } = full;
    await persistDoc('commitments', id, fsData as unknown as Record<string, unknown>, isCreate);
    addToast('success', isCreate ? 'Đã lập bản cam kết mới.' : 'Đã cập nhật cam kết.');
  };

  const confirmCommitmentByParent: AppContextValue['confirmCommitmentByParent'] = async (commitId, comment) => {
    const existing = commitments.find((c) => c.id === commitId);
    const cleanComment = clampText(comment, 600);
    const updatedCommitment = existing
      ? { ...existing, parentConfirmed: true, parentComment: cleanComment }
      : { id: commitId, parentConfirmed: true, parentComment: cleanComment };
    setCommitments((prev) =>
      prev.map((c) =>
        c.id === commitId ? { ...c, parentConfirmed: true, parentComment: cleanComment } : c,
      ),
    );
    await persistServerItem('commitments', commitId, updatedCommitment);
    await persistDoc(
      'commitments',
      commitId,
      { parentConfirmed: true, parentComment: cleanComment },
      false,
    );
    addToast('success', 'Phụ huynh đã xác nhận cam kết.');
  };

  const createNotification: AppContextValue['createNotification'] = async (item) => {
    const id = makeId('ntf');
    const full: NotificationItem = {
      ...item,
      id,
      isDemo: !isPersistedSession,
      createdAt: new Date().toISOString(),
    };
    setNotifications((prev) => [full, ...prev]);
    await persistServerItem('notifications', id, full);
    const { id: _id, ...fsData } = full;
    await persistDoc('notifications', id, fsData as unknown as Record<string, unknown>, true);
    addToast('success', `Đã gửi thông báo tới ${full.recipientName}.`);
  };

  const markNotificationRead: AppContextValue['markNotificationRead'] = async (notifId, parentReply) => {
    const existing = notifications.find((n) => n.id === notifId);
    const updatedNotif = existing
      ? {
          ...existing,
          status: 'READ' as const,
          parentAcknowledged: parentReply ? true : existing.parentAcknowledged,
          parentReply: parentReply ?? existing.parentReply,
        }
      : {
          id: notifId,
          status: 'READ' as const,
          ...(parentReply ? { parentAcknowledged: true, parentReply: clampText(parentReply, 800) } : {}),
        };
    setNotifications((prev) =>
      prev.map((n) =>
        n.id === notifId
          ? {
              ...n,
              status: 'READ',
              parentAcknowledged: parentReply ? true : n.parentAcknowledged,
              parentReply: parentReply ?? n.parentReply,
            }
          : n,
      ),
    );
    await persistServerItem('notifications', notifId, updatedNotif, true);
    await persistDoc(
      'notifications',
      notifId,
      {
        status: 'READ',
        ...(parentReply ? { parentAcknowledged: true, parentReply: clampText(parentReply, 800) } : {}),
      },
      false,
    );
    if (parentReply) addToast('success', 'Đã gửi phản hồi phối hợp đến giáo viên.');
  };

  const updateSystemSettings: AppContextValue['updateSystemSettings'] = async (next, reason) => {
    const merged: SystemSetting = { ...settings, ...next, monthlyBaseScore: 100 };
    if (authToken) {
      try {
        const res = await fetch('/api/data/settings', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(merged),
        });
        if (!res.ok) {
          addToast('error', 'Không thể lưu cấu hình hệ thống lên máy chủ.');
          return;
        }
      } catch {
        addToast('error', 'Lỗi kết nối máy chủ khi lưu cấu hình.');
        return;
      }
    }
    setSettings(merged);
    if (canPersistToFirestore && firebaseUser) {
      try {
        await setDoc(doc(db, 'systemSettings', 'default'), {
          monthlyBaseScore: 100,
          goodThreshold: merged.goodThreshold,
          adjustThreshold: merged.adjustThreshold,
          warningThreshold: merged.warningThreshold,
          repeatWindowDays: merged.repeatWindowDays,
          repeatThresholdCount: merged.repeatThresholdCount,
          requireVerifyForSevereNotify: merged.requireVerifyForSevereNotify,
          activeSchoolYearId: merged.activeSchoolYearId,
          activeSemester: merged.activeSemester,
          notificationTemplate: clampText(merged.notificationTemplate, 1000),
          updatedAt: serverTimestamp(),
          updatedBy: firebaseUser.uid,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'systemSettings/default');
      }
    }
    await writeAuditLog({
      action: 'UPDATE_SYSTEM_SETTINGS',
      objectType: 'systemSettings',
      objectId: 'default',
      objectLabel: 'Cấu hình quy tắc & Mẫu thông báo phụ huynh',
      afterSummary: `Khởi đầu 100đ · Mẫu thông báo (${merged.notificationTemplate.length} ký tự)`,
      reason,
    });
    addToast('success', 'Đã lưu cấu hình hệ thống và mẫu thông báo phụ huynh.');
  };

  const saveTT22Evaluation: AppContextValue['saveTT22Evaluation'] = async (payload) => {
    const stu = students.find((s) => s.id === payload.studentId);
    const key = `${payload.studentId}_${payload.monthKey}`;
    const record: StudentTT22Evaluation = {
      ...payload,
      id: key,
      teacherComment: clampText(payload.teacherComment, 1500),
      studentSelfReview: clampText(payload.studentSelfReview, 1000),
      parentFeedbackSummary: clampText(payload.parentFeedbackSummary, 1000),
      updatedAt: new Date().toISOString(),
      updatedBy: activeUser?.displayName || 'GVCN',
    };
    if (authToken) {
      try {
        const res = await fetch(`/api/data/tt22/${encodeURIComponent(key)}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(record),
        });
        if (!res.ok) {
          addToast('error', 'Không thể lưu đánh giá KQRL Thông tư 22 lên máy chủ.');
          return;
        }
      } catch {
        addToast('error', 'Lỗi kết nối máy chủ khi lưu đánh giá KQRL.');
        return;
      }
    }
    setTt22Evaluations((prev) => ({ ...prev, [key]: record }));
    await writeAuditLog({
      action: 'EVALUATE_TT22',
      objectType: 'tt22Evaluations',
      objectId: key,
      objectLabel: stu ? `${stu.fullName} (${stu.className}) · ${payload.monthKey}` : key,
      afterSummary: `KQRL Thông tư 22: ${payload.tt22Rating}`,
      reason: record.teacherComment || 'Đánh giá KQRL theo 5 phẩm chất GDPT 2018 & Thông tư 22/2021',
    });
    addToast(
      'success',
      `Đã lưu đánh giá KQRL Thông tư 22 cho ${stu?.fullName || 'học sinh'} (tháng ${payload.monthKey}).`,
    );
  };

  return (
    <AppContext.Provider
      value={{
        authReady,
        authToken,
        adminClaimed,
        hasEnvTeacherPassword,
        isPersistentStorage,
        refreshBootstrapStatus,
        firebaseUser,
        activeUser,
        needsWorkspaceChoice,
        switchTeacherWorkspace,
        openWorkspaceChooser,
        isFirestoreSynced,
        firestoreConnected,
        isLoadingData,
        currentPage,
        selectedStudentId,
        selectedClassId,
        selectedViolationId,
        quickEntryOpen,
        globalSearch,
        setGlobalSearch,
        navigate,
        setSelectedViolationId,
        setQuickEntryOpen,
        bootstrapAdmin,
        loginWithCredentials,
        refreshServerUsers,
        signOutAll,
        seedDemoDataToFirestore,
        users,
        schoolYears,
        classes,
        teachers,
        students,
        violationCodes,
        violationRecords,
        alerts,
        notifications,
        interventions,
        commitments,
        auditLogs,
        settings,
        tt22Evaluations,
        visibleStudents,
        visibleClasses,
        visibleViolations,
        visibleAlerts,
        visibleInterventions,
        visibleCommitments,
        visibleNotifications,
        studentMetricsMap,
        unreadNotificationsCount,
        getMonthlyCodeCount,
        checkDuplicateViolations,
        addToast,
        createViolationRecords,
        updateViolationStatus,
        addViolationFeedback,
        saveStudent,
        bulkImportStudents,
        deleteStudent,
        saveClassRoom,
        saveTeacher,
        saveUserAccount,
        resetUserPassword,
        completeFirstLoginPasswordChange,
        saveSchoolYear,
        saveViolationCode,
        bulkImportViolationCodes,
        resetMonthlyScores,
        updateAlertStatus,
        saveIntervention,
        saveCommitment,
        confirmCommitmentByParent,
        createNotification,
        markNotificationRead,
        updateSystemSettings,
        saveTT22Evaluation,
      }}
    >
      {children}
      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp phải được sử dụng bên trong AppProvider');
  return ctx;
}
