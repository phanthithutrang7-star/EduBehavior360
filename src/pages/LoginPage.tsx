import React from 'react';
import {
  ArrowRight,
  BarChart3,
  GraduationCap,
  HeartHandshake,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import { Button } from '../components/ui/Primitives';
import { EduBehaviorLogoMark } from '../components/SchoolIllustration';

const CAMPUS_IMAGE = '/src/assets/images/login_campus_banner_1795770218081.jpg';

const DEMO_ROLES: { role: UserRole; title: string; subtitle: string; icon: React.ReactNode }[] = [
  {
    role: 'BGH',
    title: 'Ban Giám Hiệu (BGH)',
    subtitle: 'Dashboard toàn trường · Drill-down THCS/THPT → Khối 6–12 → Lớp',
    icon: <BarChart3 className="w-4 h-4 text-[#2563EB]" />,
  },
  {
    role: 'GVCN',
    title: 'Giáo viên Chủ nhiệm (10A1)',
    subtitle: 'Danh sách HS lớp CN · Điểm văn minh · Lọc lỗi & Xuất Excel',
    icon: <UserCheck className="w-4 h-4 text-[#0284C7]" />,
  },
  {
    role: 'GVBM',
    title: 'Giáo viên Bộ môn (Vật lý)',
    subtitle: 'Ghi lỗi nhanh 4 bước · Chọn nhiều HS · Soạn tin nhắn phụ huynh',
    icon: <GraduationCap className="w-4 h-4 text-[#16A34A]" />,
  },
  {
    role: 'ADMIN',
    title: 'Quản trị hệ thống (Admin)',
    subtitle: 'Tài khoản, cấp lại mật khẩu, phân công GV, mã lỗi, mẫu TB & Audit Log',
    icon: <ShieldCheck className="w-4 h-4 text-[#172B4D]" />,
  },
  {
    role: 'PARENT',
    title: 'Phụ huynh học sinh',
    subtitle: 'Chỉ xem điểm văn minh, lịch sử lỗi và thông báo của con em mình',
    icon: <HeartHandshake className="w-4 h-4 text-[#D97706]" />,
  },
];

export const LoginPage: React.FC = () => {
  const { signInGoogle, enterDemoRole } = useApp();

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
            Quản lý điểm văn minh học sinh chuẩn hóa, minh bạch & tức thời.
          </h1>
          <p className="mt-5 text-sm lg:text-base text-blue-100/90 leading-relaxed">
            Ghi nhận lỗi vi phạm nhanh chóng trong 4 bước, tự động trừ điểm văn minh theo cấp độ
            (-2 / -5 / -7 / -10), kết nối tức thì Nhà trường – GVCN – GVBM – Phụ huynh trên nền tảng
            phân quyền chặt chẽ.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-6 border-t border-white/15 pt-7 text-xs text-blue-100">
          <div>
            <p className="text-xl font-extrabold text-white tabular-nums font-display">100 điểm</p>
            <p className="mt-1 text-blue-200">Khởi đầu mỗi tháng</p>
          </div>
          <div>
            <p className="text-xl font-extrabold text-white tabular-nums font-display">5 Vai trò</p>
            <p className="mt-1 text-blue-200">Admin · BGH · GVCN · GVBM · PH</p>
          </div>
          <div>
            <p className="text-xl font-extrabold text-white tabular-nums font-display">THCS & THPT</p>
            <p className="mt-1 text-blue-200">Thống kê xuyên suốt Khối 6–12</p>
          </div>
        </div>
      </div>

      {/* Right login & 5-role selector */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="text-2xl sm:text-[28px] font-extrabold text-[#172B4D] tracking-tight font-display">
              Đăng nhập hệ thống
            </h2>
            <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
              Đăng nhập bằng Google để lưu trữ Cloud Firestore, hoặc trải nghiệm ngay 5 vai trò với
              dữ liệu THCS & THPT đầy đủ.
            </p>
          </div>

          <div className="eb-card p-5 space-y-3">
            <Button size="lg" variant="brand" className="w-full" onClick={signInGoogle}>
              <Users className="w-4 h-4" />
              Đăng nhập bằng Google (Cloud Firestore)
            </Button>
            <p className="text-xs text-slate-500 text-center leading-relaxed">
              Bảo vệ bằng Firebase Auth & Security Rules · Bắt buộc đổi mật khẩu khi đăng nhập lần đầu.
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-bold text-[#172B4D]">
              Trải nghiệm nhanh theo 5 vai trò phân quyền (Demo)
            </div>
            <div className="grid grid-cols-1 gap-2">
              {DEMO_ROLES.map((item) => (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => enterDemoRole(item.role)}
                  className="eb-card eb-card-interactive w-full flex items-center justify-between gap-3 p-3 text-left cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#F2F6FC] border border-slate-100 flex items-center justify-center shrink-0">
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#172B4D]">{item.title}</div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">{item.subtitle}</div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-[#2563EB] group-hover:translate-x-0.5 transition-all shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
