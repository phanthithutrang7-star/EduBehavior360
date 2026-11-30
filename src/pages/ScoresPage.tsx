import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Award,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  RotateCcw,
  Search,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  EducationLevel,
  LEVEL_RANGE_LABELS,
  MONTHLY_RANK_TIERS,
  MonthlyRankKey,
  MonthlyScoreEntry,
  STUDENT_QUALITIES,
  StudentQuality,
  TT22Rating,
  TT22_RATINGS,
  evaluateMonthlyRank,
  formatMonthKeyVi,
  getCurrentMonthKey,
  getNextMonthlyResetDateLabel,
  getPreviousMonthKey,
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

const TT22_MAP = new Map(TT22_RATINGS.map((r) => [r.key, r]));

const DEFAULT_QUALITIES: Record<StudentQuality, TT22Rating> = {
  YEU_NUOC: 'TOT',
  NHAN_AI: 'TOT',
  CHAM_CHI: 'TOT',
  TRUNG_THUC: 'TOT',
  TRACH_NHIEM: 'TOT',
};

export const ScoresPage: React.FC = () => {
  const {
    activeUser,
    visibleStudents,
    visibleClasses,
    visibleViolations,
    studentMetricsMap,
    tt22Evaluations,
    settings,
    navigate,
    resetMonthlyScores,
    updateSystemSettings,
    saveTT22Evaluation,
    addToast,
  } = useApp();

  const [viewTab, setViewTab] = useState<'current' | 'archive'>('current');
  const [selectedArchiveMonth, setSelectedArchiveMonth] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [eduFilter, setEduFilter] = useState<'ALL' | EducationLevel>('ALL');
  const [gradeFilter, setGradeFilter] = useState<string>('ALL');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [rankFilter, setRankFilter] = useState<'ALL' | MonthlyRankKey>('ALL');
  const [resetOpen, setResetOpen] = useState(false);
  const [resetReason, setResetReason] = useState('');
  const [resetMonthTarget, setResetMonthTarget] = useState<string>(() => getCurrentMonthKey());

  // Quick TT22 evaluation modal state
  const [evalStudentId, setEvalStudentId] = useState<string | null>(null);
  const [evalRating, setEvalRating] = useState<TT22Rating>('TOT');
  const [evalQualities, setEvalQualities] = useState<Record<StudentQuality, TT22Rating>>(DEFAULT_QUALITIES);
  const [evalTeacherComment, setEvalTeacherComment] = useState('');
  const [evalSelfReview, setEvalSelfReview] = useState('');
  const [evalParentSummary, setEvalParentSummary] = useState('');

  const currentMonth = getCurrentMonthKey();
  const prevMonth = getPreviousMonthKey(currentMonth);
  const nextResetDateLabel = getNextMonthlyResetDateLabel(currentMonth);
  const autoResetEnabled = settings.autoResetMonthlyEnabled !== false;
  const canEvaluateTT22 =
    activeUser?.role === 'GVCN' || activeUser?.role === 'BGH' || activeUser?.role === 'ADMIN';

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

  const baseRows = useMemo(() => {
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
        const score = m?.currentScore ?? 100;
        const monthlyRank = m?.monthlyRank ?? evaluateMonthlyRank(score);
        const tt22 = tt22Evaluations[`${s.id}_${currentMonth}`];
        return {
          student: s,
          metrics: m,
          score,
          deducted: m?.deductedThisMonth ?? 0,
          violations: m?.violationCountMonth ?? 0,
          repeats: m?.repeatCountMonth ?? 0,
          delta: m?.scoreDelta ?? 0,
          monthlyRank,
          tt22,
        };
      })
      .sort((a, b) => a.score - b.score || b.deducted - a.deducted);
  }, [visibleStudents, studentMetricsMap, tt22Evaluations, currentMonth, eduFilter, gradeFilter, classFilter, search]);

  const rows = useMemo(
    () => (rankFilter === 'ALL' ? baseRows : baseRows.filter((r) => r.monthlyRank.key === rankFilter)),
    [baseRows, rankFilter],
  );

  const avgScore = useMemo(() => {
    if (rows.length === 0) return '100.0';
    return (rows.reduce((s, r) => s + r.score, 0) / rows.length).toFixed(1);
  }, [rows]);

  const openTT22Modal = (studentId: string) => {
    const existing = tt22Evaluations[`${studentId}_${currentMonth}`];
    const m = studentMetricsMap[studentId];
    setEvalStudentId(studentId);
    if (existing) {
      setEvalRating(existing.tt22Rating);
      setEvalQualities({ ...existing.qualityLevels });
      setEvalTeacherComment(existing.teacherComment);
      setEvalSelfReview(existing.studentSelfReview || '');
      setEvalParentSummary(existing.parentFeedbackSummary || '');
    } else {
      // Suggest initial non-binding quality levels based on monthly evidence (teacher directly reviews & chooses)
      const qCounts = m?.qualityViolationCounts;
      const suggestedQualities: Record<StudentQuality, TT22Rating> = {
        YEU_NUOC: (qCounts?.YEU_NUOC ?? 0) === 0 ? 'TOT' : (qCounts?.YEU_NUOC ?? 0) === 1 ? 'KHA' : 'DAT',
        NHAN_AI: (qCounts?.NHAN_AI ?? 0) === 0 ? 'TOT' : (qCounts?.NHAN_AI ?? 0) === 1 ? 'KHA' : 'DAT',
        CHAM_CHI: (qCounts?.CHAM_CHI ?? 0) === 0 ? 'TOT' : (qCounts?.CHAM_CHI ?? 0) === 1 ? 'KHA' : 'DAT',
        TRUNG_THUC: (qCounts?.TRUNG_THUC ?? 0) === 0 ? 'TOT' : (qCounts?.TRUNG_THUC ?? 0) === 1 ? 'KHA' : 'DAT',
        TRACH_NHIEM: (qCounts?.TRACH_NHIEM ?? 0) === 0 ? 'TOT' : (qCounts?.TRACH_NHIEM ?? 0) <= 2 ? 'KHA' : 'DAT',
      };
      setEvalQualities(suggestedQualities);
      setEvalRating(
        (m?.currentScore ?? 100) >= 90 && !m?.hasOfficialHandlingViolation
          ? 'TOT'
          : (m?.currentScore ?? 100) >= 80
            ? 'KHA'
            : (m?.currentScore ?? 100) >= 50
              ? 'DAT'
              : 'CHUA_DAT',
      );
      setEvalTeacherComment('');
      setEvalSelfReview('');
      setEvalParentSummary('');
    }
  };

  const evalStudent = evalStudentId ? visibleStudents.find((s) => s.id === evalStudentId) : null;
  const evalMetrics = evalStudentId ? studentMetricsMap[evalStudentId] : undefined;

  const archivedMonthsList = useMemo(() => {
    const monthSet = new Set<string>();
    visibleStudents.forEach((s) => {
      (s.monthlyHistory ?? []).forEach((h) => {
        if (h.month) monthSet.add(h.month);
      });
    });
    return Array.from(monthSet).sort((a, b) => a.localeCompare(b));
  }, [visibleStudents]);

  const archiveRows = useMemo(() => {
    return baseRows.map((r) => {
      const historyMap = new Map<string, MonthlyScoreEntry>();
      (r.student.monthlyHistory ?? []).forEach((h) => {
        historyMap.set(h.month, h);
      });
      const allMonthScores = [
        ...archivedMonthsList
          .filter((m) => historyMap.has(m))
          .map((m) => historyMap.get(m)!.score),
        r.score,
      ];
      const avgAllMonths =
        allMonthScores.length > 0
          ? Number(
              (allMonthScores.reduce((sum, sc) => sum + sc, 0) / allMonthScores.length).toFixed(1),
            )
          : r.score;

      let selectedEntry: MonthlyScoreEntry | null = null;
      if (selectedArchiveMonth !== 'ALL') {
        const stored = historyMap.get(selectedArchiveMonth);
        if (stored) {
          selectedEntry = stored;
        } else if (selectedArchiveMonth === currentMonth) {
          selectedEntry = {
            month: currentMonth,
            score: r.score,
            deductedPoints: r.deducted,
            violationCount: r.violations,
            rankLabel: r.monthlyRank.label,
          };
        } else {
          // Compute fallback from violation records for that month if any
          const recs = visibleViolations.filter(
            (v) =>
              v.studentId === r.student.id &&
              v.monthKey === selectedArchiveMonth &&
              v.status !== 'CANCELLED',
          );
          if (recs.length > 0) {
            const deducted = recs.reduce((s, v) => s + (v.pointsDeducted > 0 ? v.pointsDeducted : 0), 0);
            const sc = Math.max(0, 100 - deducted);
            selectedEntry = {
              month: selectedArchiveMonth,
              score: sc,
              deductedPoints: deducted,
              violationCount: recs.length,
              rankLabel: evaluateMonthlyRank(sc).label,
            };
          }
        }
      }

      return {
        ...r,
        historyMap,
        archivedCount: historyMap.size,
        avgAllMonths,
        selectedEntry,
      };
    });
  }, [baseRows, archivedMonthsList, selectedArchiveMonth, currentMonth, visibleViolations]);

  const handleExport = () => {
    if (viewTab === 'archive') {
      if (selectedArchiveMonth === 'ALL') {
        exportToExcel(
          archiveRows.map((r) => {
            const row: Record<string, string | number> = {
              'Mã HS': r.student.studentCode,
              'Họ và tên': r.student.fullName,
              Lớp: r.student.className,
              'Cấp học': r.student.educationLevel,
            };
            archivedMonthsList.forEach((m) => {
              const entry = r.historyMap.get(m);
              row[`Tháng ${m}`] = entry ? entry.score : '—';
            });
            row[`Hiện tại (${currentMonth})`] = r.score;
            row['Điểm TB các tháng'] = r.avgAllMonths;
            return row;
          }),
          `KhoLuuTru_DiemVanMinh_CacThang_${currentMonth}.xlsx`,
          'LuuTruDiemCacThang',
        );
        addToast('success', 'Đã xuất bảng tổng hợp kho lưu trữ điểm các tháng ra Excel.');
      } else {
        exportToExcel(
          archiveRows.map((r) => {
            const e = r.selectedEntry;
            return {
              'Mã HS': r.student.studentCode,
              'Họ và tên': r.student.fullName,
              Lớp: r.student.className,
              'Cấp học': r.student.educationLevel,
              Tháng: selectedArchiveMonth,
              'Điểm đầu tháng': 100,
              'Tổng điểm trừ': e?.deductedPoints ?? (e ? Math.max(0, 100 - e.score) : '—'),
              'Số lượt vi phạm': e?.violationCount ?? '—',
              'Điểm chốt tháng': e ? e.score : 'Chưa lưu',
              'Mức theo dõi': e ? e.rankLabel || evaluateMonthlyRank(e.score).label : '—',
              'Hình thức chốt':
                e?.resetType === 'AUTO_MONTHLY'
                  ? 'Tự động ngày 01'
                  : e?.resetType === 'MANUAL'
                    ? 'Chốt thủ công'
                    : '—',
            };
          }),
          `DiemVanMinh_LuuTru_${selectedArchiveMonth}.xlsx`,
          `Thang_${selectedArchiveMonth}`,
        );
        addToast('success', `Đã xuất điểm lưu trữ tháng ${selectedArchiveMonth} ra Excel.`);
      }
      return;
    }

    exportToExcel(
      rows.map((r) => ({
        'Mã HS': r.student.studentCode,
        'Họ và tên': r.student.fullName,
        Lớp: r.student.className,
        'Cấp học': r.student.educationLevel,
        'Điểm đầu tháng': 100,
        'Điểm trừ trong tháng': r.deducted,
        'Điểm hiện tại': r.score,
        'Số lượt vi phạm': r.violations,
        'Lượt tái phạm': r.repeats,
        'Biến động vs tháng trước': r.delta,
        'Ngưỡng theo dõi (4 mức)': r.monthlyRank.label,
        'Lưu ý xử lý / phối hợp': r.monthlyRank.capReason || '—',
        'KQRL Thông tư 22': r.tt22 ? TT22_MAP.get(r.tt22.tt22Rating)?.label || r.tt22.tt22Rating : 'Chưa đánh giá',
        'Nhận xét GVCN': r.tt22?.teacherComment || '—',
      })),
      `DiemVanMinh_VM_TT22_${currentMonth}.xlsx`,
      'DiemVanMinhThang',
    );
    addToast('success', 'Đã xuất bảng điểm văn minh & ngưỡng theo dõi tháng ra file Excel.');
  };

  const renderScoreBadgeColor = (sc: number) => {
    if (sc >= 90) return 'bg-emerald-50 text-[#16A34A] border-emerald-200/70';
    if (sc >= 80) return 'bg-[#EAF2FF] text-[#2563EB] border-blue-200/70';
    if (sc >= 70) return 'bg-amber-50 text-amber-700 border-amber-200/70';
    return 'bg-red-50 text-[#EF4444] border-red-200/70';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D]">
            Điểm văn minh & Kho lưu trữ theo tháng ({formatMonthKeyVi(currentMonth)})
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Tự động chốt lưu điểm tháng cũ & đặt lại tất cả học sinh về 100đ vào 00:00 ngày 01 hàng tháng · Trừ theo 43 mã lỗi VM01–VM47 ({LEVEL_RANGE_LABELS[1]} đến {LEVEL_RANGE_LABELS[4]}).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="secondary" onClick={handleExport}>
            <Download className="w-4 h-4 text-[#16A34A]" />
            {viewTab === 'archive' ? 'Xuất Excel kho lưu trữ' : 'Xuất Excel'}
          </Button>
          {activeUser?.role === 'ADMIN' && (
            <Button
              variant="primary"
              onClick={() => {
                setResetMonthTarget(currentMonth);
                setResetOpen(true);
              }}
            >
              <RotateCcw className="w-4 h-4" />
              Chốt sổ & Lưu điểm tháng
            </Button>
          )}
        </div>
      </div>

      {/* Auto-Reset Schedule Banner (1st of Every Month) */}
      <Card padding="sm" className="bg-[#F8FBFF] border-blue-200/80">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center shrink-0 mt-0.5">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-extrabold text-[#172B4D]">
                  Lịch reset tự động ngày 01 hàng tháng (giờ Việt Nam)
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                    autoResetEnabled
                      ? 'bg-emerald-50 text-[#16A34A]'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  <CheckCircle2 className="w-3 h-3" />
                  {autoResetEnabled ? 'Đang bật tự động' : 'Đang tạm tắt'}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                Đợt reset kế tiếp: <strong className="text-[#172B4D]">00:00 ngày {nextResetDateLabel}</strong> — toàn bộ học sinh về <strong>100/100đ</strong>, điểm tháng {currentMonth} tự động lưu vào <strong>Kho lưu trữ từng tháng</strong>.
                {settings.lastResetAt && (
                  <span className="ml-1.5 text-slate-500">
                    (Chốt gần nhất: {new Date(settings.lastResetAt).toLocaleString('vi-VN')} ·{' '}
                    {settings.lastResetType === 'AUTO_MONTHLY' ? 'Tự động mùng 01' : 'Thủ công'})
                  </span>
                )}
              </p>
            </div>
          </div>
          {activeUser?.role === 'ADMIN' && (
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="secondary"
                size="sm"
                onClick={async () => {
                  await updateSystemSettings(
                    { autoResetMonthlyEnabled: !autoResetEnabled },
                    !autoResetEnabled
                      ? 'Bật tự động reset 100 điểm vào ngày 01 hàng tháng'
                      : 'Tạm tắt tự động reset ngày 01 hàng tháng',
                  );
                }}
              >
                {autoResetEnabled ? 'Tạm tắt tự động' : 'Bật reset tự động mùng 01'}
              </Button>
            </div>
          )}
        </div>
      </Card>

      {/* Main View Tabs: Current Month vs Monthly Archive */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setViewTab('current')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
            viewTab === 'current'
              ? 'bg-[#2563EB] text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          Bảng điểm tháng hiện tại ({currentMonth})
        </button>
        <button
          type="button"
          onClick={() => setViewTab('archive')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
            viewTab === 'archive'
              ? 'bg-[#2563EB] text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Archive className="w-4 h-4" />
          Kho lưu trữ điểm từng tháng
          <span
            className={`px-1.5 py-0.5 rounded-md text-[11px] tabular-nums ${
              viewTab === 'archive' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {archivedMonthsList.length} tháng
          </span>
        </button>
      </div>

      {/* 4-Tier Internal Monitoring & Support Thresholds (Mục VI) — shown on Current Month tab */}
      {viewTab === 'current' && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {MONTHLY_RANK_TIERS.map((tier) => {
              const count = baseRows.filter((r) => r.monthlyRank.key === tier.key).length;
              const active = rankFilter === tier.key;
              const colorCls =
                tier.tone === 'success'
                  ? 'text-[#16A34A]'
                  : tier.tone === 'info'
                    ? 'text-[#2563EB]'
                    : tier.tone === 'warning'
                      ? 'text-[#D97706]'
                      : 'text-[#EF4444]';
              return (
                <button
                  key={tier.key}
                  type="button"
                  onClick={() => setRankFilter(active ? 'ALL' : tier.key)}
                  className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#EAF2FF] border-[#2563EB] ring-1 ring-[#2563EB]/30'
                      : 'bg-white border-slate-200/80 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className={`text-xs font-extrabold truncate ${colorCls}`}>{tier.label}</span>
                    <span className="text-[11px] font-bold text-slate-400 tabular-nums shrink-0">
                      {tier.rangeLabel}đ
                    </span>
                  </div>
                  <p className="text-xl font-extrabold text-[#172B4D] tabular-nums mt-1">{count} HS</p>
                  <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{tier.guidance}</p>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 px-1">
            Lưu ý (Mục VI): Các ngưỡng trên là <strong>mức cảnh báo và can thiệp</strong> trong hệ thống quản lý điểm văn minh, <strong>không phải xếp loại rèn luyện</strong>.
          </p>
        </div>
      )}

      {/* Filters */}
      <Card padding="sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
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

          {viewTab === 'archive' ? (
            <select
              value={selectedArchiveMonth}
              onChange={(e) => setSelectedArchiveMonth(e.target.value)}
              className={inputCls}
            >
              <option value="ALL">Tổng hợp tất cả các tháng ({archivedMonthsList.length})</option>
              {[...archivedMonthsList].reverse().map((m) => (
                <option key={m} value={m}>
                  Chi tiết {formatMonthKeyVi(m)} ({m})
                </option>
              ))}
            </select>
          ) : (
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70 text-xs">
              <span className="text-slate-500 font-semibold">Điểm TB phạm vi:</span>
              <strong className="text-[#172B4D] tabular-nums text-sm">{avgScore}/100</strong>
            </div>
          )}
        </div>
      </Card>

      {/* TAB 1: Current Month Score & Evaluation Table */}
      {viewTab === 'current' && (
      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold text-slate-500">
                <th className="py-3 px-4">Học sinh</th>
                <th className="py-3 px-4">Lớp</th>
                <th className="py-3 px-4 text-center">Tổng trừ</th>
                <th className="py-3 px-4 min-w-[165px]">Điểm tháng</th>
                <th className="py-3 px-4 text-center">Biến động</th>
                <th className="py-3 px-4">Mức theo dõi văn minh</th>
                <th className="py-3 px-4">KQRL Thông tư 22</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => {
                const rank = r.monthlyRank;
                const tone =
                  rank.tone === 'success'
                    ? 'success'
                    : rank.tone === 'info'
                      ? 'blue'
                      : rank.tone === 'warning'
                        ? 'warning'
                        : 'danger';
                const tt22Meta = r.tt22 ? TT22_MAP.get(r.tt22.tt22Rating) : null;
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
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span className="font-bold text-[#172B4D]">{r.student.className}</span>
                      <span className="ml-1.5 text-slate-400">{r.student.educationLevel}</span>
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-[#EF4444] tabular-nums whitespace-nowrap">
                      {r.deducted > 0 ? `-${r.deducted}đ (${r.violations})` : '0đ'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-extrabold text-[#172B4D] tabular-nums">{r.score}/100đ</span>
                      </div>
                      <ProgressBar value={r.score} tone={tone} height="sm" />
                    </td>
                    <td className="py-3 px-4 text-center text-xs font-bold tabular-nums whitespace-nowrap">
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
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md text-[11px] font-bold ${
                            rank.tone === 'success'
                              ? 'bg-emerald-50 text-[#16A34A]'
                              : rank.tone === 'info'
                                ? 'bg-[#EAF2FF] text-[#2563EB]'
                                : rank.tone === 'warning'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-red-50 text-[#EF4444]'
                          }`}
                        >
                          {rank.label}
                        </span>
                        {rank.capReason && (
                          <span
                            title={rank.capReason}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-50 text-[#DC2626] text-[10px] font-bold"
                          >
                            <AlertTriangle className="w-3 h-3" />
                            Lưu ý
                          </span>
                        )}
                      </div>
                    </td>
                    <td
                      className="py-3 px-4 whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-2">
                        {tt22Meta ? (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                              tt22Meta.tone === 'success'
                                ? 'bg-emerald-50 text-[#16A34A]'
                                : tt22Meta.tone === 'info'
                                  ? 'bg-[#EAF2FF] text-[#2563EB]'
                                  : tt22Meta.tone === 'warning'
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-red-50 text-[#EF4444]'
                            }`}
                          >
                            <Award className="w-3 h-3" />
                            {tt22Meta.label}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">Chưa đánh giá</span>
                        )}
                        {canEvaluateTT22 && (
                          <button
                            type="button"
                            onClick={() => openTT22Modal(r.student.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#EAF2FF] hover:bg-blue-200/70 text-[#1D4ED8] text-[11px] font-bold cursor-pointer"
                          >
                            <ClipboardCheck className="w-3 h-3" />
                            {tt22Meta ? 'Sửa' : 'Đánh giá'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      )}

      {/* TAB 2: Dedicated Monthly Score Archive (Kho lưu trữ điểm từng tháng của học sinh) */}
      {viewTab === 'archive' && (
        <Card padding="none" className="overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#172B4D]">
                {selectedArchiveMonth === 'ALL'
                  ? 'Bảng tổng hợp kho lưu trữ điểm văn minh từng tháng'
                  : `Chi tiết điểm văn minh lưu trữ — ${formatMonthKeyVi(selectedArchiveMonth)}`}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Lưu giữ tối đa 36 tháng liên tục cho từng học sinh (tự động chốt sổ vào 00:00 ngày 01 hàng tháng). Bấm vào học sinh để xem biểu đồ và chi tiết lịch sử.
              </p>
            </div>
            <span className="text-xs font-bold text-[#2563EB] bg-[#EAF2FF] px-3 py-1.5 rounded-xl shrink-0">
              {archiveRows.length} học sinh · {archivedMonthsList.length} kỳ tháng đã lưu
            </span>
          </div>

          {selectedArchiveMonth === 'ALL' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold text-slate-500">
                    <th className="py-3 px-4 sticky left-0 bg-slate-50 z-10 min-w-[200px]">Học sinh</th>
                    <th className="py-3 px-3 whitespace-nowrap">Lớp</th>
                    {archivedMonthsList.map((m) => (
                      <th key={m} className="py-3 px-3 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedArchiveMonth(m)}
                          className="hover:text-[#2563EB] underline-offset-2 hover:underline cursor-pointer"
                          title={`Xem chi tiết tháng ${m}`}
                        >
                          {m}
                        </button>
                      </th>
                    ))}
                    <th className="py-3 px-3 text-center whitespace-nowrap bg-[#F5F9FF] text-[#1D4ED8]">
                      Hiện tại ({currentMonth})
                    </th>
                    <th className="py-3 px-4 text-center whitespace-nowrap">TB các tháng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {archiveRows.map((r) => (
                    <tr
                      key={r.student.id}
                      onClick={() => navigate('student-profile', { studentId: r.student.id })}
                      className="hover:bg-[#F5F9FF] cursor-pointer"
                    >
                      <td className="py-3 px-4 sticky left-0 bg-white">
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
                      <td className="py-3 px-3 text-xs font-bold text-[#172B4D] whitespace-nowrap">
                        {r.student.className}
                      </td>
                      {archivedMonthsList.map((m) => {
                        const entry = r.historyMap.get(m);
                        return (
                          <td key={m} className="py-3 px-3 text-center whitespace-nowrap">
                            {entry ? (
                              <span
                                title={
                                  entry.violationCount !== undefined
                                    ? `Trừ ${entry.deductedPoints ?? Math.max(0, 100 - entry.score)}đ (${entry.violationCount} lỗi)`
                                    : `Điểm chốt tháng ${m}: ${entry.score}/100`
                                }
                                className={`inline-flex items-center justify-center min-w-[44px] px-2 py-0.5 rounded-lg border text-xs font-extrabold tabular-nums ${renderScoreBadgeColor(
                                  entry.score,
                                )}`}
                              >
                                {entry.score}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-300">—</span>
                            )}
                          </td>
                        );
                      })}
                      <td className="py-3 px-3 text-center whitespace-nowrap bg-[#F8FBFF]">
                        <span
                          className={`inline-flex items-center justify-center min-w-[44px] px-2 py-0.5 rounded-lg border text-xs font-extrabold tabular-nums ${renderScoreBadgeColor(
                            r.score,
                          )}`}
                        >
                          {r.score}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center font-extrabold text-[#172B4D] tabular-nums whitespace-nowrap">
                        {r.avgAllMonths}/100
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold text-slate-500">
                    <th className="py-3 px-4">Học sinh</th>
                    <th className="py-3 px-4">Lớp</th>
                    <th className="py-3 px-4 text-center">Đầu tháng</th>
                    <th className="py-3 px-4 text-center">Tổng trừ</th>
                    <th className="py-3 px-4 text-center">Số lỗi</th>
                    <th className="py-3 px-4 text-center">Điểm chốt tháng</th>
                    <th className="py-3 px-4">Mức theo dõi</th>
                    <th className="py-3 px-4">Hình thức chốt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {archiveRows.map((r) => {
                    const entry = r.selectedEntry;
                    const rank = entry ? evaluateMonthlyRank(entry.score) : null;
                    const deducted = entry
                      ? entry.deductedPoints ?? Math.max(0, 100 - entry.score)
                      : null;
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
                        <td className="py-3 px-4 text-xs font-bold text-[#172B4D] whitespace-nowrap">
                          {r.student.className}
                        </td>
                        <td className="py-3 px-4 text-center text-xs font-bold text-slate-500 tabular-nums">
                          100đ
                        </td>
                        <td className="py-3 px-4 text-center text-xs font-bold text-[#EF4444] tabular-nums">
                          {deducted !== null ? (deducted > 0 ? `-${deducted}đ` : '0đ') : '—'}
                        </td>
                        <td className="py-3 px-4 text-center text-xs font-bold text-slate-600 tabular-nums">
                          {entry?.violationCount !== undefined ? entry.violationCount : '—'}
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          {entry ? (
                            <span
                              className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-lg border text-xs font-extrabold tabular-nums ${renderScoreBadgeColor(
                                entry.score,
                              )}`}
                            >
                              {entry.score}/100đ
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">Chưa có dữ liệu</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {rank ? (
                            <span className="text-xs font-bold text-[#172B4D]">
                              {entry?.rankLabel || rank.label}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                          {entry?.resetType === 'AUTO_MONTHLY'
                            ? 'Tự động mùng 01'
                            : entry?.resetType === 'MANUAL'
                              ? 'Chốt thủ công'
                              : entry
                                ? 'Đã lưu lịch sử'
                                : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Quick TT22 Evaluation Modal */}
      <Modal
        open={Boolean(evalStudent)}
        onClose={() => setEvalStudentId(null)}
        title={evalStudent ? `Đánh giá KQRL Thông tư 22 — ${evalStudent.fullName}` : ''}
        subtitle={
          evalStudent
            ? `Lớp ${evalStudent.className} · Điểm tháng ${currentMonth}: ${evalMetrics?.currentScore ?? 100}/100 (${evalMetrics?.monthlyRank.label || 'Duy trì, phát huy'})`
            : ''
        }
        maxWidth="max-w-2xl"
      >
        {evalStudent && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await saveTT22Evaluation({
                studentId: evalStudent.id,
                monthKey: currentMonth,
                tt22Rating: evalRating,
                qualityLevels: evalQualities,
                teacherComment: evalTeacherComment,
                studentSelfReview: evalSelfReview,
                parentFeedbackSummary: evalParentSummary,
              });
              setEvalStudentId(null);
            }}
            className="space-y-4"
          >
            <div className="p-3 rounded-xl bg-[#F8FBFF] border border-blue-200/80 text-xs text-slate-700 leading-relaxed">
              <strong className="text-[#172B4D]">Nguyên tắc Thông tư 22/2021/TT-BGDĐT:</strong>{' '}
              Không quy đổi cơ học điểm văn minh hàng tháng sang Kết quả rèn luyện. Giáo viên căn cứ minh chứng theo 5 phẩm chất GDPT 2018, quá trình tiến bộ và phối hợp gia đình để đánh giá mức <strong>Tốt / Khá / Đạt / Chưa đạt</strong>.
            </div>

            {evalMetrics?.monthlyRank.capReason && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{evalMetrics.monthlyRank.capReason}</span>
              </div>
            )}

            {/* 5 GDPT 2018 Qualities */}
            <div className="space-y-2">
              <FieldLabel>Đánh giá theo 5 phẩm chất Chương trình GDPT 2018</FieldLabel>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {STUDENT_QUALITIES.map((q) => {
                  const vCount = evalMetrics?.qualityViolationCounts[q.key] ?? 0;
                  return (
                    <div
                      key={q.key}
                      className="p-3 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-[#172B4D]">{q.label}</span>
                          <span
                            className={`text-[10.5px] font-bold px-1.5 py-0.5 rounded ${
                              vCount > 0 ? 'bg-red-50 text-[#EF4444]' : 'bg-emerald-50 text-[#16A34A]'
                            }`}
                          >
                            {vCount > 0 ? `${vCount} lỗi tháng này` : 'Không có lỗi'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">{q.criteria}</p>
                      </div>
                      <select
                        value={evalQualities[q.key]}
                        onChange={(e) =>
                          setEvalQualities((prev) => ({
                            ...prev,
                            [q.key]: e.target.value as TT22Rating,
                          }))
                        }
                        className="h-9 px-2.5 rounded-lg border border-slate-200 text-xs font-bold text-[#172B4D] bg-slate-50 shrink-0"
                      >
                        {TT22_RATINGS.map((r) => (
                          <option key={r.key} value={r.key}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Overall TT22 Rating */}
            <div>
              <FieldLabel required>Xếp loại Kết quả rèn luyện (KQRL) theo Thông tư 22</FieldLabel>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {TT22_RATINGS.map((r) => {
                  const active = evalRating === r.key;
                  return (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => setEvalRating(r.key)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-[#EAF2FF] border-[#2563EB] ring-1 ring-[#2563EB]/30'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <p className="text-xs font-extrabold text-[#172B4D]">{r.label}</p>
                      <p className="text-[10px] text-slate-500 line-clamp-2 mt-0.5">{r.criteria}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <FieldLabel required>Nhận xét định tính của GVCN</FieldLabel>
              <textarea
                required
                rows={3}
                value={evalTeacherComment}
                onChange={(e) => setEvalTeacherComment(e.target.value)}
                placeholder="Ghi nhận ưu điểm, sự tiến bộ và nội dung cần rèn luyện thêm..."
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <FieldLabel>Học sinh tự nhận xét (nếu có)</FieldLabel>
                <input
                  type="text"
                  value={evalSelfReview}
                  onChange={(e) => setEvalSelfReview(e.target.value)}
                  placeholder="Tóm tắt tự đánh giá của học sinh..."
                  className={inputCls}
                />
              </div>
              <div>
                <FieldLabel>Phản hồi phụ huynh (nếu có)</FieldLabel>
                <input
                  type="text"
                  value={evalParentSummary}
                  onChange={(e) => setEvalParentSummary(e.target.value)}
                  placeholder="Ý kiến phối hợp từ gia đình..."
                  className={inputCls}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button type="button" variant="secondary" onClick={() => setEvalStudentId(null)}>
                Đóng
              </Button>
              <Button type="submit">Lưu đánh giá Thông tư 22</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Monthly Archive & Reset Modal */}
      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Chốt sổ lưu trữ điểm tháng & Chu kỳ reset mùng 01"
        subtitle="Hệ thống tự động chốt điểm tháng cũ và reset tất cả học sinh về 100đ vào 00:00 ngày 01 hàng tháng. Bạn cũng có thể chốt lưu điểm thủ công ngay tại đây."
        maxWidth="max-w-md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!resetReason.trim()) return;
            await resetMonthlyScores(resetReason.trim(), resetMonthTarget);
            setResetReason('');
            setResetOpen(false);
          }}
          className="space-y-4"
        >
          <div>
            <FieldLabel required>Chọn kỳ tháng cần chốt lưu vào kho lưu trữ</FieldLabel>
            <select
              value={resetMonthTarget}
              onChange={(e) => setResetMonthTarget(e.target.value)}
              className={inputCls}
            >
              <option value={currentMonth}>
                {formatMonthKeyVi(currentMonth)} ({currentMonth} — Tháng hiện tại)
              </option>
              <option value={prevMonth}>
                {formatMonthKeyVi(prevMonth)} ({prevMonth} — Tháng trước)
              </option>
            </select>
          </div>
          <div className="p-3 rounded-xl bg-[#F8FBFF] border border-blue-200/70 text-xs text-slate-600 leading-relaxed">
            Toàn bộ lịch sử lỗi vi phạm của học sinh được giữ nguyên. Sang <strong>00:00 ngày {nextResetDateLabel}</strong>, toàn bộ học sinh sẽ tự động bắt đầu tháng mới với <strong>100/100 điểm</strong>.
          </div>
          <div>
            <FieldLabel required>Lý do chốt sổ & lưu trữ điểm tháng</FieldLabel>
            <textarea
              required
              rows={3}
              value={resetReason}
              onChange={(e) => setResetReason(e.target.value)}
              placeholder="VD: Chốt sổ điểm văn minh tháng và lưu kho lưu trữ toàn trường..."
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setResetOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">Xác nhận chốt & lưu điểm</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
