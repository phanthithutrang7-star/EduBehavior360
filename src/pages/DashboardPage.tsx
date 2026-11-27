import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Award,
  Building2,
  Calendar,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Clock,
  MoreHorizontal,
  Repeat,
  ShieldAlert,
  ShieldCheck,
  Sprout,
  UserCheck,
  Users,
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
import { Avatar, EmptyState } from '../components/ui/Primitives';
import { BannerSchoolIllustration } from '../components/SchoolIllustration';

const DONUT_COLORS = ['#2563EB', '#F59E0B', '#F87171', '#A855F7'];

const ChartTooltipCard: React.FC<{
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string;
  unit?: string;
}> = ({ active, payload, label, unit = '' }) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="bg-white/95 backdrop-blur-sm border border-slate-200/90 rounded-xl px-3.5 py-2.5 shadow-lg shadow-[#0E244D]/10 text-xs">
      {label && <p className="font-bold text-[#172B4D] mb-1.5">{label}</p>}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || '#2563EB' }}
              />
              {entry.name}
            </span>
            <span className="font-bold text-[#172B4D] tabular-nums">
              {entry.value}
              {unit}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

interface CompactKpiProps {
  icon: React.ReactNode;
  iconBg: string;
  value: number | string;
  label: string;
  trend?: string;
  trendTone?: 'green' | 'red';
  trendDir?: 'up' | 'down';
  onClick: () => void;
}

const CompactKpiCard: React.FC<CompactKpiProps> = ({
  icon,
  iconBg,
  value,
  label,
  trend,
  trendTone,
  trendDir,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    className="eb-card eb-card-interactive px-3 py-4 flex flex-col items-center justify-between text-center cursor-pointer min-h-[148px]"
  >
    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${iconBg}`}>
      {icon}
    </div>
    <div className="mt-2.5">
      <div className="text-[22px] sm:text-2xl font-extrabold text-[#172B4D] tabular-nums leading-tight font-display">
        {value}
      </div>
      <div className="text-[11.5px] font-medium text-slate-600 leading-snug mt-1 line-clamp-2">
        {label}
      </div>
    </div>
    <div className="mt-2 h-5 flex items-center justify-center">
      {trend ? (
        <span
          className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
            trendTone === 'green'
              ? 'bg-emerald-50 text-[#16A34A]'
              : 'bg-red-50 text-[#EF4444]'
          }`}
        >
          {trendDir === 'up' && <ArrowUp className="w-3 h-3" />}
          {trendDir === 'down' && <ArrowDown className="w-3 h-3" />}
          {trend}
        </span>
      ) : (
        <span className="text-[11px] text-slate-300">—</span>
      )}
    </div>
  </button>
);

