import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Eye,
  EyeOff,
  GraduationCap,
  Heart,
  KeyRound,
  Lock,
  Shield,
  Star,
  User,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LoginRoleGroup } from '../types';
import { Button, FieldLabel, inputCls } from '../components/ui/Primitives';

const LOGIN_ROLES: {
  role: LoginRoleGroup;
  label: string;
  circleBg: string;
  icon: React.ReactNode;
}[] = [
  {
    role: 'BGH',
    label: 'BGH',
    circleBg: 'bg-[#EAF3FF]',
    icon: <BarChart3 className="w-5 h-5 text-[#2563EB]" />,
  },
  {
    role: 'TEACHER',
    label: 'Giáo viên (GVCN / GVBM)',
    circleBg: 'bg-[#E6F6FF]',
    icon: <UserCheck className="w-5 h-5 text-[#0EA5E9]" />,
  },
  {
    role: 'ADMIN',
    label: 'Quản trị hệ thống',
    circleBg: 'bg-[#F2ECFF]',
    icon: <Shield className="w-5 h-5 text-[#7C3AED]" />,
  },
  {
    role: 'PARENT',
    label: 'PHHS',
    circleBg: 'bg-[#FFF2E5]',
    icon: <Heart className="w-5 h-5 text-[#F97316]" />,
  },
];

