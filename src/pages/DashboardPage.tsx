import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Layers,
  PenLine,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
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
  ViolationRecord,
  getCurrentMonthKey,
  getScoreTier,
  getWeekOfMonth,
} from '../types';
import {
  Avatar,
  Button,
  EmptyState,
  LevelLabel,
  ProgressBar,
  ViolationStatusText,
  inputCls,
} from '../components/ui/Primitives';
import { exportToExcel } from '../utils/excel';

const LEVEL_COLORS: Record<ViolationLevel, string> = {
  1: '#3B82F6',
  2: '#F59E0B',
  3: '#F87171',
  4: '#A855F7',
};

const LEVEL_NAMES: Record<ViolationLevel, string> = {
  1: 'Cấp 1 (-2đ)',
  2: 'Cấp 2 (-5đ)',
  3: 'Cấp 3 (-7đ)',
  4: 'Cấp 4 (-10đ)',
};

const TOP_BAR_GRADIENTS = [
  'from-[#2563EB] to-[#60A5FA]',
  'from-[#3B82F6] to-[#38BDF8]',
  'from-[#6366F1] to-[#60A5FA]',
  'from-[#0EA5E9] to-[#67E8F9]',
  'from-[#8B5CF6] to-[#A78BFA]',
];

function isSameDay(iso: string, ref: Date): boolean {
  const d = new Date(iso);
  return (
    d.getFullYear() === ref.getFullYear() &&
    d.getMonth() === ref.getMonth() &&
    d.getDate() === ref.getDate()
  );
}

function isWithinDays(iso: string, days: number, ref: Date): boolean {
  const diff = ref.getTime() - new Date(iso).getTime();
  return diff >= 0 && diff <= days * 24 * 3600 * 1000;
}

