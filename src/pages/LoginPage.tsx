import React from 'react';
import { GraduationCap, HeartHandshake, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import { Button } from '../components/ui/Primitives';

const CAMPUS_IMAGE = '/src/assets/images/login_campus_banner_1795770218081.jpg';

const DEMO_ROLES: { role: UserRole; title: string; subtitle: string; icon: React.ReactNode }[] = [
  {
    role: 'ADMIN',
    title: 'Quản trị / Ban Giám Hiệu',
    subtitle: 'Toàn trường · Cấu hình mã lỗi, báo cáo, Audit Log',
    icon: <ShieldCheck className="w-4 h-4 text-[#172B4D]" />,
  },
  {
    role: 'GVCN',
    title: 'Giáo viên Chủ nhiệm (10A1)',
    subtitle: 'Xác minh sự việc · Kế hoạch hỗ trợ & cam kết lớp',
    icon: <UserCheck className="w-4 h-4 text-[#3B82F6]" />,
  },
  {
    role: 'GVBM',
    title: 'Giáo viên Bộ môn (Vật lý)',
    subtitle: 'Ghi nhận hành vi nhanh 10–15 giây · Tra cứu lớp',
    icon: <GraduationCap className="w-4 h-4 text-[#16A34A]" />,
  },
  {
    role: 'PARENT',
    title: 'Phụ huynh học sinh',
    subtitle: 'Chỉ xem hồ sơ con · Điểm, thông báo & phối hợp GVCN',
    icon: <HeartHandshake className="w-4 h-4 text-amber-600" />,
  },
];

export const LoginPage: React.FC = () => {
  const { signInGoogle, enterDemoRole } = useApp();

  return (
    <div className="min-h-screen bg-[#F6F8FC] grid grid-cols-1 lg:grid-cols-12">
      {/* Left editorial school visual */}
      <div className="lg:col-span-6 relative bg-[#172B4D] text-white flex flex-col justify-between p-8 lg:p-12 overflow-hidden">
        <img
          src={CAMPUS_IMAGE}
          alt="Không gian trường học hiện đại EduBehavior 360"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#172B4D] via-[#172B4D]/80 to-[#172B4D]/55" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white text-[#172B4D] font-extrabold text-sm flex items-center justify-center">
            EB
          </div>
          <span className="text-lg font-extrabold tracking-tight">EduBehavior 360</span>
        </div>

        <div className="relative z-10 my-12 max-w-xl">
          <h1 className="text-3xl lg:text-4xl font-extrabold leading-tight tracking-tight">
            Đồng hành phát triển hành vi tích cực cho từng học sinh.
          </h1>
          <p className="mt-4 text-sm lg:text-base text-slate-200 leading-relaxed">
            Ghi nhận đúng · Kết nối nhanh · Giáo dục kịp thời · Phát triển từng học sinh.
            Nền tảng quản trị hành vi nhân văn kết nối Nhà trường, Giáo viên và Phụ huynh trên dữ liệu thời gian thực.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-4 border-t border-white/15 pt-6 text-xs text-slate-200">
          <div>
            <p className="text-lg font-bold text-white tabular-nums">10–15s</p>
            <p className="mt-0.5 text-slate-300">Ghi nhận sự việc nhanh</p>
          </div>
          <div>
            <p className="text-lg font-bold text-white tabular-nums">4 Vai trò</p>
            <p className="mt-0.5 text-slate-300">Phân quyền bảo mật RBAC</p>
          </div>
          <div>
            <p className="text-lg font-bold text-white tabular-nums">360°</p>
            <p className="mt-0.5 text-slate-300">Theo dõi & hỗ trợ tiến bộ</p>
          </div>
        </div>
      </div>

      {/* Right login & role selector */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md space-y-8">
          <div>
            <h2 className="text-2xl font-extrabold text-[#172B4D] tracking-tight">
              Đăng nhập hệ thống
            </h2>
            <p className="text-sm text-slate-500 mt-1.5">
              Sử dụng tài khoản Google nhà trường để lưu trữ trực tiếp trên Cloud Firestore, hoặc trải nghiệm ngay với bộ dữ liệu mẫu.
            </p>
          </div>

          {/* Primary Google Sign-in */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <Button size="lg" className="w-full" onClick={signInGoogle}>
              <Users className="w-4 h-4" />
              Đăng nhập bằng Google (Cloud Firestore)
            </Button>
            <p className="text-xs text-slate-500 text-center leading-relaxed">
              Dữ liệu được bảo vệ bằng Firebase Authentication và Firestore Security Rules theo từng vai trò.
            </p>
          </div>

          {/* Demo Role Evaluation */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#172B4D]">
                Trải nghiệm nhanh theo vai trò (Dữ liệu mẫu Demo)
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              {DEMO_ROLES.map((item) => (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => enterDemoRole(item.role)}
                  className="w-full flex items-center gap-3.5 p-3.5 bg-white border border-slate-200 rounded-xl hover:border-[#3B82F6] hover:bg-[#EAF2FF]/40 transition-colors text-left cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#172B4D]">{item.title}</div>
                    <div className="text-xs text-slate-500 truncate">{item.subtitle}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
