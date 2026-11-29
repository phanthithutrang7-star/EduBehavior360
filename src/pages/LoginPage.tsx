import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Eye,
  EyeOff,
  GraduationCap,
  HeartHandshake,
  KeyRound,
  Lock,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import { Button, FieldLabel, inputCls } from '../components/ui/Primitives';
import { EduBehaviorLogoMark } from '../components/SchoolIllustration';

const CAMPUS_IMAGE = '/src/assets/images/login_campus_banner_1795770218081.jpg';

const LOGIN_ROLES: { role: UserRole; label: string; icon: React.ReactNode }[] = [
  {
    role: 'BGH',
    label: 'BGH',
    icon: <BarChart3 className="w-5 h-5 text-[#2563EB]" />,
  },
  {
    role: 'GVCN',
    label: 'GVCN',
    icon: <UserCheck className="w-5 h-5 text-[#0284C7]" />,
  },
  {
    role: 'GVBM',
    label: 'GVBM',
    icon: <GraduationCap className="w-5 h-5 text-[#16A34A]" />,
  },
  {
    role: 'ADMIN',
    label: 'Quản trị hệ thống',
    icon: <ShieldCheck className="w-5 h-5 text-[#172B4D]" />,
  },
  {
    role: 'PARENT',
    label: 'PHHS',
    icon: <HeartHandshake className="w-5 h-5 text-[#D97706]" />,
  },
];

