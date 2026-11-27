import React, { useMemo, useState } from 'react';
import { Database, Download, Lock, Plus, Save, Search, Unlock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SchoolYear, SystemSetting, Teacher, UserAccount, UserRole } from '../types';
import { Button, Card, EmptyState, FieldLabel, inputCls, Modal } from '../components/ui/Primitives';
import { exportJsonBackup } from '../utils/excel';

type AdminSection = 'teachers' | 'users' | 'school-years' | 'settings' | 'audit-logs';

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
          description="Chỉ tài khoản Quản trị (Ban Giám Hiệu) mới được phép quản lý cấu hình hệ thống, phân quyền và Audit Log."
        />
      </Card>
    );
  }

  // 1. TEACHERS MANAGEMENT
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
            <h1 className="text-2xl font-extrabold text-[#172B4D]">Quản lý Giáo viên</h1>
            <p className="text-sm text-slate-500 mt-0.5">Danh sách GVCN, GVBM, môn giảng dạy và phân công lớp chủ nhiệm.</p>
          </div>
          <Button
            onClick={() => {
              setTchForm({ code: `GV00${teachers.length + 1}`, fullName: '', role: 'GVBM', subject: '', status: 'ACTIVE' });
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
                  <th className="py-3 px-4">Lớp chủ nhiệm</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-bold">{t.code}</td>
                    <td className="py-3 px-4 font-semibold text-[#172B4D]">{t.fullName}</td>
                    <td className="py-3 px-4 text-xs font-semibold text-[#3B82F6]">{t.role}</td>
                    <td className="py-3 px-4 text-slate-600">{t.subject}</td>
                    <td className="py-3 px-4 text-slate-600">{t.homeroomClassName || '—'}</td>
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
                        Chỉnh sửa
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Modal open={tchOpen} onClose={() => setTchOpen(false)} title={tchForm.id ? 'Cập nhật giáo viên' : 'Thêm giáo viên'} maxWidth="max-w-lg">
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
                status: tchForm.status || 'ACTIVE',
              });
              setTchOpen(false);
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-4">
              <div>
                <FieldLabel required>Mã giáo viên</FieldLabel>
                <input required value={tchForm.code || ''} onChange={(e) => setTchForm((p) => ({ ...p, code: e.target.value }))} className={inputCls} />
              </div>
              <div>
                <FieldLabel required>Vai trò</FieldLabel>
                <select value={tchForm.role || 'GVBM'} onChange={(e) => setTchForm((p) => ({ ...p, role: e.target.value as Teacher['role'] }))} className={inputCls}>
                  <option value="GVCN">GVCN</option>
                  <option value="GVBM">GVBM</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
            </div>
            <div>
              <FieldLabel required>Họ và tên</FieldLabel>
              <input required value={tchForm.fullName || ''} onChange={(e) => setTchForm((p) => ({ ...p, fullName: e.target.value }))} className={inputCls} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <FieldLabel required>Môn giảng dạy</FieldLabel>
                <input required value={tchForm.subject || ''} onChange={(e) => setTchForm((p) => ({ ...p, subject: e.target.value }))} className={inputCls} />
              </div>
              <div>
                <FieldLabel>Lớp chủ nhiệm (nếu là GVCN)</FieldLabel>
                <select value={tchForm.homeroomClassId || ''} onChange={(e) => setTchForm((p) => ({ ...p, homeroomClassId: e.target.value }))} className={inputCls}>
                  <option value="">Không chủ nhiệm</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      Lớp {c.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button type="button" variant="secondary" onClick={() => setTchOpen(false)}>
                Hủy
              </Button>
              <Button type="submit">Lưu hồ sơ</Button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // 2. USER ACCOUNTS & RBAC
  if (section === 'users') {
    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-[#172B4D]">Tài khoản & Phân quyền RBAC</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Phân quyền theo tầng dữ liệu: Admin, GVCN, GVBM và Phụ huynh (được bảo vệ đồng bộ bởi Firestore Security Rules).
            </p>
          </div>
          <Button
            onClick={() => {
              setUsrForm({ displayName: '', email: '', role: 'GVBM', status: 'ACTIVE' });
              setUsrOpen(true);
            }}
          >
            <Plus className="w-4 h-4" />
            Tạo tài khoản
          </Button>
        </div>

        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-4">Người dùng</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Vai trò RBAC</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-[#172B4D]">{u.displayName}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{u.email}</td>
                    <td className="py-3 px-4 text-xs font-bold text-[#3B82F6]">{u.role}</td>
                    <td className="py-3 px-4 text-xs font-semibold">
                      <span className={u.status === 'ACTIVE' ? 'text-[#16A34A]' : 'text-red-600'}>
                        {u.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đã khóa'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-3 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setUsrForm({ ...u });
                          setUsrOpen(true);
                        }}
                        className="font-semibold text-[#3B82F6] hover:underline cursor-pointer"
                      >
                        Phân quyền
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          saveUserAccount({ ...u, status: u.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE' })
                        }
                        className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-[#172B4D] cursor-pointer"
                      >
                        {u.status === 'ACTIVE' ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        {u.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Modal open={usrOpen} onClose={() => setUsrOpen(false)} title={usrForm.id ? 'Cập nhật phân quyền' : 'Tạo tài khoản mới'} maxWidth="max-w-lg">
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
                status: usrForm.status || 'ACTIVE',
              });
              setUsrOpen(false);
            }}
            className="space-y-4"
          >
            <div>
              <FieldLabel required>Họ tên hiển thị</FieldLabel>
              <input required value={usrForm.displayName || ''} onChange={(e) => setUsrForm((p) => ({ ...p, displayName: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <FieldLabel required>Email Google đăng nhập</FieldLabel>
              <input type="email" required value={usrForm.email || ''} onChange={(e) => setUsrForm((p) => ({ ...p, email: e.target.value }))} className={inputCls} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <FieldLabel required>Vai trò RBAC</FieldLabel>
                <select value={usrForm.role || 'GVBM'} onChange={(e) => setUsrForm((p) => ({ ...p, role: e.target.value as UserRole }))} className={inputCls}>
                  <option value="ADMIN">ADMIN (Quản trị)</option>
                  <option value="GVCN">GVCN (Chủ nhiệm)</option>
                  <option value="GVBM">GVBM (Bộ môn)</option>
                  <option value="PARENT">PARENT (Phụ huynh)</option>
                </select>
              </div>
              <div>
                <FieldLabel>Trạng thái</FieldLabel>
                <select value={usrForm.status || 'ACTIVE'} onChange={(e) => setUsrForm((p) => ({ ...p, status: e.target.value as UserAccount['status'] }))} className={inputCls}>
                  <option value="ACTIVE">Đang hoạt động</option>
                  <option value="LOCKED">Tạm khóa</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button type="button" variant="secondary" onClick={() => setUsrOpen(false)}>
                Hủy
              </Button>
              <Button type="submit">Lưu tài khoản</Button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // 3. SCHOOL YEARS & SEMESTERS
  if (section === 'school-years') {
    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-[#172B4D]">Quản lý Năm học & Học kỳ</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Chuyển đổi năm học linh hoạt, luôn bảo toàn toàn bộ lịch sử hành vi của các năm học trước.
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
                  { code: 'HK1', name: 'Học kỳ I', startDate: '2027-09-05', endDate: '2028-01-15', status: 'UPCOMING' },
                  { code: 'HK2', name: 'Học kỳ II', startDate: '2028-01-18', endDate: '2028-05-31', status: 'UPCOMING' },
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
                    sy.status === 'ACTIVE' ? 'text-[#16A34A]' : sy.status === 'UPCOMING' ? 'text-[#3B82F6]' : 'text-slate-400'
                  }`}
                >
                  {sy.status === 'ACTIVE' ? 'Đang hoạt động' : sy.status === 'UPCOMING' ? 'Sắp tới' : 'Lưu trữ'}
                </span>
              </div>
              <p className="text-xs text-slate-500 tabular-nums">
                Từ {sy.startDate} đến {sy.endDate}
              </p>
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                {(sy.semesters ?? []).map((sem) => (
                  <div key={sem.code} className="flex items-center justify-between text-xs">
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
              <input required value={syForm.code || ''} onChange={(e) => setSyForm((p) => ({ ...p, code: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <FieldLabel required>Tên năm học</FieldLabel>
              <input required value={syForm.name || ''} onChange={(e) => setSyForm((p) => ({ ...p, name: e.target.value }))} className={inputCls} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>Ngày bắt đầu</FieldLabel>
                <input type="date" value={syForm.startDate || ''} onChange={(e) => setSyForm((p) => ({ ...p, startDate: e.target.value }))} className={inputCls} />
              </div>
              <div>
                <FieldLabel>Ngày kết thúc</FieldLabel>
                <input type="date" value={syForm.endDate || ''} onChange={(e) => setSyForm((p) => ({ ...p, endDate: e.target.value }))} className={inputCls} />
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

  // 4. SYSTEM SETTINGS & BACKUP
  if (section === 'settings') {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D]">Cấu hình Hệ thống & Sao lưu</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Thiết lập điểm khởi đầu tháng, ngưỡng gợi ý hỗ trợ, quy tắc tái phạm, mẫu thông báo và sao lưu dữ liệu.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await updateSystemSettings(cfg, 'Cập nhật cấu hình hệ thống từ trang Quản trị');
          }}
          className="space-y-5"
        >
          <Card className="space-y-4">
            <h2 className="text-base font-bold text-[#172B4D]">1. Quy tắc điểm & Ngưỡng gợi ý hỗ trợ</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <FieldLabel>Điểm đầu tháng</FieldLabel>
                <input
                  type="number"
                  min={50}
                  max={200}
                  value={cfg.monthlyBaseScore}
                  onChange={(e) => setCfg((p) => ({ ...p, monthlyBaseScore: Number(e.target.value) }))}
                  className={inputCls}
                />
              </div>
              <div>
                <FieldLabel>Ngưỡng Tốt (≥)</FieldLabel>
                <input
                  type="number"
                  value={cfg.goodThreshold}
                  onChange={(e) => setCfg((p) => ({ ...p, goodThreshold: Number(e.target.value) }))}
                  className={inputCls}
                />
              </div>
              <div>
                <FieldLabel>Cần điều chỉnh (≥)</FieldLabel>
                <input
                  type="number"
                  value={cfg.adjustThreshold}
                  onChange={(e) => setCfg((p) => ({ ...p, adjustThreshold: Number(e.target.value) }))}
                  className={inputCls}
                />
              </div>
              <div>
                <FieldLabel>Cảnh báo (≥)</FieldLabel>
                <input
                  type="number"
                  value={cfg.warningThreshold}
                  onChange={(e) => setCfg((p) => ({ ...p, warningThreshold: Number(e.target.value) }))}
                  className={inputCls}
                />
              </div>
            </div>
          </Card>

          <Card className="space-y-4">
            <h2 className="text-base font-bold text-[#172B4D]">2. Quy tắc tái phạm & Thông báo phụ huynh</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
              <div>
                <FieldLabel>Chu kỳ phát hiện tái phạm (ngày)</FieldLabel>
                <input
                  type="number"
                  value={cfg.repeatWindowDays}
                  onChange={(e) => setCfg((p) => ({ ...p, repeatWindowDays: Number(e.target.value) }))}
                  className={inputCls}
                />
              </div>
              <div>
                <FieldLabel>Số lần tái phạm mặc định</FieldLabel>
                <input
                  type="number"
                  value={cfg.repeatThresholdCount}
                  onChange={(e) => setCfg((p) => ({ ...p, repeatThresholdCount: Number(e.target.value) }))}
                  className={inputCls}
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-[#172B4D] pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.requireVerifyForSevereNotify}
                  onChange={(e) => setCfg((p) => ({ ...p, requireVerifyForSevereNotify: e.target.checked }))}
                />
                Bắt buộc xác minh trước khi gửi TB cấp độ 3–4
              </label>
            </div>

            <div>
              <FieldLabel>Mẫu nội dung thông báo phụ huynh</FieldLabel>
              <textarea
                rows={3}
                value={cfg.notificationTemplate}
                onChange={(e) => setCfg((p) => ({ ...p, notificationTemplate: e.target.value }))}
                className={inputCls}
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit">
                <Save className="w-4 h-4" />
                Lưu cấu hình hệ thống
              </Button>
            </div>
          </Card>
        </form>

        {/* Backup & Cloud Firestore Seed */}
        <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#172B4D]">3. Sao lưu dữ liệu (Backup) & Đồng bộ Firestore</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Xuất bản sao lưu JSON toàn bộ danh mục học sinh, lớp, mã lỗi, sự việc và cấu hình hoặc khởi tạo dữ liệu mẫu vào Cloud Firestore.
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

  // 5. AUDIT LOGS (IMMUTABLE)
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#172B4D]">Nhật ký hệ thống (Audit Log)</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Ghi nhận bất biến mọi thao tác tạo, xác minh, điều chỉnh điểm, thay đổi phân quyền và cấu hình (không thể sửa hoặc xóa).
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
                    {new Date(l.createdAt).toLocaleString('vi-VN')}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-bold text-[#172B4D]">{l.actorName}</div>
                    <div className="text-[11px] text-slate-400">{l.actorRole}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-mono font-bold text-[#3B82F6]">{l.action}</div>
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
