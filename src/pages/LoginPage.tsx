import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Eye,
  EyeOff,
  Heart,
  KeyRound,
  Lock,
  Shield,
  User,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LoginRoleGroup } from '../types';
import { Button, FieldLabel, inputCls } from '../components/ui/Primitives';
import { EduBehaviorLogoMark } from '../components/SchoolIllustration';

const LOGIN_ROLES: {
  role: LoginRoleGroup;
  label: string;
  accent: string;
  icon: React.ReactNode;
}[] = [
  {
    role: 'BGH',
    label: 'Ban Giám Hiệu',
    accent: 'bg-blue-50 text-[#2563EB]',
    icon: <BarChart3 className="w-[18px] h-[18px]" />,
  },
  {
    role: 'TEACHER',
    label: 'Giáo viên (GVCN / GVBM)',
    accent: 'bg-sky-50 text-sky-600',
    icon: <UserCheck className="w-[18px] h-[18px]" />,
  },
  {
    role: 'ADMIN',
    label: 'Quản trị hệ thống',
    accent: 'bg-slate-100 text-[#0F172A]',
    icon: <Shield className="w-[18px] h-[18px]" />,
  },
  {
    role: 'PARENT',
    label: 'Phụ huynh',
    accent: 'bg-amber-50 text-amber-600',
    icon: <Heart className="w-[18px] h-[18px]" />,
  },
];

