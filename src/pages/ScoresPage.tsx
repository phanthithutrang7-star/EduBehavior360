import React, { useMemo, useState } from 'react';
import { Download, RotateCcw, Search, TrendingDown, TrendingUp } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  EducationLevel,
  LEVEL_DEDUCTION_POINTS,
  getCurrentMonthKey,
  getScoreTier,
} from '../types';
import {
  Avatar,
  Button,
  Card,
  FieldLabel,
  Modal,
  ProgressBar,
  inputCls,
} from '../components/ui/Primitives';
import { exportToExcel } from '../utils/excel';

export const ScoresPage: React.FC = () => {
  const {
    activeUser,
    visibleStudents,
    visibleClasses,
    studentMetricsMap,
    settings,
    navigate,
    resetMonthlyScores,
    addToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [eduFilter, setEduFilter] = useState<'ALL' | EducationLevel>('ALL');
  const [gradeFilter, setGradeFilter] = useState<string>('ALL');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [resetOpen, setResetOpen] = useState(false);
  const [resetReason, setResetReason] = useState('');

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
        .filter((c) => (gradeFilter === 'ALL' ? true : String(c.gradeNumber) === gradeFilter)),
    [visibleClasses, eduFilter, gradeFilter],
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleStudents
      .filter((s) => {
        if (eduFilter !== 'ALL' && s.educationLevel !== eduFilter) return false;
        if (gradeFilter !== 'ALL' && String(s.gradeNumber) !== gradeFilter) return false;
        if (classFilter !== 'ALL' && s.classId !== classFilter) return false;
        if (q && !s.fullName.toLowerCase().includes(q) && !s.studentCode.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .map((s) => {
        const m = studentMetricsMap[s.id];
        return {
          student: s,
          score: m?.currentScore ?? 100,
          deducted: m?.deductedThisMonth ?? 0,
          violations: m?.violationCountMonth ?? 0,
          repeats: m?.repeatCountMonth ?? 0,
          delta: m?.scoreDelta ?? 0,
        };
      })
      .sort((a, b) => a.score - b.score || b.deducted - a.deducted);
  }, [visibleStudents, studentMetricsMap, eduFilter, gradeFilter, classFilter, search]);

  const avgScore = useMemo(() => {
    if (rows.length === 0) return '100.0';
    return (rows.reduce((s, r) => s + r.score, 0) / rows.length).toFixed(1);
  }, [rows]);

  const handleExport = () => {
    exportToExcel(
      rows.map((r) => ({
        'Mã HS': r.student.studentCode,
        'Họ và tên': r.student.fullName,
        Lớp: r.student.className,
        'Cấp học': r.student.educationLevel,
        'Điểm đầu tháng': 100,
        'Điểm trừ trong tháng': r.deducted,
        'Điểm văn minh hiện tại': r.score,
        'Số lượt vi phạm': r.violations,
        'Lượt tái phạm': r.repeats,
        'Biến động vs tháng trước': r.delta,
        'Xếp loại': getScoreTier(r.score, settings).label,
      })),
      `BangDiemVanMinh_${currentMonth}.xlsx`,
      'DiemVanMinh',
    );
    addToast('success', 'Đã xuất bảng điểm văn minh ra file Excel.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D]">Điểm văn minh theo tháng ({currentMonth})</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Mỗi học sinh khởi đầu 100 điểm/tháng. Chỉ tự động trừ điểm khi có vi phạm: Cấp 1 (-{LEVEL_DEDUCTION_POINTS[1]}đ), Cấp 2 (-{LEVEL_DEDUCTION_POINTS[2]}đ), Cấp 3 (-{LEVEL_DEDUCTION_POINTS[3]}đ), Cấp 4 (-{LEVEL_DEDUCTION_POINTS[4]}đ). Thấp nhất 0đ.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="secondary" onClick={handleExport}>
            <Download className="w-4 h-4 text-[#16A34A]" />
            Xuất Excel
          </Button>
          {activeUser?.role === 'ADMIN' && (
            <Button variant="primary" onClick={() => setResetOpen(true)}>
              <RotateCcw className="w-4 h-4" />
              Reset chu kỳ tháng (100đ)
            </Button>
          )}
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card padding="sm">
          <p className="text-xs font-semibold text-slate-500">Điểm văn minh trung bình</p>
          <p className="text-2xl font-extrabold text-[#172B4D] tabular-nums mt-1">{avgScore}/100</p>
        </Card>
        <Card padding="sm">
          <p className="text-xs font-semibold text-slate-500">Đạt Văn minh tốt (≥{settings.goodThreshold}đ)</p>
          <p className="text-2xl font-extrabold text-[#16A34A] tabular-nums mt-1">
            {rows.filter((r) => r.score >= settings.goodThreshold).length} HS
          </p>
        </Card>
        <Card padding="sm">
          <p className="text-xs font-semibold text-slate-500">Cần nhắc nhở ({settings.warningThreshold}–{settings.goodThreshold - 1}đ)</p>
          <p className="text-2xl font-extrabold text-[#D97706] tabular-nums mt-1">
            {rows.filter((r) => r.score >= settings.warningThreshold && r.score < settings.goodThreshold).length} HS
          </p>
        </Card>
        <Card padding="sm">
          <p className="text-xs font-semibold text-slate-500">Cần phối hợp gấp (&lt;{settings.warningThreshold}đ)</p>
          <p className="text-2xl font-extrabold text-[#EF4444] tabular-nums mt-1">
            {rows.filter((r) => r.score < settings.warningThreshold).length} HS
          </p>
        </Card>
      </div>

      {/* Filters */}
      <Card padding="sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên hoặc mã học sinh..."
              className={`${inputCls} pl-9`}
            />
          </div>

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
            <option value="THCS">Cấp THCS (Khối 6–9)</option>
            <option value="THPT">Cấp THPT (Khối 10–12)</option>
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

      {/* Score Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold text-slate-500">
                <th className="py-3 px-4">Học sinh</th>
                <th className="py-3 px-4">Lớp / Cấp</th>
                <th className="py-3 px-4 text-center">Khởi đầu</th>
                <th className="py-3 px-4 text-center">Tổng trừ tháng</th>
                <th className="py-3 px-4 min-w-[180px]">Điểm văn minh hiện tại</th>
                <th className="py-3 px-4 text-center">Biến động</th>
                <th className="py-3 px-4">Xếp loại</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => {
                const tier = getScoreTier(r.score, settings);
                const tone =
                  r.score >= settings.goodThreshold
                    ? 'success'
                    : r.score >= settings.adjustThreshold
                      ? 'blue'
                      : r.score >= settings.warningThreshold
                        ? 'warning'
                        : 'danger';
                return (
                  <tr
                    key={r.student.id}
                    onClick={() => navigate('student-profile', { studentId: r.student.id })}
                    className="hover:bg-[#F5F9FF] cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={r.student.fullName} size="sm" />
                        <div>
                          <div className="font-bold text-[#172B4D]">{r.student.fullName}</div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {r.student.studentCode}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className="font-bold text-[#172B4D]">{r.student.className}</span>
                      <span className="ml-1.5 text-slate-400">{r.student.educationLevel}</span>
                    </td>
                    <td className="py-3 px-4 text-center font-semibold text-slate-500 tabular-nums">
                      100đ
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-[#EF4444] tabular-nums">
                      {r.deducted > 0 ? `-${r.deducted}đ (${r.violations} lượt)` : '0đ'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-extrabold text-[#172B4D] tabular-nums">{r.score}/100đ</span>
                      </div>
                      <ProgressBar value={r.score} tone={tone} height="sm" />
                    </td>
                    <td className="py-3 px-4 text-center text-xs font-bold tabular-nums">
                      <span
                        className={`inline-flex items-center gap-0.5 ${
                          r.delta > 0
                            ? 'text-[#16A34A]'
                            : r.delta < 0
                              ? 'text-[#EF4444]'
                              : 'text-slate-400'
                        }`}
                      >
                        {r.delta > 0 ? (
                          <TrendingUp className="w-3.5 h-3.5" />
                        ) : r.delta < 0 ? (
                          <TrendingDown className="w-3.5 h-3.5" />
                        ) : null}
                        {r.delta > 0 ? `+${r.delta}` : r.delta}đ
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          tier.tone === 'success'
                            ? 'bg-emerald-50 text-[#16A34A]'
                            : tier.tone === 'info'
                              ? 'bg-[#EAF2FF] text-[#2563EB]'
                              : tier.tone === 'warning'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-red-50 text-[#EF4444]'
                        }`}
                      >
                        {tier.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Monthly Reset Modal */}
      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Khởi tạo chu kỳ điểm văn minh tháng mới"
        subtitle="Điểm tháng hiện tại của toàn bộ học sinh sẽ được lưu vào lịch sử và đặt lại về 100 điểm. Toàn bộ lịch sử lỗi vi phạm vẫn được giữ nguyên."
        maxWidth="max-w-md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!resetReason.trim()) return;
            await resetMonthlyScores(resetReason.trim());
            setResetReason('');
            setResetOpen(false);
          }}
          className="space-y-4"
        >
          <div>
            <FieldLabel required>Lý do chốt sổ & khởi tạo tháng mới</FieldLabel>
            <textarea
              required
              rows={3}
              value={resetReason}
              onChange={(e) => setResetReason(e.target.value)}
              placeholder="VD: Chốt điểm văn minh cuối tháng và mở chu kỳ tháng mới..."
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setResetOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">Xác nhận reset về 100đ</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