export const LoginPage: React.FC = () => {
  const { adminClaimed, bootstrapAdmin, loginWithCredentials } = useApp();

  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-run Admin setup fields (used only when no Admin account has been initialized yet)
  const [adminName, setAdminName] = useState('Quản trị hệ thống');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const selectedRoleItem = LOGIN_ROLES.find((r) => r.role === selectedRole) || null;
  const needsAdminBootstrap = selectedRole === 'ADMIN' && !adminClaimed;

  const handleSelectRole = (role: UserRole) => {
    setSelectedRole(role);
    setError('');
    setUsername(role === 'ADMIN' && !adminClaimed ? 'admin' : '');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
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
      setError('Tên tài khoản phải có ít nhất 3 ký tự.');
      return;
    }
    if (password.length < 8) {
      setError('Mật khẩu Quản trị hệ thống phải có tối thiểu 8 ký tự.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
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
    <div className="min-h-screen bg-[#F2F6FC] grid grid-cols-1 lg:grid-cols-12">
      {/* Left editorial school visual */}
      <div className="lg:col-span-6 relative bg-gradient-to-b from-[#0E244D] via-[#132E62] to-[#1A428A] text-white flex flex-col justify-between p-8 lg:p-14 overflow-hidden">
        <img
          src={CAMPUS_IMAGE}
          alt="Không gian trường học hiện đại EduBehavior 360"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0E244D] via-[#0E244D]/82 to-[#132E62]/60" />

        <div className="relative z-10 flex items-center gap-3">
          <EduBehaviorLogoMark size="md" />
          <span className="text-lg font-extrabold tracking-tight font-display">
            EduBehavior 360
          </span>
        </div>

        <div className="relative z-10 my-12 max-w-xl">
          <h1 className="text-3xl lg:text-[38px] font-extrabold leading-[1.15] tracking-tight font-display">
            Hệ thống quản lý điểm văn minh học sinh.
          </h1>
          <p className="mt-5 text-sm lg:text-base text-blue-100/90 leading-relaxed">
            Ghi nhận vi phạm nhanh chóng, tự động trừ điểm theo cấp độ, gửi thông báo tức thời và
            thống kê báo cáo xuyên suốt THCS & THPT.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-6 border-t border-white/15 pt-7 text-xs text-blue-100">
          <div>
            <p className="text-xl font-extrabold text-white tabular-nums font-display">100 điểm</p>
            <p className="mt-1 text-blue-200">Khởi đầu mỗi tháng</p>
          </div>
          <div>
            <p className="text-xl font-extrabold text-white tabular-nums font-display">5 Vai trò</p>
            <p className="mt-1 text-blue-200">BGH · GVCN · GVBM · Admin · PHHS</p>
          </div>
          <div>
            <p className="text-xl font-extrabold text-white tabular-nums font-display">THCS & THPT</p>
            <p className="mt-1 text-blue-200">Khối 6 – 12</p>
          </div>
        </div>
      </div>

      {/* Right clean 2-step login: Step 1 Pick Role -> Step 2 Enter TK & MK */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-md space-y-6">
          {!selectedRole ? (
            <>
              <div>
                <h2 className="text-2xl sm:text-[28px] font-extrabold text-[#172B4D] tracking-tight font-display">
                  Đăng nhập hệ thống
                </h2>
                <p className="text-sm text-slate-500 mt-1.5">
                  Chọn vai trò của bạn để đăng nhập.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {LOGIN_ROLES.map((item, idx) => (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => handleSelectRole(item.role)}
                    className="eb-card eb-card-interactive w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left cursor-pointer group"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-[#F2F6FC] border border-slate-100 flex items-center justify-center shrink-0">
                        {item.icon}
                      </div>
                      <span className="text-[15px] font-bold text-[#172B4D] group-hover:text-[#2563EB] transition-colors">
                        {idx + 1}. {item.label}
                      </span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-[#2563EB] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="eb-card p-6 sm:p-7 space-y-5 animate-eb-fade">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRole(null);
                    setError('');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#172B4D] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Chọn lại vai trò
                </button>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EAF2FF] text-[#172B4D] text-xs font-bold">
                  {selectedRoleItem?.label}
                </span>
              </div>

              {needsAdminBootstrap ? (
                <form onSubmit={handleBootstrapSubmit} className="space-y-4">
                  <div>
                    <h2 className="text-xl font-extrabold text-[#172B4D] font-display flex items-center gap-2">
                      <KeyRound className="w-5 h-5 text-[#2563EB]" />
                      Thiết lập Quản trị hệ thống lần đầu
                    </h2>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      Tạo tài khoản Quản trị hệ thống đầu tiên để bắt đầu tạo và cấp tài khoản cho
                      BGH, GVCN, GVBM và PHHS.
                    </p>
                  </div>

                  <div>
                    <FieldLabel required>Tài khoản (TK)</FieldLabel>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type="text"
                        required
                        minLength={3}
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="admin"
                        className={`${inputCls} pl-10`}
                        autoFocus
                      />
                    </div>
                  </div>

                  <div>
                    <FieldLabel required>Họ tên hiển thị</FieldLabel>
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
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Nhập mật khẩu quản trị..."
                        className={`${inputCls} pl-10 pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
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
                    <p className="text-xs font-semibold text-[#EF4444] bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                      {error}
                    </p>
                  )}

                  <Button type="submit" size="lg" variant="brand" className="w-full" disabled={submitting}>
                    {submitting ? 'Đang khởi tạo...' : 'Khởi tạo & Đăng nhập Quản trị'}
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <h2 className="text-xl font-extrabold text-[#172B4D] font-display">
                      Đăng nhập · {selectedRoleItem?.label}
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Nhập tài khoản và mật khẩu do Quản trị hệ thống cấp.
                    </p>
                  </div>

                  <div>
                    <FieldLabel required>Tài khoản</FieldLabel>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Nhập tên tài khoản hoặc email..."
                        className={`${inputCls} pl-10`}
                        autoFocus
                      />
                    </div>
                  </div>

                  <div>
                    <FieldLabel required>Mật khẩu</FieldLabel>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Nhập mật khẩu..."
                        className={`${inputCls} pl-10 pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                        aria-label="Hiện hoặc ẩn mật khẩu"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {!adminClaimed && selectedRole !== 'ADMIN' && (
                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200/80 rounded-xl px-3.5 py-2.5">
                      Hệ thống chưa có tài khoản nào. Vui lòng chọn vai trò{' '}
                      <button
                        type="button"
                        onClick={() => handleSelectRole('ADMIN')}
                        className="font-bold underline cursor-pointer"
                      >
                        Quản trị hệ thống
                      </button>{' '}
                      để khởi tạo và tạo tài khoản trước.
                    </p>
                  )}

                  {error && (
                    <p className="text-xs font-semibold text-[#EF4444] bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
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
      </div>
    </div>
  );
};
