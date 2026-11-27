import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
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
  NotificationItem,
  PageRoute,
  PositiveRecord,
  SchoolYear,
  ScoreAdjustment,
  Student,
  SystemSetting,
  Teacher,
  UserAccount,
  UserRole,
  ViolationCode,
  ViolationRecord,
  clampText,
  getCurrentMonthKey,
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
  DEMO_POSITIVE_RECORDS,
  DEMO_SCHOOL_YEARS,
  DEMO_SCORE_ADJUSTMENTS,
  DEMO_STUDENTS,
  DEMO_TEACHERS,
  DEMO_USERS,
  DEMO_VIOLATION_CODES,
  DEMO_VIOLATION_RECORDS,
} from '../data/demoSeed';
import { ToastItem, ToastStack } from '../components/ui/Primitives';

export interface ActiveUser {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  homeroomClassId?: string;
  studentIds?: string[];
  isFirebaseAuth: boolean;
  isDemoSession: boolean;
}

export interface StudentMetrics {
  student: Student;
  currentScore: number;
  deductedThisMonth: number;
  adjustedThisMonth: number;
  violationCountMonth: number;
  repeatCountMonth: number;
  positiveCountMonth: number;
  openAlertsCount: number;
  needsAttention: boolean;
  attentionReason: string;
}

interface AppContextValue {
  // Auth & Navigation
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  activeUser: ActiveUser | null;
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
  signInGoogle: () => Promise<void>;
  enterDemoRole: (role: UserRole) => void;
  switchPreviewRole: (role: UserRole) => void;
  signOutAll: () => Promise<void>;
  seedDemoDataToFirestore: () => Promise<void>;

  // Data Collections (RBAC-scoped getters)
  users: UserAccount[];
  schoolYears: SchoolYear[];
  classes: ClassRoom[];
  teachers: Teacher[];
  students: Student[];
  violationCodes: ViolationCode[];
  violationRecords: ViolationRecord[];
  scoreAdjustments: ScoreAdjustment[];
  alerts: AlertItem[];
  notifications: NotificationItem[];
  interventions: InterventionItem[];
  commitments: CommitmentItem[];
  positiveRecords: PositiveRecord[];
  auditLogs: AuditLogItem[];
  settings: SystemSetting;

  // Derived RBAC-filtered data
  visibleStudents: Student[];
  visibleClasses: ClassRoom[];
  visibleViolations: ViolationRecord[];
  visibleAlerts: AlertItem[];
  visibleInterventions: InterventionItem[];
  visibleCommitments: CommitmentItem[];
  visiblePositive: PositiveRecord[];
  visibleNotifications: NotificationItem[];
  studentMetricsMap: Record<string, StudentMetrics>;
  unreadNotificationsCount: number;

