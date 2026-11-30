import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Database,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Unlock,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  LEVEL_RANGE_LABELS,
  MONTHLY_RANK_TIERS,
  PARENT_TEMPLATE_VARIABLES,
  SchoolYear,
  SystemSetting,
  Teacher,
  TeacherMode,
  UserAccount,
  UserRole,
  renderParentMessageTemplate,
} from '../types';
import {
  Button,
  Card,
  EmptyState,
  FieldLabel,
  Modal,
  inputCls,
} from '../components/ui/Primitives';
import { exportJsonBackup } from '../utils/excel';

type AdminSection = 'teachers' | 'users' | 'school-years' | 'settings' | 'audit-logs';

const ROLE_LABELS: Record<UserRole, string> = {
  BGH: 'BGH',
  GVCN: 'GVCN',
  GVBM: 'GVBM',
  ADMIN: 'Quản trị hệ thống',
  PARENT: 'PHHS',
};

export const AdminPage: React.FC<{ section: AdminSection }> = ({ section }) => {
  const {
    teachers,
    users,
    classes,
    schoolYears,
    students,
    violationCodes,
    violationRecords,
    auditLogs,
    settings,
    activeUser,
    hasEnvTeacherPassword,
    saveTeacher,
    saveUserAccount,
    resetUserPassword,
    saveSchoolYear,
    updateSystemSettings,
    seedDemoDataToFirestore,
  } = useApp();

  const [search, setSearch] = useState('');

  // Teacher modal & auto account provisioning (session-only temporary password, never stored in localStorage)
  const [tchOpen, setTchOpen] = useState(false);
  const [tchForm, setTchForm] = useState<Partial<Teacher>>({});
  const [tchAutoAccount, setTchAutoAccount] = useState(true);
  const [tchBatchPassword, setTchBatchPassword] = useState('');
  const [tchModalPassword, setTchModalPassword] = useState('');
  const [showTchBatchPwd, setShowTchBatchPwd] = useState(false);
  const [showTchModalPwd, setShowTchModalPwd] = useState(false);
  const [tchError, setTchError] = useState('');
  const [tchSaving, setTchSaving] = useState(false);
  const [lastProvisionedNotice, setLastProvisionedNotice] = useState<{
    fullName: string;
    username: string;
    roleLabel: string;
  } | null>(null);

  // User modal
  const [usrOpen, setUsrOpen] = useState(false);
  const [usrForm, setUsrForm] = useState<Partial<UserAccount>>({});
  const [usrInitialPassword, setUsrInitialPassword] = useState('');
  const [showUsrPwd, setShowUsrPwd] = useState(false);
  const [usrError, setUsrError] = useState('');
  const [usrSaving, setUsrSaving] = useState(false);
  const [studentFilter, setStudentFilter] = useState('');

  // Reset password modal
  const [resetTarget, setResetTarget] = useState<UserAccount | null>(null);
  const [resetTempPassword, setResetTempPassword] = useState('');
  const [showResetPwd, setShowResetPwd] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetSaving, setResetSaving] = useState(false);

  // School Year modal
  const [syOpen, setSyOpen] = useState(false);
  const [syForm, setSyForm] = useState<Partial<SchoolYear>>({});

  // Settings form state
  const [cfg, setCfg] = useState<SystemSetting>(settings);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter(
      (l) =>
        !q ||
        l.actorName.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        (l.objectLabel || '').toLowerCase().includes(q) ||
        (l.reason || '').toLowerCase().includes(q),
    );
  }, [auditLogs, search]);

  if (activeUser?.role !== 'ADMIN') {
    return (
      <Card>
        <EmptyState
          title="Không có quyền truy cập khu vực Quản trị"
          description="Chỉ tài khoản Quản trị viên (Admin) mới được phép quản lý tài khoản, phân công giáo viên, cấu hình mẫu thông báo và Audit Log."
        />
      </Card>
    );
  }

  const toggleClassId = (list: string[] | undefined, classId: string): string[] => {
    const cur = list || [];
    return cur.includes(classId) ? cur.filter((id) => id !== classId) : [...cur, classId];
  };

  const generateSecureTempPassword = (length = 8): string => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    const bytes = new Uint8Array(length);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  };

  const normalizeCodeToUsername = (code: string | undefined): string =>
    (code || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._@-]/g, '')
      .slice(0, 80);

  // =========================================================================
  // 1. TEACHERS MANAGEMENT (GVCN / GVBM / BGH / ADMIN)
  // =========================================================================
  if (section === 'teachers') {
    const list = teachers.filter(
      (t) =>
        !search.trim() ||
        t.fullName.toLowerCase().includes(search.toLowerCase()) ||
        t.subject.toLowerCase().includes(search.toLowerCase()) ||
        t.code.toLowerCase().includes(search.toLowerCase()),
    );

    const findLinkedAccount = (t: Partial<Teacher>): UserAccount | undefined => {
      const uname = normalizeCodeToUsername(t.code);
      return users.find(
        (u) =>
          (t.userId && (u.uid === t.userId || u.id === t.userId)) ||
          (uname && u.username?.toLowerCase() === uname),
      );
    };

    const modalLinkedAccount = findLinkedAccount(tchForm);
    const derivedModalUsername = normalizeCodeToUsername(tchForm.code);

    const getTeacherModes = (t: Partial<Teacher>): TeacherMode[] => {
      if (t.role !== 'GVCN' && t.role !== 'GVBM') return [];
      if (Array.isArray(t.teacherRoles) && t.teacherRoles.length > 0) return t.teacherRoles;
      return t.role === 'GVCN' ? ['GVCN', 'GVBM'] : ['GVBM'];
    };

    const toggleTeacherMode = (mode: TeacherMode) => {
      setTchForm((prev) => {
        const cur = Array.isArray(prev.teacherRoles) ? prev.teacherRoles : getTeacherModes(prev);
        const next = cur.includes(mode) ? cur.filter((m) => m !== mode) : [...cur, mode];
        const ordered: TeacherMode[] = [];
        if (next.includes('GVCN')) ordered.push('GVCN');
        if (next.includes('GVBM')) ordered.push('GVBM');
        return {
          ...prev,
          teacherRoles: ordered,
          role: ordered.includes('GVCN') ? 'GVCN' : 'GVBM',
        };
      });
    };

    const openTeacherModal = (teacher?: Teacher) => {
      if (teacher) {
        const isTeacherAcc = teacher.role === 'GVCN' || teacher.role === 'GVBM';
        setTchForm({
          ...teacher,
          teacherRoles: isTeacherAcc ? getTeacherModes(teacher) : undefined,
        });
      } else {
        const nextNum = String(teachers.length + 1).padStart(3, '0');
        setTchForm({
          code: `GV${nextNum}`,
          fullName: '',
          role: 'GVCN',
          teacherRoles: ['GVCN', 'GVBM'],
          subject: '',
          homeroomClassId: '',
          assignedClassIds: [],
          status: 'ACTIVE',
        });
      }
      setTchAutoAccount(true);
      setTchModalPassword(tchBatchPassword);
      setShowTchModalPwd(false);
      setTchError('');
      setTchOpen(true);
    };

    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-[#172B4D]">Quản lý Giáo viên & Phân công</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Phân công GVCN/GVBM và tự động tạo tài khoản đăng nhập bằng Mã GV (bắt buộc đổi mật khẩu ở lần đầu).
            </p>
          </div>
          <Button onClick={() => openTeacherModal()}>
            <Plus className="w-4 h-4" />
            Thêm giáo viên
          </Button>
        </div>

        {/* Session Onboarding Temporary Password Bar (stored in Admin memory only, never hardcoded) */}
        <Card padding="sm" className="bg-[#F8FBFF] border border-blue-100">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <KeyRound className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
              <div className="text-xs text-[#172B4D]">
                <p className="font-bold">
                  Tự động tạo tài khoản đăng nhập bằng Mã GV (VD: <span className="font-mono">GV007</span> → <span className="font-mono">gv007</span>)
                </p>
                <p className="text-slate-600 mt-0.5">
                  {hasEnvTeacherPassword
                    ? 'Máy chủ đã cấu hình sẵn mật khẩu khởi tạo GV (TEACHER_INITIAL_PASSWORD). Bạn vẫn có thể nhập mật khẩu tạm thời riêng cho phiên này bên phải.'
                    : 'Nhập mật khẩu tạm thời cho phiên tạo giáo viên này (tối thiểu 6 ký tự). Khi giáo viên đăng nhập lần đầu sẽ bắt buộc đổi sang mật khẩu cá nhân mới.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="relative w-52">
                <input
                  type={showTchBatchPwd ? 'text' : 'password'}
                  value={tchBatchPassword}
                  onChange={(e) => setTchBatchPassword(e.target.value)}
                  placeholder="MK tạm thời cho phiên này..."
                  className={`${inputCls} pr-9 text-xs py-2`}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowTchBatchPwd((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Hiện hoặc ẩn mật khẩu tạm thời"
                >
                  {showTchBatchPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTchBatchPassword(generateSecureTempPassword(8));
                  setShowTchBatchPwd(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#172B4D] cursor-pointer whitespace-nowrap"
                title="Sinh mật khẩu tạm thời ngẫu nhiên an toàn"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#2563EB]" />
                Tạo ngẫu nhiên
              </button>
            </div>
          </div>
        </Card>

        {lastProvisionedNotice && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Đã tự động tạo 1 tài khoản duy nhất cho <strong>{lastProvisionedNotice.fullName}</strong>: tên đăng nhập{' '}
                <strong className="font-mono px-1.5 py-0.5 rounded bg-white border border-emerald-200">
                  {lastProvisionedNotice.username}
                </strong>{' '}
                (phân hệ <strong>{lastProvisionedNotice.roleLabel}</strong>). Giáo viên sẽ bắt buộc đổi sang mật khẩu riêng ở lần đăng nhập đầu tiên.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLastProvisionedNotice(null)}
              className="text-xs font-bold text-emerald-700 hover:underline self-end sm:self-center cursor-pointer shrink-0"
            >
              Đóng
            </button>
          </div>
        )}

        <Card padding="sm">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã GV, họ tên hoặc bộ môn..."
              className={`${inputCls} pl-9`}
            />
          </div>
        </Card>

        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-4">Mã GV</th>
                  <th className="py-3 px-4">Họ và tên</th>
                  <th className="py-3 px-4">Tài khoản đăng nhập</th>
                  <th className="py-3 px-4">Vai trò</th>
                  <th className="py-3 px-4">Bộ môn</th>
                  <th className="py-3 px-4">Lớp CN / Lớp giảng dạy</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((t) => {
                  const assignedLabels = (t.assignedClassIds || [])
                    .map((cid) => classes.find((c) => c.id === cid)?.code)
                    .filter(Boolean);
                  const linkedAcc = findLinkedAccount(t);
                  const expectedUsername = normalizeCodeToUsername(t.code);

                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs font-bold">{t.code}</td>
                      <td className="py-3 px-4 font-semibold text-[#172B4D]">{t.fullName}</td>
                      <td className="py-3 px-4 text-xs">
                        {linkedAcc ? (
                          <div className="flex flex-col gap-0.5">
                            <span className="font-mono font-bold text-[#172B4D]">
                              {linkedAcc.username}
                            </span>
                            <span
                              className={`text-[10.5px] font-semibold ${
                                linkedAcc.mustChangePassword ? 'text-amber-700' : 'text-[#16A34A]'
                              }`}
                            >
                              {linkedAcc.mustChangePassword
                                ? 'Chờ đổi MK lần đầu'
                                : 'Đã kích hoạt'}
                            </span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openTeacherModal(t)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            Tạo TK ({expectedUsername || 'mã GV'})
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-bold text-[#2563EB]">
                        {t.role === 'GVCN' || t.role === 'GVBM'
                          ? getTeacherModes(t).join(' · ')
                          : t.role}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{t.subject}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {t.homeroomClassName && (
                          <span className="font-bold text-[#172B4D] mr-2">
                            CN: {t.homeroomClassName}
                          </span>
                        )}
                        {assignedLabels.length > 0 ? (
                          <span>Dạy: {assignedLabels.join(', ')}</span>
                        ) : (
                          !t.homeroomClassName && '—'
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold text-[#16A34A]">{t.status}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openTeacherModal(t)}
                          className="text-xs font-semibold text-[#3B82F6] hover:underline cursor-pointer"
                        >
                          Phân công / Sửa
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Modal
          open={tchOpen}
          onClose={() => setTchOpen(false)}
          title={tchForm.id ? 'Cập nhật giáo viên & phân công' : 'Thêm giáo viên'}
          maxWidth="max-w-lg"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setTchError('');
              if (!tchForm.code?.trim() || !tchForm.fullName?.trim() || !tchForm.subject?.trim()) {
                setTchError('Vui lòng nhập đầy đủ Mã giáo viên, Họ tên và Môn giảng dạy.');
                return;
              }

              const isTeacherAcc = tchForm.role === 'GVCN' || tchForm.role === 'GVBM';
              const selectedModes = isTeacherAcc ? tchForm.teacherRoles || [] : [];
              if (isTeacherAcc && selectedModes.length === 0) {
                setTchError('Vui lòng chọn ít nhất 1 phân hệ cho giáo viên (GVCN và/hoặc GVBM).');
                return;
              }

              const willCreateAccount = !modalLinkedAccount && tchAutoAccount;
              const effectivePwd = tchModalPassword.trim();
              if (willCreateAccount && !hasEnvTeacherPassword && effectivePwd.length < 6) {
                setTchError(
                  'Vui lòng nhập mật khẩu tạm thời (tối thiểu 6 ký tự) hoặc bấm "Tạo ngẫu nhiên" để tự tạo tài khoản cho giáo viên.',
                );
                return;
              }

              const hasGvcn = selectedModes.includes('GVCN');
              const hasGvbm = selectedModes.includes('GVBM');
              const cls = hasGvcn ? classes.find((c) => c.id === tchForm.homeroomClassId) : undefined;
              const resolvedRole: Teacher['role'] = isTeacherAcc
                ? hasGvcn
                  ? 'GVCN'
                  : 'GVBM'
                : tchForm.role || 'BGH';

              setTchSaving(true);
              const res = await saveTeacher(
                {
                  id: tchForm.id,
                  code: tchForm.code.trim(),
                  fullName: tchForm.fullName.trim(),
                  role: resolvedRole,
                  teacherRoles: isTeacherAcc ? selectedModes : undefined,
                  subject: tchForm.subject.trim(),
                  homeroomClassId: cls?.id,
                  homeroomClassName: cls?.code,
                  assignedClassIds: hasGvbm ? tchForm.assignedClassIds || [] : [],
                  userId: tchForm.userId,
                  status: tchForm.status || 'ACTIVE',
                },
                {
                  autoProvisionAccount: tchAutoAccount,
                  initialPassword: effectivePwd || undefined,
                },
              );
              setTchSaving(false);

              if (!res.ok) {
                setTchError(res.error || 'Không thể lưu giáo viên.');
                return;
              }

              if (effectivePwd && !tchBatchPassword) {
                setTchBatchPassword(effectivePwd);
              }

              if (res.createdUsername) {
                setLastProvisionedNotice({
                  fullName: tchForm.fullName.trim(),
                  username: res.createdUsername,
                  roleLabel: isTeacherAcc ? selectedModes.join(' + ') : ROLE_LABELS[resolvedRole],
                });
              }

              setTchOpen(false);
            }}
            className="space-y-4"
          >
            {tchError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{tchError}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <FieldLabel required>Mã giáo viên</FieldLabel>
                <input
                  required
                  value={tchForm.code || ''}
                  onChange={(e) => setTchForm((p) => ({ ...p, code: e.target.value }))}
                  placeholder="VD: GV007"
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <FieldLabel required>Nhóm tài khoản</FieldLabel>
                <select
                  value={
                    tchForm.role === 'GVCN' || tchForm.role === 'GVBM'
                      ? 'TEACHER'
                      : tchForm.role || 'TEACHER'
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'TEACHER') {
                      setTchForm((p) => ({
                        ...p,
                        role: 'GVCN',
                        teacherRoles:
                          p.teacherRoles && p.teacherRoles.length > 0
                            ? p.teacherRoles
                            : ['GVCN', 'GVBM'],
                      }));
                    } else {
                      setTchForm((p) => ({
                        ...p,
                        role: val as 'BGH' | 'ADMIN',
                        teacherRoles: undefined,
                      }));
                    }
                  }}
                  className={inputCls}
                >
                  <option value="TEACHER">Giáo viên (GVCN / GVBM)</option>
                  <option value="BGH">BGH (Ban Giám Hiệu)</option>
                  <option value="ADMIN">ADMIN (Quản trị)</option>
                </select>
              </div>
            </div>

            {(tchForm.role === 'GVCN' || tchForm.role === 'GVBM') && (
              <div className="p-3.5 rounded-xl bg-slate-50/90 border border-slate-200/90 space-y-2.5">
                <FieldLabel required>
                  Phân hệ giáo viên được truy cập (dùng chung 1 tài khoản)
                </FieldLabel>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                      (tchForm.teacherRoles || []).includes('GVCN')
                        ? 'bg-[#EAF2FF] border-[#2563EB] text-[#0B2249]'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={(tchForm.teacherRoles || []).includes('GVCN')}
                      onChange={() => toggleTeacherMode('GVCN')}
                    />
                    <div className="text-xs">
                      <span className="font-bold block">Giáo viên Chủ nhiệm (GVCN)</span>
                      <span className="text-[11px] text-slate-500">Quản lý lớp CN, điểm tháng, TT22</span>
                    </div>
                  </label>
                  <label
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                      (tchForm.teacherRoles || []).includes('GVBM')
                        ? 'bg-[#EAF9EE] border-[#16A34A] text-[#0B2249]'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={(tchForm.teacherRoles || []).includes('GVBM')}
                      onChange={() => toggleTeacherMode('GVBM')}
                    />
                    <div className="text-xs">
                      <span className="font-bold block">Giáo viên Bộ môn (GVBM)</span>
                      <span className="text-[11px] text-slate-500">Ghi nhận lỗi nhanh các lớp dạy</span>
                    </div>
                  </label>
                </div>
              </div>
            )}

            <div>
              <FieldLabel required>Họ và tên</FieldLabel>
              <input
                required
                value={tchForm.fullName || ''}
                onChange={(e) => setTchForm((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="VD: Thầy Nguyễn Văn Minh"
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel required>Môn giảng dạy</FieldLabel>
                <input
                  required
                  value={tchForm.subject || ''}
                  onChange={(e) => setTchForm((p) => ({ ...p, subject: e.target.value }))}
                  placeholder="VD: Toán học, Ngữ văn..."
                  className={inputCls}
                />
              </div>
              {(tchForm.role === 'GVCN' || tchForm.role === 'GVBM') &&
                (tchForm.teacherRoles || []).includes('GVCN') && (
                  <div>
                    <FieldLabel>Lớp chủ nhiệm (GVCN)</FieldLabel>
                    <select
                      value={tchForm.homeroomClassId || ''}
                      onChange={(e) => setTchForm((p) => ({ ...p, homeroomClassId: e.target.value }))}
                      className={inputCls}
                    >
                      <option value="">Chọn lớp chủ nhiệm...</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          Lớp {c.code} ({c.educationLevel})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
            </div>

            {(tchForm.role === 'GVCN' || tchForm.role === 'GVBM') &&
              (tchForm.teacherRoles || []).includes('GVBM') && (
                <div>
                  <FieldLabel>Các lớp phân công giảng dạy (GVBM)</FieldLabel>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50/70 max-h-36 overflow-y-auto">
                    {classes.map((c) => {
                      const checked = (tchForm.assignedClassIds || []).includes(c.id);
                      return (
                        <label
                          key={c.id}
                          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                            checked
                              ? 'bg-[#EAF2FF] border-[#3B82F6] text-[#172B4D]'
                              : 'bg-white border-slate-200 text-slate-600'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setTchForm((p) => ({
                                ...p,
                                assignedClassIds: toggleClassId(p.assignedClassIds, c.id),
                              }))
                            }
                          />
                          {c.code}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

            {/* Automatic Login Account Provisioning Box */}
            <div className="p-3.5 rounded-xl bg-[#F8FBFF] border border-blue-200/70 space-y-3">
              {modalLinkedAccount ? (
                <div className="flex items-start gap-2 text-xs text-[#172B4D]">
                  <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">
                      Đã liên kết tài khoản đăng nhập:{' '}
                      <span className="font-mono text-[#2563EB]">{modalLinkedAccount.username}</span>
                    </p>
                    <p className="text-slate-500 mt-0.5">
                      Mọi thay đổi vai trò, môn học và lớp phân công sẽ tự động đồng bộ sang tài khoản này.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tchAutoAccount}
                      onChange={(e) => setTchAutoAccount(e.target.checked)}
                      className="mt-0.5"
                    />
                    <div className="text-xs text-[#172B4D]">
                      <span className="font-bold">
                        Tự động tạo tài khoản đăng nhập theo Mã GV:{' '}
                        <span className="font-mono text-[#2563EB]">
                          {derivedModalUsername || '(nhập Mã GV)'}
                        </span>
                      </span>
                      <p className="text-slate-500 mt-0.5">
                        Giáo viên sẽ bắt buộc đổi sang mật khẩu cá nhân ngay ở lần đăng nhập đầu tiên.
                      </p>
                    </div>
                  </label>

                  {tchAutoAccount && (
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <FieldLabel required={!hasEnvTeacherPassword}>
                          Mật khẩu tạm thời ban đầu (tối thiểu 6 ký tự)
                        </FieldLabel>
                        <button
                          type="button"
                          onClick={() => {
                            setTchModalPassword(generateSecureTempPassword(8));
                            setShowTchModalPwd(true);
                          }}
                          className="text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer inline-flex items-center gap-1"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Tạo ngẫu nhiên
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          type={showTchModalPwd ? 'text' : 'password'}
                          required={!hasEnvTeacherPassword}
                          minLength={6}
                          value={tchModalPassword}
                          onChange={(e) => setTchModalPassword(e.target.value)}
                          placeholder={
                            hasEnvTeacherPassword
                              ? 'Để trống để dùng MK khởi tạo từ biến môi trường...'
                              : 'Nhập mật khẩu tạm thời bàn giao cho GV...'
                          }
                          className={`${inputCls} pr-10 bg-white`}
                          autoComplete="new-password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowTchModalPwd((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                          aria-label="Hiện hoặc ẩn mật khẩu"
                        >
                          {showTchModalPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button type="button" variant="secondary" onClick={() => setTchOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={tchSaving}>
                {tchSaving
                  ? 'Đang lưu...'
                  : !modalLinkedAccount && tchAutoAccount
                    ? 'Lưu & Tự động tạo TK'
                    : 'Lưu phân công'}
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // =========================================================================
  // 2. USER ACCOUNTS, 5-ROLE RBAC & SECURE PASSWORD RESET
  // =========================================================================
  if (section === 'users') {
    const filteredUsers = users.filter(
      (u) =>
        !search.trim() ||
        (u.username || '').toLowerCase().includes(search.toLowerCase()) ||
        u.displayName.toLowerCase().includes(search.toLowerCase()) ||
        u.email.toLowerCase().includes(search.toLowerCase()) ||
        u.role.toLowerCase().includes(search.toLowerCase()),
    );

    const toggleStudentId = (list: string[] | undefined, sid: string): string[] => {
      const cur = list || [];
      return cur.includes(sid) ? cur.filter((id) => id !== sid) : [...cur, sid];
    };

    const filteredStudentsForParent = students.filter((s) => {
      const q = studentFilter.trim().toLowerCase();
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q)
      );
    });

    const getUserTeacherModes = (u: Partial<UserAccount>): TeacherMode[] => {
      if (u.role !== 'GVCN' && u.role !== 'GVBM') return [];
      if (Array.isArray(u.teacherRoles) && u.teacherRoles.length > 0) return u.teacherRoles;
      return u.role === 'GVCN' ? ['GVCN', 'GVBM'] : ['GVBM'];
    };

    const toggleUserTeacherMode = (mode: TeacherMode) => {
      setUsrForm((prev) => {
        const cur = Array.isArray(prev.teacherRoles) ? prev.teacherRoles : getUserTeacherModes(prev);
        const next = cur.includes(mode) ? cur.filter((m) => m !== mode) : [...cur, mode];
        const ordered: TeacherMode[] = [];
        if (next.includes('GVCN')) ordered.push('GVCN');
        if (next.includes('GVBM')) ordered.push('GVBM');
        return {
          ...prev,
          teacherRoles: ordered,
          role: ordered.includes('GVCN') ? 'GVCN' : 'GVBM',
        };
      });
    };

    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-[#172B4D]">Quản lý Tài khoản & Phân quyền</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Mỗi giáo viên dùng 1 tài khoản duy nhất (kiêm GVCN và/hoặc GVBM); cùng các tài khoản BGH, Quản trị và PHHS.
            </p>
          </div>
          <Button
            onClick={() => {
              setUsrForm({
                username: '',
                displayName: '',
                email: '',
                role: 'GVCN',
                teacherRoles: ['GVCN', 'GVBM'],
                subject: '',
                homeroomClassId: '',
                assignedClassIds: [],
                studentIds: [],
                status: 'ACTIVE',
                mustChangePassword: true,
              });
              setUsrInitialPassword('');
              setShowUsrPwd(false);
              setUsrError('');
              setStudentFilter('');
              setUsrOpen(true);
            }}
          >
            <Plus className="w-4 h-4" />
            Tạo tài khoản
          </Button>
        </div>

        <Card padding="sm" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative max-w-md flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tài khoản (TK), họ tên, email hoặc vai trò..."
              className={`${inputCls} pl-9`}
            />
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200/80">
            <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0" />
            <span>Mật khẩu được mã hóa 1 chiều trên máy chủ; tài khoản mới hoặc cấp lại sẽ buộc đổi MK khi đăng nhập.</span>
          </div>
        </Card>

        {users.length <= 1 && (
          <div className="p-4 rounded-2xl bg-[#EAF2FF]/80 border border-blue-200/80 text-xs text-[#172B4D] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="font-bold">Chưa có tài khoản BGH / GVCN / GVBM / PHHS nào</p>
              <p className="text-slate-600 mt-0.5">
                Bấm nút <strong>Tạo tài khoản</strong> để cấp TK, mật khẩu khởi tạo và gán lớp chủ nhiệm, lớp giảng dạy hoặc học sinh cho phụ huynh.
              </p>
            </div>
          </div>
        )}

        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-4">Tài khoản (TK)</th>
                  <th className="py-3 px-4">Họ tên & Email</th>
                  <th className="py-3 px-4">Vai trò</th>
                  <th className="py-3 px-4">Phạm vi gán quyền</th>
                  <th className="py-3 px-4">Mật khẩu</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => {
                  const homeroomCls = u.homeroomClassId
                    ? classes.find((c) => c.id === u.homeroomClassId)?.code
                    : undefined;
                  const assignedLabels = (u.assignedClassIds || [])
                    .map((cid) => classes.find((c) => c.id === cid)?.code)
                    .filter(Boolean);
                  const linkedStudents = (u.studentIds || [])
                    .map((sid) => {
                      const st = students.find((s) => s.id === sid);
                      return st ? `${st.fullName} (${st.className})` : null;
                    })
                    .filter(Boolean);

                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs font-bold text-[#172B4D]">
                        {u.username || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#172B4D]">{u.displayName}</div>
                        <div className="text-[11px] text-slate-400">{u.email}</div>
                      </td>
                      <td className="py-3 px-4 text-xs font-bold text-[#2563EB]">
                        {u.role === 'GVCN' || u.role === 'GVBM'
                          ? getUserTeacherModes(u).join(' · ')
                          : ROLE_LABELS[u.role]}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-[260px]">
                        {(u.role === 'GVCN' || u.role === 'GVBM') && (
                          <div className="space-y-0.5">
                            {getUserTeacherModes(u).includes('GVCN') && (
                              <div>
                                {homeroomCls ? (
                                  <strong className="text-[#172B4D]">CN: Lớp {homeroomCls}</strong>
                                ) : (
                                  <span className="text-amber-600">Chưa gán lớp CN</span>
                                )}
                              </div>
                            )}
                            {getUserTeacherModes(u).includes('GVBM') && (
                              <div>
                                {u.subject ? `Môn ${u.subject} · ` : ''}
                                {assignedLabels.length > 0
                                  ? `Dạy: ${assignedLabels.join(', ')}`
                                  : 'Tất cả lớp bộ môn'}
                              </div>
                            )}
                          </div>
                        )}
                        {u.role === 'PARENT' && (
                          <span>
                            {linkedStudents.length > 0
                              ? linkedStudents.join(', ')
                              : 'Chưa gắn học sinh'}
                          </span>
                        )}
                        {(u.role === 'BGH' || u.role === 'ADMIN') && (
                          <span className="text-slate-500">Toàn trường (THCS & THPT)</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {u.mustChangePassword ? (
                          <span className="inline-flex px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold">
                            Chờ đổi MK lần đầu
                          </span>
                        ) : (
                          <span className="text-slate-500">Đã thiết lập</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        <span className={u.status === 'ACTIVE' ? 'text-[#16A34A]' : 'text-red-600'}>
                          {u.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đã khóa'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-3 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            const isTeacherAcc = u.role === 'GVCN' || u.role === 'GVBM';
                            setUsrForm({
                              ...u,
                              teacherRoles: isTeacherAcc ? getUserTeacherModes(u) : undefined,
                            });
                            setUsrInitialPassword('');
                            setShowUsrPwd(false);
                            setUsrError('');
                            setStudentFilter('');
                            setUsrOpen(true);
                          }}
                          className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
                        >
                          Sửa / Phân quyền
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(u);
                            setResetTempPassword('');
                            setShowResetPwd(false);
                            setResetError('');
                          }}
                          className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:text-amber-900 cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          Cấp lại MK
                        </button>
                        {u.id !== activeUser?.uid && (
                          <button
                            type="button"
                            onClick={() =>
                              saveUserAccount({
                                ...u,
                                status: u.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE',
                              })
                            }
                            className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-[#172B4D] cursor-pointer"
                          >
                            {u.status === 'ACTIVE' ? (
                              <Lock className="w-3.5 h-3.5" />
                            ) : (
                              <Unlock className="w-3.5 h-3.5" />
                            )}
                            {u.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Create / Edit User Account Modal */}
        <Modal
          open={usrOpen}
          onClose={() => setUsrOpen(false)}
          title={usrForm.id ? 'Cập nhật tài khoản & phân quyền' : 'Tạo tài khoản mới'}
          maxWidth="max-w-lg"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setUsrError('');
              const uname = (usrForm.username || '').trim();
              if (uname.length < 3) {
                setUsrError('Tên tài khoản (TK) cần ít nhất 3 ký tự (không dấu, không khoảng trắng).');
                return;
              }
              if (!usrForm.displayName?.trim()) {
                setUsrError('Vui lòng nhập họ tên hiển thị.');
                return;
              }
              if (!usrForm.id && usrInitialPassword.length < 6) {
                setUsrError('Mật khẩu khởi tạo cần tối thiểu 6 ký tự.');
                return;
              }
              const isTeacherAcc = usrForm.role === 'GVCN' || usrForm.role === 'GVBM';
              const selectedModes = isTeacherAcc ? usrForm.teacherRoles || [] : [];
              if (isTeacherAcc && selectedModes.length === 0) {
                setUsrError('Vui lòng chọn ít nhất 1 phân hệ cho giáo viên (GVCN và/hoặc GVBM).');
                return;
              }
              const hasGvcn = selectedModes.includes('GVCN');
              const hasGvbm = selectedModes.includes('GVBM');
              const resolvedRole: UserRole = isTeacherAcc
                ? hasGvcn
                  ? 'GVCN'
                  : 'GVBM'
                : (usrForm.role as UserRole) || 'BGH';

              setUsrSaving(true);
              const res = await saveUserAccount({
                id: usrForm.id,
                uid: usrForm.uid || `uid-${Date.now()}`,
                username: uname,
                displayName: usrForm.displayName.trim(),
                email: (usrForm.email || '').trim(),
                role: resolvedRole,
                teacherRoles: isTeacherAcc ? selectedModes : undefined,
                homeroomClassId: hasGvcn ? usrForm.homeroomClassId || undefined : undefined,
                assignedClassIds: hasGvbm ? usrForm.assignedClassIds || [] : [],
                subject: isTeacherAcc ? (usrForm.subject || '').trim() : undefined,
                studentIds: resolvedRole === 'PARENT' ? usrForm.studentIds || [] : [],
                mustChangePassword: usrForm.id ? usrForm.mustChangePassword : true,
                status: usrForm.status || 'ACTIVE',
                initialPassword: usrForm.id ? undefined : usrInitialPassword,
              });
              setUsrSaving(false);
              if (!res.ok) {
                setUsrError(res.error || 'Không thể lưu tài khoản.');
                return;
              }
              setUsrOpen(false);
            }}
            className="space-y-4"
          >
            {usrError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{usrError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel required>Tài khoản (TK đăng nhập)</FieldLabel>
                <input
                  required
                  value={usrForm.username || ''}
                  onChange={(e) =>
                    setUsrForm((p) => ({
                      ...p,
                      username: e.target.value.replace(/\s+/g, '').toLowerCase(),
                    }))
                  }
                  placeholder="vd: gv001, bgh01, ph_hs01"
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <FieldLabel required>Nhóm vai trò</FieldLabel>
                <select
                  value={
                    usrForm.role === 'GVCN' || usrForm.role === 'GVBM'
                      ? 'TEACHER'
                      : usrForm.role || 'TEACHER'
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'TEACHER') {
                      setUsrForm((p) => ({
                        ...p,
                        role: 'GVCN',
                        teacherRoles:
                          p.teacherRoles && p.teacherRoles.length > 0
                            ? p.teacherRoles
                            : ['GVCN', 'GVBM'],
                      }));
                    } else {
                      setUsrForm((p) => ({
                        ...p,
                        role: val as UserRole,
                        teacherRoles: undefined,
                      }));
                    }
                  }}
                  className={inputCls}
                >
                  <option value="TEACHER">Giáo viên (GVCN / GVBM)</option>
                  <option value="BGH">BGH</option>
                  <option value="ADMIN">Quản trị hệ thống</option>
                  <option value="PARENT">PHHS</option>
                </select>
              </div>
            </div>

            {(usrForm.role === 'GVCN' || usrForm.role === 'GVBM') && (
              <div className="p-3.5 rounded-xl bg-slate-50/90 border border-slate-200/90 space-y-2.5">
                <FieldLabel required>
                  Phân hệ giáo viên được truy cập (1 tài khoản duy nhất)
                </FieldLabel>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                      (usrForm.teacherRoles || []).includes('GVCN')
                        ? 'bg-[#EAF2FF] border-[#2563EB] text-[#0B2249]'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={(usrForm.teacherRoles || []).includes('GVCN')}
                      onChange={() => toggleUserTeacherMode('GVCN')}
                    />
                    <div className="text-xs">
                      <span className="font-bold block">Giáo viên Chủ nhiệm (GVCN)</span>
                      <span className="text-[11px] text-slate-500">Quản lý lớp CN &amp; báo cáo</span>
                    </div>
                  </label>
                  <label
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                      (usrForm.teacherRoles || []).includes('GVBM')
                        ? 'bg-[#EAF9EE] border-[#16A34A] text-[#0B2249]'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={(usrForm.teacherRoles || []).includes('GVBM')}
                      onChange={() => toggleUserTeacherMode('GVBM')}
                    />
                    <div className="text-xs">
                      <span className="font-bold block">Giáo viên Bộ môn (GVBM)</span>
                      <span className="text-[11px] text-slate-500">Ghi nhận lỗi theo lớp dạy</span>
                    </div>
                  </label>
                </div>
              </div>
            )}

            {!usrForm.id && (
              <div>
                <FieldLabel required>Mật khẩu khởi tạo (tối thiểu 6 ký tự)</FieldLabel>
                <div className="relative">
                  <input
                    type={showUsrPwd ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={usrInitialPassword}
                    onChange={(e) => setUsrInitialPassword(e.target.value)}
                    placeholder="Nhập mật khẩu bàn giao cho người dùng"
                    className={`${inputCls} pr-10`}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowUsrPwd((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showUsrPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Người dùng sẽ được yêu cầu đổi mật khẩu mới ngay trong lần đăng nhập đầu tiên.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel required>Họ tên hiển thị</FieldLabel>
                <input
                  required
                  value={usrForm.displayName || ''}
                  onChange={(e) => setUsrForm((p) => ({ ...p, displayName: e.target.value }))}
                  placeholder="VD: Cô Nguyễn Thị Lan"
                  className={inputCls}
                />
              </div>
              <div>
                <FieldLabel>Email (không bắt buộc)</FieldLabel>
                <input
                  type="email"
                  value={usrForm.email || ''}
                  onChange={(e) => setUsrForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="lan.nt@school.edu.vn"
                  className={inputCls}
                />
              </div>
            </div>

            {(usrForm.role === 'GVCN' || usrForm.role === 'GVBM') &&
              (usrForm.teacherRoles || []).includes('GVCN') && (
                <div>
                  <FieldLabel required>Lớp chủ nhiệm (GVCN)</FieldLabel>
                  <select
                    required
                    value={usrForm.homeroomClassId || ''}
                    onChange={(e) => setUsrForm((p) => ({ ...p, homeroomClassId: e.target.value }))}
                    className={inputCls}
                  >
                    <option value="">Chọn lớp chủ nhiệm (THCS / THPT)</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        Lớp {c.code} ({c.educationLevel} · {c.grade})
                      </option>
                    ))}
                  </select>
                </div>
              )}

            {(usrForm.role === 'GVBM' || usrForm.role === 'GVCN') && (
              <div>
                <FieldLabel>Môn giảng dạy</FieldLabel>
                <input
                  value={usrForm.subject || ''}
                  onChange={(e) => setUsrForm((p) => ({ ...p, subject: e.target.value }))}
                  placeholder="VD: Toán học, Ngữ văn, Tiếng Anh..."
                  className={inputCls}
                />
              </div>
            )}

            {(usrForm.role === 'GVBM' || usrForm.role === 'GVCN') &&
              (usrForm.teacherRoles || []).includes('GVBM') && (
                <div>
                  <FieldLabel>Phân công lớp giảng dạy (GVBM)</FieldLabel>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50/70 max-h-36 overflow-y-auto">
                    {classes.map((c) => {
                      const checked = (usrForm.assignedClassIds || []).includes(c.id);
                      return (
                        <label
                          key={c.id}
                          className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-semibold cursor-pointer border ${
                            checked
                              ? 'bg-[#EAF2FF] border-[#3B82F6] text-[#172B4D]'
                              : 'bg-white border-slate-200 text-slate-600'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setUsrForm((p) => ({
                                ...p,
                                assignedClassIds: toggleClassId(p.assignedClassIds, c.id),
                              }))
                            }
                          />
                          {c.code}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

            {usrForm.role === 'PARENT' && (
              <div className="space-y-2">
                <FieldLabel required>
                  Gắn học sinh của phụ huynh ({(usrForm.studentIds || []).length} đã chọn)
                </FieldLabel>
                <input
                  type="search"
                  value={studentFilter}
                  onChange={(e) => setStudentFilter(e.target.value)}
                  placeholder="Tìm tên học sinh, mã HS hoặc lớp..."
                  className={inputCls}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 max-h-40 overflow-y-auto">
                  {filteredStudentsForParent.map((s) => {
                    const checked = (usrForm.studentIds || []).includes(s.id);
                    return (
                      <label
                        key={s.id}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer border ${
                          checked
                            ? 'bg-[#EAF2FF] border-[#3B82F6] text-[#172B4D] font-semibold'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setUsrForm((p) => ({
                              ...p,
                              studentIds: toggleStudentId(p.studentIds, s.id),
                            }))
                          }
                        />
                        <span className="truncate">
                          {s.fullName} <span className="text-slate-400">({s.className})</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {usrForm.id && (
              <div>
                <FieldLabel>Trạng thái tài khoản</FieldLabel>
                <select
                  value={usrForm.status || 'ACTIVE'}
                  onChange={(e) =>
                    setUsrForm((p) => ({ ...p, status: e.target.value as UserAccount['status'] }))
                  }
                  className={inputCls}
                >
                  <option value="ACTIVE">Đang hoạt động</option>
                  <option value="LOCKED">Tạm khóa</option>
                </select>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button type="button" variant="secondary" onClick={() => setUsrOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={usrSaving}>
                {usrSaving ? 'Đang lưu...' : usrForm.id ? 'Lưu thay đổi' : 'Tạo tài khoản'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* Secure Password Reset Modal */}
        <Modal
          open={Boolean(resetTarget)}
          onClose={() => setResetTarget(null)}
          title="Cấp lại mật khẩu tạm thời"
          maxWidth="max-w-md"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!resetTarget) return;
              setResetError('');
              if (resetTempPassword.length < 6) {
                setResetError('Mật khẩu tạm thời cần tối thiểu 6 ký tự.');
                return;
              }
              setResetSaving(true);
              const res = await resetUserPassword(resetTarget.id, resetTempPassword);
              setResetSaving(false);
              if (!res.ok) {
                setResetError(res.error || 'Không thể cấp lại mật khẩu.');
                return;
              }
              setResetTarget(null);
              setResetTempPassword('');
            }}
            className="space-y-4"
          >
            <p className="text-xs text-slate-600 leading-relaxed">
              Đặt mật khẩu tạm thời mới cho tài khoản{' '}
              <strong className="font-mono text-[#172B4D]">{resetTarget?.username}</strong> (
              {resetTarget?.displayName}). Người dùng sẽ bắt buộc đổi mật khẩu ở lần đăng nhập kế tiếp.
            </p>

            {resetError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{resetError}</span>
              </div>
            )}

            <div>
              <FieldLabel required>Mật khẩu tạm thời mới (tối thiểu 6 ký tự)</FieldLabel>
              <div className="relative">
                <input
                  type={showResetPwd ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={resetTempPassword}
                  onChange={(e) => setResetTempPassword(e.target.value)}
                  placeholder="Nhập mật khẩu tạm thời mới"
                  className={`${inputCls} pr-10`}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowResetPwd((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showResetPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button type="button" variant="secondary" onClick={() => setResetTarget(null)}>
                Hủy
              </Button>
              <Button type="submit" disabled={resetSaving}>
                {resetSaving ? 'Đang cấp lại...' : 'Xác nhận cấp lại MK'}
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // =========================================================================
  // 3. SCHOOL YEARS & SEMESTERS
  // =========================================================================
  if (section === 'school-years') {
    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-[#172B4D]">Quản lý Năm học & Học kỳ</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Chuyển đổi năm học linh hoạt, luôn bảo toàn toàn bộ lịch sử vi phạm và điểm văn minh các năm trước.
            </p>
          </div>
          <Button
            onClick={() => {
              setSyForm({
                code: '2027-2028',
                name: 'Năm học 2027 – 2028',
                startDate: '2027-09-05',
                endDate: '2028-05-31',
                status: 'UPCOMING',
                semesters: [
                  { id: 'HK1', name: 'Học kỳ I', startDate: '2027-09-05', endDate: '2028-01-15', status: 'UPCOMING' },
                  { id: 'HK2', name: 'Học kỳ II', startDate: '2028-01-18', endDate: '2028-05-31', status: 'UPCOMING' },
                ],
              });
              setSyOpen(true);
            }}
          >
            <Plus className="w-4 h-4" />
            Tạo năm học mới
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {schoolYears.map((sy) => (
            <Card key={sy.id} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#172B4D]">{sy.name}</h3>
                <span
                  className={`text-xs font-bold ${
                    sy.status === 'ACTIVE'
                      ? 'text-[#16A34A]'
                      : sy.status === 'UPCOMING'
                        ? 'text-[#3B82F6]'
                        : 'text-slate-400'
                  }`}
                >
                  {sy.status === 'ACTIVE'
                    ? 'Đang hoạt động'
                    : sy.status === 'UPCOMING'
                      ? 'Sắp tới'
                      : 'Lưu trữ'}
                </span>
              </div>
              <p className="text-xs text-slate-500 tabular-nums">
                Từ {sy.startDate} đến {sy.endDate}
              </p>
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                {(sy.semesters ?? []).map((sem) => (
                  <div key={sem.id} className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#172B4D]">{sem.name}</span>
                    <span className="text-slate-500 tabular-nums">
                      {sem.startDate} → {sem.endDate}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>

        <Modal open={syOpen} onClose={() => setSyOpen(false)} title="Tạo năm học mới" maxWidth="max-w-md">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!syForm.code || !syForm.name) return;
              await saveSchoolYear({
                code: syForm.code,
                name: syForm.name,
                startDate: syForm.startDate || '2027-09-05',
                endDate: syForm.endDate || '2028-05-31',
                status: syForm.status || 'UPCOMING',
                semesters: syForm.semesters || [],
              });
              setSyOpen(false);
            }}
            className="space-y-4"
          >
            <div>
              <FieldLabel required>Mã năm học</FieldLabel>
              <input
                required
                value={syForm.code || ''}
                onChange={(e) => setSyForm((p) => ({ ...p, code: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel required>Tên năm học</FieldLabel>
              <input
                required
                value={syForm.name || ''}
                onChange={(e) => setSyForm((p) => ({ ...p, name: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>Ngày bắt đầu</FieldLabel>
                <input
                  type="date"
                  value={syForm.startDate || ''}
                  onChange={(e) => setSyForm((p) => ({ ...p, startDate: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <FieldLabel>Ngày kết thúc</FieldLabel>
                <input
                  type="date"
                  value={syForm.endDate || ''}
                  onChange={(e) => setSyForm((p) => ({ ...p, endDate: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button type="button" variant="secondary" onClick={() => setSyOpen(false)}>
                Hủy
              </Button>
              <Button type="submit">Lưu năm học</Button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // =========================================================================
  // 4. SYSTEM SETTINGS, PARENT MESSAGE TEMPLATE & BACKUP
  // =========================================================================
  if (section === 'settings') {
    const samplePreview = renderParentMessageTemplate(cfg.notificationTemplate, {
      studentName: 'Nguyễn Minh Quân',
      className: '10A1',
      violationCode: 'L2-01',
      violationName: 'Đi học muộn không lý do',
      level: 2,
      points: 5,
      repeatCount: 2,
      remainingScore: 88,
      teacherName: 'Thầy Phạm Đức Anh',
      subject: 'Toán học',
      time: '07:20 27/11/2026',
    });

    const insertVar = (token: string) => {
      setCfg((p) => ({
        ...p,
        notificationTemplate: `${p.notificationTemplate}${p.notificationTemplate.endsWith(' ') ? '' : ' '}${token}`,
      }));
    };

    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D]">Cấu hình Hệ thống & Mẫu thông báo</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Thiết lập ngưỡng cảnh báo điểm văn minh, chỉnh sửa mẫu thông báo tự động gửi phụ huynh và sao lưu dữ liệu.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await updateSystemSettings(
              { ...cfg, monthlyBaseScore: 100 },
              'Cập nhật ngưỡng cảnh báo & mẫu thông báo phụ huynh',
            );
          }}
          className="space-y-5"
        >
          {/* Fixed Civilization Score Rules (VM01–VM47 · Mục II/V/VI) */}
          <Card className="space-y-4">
            <h2 className="text-base font-bold text-[#172B4D]">
              1. Quy tắc điểm văn minh & ngưỡng theo dõi (Bản hợp nhất VM01–VM47)
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="p-3 rounded-xl bg-[#EAF2FF] border border-blue-200/70">
                <p className="text-[11px] font-semibold text-[#1D4ED8]">Điểm khởi đầu tháng</p>
                <p className="text-xl font-extrabold text-[#172B4D] tabular-nums mt-0.5">100đ</p>
                <p className="text-[10px] text-slate-500">Trừ theo VM01–VM47, sàn 0đ</p>
              </div>
              {([1, 2, 3, 4] as const).map((lvl) => (
                <div key={lvl} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <p className="text-[11px] font-semibold text-slate-500">Lỗi Nhóm {lvl}</p>
                  <p className="text-base font-extrabold text-[#EF4444] tabular-nums mt-1">
                    {LEVEL_RANGE_LABELS[lvl]}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {lvl === 4 ? 'Theo dõi nội bộ + QĐ 67' : 'Tái phạm: 1,5× / 2×'}
                  </p>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                {MONTHLY_RANK_TIERS.map((t) => (
                  <div key={t.key} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-center">
                    <div className="text-[11px] font-extrabold text-[#172B4D]">{t.label}</div>
                    <div className="text-[11px] font-bold text-[#2563EB] tabular-nums mt-0.5">{t.rangeLabel}đ</div>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-slate-500">
                Các ngưỡng trên là mức cảnh báo và can thiệp trong hệ thống quản lý điểm văn minh, không phải xếp loại rèn luyện.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div>
                <FieldLabel>Ngưỡng Duy trì, phát huy (≥)</FieldLabel>
                <input
                  type="number"
                  min={50}
                  max={100}
                  value={cfg.goodThreshold}
                  onChange={(e) => setCfg((p) => ({ ...p, goodThreshold: Number(e.target.value) }))}
                  className={inputCls}
                />
              </div>
              <div>
                <FieldLabel>Ngưỡng Nhắc nhở, cải thiện (≥)</FieldLabel>
                <input
                  type="number"
                  min={30}
                  max={95}
                  value={cfg.adjustThreshold}
                  onChange={(e) => setCfg((p) => ({ ...p, adjustThreshold: Number(e.target.value) }))}
                  className={inputCls}
                />
              </div>
              <div>
                <FieldLabel>Ngưỡng Cảnh báo, phối hợp (≥)</FieldLabel>
                <input
                  type="number"
                  min={0}
                  max={85}
                  value={cfg.warningThreshold}
                  onChange={(e) => setCfg((p) => ({ ...p, warningThreshold: Number(e.target.value) }))}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F8FBFF] border border-blue-200/70 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.autoResetMonthlyEnabled !== false}
                  onChange={(e) =>
                    setCfg((p) => ({ ...p, autoResetMonthlyEnabled: e.target.checked }))
                  }
                  className="mt-0.5 w-4 h-4 accent-[#2563EB] rounded"
                />
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-[#172B4D]">
                    Tự động chốt điểm & reset toàn bộ học sinh về 100đ vào ngày 01 hàng tháng
                  </div>
                  <p className="text-xs text-slate-500">
                    Đúng 00:00 ngày 01 hàng tháng (giờ Việt Nam), hệ thống tự động lưu điểm tổng kết tháng cũ của từng học sinh vào Kho lưu trữ từng tháng và đặt lại 100đ cho chu kỳ mới (giữ nguyên toàn bộ lịch sử vi phạm).
                  </p>
                </div>
              </label>
            </div>
          </Card>

          {/* Editable Parent Notification Message Template */}
          <Card className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#172B4D]">
                2. Chỉnh sửa mẫu thông báo gửi Phụ huynh
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Khi GVBM/GVCN ghi nhận lỗi, hệ thống sẽ tự động điền thông tin theo mẫu này và cho phép giáo viên chỉnh sửa trước khi gửi.
              </p>
            </div>

            <div>
              <FieldLabel>Bấm để chèn biến tự động vào mẫu tin nhắn</FieldLabel>
              <div className="flex flex-wrap gap-1.5">
                {PARENT_TEMPLATE_VARIABLES.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => insertVar(v.key)}
                    className="px-2.5 py-1 rounded-lg bg-[#EAF2FF] hover:bg-blue-200/70 text-[#1D4ED8] text-xs font-semibold transition-colors cursor-pointer"
                    title={`Chèn ${v.key}`}
                  >
                    + {v.label} <span className="font-mono text-[10px] opacity-75">{v.key}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <FieldLabel required>Nội dung mẫu thông báo phụ huynh</FieldLabel>
              <textarea
                rows={4}
                required
                value={cfg.notificationTemplate}
                onChange={(e) => setCfg((p) => ({ ...p, notificationTemplate: e.target.value }))}
                className={inputCls}
              />
            </div>

            <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200/70 space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#16A34A]">
                Xem trước tin nhắn thực tế gửi phụ huynh
              </p>
              <p className="text-xs sm:text-sm text-[#172B4D] whitespace-pre-line leading-relaxed">
                {samplePreview}
              </p>
            </div>

            <div className="flex justify-end">
              <Button type="submit">
                <Save className="w-4 h-4" />
                Lưu cấu hình & Mẫu thông báo
              </Button>
            </div>
          </Card>
        </form>

        {/* Backup & Cloud Firestore Seed */}
        <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#172B4D]">
              3. Sao lưu dữ liệu (Backup) & Đồng bộ Firestore
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Xuất bản sao lưu JSON toàn bộ danh mục học sinh, lớp THCS/THPT, mã lỗi, lịch sử vi phạm và cấu hình.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeUser.isFirebaseAuth && (
              <Button variant="secondary" onClick={seedDemoDataToFirestore}>
                <Database className="w-4 h-4" />
                Khởi tạo dữ liệu mẫu Firestore
              </Button>
            )}
            <Button
              variant="secondary"
              onClick={() =>
                exportJsonBackup(
                  {
                    exportedAt: new Date().toISOString(),
                    schoolYears,
                    classes,
                    teachers,
                    students,
                    violationCodes,
                    violationRecords,
                    settings,
                  },
                  `edubehavior360-backup-${new Date().toISOString().slice(0, 10)}.json`,
                )
              }
            >
              <Download className="w-4 h-4" />
              Tải bản sao lưu JSON
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // =========================================================================
  // 5. AUDIT LOGS (IMMUTABLE)
  // =========================================================================
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#172B4D]">Nhật ký hệ thống (Audit Log)</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Lưu lịch sử bất biến mọi thao tác ghi nhận lỗi, hủy lỗi sai, cấp lại mật khẩu, thay đổi phân quyền và cấu hình.
        </p>
      </div>

      <Card padding="sm">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo người thao tác, hành động, đối tượng hoặc lý do..."
            className={`${inputCls} pl-9`}
          />
        </div>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                <th className="py-3 px-4">Thời gian</th>
                <th className="py-3 px-4">Người thực hiện</th>
                <th className="py-3 px-4">Hành động & Đối tượng</th>
                <th className="py-3 px-4">Trước → Sau</th>
                <th className="py-3 px-4">Lý do</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredLogs.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 tabular-nums text-slate-500 whitespace-nowrap">
                    {l.createdAt ? new Date(l.createdAt).toLocaleString('vi-VN') : '—'}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-bold text-[#172B4D]">{l.actorName}</div>
                    <div className="text-[11px] text-slate-400">{l.actorRole}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-mono font-bold text-[#2563EB]">{l.action}</div>
                    <div className="text-slate-600">{l.objectLabel || l.objectId}</div>
                  </td>
                  <td className="py-3 px-4 max-w-xs text-slate-600">
                    {l.beforeSummary ? `${l.beforeSummary} → ` : ''}
                    <strong className="text-[#172B4D]">{l.afterSummary || '—'}</strong>
                  </td>
                  <td className="py-3 px-4 max-w-xs text-slate-600">{l.reason || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
