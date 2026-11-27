import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { Button, Card, inputCls } from '../components/ui/Primitives';
import { exportToCsv, exportToExcel } from '../utils/excel';

type ReportLens = 'school' | 'grade' | 'class' | 'student' | 'teacher' | 'behavior';

export const ReportsPage: React.FC = () => {
  const {
    visibleStudents,
    visibleClasses,
    visibleViolations,
    visiblePositive,
    teachers,
    studentMetricsMap,
    schoolYears,
    settings,
  } = useApp();

  const [lens, setLens] = useState<ReportLens>('school');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [levelFilter, setLevelFilter] = useState('ALL');

  const activeViolations = useMemo(
    () =>
      visibleViolations
        .filter((v) => v.status !== 'CANCELLED')
        .filter((v) => gradeFilter === 'ALL' || v.grade === gradeFilter)
        .filter((v) => classFilter === 'ALL' || v.classId === classFilter)
        .filter((v) => levelFilter === 'ALL' || String(v.level) === levelFilter),
    [visibleViolations, gradeFilter, classFilter, levelFilter],
  );

  const scopedStudents = useMemo(
    () =>
      visibleStudents
        .filter((s) => gradeFilter === 'ALL' || s.grade === gradeFilter)
        .filter((s) => classFilter === 'ALL' || s.classId === classFilter),
    [visibleStudents, gradeFilter, classFilter],
  );

  const avgScore = useMemo(() => {
    if (scopedStudents.length === 0) return 100;
    return Math.round(
      scopedStudents.reduce((s, x) => s + (studentMetricsMap[x.id]?.currentScore ?? 100), 0) /
        scopedStudents.length,
    );
  }, [scopedStudents, studentMetricsMap]);

  const gradeSummary = useMemo(() => {
    const grades = Array.from(new Set(visibleClasses.map((c) => c.grade)));
    return grades.map((g) => {
      const stus = visibleStudents.filter((s) => s.grade === g);
      const viols = activeViolations.filter((v) => v.grade === g);
      const pos = visiblePositive.filter((p) => stus.some((s) => s.id === p.studentId));
      const avg =
        stus.length > 0
          ? Math.round(stus.reduce((sum, s) => sum + (studentMetricsMap[s.id]?.currentScore ?? 100), 0) / stus.length)
          : 100;
      return {
        name: g,
        hocSinh: stus.length,
        suViec: viols.length,
        taiPham: viols.filter((v) => v.isRepeat).length,
        tichCuc: pos.length,
        diemTB: avg,
      };
    });
  }, [visibleClasses, visibleStudents, activeViolations, visiblePositive, studentMetricsMap]);

  const classSummary = useMemo(() => {
    return visibleClasses.map((c) => {
      const stus = visibleStudents.filter((s) => s.classId === c.id);
      const viols = activeViolations.filter((v) => v.classId === c.id);
      const pos = visiblePositive.filter((p) => p.classId === c.id);
      const avg =
        stus.length > 0
          ? Math.round(stus.reduce((sum, s) => sum + (studentMetricsMap[s.id]?.currentScore ?? 100), 0) / stus.length)
          : 100;
      return {
        name: c.code,
        khoi: c.grade,
        gvcn: c.homeroomTeacherName,
        hocSinh: stus.length,
        suViec: viols.length,
        taiPham: viols.filter((v) => v.isRepeat).length,
        tichCuc: pos.length,
        diemTB: avg,
      };
    });
  }, [visibleClasses, visibleStudents, activeViolations, visiblePositive, studentMetricsMap]);

  const teacherSummary = useMemo(() => {
    const map: Record<string, { name: string; total: number; verified: number; pending: number }> = {};
    teachers.forEach((t) => {
      map[t.fullName] = { name: t.fullName, total: 0, verified: 0, pending: 0 };
    });
    activeViolations.forEach((v) => {
      if (!map[v.reporterName]) {
        map[v.reporterName] = { name: v.reporterName, total: 0, verified: 0, pending: 0 };
      }
      map[v.reporterName].total += 1;
      if (v.status === 'VERIFIED' || v.status === 'ADJUSTED') map[v.reporterName].verified += 1;
      if (v.status === 'PENDING_VERIFICATION') map[v.reporterName].pending += 1;
    });
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [teachers, activeViolations]);

  const behaviorSummary = useMemo(() => {
    const map: Record<string, { code: string; name: string; level: number; count: number }> = {};
    activeViolations.forEach((v) => {
      if (!map[v.violationCode]) {
        map[v.violationCode] = { code: v.violationCode, name: v.violationNameVi, level: v.level, count: 0 };
      }
      map[v.violationCode].count += 1;
    });
    return Object.values(map).sort((a, b) => b.count - a.count);
  }, [activeViolations]);

  const exportRows = () => {
    if (lens === 'grade') return gradeSummary;
    if (lens === 'class') return classSummary;
    if (lens === 'teacher') return teacherSummary;
    if (lens === 'behavior') return behaviorSummary;
    return scopedStudents.map((s) => {
      const m = studentMetricsMap[s.id];
      return {
        'Mã HS': s.studentCode,
        'Học sinh': s.fullName,
        'Lớp': s.className,
        'Khối': s.grade,
        'Điểm hiện tại': m?.currentScore ?? 100,
        'Sự việc': m?.violationCountMonth ?? 0,
        'Tái phạm': m?.repeatCountMonth ?? 0,
        'Tích cực': m?.positiveCountMonth ?? 0,
      };
    });
  };

  const activeSchoolYear = schoolYears.find((y) => y.id === settings.activeSchoolYearId)?.name || '2026 – 2027';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D] tracking-tight">Trung tâm Báo cáo & Phân tích</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {activeSchoolYear} · {settings.activeSemester} · Tổng hợp đa chiều phục vụ Ban Giám Hiệu và GVCN.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <Button
            variant="secondary"
            onClick={() => exportToExcel(exportRows() as Record<string, unknown>[], `bao-cao-${lens}-edubehavior360.xlsx`, 'BaoCao')}
          >
            <FileSpreadsheet className="w-4 h-4" />
            Xuất Excel
          </Button>
          <Button
            variant="secondary"
            onClick={() => exportToCsv(exportRows() as Record<string, unknown>[], `bao-cao-${lens}-edubehavior360.csv`)}
          >
            <Download className="w-4 h-4" />
            Xuất CSV
          </Button>
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer className="w-4 h-4" />
            In / PDF
          </Button>
        </div>
      </div>

      {/* Report Lens Tabs & Filters */}
      <Card padding="sm" className="space-y-3 no-print">
        <div className="flex items-center gap-1 overflow-x-auto bg-slate-100 p-1 rounded-lg">
          {[
            { id: 'school', label: 'Toàn trường' },
            { id: 'grade', label: 'Theo khối' },
            { id: 'class', label: 'Theo lớp' },
            { id: 'student', label: 'Theo học sinh' },
            { id: 'teacher', label: 'Theo giáo viên' },
            { id: 'behavior', label: 'Theo hành vi' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setLens(t.id as ReportLens)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                lens === t.id ? 'bg-white text-[#172B4D] shadow-sm' : 'text-slate-600 hover:text-[#172B4D]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className={inputCls}>
            <option value="ALL">Tất cả khối</option>
            <option value="Khối 10">Khối 10</option>
            <option value="Khối 11">Khối 11</option>
            <option value="Khối 12">Khối 12</option>
          </select>
          <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className={inputCls}>
            <option value="ALL">Tất cả lớp</option>
            {visibleClasses.map((c) => (
              <option key={c.id} value={c.id}>
                Lớp {c.code}
              </option>
            ))}
          </select>
          <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)} className={inputCls}>
            <option value="ALL">Tất cả cấp độ</option>
            <option value="1">Cấp độ 1</option>
            <option value="2">Cấp độ 2</option>
            <option value="3">Cấp độ 3</option>
            <option value="4">Cấp độ 4</option>
          </select>
        </div>
      </Card>

      {/* Top KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <p className="text-xs text-slate-500">Học sinh trong phạm vi</p>
          <p className="text-2xl font-extrabold text-[#172B4D] tabular-nums mt-1.5">{scopedStudents.length}</p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">Điểm hành vi trung bình</p>
          <p className="text-2xl font-extrabold text-[#3B82F6] tabular-nums mt-1.5">{avgScore} / 100</p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">Tổng sự việc ghi nhận</p>
          <p className="text-2xl font-extrabold text-[#172B4D] tabular-nums mt-1.5">{activeViolations.length}</p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">Hành vi tích cực</p>
          <p className="text-2xl font-extrabold text-[#16A34A] tabular-nums mt-1.5">{visiblePositive.length}</p>
        </Card>
      </div>

      {/* Visual Chart */}
      <Card>
        <h2 className="text-base font-bold text-[#172B4D] mb-4">
          {lens === 'grade'
            ? 'So sánh khối học (Sự việc vs Tích cực)'
            : lens === 'teacher'
              ? 'Số lượng ghi nhận theo giáo viên'
              : lens === 'behavior'
                ? 'Nhóm mã hành vi ghi nhận nhiều nhất'
                : 'So sánh lớp học (Sự việc vs Tích cực)'}
        </h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            {lens === 'grade' ? (
              <BarChart data={gradeSummary}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#172B4D' }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="suViec" name="Sự việc" fill="#3B82F6" radius={[6, 6, 0, 0]} barSize={28} />
                <Bar dataKey="tichCuc" name="Tích cực" fill="#16A34A" radius={[6, 6, 0, 0]} barSize={28} />
              </BarChart>
            ) : lens === 'teacher' ? (
              <BarChart data={teacherSummary}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#172B4D' }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="total" name="Tổng bản ghi" fill="#172B4D" radius={[6, 6, 0, 0]} barSize={28} />
              </BarChart>
            ) : lens === 'behavior' ? (
              <BarChart data={behaviorSummary}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#172B4D' }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" name="Lượt ghi nhận" fill="#3B82F6" radius={[6, 6, 0, 0]} barSize={28} />
              </BarChart>
            ) : (
              <BarChart data={classSummary}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#172B4D' }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="suViec" name="Sự việc" fill="#3B82F6" radius={[6, 6, 0, 0]} barSize={28} />
                <Bar dataKey="tichCuc" name="Tích cực" fill="#16A34A" radius={[6, 6, 0, 0]} barSize={28} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Detailed Data Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-sm text-[#172B4D]">
          Bảng số liệu chi tiết
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                {lens === 'teacher' ? (
                  <>
                    <th className="py-2.5 px-4">Giáo viên</th>
                    <th className="py-2.5 px-4 text-right">Tổng bản ghi</th>
                    <th className="py-2.5 px-4 text-right">Đã xác minh</th>
                    <th className="py-2.5 px-4 text-right">Chờ xác minh</th>
                  </>
                ) : lens === 'behavior' ? (
                  <>
                    <th className="py-2.5 px-4">Mã lỗi</th>
                    <th className="py-2.5 px-4">Tên hành vi</th>
                    <th className="py-2.5 px-4 text-right">Cấp độ</th>
                    <th className="py-2.5 px-4 text-right">Số lượt</th>
                  </>
                ) : (
                  <>
                    <th className="py-2.5 px-4">Đơn vị / Lớp</th>
                    <th className="py-2.5 px-4 text-right">Học sinh</th>
                    <th className="py-2.5 px-4 text-right">Điểm TB</th>
                    <th className="py-2.5 px-4 text-right">Sự việc</th>
                    <th className="py-2.5 px-4 text-right">Tái phạm</th>
                    <th className="py-2.5 px-4 text-right">Tích cực</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {lens === 'teacher' &&
                teacherSummary.map((r) => (
                  <tr key={r.name}>
                    <td className="py-3 px-4 font-semibold text-[#172B4D]">{r.name}</td>
                    <td className="py-3 px-4 text-right font-bold">{r.total}</td>
                    <td className="py-3 px-4 text-right text-[#16A34A]">{r.verified}</td>
                    <td className="py-3 px-4 text-right text-amber-700">{r.pending}</td>
                  </tr>
                ))}
              {lens === 'behavior' &&
                behaviorSummary.map((r) => (
                  <tr key={r.code}>
                    <td className="py-3 px-4 font-mono font-bold text-[#172B4D]">{r.code}</td>
                    <td className="py-3 px-4">{r.name}</td>
                    <td className="py-3 px-4 text-right">Cấp {r.level}</td>
                    <td className="py-3 px-4 text-right font-bold">{r.count}</td>
                  </tr>
                ))}
              {(lens === 'school' || lens === 'class' || lens === 'student') &&
                classSummary.map((r) => (
                  <tr key={r.name}>
                    <td className="py-3 px-4 font-semibold text-[#172B4D]">
                      Lớp {r.name} <span className="text-xs font-normal text-slate-400">· {r.gvcn}</span>
                    </td>
                    <td className="py-3 px-4 text-right">{r.hocSinh}</td>
                    <td className="py-3 px-4 text-right font-bold text-[#3B82F6]">{r.diemTB}</td>
                    <td className="py-3 px-4 text-right">{r.suViec}</td>
                    <td className="py-3 px-4 text-right text-amber-700">{r.taiPham}</td>
                    <td className="py-3 px-4 text-right text-[#16A34A] font-semibold">{r.tichCuc}</td>
                  </tr>
                ))}
              {lens === 'grade' &&
                gradeSummary.map((r) => (
                  <tr key={r.name}>
                    <td className="py-3 px-4 font-semibold text-[#172B4D]">{r.name}</td>
                    <td className="py-3 px-4 text-right">{r.hocSinh}</td>
                    <td className="py-3 px-4 text-right font-bold text-[#3B82F6]">{r.diemTB}</td>
                    <td className="py-3 px-4 text-right">{r.suViec}</td>
                    <td className="py-3 px-4 text-right text-amber-700">{r.taiPham}</td>
                    <td className="py-3 px-4 text-right text-[#16A34A] font-semibold">{r.tichCuc}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