export const DashboardPage: React.FC = () => {
  const {
    activeUser,
    schoolYears,
    settings,
    visibleStudents,
    visibleClasses,
    visibleViolations,
    visibleAlerts,
    visiblePositive,
    visibleCommitments,
    studentMetricsMap,
    navigate,
    setSelectedViolationId,
  } = useApp();

  const [selectedYearId, setSelectedYearId] = useState<string>(
    settings.activeSchoolYearId || schoolYears[0]?.id || '',
  );
  const [selectedSemester, setSelectedSemester] = useState<string>(
    settings.activeSemester || 'Học kỳ I',
  );
  const [classFilter, setClassFilter] = useState<string>('ALL');

  const scopedStudents = useMemo(
    () =>
      classFilter === 'ALL'
        ? visibleStudents
        : visibleStudents.filter((s) => s.classId === classFilter),
    [visibleStudents, classFilter],
  );

  const scopedViolations = useMemo(
    () =>
      (classFilter === 'ALL'
        ? visibleViolations
        : visibleViolations.filter((v) => v.classId === classFilter)
      ).filter((v) => v.status !== 'CANCELLED'),
    [visibleViolations, classFilter],
  );

  const scopedPositive = useMemo(
    () =>
      classFilter === 'ALL'
        ? visiblePositive
        : visiblePositive.filter((p) => p.classId === classFilter),
    [visiblePositive, classFilter],
  );

  const scopedAlerts = useMemo(
    () =>
      (classFilter === 'ALL'
        ? visibleAlerts
        : visibleAlerts.filter((a) => a.classId === classFilter)
      ).filter((a) => a.status !== 'RESOLVED'),
    [visibleAlerts, classFilter],
  );

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayIncidents = scopedViolations.filter(
    (v) => v.occurredAt.slice(0, 10) === todayStr,
  ).length;
  const pendingVerify = scopedViolations.filter(
    (v) => v.status === 'PENDING_VERIFICATION',
  ).length;
  const severeAlerts = scopedAlerts.filter(
    (a) => a.severity === 'CRITICAL' || a.severity === 'HIGH',
  ).length;

  const studentsNeedingSupport = useMemo(() => {
    return scopedStudents
      .map((s) => studentMetricsMap[s.id])
      .filter((m): m is NonNullable<typeof m> => Boolean(m && m.needsAttention))
      .sort((a, b) => a.currentScore - b.currentScore);
  }, [scopedStudents, studentMetricsMap]);

  const improvingStudents = useMemo(() => {
    return scopedStudents
      .map((s) => {
        const m = studentMetricsMap[s.id];
        const curr = m?.currentScore ?? 100;
        const delta = curr - s.previousMonthScore;
        const posCount = scopedPositive.filter((p) => p.studentId === s.id).length;
        const hasDoneCommitment = visibleCommitments.some(
          (c) => c.studentId === s.id && c.status === 'COMPLETED',
        );
        return {
          student: s,
          currentScore: curr,
          delta,
          posCount,
          hasDoneCommitment,
          repeatCount: m?.repeatCountMonth ?? 0,
        };
      })
      .sort((a, b) => b.delta * 2 + b.posCount * 3 - (a.delta * 2 + a.posCount * 3))
      .slice(0, 3);
  }, [scopedStudents, studentMetricsMap, scopedPositive, visibleCommitments]);

  const repeatStudentsCount = useMemo(
    () =>
      scopedStudents.filter((s) => (studentMetricsMap[s.id]?.repeatCountMonth ?? 0) > 0).length,
    [scopedStudents, studentMetricsMap],
  );

  // 1. Daily incident trend (12 days, this month vs baseline trend)
  const dailyTrendData = useMemo(() => {
    const days: { label: string; thangNay: number; thangTruoc: number }[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const iso = d.toISOString().slice(0, 10);
      const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      const actual = scopedViolations.filter((v) => v.occurredAt.slice(0, 10) === iso).length;
      const positiveOnDay = scopedPositive.filter((p) => p.occurredAt.slice(0, 10) === iso).length;
      days.push({
        label,
        thangNay: actual,
        thangTruoc: positiveOnDay,
      });
    }
    return days;
  }, [scopedViolations, scopedPositive]);

  // 2. Level Distribution Donut
  const levelData = useMemo(
    () => [
      { name: 'Cấp độ 1 – Nhẹ', value: scopedViolations.filter((v) => v.level === 1).length },
      { name: 'Cấp độ 2 – Trung bình', value: scopedViolations.filter((v) => v.level === 2).length },
      { name: 'Cấp độ 3 – Cao', value: scopedViolations.filter((v) => v.level === 3).length },
      { name: 'Cấp độ 4 – Rất cao', value: scopedViolations.filter((v) => v.level === 4).length },
    ],
    [scopedViolations],
  );
  const totalLevelIncidents = levelData.reduce((acc, d) => acc + d.value, 0);

  // 3. Behavior Groups Horizontal Bars
  const groupData = useMemo(() => {
    const counts: Record<string, number> = {};
    scopedViolations.forEach((v) => {
      counts[v.groupName] = (counts[v.groupName] || 0) + 1;
    });
    const sorted = Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
    const max = Math.max(1, ...sorted.map((s) => s.value));
    return sorted.map((s) => ({ ...s, pct: Math.max(14, Math.round((s.value / max) * 100)) }));
  }, [scopedViolations]);

  // 4. Average Behavior Score Trend (Green Line + Area)
  const { scoreTrendData, avgCurrentScore } = useMemo(() => {
    const prevAvg =
      scopedStudents.length > 0
        ? Number(
            (
              scopedStudents.reduce((s, x) => s + x.previousMonthScore, 0) / scopedStudents.length
            ).toFixed(1),
          )
        : 89.2;
    const currAvg =
      scopedStudents.length > 0
        ? Number(
            (
              scopedStudents.reduce(
                (s, x) => s + (studentMetricsMap[x.id]?.currentScore ?? 100),
                0,
              ) / scopedStudents.length
            ).toFixed(1),
          )
        : 91.4;
    return {
      avgCurrentScore: currAvg,
      scoreTrendData: [
        { month: 'Tháng 8', diemTB: Math.max(65, Number((prevAvg - 3.5).toFixed(1))) },
        { month: 'Tháng 9', diemTB: Math.max(68, Number((prevAvg - 1.2).toFixed(1))) },
        { month: 'Tháng 10', diemTB: prevAvg },
        { month: 'Tháng 11', diemTB: Number(((prevAvg + currAvg) / 2).toFixed(1)) },
        { month: 'Tháng hiện tại', diemTB: currAvg },
      ],
    };
  }, [scopedStudents, studentMetricsMap]);

  const currentMonthLabel = useMemo(() => {
    const now = new Date();
    return `Tháng ${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
  }, []);

  const groupIcons = [
    <UserCheck key="0" className="w-4 h-4 text-[#172B4D]" />,
    <Users key="1" className="w-4 h-4 text-[#172B4D]" />,
    <AlertTriangle key="2" className="w-4 h-4 text-[#172B4D]" />,
    <Building2 key="3" className="w-4 h-4 text-[#172B4D]" />,
    <MoreHorizontal key="4" className="w-4 h-4 text-[#172B4D]" />,
  ];

  const getLevelPillCls = (level: number) => {
    if (level === 1) return 'bg-[#EAF2FF] text-[#2563EB]';
    if (level === 2) return 'bg-amber-50 text-amber-700';
    if (level === 3) return 'bg-red-50 text-[#EF4444]';
    return 'bg-purple-50 text-purple-700';
  };

  const getStatusPill = (status: string) => {
    switch (status) {
      case 'PENDING_VERIFICATION':
        return { cls: 'bg-amber-50 text-amber-700', label: 'Chờ xác minh' };
      case 'VERIFIED':
        return { cls: 'bg-emerald-50 text-[#16A34A]', label: 'Đã xác minh' };
      case 'ADJUSTED':
        return { cls: 'bg-[#EAF2FF] text-[#2563EB]', label: 'Đã điều chỉnh' };
      case 'EXPLANATION_REQUESTED':
        return { cls: 'bg-orange-50 text-orange-700', label: 'Chờ giải trình' };
      default:
        return { cls: 'bg-slate-100 text-slate-500', label: 'Đã hủy' };
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Luminous Sky-Blue Greeting Hero Banner with School Illustration & Scope Filters */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#D9EAFF] via-[#EDF5FF] to-[#DCEBFF] border border-white/80 shadow-[0_3px_14px_rgba(37,99,235,0.07)] px-4 sm:px-6 py-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <BannerSchoolIllustration className="hidden sm:block w-36 h-[86px] -my-2 -ml-1 shrink-0" />
            <div className="min-w-0">
              <h1 className="text-xl sm:text-[24px] font-extrabold text-[#172B4D] tracking-tight font-display">
                Xin chào, {activeUser?.displayName}
              </h1>
              <p className="text-xs sm:text-sm text-[#2C456B] mt-1">
                Cùng theo dõi, hỗ trợ và phát triển hành vi tích cực của học sinh!
              </p>
            </div>
          </div>

          {/* Inline Academic Filter Controls */}
          <div className="flex flex-wrap items-end gap-2.5 shrink-0">
            <div>
              <label className="block text-[11px] font-semibold text-[#3B557E] mb-1">
                Năm học
              </label>
              <select
                value={selectedYearId}
                onChange={(e) => setSelectedYearId(e.target.value)}
                className="h-9 rounded-xl bg-white/95 border border-blue-200/80 px-3 text-xs font-bold text-[#172B4D] focus:border-[#3B82F6] focus:outline-none cursor-pointer shadow-2xs"
              >
                {schoolYears.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name.replace('Năm học ', '')}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#3B557E] mb-1">
                Học kỳ
              </label>
              <select
                value={selectedSemester}
                onChange={(e) => setSelectedSemester(e.target.value)}
                className="h-9 rounded-xl bg-white/95 border border-blue-200/80 px-3 text-xs font-bold text-[#172B4D] focus:border-[#3B82F6] focus:outline-none cursor-pointer shadow-2xs"
              >
                <option value="Học kỳ I">Học kỳ I</option>
                <option value="Học kỳ II">Học kỳ II</option>
                <option value="Cả năm">Cả năm</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#3B557E] mb-1">Lớp</label>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="h-9 rounded-xl bg-white/95 border border-blue-200/80 px-3 text-xs font-bold text-[#172B4D] focus:border-[#3B82F6] focus:outline-none cursor-pointer shadow-2xs"
              >
                <option value="ALL">Tất cả</option>
                {visibleClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    Lớp {c.code}
                  </option>
                ))}
              </select>
            </div>

            <div className="h-9 rounded-xl bg-white/95 border border-blue-200/80 px-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#172B4D] shadow-2xs">
              <Calendar className="w-3.5 h-3.5 text-[#3B82F6]" />
              <span className="tabular-nums">{currentMonthLabel}</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Main Split: Left 9 Cols (8 KPIs + 4 Charts) & Right 3 Cols (Alerts + Improving Students) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT 9 COLUMNS */}
        <div className="xl:col-span-9 space-y-4">
          {/* 8 Compact KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
            <CompactKpiCard
              icon={<Users className="w-5 h-5 text-[#2563EB]" />}
              iconBg="bg-[#EBF3FF]"
              value={scopedStudents.length}
              label="Tổng học sinh"
              trend="+2,1%"
              trendTone="green"
              trendDir="up"
              onClick={() => navigate('students')}
            />
            <CompactKpiCard
              icon={<ClipboardList className="w-5 h-5 text-[#6366F1]" />}
              iconBg="bg-[#EEF2FF]"
              value={scopedViolations.length}
              label="Sự việc trong tháng"
              trend={scopedViolations.length > 0 ? `${scopedViolations.length} bản ghi` : undefined}
              trendTone="red"
              trendDir="up"
              onClick={() => navigate('violations')}
            />
            <CompactKpiCard
              icon={<CalendarDays className="w-5 h-5 text-[#0284C7]" />}
              iconBg="bg-[#E0F2FE]"
              value={todayIncidents}
              label="Sự việc hôm nay"
              trend={todayIncidents === 0 ? 'Ổn định' : `${todayIncidents} mới`}
              trendTone={todayIncidents === 0 ? 'green' : 'red'}
              trendDir={todayIncidents === 0 ? 'down' : 'up'}
              onClick={() => navigate('violations')}
            />
            <CompactKpiCard
              icon={<Users className="w-5 h-5 text-[#EC4899]" />}
              iconBg="bg-[#FCE7F3]"
              value={studentsNeedingSupport.length}
              label="Học sinh cần quan tâm"
              trend={studentsNeedingSupport.length > 0 ? `+${studentsNeedingSupport.length}` : '0'}
              trendTone={studentsNeedingSupport.length > 0 ? 'red' : 'green'}
              trendDir={studentsNeedingSupport.length > 0 ? 'up' : undefined}
              onClick={() => navigate('students')}
            />
            <CompactKpiCard
              icon={<Repeat className="w-5 h-5 text-[#F97316]" />}
              iconBg="bg-[#FFEDD5]"
              value={repeatStudentsCount}
              label="Học sinh tái phạm"
              trend={repeatStudentsCount > 0 ? `+${repeatStudentsCount}` : '0'}
              trendTone={repeatStudentsCount > 0 ? 'red' : 'green'}
              trendDir={repeatStudentsCount > 0 ? 'up' : undefined}
              onClick={() => navigate('violations')}
            />
            <CompactKpiCard
              icon={<Clock className="w-5 h-5 text-[#D97706]" />}
              iconBg="bg-[#FEF3C7]"
              value={pendingVerify}
              label="Chờ xác minh"
              onClick={() => navigate('verification')}
            />
            <CompactKpiCard
              icon={<AlertTriangle className="w-5 h-5 text-[#EF4444]" />}
              iconBg="bg-[#FEE2E2]"
              value={severeAlerts}
              label="Cảnh báo nghiêm trọng"
              onClick={() => navigate('alerts')}
            />
            <CompactKpiCard
              icon={<Sprout className="w-5 h-5 text-[#16A34A]" />}
              iconBg="bg-[#DCFCE7]"
              value={scopedPositive.length}
              label="Hành vi tích cực"
              trend="+18,2%"
              trendTone="green"
              trendDir="up"
              onClick={() => navigate('positive')}
            />
          </div>

          {/* Charts Row 1: Daily Trend (7 cols) + Level Distribution Donut (5 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Xu hướng sự việc theo ngày */}
            <div className="eb-card p-5 lg:col-span-7 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="text-[15px] font-extrabold text-[#172B4D] font-display">
                  Xu hướng sự việc theo ngày
                </h2>
                <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#2563EB]" />
                    Sự việc tháng này
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#93C5FD]" />
                    Hành vi tích cực
                  </span>
                </div>
              </div>

              <div className="h-[205px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailyTrendData} margin={{ top: 10, right: 10, left: -22, bottom: 0 }}>
                    <defs>
                      <linearGradient id="refBlueGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.32} />
                        <stop offset="100%" stopColor="#3B82F6" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="refSkyGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#93C5FD" stopOpacity={0.22} />
                        <stop offset="100%" stopColor="#93C5FD" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<ChartTooltipCard />} />
                    <Area
                      type="monotone"
                      dataKey="thangTruoc"
                      name="Hành vi tích cực"
                      stroke="#93C5FD"
                      fill="url(#refSkyGrad)"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="thangNay"
                      name="Sự việc tháng này"
                      stroke="#2563EB"
                      fill="url(#refBlueGrad)"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: '#2563EB', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                      activeDot={{ r: 5, fill: '#2563EB', stroke: '#FFFFFF', strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Sự việc theo cấp độ */}
            <div className="eb-card p-5 lg:col-span-5 flex flex-col justify-between">
              <h2 className="text-[15px] font-extrabold text-[#172B4D] font-display mb-2">
                Sự việc theo cấp độ
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3 flex-1">
                <div className="relative h-[185px] sm:col-span-5">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={
                          totalLevelIncidents > 0
                            ? levelData
                            : [{ name: 'Chưa có sự việc', value: 1 }]
                        }
                        dataKey="value"
                        nameKey="name"
                        innerRadius={48}
                        outerRadius={72}
                        paddingAngle={totalLevelIncidents > 0 ? 2 : 0}
                        strokeWidth={0}
                      >
                        {totalLevelIncidents > 0 ? (
                          levelData.map((_, idx) => (
                            <Cell key={idx} fill={DONUT_COLORS[idx]} />
                          ))
                        ) : (
                          <Cell fill="#E2E8F0" />
                        )}
                      </Pie>
                      {totalLevelIncidents > 0 && <Tooltip content={<ChartTooltipCard unit=" sự việc" />} />}
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-2xl font-extrabold text-[#172B4D] tabular-nums leading-none font-display">
                      {totalLevelIncidents}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 mt-1">Sự việc</span>
                  </div>
                </div>

                <div className="sm:col-span-7 space-y-2.5">
                  {levelData.map((d, idx) => {
                    const pct =
                      totalLevelIncidents > 0
                        ? Math.round((d.value / totalLevelIncidents) * 100)
                        : 0;
                    return (
                      <div
                        key={d.name}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="flex items-center gap-2 text-[#172B4D] font-medium truncate">
                          <span
                            className="w-3 h-3 rounded-sm shrink-0"
                            style={{ backgroundColor: DONUT_COLORS[idx] }}
                          />
                          <span className="truncate">{d.name}</span>
                        </span>
                        <span className="font-extrabold text-[#172B4D] tabular-nums shrink-0">
                          {pct}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Charts Row 2: Behavior Group Progress Bars (6 cols) + Green Score Trend (6 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Sự việc theo nhóm hành vi */}
            <div className="eb-card p-5 lg:col-span-6">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="text-[15px] font-extrabold text-[#172B4D] font-display">
                  Sự việc theo nhóm hành vi
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('violation-codes')}
                  className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                >
                  Danh mục mã
                </button>
              </div>

              {groupData.length === 0 ? (
                <EmptyState
                  title="Chưa có dữ liệu nhóm hành vi"
                  description="Số liệu theo nhóm hành vi sẽ hiển thị tại đây khi có bản ghi."
                />
              ) : (
                <div className="space-y-3.5">
                  {groupData.map((g, idx) => (
                    <div key={g.name} className="grid grid-cols-12 items-center gap-3">
                      <div className="col-span-5 flex items-center gap-2.5 min-w-0">
                        <span className="shrink-0 opacity-85">
                          {groupIcons[idx % groupIcons.length]}
                        </span>
                        <span className="text-xs font-semibold text-[#172B4D] truncate">
                          {g.name}
                        </span>
                      </div>
                      <div className="col-span-7 flex items-center gap-2.5">
                        <div className="flex-1 h-3 rounded-full bg-slate-100/90 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#60A5FA] transition-all duration-300"
                            style={{ width: `${g.pct}%` }}
                          />
                        </div>
                        <span className="w-7 text-right text-xs font-extrabold text-[#172B4D] tabular-nums shrink-0">
                          {g.value}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Xu hướng điểm hành vi (trung bình toàn khối) */}
            <div className="eb-card p-5 lg:col-span-6 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="text-[15px] font-extrabold text-[#172B4D] font-display">
                  Xu hướng điểm hành vi{' '}
                  <span className="text-xs font-medium text-slate-500">(trung bình toàn khối)</span>
                </h2>
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#DCFCE7] text-[#15803D] text-xs font-bold tabular-nums">
                  TB hiện tại: {String(avgCurrentScore).replace('.', ',')} điểm
                </span>
              </div>

              <div className="h-[188px] w-full mt-auto">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={scoreTrendData}
                    margin={{ top: 10, right: 12, left: -20, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="refGreenGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#22C55E" stopOpacity={0.34} />
                        <stop offset="100%" stopColor="#22C55E" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={false} />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[60, 100]}
                      ticks={[60, 70, 80, 90, 100]}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<ChartTooltipCard unit=" điểm" />} />
                    <Area
                      type="monotone"
                      dataKey="diemTB"
                      name="Điểm TB"
                      stroke="#16A34A"
                      fill="url(#refGreenGrad)"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: '#16A34A', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                      activeDot={{ r: 5, fill: '#16A34A', stroke: '#FFFFFF', strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT 3 COLUMNS: Cảnh báo nổi bật + Học sinh có tiến bộ */}
        <div className="xl:col-span-3 space-y-4">
          {/* Cảnh báo nổi bật */}
          <div className="rounded-2xl bg-gradient-to-b from-[#FFF1F2] via-[#FFF8F8] to-white border border-red-100/90 shadow-[0_2px_12px_rgba(239,68,68,0.06)] p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#EF4444] shrink-0" />
                <h2 className="text-[14.5px] font-extrabold text-[#DC2626] font-display">
                  Cảnh báo nổi bật
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('alerts')}
                className="inline-flex items-center gap-0.5 text-xs font-bold text-[#2563EB] hover:underline cursor-pointer whitespace-nowrap"
              >
                Xem tất cả
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {scopedAlerts.length === 0 ? (
              <div className="bg-white rounded-xl p-4 text-center text-xs text-slate-500 border border-red-100/60">
                Không có cảnh báo mở trong phạm vi hiện tại.
              </div>
            ) : (
              <div className="space-y-2.5">
                {scopedAlerts.slice(0, 3).map((al) => (
                  <button
                    key={al.id}
                    type="button"
                    onClick={() => navigate('student-profile', { studentId: al.studentId })}
                    className="w-full text-left bg-white hover:bg-red-50/40 border border-slate-100 hover:border-red-200/80 rounded-xl p-3 shadow-[0_1px_4px_rgba(15,38,78,0.04)] transition-all flex items-center justify-between gap-2.5 cursor-pointer group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar name={al.studentName} size="md" />
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#172B4D] truncate">
                          {al.studentName}{' '}
                          <span className="font-semibold text-slate-500">– {al.className}</span>
                        </p>
                        <p
                          className={`text-[11.5px] mt-0.5 line-clamp-1 ${
                            al.severity === 'CRITICAL' || al.severity === 'HIGH'
                              ? 'font-bold text-[#EF4444]'
                              : 'font-medium text-slate-600'
                          }`}
                        >
                          {al.reason}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#EF4444] shrink-0 transition-colors" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Học sinh có tiến bộ */}
          <div className="rounded-2xl bg-gradient-to-b from-[#ECFDF5] via-[#F7FEF9] to-white border border-emerald-100/90 shadow-[0_2px_12px_rgba(22,163,74,0.06)] p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-[#16A34A] shrink-0" />
                <h2 className="text-[14.5px] font-extrabold text-[#15803D] font-display">
                  Học sinh có tiến bộ
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('positive')}
                className="inline-flex items-center gap-0.5 text-xs font-bold text-[#2563EB] hover:underline cursor-pointer whitespace-nowrap"
              >
                Xem tất cả
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {improvingStudents.length === 0 ? (
              <div className="bg-white rounded-xl p-4 text-center text-xs text-slate-500 border border-emerald-100/60">
                Chưa có dữ liệu tiến bộ tháng này.
              </div>
            ) : (
              <div className="space-y-2.5">
                {improvingStudents.map((item) => {
                  const highlightText =
                    item.delta > 0
                      ? `+${item.delta} điểm so với tháng trước`
                      : item.posCount > 0
                        ? `${item.posCount} hành vi tích cực được khen ngợi`
                        : item.hasDoneCommitment
                          ? 'Hoàn thành cam kết, chuyển biến tích cực'
                          : 'Duy trì nề nếp tốt, không tái phạm';
                  return (
                    <button
                      key={item.student.id}
                      type="button"
                      onClick={() => navigate('student-profile', { studentId: item.student.id })}
                      className="w-full text-left bg-white hover:bg-emerald-50/40 border border-slate-100 hover:border-emerald-200/80 rounded-xl p-3 shadow-[0_1px_4px_rgba(15,38,78,0.04)] transition-all flex items-center justify-between gap-2.5 cursor-pointer group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={item.student.fullName} size="md" />
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-[#172B4D] truncate">
                            {item.student.fullName}{' '}
                            <span className="font-semibold text-slate-500">
                              – {item.student.className}
                            </span>
                          </p>
                          <p className="text-[11.5px] mt-0.5 line-clamp-1 font-semibold text-[#16A34A]">
                            {highlightText}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#16A34A] shrink-0 transition-colors" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. Bottom Full-Width Row: Latest Incidents Table (8 cols) + Students Needing Support (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Sự việc mới nhất */}
        <div className="eb-card xl:col-span-8 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
              <h2 className="text-[15px] font-extrabold text-[#172B4D] font-display">
                Sự việc mới nhất
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('violations')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline cursor-pointer"
            >
              Xem tất cả
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {scopedViolations.length === 0 ? (
            <EmptyState
              title="Chưa có sự việc nào"
              description="Các sự việc hành vi mới ghi nhận sẽ xuất hiện ngay tại bảng này."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11.5px] font-semibold text-slate-500 bg-[#F8FAFD]">
                    <th className="py-2.5 px-4">Thời gian</th>
                    <th className="py-2.5 px-3">Học sinh</th>
                    <th className="py-2.5 px-3">Lớp</th>
                    <th className="py-2.5 px-3">Mã lỗi</th>
                    <th className="py-2.5 px-3">Nội dung</th>
                    <th className="py-2.5 px-3">Cấp độ</th>
                    <th className="py-2.5 px-4">Trạng thái</th>
                    <th className="py-2.5 px-3 w-10" aria-label="Thao tác" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-[13px]">
                  {scopedViolations.slice(0, 5).map((v) => {
                    const st = getStatusPill(v.status);
                    return (
                      <tr
                        key={v.id}
                        onClick={() => setSelectedViolationId(v.id)}
                        className="hover:bg-[#EAF2FF]/40 transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-4 whitespace-nowrap tabular-nums">
                          <div className="font-bold text-[#172B4D]">
                            {new Date(v.occurredAt).toLocaleTimeString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {new Date(v.occurredAt).toLocaleDateString('vi-VN', {
                              day: '2-digit',
                              month: '2-digit',
                            })}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={v.studentName} size="sm" />
                            <span className="font-bold text-[#172B4D]">{v.studentName}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap font-medium text-slate-600">
                          {v.className}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap font-mono text-xs font-bold text-[#172B4D]">
                          {v.violationCode}
                        </td>
                        <td className="py-3 px-3 max-w-[210px]">
                          <p className="truncate text-slate-700 font-medium">{v.violationNameVi}</p>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11.5px] font-bold ${getLevelPillCls(v.level)}`}
                          >
                            Cấp {v.level}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11.5px] font-bold ${st.cls}`}
                          >
                            {st.label}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-400">
                          <MoreHorizontal className="w-4 h-4" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Học sinh cần quan tâm */}
        <div className="eb-card xl:col-span-4 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#2563EB]" />
              <h2 className="text-[15px] font-extrabold text-[#172B4D] font-display">
                Học sinh cần quan tâm
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('students')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline cursor-pointer"
            >
              Xem tất cả
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {studentsNeedingSupport.length === 0 ? (
            <EmptyState
              title="Tất cả học sinh đều ổn định"
              description="Chưa có học sinh nào nằm trong nhóm cần quan tâm đặc biệt tháng này."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {studentsNeedingSupport.slice(0, 4).map((m) => {
                const isSevere = m.currentScore < 70 || m.openAlertsCount > 0;
                return (
                  <button
                    key={m.student.id}
                    type="button"
                    onClick={() => navigate('student-profile', { studentId: m.student.id })}
                    className="w-full text-left px-5 py-3.5 hover:bg-[#EAF2FF]/35 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={m.student.fullName} size="md" />
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-extrabold text-[#172B4D] truncate">
                          {m.student.fullName}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                          {m.student.className} ·{' '}
                          <span className="font-bold text-[#172B4D]">{m.currentScore} điểm</span>
                        </p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold shrink-0 ${
                        isSevere
                          ? 'bg-red-50 text-[#EF4444]'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      {isSevere ? 'Cảnh báo' : 'Theo dõi'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