  // Mutations
  addToast: (type: ToastItem['type'], message: string) => void;
  createViolationRecords: (payload: {
    studentIds: string[];
    violationCodeId: string;
    occurredAt: string;
    location: string;
    description: string;
    evidenceNote: string;
    note: string;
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
  saveTeacher: (tch: Omit<Teacher, 'id'> & { id?: string }) => Promise<void>;
  saveUserAccount: (usr: Omit<UserAccount, 'id'> & { id?: string }) => Promise<void>;
  saveSchoolYear: (sy: Omit<SchoolYear, 'id'> & { id?: string }) => Promise<void>;
  saveViolationCode: (vc: Omit<ViolationCode, 'id'> & { id?: string }) => Promise<void>;
  bulkImportViolationCodes: (rows: Omit<ViolationCode, 'id'>[]) => Promise<number>;
  createScoreAdjustment: (payload: {
    studentId: string;
    delta: number;
    reason: string;
    monthKey?: string;
  }) => Promise<void>;
  resetMonthlyScores: (reason: string) => Promise<void>;
  updateAlertStatus: (alertId: string, status: AlertItem['status'], note?: string) => Promise<void>;
  saveIntervention: (item: Omit<InterventionItem, 'id'> & { id?: string }) => Promise<void>;
  saveCommitment: (item: Omit<CommitmentItem, 'id'> & { id?: string }) => Promise<void>;
  confirmCommitmentByParent: (commitId: string, comment: string) => Promise<void>;
  createPositiveRecord: (item: Omit<PositiveRecord, 'id'>) => Promise<void>;
  createNotification: (item: Omit<NotificationItem, 'id'>) => Promise<void>;
  markNotificationRead: (notifId: string, parentReply?: string) => Promise<void>;
  updateSystemSettings: (next: Partial<SystemSetting>, reason: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function normalizeTs(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  return sanitizeId(`${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [activeUser, setActiveUser] = useState<ActiveUser | null>(null);
  const [firestoreConnected, setFirestoreConnected] = useState(true);
  const [isFirestoreSynced, setIsFirestoreSynced] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);

  const [currentPage, setCurrentPage] = useState<PageRoute>('dashboard');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [selectedViolationId, setSelectedViolationId] = useState<string | null>(null);
  const [quickEntryOpen, setQuickEntryOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Application state collections (seeded with demo data for immediate preview or synced live from Firestore)
  const [users, setUsers] = useState<UserAccount[]>(DEMO_USERS);
  const [schoolYears, setSchoolYears] = useState<SchoolYear[]>(DEMO_SCHOOL_YEARS);
  const [classes, setClasses] = useState<ClassRoom[]>(DEMO_CLASSES);
  const [teachers, setTeachers] = useState<Teacher[]>(DEMO_TEACHERS);
  const [students, setStudents] = useState<Student[]>(DEMO_STUDENTS);
  const [violationCodes, setViolationCodes] = useState<ViolationCode[]>(DEMO_VIOLATION_CODES);
  const [violationRecords, setViolationRecords] = useState<ViolationRecord[]>(DEMO_VIOLATION_RECORDS);
  const [scoreAdjustments, setScoreAdjustments] = useState<ScoreAdjustment[]>(DEMO_SCORE_ADJUSTMENTS);
  const [alerts, setAlerts] = useState<AlertItem[]>(DEMO_ALERTS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(DEMO_NOTIFICATIONS);
  const [interventions, setInterventions] = useState<InterventionItem[]>(DEMO_INTERVENTIONS);
  const [commitments, setCommitments] = useState<CommitmentItem[]>(DEMO_COMMITMENTS);
  const [positiveRecords, setPositiveRecords] = useState<PositiveRecord[]>(DEMO_POSITIVE_RECORDS);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(DEMO_AUDIT_LOGS);
  const [settings, setSettings] = useState<SystemSetting>(DEFAULT_SYSTEM_SETTINGS);

  const addToast = (type: ToastItem['type'], message: string) => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  };

  // Boot check: test Firestore connectivity
  useEffect(() => {
    testConnection().then((ok) => setFirestoreConnected(ok));
  }, []);

  // Auth listener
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
      let studentIds: string[] | undefined;

      try {
        const userSnap = await getDoc(doc(db, 'users', fbUser.uid));
        if (userSnap.exists()) {
          const data = userSnap.data();
          resolvedRole = (data.role as UserRole) || resolvedRole;
          homeroomClassId = data.homeroomClassId;
          studentIds = data.studentIds;
        } else {
          // Ensure profile doc exists in Firestore
          await setDoc(doc(db, 'users', fbUser.uid), {
            uid: fbUser.uid,
            displayName: clampText(fbUser.displayName || fbUser.email || 'Người dùng', 120),
            email: clampText(fbUser.email || '', 160),
            role: resolvedRole,
            status: 'ACTIVE',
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
        studentIds,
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
            // Keep demo preview visible until Admin seeds real data or creates first item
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
        if (colName === 'positiveRecords') return query(col, where('recorderId', '==', uid));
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
    listenCollection<ScoreAdjustment>('scoreAdjustments', byScope('scoreAdjustments'), setScoreAdjustments, DEMO_SCORE_ADJUSTMENTS);
    listenCollection<AlertItem>('alerts', byScope('alerts'), setAlerts, DEMO_ALERTS);
    listenCollection<NotificationItem>('notifications', byScope('notifications'), setNotifications, DEMO_NOTIFICATIONS);
    listenCollection<InterventionItem>('interventions', byScope('interventions'), setInterventions, DEMO_INTERVENTIONS);
    listenCollection<CommitmentItem>('commitments', byScope('commitments'), setCommitments, DEMO_COMMITMENTS);
    listenCollection<PositiveRecord>('positiveRecords', byScope('positiveRecords'), setPositiveRecords, DEMO_POSITIVE_RECORDS);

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

  // Write helper (persists to Firestore when authenticated, and updates local state)
  const canPersistToFirestore = Boolean(firebaseUser && activeUser?.isFirebaseAuth);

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
      isDemo: !canPersistToFirestore,
      createdAt: new Date().toISOString(),
      createdBy: actorId,
    };
    setAuditLogs((prev) => [newLog, ...prev]);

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

  // Seed demo data into real Firestore for Admin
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
      DEMO_SCORE_ADJUSTMENTS.forEach((adj) => {
        const { id, ...rest } = adj;
        batch.set(doc(db, 'scoreAdjustments', id), { ...rest, ...baseMeta });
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
      DEMO_POSITIVE_RECORDS.forEach((p) => {
        const { id, ...rest } = p;
        batch.set(doc(db, 'positiveRecords', id), { ...rest, ...baseMeta });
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
        objectLabel: 'Khởi tạo dữ liệu mẫu EduBehavior 360',
        afterSummary: 'Đã đồng bộ dữ liệu mẫu có gắn nhãn Demo lên Cloud Firestore',
        reason: 'Khởi tạo hệ thống ban đầu',
      });
      addToast('success', 'Đã đồng bộ toàn bộ dữ liệu mẫu (có đánh dấu Demo) lên Cloud Firestore!');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'batch-seed');
    }
  };

  // Auth actions
  const signInGoogle = async () => {
    try {
      await loginWithGoogle();
      addToast('success', 'Đăng nhập Google thành công!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể đăng nhập Google.';
      addToast('error', `Đăng nhập thất bại: ${msg}`);
    }
  };

  const enterDemoRole = (role: UserRole) => {
    const presetMap: Record<UserRole, UserAccount> = {
      ADMIN: DEMO_USERS[0],
      GVCN: DEMO_USERS[1],
      GVBM: DEMO_USERS[3],
      PARENT: DEMO_USERS[4],
    };
    const u = presetMap[role];
    setActiveUser({
      uid: u.uid,
      displayName: u.displayName,
      email: u.email,
      role: u.role,
      homeroomClassId: u.homeroomClassId,
      studentIds: u.studentIds,
      isFirebaseAuth: false,
      isDemoSession: true,
    });
    setCurrentPage(role === 'PARENT' ? 'parent-portal' : 'dashboard');
    addToast('info', `Đang trải nghiệm chế độ Demo với vai trò ${role === 'ADMIN' ? 'Quản trị (BGH)' : role === 'GVCN' ? 'Giáo viên Chủ nhiệm' : role === 'GVBM' ? 'Giáo viên Bộ môn' : 'Phụ huynh'}.`);
  };

  const switchPreviewRole = (role: UserRole) => {
    const presetMap: Record<UserRole, UserAccount> = {
      ADMIN: DEMO_USERS[0],
      GVCN: DEMO_USERS[1],
      GVBM: DEMO_USERS[3],
      PARENT: DEMO_USERS[4],
    };
    const u = presetMap[role];
    setActiveUser((prev) => ({
      uid: prev?.isFirebaseAuth && role === 'ADMIN' ? prev.uid : u.uid,
      displayName: prev?.isFirebaseAuth && role === 'ADMIN' ? prev.displayName : u.displayName,
      email: prev?.isFirebaseAuth && role === 'ADMIN' ? prev.email : u.email,
      role,
      homeroomClassId: u.homeroomClassId,
      studentIds: u.studentIds,
      isFirebaseAuth: Boolean(prev?.isFirebaseAuth && role === 'ADMIN'),
      isDemoSession: !(prev?.isFirebaseAuth && role === 'ADMIN'),
    }));
    setCurrentPage(role === 'PARENT' ? 'parent-portal' : 'dashboard');
  };

  const signOutAll = async () => {
    if (firebaseUser) {
      await logoutFirebase();
    }
    setActiveUser(null);
    setSelectedStudentId(null);
    setSelectedClassId(null);
    setSelectedViolationId(null);
    setCurrentPage('dashboard');
  };

  const navigate = (page: PageRoute, opts?: { studentId?: string; classId?: string }) => {
    if (opts?.studentId) setSelectedStudentId(opts.studentId);
    if (opts?.classId) setSelectedClassId(opts.classId);
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Compute live score metrics per student
  const currentMonthKey = getCurrentMonthKey();

  const studentMetricsMap = useMemo<Record<string, StudentMetrics>>(() => {
    const map: Record<string, StudentMetrics> = {};
    students.forEach((stu) => {
      const stuRecordsMonth = violationRecords.filter(
        (v) => v.studentId === stu.id && v.monthKey === currentMonthKey && v.status !== 'CANCELLED',
      );
      const deducted = stuRecordsMonth.reduce((sum, v) => sum + (v.pointsDeducted > 0 ? v.pointsDeducted : 0), 0);
      const adjusted = scoreAdjustments
        .filter((a) => a.studentId === stu.id && a.monthKey === currentMonthKey)
        .reduce((sum, a) => sum + a.delta, 0);
      const currentScore = Math.max(0, Math.min(100, settings.monthlyBaseScore - deducted + adjusted));
      const repeatCountMonth = stuRecordsMonth.filter((v) => v.isRepeat).length;
      const positiveCountMonth = positiveRecords.filter(
        (p) => p.studentId === stu.id && p.monthKey === currentMonthKey,
      ).length;
      const openAlertsCount = alerts.filter((a) => a.studentId === stu.id && a.status !== 'RESOLVED').length;

      const reasons: string[] = [];
      if (currentScore < settings.warningThreshold) reasons.push(`Điểm tháng (${currentScore}) dưới ngưỡng ${settings.warningThreshold}`);
      else if (currentScore < settings.adjustThreshold) reasons.push(`Điểm tháng (${currentScore}) ở vùng cần lưu ý`);
      if (repeatCountMonth > 0) reasons.push(`Có ${repeatCountMonth} hành vi tái phạm`);
      if (stuRecordsMonth.some((v) => v.level >= 3)) reasons.push('Có sự việc cấp độ 3–4 cần đồng hành');

      map[stu.id] = {
        student: stu,
        currentScore,
        deductedThisMonth: deducted,
        adjustedThisMonth: adjusted,
        violationCountMonth: stuRecordsMonth.length,
        repeatCountMonth,
        positiveCountMonth,
        openAlertsCount,
        needsAttention: reasons.length > 0,
        attentionReason: reasons.join(' · ') || 'Ổn định',
      };
    });
    return map;
  }, [students, violationRecords, scoreAdjustments, positiveRecords, alerts, settings, currentMonthKey]);

  // Strict RBAC visibility selectors
  const visibleStudents = useMemo(() => {
    if (!activeUser) return [];
    if (activeUser.role === 'ADMIN' || activeUser.role === 'GVBM') return students;
    if (activeUser.role === 'GVCN') {
      return students.filter(
        (s) => s.classId === activeUser.homeroomClassId || s.homeroomTeacherId === activeUser.uid,
      );
    }
    // PARENT strictly sees ONLY their own linked children
    return students.filter(
      (s) => s.parentUserId === activeUser.uid || (activeUser.studentIds ?? []).includes(s.id),
    );
  }, [activeUser, students]);

  const visibleStudentIdSet = useMemo(() => new Set(visibleStudents.map((s) => s.id)), [visibleStudents]);

  const visibleClasses = useMemo(() => {
    if (!activeUser) return [];
    if (activeUser.role === 'ADMIN' || activeUser.role === 'GVBM') return classes;
    if (activeUser.role === 'GVCN') {
      return classes.filter((c) => c.id === activeUser.homeroomClassId || c.homeroomTeacherId === activeUser.uid);
    }
    const parentClassIds = new Set(visibleStudents.map((s) => s.classId));
    return classes.filter((c) => parentClassIds.has(c.id));
  }, [activeUser, classes, visibleStudents]);

  const visibleViolations = useMemo(() => {
    if (!activeUser) return [];
    if (activeUser.role === 'ADMIN') return violationRecords;
    if (activeUser.role === 'GVBM') {
      return violationRecords.filter((v) => v.reporterId === activeUser.uid);
    }
    if (activeUser.role === 'GVCN') {
      return violationRecords.filter(
        (v) => v.classId === activeUser.homeroomClassId || v.homeroomTeacherId === activeUser.uid || v.reporterId === activeUser.uid,
      );
    }
    return violationRecords.filter((v) => visibleStudentIdSet.has(v.studentId));
  }, [activeUser, violationRecords, visibleStudentIdSet]);

  const visibleAlerts = useMemo(() => {
    if (!activeUser) return [];
    if (activeUser.role === 'ADMIN') return alerts;
    if (activeUser.role === 'GVCN') return alerts.filter((a) => visibleStudentIdSet.has(a.studentId));
    if (activeUser.role === 'PARENT') return alerts.filter((a) => visibleStudentIdSet.has(a.studentId));
    return [];
  }, [activeUser, alerts, visibleStudentIdSet]);

  const visibleInterventions = useMemo(() => {
    if (!activeUser) return [];
    if (activeUser.role === 'ADMIN') return interventions;
    return interventions.filter((i) => visibleStudentIdSet.has(i.studentId));
  }, [activeUser, interventions, visibleStudentIdSet]);

  const visibleCommitments = useMemo(() => {
    if (!activeUser) return [];
    if (activeUser.role === 'ADMIN') return commitments;
    return commitments.filter((c) => visibleStudentIdSet.has(c.studentId));
  }, [activeUser, commitments, visibleStudentIdSet]);

  const visiblePositive = useMemo(() => {
    if (!activeUser) return [];
    if (activeUser.role === 'ADMIN') return positiveRecords;
    if (activeUser.role === 'GVBM') return positiveRecords.filter((p) => p.recorderId === activeUser.uid);
    return positiveRecords.filter((p) => visibleStudentIdSet.has(p.studentId));
  }, [activeUser, positiveRecords, visibleStudentIdSet]);

  const visibleNotifications = useMemo(() => {
    if (!activeUser) return [];
    if (activeUser.role === 'ADMIN') return notifications;
    return notifications.filter(
      (n) => n.recipientId === activeUser.uid || (n.studentId && visibleStudentIdSet.has(n.studentId) && n.recipientRole === activeUser.role),
    );
  }, [activeUser, notifications, visibleStudentIdSet]);

  const unreadNotificationsCount = useMemo(
    () => visibleNotifications.filter((n) => n.status !== 'READ').length,
    [visibleNotifications],
  );

  // =========================================================================
  // MUTATIONS WITH FULL BUSINESS LOGIC & AUDIT LOGGING
  // =========================================================================
  const createViolationRecords: AppContextValue['createViolationRecords'] = async (payload) => {
    const vc = violationCodes.find((c) => c.id === payload.violationCodeId);
    if (!vc) throw new Error('Không tìm thấy mã hành vi.');
    const reporterId = activeUser?.uid ?? 'demo-gvbm-1';
    const reporterName = activeUser?.displayName ?? 'Giáo viên';
    const monthKey = payload.occurredAt.slice(0, 7) || currentMonthKey;
    const points = vc.points >= 0 ? vc.points : 0;

    let created = 0;
    let skippedDuplicates = 0;

    for (const sid of payload.studentIds) {
      const stu = students.find((s) => s.id === sid);
      if (!stu) continue;

      // Duplicate submission guard (within 3 minutes for same student & violation code)
      const occTime = new Date(payload.occurredAt).getTime();
      const duplicate = violationRecords.some(
        (v) =>
          v.studentId === sid &&
          v.violationCodeId === vc.id &&
          v.status !== 'CANCELLED' &&
          Math.abs(new Date(v.occurredAt).getTime() - occTime) < 3 * 60 * 1000,
      );
      if (duplicate) {
        skippedDuplicates += 1;
        continue;
      }

      // Repeat detection within repeatWindowDays
      const windowMs = (vc.repeatWindowDays || settings.repeatWindowDays) * 86400000;
      const priorSame = violationRecords.filter(
        (v) =>
          v.studentId === sid &&
          v.violationCodeId === vc.id &&
          v.status !== 'CANCELLED' &&
          occTime - new Date(v.occurredAt).getTime() <= windowMs,
      );
      const repeatCount = priorSame.length + 1;
      const isRepeat = repeatCount >= (vc.repeatThreshold || settings.repeatThresholdCount);

      const id = makeId('vr');
      const recordCode = `SV-${monthKey.replace('-', '').slice(2)}-${String(violationRecords.length + created + 1).padStart(3, '0')}`;
      const autoVerified = activeUser?.role === 'ADMIN' || (activeUser?.role === 'GVCN' && vc.level <= 2);

      const newRecord: ViolationRecord = {
        id,
        recordCode,
        studentId: stu.id,
        studentCode: stu.studentCode,
        studentName: stu.fullName,
        classId: stu.classId,
        className: stu.className,
        grade: stu.grade,
        homeroomTeacherId: stu.homeroomTeacherId,
        parentUserId: stu.parentUserId,
        violationCodeId: vc.id,
        violationCode: vc.code,
        violationNameVi: vc.nameVi,
        violationNameEn: vc.nameEn,
        level: vc.level,
        groupName: vc.groupName,
        pointsDeducted: points,
        occurredAt: payload.occurredAt,
        location: clampText(payload.location, 100),
        description: clampText(payload.description, 1000),
        evidenceNote: clampText(payload.evidenceNote, 400),
        note: clampText(payload.note, 500),
        reporterId,
        reporterName,
        status: autoVerified ? 'VERIFIED' : 'PENDING_VERIFICATION',
        isRepeat,
        repeatCount,
        verifiedBy: autoVerified ? reporterName : undefined,
        schoolYearId: settings.activeSchoolYearId,
        semester: settings.activeSemester,
        monthKey,
        timeline: [
          {
            at: new Date().toISOString(),
            actor: reporterName,
            label: 'Ghi nhận sự việc',
            detail: `${vc.code} tại ${payload.location}`,
          },
          ...(autoVerified
            ? [{ at: new Date().toISOString(), actor: reporterName, label: 'Đã xác minh trực tiếp' }]
            : []),
        ],
        isDemo: !canPersistToFirestore,
        createdAt: new Date().toISOString(),
        createdBy: reporterId,
      };

      setViolationRecords((prev) => [newRecord, ...prev]);
      const { id: _id, timeline: _tl, ...fsPayload } = newRecord;
      await persistDoc('violationRecords', id, fsPayload as unknown as Record<string, unknown>, true);

      // Alert generation check
      const projectedScore = Math.max(0, (studentMetricsMap[stu.id]?.currentScore ?? 100) - points);
      if (isRepeat || vc.level >= 3 || projectedScore < settings.adjustThreshold) {
        const alertId = makeId('al');
        const severity: AlertItem['severity'] =
          projectedScore < settings.warningThreshold || vc.level === 4
            ? 'CRITICAL'
            : vc.level === 3
              ? 'HIGH'
              : 'WARNING';
        const reasonText = isRepeat
          ? `Ghi nhận tái phạm mã ${vc.code} lần thứ ${repeatCount} trong chu kỳ theo dõi.`
          : vc.level >= 3
            ? `Ghi nhận sự việc cấp độ ${vc.level} (${vc.code}) cần xác minh và đồng hành sớm.`
            : `Điểm hành vi tháng dự kiến giảm xuống ${projectedScore} điểm.`;
        const newAlert: AlertItem = {
          id: alertId,
          studentId: stu.id,
          studentName: stu.fullName,
          classId: stu.classId,
          className: stu.className,
          homeroomTeacherId: stu.homeroomTeacherId,
          parentUserId: stu.parentUserId,
          type: isRepeat ? `Hành vi tái phạm (${vc.code})` : vc.level >= 3 ? `Sự việc cấp độ ${vc.level}` : 'Điểm cần lưu ý',
          severity,
          reason: reasonText,
          suggestedAction: vc.guidance || 'Trao đổi lắng nghe học sinh và phối hợp phụ huynh.',
          assigneeName: stu.homeroomTeacherName || 'GVCN',
          status: 'OPEN',
          isDemo: !canPersistToFirestore,
          createdAt: new Date().toISOString(),
        };
        setAlerts((prev) => [newAlert, ...prev]);
        const { id: _aid, ...alertFs } = newAlert;
        await persistDoc('alerts', alertId, alertFs as unknown as Record<string, unknown>, true);
      }

      // Notification rule check (respect requireVerifyForSevereNotify)
      const holdSevere = vc.level >= 3 && settings.requireVerifyForSevereNotify && !autoVerified;
      if (vc.notifyParent && !holdSevere) {
        const nId = makeId('ntf');
        const newNotif: NotificationItem = {
          id: nId,
          recipientId: stu.parentUserId,
          recipientRole: 'PARENT',
          recipientName: stu.parentName || 'Phụ huynh',
          studentId: stu.id,
          studentName: stu.fullName,
          classId: stu.classId,
          title: `Thông báo phối hợp giáo dục — ${stu.fullName} (${stu.className})`,
          body: `Sự việc ${vc.code} (${vc.nameVi}) được ghi nhận lúc ${new Date(payload.occurredAt).toLocaleString('vi-VN')} tại ${payload.location}.`,
          coordinationNote: vc.guidance,
          status: 'SENT',
          parentAcknowledged: false,
          isDemo: !canPersistToFirestore,
          createdAt: new Date().toISOString(),
        };
        setNotifications((prev) => [newNotif, ...prev]);
        const { id: _nid, ...notifFs } = newNotif;
        await persistDoc('notifications', nId, notifFs as unknown as Record<string, unknown>, true);
      } else if (holdSevere) {
        const nId = makeId('ntf');
        const gvcnNotif: NotificationItem = {
          id: nId,
          recipientId: stu.homeroomTeacherId,
          recipientRole: 'GVCN',
          recipientName: stu.homeroomTeacherName || 'GVCN',
          studentId: stu.id,
          studentName: stu.fullName,
          classId: stu.classId,
          title: `Cần xác minh sự việc cấp độ ${vc.level} — ${recordCode}`,
          body: `${reporterName} ghi nhận sự việc ${vc.code} của học sinh ${stu.fullName}. Thông báo phụ huynh đang chờ xác minh theo quy trình.`,
          status: 'SENT',
          isDemo: !canPersistToFirestore,
          createdAt: new Date().toISOString(),
        };
        setNotifications((prev) => [gvcnNotif, ...prev]);
        const { id: _nid, ...notifFs } = gvcnNotif;
        await persistDoc('notifications', nId, notifFs as unknown as Record<string, unknown>, true);
      }

      await writeAuditLog({
        action: 'CREATE_VIOLATION',
        objectType: 'violationRecords',
        objectId: id,
        objectLabel: `${recordCode} (${stu.fullName})`,
        beforeSummary: 'Không có',
        afterSummary: `${vc.code} · -${points} điểm · ${newRecord.status}`,
        reason: payload.note || 'Ghi nhận hành vi nhanh',
      });

      created += 1;
    }

    if (created > 0) {
      addToast(
        'success',
        `Đã ghi nhận ${created} bản ghi hành vi.${skippedDuplicates > 0 ? ` Bỏ qua ${skippedDuplicates} bản ghi trùng lặp.` : ''}`,
      );
    } else if (skippedDuplicates > 0) {
      addToast('info', 'Bản ghi trùng lặp trong 3 phút vừa qua đã được chặn tự động.');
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
    const nextPoints = extra?.pointsDeducted !== undefined ? extra.pointsDeducted : existing.pointsDeducted;
    const statusLabelMap: Record<ViolationRecord['status'], string> = {
      PENDING_VERIFICATION: 'Chờ xác minh',
      VERIFIED: 'Đã xác minh',
      ADJUSTED: 'Đã điều chỉnh',
      EXPLANATION_REQUESTED: 'Yêu cầu giải trình',
      CANCELLED: 'Đã hủy bản ghi',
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

    // If severe violation just became VERIFIED, dispatch parent notification now
    if (status === 'VERIFIED' && existing.status === 'PENDING_VERIFICATION' && existing.level >= 3) {
      const nId = makeId('ntf');
      const parentNotif: NotificationItem = {
        id: nId,
        recipientId: existing.parentUserId,
        recipientRole: 'PARENT',
        recipientName: students.find((s) => s.id === existing.studentId)?.parentName || 'Phụ huynh',
        studentId: existing.studentId,
        studentName: existing.studentName,
        classId: existing.classId,
        title: `Thông báo sự việc đã xác minh — ${existing.studentName} (${existing.className})`,
        body: `Sự việc ${existing.violationCode} (${existing.violationNameVi}) đã được ${actor} xác minh khách quan. Ghi chú: ${reason}`,
        coordinationNote: 'Quý phụ huynh có thể gửi ý kiến phối hợp trực tiếp trên Cổng phụ huynh.',
        status: 'SENT',
        parentAcknowledged: false,
        isDemo: !canPersistToFirestore,
        createdAt: new Date().toISOString(),
      };
      setNotifications((prev) => [parentNotif, ...prev]);
      const { id: _nid, ...notifFs } = parentNotif;
      await persistDoc('notifications', nId, notifFs as unknown as Record<string, unknown>, true);
    }

    await writeAuditLog({
      action: `VIOLATION_${status}`,
      objectType: 'violationRecords',
      objectId: recordId,
      objectLabel: `${existing.recordCode} (${existing.studentName})`,
      beforeSummary: `${existing.status} (-${existing.pointsDeducted}đ)`,
      afterSummary: `${status} (-${nextPoints}đ)`,
      reason,
    });
    addToast('success', `Đã cập nhật trạng thái sự việc ${existing.recordCode} sang "${statusLabelMap[status]}".`);
  };

  const addViolationFeedback: AppContextValue['addViolationFeedback'] = async (recordId, fields) => {
    const existing = violationRecords.find((v) => v.id === recordId);
    if (!existing) return;
    const actor = activeUser?.displayName ?? 'Người dùng';
    const nextTimeline = [...(existing.timeline ?? [])];
    if (fields.studentExplanation) {
      nextTimeline.push({ at: new Date().toISOString(), actor, label: 'Cập nhật giải trình học sinh', detail: fields.studentExplanation });
    }
    if (fields.parentFeedback) {
      nextTimeline.push({ at: new Date().toISOString(), actor, label: 'Phụ huynh gửi phản hồi', detail: fields.parentFeedback });
    }
    const patch: Record<string, unknown> = {};
    if (fields.studentExplanation !== undefined) patch.studentExplanation = clampText(fields.studentExplanation, 800);
    if (fields.parentFeedback !== undefined) patch.parentFeedback = clampText(fields.parentFeedback, 800);

    setViolationRecords((prev) =>
      prev.map((v) => (v.id === recordId ? { ...v, ...patch, timeline: nextTimeline } : v)),
    );
    await persistDoc('violationRecords', recordId, patch, false);
    await writeAuditLog({
      action: 'ADD_VIOLATION_FEEDBACK',
      objectType: 'violationRecords',
      objectId: recordId,
      objectLabel: existing.recordCode,
      afterSummary: fields.parentFeedback ? 'Phụ huynh đã phản hồi' : 'Đã cập nhật giải trình học sinh',
      reason: 'Phối hợp trao đổi thông tin',
    });
    addToast('success', 'Đã lưu phản hồi / giải trình thành công.');
  };

  const saveStudent: AppContextValue['saveStudent'] = async (student) => {
    const isCreate = !student.id;
    const id = student.id || makeId('stu');
    const cls = classes.find((c) => c.id === student.classId);
    const full: Student = {
      ...student,
      id,
      studentCode: clampText(student.studentCode, 32),
      fullName: clampText(student.fullName, 120),
      className: cls?.code || student.className,
      grade: cls?.grade || student.grade,
      homeroomTeacherId: cls?.homeroomTeacherId || student.homeroomTeacherId || 'demo-gvcn-10a1',
      homeroomTeacherName: cls?.homeroomTeacherName || student.homeroomTeacherName || '',
      parentUserId: student.parentUserId || makeId('parent'),
      schoolYearId: student.schoolYearId || settings.activeSchoolYearId,
      previousMonthScore: student.previousMonthScore ?? 100,
      isDemo: !canPersistToFirestore,
    };

    setStudents((prev) => (isCreate ? [full, ...prev] : prev.map((s) => (s.id === id ? full : s))));
    const { id: _id, studentEmail: _se, parentEmail: _pe, parentPhone: _pp, monthlyHistory: _mh, ...fsData } = full;
    await persistDoc('students', id, fsData as unknown as Record<string, unknown>, isCreate);
    await writeAuditLog({
      action: isCreate ? 'CREATE_STUDENT' : 'UPDATE_STUDENT',
      objectType: 'students',
      objectId: id,
      objectLabel: `${full.studentCode} - ${full.fullName}`,
      afterSummary: `Lớp ${full.className} · Trạng thái ${full.status}`,
      reason: isCreate ? 'Thêm học sinh mới' : 'Cập nhật hồ sơ học sinh',
    });
    addToast('success', isCreate ? `Đã thêm học sinh ${full.fullName}.` : `Đã cập nhật hồ sơ ${full.fullName}.`);
  };

  const bulkImportStudents: AppContextValue['bulkImportStudents'] = async (rows) => {
    let added = 0;
    const existingCodes = new Set(students.map((s) => s.studentCode.toLowerCase()));
    for (const row of rows) {
      if (!row.studentCode || !row.fullName || existingCodes.has(row.studentCode.toLowerCase())) continue;
      existingCodes.add(row.studentCode.toLowerCase());
      await saveStudent(row);
      added += 1;
    }
    addToast('success', `Đã nhập thành công ${added} học sinh từ tệp Excel.`);
    return added;
  };

  const deleteStudent: AppContextValue['deleteStudent'] = async (studentId) => {
    const target = students.find((s) => s.id === studentId);
    if (!target) return;
    setStudents((prev) => prev.map((s) => (s.id === studentId ? { ...s, status: 'INACTIVE' } : s)));
    await persistDoc('students', studentId, { status: 'INACTIVE' }, false);
    await writeAuditLog({
      action: 'ARCHIVE_STUDENT',
      objectType: 'students',
      objectId: studentId,
      objectLabel: target.fullName,
      beforeSummary: target.status,
      afterSummary: 'INACTIVE (Lưu trữ, giữ nguyên lịch sử)',
      reason: 'Lưu trữ hồ sơ học sinh theo quyền quản trị',
    });
    addToast('info', `Đã chuyển hồ sơ ${target.fullName} sang trạng thái lưu trữ (giữ nguyên dữ liệu lịch sử).`);
  };

  const saveClassRoom: AppContextValue['saveClassRoom'] = async (cls) => {
    const isCreate = !cls.id;
    const id = cls.id || makeId('cls');
    const full: ClassRoom = {
      ...cls,
      id,
      code: clampText(cls.code, 32),
      name: clampText(cls.name, 64),
      grade: clampText(cls.grade, 16),
      schoolYearId: cls.schoolYearId || settings.activeSchoolYearId,
      isDemo: !canPersistToFirestore,
    };
    setClasses((prev) => (isCreate ? [full, ...prev] : prev.map((c) => (c.id === id ? full : c))));
    const { id: _id, ...fsData } = full;
    await persistDoc('classes', id, fsData as unknown as Record<string, unknown>, isCreate);
    await writeAuditLog({
      action: isCreate ? 'CREATE_CLASS' : 'UPDATE_CLASS',
      objectType: 'classes',
      objectId: id,
      objectLabel: full.name,
      afterSummary: `${full.grade} · GVCN: ${full.homeroomTeacherName}`,
      reason: 'Quản lý danh mục lớp học',
    });
    addToast('success', isCreate ? `Đã tạo lớp ${full.name}.` : `Đã cập nhật lớp ${full.name}.`);
  };

  const saveTeacher: AppContextValue['saveTeacher'] = async (tch) => {
    const isCreate = !tch.id;
    const id = tch.id || makeId('tch');
    const full: Teacher = {
      ...tch,
      id,
      code: clampText(tch.code, 32),
      fullName: clampText(tch.fullName, 120),
      subject: clampText(tch.subject, 80),
      isDemo: !canPersistToFirestore,
    };
    setTeachers((prev) => (isCreate ? [full, ...prev] : prev.map((t) => (t.id === id ? full : t))));
    const { id: _id, email: _e, ...fsData } = full;
    await persistDoc('teachers', id, fsData as unknown as Record<string, unknown>, isCreate);
    await writeAuditLog({
      action: isCreate ? 'CREATE_TEACHER' : 'UPDATE_TEACHER',
      objectType: 'teachers',
      objectId: id,
      objectLabel: full.fullName,
      afterSummary: `${full.role} · Bộ môn ${full.subject}`,
      reason: 'Cập nhật hồ sơ giáo viên',
    });
    addToast('success', isCreate ? `Đã thêm giáo viên ${full.fullName}.` : `Đã cập nhật giáo viên ${full.fullName}.`);
  };

  const saveUserAccount: AppContextValue['saveUserAccount'] = async (usr) => {
    const isCreate = !usr.id;
    const id = usr.id || makeId('usr');
    const full: UserAccount = {
      ...usr,
      id,
      uid: usr.uid || id,
      displayName: clampText(usr.displayName, 120),
      email: clampText(usr.email, 160),
      isDemo: !canPersistToFirestore,
    };
    setUsers((prev) => (isCreate ? [full, ...prev] : prev.map((u) => (u.id === id ? full : u))));
    const { id: _id, ...fsData } = full;
    await persistDoc('users', id, fsData as unknown as Record<string, unknown>, isCreate);
    await writeAuditLog({
      action: isCreate ? 'CREATE_USER' : 'UPDATE_USER',
      objectType: 'users',
      objectId: id,
      objectLabel: full.displayName,
      afterSummary: `Vai trò ${full.role} · Trạng thái ${full.status}`,
      reason: 'Quản trị tài khoản & phân quyền RBAC',
    });
    addToast('success', `Đã lưu tài khoản ${full.displayName}.`);
  };

  const saveSchoolYear: AppContextValue['saveSchoolYear'] = async (sy) => {
    const isCreate = !sy.id;
    const id = sy.id || makeId('sy');
    const full: SchoolYear = { ...sy, id, isDemo: !canPersistToFirestore };
    setSchoolYears((prev) => (isCreate ? [full, ...prev] : prev.map((y) => (y.id === id ? full : y))));
    const { id: _id, ...fsData } = full;
    await persistDoc('schoolYears', id, fsData as unknown as Record<string, unknown>, isCreate);
    await writeAuditLog({
      action: isCreate ? 'CREATE_SCHOOL_YEAR' : 'UPDATE_SCHOOL_YEAR',
      objectType: 'schoolYears',
      objectId: id,
      objectLabel: full.name,
      afterSummary: `Trạng thái: ${full.status}`,
      reason: 'Quản lý năm học & học kỳ (không xóa lịch sử)',
    });
    addToast('success', `Đã lưu ${full.name}.`);
  };

  const saveViolationCode: AppContextValue['saveViolationCode'] = async (vc) => {
    const isCreate = !vc.id;
    const id = vc.id || makeId('vc');
    const existing = violationCodes.find((x) => x.id === id);
    const full: ViolationCode = {
      ...vc,
      id,
      code: clampText(vc.code, 32),
      nameVi: clampText(vc.nameVi, 240),
      nameEn: clampText(vc.nameEn, 240),
      version: existing ? existing.version + 1 : 1,
      isDemo: !canPersistToFirestore,
    };
    setViolationCodes((prev) => (isCreate ? [full, ...prev] : prev.map((c) => (c.id === id ? full : c))));
    const { id: _id, ...fsData } = full;
    await persistDoc('violationCodes', id, fsData as unknown as Record<string, unknown>, isCreate);
    await writeAuditLog({
      action: isCreate ? 'CREATE_VIOLATION_CODE' : 'UPDATE_VIOLATION_CODE',
      objectType: 'violationCodes',
      objectId: id,
      objectLabel: `${full.code} - ${full.nameVi}`,
      beforeSummary: existing ? `Điểm: ${existing.points < 0 ? 'Chưa cấu hình' : existing.points} · v${existing.version}` : 'Mới',
      afterSummary: `Điểm: ${full.points < 0 ? 'Chưa cấu hình' : full.points} · v${full.version}`,
      reason: 'Cập nhật Ngân hàng mã lỗi',
    });
    addToast('success', `Đã lưu mã hành vi ${full.code} (phiên bản v${full.version}).`);
  };

  const bulkImportViolationCodes: AppContextValue['bulkImportViolationCodes'] = async (rows) => {
    let count = 0;
    for (const row of rows) {
      if (!row.code || !row.nameVi) continue;
      const existing = violationCodes.find((c) => c.code.toLowerCase() === row.code.toLowerCase());
      await saveViolationCode({ ...row, id: existing?.id });
      count += 1;
    }
    addToast('success', `Đã nhập ${count} mã hành vi từ Excel (giữ nguyên mã gốc, điểm chưa cấu hình giữ trạng thái chờ Admin).`);
    return count;
  };

  const createScoreAdjustment: AppContextValue['createScoreAdjustment'] = async ({
    studentId,
    delta,
    reason,
    monthKey,
  }) => {
    const stu = students.find((s) => s.id === studentId);
    if (!stu) return;
    const id = makeId('adj');
    const adj: ScoreAdjustment = {
      id,
      studentId: stu.id,
      studentName: stu.fullName,
      classId: stu.classId,
      homeroomTeacherId: stu.homeroomTeacherId,
      parentUserId: stu.parentUserId,
      monthKey: monthKey || currentMonthKey,
      delta,
      reason: clampText(reason, 500),
      isDemo: !canPersistToFirestore,
      createdAt: new Date().toISOString(),
      createdBy: activeUser?.uid ?? 'demo-admin',
    };
    setScoreAdjustments((prev) => [adj, ...prev]);
    const { id: _id, ...fsData } = adj;
    await persistDoc('scoreAdjustments', id, fsData as unknown as Record<string, unknown>, true);
    await writeAuditLog({
      action: 'ADJUST_SCORE',
      objectType: 'scoreAdjustments',
      objectId: id,
      objectLabel: `${stu.fullName} (${stu.className})`,
      afterSummary: `Điều chỉnh ${delta > 0 ? '+' : ''}${delta} điểm tháng ${adj.monthKey}`,
      reason,
    });
    addToast('success', `Đã ghi nhận điều chỉnh ${delta > 0 ? '+' : ''}${delta} điểm cho ${stu.fullName}.`);
  };

  const resetMonthlyScores: AppContextValue['resetMonthlyScores'] = async (reason) => {
    const updatedStudents = students.map((s) => {
      const current = studentMetricsMap[s.id]?.currentScore ?? 100;
      const hist = [...(s.monthlyHistory ?? []), { month: currentMonthKey, score: current }];
      return { ...s, previousMonthScore: current, monthlyHistory: hist };
    });
    setStudents(updatedStudents);
    await writeAuditLog({
      action: 'MONTHLY_SCORE_SNAPSHOT',
      objectType: 'monthlyScores',
      objectId: currentMonthKey,
      objectLabel: `Chốt kỳ điểm tháng ${currentMonthKey}`,
      afterSummary: `Lưu trữ lịch sử ${students.length} học sinh, chuẩn bị khởi tạo đầu tháng 100 điểm`,
      reason,
    });
    addToast('success', `Đã chốt lịch sử điểm tháng ${currentMonthKey} (không xóa dữ liệu cũ).`);
  };

  const updateAlertStatus: AppContextValue['updateAlertStatus'] = async (alertId, status, note) => {
    const existing = alerts.find((a) => a.id === alertId);
    if (!existing) return;
    setAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId
          ? { ...a, status, suggestedAction: note ? `${a.suggestedAction} | Ghi chú: ${note}` : a.suggestedAction }
          : a,
      ),
    );
    await persistDoc('alerts', alertId, { status }, false);
    await writeAuditLog({
      action: 'UPDATE_ALERT',
      objectType: 'alerts',
      objectId: alertId,
      objectLabel: `${existing.type} (${existing.studentName})`,
      beforeSummary: existing.status,
      afterSummary: status,
      reason: note || 'Cập nhật tiến độ xử lý cảnh báo',
    });
    addToast('success', 'Đã cập nhật trạng thái cảnh báo hỗ trợ.');
  };

  const saveIntervention: AppContextValue['saveIntervention'] = async (item) => {
    const isCreate = !item.id;
    const id = item.id || makeId('int');
    const stu = students.find((s) => s.id === item.studentId);
    const full: InterventionItem = {
      ...item,
      id,
      studentName: stu?.fullName || item.studentName,
      classId: stu?.classId || item.classId,
      className: stu?.className || item.className,
      homeroomTeacherId: stu?.homeroomTeacherId || item.homeroomTeacherId || 'demo-gvcn-10a1',
      parentUserId: stu?.parentUserId || item.parentUserId || 'demo-parent-1',
      ownerName: item.ownerName || activeUser?.displayName || 'GVCN',
      isDemo: !canPersistToFirestore,
    };
    setInterventions((prev) => (isCreate ? [full, ...prev] : prev.map((i) => (i.id === id ? full : i))));
    const { id: _id, ...fsData } = full;
    await persistDoc('interventions', id, fsData as unknown as Record<string, unknown>, isCreate);
    await writeAuditLog({
      action: isCreate ? 'CREATE_INTERVENTION' : 'UPDATE_INTERVENTION',
      objectType: 'interventions',
      objectId: id,
      objectLabel: `${full.title} (${full.studentName})`,
      afterSummary: `${full.category} · Tiến độ ${full.progress}% · ${full.status}`,
      reason: 'Quản lý can thiệp và hỗ trợ giáo dục',
    });
    addToast('success', isCreate ? 'Đã tạo bản ghi hỗ trợ giáo dục.' : 'Đã cập nhật tiến độ hỗ trợ.');
  };

  const saveCommitment: AppContextValue['saveCommitment'] = async (item) => {
    const isCreate = !item.id;
    const id = item.id || makeId('cmt');
    const stu = students.find((s) => s.id === item.studentId);
    const full: CommitmentItem = {
      ...item,
      id,
      studentName: stu?.fullName || item.studentName,
      classId: stu?.classId || item.classId,
      className: stu?.className || item.className,
      homeroomTeacherId: stu?.homeroomTeacherId || item.homeroomTeacherId || 'demo-gvcn-10a1',
      parentUserId: stu?.parentUserId || item.parentUserId || 'demo-parent-1',
      isDemo: !canPersistToFirestore,
    };
    setCommitments((prev) => (isCreate ? [full, ...prev] : prev.map((c) => (c.id === id ? full : c))));
    const { id: _id, ...fsData } = full;
    await persistDoc('commitments', id, fsData as unknown as Record<string, unknown>, isCreate);
    await writeAuditLog({
      action: isCreate ? 'CREATE_COMMITMENT' : 'UPDATE_COMMITMENT',
      objectType: 'commitments',
      objectId: id,
      objectLabel: `Cam kết — ${full.studentName}`,
      afterSummary: `Hạn ${full.dueDate} · ${full.status}`,
      reason: 'Quản lý cam kết giáo dục',
    });
    addToast('success', isCreate ? 'Đã lập bản cam kết giáo dục.' : 'Đã cập nhật bản cam kết.');
  };

  const confirmCommitmentByParent: AppContextValue['confirmCommitmentByParent'] = async (commitId, comment) => {
    setCommitments((prev) =>
      prev.map((c) => (c.id === commitId ? { ...c, parentConfirmed: true, parentComment: comment } : c)),
    );
    await persistDoc('commitments', commitId, { parentConfirmed: true, parentComment: clampText(comment, 600) }, false);
    addToast('success', 'Đã xác nhận đồng hành cùng cam kết của con.');
  };

  const createPositiveRecord: AppContextValue['createPositiveRecord'] = async (item) => {
    const id = makeId('pos');
    const stu = students.find((s) => s.id === item.studentId);
    if (!stu) return;
    const full: PositiveRecord = {
      ...item,
      id,
      studentName: stu.fullName,
      classId: stu.classId,
      className: stu.className,
      homeroomTeacherId: stu.homeroomTeacherId,
      parentUserId: stu.parentUserId,
      recorderId: activeUser?.uid ?? 'demo-gvcn-10a1',
      recorderName: activeUser?.displayName ?? 'Giáo viên',
      monthKey: item.occurredAt.slice(0, 7) || currentMonthKey,
      isDemo: !canPersistToFirestore,
      createdAt: new Date().toISOString(),
    };
    setPositiveRecords((prev) => [full, ...prev]);
    const { id: _id, ...fsData } = full;
    await persistDoc('positiveRecords', id, fsData as unknown as Record<string, unknown>, true);

    // Notify parent of positive recognition
    const nId = makeId('ntf');
    const notif: NotificationItem = {
      id: nId,
      recipientId: stu.parentUserId,
      recipientRole: 'PARENT',
      recipientName: stu.parentName || 'Phụ huynh',
      studentId: stu.id,
      studentName: stu.fullName,
      classId: stu.classId,
      title: `Ghi nhận hành vi tích cực (${full.category}) — ${stu.fullName}`,
      body: full.content,
      coordinationNote: 'Nhà trường trân trọng chia sẻ tin vui tích cực của em đến Quý phụ huynh.',
      status: 'SENT',
      parentAcknowledged: false,
      isDemo: !canPersistToFirestore,
      createdAt: new Date().toISOString(),
    };
    setNotifications((prev) => [notif, ...prev]);
    const { id: _nid, ...nFs } = notif;
    await persistDoc('notifications', nId, nFs as unknown as Record<string, unknown>, true);

    await writeAuditLog({
      action: 'CREATE_POSITIVE_RECORD',
      objectType: 'positiveRecords',
      objectId: id,
      objectLabel: `${stu.fullName} · ${full.category}`,
      afterSummary: full.content.slice(0, 140),
      reason: 'Ghi nhận hành vi tích cực',
    });
    addToast('success', `Đã ghi nhận hành vi tích cực cho ${stu.fullName} và gửi tin vui tới phụ huynh!`);
  };

  const createNotification: AppContextValue['createNotification'] = async (item) => {
    const id = makeId('ntf');
    const full: NotificationItem = {
      ...item,
      id,
      isDemo: !canPersistToFirestore,
      createdAt: new Date().toISOString(),
    };
    setNotifications((prev) => [full, ...prev]);
    const { id: _id, ...fsData } = full;
    await persistDoc('notifications', id, fsData as unknown as Record<string, unknown>, true);
    addToast('success', `Đã gửi thông báo đến ${full.recipientName}.`);
  };

  const markNotificationRead: AppContextValue['markNotificationRead'] = async (notifId, parentReply) => {
    setNotifications((prev) =>
      prev.map((n) =>
        n.id === notifId
          ? {
              ...n,
              status: 'READ',
              parentAcknowledged: true,
              parentReply: parentReply !== undefined ? parentReply : n.parentReply,
            }
          : n,
      ),
    );
    await persistDoc(
      'notifications',
      notifId,
      {
        status: 'READ',
        parentAcknowledged: true,
        ...(parentReply !== undefined ? { parentReply: clampText(parentReply, 800) } : {}),
      },
      false,
    );
    if (parentReply) {
      addToast('success', 'Đã gửi phản hồi phối hợp tới Giáo viên chủ nhiệm.');
    }
  };

  const updateSystemSettings: AppContextValue['updateSystemSettings'] = async (next, reason) => {
    const merged: SystemSetting = { ...settings, ...next, id: 'default' };
    setSettings(merged);
    const { id: _id, ...fsData } = merged;
    await persistDoc('systemSettings', 'default', fsData as unknown as Record<string, unknown>, true);
    await writeAuditLog({
      action: 'UPDATE_SYSTEM_SETTINGS',
      objectType: 'systemSettings',
      objectId: 'default',
      objectLabel: 'Cấu hình toàn hệ thống',
      afterSummary: `Điểm gốc ${merged.monthlyBaseScore} · Ngưỡng ${merged.goodThreshold}/${merged.adjustThreshold}/${merged.warningThreshold}`,
      reason,
    });
    addToast('success', 'Đã lưu cấu hình hệ thống.');
  };

  return (
    <AppContext.Provider
      value={{
        authReady,
        firebaseUser,
        activeUser,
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
        signInGoogle,
        enterDemoRole,
        switchPreviewRole,
        signOutAll,
        seedDemoDataToFirestore,
        users,
        schoolYears,
        classes,
        teachers,
        students,
        violationCodes,
        violationRecords,
        scoreAdjustments,
        alerts,
        notifications,
        interventions,
        commitments,
        positiveRecords,
        auditLogs,
        settings,
        visibleStudents,
        visibleClasses,
        visibleViolations,
        visibleAlerts,
        visibleInterventions,
        visibleCommitments,
        visiblePositive,
        visibleNotifications,
        studentMetricsMap,
        unreadNotificationsCount,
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
        saveSchoolYear,
        saveViolationCode,
        bulkImportViolationCodes,
        createScoreAdjustment,
        resetMonthlyScores,
        updateAlertStatus,
        saveIntervention,
        saveCommitment,
        confirmCommitmentByParent,
        createPositiveRecord,
        createNotification,
        markNotificationRead,
        updateSystemSettings,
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
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
