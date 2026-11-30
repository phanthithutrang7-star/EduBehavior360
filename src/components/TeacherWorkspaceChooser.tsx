import React from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  LogOut,
  Repeat2,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EduBehaviorLogoMark } from './SchoolIllustration';

export const TeacherWorkspaceChooser: React.FC = () => {
  const { activeUser, classes, switchTeacherWorkspace, signOutAll } = useApp();

  if (!activeUser) return null;

  const homeroomClass = activeUser.homeroomClassId
    ? classes.find((c) => c.id === activeUser.homeroomClassId)
    : classes.find((c) => c.homeroomTeacherId === activeUser.uid);

  const teachingClassCodes = (activeUser.assignedClassIds || [])
    .map((cid) => classes.find((c) => c.id === cid)?.code)
    .filter(Boolean) as string[];

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#F4F8FF] via-[#EEF4FD] to-[#E6F0FC] flex flex-col justify-between p-4 sm:p-8">
      {/* Top Bar */}
      <header className="max-w-4xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <EduBehaviorLogoMark size="md" />
          <div>
            <div className="text-[17px] font-extrabold text-[#0B2249] font-display leading-tight">
              EduBehavior <span className="text-[#F37021]">360</span>
            </div>
            <div className="text-[11px] font-medium text-slate-500">
              Hệ thống quản lý điểm văn minh học sinh
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={signOutAll}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-[#EF4444] hover:bg-white border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Đăng xuất
        </button>
      </header>

      {/* Main Workspace Selection */}
      <main className="max-w-4xl w-full mx-auto my-auto py-8 sm:py-10 animate-eb-fade">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-blue-200/80 shadow-xs text-xs font-bold text-[#1D56B3] mb-4">
            <span>Tài khoản giáo viên:</span>
            <span className="font-mono text-[#0B2249]">{activeUser.username || activeUser.email}</span>
            {activeUser.subject && (
              <>
                <span className="text-slate-300">·</span>
                <span className="text-slate-600">Môn {activeUser.subject}</span>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B2249] font-display tracking-tight">
            Xin chào, {activeUser.displayName}
          </h1>
          <p className="text-sm sm:text-[15px] text-slate-600 mt-2">
            Chọn phân hệ làm việc bạn muốn truy cập ngay bây giờ.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
          {/* Card 1: GVCN */}
          <button
            type="button"
            onClick={() => switchTeacherWorkspace('GVCN')}
            className="group text-left bg-white rounded-[22px] p-6 sm:p-7 border-2 border-slate-200/80 hover:border-[#2563EB] shadow-[0_10px_30px_rgba(14,36,77,0.06)] hover:shadow-[0_18px_40px_rgba(37,99,235,0.14)] hover:-translate-y-1 transition-all duration-200 flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="w-13 h-13 rounded-2xl bg-[#E6F4FF] text-[#0284C7] flex items-center justify-center shrink-0 group-hover:bg-[#2563EB] group-hover:text-white transition-colors">
                  <UserCheck className="w-6 h-6" />
                </div>
                <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-[#EAF3FF] text-[#1D56B3]">
                  {homeroomClass ? `Lớp CN: ${homeroomClass.code}` : 'Phân hệ Chủ nhiệm'}
                </span>
              </div>

              <h2 className="text-xl font-extrabold text-[#0B2249] font-display mt-5 group-hover:text-[#1D56B3] transition-colors">
                Giáo viên Chủ nhiệm (GVCN)
              </h2>
              <p className="text-xs sm:text-[13px] text-slate-500 mt-1.5 leading-relaxed">
                Quản lý toàn diện nề nếp, điểm văn minh tháng và phối hợp phụ huynh cho lớp chủ nhiệm.
              </p>

              <ul className="mt-5 space-y-2.5 text-xs sm:text-[13px] text-[#172B4D]">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                  <span>Theo dõi điểm văn minh tháng &amp; danh sách cảnh báo của lớp</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                  <span>Xem toàn bộ vi phạm do các GVBM ghi nhận, duyệt hoặc hủy lỗi sai</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                  <span>Đánh giá KQRL Thông tư 22, lập cam kết &amp; xuất báo cáo Excel lớp</span>
                </li>
              </ul>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-sm font-bold text-[#2563EB]">
              <span>Vào phân hệ GVCN</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </button>

          {/* Card 2: GVBM */}
          <button
            type="button"
            onClick={() => switchTeacherWorkspace('GVBM')}
            className="group text-left bg-white rounded-[22px] p-6 sm:p-7 border-2 border-slate-200/80 hover:border-[#16A34A] shadow-[0_10px_30px_rgba(14,36,77,0.06)] hover:shadow-[0_18px_40px_rgba(22,163,74,0.14)] hover:-translate-y-1 transition-all duration-200 flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="w-13 h-13 rounded-2xl bg-[#EAF9EE] text-[#16A34A] flex items-center justify-center shrink-0 group-hover:bg-[#16A34A] group-hover:text-white transition-colors">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-[#EAF9EE] text-[#15803D] max-w-[190px] truncate">
                  {teachingClassCodes.length > 0
                    ? `Dạy: ${teachingClassCodes.slice(0, 4).join(', ')}${teachingClassCodes.length > 4 ? '...' : ''}`
                    : 'Các lớp bộ môn'}
                </span>
              </div>

              <h2 className="text-xl font-extrabold text-[#0B2249] font-display mt-5 group-hover:text-[#15803D] transition-colors">
                Giáo viên Bộ môn (GVBM)
              </h2>
              <p className="text-xs sm:text-[13px] text-slate-500 mt-1.5 leading-relaxed">
                Ghi nhận nhanh vi phạm trong tiết học và gửi thông báo tức thời đến GVCN &amp; Phụ huynh.
              </p>

              <ul className="mt-5 space-y-2.5 text-xs sm:text-[13px] text-[#172B4D]">
                <li className="flex items-start gap-2">
                  <BookOpen className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                  <span>Ghi nhận vi phạm nhanh 10 giây cho 1 hoặc nhiều học sinh theo lớp</span>
                </li>
                <li className="flex items-start gap-2">
                  <BookOpen className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                  <span>Tự động trừ điểm theo cấp độ, gửi thông báo về GVCN &amp; PHHS</span>
                </li>
                <li className="flex items-start gap-2">
                  <BookOpen className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                  <span>Xem danh sách các lớp giảng dạy &amp; lịch sử lỗi đã ghi nhận</span>
                </li>
              </ul>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-sm font-bold text-[#16A34A]">
              <span>Vào phân hệ GVBM</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </button>
        </div>

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Repeat2 className="w-4 h-4 text-[#2563EB] shrink-0" />
          <span>
            Bạn có thể chuyển đổi qua lại giữa <strong>GVCN</strong> và <strong>GVBM</strong> bất cứ
            lúc nào trên thanh tiêu đề mà không cần đăng xuất.
          </span>
        </div>
      </main>

      <footer className="max-w-4xl w-full mx-auto text-center text-[11px] text-slate-400">
        EduBehavior 360 · Một tài khoản giáo viên duy nhất cho cả hai phân hệ Chủ nhiệm &amp; Bộ môn
      </footer>
    </div>
  );
};
