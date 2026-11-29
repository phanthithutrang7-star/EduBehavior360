import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import {
  EducationLevel,
  ViolationLevel,
  getCurrentMonthKey,
  getScoreTier,
  getWeekOfMonth,
} from '../types';
import { Button, Card, inputCls } from '../components/ui/Primitives';
import { exportToExcel } from '../utils/excel';

const LEVEL_COLORS: Record<ViolationLevel, string> = {
  1: '#3B82F6',
  2: '#F59E0B',
  3: '#F87171',
  4: '#A855F7',
};

export const ReportsPage: React.FC = () => {
  const {
    visibleClasses,
    visibleStudents,
    visibleViolations,
    studentMetricsMap,
    settings,
    addToast,
  } = useApp();

  const [monthFilter, setMonthFilter] = useState<'CURRENT' | 'ALL'>('CURRENT');
  const [weekFilter, setWeekFilter] = useState<'ALL' | '1' | '2' | '3' | '4'>('ALL');
  const [eduFilter, setEduFilter] = useState<'ALL' | EducationLevel>('ALL');
  const [gradeFilter, setGradeFilter] = useState<string>('ALL');
  const [classFilter, setClassFilter] = useState<string>('ALL');

  const currentMonth = getCurrentMonthKey();

  const gradeOptions = useMemo(() => {
    const set = new Set<number>();
    visibleClasses.forEach((c) => {
      if (eduFilter === 'ALL' || c.educationLevel === eduFilter) set.add(c.gradeNumber);
    });
    return Array.from(set).sort((a, b) => a - b);
  }, [visibleClasses, eduFilter]);

  const classOptions = useMemo(
    () =>
      visibleClasses
        .filter((c) => (eduFilter === 'ALL' ? true : c.educationLevel === eduFilter))
        .filter((c) => (gradeFilter === 'ALL' ? true : String(c.gradeNumber) === gradeFilter))
        .sort((a, b) => a.gradeNumber - b.gradeNumber || a.code.localeCompare(b.code)),
    [visibleClasses, eduFilter, gradeFilter],
  );

  const scopedStudents = useMemo(
    () =>
      visibleStudents.filter((s) => {
        if (eduFilter !== 'ALL' && s.educationLevel !== eduFilter) return false;
        if (gradeFilter !== 'ALL' && String(s.gradeNumber) !== gradeFilter) return false;
        if (classFilter !== 'ALL' && s.classId !== classFilter) return false;
        return true;
      }),
    [visibleStudents, eduFilter, gradeFilter, classFilter],
  );

  const scopedStudentIds = useMemo(() => new Set(scopedStudents.map((s) => s.id)), [scopedStudents]);

  const scopedViolations = useMemo(
    () =>
      visibleViolations.filter((v) => {
        if (v.status === 'CANCELLED') return false;
        if (!scopedStudentIds.has(v.studentId)) return false;
        if (monthFilter === 'CURRENT' && v.monthKey !== currentMonth) return false;
        if (weekFilter !== 'ALL' && String(getWeekOfMonth(v.occurredAt)) !== weekFilter) return false;
        return true;
      }),
    [visibleViolations, scopedStudentIds, monthFilter, weekFilter, currentMonth],
  );

  const avgScore = useMemo(() => {
    if (scopedStudents.length === 0) return '100.0';
    const sum = scopedStudents.reduce((acc, s) => acc + (studentMetricsMap[s.id]?.currentScore ?? 100), 0);
    return (sum / scopedStudents.length).toFixed(1);
  }, [scopedStudents, studentMetricsMap]);

  const levelData = useMemo(() => {
    const counts: Record<ViolationLevel, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    scopedViolations.forEach((v) => {
      counts[v.level] = (counts[v.level] || 0) + 1;
    });
    const total = scopedViolations.length;
    return ([1, 2, 3, 4] as ViolationLevel[]).map((lvl) => ({
      name: `Cấp ${lvl}`,
      value: counts[lvl],
      pct: total > 0 ? Math.round((counts[lvl] / total) * 100) : 0,
      color: LEVEL_COLORS[lvl],
    }));
  }, [scopedViolations]);

  const top5Codes = useMemo(() => {
    const map = new Map<string, { code: string; name: string; count: number; points: number }>();
    scopedViolations.forEach((v) => {
      const cur = map.get(v.violationCode);
      if (cur) {
        cur.count += 1;
        cur.points += v.pointsDeducted;
      } else {
        map.set(v.violationCode, {
          code: v.violationCode,
          name: `${v.violationCode} · ${v.violationNameVi}`,
          count: 1,
          points: v.pointsDeducted,
        });
      }
    });
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [scopedViolations]);

  const classStats = useMemo(() => {
    return classOptions.map((c) => {
      const stus = scopedStudents.filter((s) => s.classId === c.id);
      const clsViols = scopedViolations.filter((v) => v.classId === c.id);
      const avg =
        stus.length > 0
          ? Number(
              (
                stus.reduce((acc, s) => acc + (studentMetricsMap[s.id]?.currentScore ?? 100), 0) /
                stus.length
              ).toFixed(1),
            )
          : 100;
      return {
        cls: c,
        studentCount: stus.length,
        avgScore: avg,
        violations: clsViols.length,
        severeCount: clsViols.filter((v) => v.level >= 3).length,
        repeatCount: clsViols.filter((v) => v.isRepeat).length,
        totalDeducted: clsViols.reduce((s, v) => s + v.pointsDeducted, 0),
      };
    });
  }, [classOptions, scopedStudents, scopedViolations, studentMetricsMap]);

  const exportClassSummaryExcel = () => {
    exportToExcel(
      classStats.map((r) => ({
        Lớp: r.cls.code,
        'Cấp học': r.cls.educationLevel,
        Khối: r.cls.gradeNumber,
        GVCN: r.cls.homeroomTeacherName,
        'Sĩ số': r.studentCount,
        'Điểm văn minh TB': r.avgScore,
        'Tổng lượt vi phạm': r.violations,
        'Vi phạm Cấp 3–4': r.severeCount,
        'Lượt tái phạm': r.repeatCount,
        'Tổng điểm trừ': r.totalDeducted,
      })),
      `BaoCaoTheoLop_${currentMonth}.xlsx`,
      'TongHopLop',
    );
    addToast('success', 'Đã xuất báo cáo tổng hợp theo lớp ra Excel.');
  };

  const exportStudentSummaryExcel = () => {
    exportToExcel(
      scopedStudents.map((s) => {
        const m = studentMetricsMap[s.id];
        const stuV = scopedViolations.filter((v) => v.studentId === s.id);
        return {
          'Mã HS': s.studentCode,
          'Họ và tên': s.fullName,
          Lớp: s.className,
          'Cấp học': s.educationLevel,
          Khối: s.gradeNumber,
          'Điểm khởi đầu': 100,
          'Điểm trừ trong kỳ': stuV.reduce((acc, v) => acc + v.pointsDeducted, 0),
          'Điểm văn minh tháng': m?.currentScore ?? 100,
          'Số lượt vi phạm': stuV.length,
          'Xếp loại': (m?.monthlyRank ?? getScoreTier(m?.currentScore ?? 100, settings)).label,
        };
      }),
      `BaoCaoTheoHocSinh_${currentMonth}.xlsx`,
      'HocSinh',
    );
    addToast('success', 'Đã xuất báo cáo điểm văn minh học sinh ra Excel.');
  };

  const exportViolationsExcel = () => {
    exportToExcel(
      scopedViolations.map((v) => ({
        'Mã phiếu': v.recordCode,
        'Thời gian': new Date(v.occurredAt).toLocaleString('vi-VN'),
        'Học sinh': v.studentName,
        'Mã HS': v.studentCode,
        Lớp: v.className,
        'Mã lỗi': v.violationCode,
        'Tên lỗi': v.violationNameVi,
        'Cấp độ': `Cấp ${v.level}`,
        'Điểm trừ': -v.pointsDeducted,
        'Giáo viên': v.reporterName,
        'Môn học': v.reporterSubject || '—',
      })),
      `ChiTietViPham_${currentMonth}.xlsx`,
      'ChiTietViPham',
    );
    addToast('success', 'Đã xuất danh sách chi tiết vi phạm ra Excel.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D]">Báo cáo & Thống kê Điểm văn minh</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Phân tích theo Tháng, Tuần, Cấp học (THCS / THPT), Khối (6–12) và Lớp; hỗ trợ xuất Excel nhiều góc độ.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={exportClassSummaryExcel}>
            <FileSpreadsheet className="w-4 h-4 text-[#16A34A]" />
            Excel theo lớp
          </Button>
          <Button variant="secondary" size="sm" onClick={exportStudentSummaryExcel}>
            <Download className="w-4 h-4 text-[#2563EB]" />
            Excel học sinh
          </Button>
          <Button variant="primary" size="sm" onClick={exportViolationsExcel}>
            <Download className="w-4 h-4" />
            Excel chi tiết lỗi
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card padding="sm">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value as 'CURRENT' | 'ALL')}
            className={inputCls}
          >
            <option value="CURRENT">Tháng {currentMonth}</option>
            <option value="ALL">Tất cả tháng</option>
          </select>

          <select
            value={weekFilter}
            onChange={(e) => setWeekFilter(e.target.value as typeof weekFilter)}
            className={inputCls}
          >
            <option value="ALL">Tất cả tuần</option>
            <option value="1">Tuần 1</option>
            <option value="2">Tuần 2</option>
            <option value="3">Tuần 3</option>
            <option value="4">Tuần 4</option>
          </select>

          <select
            value={eduFilter}
            onChange={(e) => {
              setEduFilter(e.target.value as 'ALL' | EducationLevel);
              setGradeFilter('ALL');
              setClassFilter('ALL');
            }}
            className={inputCls}
          >
            <option value="ALL">Tất cả cấp học</option>
            <option value="THCS">Cấp THCS (6–9)</option>
            <option value="THPT">Cấp THPT (10–12)</option>
          </select>

          <select
            value={gradeFilter}
            onChange={(e) => {
              setGradeFilter(e.target.value);
              setClassFilter('ALL');
            }}
            className={inputCls}
          >
            <option value="ALL">Tất cả khối</option>
            {gradeOptions.map((g) => (
              <option key={g} value={String(g)}>
                Khối {g}
              </option>
            ))}
          </select>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className={inputCls}
          >
            <option value="ALL">Tất cả lớp</option>
            {classOptions.map((c) => (
              <option key={c.id} value={c.id}>
                Lớp {c.code}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* Top Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card padding="sm">
          <p className="text-xs font-semibold text-slate-500">Điểm văn minh trung bình</p>
          <p className="text-2xl font-extrabold text-[#172B4D] tabular-nums mt-1">{avgScore}/100</p>
        </Card>
        <Card padding="sm">
          <p className="text-xs font-semibold text-slate-500">Tổng lượt vi phạm</p>
          <p className="text-2xl font-extrabold text-[#172B4D] tabular-nums mt-1">
            {scopedViolations.length}
          </p>
        </Card>
        <Card padding="sm">
          <p className="text-xs font-semibold text-slate-500">Vi phạm Cấp 3–4</p>
          <p className="text-2xl font-extrabold text-[#EF4444] tabular-nums mt-1">
            {scopedViolations.filter((v) => v.level >= 3).length}
          </p>
        </Card>
        <Card padding="sm">
          <p className="text-xs font-semibold text-slate-500">Tổng điểm trừ trong kỳ</p>
          <p className="text-2xl font-extrabold text-[#D97706] tabular-nums mt-1">
            -{scopedViolations.reduce((s, v) => s + v.pointsDeducted, 0)}đ
          </p>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <h2 className="text-base font-bold text-[#172B4D] mb-4">Top 5 mã lỗi phổ biến nhất</h2>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top5Codes} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis
                  type="category"
                  dataKey="code"
                  width={56}
                  tick={{ fontSize: 11, fontWeight: 700, fill: '#172B4D' }}
                />
                <Tooltip
                  formatter={(val: unknown) => [`${val} lượt`, 'Số lần vi phạm']}
                  labelFormatter={(label) => top5Codes.find((x) => x.code === label)?.name || String(label)}
                />
                <Bar dataKey="count" fill="#2563EB" radius={[0, 8, 8, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <h2 className="text-base font-bold text-[#172B4D] mb-4">Tỷ lệ lỗi theo Cấp 1 – 4 (%)</h2>
          <div className="flex items-center gap-4">
            <div className="w-[160px] h-[180px] shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={
                      scopedViolations.length > 0
                        ? levelData
                        : [{ name: 'Chưa có', value: 1, color: '#E2E8F0' }]
                    }
                    dataKey="value"
                    innerRadius={48}
                    outerRadius={72}
                    paddingAngle={2}
                  >
                    {(scopedViolations.length > 0 ? levelData : [{ color: '#E2E8F0' }]).map(
                      (entry, idx) => (
                        <Cell key={idx} fill={entry.color} stroke="none" />
                      ),
                    )}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-3 text-xs">
              {levelData.map((l) => (
                <div key={l.name} className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-semibold text-slate-600">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: l.color }} />
                    {l.name}
                  </span>
                  <span className="font-extrabold text-[#172B4D] tabular-nums">
                    {l.pct}% ({l.value})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Class Summary Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-[#172B4D]">Bảng tổng hợp điểm văn minh theo lớp</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold text-slate-500">
                <th className="py-3 px-4">Lớp</th>
                <th className="py-3 px-4">Cấp / Khối</th>
                <th className="py-3 px-4">GVCN</th>
                <th className="py-3 px-4 text-center">Sĩ số</th>
                <th className="py-3 px-4 text-center">Điểm TB</th>
                <th className="py-3 px-4 text-center">Lượt vi phạm</th>
                <th className="py-3 px-4 text-center">Cấp 3–4</th>
                <th className="py-3 px-4 text-right">Tổng điểm trừ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {classStats.map((r) => (
                <tr key={r.cls.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-bold text-[#172B4D]">Lớp {r.cls.code}</td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    {r.cls.educationLevel} · Khối {r.cls.gradeNumber}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">{r.cls.homeroomTeacherName}</td>
                  <td className="py-3 px-4 text-center tabular-nums">{r.studentCount}</td>
                  <td className="py-3 px-4 text-center font-extrabold text-[#172B4D] tabular-nums">
                    {r.avgScore}
                  </td>
                  <td className="py-3 px-4 text-center tabular-nums">{r.violations}</td>
                  <td className="py-3 px-4 text-center font-bold text-[#EF4444] tabular-nums">
                    {r.severeCount}
                  </td>
                  <td className="py-3 px-4 text-right font-bold text-[#EF4444] tabular-nums">
                    -{r.totalDeducted}đ
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