export const DashboardPage: React.FC = () => {
  const {
    activeUser,
    visibleStudents,
    visibleClasses,
    visibleViolations,
    visibleAlerts,
    violationCodes,
    teachers,
    studentMetricsMap,
    settings,
    navigate,
    setSelectedViolationId,
    setQuickEntryOpen,
    addToast,
  } = useApp();

  const currentMonth = getCurrentMonthKey();
  const role = activeUser?.role ?? 'ADMIN';

  // =========================================================================
  // 1. GVCN HOMEROOM CLASS HOME SCREEN
  // =========================================================================
  const [gvcnSearch, setGvcnSearch] = useState('');
  const [gvcnTimeFilter, setGvcnTimeFilter] = useState<'ALL' | 'TODAY' | 'WEEK' | 'MONTH'>('MONTH');
  const [gvcnCodeFilter, setGvcnCodeFilter] = useState<string>('ALL');
  const [gvcnLevelFilter, setGvcnLevelFilter] = useState<string>('ALL');
  const [gvcnTeacherFilter, setGvcnTeacherFilter] = useState<string>('ALL');

  // =========================================================================
  // 2. GVBM FAST RECORDING HOME SCREEN
  // =========================================================================
  const [gvbmClassFilter, setGvbmClassFilter] = useState<string>('ALL');
  const [gvbmTimeFilter, setGvbmTimeFilter] = useState<'ALL' | 'TODAY' | 'WEEK' | 'MONTH'>('MONTH');

  // =========================================================================
  // 3. BGH / ADMIN EXECUTIVE DRILL-DOWN STATE
  // =========================================================================
  const [bghMonthFilter, setBghMonthFilter] = useState<'CURRENT' | 'ALL'>('CURRENT');
  const [bghWeekFilter, setBghWeekFilter] = useState<'ALL' | '1' | '2' | '3' | '4'>('ALL');
  const [bghLevelEdu, setBghLevelEdu] = useState<'ALL' | EducationLevel>('ALL');
  const [bghGrade, setBghGrade] = useState<number | 'ALL'>('ALL');
  const [bghClassId, setBghClassId] = useState<string>('ALL');

  const today = useMemo(() => new Date(), []);

  // =========================================================================
  // GVCN DERIVED DATA
  // =========================================================================
  const homeroomClass = useMemo(() => visibleClasses[0], [visibleClasses]);

  const gvcnStudentRows = useMemo(() => {
    const q = gvcnSearch.trim().toLowerCase();
    return visibleStudents
      .filter((s) => !q || s.fullName.toLowerCase().includes(q) || s.studentCode.toLowerCase().includes(q))
      .map((s) => {
        const m = studentMetricsMap[s.id];
        return {
          student: s,
          score: m?.currentScore ?? 100,
          scoreDelta: m?.scoreDelta ?? 0,
          deducted: m?.deductedThisMonth ?? 0,
          violationsMonth: m?.violationCountMonth ?? 0,
          repeatCount: m?.repeatCountMonth ?? 0,
          needsAttention: m?.needsAttention ?? false,
          attentionReason: m?.attentionReason ?? 'Ổn định',
        };
      })
      .sort((a, b) => a.score - b.score || b.violationsMonth - a.violationsMonth);
  }, [visibleStudents, studentMetricsMap, gvcnSearch]);

  const gvcnFilteredViolations = useMemo(() => {
    return visibleViolations
      .filter((v) => v.status !== 'CANCELLED')
      .filter((v) => {
        if (gvcnTimeFilter === 'TODAY' && !isSameDay(v.occurredAt, today)) return false;
        if (gvcnTimeFilter === 'WEEK' && !isWithinDays(v.occurredAt, 7, today)) return false;
        if (gvcnTimeFilter === 'MONTH' && v.monthKey !== currentMonth) return false;
        if (gvcnCodeFilter !== 'ALL' && v.violationCodeId !== gvcnCodeFilter) return false;
        if (gvcnLevelFilter !== 'ALL' && String(v.level) !== gvcnLevelFilter) return false;
        if (gvcnTeacherFilter !== 'ALL' && v.reporterId !== gvcnTeacherFilter) return false;
        return true;
      })
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  }, [
    visibleViolations,
    gvcnTimeFilter,
    gvcnCodeFilter,
    gvcnLevelFilter,
    gvcnTeacherFilter,
    today,
    currentMonth,
  ]);

  const gvcnReporterOptions = useMemo(() => {
    const map = new Map<string, string>();
    visibleViolations.forEach((v) => {
      if (!map.has(v.reporterId)) {
        map.set(v.reporterId, `${v.reporterName}${v.reporterSubject ? ` (${v.reporterSubject})` : ''}`);
      }
    });
    return Array.from(map.entries());
  }, [visibleViolations]);

  const handleExportHomeroomExcel = (period: 'WEEK' | 'MONTH') => {
    const classCode = homeroomClass?.code || 'LopChuNhiem';
    const relevantViolations = visibleViolations.filter(
      (v) =>
        v.status !== 'CANCELLED' &&
        (period === 'WEEK' ? isWithinDays(v.occurredAt, 7, today) : v.monthKey === currentMonth),
    );
    const rows = visibleStudents.map((s) => {
      const m = studentMetricsMap[s.id];
      const stuV = relevantViolations.filter((v) => v.studentId === s.id);
      const periodDeducted = stuV.reduce((acc, v) => acc + v.pointsDeducted, 0);
      return {
        'Mã HS': s.studentCode,
        'Họ và tên': s.fullName,
        Lớp: s.className,
        'Kỳ báo cáo': period === 'WEEK' ? '7 ngày gần nhất' : `Tháng ${currentMonth}`,
        'Điểm khởi đầu': 100,
        'Điểm trừ trong kỳ': periodDeducted,
        'Điểm văn minh tháng hiện tại': m?.currentScore ?? 100,
        'Số lượt vi phạm trong kỳ': stuV.length,
        'Chi tiết mã lỗi': stuV.map((v) => `${v.violationCode} (-${v.pointsDeducted}đ)`).join('; ') || 'Không có',
        'Trạng thái': (m?.monthlyRank ?? getScoreTier(m?.currentScore ?? 100, settings)).label,
      };
    });
    exportToExcel(
      rows,
      `BaoCaoDiemVanMinh_${classCode}_${period === 'WEEK' ? 'Tuan' : 'Thang'}_${currentMonth}.xlsx`,
      `Lop_${classCode}`,
    );
    addToast(
      'success',
      `Đã xuất file Excel lớp ${classCode} (${period === 'WEEK' ? 'theo tuần' : 'theo tháng'}).`,
    );
  };

  const handleExportStudentExcel = (studentId: string, period: 'WEEK' | 'MONTH') => {
    const stu = visibleStudents.find((s) => s.id === studentId);
    if (!stu) return;
    const m = studentMetricsMap[stu.id];
    const stuV = visibleViolations
      .filter(
        (v) =>
          v.studentId === stu.id &&
          v.status !== 'CANCELLED' &&
          (period === 'WEEK' ? isWithinDays(v.occurredAt, 7, today) : v.monthKey === currentMonth),
      )
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

    const rows =
      stuV.length > 0
        ? stuV.map((v) => ({
            'Mã HS': stu.studentCode,
            'Họ và tên': stu.fullName,
            Lớp: stu.className,
            'Thời gian': new Date(v.occurredAt).toLocaleString('vi-VN'),
            'Mã lỗi': v.violationCode,
            'Tên lỗi vi phạm': v.violationNameVi,
            'Cấp độ': `Cấp ${v.level}`,
            'Điểm trừ': -v.pointsDeducted,
            'Giáo viên ghi nhận': v.reporterName,
            'Môn học': v.reporterSubject || '—',
            'Mô tả': v.description || '—',
            'Điểm văn minh tháng': m?.currentScore ?? 100,
          }))
        : [
            {
              'Mã HS': stu.studentCode,
              'Họ và tên': stu.fullName,
              Lớp: stu.className,
              'Thời gian': period === 'WEEK' ? '7 ngày qua' : `Tháng ${currentMonth}`,
              'Mã lỗi': 'Không có vi phạm',
              'Tên lỗi vi phạm': 'Chưa ghi nhận lỗi vi phạm trong kỳ',
              'Cấp độ': '—',
              'Điểm trừ': 0,
              'Giáo viên ghi nhận': '—',
              'Môn học': '—',
              'Mô tả': '—',
              'Điểm văn minh tháng': m?.currentScore ?? 100,
            },
          ];

    exportToExcel(
      rows,
      `DiemVanMinh_${stu.studentCode}_${period === 'WEEK' ? 'Tuan' : 'Thang'}_${currentMonth}.xlsx`,
      stu.studentCode,
    );
    addToast('success', `Đã xuất Excel cho học sinh ${stu.fullName}.`);
  };

  // =========================================================================
  // BGH / ADMIN EXECUTIVE DRILL-DOWN DERIVED DATA
  // =========================================================================
  const availableGrades = useMemo(() => {
    const set = new Set<number>();
    visibleClasses.forEach((c) => {
      if (bghLevelEdu === 'ALL' || c.educationLevel === bghLevelEdu) {
        set.add(c.gradeNumber);
      }
    });
    return Array.from(set).sort((a, b) => a - b);
  }, [visibleClasses, bghLevelEdu]);

  const availableClassesForFilter = useMemo(() => {
    return visibleClasses
      .filter((c) => (bghLevelEdu === 'ALL' ? true : c.educationLevel === bghLevelEdu))
      .filter((c) => (bghGrade === 'ALL' ? true : c.gradeNumber === bghGrade))
      .sort((a, b) => a.gradeNumber - b.gradeNumber || a.code.localeCompare(b.code));
  }, [visibleClasses, bghLevelEdu, bghGrade]);

  const bghScopedStudents = useMemo(() => {
    return visibleStudents.filter((s) => {
      if (bghLevelEdu !== 'ALL' && s.educationLevel !== bghLevelEdu) return false;
      if (bghGrade !== 'ALL' && s.gradeNumber !== bghGrade) return false;
      if (bghClassId !== 'ALL' && s.classId !== bghClassId) return false;
      return true;
    });
  }, [visibleStudents, bghLevelEdu, bghGrade, bghClassId]);

  const bghScopedStudentIds = useMemo(
    () => new Set(bghScopedStudents.map((s) => s.id)),
    [bghScopedStudents],
  );

  const bghScopedViolations = useMemo(() => {
    return visibleViolations.filter((v) => {
      if (v.status === 'CANCELLED') return false;
      if (!bghScopedStudentIds.has(v.studentId)) return false;
      if (bghMonthFilter === 'CURRENT' && v.monthKey !== currentMonth) return false;
      if (bghWeekFilter !== 'ALL' && String(getWeekOfMonth(v.occurredAt)) !== bghWeekFilter) {
        return false;
      }
      return true;
    });
  }, [visibleViolations, bghScopedStudentIds, bghMonthFilter, bghWeekFilter, currentMonth]);

  const bghAvgScore = useMemo(() => {
    if (bghScopedStudents.length === 0) return 100;
    const sum = bghScopedStudents.reduce((acc, s) => {
      const m = studentMetricsMap[s.id];
      return acc + (m ? m.currentScore : 100);
    }, 0);
    return Number((sum / bghScopedStudents.length).toFixed(1));
  }, [bghScopedStudents, studentMetricsMap]);

  const bghLevelStats = useMemo(() => {
    const counts: Record<ViolationLevel, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    bghScopedViolations.forEach((v) => {
      counts[v.level] = (counts[v.level] || 0) + 1;
    });
    const total = bghScopedViolations.length;
    return ([1, 2, 3, 4] as ViolationLevel[]).map((lvl) => ({
      level: lvl,
      name: LEVEL_NAMES[lvl],
      value: counts[lvl],
      pct: total > 0 ? Math.round((counts[lvl] / total) * 100) : 0,
      color: LEVEL_COLORS[lvl],
    }));
  }, [bghScopedViolations]);

  const bghTop5Codes = useMemo(() => {
    const map = new Map<
      string,
      { code: string; nameVi: string; level: ViolationLevel; count: number; totalPoints: number }
    >();
    bghScopedViolations.forEach((v) => {
      const existing = map.get(v.violationCode);
      if (existing) {
        existing.count += 1;
        existing.totalPoints += v.pointsDeducted;
      } else {
        map.set(v.violationCode, {
          code: v.violationCode,
          nameVi: v.violationNameVi,
          level: v.level,
          count: 1,
          totalPoints: v.pointsDeducted,
        });
      }
    });
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count || b.totalPoints - a.totalPoints)
      .slice(0, 5);
  }, [bghScopedViolations]);

  const bghTrend12Days = useMemo(() => {
    const arr: { label: string; count: number; points: number }[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dayKey = d.toISOString().slice(0, 10);
      const matching = bghScopedViolations.filter((v) => v.occurredAt.slice(0, 10) === dayKey);
      arr.push({
        label: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`,
        count: matching.length,
        points: matching.reduce((acc, v) => acc + v.pointsDeducted, 0),
      });
    }
    return arr;
  }, [bghScopedViolations, today]);

  // Drill-down cards at current level
  const drillDownCards = useMemo(() => {
    const computeAvg = (stus: typeof visibleStudents) => {
      if (stus.length === 0) return 100;
      const total = stus.reduce((s, stu) => s + (studentMetricsMap[stu.id]?.currentScore ?? 100), 0);
      return Number((total / stus.length).toFixed(1));
    };

    const countViols = (stus: typeof visibleStudents) => {
      const ids = new Set(stus.map((s) => s.id));
      return visibleViolations.filter(
        (v) =>
          v.status !== 'CANCELLED' &&
          ids.has(v.studentId) &&
          (bghMonthFilter === 'CURRENT' ? v.monthKey === currentMonth : true) &&
          (bghWeekFilter === 'ALL' ? true : String(getWeekOfMonth(v.occurredAt)) === bghWeekFilter),
      ).length;
    };

    // Level 0: School -> THCS / THPT
    if (bghLevelEdu === 'ALL' && bghGrade === 'ALL' && bghClassId === 'ALL') {
      return (['THCS', 'THPT'] as EducationLevel[]).map((edu) => {
        const clsList = visibleClasses.filter((c) => c.educationLevel === edu);
        const stus = visibleStudents.filter((s) => s.educationLevel === edu);
        return {
          key: edu,
          title: edu === 'THCS' ? 'Cấp THCS (Khối 6 – 9)' : 'Cấp THPT (Khối 10 – 12)',
          subtitle: `${clsList.length} lớp · ${stus.length} học sinh`,
          avgScore: computeAvg(stus),
          violations: countViols(stus),
          onClick: () => {
            setBghLevelEdu(edu);
            setBghGrade('ALL');
            setBghClassId('ALL');
          },
        };
      });
    }

    // Level 1: Education Level -> Grades (6-9 or 10-12)
    if (bghGrade === 'ALL' && bghClassId === 'ALL') {
      return availableGrades.map((g) => {
        const clsList = visibleClasses.filter((c) => c.gradeNumber === g);
        const stus = visibleStudents.filter((s) => s.gradeNumber === g);
        return {
          key: `grade-${g}`,
          title: `Khối ${g}`,
          subtitle: `${clsList.length} lớp · ${stus.length} học sinh`,
          avgScore: computeAvg(stus),
          violations: countViols(stus),
          onClick: () => {
            setBghGrade(g);
            setBghClassId('ALL');
          },
        };
      });
    }

    // Level 2: Grade -> Classes
    if (bghClassId === 'ALL') {
      return availableClassesForFilter.map((c) => {
        const stus = visibleStudents.filter((s) => s.classId === c.id);
        return {
          key: c.id,
          title: `Lớp ${c.code}`,
          subtitle: `GVCN: ${c.homeroomTeacherName} · ${stus.length} HS`,
          avgScore: computeAvg(stus),
          violations: countViols(stus),
          onClick: () => setBghClassId(c.id),
        };
      });
    }

    return [];
  }, [
    bghLevelEdu,
    bghGrade,
    bghClassId,
    bghMonthFilter,
    bghWeekFilter,
    currentMonth,
    availableGrades,
    availableClassesForFilter,
    visibleClasses,
    visibleStudents,
    visibleViolations,
    studentMetricsMap,
  ]);

  const bghAttentionStudents = useMemo(() => {
    return bghScopedStudents
      .map((s) => studentMetricsMap[s.id])
      .filter((m): m is NonNullable<typeof m> => Boolean(m && (m.needsAttention || m.currentScore < 95)))
      .sort((a, b) => a.currentScore - b.currentScore)
      .slice(0, 6);
  }, [bghScopedStudents, studentMetricsMap]);

  const bghScopedAlerts = useMemo(() => {
    return visibleAlerts
      .filter((a) => a.status !== 'RESOLVED' && bghScopedStudentIds.has(a.studentId))
      .slice(0, 5);
  }, [visibleAlerts, bghScopedStudentIds]);

  const activeScopeTitle = useMemo(() => {
    if (bghClassId !== 'ALL') {
      const cls = visibleClasses.find((c) => c.id === bghClassId);
      return cls ? `Lớp ${cls.code} (${cls.educationLevel})` : 'Lớp học';
    }
    if (bghGrade !== 'ALL') return `Khối ${bghGrade} (${bghGrade <= 9 ? 'THCS' : 'THPT'})`;
    if (bghLevelEdu !== 'ALL') return bghLevelEdu === 'THCS' ? 'Cấp THCS (Khối 6–9)' : 'Cấp THPT (Khối 10–12)';
    return 'Toàn trường (THCS & THPT)';
  }, [bghLevelEdu, bghGrade, bghClassId, visibleClasses]);

  // =========================================================================
  // RENDER: GVCN HOME VIEW
  // =========================================================================
  if (role === 'GVCN') {
    const classAvg =
      gvcnStudentRows.length > 0
        ? (
            gvcnStudentRows.reduce((s, r) => s + r.score, 0) / gvcnStudentRows.length
          ).toFixed(1)
        : '100.0';
    const totalViolMonth = visibleViolations.filter(
      (v) => v.status !== 'CANCELLED' && v.monthKey === currentMonth,
    ).length;
    const attentionCount = gvcnStudentRows.filter((r) => r.needsAttention).length;

    return (
      <div className="space-y-5">
        {/* Clean Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] tracking-tight">
              {homeroomClass ? `Lớp ${homeroomClass.code}` : 'Lớp chủ nhiệm'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Tháng {currentMonth} · {activeUser?.displayName}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button variant="secondary" size="sm" onClick={() => handleExportHomeroomExcel('WEEK')}>
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#16A34A]" />
              Excel tuần
            </Button>
            <Button variant="secondary" size="sm" onClick={() => handleExportHomeroomExcel('MONTH')}>
              <Download className="w-3.5 h-3.5 text-[#2563EB]" />
              Excel tháng
            </Button>
            <Button variant="brand" size="sm" onClick={() => setQuickEntryOpen(true)}>
              <PenLine className="w-3.5 h-3.5" />
              Ghi lỗi
            </Button>
          </div>
        </div>

        {/* 4 Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="eb-card p-4">
            <span className="text-xs font-medium text-slate-500">Sĩ số</span>
            <p className="text-2xl font-bold text-[#0F172A] tabular-nums mt-1.5">
              {visibleStudents.length}
            </p>
          </div>

          <div className="eb-card p-4">
            <span className="text-xs font-medium text-slate-500">Điểm TB lớp</span>
            <p className="text-2xl font-bold text-[#0F172A] tabular-nums mt-1.5">
              {classAvg}
              <span className="text-xs font-medium text-slate-400">/100</span>
            </p>
          </div>

          <div className="eb-card p-4">
            <span className="text-xs font-medium text-slate-500">Lượt vi phạm tháng</span>
            <p className="text-2xl font-bold text-[#0F172A] tabular-nums mt-1.5">{totalViolMonth}</p>
          </div>

          <div className="eb-card p-4">
            <span className="text-xs font-medium text-slate-500">Cần lưu ý</span>
            <p className="text-2xl font-bold text-[#DC2626] tabular-nums mt-1.5">{attentionCount}</p>
          </div>
        </div>

        {/* Homeroom Student List */}
        <section className="eb-card overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-[#0F172A]">
              Học sinh ({gvcnStudentRows.length})
            </h2>
            <input
              type="search"
              value={gvcnSearch}
              onChange={(e) => setGvcnSearch(e.target.value)}
              placeholder="Tìm tên hoặc mã HS..."
              className={`${inputCls} sm:w-60`}
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Học sinh</th>
                  <th className="py-3 px-4">Điểm văn minh tháng</th>
                  <th className="py-3 px-4 text-center">Tổng lượt vi phạm</th>
                  <th className="py-3 px-4 text-center">Biến động điểm</th>
                  <th className="py-3 px-4">Đánh giá</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {gvcnStudentRows.map(({ student, score, scoreDelta, deducted, violationsMonth, repeatCount }) => {
                  const tier = studentMetricsMap[student.id]?.monthlyRank ?? getScoreTier(score, settings);
                  const barTone =
                    score >= settings.goodThreshold
                      ? 'success'
                      : score >= settings.adjustThreshold
                        ? 'blue'
                        : score >= settings.warningThreshold
                          ? 'warning'
                          : 'danger';
                  return (
                    <tr
                      key={student.id}
                      onClick={() => navigate('student-profile', { studentId: student.id })}
                      className="hover:bg-[#F5F9FF] transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <Avatar name={student.fullName} size="sm" />
                          <div>
                            <p className="font-bold text-[#172B4D] group-hover:text-[#2563EB] transition-colors">
                              {student.fullName}
                            </p>
                            <p className="text-[11px] text-slate-400 font-mono">{student.studentCode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 min-w-[180px]">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-extrabold text-[#172B4D] tabular-nums">{score}/100đ</span>
                          {deducted > 0 && (
                            <span className="text-[11px] font-bold text-[#EF4444] tabular-nums">
                              -{deducted}đ tháng này
                            </span>
                          )}
                        </div>
                        <ProgressBar value={score} tone={barTone} height="sm" />
                      </td>
                      <td className="py-3.5 px-4 text-center tabular-nums">
                        <span className="font-bold text-[#172B4D]">{violationsMonth}</span>
                        {repeatCount > 0 && (
                          <span className="ml-1.5 text-[11px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                            {repeatCount} tái phạm
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center tabular-nums">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-bold ${
                            scoreDelta > 0
                              ? 'text-[#16A34A]'
                              : scoreDelta < 0
                                ? 'text-[#EF4444]'
                                : 'text-slate-500'
                          }`}
                        >
                          {scoreDelta > 0 ? (
                            <TrendingUp className="w-3.5 h-3.5" />
                          ) : scoreDelta < 0 ? (
                            <TrendingDown className="w-3.5 h-3.5" />
                          ) : null}
                          {scoreDelta > 0 ? `+${scoreDelta}` : scoreDelta}đ vs T.trước
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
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
                      <td
                        className="py-3.5 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleExportStudentExcel(student.id, 'MONTH')}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-[#172B4D] cursor-pointer"
                            title="Xuất Excel tháng của học sinh"
                          >
                            Excel
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate('student-profile', { studentId: student.id })}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EAF2FF] text-[#2563EB] text-xs font-bold hover:bg-blue-100 cursor-pointer"
                          >
                            Chi tiết lỗi
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Violations in Homeroom Class */}
        <section className="eb-card overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-100 space-y-3">
            <h2 className="text-sm font-bold text-[#0F172A]">
              Vi phạm trong lớp ({gvcnFilteredViolations.length})
            </h2>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              <select
                value={gvcnTimeFilter}
                onChange={(e) => setGvcnTimeFilter(e.target.value as typeof gvcnTimeFilter)}
                className={inputCls}
                aria-label="Lọc theo thời gian"
              >
                <option value="ALL">Tất cả thời gian</option>
                <option value="TODAY">Hôm nay</option>
                <option value="WEEK">7 ngày qua (Tuần)</option>
                <option value="MONTH">Tháng hiện tại</option>
              </select>

              <select
                value={gvcnCodeFilter}
                onChange={(e) => setGvcnCodeFilter(e.target.value)}
                className={inputCls}
                aria-label="Lọc theo mã lỗi"
              >
                <option value="ALL">Tất cả mã lỗi</option>
                {violationCodes.map((vc) => (
                  <option key={vc.id} value={vc.id}>
                    {vc.code} – {vc.nameVi}
                  </option>
                ))}
              </select>

              <select
                value={gvcnLevelFilter}
                onChange={(e) => setGvcnLevelFilter(e.target.value)}
                className={inputCls}
                aria-label="Lọc theo cấp độ"
              >
                <option value="ALL">Tất cả cấp độ</option>
                <option value="1">Cấp 1 (-2đ)</option>
                <option value="2">Cấp 2 (-5đ)</option>
                <option value="3">Cấp 3 (-7đ)</option>
                <option value="4">Cấp 4 (-10đ)</option>
              </select>

              <select
                value={gvcnTeacherFilter}
                onChange={(e) => setGvcnTeacherFilter(e.target.value)}
                className={inputCls}
                aria-label="Lọc theo giáo viên"
              >
                <option value="ALL">Tất cả giáo viên</option>
                {gvcnReporterOptions.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {gvcnFilteredViolations.length === 0 ? (
            <EmptyState
              title="Không có lỗi vi phạm phù hợp bộ lọc"
              description="Thay đổi bộ lọc thời gian, mã lỗi, cấp độ hoặc giáo viên để xem các ghi nhận khác."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-100 text-[11px] font-bold text-slate-500">
                    <th className="py-3 px-4">Thời gian</th>
                    <th className="py-3 px-4">Học sinh</th>
                    <th className="py-3 px-4">Mã lỗi & Nội dung</th>
                    <th className="py-3 px-4">Cấp độ</th>
                    <th className="py-3 px-4">Giáo viên ghi nhận</th>
                    <th className="py-3 px-4 text-right">Điểm trừ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {gvcnFilteredViolations.map((v) => (
                    <tr
                      key={v.id}
                      onClick={() => setSelectedViolationId(v.id)}
                      className="hover:bg-[#F5F9FF] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {new Date(v.occurredAt).toLocaleString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          day: '2-digit',
                          month: '2-digit',
                        })}
                      </td>
                      <td className="py-3 px-4 font-bold text-[#172B4D] whitespace-nowrap">
                        {v.studentName}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-mono text-xs font-bold text-[#2563EB] mr-1.5">
                          {v.violationCode}
                        </span>
                        <span className="text-slate-700 font-medium">{v.violationNameVi}</span>
                        {v.repeatCount >= 2 && (
                          <span className="ml-1.5 text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                            Lần {v.repeatCount}/tháng
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <LevelLabel level={v.level} />
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <div className="font-semibold text-[#172B4D]">{v.reporterName}</div>
                        <div className="text-[11px] text-slate-400">{v.reporterSubject || 'Giáo viên'}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-extrabold text-[#EF4444] tabular-nums">
                        -{v.pointsDeducted}đ
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    );
  }

  // =========================================================================
  // RENDER: GVBM FAST RECORDING HOME VIEW
  // =========================================================================
  if (role === 'GVBM') {
    const myViolations = visibleViolations
      .filter((v) => v.status !== 'CANCELLED')
      .filter((v) => (gvbmClassFilter === 'ALL' ? true : v.classId === gvbmClassFilter))
      .filter((v) => {
        if (gvbmTimeFilter === 'TODAY') return isSameDay(v.occurredAt, today);
        if (gvbmTimeFilter === 'WEEK') return isWithinDays(v.occurredAt, 7, today);
        if (gvbmTimeFilter === 'MONTH') return v.monthKey === currentMonth;
        return true;
      })
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

    const myRecordedCount = visibleViolations.filter(
      (v) => v.reporterId === activeUser?.uid && v.status !== 'CANCELLED',
    ).length;

    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] tracking-tight">
              Giáo viên Bộ môn
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeUser?.displayName} · Môn{' '}
              {activeUser?.subject || teachers.find((t) => t.userId === activeUser?.uid)?.subject || 'Giảng dạy'}{' '}
              · {myRecordedCount} lượt đã ghi
            </p>
          </div>
          <Button variant="brand" onClick={() => setQuickEntryOpen(true)}>
            <PenLine className="w-4 h-4" />
            Ghi nhận lỗi
          </Button>
        </div>

        {/* Assigned classes */}
        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-[#0F172A]">
            Lớp giảng dạy ({visibleClasses.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {visibleClasses.map((cls) => {
              const clsStus = visibleStudents.filter((s) => s.classId === cls.id);
              const avg =
                clsStus.length > 0
                  ? (
                      clsStus.reduce((acc, s) => acc + (studentMetricsMap[s.id]?.currentScore ?? 100), 0) /
                      clsStus.length
                    ).toFixed(1)
                  : '100.0';
              return (
                <div key={cls.id} className="eb-card p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#0F172A]">Lớp {cls.code}</span>
                      <span className="text-xs font-medium text-slate-500">{cls.educationLevel}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 tabular-nums">
                      {clsStus.length} HS · TB {avg}đ
                    </p>
                  </div>
                  <div className="flex items-center gap-2 pt-2.5 border-t border-slate-100">
                    <Button size="sm" variant="brand" className="flex-1" onClick={() => setQuickEntryOpen(true)}>
                      Ghi lỗi
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => navigate('class-detail', { classId: cls.id })}
                    >
                      Chi tiết
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Recent violations recorded */}
        <section className="eb-card overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-[#0F172A]">
              Lịch sử ghi nhận ({myViolations.length})
            </h2>
            <div className="flex items-center gap-2">
              <select
                value={gvbmClassFilter}
                onChange={(e) => setGvbmClassFilter(e.target.value)}
                className={`${inputCls} w-36`}
              >
                <option value="ALL">Tất cả lớp</option>
                {visibleClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    Lớp {c.code}
                  </option>
                ))}
              </select>
              <select
                value={gvbmTimeFilter}
                onChange={(e) => setGvbmTimeFilter(e.target.value as typeof gvbmTimeFilter)}
                className={`${inputCls} w-36`}
              >
                <option value="ALL">Tất cả</option>
                <option value="TODAY">Hôm nay</option>
                <option value="WEEK">7 ngày qua</option>
                <option value="MONTH">Tháng này</option>
              </select>
            </div>
          </div>

          {myViolations.length === 0 ? (
            <EmptyState
              title="Chưa có lỗi vi phạm nào trong khoảng thời gian này"
              description="Nhấn nút Ghi nhận lỗi vi phạm nhanh để báo cáo lỗi cho GVCN và Phụ huynh."
              action={
                <Button variant="brand" onClick={() => setQuickEntryOpen(true)}>
                  <PenLine className="w-4 h-4" />
                  Ghi nhận lỗi nhanh
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-100 text-[11px] font-bold text-slate-500">
                    <th className="py-3 px-4">Thời gian</th>
                    <th className="py-3 px-4">Học sinh & Lớp</th>
                    <th className="py-3 px-4">Mã lỗi</th>
                    <th className="py-3 px-4">Cấp độ</th>
                    <th className="py-3 px-4">Người ghi nhận</th>
                    <th className="py-3 px-4 text-right">Điểm trừ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {myViolations.map((v) => (
                    <tr
                      key={v.id}
                      onClick={() => setSelectedViolationId(v.id)}
                      className="hover:bg-[#F5F9FF] cursor-pointer"
                    >
                      <td className="py-3 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {new Date(v.occurredAt).toLocaleString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          day: '2-digit',
                          month: '2-digit',
                        })}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold text-[#172B4D]">{v.studentName}</span>
                        <span className="ml-2 text-xs text-slate-500">{v.className}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-mono text-xs font-bold text-[#2563EB] mr-1.5">
                          {v.violationCode}
                        </span>
                        <span className="text-slate-700">{v.violationNameVi}</span>
                      </td>
                      <td className="py-3 px-4">
                        <LevelLabel level={v.level} />
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{v.reporterName}</td>
                      <td className="py-3 px-4 text-right font-extrabold text-[#EF4444] tabular-nums">
                        -{v.pointsDeducted}đ
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    );
  }

  // =========================================================================
  // RENDER: BGH / ADMIN EXECUTIVE DASHBOARD WITH DRILL-DOWN
  // =========================================================================
  const repeatViolationsCount = bghScopedViolations.filter((v) => v.isRepeat).length;
  const severeViolationsCount = bghScopedViolations.filter((v) => v.level >= 3).length;
  const maxTopCodeCount = bghTop5Codes[0]?.count || 1;
  const recentViolations = [...bghScopedViolations]
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    .slice(0, 6);

  return (
    <div className="space-y-5">
      {/* Clean Top Row: Title + Compact Scope Filters */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] tracking-tight">
            Tổng quan
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {activeScopeTitle} · Tháng {currentMonth}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <select
            value={bghMonthFilter}
            onChange={(e) => setBghMonthFilter(e.target.value as 'CURRENT' | 'ALL')}
            className="rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
            aria-label="Lọc tháng"
          >
            <option value="CURRENT">Tháng {currentMonth}</option>
            <option value="ALL">Tất cả tháng</option>
          </select>

          <select
            value={bghWeekFilter}
            onChange={(e) => setBghWeekFilter(e.target.value as typeof bghWeekFilter)}
            className="rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
            aria-label="Lọc tuần"
          >
            <option value="ALL">Mọi tuần</option>
            <option value="1">Tuần 1</option>
            <option value="2">Tuần 2</option>
            <option value="3">Tuần 3</option>
            <option value="4">Tuần 4</option>
          </select>

          <select
            value={bghLevelEdu}
            onChange={(e) => {
              setBghLevelEdu(e.target.value as 'ALL' | EducationLevel);
              setBghGrade('ALL');
              setBghClassId('ALL');
            }}
            className="rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
            aria-label="Lọc cấp học"
          >
            <option value="ALL">Cả 2 cấp</option>
            <option value="THCS">THCS</option>
            <option value="THPT">THPT</option>
          </select>

          <select
            value={bghGrade === 'ALL' ? 'ALL' : String(bghGrade)}
            onChange={(e) => {
              const v = e.target.value;
              setBghGrade(v === 'ALL' ? 'ALL' : Number(v));
              setBghClassId('ALL');
            }}
            className="rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
            aria-label="Lọc khối"
          >
            <option value="ALL">Mọi khối</option>
            {availableGrades.map((g) => (
              <option key={g} value={String(g)}>
                Khối {g}
              </option>
            ))}
          </select>

          <select
            value={bghClassId}
            onChange={(e) => setBghClassId(e.target.value)}
            className="rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
            aria-label="Lọc lớp"
          >
            <option value="ALL">Mọi lớp</option>
            {availableClassesForFilter.map((c) => (
              <option key={c.id} value={c.id}>
                Lớp {c.code}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4 Clean Primary KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="eb-card p-4">
          <span className="text-xs font-medium text-slate-500">Điểm văn minh TB</span>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-[#0F172A] tabular-nums">{bghAvgScore}</span>
            <span className="text-xs text-slate-400">/100</span>
          </div>
        </div>

        <div className="eb-card p-4">
          <span className="text-xs font-medium text-slate-500">Học sinh</span>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#0F172A] tabular-nums">
              {bghScopedStudents.length}
            </span>
            <span className="text-xs text-slate-400 tabular-nums">
              {bghClassId !== 'ALL' ? '1 lớp' : `${availableClassesForFilter.length} lớp`}
            </span>
          </div>
        </div>

        <div className="eb-card p-4">
          <span className="text-xs font-medium text-slate-500">Lượt vi phạm</span>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#0F172A] tabular-nums">
              {bghScopedViolations.length}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {repeatViolationsCount} tái phạm
            </span>
          </div>
        </div>

        <div className="eb-card p-4">
          <span className="text-xs font-medium text-slate-500">Cấp 3–4 · Cảnh báo</span>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#DC2626] tabular-nums">
              {severeViolationsCount}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              · {bghScopedAlerts.length} cảnh báo mở
            </span>
          </div>
        </div>
      </section>

      {/* Hierarchical Drill-Down */}
      <section className="eb-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center gap-1.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setBghLevelEdu('ALL');
              setBghGrade('ALL');
              setBghClassId('ALL');
            }}
            className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
              bghLevelEdu === 'ALL' && bghGrade === 'ALL' && bghClassId === 'ALL'
                ? 'bg-[#0F172A] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Toàn trường
          </button>
          {bghLevelEdu !== 'ALL' && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
              <button
                type="button"
                onClick={() => {
                  setBghGrade('ALL');
                  setBghClassId('ALL');
                }}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  bghGrade === 'ALL' && bghClassId === 'ALL'
                    ? 'bg-[#0F172A] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {bghLevelEdu}
              </button>
            </>
          )}
          {bghGrade !== 'ALL' && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
              <button
                type="button"
                onClick={() => setBghClassId('ALL')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  bghClassId === 'ALL'
                    ? 'bg-[#0F172A] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Khối {bghGrade}
              </button>
            </>
          )}
          {bghClassId !== 'ALL' && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
              <span className="px-2.5 py-1 rounded-md bg-[#0F172A] text-white">
                Lớp {visibleClasses.find((c) => c.id === bghClassId)?.code}
              </span>
            </>
          )}
        </div>

        {drillDownCards.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
            {drillDownCards.map((card) => (
              <button
                key={card.key}
                type="button"
                onClick={card.onClick}
                className="text-left p-4 hover:bg-slate-50/80 transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-[#0F172A] group-hover:text-[#2563EB]">
                    {card.title}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#2563EB] transition-colors" />
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{card.subtitle}</p>
                <div className="mt-3 flex items-baseline justify-between tabular-nums">
                  <span className="text-base font-bold text-[#0F172A]">{card.avgScore}đ</span>
                  <span className="text-xs font-semibold text-[#DC2626]">
                    {card.violations} lỗi
                  </span>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-100 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-4">Học sinh</th>
                  <th className="py-2.5 px-4">Điểm</th>
                  <th className="py-2.5 px-4 text-center">Vi phạm</th>
                  <th className="py-2.5 px-4">Mức</th>
                  <th className="py-2.5 px-4 text-right">Hồ sơ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bghScopedStudents.map((stu) => {
                  const m = studentMetricsMap[stu.id];
                  const sc = m?.currentScore ?? 100;
                  const tier = m?.monthlyRank ?? getScoreTier(sc, settings);
                  return (
                    <tr
                      key={stu.id}
                      onClick={() => navigate('student-profile', { studentId: stu.id })}
                      className="hover:bg-slate-50 cursor-pointer"
                    >
                      <td className="py-2.5 px-4 font-semibold text-[#0F172A]">
                        {stu.fullName}{' '}
                        <span className="text-xs font-mono font-normal text-slate-400">
                          {stu.studentCode}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-bold tabular-nums text-[#0F172A]">{sc}</td>
                      <td className="py-2.5 px-4 text-center tabular-nums">
                        {m?.violationCountMonth ?? 0}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">{tier.label}</td>
                      <td className="py-2.5 px-4 text-right text-xs font-semibold text-[#2563EB]">
                        Chi tiết →
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Main Analytics Grid (At EVERY drill-down level): Trend + Level Ratio + Top 5 Codes */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left 8 cols */}
        <div className="xl:col-span-8 space-y-5">
          {/* Row 1: Trend over time + Level 1-4 Ratio Donut */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="eb-card p-5 lg:col-span-7">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-[#0F172A]">Biến động 12 ngày</h2>
                <BarChart3 className="w-4 h-4 text-slate-400" />
              </div>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={bghTrend12Days} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="bghTrendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.32} />
                        <stop offset="100%" stopColor="#3B82F6" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                      }}
                      formatter={(val: unknown) => [`${val} lượt`, 'Vi phạm']}
                    />
                    <Area
                      type="monotone"
                      dataKey="count"
                      stroke="#2563EB"
                      strokeWidth={2.5}
                      fill="url(#bghTrendFill)"
                      dot={{ r: 3.5, fill: '#2563EB', strokeWidth: 2, stroke: '#fff' }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="eb-card p-5 lg:col-span-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-[#0F172A]">Tỷ lệ theo nhóm</h2>
                <Layers className="w-4 h-4 text-slate-400" />
              </div>
              <div className="flex items-center gap-3">
                <div className="w-[140px] h-[165px] relative shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={
                          bghScopedViolations.length > 0
                            ? bghLevelStats
                            : [{ name: 'Chưa có', value: 1, color: '#E2E8F0' }]
                        }
                        dataKey="value"
                        innerRadius={44}
                        outerRadius={64}
                        paddingAngle={2}
                      >
                        {(bghScopedViolations.length > 0
                          ? bghLevelStats
                          : [{ color: '#E2E8F0' }]
                        ).map((entry, i) => (
                          <Cell key={i} fill={entry.color} stroke="none" />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-xl font-extrabold text-[#172B4D] tabular-nums">
                      {bghScopedViolations.length}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400">Lượt lỗi</span>
                  </div>
                </div>

                <div className="flex-1 space-y-2.5 text-xs">
                  {bghLevelStats.map((item) => (
                    <div key={item.level} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="text-slate-600 font-medium truncate">{item.name}</span>
                      </div>
                      <span className="font-bold text-[#172B4D] tabular-nums shrink-0">
                        {item.pct}% ({item.value})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Row 2: Top 5 Most Common Violation Codes */}
          <div className="eb-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-[#0F172A]">Top 5 mã lỗi</h2>
              <button
                type="button"
                onClick={() => navigate('reports')}
                className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                Báo cáo →
              </button>
            </div>

            {bghTop5Codes.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">Chưa có dữ liệu.</p>
            ) : (
              <div className="space-y-3.5">
                {bghTop5Codes.map((item, idx) => {
                  const pct = Math.max(8, Math.round((item.count / maxTopCodeCount) * 100));
                  return (
                    <div key={item.code} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-slate-400 font-semibold tabular-nums w-4 shrink-0">
                            {idx + 1}.
                          </span>
                          <span className="font-mono font-bold text-[#2563EB] shrink-0">
                            {item.code}
                          </span>
                          <span className="font-semibold text-[#0F172A] truncate">
                            {item.nameVi}
                          </span>
                          <span className="shrink-0">
                            <LevelLabel level={item.level} />
                          </span>
                        </div>
                        <span className="font-bold text-[#0F172A] tabular-nums shrink-0">
                          {item.count} lượt (-{item.totalPoints}đ)
                        </span>
                      </div>
                      <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${TOP_BAR_GRADIENTS[idx % TOP_BAR_GRADIENTS.length]}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Row 3: Latest Violations Table */}
          <div className="eb-card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0F172A]">Vi phạm mới nhất</h2>
              <button
                type="button"
                onClick={() => navigate('violations')}
                className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                Tất cả →
              </button>
            </div>
            {recentViolations.length === 0 ? (
              <EmptyState
                title="Không có sự việc nào"
                description="Phạm vi đang lọc chưa ghi nhận vi phạm."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-slate-50/70 border-b border-slate-100 text-[11px] font-bold text-slate-500">
                      <th className="py-2.5 px-4">Thời gian</th>
                      <th className="py-2.5 px-4">Học sinh</th>
                      <th className="py-2.5 px-4">Mã lỗi</th>
                      <th className="py-2.5 px-4">Cấp độ</th>
                      <th className="py-2.5 px-4">Trạng thái</th>
                      <th className="py-2.5 px-4 text-right">Điểm trừ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recentViolations.map((v: ViolationRecord) => (
                      <tr
                        key={v.id}
                        onClick={() => setSelectedViolationId(v.id)}
                        className="hover:bg-[#F5F9FF] cursor-pointer"
                      >
                        <td className="py-3 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {new Date(v.occurredAt).toLocaleString('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            day: '2-digit',
                            month: '2-digit',
                          })}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="font-bold text-[#172B4D]">{v.studentName}</span>
                          <span className="ml-1.5 text-xs text-slate-400">{v.className}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-mono font-bold text-[#2563EB] mr-1">
                            {v.violationCode}
                          </span>
                          <span className="text-slate-600">{v.violationNameVi}</span>
                        </td>
                        <td className="py-3 px-4">
                          <LevelLabel level={v.level} />
                        </td>
                        <td className="py-3 px-4">
                          <ViolationStatusText status={v.status} />
                        </td>
                        <td className="py-3 px-4 text-right font-extrabold text-[#EF4444] tabular-nums">
                          -{v.pointsDeducted}đ
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right 4 cols: Alerts + Low-Score Students */}
        <div className="xl:col-span-4 space-y-4">
          {/* Prominent Alerts */}
          <div className="eb-card overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0F172A]">Cảnh báo ({bghScopedAlerts.length})</h2>
              <button
                type="button"
                onClick={() => navigate('alerts')}
                className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                Tất cả →
              </button>
            </div>

            {bghScopedAlerts.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">Không có cảnh báo mở.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {bghScopedAlerts.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => navigate('student-profile', { studentId: a.studentId })}
                    className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors cursor-pointer flex items-start gap-2.5"
                  >
                    <Avatar name={a.studentName} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#0F172A] truncate">
                        {a.studentName} · {a.className}
                      </p>
                      <p className="text-[11px] text-[#DC2626] mt-0.5 truncate">{a.reason}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Low-Score Students */}
          <div className="eb-card overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0F172A]">Điểm thấp</h2>
              <button
                type="button"
                onClick={() => navigate('scores')}
                className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                Bảng điểm →
              </button>
            </div>

            {bghAttentionStudents.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">Tất cả học sinh ổn định.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {bghAttentionStudents.map((m) => (
                  <button
                    key={m.student.id}
                    type="button"
                    onClick={() => navigate('student-profile', { studentId: m.student.id })}
                    className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors cursor-pointer flex items-center gap-2.5"
                  >
                    <Avatar name={m.student.fullName} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#0F172A] truncate">
                        {m.student.fullName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {m.student.className} · {m.violationCountMonth} lỗi
                      </p>
                    </div>
                    <span className="text-sm font-bold text-[#DC2626] tabular-nums shrink-0">
                      {m.currentScore}đ
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Compact Quick Actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="brand" size="sm" onClick={() => setQuickEntryOpen(true)}>
              <PenLine className="w-3.5 h-3.5" />
              Ghi lỗi
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('reports')}>
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#16A34A]" />
              Xuất Excel
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
