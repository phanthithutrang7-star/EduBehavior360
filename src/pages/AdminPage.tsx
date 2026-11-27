import React, { useMemo, useState } from 'react';
import {
  Database,
  Download,
  KeyRound,
  Lock,
  Plus,
  Save,
  Search,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  LEVEL_DEDUCTION_POINTS,
  PARENT_TEMPLATE_VARIABLES,
  SchoolYear,
  SystemSetting,
  Teacher,
  UserAccount,
  UserRole,
  renderParentMessageTemplate,
} from '../types';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  FieldLabel,
  Modal,
  inputCls,
} from '../components/ui/Primitives';
import { exportJsonBackup } from '../utils/excel';

type AdminSection = 'teachers' | 'users' | 'school-years' | 'settings' | 'audit-logs';

const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'ADMIN · Quản trị hệ thống',
  BGH: 'BGH · Ban Giám Hiệu',
  GVCN: 'GVCN · Giáo viên Chủ nhiệm',
  GVBM: 'GVBM · Giáo viên Bộ môn',
  PARENT: 'PARENT · Phụ huynh',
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
    saveTeacher,
    saveUserAccount,
    resetUserPassword,
    saveSchoolYear,
    updateSystemSettings,
    seedDemoDataToFirestore,
  } = useApp();

  const [search, setSearch] = useState('');

  // Teacher modal
  const [tchOpen, setTchOpen] = useState(false);
  const [tchForm, setTchForm] = useState<Partial<Teacher>>({});

  // User modal
  const [usrOpen, setUsrOpen] = useState(false);
  const [usrForm, setUsrForm] = useState<Partial<UserAccount>>({});
  const [resetTarget, setResetTarget] = useState<UserAccount | null>(null);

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
    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-[#172B4D]">Quản lý Giáo viên & Phân công</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Phân công GVCN theo lớp và phân công các lớp giảng dạy cho GVBM (cấp THCS & THPT).
            </p>
          </div>
          <Button
            onClick={() => {
              setTchForm({
                code: `GV00${teachers.length + 1}`,
                fullName: '',
                role: 'GVBM',
                subject: '',
                assignedClassIds: [],
                status: 'ACTIVE',
              });
              setTchOpen(true);
            }}
          >
            <Plus className="w-4 h-4" />
            Thêm giáo viên
          </Button>
        </div>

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
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs font-bold">{t.code}</td>
                      <td className="py-3 px-4 font-semibold text-[#172B4D]">{t.fullName}</td>
                      <td className="py-3 px-4 text-xs font-bold text-[#2563EB]">{t.role}</td>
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
                          onClick={() => {
                            setTchForm({ ...t });
                            setTchOpen(true);
                          }}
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
              if (!tchForm.code || !tchForm.fullName || !tchForm.subject) return;
              const cls = classes.find((c) => c.id === tchForm.homeroomClassId);
              await saveTeacher({
                id: tchForm.id,
                code: tchForm.code,
                fullName: tchForm.fullName,
                role: tchForm.role || 'GVBM',
                subject: tchForm.subject,
                homeroomClassId: cls?.id,
                homeroomClassName: cls?.code,
                assignedClassIds: tchForm.assignedClassIds || [],
                userId: tchForm.userId,
                status: tchForm.status || 'ACTIVE',
              });
              setTchOpen(false);
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-4">
              <div>
                <FieldLabel required>Mã giáo viên</FieldLabel>
                <input
                  required
                  value={tchForm.code || ''}
                  onChange={(e) => setTchForm((p) => ({ ...p, code: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <FieldLabel required>Vai trò</FieldLabel>
                <select
                  value={tchForm.role || 'GVBM'}
                  onChange={(e) =>
                    setTchForm((p) => ({ ...p, role: e.target.value as Teacher['role'] }))
                  }
                  className={inputCls}
                >
                  <option value="GVCN">GVCN (Chủ nhiệm)</option>
                  <option value="GVBM">GVBM (Bộ môn)</option>
                  <option value="BGH">BGH (Ban Giám Hiệu)</option>
                  <option value="ADMIN">ADMIN (Quản trị)</option>
                </select>
              </div>
            </div>
            <div>
              <FieldLabel required>Họ và tên</FieldLabel>
              <input
                required
                value={tchForm.fullName || ''}
                onChange={(e) => setTchForm((p) => ({ ...p, fullName: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <FieldLabel required>Môn giảng dạy</FieldLabel>
                <input
                  required
                  value={tchForm.subject || ''}
                  onChange={(e) => setTchForm((p) => ({ ...p, subject: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <FieldLabel>Lớp chủ nhiệm (nếu là GVCN)</FieldLabel>
                <select
                  value={tchForm.homeroomClassId || ''}
                  onChange={(e) => setTchForm((p) => ({ ...p, homeroomClassId: e.target.value }))}
                  className={inputCls}
                >
                  <option value="">Không chủ nhiệm</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      Lớp {c.code} ({c.educationLevel})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <FieldLabel>Các lớp phân công giảng dạy (GVBM)</FieldLabel>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50/70 max-h-40 overflow-y-auto">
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

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button type="button" variant="secondary" onClick={() => setTchOpen(false)}>
                Hủy
              </Button>
              <Button type="submit">Lưu phân công</Button>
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
        u.displayName.toLowerCase().includes(search.toLowerCase()) ||
        u.email.toLowerCase().includes(search.toLowerCase()) ||
        u.role.toLowerCase().includes(search.toLowerCase()),
    );

    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-[#172B4D]">Tài khoản & Phân quyền RBAC</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              5 vai trò: Admin, BGH, GVCN, GVBM, Phụ huynh. Admin có thể cấp lại mật khẩu (bắt buộc đổi mật khẩu ở lần đăng nhập kế tiếp, không lưu hoặc hiển thị mật khẩu gốc).
            </p>
          </div>
          <Button
            onClick={() => {
              setUsrForm({
                displayName: '',
                email: '',
                role: 'GVBM',
                subject: '',
                assignedClassIds: [],
                status: 'ACTIVE',
                mustChangePassword: true,
              });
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
              placeholder="Tìm tên, email hoặc vai trò..."
              className={`${inputCls} pl-9`}
            />
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200/80">
            <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0" />
            <span>Bảo mật: Không lưu trữ hay hiển thị mật khẩu rõ; cấp lại chỉ kích hoạt yêu cầu đổi mật khẩu mới.</span>
          </div>
        </Card>

        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-4">Người dùng</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Vai trò RBAC</th>
                  <th className="py-3 px-4">Bảo mật mật khẩu</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#172B4D]">{u.displayName}</div>
                      {u.subject && <div className="text-[11px] text-slate-400">Môn: {u.subject}</div>}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{u.email}</td>
                    <td className="py-3 px-4 text-xs font-bold text-[#2563EB]">{u.role}</td>
                    <td className="py-3 px-4 text-xs">
                      {u.mustChangePassword ? (
                        <span className="inline-flex px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold">
                          Chờ đổi mật khẩu lần đầu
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
                          setUsrForm({ ...u });
                          setUsrOpen(true);
                        }}
                        className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
                      >
                        Phân quyền
                      </button>
                      <button
                        type="button"
                        onClick={() => setResetTarget(u)}
                        className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:text-amber-900 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        Cấp lại MK
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          saveUserAccount({ ...u, status: u.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE' })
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
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Modal
          open={usrOpen}
          onClose={() => setUsrOpen(false)}
          title={usrForm.id ? 'Cập nhật phân quyền tài khoản' : 'Tạo tài khoản mới'}
          maxWidth="max-w-lg"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!usrForm.displayName || !usrForm.email) return;
              await saveUserAccount({
                id: usrForm.id,
                uid: usrForm.uid || `uid-${Date.now()}`,
                displayName: usrForm.displayName,
                email: usrForm.email,
                role: (usrForm.role as UserRole) || 'GVBM',
                homeroomClassId: usrForm.homeroomClassId,
                assignedClassIds: usrForm.assignedClassIds,
                subject: usrForm.subject,
                mustChangePassword: usrForm.mustChangePassword,
                status: usrForm.status || 'ACTIVE',
              });
              setUsrOpen(false);
            }}
            className="space-y-4"
          >
            <div>
              <FieldLabel required>Họ tên hiển thị</FieldLabel>
              <input
                required
                value={usrForm.displayName || ''}
                onChange={(e) => setUsrForm((p) => ({ ...p, displayName: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel required>Email đăng nhập</FieldLabel>
              <input
                type="email"
                required
                value={usrForm.email || ''}
                onChange={(e) => setUsrForm((p) => ({ ...p, email: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <FieldLabel required>Vai trò RBAC</FieldLabel>
                <select
                  value={usrForm.role || 'GVBM'}
                  onChange={(e) => setUsrForm((p) => ({ ...p, role: e.target.value as UserRole }))}
                  className={inputCls}
                >
                  {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <FieldLabel>Trạng thái</FieldLabel>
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
            </div>

            {usrForm.role === 'GVCN' && (
              <div>
                <FieldLabel>Lớp chủ nhiệm</FieldLabel>
                <select
                  value={usrForm.homeroomClassId || ''}
                  onChange={(e) => setUsrForm((p) => ({ ...p, homeroomClassId: e.target.value }))}
                  className={inputCls}
                >
                  <option value="">Chọn lớp chủ nhiệm</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      Lớp {c.code} ({c.educationLevel})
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
                  placeholder="VD: Toán học, Tiếng Anh..."
                  className={inputCls}
                />
              </div>
            )}

            {usrForm.role === 'GVBM' && (
              <div>
                <FieldLabel>Phân công lớp giảng dạy</FieldLabel>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50/70 max-h-36 overflow-y-auto">
                  {classes.map((c) => {
                    const checked = (usrForm.assignedClassIds || []).includes(c.id);
                    return (
                      <label
                        key={c.id}
                        className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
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

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button type="button" variant="secondary" onClick={() => setUsrOpen(false)}>
                Hủy
              </Button>
              <Button type="submit">Lưu tài khoản</Button>
            </div>
          </form>
        </Modal>

        <ConfirmDialog
          open={Boolean(resetTarget)}
          title="Xác nhận cấp lại mật khẩu"
          message={`Hệ thống sẽ gửi yêu cầu đặt lại mật khẩu cho tài khoản "${resetTarget?.displayName}" (${resetTarget?.email}) và bắt buộc người dùng đổi mật khẩu ở lần đăng nhập tiếp theo. Thao tác này được ghi nhận vào Audit Log.`}
          confirmLabel="Cấp lại mật khẩu"
          onConfirm={async () => {
            if (resetTarget) {
              await resetUserPassword(resetTarget.id);
            }
            setResetTarget(null);
          }}
          onCancel={() => setResetTarget(null)}
        />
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
          {/* Fixed Civilization Score Rules */}
          <Card className="space-y-4">
            <h2 className="text-base font-bold text-[#172B4D]">
              1. Quy tắc điểm văn minh tháng (Cố định toàn trường)
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="p-3 rounded-xl bg-[#EAF2FF] border border-blue-200/70">
                <p className="text-[11px] font-semibold text-[#1D4ED8]">Điểm khởi đầu tháng</p>
                <p className="text-xl font-extrabold text-[#172B4D] tabular-nums mt-0.5">100đ</p>
                <p className="text-[10px] text-slate-500">Không cộng điểm, sàn 0đ</p>
              </div>
              {([1, 2, 3, 4] as const).map((lvl) => (
                <div key={lvl} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <p className="text-[11px] font-semibold text-slate-500">Lỗi Cấp {lvl}</p>
                  <p className="text-xl font-extrabold text-[#EF4444] tabular-nums mt-0.5">
                    -{LEVEL_DEDUCTION_POINTS[lvl]}đ
                  </p>
                  <p className="text-[10px] text-slate-500">Tự động trừ</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div>
                <FieldLabel>Ngưỡng Văn minh tốt (≥)</FieldLabel>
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
                <FieldLabel>Ngưỡng Cần nhắc nhở (≥)</FieldLabel>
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
                <FieldLabel>Ngưỡng Cảnh báo (≥)</FieldLabel>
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