const EduBehaviorOrangeMark: React.FC = () => (
  <div className="flex items-center gap-2.5 select-none shrink-0">
    <svg width="38" height="36" viewBox="0 0 38 36" fill="none" aria-hidden="true">
      {/* Sun rays */}
      <path d="M19 2V6" stroke="#FF9B3D" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M10.5 5.5L13 8.2" stroke="#FF9B3D" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M27.5 5.5L25 8.2" stroke="#FF9B3D" strokeWidth="2.4" strokeLinecap="round" />
      {/* Head / Rising sun circle */}
      <circle cx="19" cy="13.5" r="4.2" fill="#93C5FD" />
      {/* Open book left (Light Blue) */}
      <path
        d="M4 17.5C9 17.5 14.5 18.8 18.2 21.8V32.5C14.5 29.8 9 28.6 4 28.6V17.5Z"
        fill="#60A5FA"
      />
      {/* Open book right (Orange) */}
      <path
        d="M34 17.5C29 17.5 23.5 18.8 19.8 21.8V32.5C23.5 29.8 29 28.6 34 28.6V17.5Z"
        fill="#FF851B"
      />
      {/* Book page accents */}
      <path d="M7.5 21.8C10.5 22 13.5 22.7 15.8 24.1" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M7.5 25.3C10.5 25.5 13.5 26.2 15.8 27.6" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M30.5 21.8C27.5 22 24.5 22.7 22.2 24.1" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M30.5 25.3C27.5 25.5 24.5 26.2 22.2 27.6" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
    <div className="text-[20px] sm:text-[22px] font-extrabold tracking-tight leading-none font-display whitespace-nowrap">
      <span className="text-white">EduBehavior</span>{' '}
      <span className="text-[#FF851B]">360</span>
    </div>
  </div>
);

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

  // First-run Admin setup fields (used only when no Admin account has been initialized yet)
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
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[#F7FAFF] overflow-x-hidden">
      {/* LEFT HERO PANEL (~57% on desktop) */}
      <section className="relative lg:w-[56.8%] min-h-[540px] lg:min-h-screen flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0B4AB5] via-[#073E9E] to-[#042B73]">
        {/* Clean luminous ambient sky & soft radial depth (no school logo or external signage) */}
        <div
          className="pointer-events-none absolute -top-24 -right-24 w-[420px] h-[420px] rounded-full opacity-45"
          aria-hidden="true"
          style={{
            background:
              'radial-gradient(circle, rgba(125, 211, 252, 0.72) 0%, rgba(56, 189, 248, 0.25) 45%, rgba(14, 165, 233, 0) 75%)',
          }}
        />
        <div
          className="pointer-events-none absolute top-10 right-10 w-[300px] h-[300px] rounded-full border border-white/15"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute top-24 right-24 w-[180px] h-[180px] rounded-full border border-white/10"
          aria-hidden="true"
        />

        {/* Top-Left Brand Header: EduBehavior 360 */}
        <header className="relative z-10 px-6 sm:px-10 lg:px-12 pt-6 sm:pt-8 flex items-center">
          <EduBehaviorOrangeMark />
        </header>

        {/* Main Hero Copy & 3 Key Metrics */}
        <div className="relative z-10 px-6 sm:px-10 lg:px-12 pt-14 pb-28 sm:pb-32 lg:pb-36 my-auto">
          <div className="max-w-[560px]">
            <h1 className="text-[30px] sm:text-[38px] xl:text-[44px] font-extrabold leading-[1.15] tracking-tight font-display">
              <span className="block text-white drop-shadow-[0_2px_10px_rgba(0,25,75,0.28)]">
                Hệ thống quản lý điểm
              </span>
              <span className="relative inline-block text-[#FF851B] mt-0.5 drop-shadow-[0_2px_10px_rgba(0,25,75,0.28)]">
                văn minh học sinh
                {/* Hand-drawn curved orange accent underline */}
                <svg
                  className="w-[62%] h-3.5 absolute -bottom-2.5 right-0 text-[#FF851B]"
                  viewBox="0 0 210 16"
                  fill="none"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M4 12.5C58 4.2 146 2.8 206 6.2"
                    stroke="currentColor"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>

            <p className="mt-6 text-[14px] sm:text-[15px] text-white/92 leading-relaxed max-w-[470px] font-medium">
              Ghi nhận vi phạm nhanh chóng, tự động trừ điểm theo cấp độ, gửi thông báo tức thời và
              thống kê báo cáo xuyên suốt THCS &amp; THPT.
            </p>

            {/* 3 Feature Columns with Circular Orange-Outlined Icons */}
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-0 sm:divide-x sm:divide-white/20 max-w-[560px]">
              <div className="flex items-start gap-3 sm:pr-4">
                <div className="w-10 h-10 rounded-full border-[1.75px] border-[#FF942E] bg-[#002E78]/40 flex items-center justify-center shrink-0 mt-0.5">
                  <Star className="w-4.5 h-4.5 text-[#FFB057]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[15px] font-extrabold text-white leading-snug tabular-nums font-display">
                    100 điểm
                  </p>
                  <p className="text-[11.5px] text-blue-100/85 mt-0.5 leading-snug">
                    Khởi đầu mỗi tháng
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 sm:px-4">
                <div className="w-10 h-10 rounded-full border-[1.75px] border-[#FF942E] bg-[#002E78]/40 flex items-center justify-center shrink-0 mt-0.5">
                  <Users className="w-4.5 h-4.5 text-[#FFB057]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[15px] font-extrabold text-white leading-snug tabular-nums font-display">
                    1 TK Giáo viên
                  </p>
                  <p className="text-[11.5px] text-blue-100/85 mt-0.5 leading-snug">
                    BGH · GV (CN/BM) · Admin · PHHS
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 sm:pl-4">
                <div className="w-10 h-10 rounded-full border-[1.75px] border-[#FF942E] bg-[#002E78]/40 flex items-center justify-center shrink-0 mt-0.5">
                  <GraduationCap className="w-4.5 h-4.5 text-[#FFB057]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[15px] font-extrabold text-white leading-snug font-display">
                    THCS &amp; THPT
                  </p>
                  <p className="text-[11.5px] text-blue-100/85 mt-0.5 leading-snug tabular-nums">
                    Khối 6 – 12
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Dynamic Orange & Blue Waves with Graduation Cap & Paper Airplane Line Art */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[150px] sm:h-[185px] lg:h-[215px] z-[5]"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 960 220"
            preserveAspectRatio="none"
            className="w-full h-full"
            fill="none"
          >
            <defs>
              <linearGradient id="heroWaveBack" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FFB04D" />
                <stop offset="55%" stopColor="#FF8A1F" />
                <stop offset="100%" stopColor="#F97316" />
              </linearGradient>
              <linearGradient id="heroWaveMain" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FF9626" />
                <stop offset="50%" stopColor="#F36F21" />
                <stop offset="100%" stopColor="#EA580C" />
              </linearGradient>
              <linearGradient id="heroBlueCorner" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1D6CE0" />
                <stop offset="100%" stopColor="#0947AA" />
              </linearGradient>
            </defs>

            {/* Soft back orange ribbon */}
            <path
              d="M0 32 C180 120 350 158 580 102 C740 62 860 36 960 54 L960 220 L0 220 Z"
              fill="url(#heroWaveBack)"
              opacity="0.82"
            />
            {/* Primary bold orange wave */}
            <path
              d="M0 64 C165 56 320 148 535 124 C715 104 830 56 960 70 L960 220 L0 220 Z"
              fill="url(#heroWaveMain)"
            />
            {/* Deep blue wave accent bottom-right */}
            <path
              d="M655 220 C765 182 865 162 960 156 L960 220 Z"
              fill="url(#heroBlueCorner)"
            />
          </svg>

          {/* Crisp White Line-Art Graduation Cap (Bottom-Left) */}
          <svg
            className="absolute bottom-5 sm:bottom-7 left-10 sm:left-14 w-16 sm:w-20 h-auto text-white/90"
            viewBox="0 0 92 60"
            fill="none"
          >
            <path
              d="M46 6L84 22L46 38L8 22L46 6Z"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M22 28.5V43.5C22 48 33 52.5 46 52.5C59 52.5 70 48 70 43.5V28.5"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M78 24.5V40.5"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle cx="78" cy="43" r="2.8" stroke="currentColor" strokeWidth="2.2" />
          </svg>

          {/* Crisp White Line-Art Paper Airplane + Dashed Loop Trail (Bottom-Right) */}
          <svg
            className="absolute bottom-5 sm:bottom-8 right-8 sm:right-14 w-44 sm:w-56 h-auto text-white/90"
            viewBox="0 0 240 105"
            fill="none"
          >
            {/* Dashed looping trail */}
            <path
              d="M8 94 C38 96 68 88 84 72 C95 60 88 45 75 49 C62 53 66 72 88 73 C114 74 134 55 154 44"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray="6 6"
            />
            {/* Paper airplane */}
            <path
              d="M158 34 L224 12 L192 62 L177 45 L158 34 Z"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M224 12 L177 45 L175 60 L187 49"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </section>

      {/* RIGHT LOGIN PANEL (~43% on desktop) */}
      <section className="relative lg:w-[43.2%] flex-1 flex items-center justify-center px-6 py-12 sm:px-10 lg:px-14 bg-gradient-to-br from-[#FFFFFF] via-[#F7FAFF] to-[#EEF5FF] overflow-hidden">
        {/* Top-Right Decorative Layered Orange Corner Wave */}
        <svg
          className="pointer-events-none absolute top-0 right-0 w-44 sm:w-60 h-44 sm:h-60"
          viewBox="0 0 240 240"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M42 0 C74 52 138 72 192 108 C222 128 234 156 240 186 L240 0 Z"
            fill="#FDBA74"
            opacity="0.45"
          />
          <path
            d="M86 0 C114 42 164 62 206 94 C228 110 236 132 240 154 L240 0 Z"
            fill="url(#rightTopOrange)"
          />
          <defs>
            <linearGradient id="rightTopOrange" x1="86" y1="0" x2="240" y2="154" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFA238" />
              <stop offset="100%" stopColor="#F36F21" />
            </linearGradient>
          </defs>
        </svg>

        {/* Bottom-Right Decorative Layered Blue Corner Wave */}
        <svg
          className="pointer-events-none absolute bottom-0 right-0 w-56 sm:w-72 h-32 sm:h-40"
          viewBox="0 0 280 150"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M36 150 C96 108 164 98 228 60 C252 46 268 38 280 34 L280 150 Z"
            fill="#93C5FD"
            opacity="0.45"
          />
          <path
            d="M88 150 C142 118 202 104 280 62 L280 150 Z"
            fill="url(#rightBottomBlue)"
          />
          <defs>
            <linearGradient id="rightBottomBlue" x1="88" y1="150" x2="280" y2="62" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="100%" stopColor="#1D6CE0" />
            </linearGradient>
          </defs>
        </svg>

        {/* Centered Login Container */}
        <div className="relative z-10 w-full max-w-[420px]">
          {!selectedRole ? (
            <div className="space-y-6 animate-eb-fade">
              <div>
                <h2 className="text-[28px] sm:text-[32px] font-extrabold text-[#0B2249] tracking-tight font-display leading-tight">
                  Đăng nhập hệ thống
                </h2>
                <p className="text-[14.5px] text-[#526581] mt-1.5 font-medium">
                  Chọn vai trò của bạn để đăng nhập.
                </p>
              </div>

              <div className="space-y-3.5">
                {LOGIN_ROLES.map((item, idx) => (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => handleSelectRole(item.role)}
                    className="w-full flex items-center justify-between gap-3.5 px-4 py-3.5 rounded-[16px] bg-white shadow-[0_8px_24px_rgba(15,39,77,0.06)] border border-slate-100/90 hover:border-[#2563EB]/35 hover:shadow-[0_12px_28px_rgba(37,99,235,0.12)] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-150 text-left cursor-pointer group"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-full ${item.circleBg} flex items-center justify-center shrink-0`}
                      >
                        {item.icon}
                      </div>
                      <span className="text-[15.5px] font-extrabold text-[#0B2249] group-hover:text-[#1D56B3] transition-colors truncate">
                        {idx + 1}. {item.label}
                      </span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#64748B] group-hover:text-[#2563EB] group-hover:translate-x-1 transition-all shrink-0" />
                  </button>
                ))}
              </div>

              {!isPersistentStorage && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/95 px-4 py-3 text-xs text-amber-900 leading-relaxed flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-amber-950">
                      Chưa kết nối cơ sở dữ liệu lưu trữ trên Vercel
                    </p>
                    <p className="mt-0.5 text-amber-800">
                      Tài khoản và dữ liệu có thể bị xóa khi máy chủ khởi động lại giữa các lần đăng
                      nhập. Vui lòng vào <strong>Vercel → Storage</strong> kết nối{' '}
                      <strong>Redis</strong> hoặc <strong>Neon Postgres</strong> rồi bấm{' '}
                      <strong>Redeploy</strong>.
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-[20px] p-6 sm:p-7 shadow-[0_14px_40px_rgba(15,39,77,0.08)] border border-slate-100 space-y-5 animate-eb-fade">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRole(null);
                    setError('');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#0B2249] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Chọn lại vai trò
                </button>
                <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#0B2249]">
                  <span
                    className={`w-7 h-7 rounded-full ${selectedRoleItem?.circleBg || 'bg-[#EAF3FF]'} flex items-center justify-center`}
                  >
                    {selectedRoleItem?.icon}
                  </span>
                  <span>{selectedRoleItem?.label}</span>
                </div>
              </div>

              {needsAdminBootstrap ? (
                <form onSubmit={handleBootstrapSubmit} className="space-y-4">
                  <div>
                    <h2 className="text-xl font-extrabold text-[#0B2249] font-display flex items-center gap-2">
                      <KeyRound className="w-5 h-5 text-[#F37021]" />
                      Thiết lập Quản trị hệ thống lần đầu
                    </h2>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      Tạo tài khoản Quản trị hệ thống đầu tiên để cấp tài khoản cho BGH, GVCN, GVBM
                      và PHHS.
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
                    <h2 className="text-xl font-extrabold text-[#0B2249] font-display">
                      Đăng nhập · {selectedRoleItem?.label}
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      {selectedRole === 'TEACHER'
                        ? 'Đăng nhập bằng 1 tài khoản giáo viên duy nhất, sau đó chọn phân hệ GVCN hoặc GVBM.'
                        : 'Nhập tài khoản và mật khẩu do Quản trị hệ thống cấp.'}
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
      </section>
    </div>
  );
};