export const LoginPage: React.FC = () => {
  const {
    adminClaimed,
    isPersistentStorage,
    refreshBootstrapStatus,
    bootstrapAdmin,
    loginWithCredentials,
  } = useApp();

  const [selectedRole, setSelectedRole] = useState<LoginRoleGroup | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [adminName, setAdminName] = useState('Quản trị hệ thống');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const selectedRoleItem = LOGIN_ROLES.find((r) => r.role === selectedRole) || null;
  const needsAdminBootstrap = selectedRole === 'ADMIN' && !adminClaimed;

  const handleSelectRole = (role: LoginRoleGroup) => {
    setSelectedRole(role);
    setError('');
    setUsername(role === 'ADMIN' && !adminClaimed ? 'admin' : '');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    void refreshBootstrapStatus();
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRole) return;
    setError('');
    setSubmitting(true);
    try {
      const result = await loginWithCredentials(selectedRole, username.trim(), password);
      if (!result.ok) {
        setError(result.error || 'Đăng nhập không thành công.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (username.trim().length < 3) {
      setError('Tên tài khoản cần ít nhất 3 ký tự.');
      return;
    }
    if (password.length < 8) {
      setError('Mật khẩu cần tối thiểu 8 ký tự.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận chưa khớp.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await bootstrapAdmin({
        username: username.trim(),
        displayName: adminName.trim() || 'Quản trị hệ thống',
        password,
      });
      if (!result.ok) {
        setError(result.error || 'Không thể khởi tạo tài khoản Quản trị.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[#F8FAFC]">
      {/* Left Minimal Brand Panel */}
      <section className="relative lg:w-[45%] bg-[#0F172A] text-white px-8 py-10 lg:px-14 lg:py-12 flex flex-col justify-between overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          aria-hidden="true"
          style={{
            backgroundImage:
              'linear-gradient(to right, #94A3B8 1px, transparent 1px), linear-gradient(to bottom, #94A3B8 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
        <div
          className="pointer-events-none absolute -bottom-32 -left-24 w-96 h-96 rounded-full opacity-20"
          aria-hidden="true"
          style={{
            background: 'radial-gradient(circle, #3B82F6 0%, rgba(59,130,246,0) 70%)',
          }}
        />

        <header className="relative z-10 flex items-center gap-2.5">
          <EduBehaviorLogoMark size="md" />
          <span className="text-lg font-extrabold tracking-tight font-display">
            EduBehavior <span className="text-[#60A5FA]">360</span>
          </span>
        </header>

        <div className="relative z-10 my-12 lg:my-auto max-w-md space-y-4">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.18] font-display">
            Quản lý điểm văn minh học sinh
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Ghi nhận vi phạm, tự động tính điểm tháng và theo dõi xuyên suốt THCS &amp; THPT.
          </p>

          <div className="pt-4 flex items-center gap-6 text-xs text-slate-400 tabular-nums border-t border-white/10">
            <div>
              <span className="block text-base font-bold text-white">100đ</span>
              <span>Khởi đầu tháng</span>
            </div>
            <div className="h-7 w-px bg-white/10" />
            <div>
              <span className="block text-base font-bold text-white">Khối 6–12</span>
              <span>THCS &amp; THPT</span>
            </div>
            <div className="h-7 w-px bg-white/10" />
            <div>
              <span className="block text-base font-bold text-white">1 TK</span>
              <span>GVCN &amp; GVBM</span>
            </div>
          </div>
        </div>

        <footer className="relative z-10 text-xs text-slate-500">
          EduBehavior 360
        </footer>
      </section>

      {/* Right Clean Auth Panel */}
      <section className="flex-1 flex items-center justify-center px-6 py-10 sm:px-10">
        <div className="w-full max-w-[400px]">
          {!selectedRole ? (
            <div className="space-y-6 animate-eb-fade">
              <div>
                <h2 className="text-2xl font-extrabold text-[#0F172A] tracking-tight font-display">
                  Đăng nhập
                </h2>
                <p className="text-sm text-slate-500 mt-1">Chọn vai trò để tiếp tục.</p>
              </div>

              <div className="space-y-2.5">
                {LOGIN_ROLES.map((item) => (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => handleSelectRole(item.role)}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-white border border-slate-200 hover:border-[#2563EB] hover:bg-blue-50/20 transition-all text-left cursor-pointer group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-lg ${item.accent} flex items-center justify-center shrink-0`}
                      >
                        {item.icon}
                      </span>
                      <span className="text-sm font-bold text-[#0F172A] group-hover:text-[#2563EB] transition-colors truncate">
                        {item.label}
                      </span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#2563EB] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>
                ))}
              </div>

              {!isPersistentStorage && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900 leading-relaxed flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-amber-950">Chưa kết nối cơ sở dữ liệu Vercel</p>
                    <p className="mt-0.5 text-amber-800">
                      Gắn <strong>Redis</strong> hoặc <strong>Neon Postgres</strong> trên Vercel rồi{' '}
                      <strong>Redeploy</strong> để lưu vĩnh viễn.
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-5 animate-eb-fade">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRole(null);
                    setError('');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#0F172A] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Đổi vai trò
                </button>
                <span className="text-xs font-semibold text-[#2563EB]">
                  {selectedRoleItem?.label}
                </span>
              </div>

              {needsAdminBootstrap ? (
                <form onSubmit={handleBootstrapSubmit} className="space-y-4">
                  <h2 className="text-lg font-extrabold text-[#0F172A] font-display flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#2563EB]" />
                    Thiết lập Quản trị lần đầu
                  </h2>

                  <div>
                    <FieldLabel required>Tài khoản</FieldLabel>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        required
                        minLength={3}
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="admin"
                        className={`${inputCls} pl-9`}
                        autoFocus
                      />
                    </div>
                  </div>

                  <div>
                    <FieldLabel required>Họ tên</FieldLabel>
                    <input
                      type="text"
                      required
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      placeholder="Quản trị hệ thống"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <FieldLabel required>Mật khẩu (tối thiểu 8 ký tự)</FieldLabel>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Nhập mật khẩu..."
                        className={`${inputCls} pl-9 pr-9`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                        aria-label="Hiện hoặc ẩn mật khẩu"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <FieldLabel required>Xác nhận mật khẩu</FieldLabel>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu..."
                      className={inputCls}
                    />
                  </div>

                  {error && (
                    <p className="text-xs font-medium text-[#DC2626] bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                      {error}
                    </p>
                  )}

                  <Button type="submit" size="lg" variant="brand" className="w-full" disabled={submitting}>
                    {submitting ? 'Đang khởi tạo...' : 'Khởi tạo & Đăng nhập'}
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <h2 className="text-lg font-extrabold text-[#0F172A] font-display">
                    {selectedRoleItem?.label}
                  </h2>

                  <div>
                    <FieldLabel required>Tài khoản</FieldLabel>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Tên đăng nhập..."
                        className={`${inputCls} pl-9`}
                        autoFocus
                      />
                    </div>
                  </div>

                  <div>
                    <FieldLabel required>Mật khẩu</FieldLabel>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Mật khẩu..."
                        className={`${inputCls} pl-9 pr-9`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                        aria-label="Hiện hoặc ẩn mật khẩu"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {!adminClaimed && selectedRole !== 'ADMIN' && (
                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                      Chưa có tài khoản. Chọn{' '}
                      <button
                        type="button"
                        onClick={() => handleSelectRole('ADMIN')}
                        className="font-bold underline cursor-pointer"
                      >
                        Quản trị hệ thống
                      </button>{' '}
                      để khởi tạo trước.
                    </p>
                  )}

                  {error && (
                    <p className="text-xs font-medium text-[#DC2626] bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                      {error}
                    </p>
                  )}

                  <Button type="submit" size="lg" variant="brand" className="w-full" disabled={submitting}>
                    {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
                  </Button>
                </form>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
