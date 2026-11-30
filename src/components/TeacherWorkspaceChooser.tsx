import React from 'react';
import { ArrowRight, GraduationCap, LogOut, UserCheck } from 'lucide-react';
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
    <div className="min-h-screen w-full bg-[#F8FAFC] flex flex-col p-6 sm:p-8">
      <header className="max-w-3xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <EduBehaviorLogoMark size="sm" />
          <span className="text-base font-bold text-[#0F172A] font-display">EduBehavior 360</span>
        </div>

        <button
          type="button"
          onClick={signOutAll}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-[#DC2626] hover:bg-white border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Đăng xuất
        </button>
      </header>

      <main className="max-w-3xl w-full mx-auto my-auto py-10 animate-eb-fade">
        <div className="mb-8">
          <p className="text-xs font-medium text-slate-500">
            {activeUser.username || activeUser.email}
            {activeUser.subject ? ` · Môn ${activeUser.subject}` : ''}
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] font-display tracking-tight mt-1">
            Xin chào, {activeUser.displayName}
          </h1>
          <p className="text-sm text-slate-500 mt-1">Chọn phân hệ làm việc.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => switchTeacherWorkspace('GVCN')}
            className="group text-left bg-white rounded-xl p-6 border border-slate-200 hover:border-[#2563EB] transition-colors flex flex-col justify-between gap-6 cursor-pointer"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="w-10 h-10 rounded-lg bg-blue-50 text-[#2563EB] flex items-center justify-center">
                  <UserCheck className="w-5 h-5" />
                </span>
                <span className="text-xs font-semibold text-[#2563EB]">
                  {homeroomClass ? `Lớp ${homeroomClass.code}` : 'Chủ nhiệm'}
                </span>
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#0F172A] group-hover:text-[#2563EB] transition-colors">
                  Giáo viên Chủ nhiệm
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Quản lý điểm tháng, cảnh báo và phụ huynh lớp chủ nhiệm.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs font-semibold text-[#2563EB] pt-3 border-t border-slate-100">
              <span>Vào GVCN</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => switchTeacherWorkspace('GVBM')}
            className="group text-left bg-white rounded-xl p-6 border border-slate-200 hover:border-[#16A34A] transition-colors flex flex-col justify-between gap-6 cursor-pointer"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="w-10 h-10 rounded-lg bg-emerald-50 text-[#16A34A] flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </span>
                <span className="text-xs font-semibold text-[#16A34A] truncate max-w-[160px]">
                  {teachingClassCodes.length > 0 ? teachingClassCodes.slice(0, 4).join(', ') : 'Bộ môn'}
                </span>
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#0F172A] group-hover:text-[#16A34A] transition-colors">
                  Giáo viên Bộ môn
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Ghi nhận nhanh vi phạm trong tiết học và gửi GVCN.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs font-semibold text-[#16A34A] pt-3 border-t border-slate-100">
              <span>Vào GVBM</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>
        </div>
      </main>
    </div>
  );
};
