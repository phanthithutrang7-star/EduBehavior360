import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  FileCheck2,
  HeartHandshake,
  Phone,
  Plus,
  Sparkles,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { getScoreTier } from '../types';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  LevelLabel,
  ProgressBar,
  ViolationStatusText,
} from '../components/ui/Primitives';

type ProfileTab =
  | 'overview'
  | 'history'
  | 'score'
  | 'commitments'
  | 'support'
  | 'positive'
  | 'notifications';

type TimelineKind = 'ALL' | 'POSITIVE' | 'VIOLATION' | 'SUPPORT';

const ScoreRing: React.FC<{ score: number; tone: 'success' | 'info' | 'warning' | 'danger' }> = ({
  score,
  tone,
}) => {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);
  const strokeMap = {
    success: '#16A34A',
    info: '#3B82F6',
    warning: '#F59E0B',
    danger: '#EF4444',
  };

  return (
    <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 92 92" aria-hidden="true">
        <circle
          cx="46"
          cy="46"
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="7"
        />
        <circle
          cx="46"
          cy="46"
          r={radius}
          fill="none"
          stroke={strokeMap[tone]}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-2xl font-extrabold text-[#172B4D] tabular-nums leading-none font-display">
          {clamped}
        </span>
        <span className="text-[10px] font-semibold text-slate-400 mt-0.5">/ 100 điểm</span>
      </div>
    </div>
  );
};

export const StudentProfilePage: React.FC = () => {
  const {
    selectedStudentId,
    visibleStudents,
    studentMetricsMap,
    visibleViolations,
    visibleCommitments,
    visibleInterventions,
    visiblePositive,
    visibleNotifications,
    scoreAdjustments,
    settings,
    activeUser,
    navigate,
    setQuickEntryOpen,
    setSelectedViolationId,
  } = useApp();

  const [tab, setTab] = useState<ProfileTab>('overview');
  const [timelineFilter, setTimelineFilter] = useState<TimelineKind>('ALL');

  const student =
    visibleStudents.find((s) => s.id === selectedStudentId) ?? visibleStudents[0];

  if (!student) {
    return (
      <Card>
        <EmptyState
          title="Chưa chọn học sinh"
          description="Vui lòng chọn một học sinh từ danh sách để xem hồ sơ phát triển hành vi 360°."
          action={<Button onClick={() => navigate('students')}>Về danh sách học sinh</Button>}
        />
      </Card>
    );
  }

  const metrics = studentMetricsMap[student.id];
  const score = metrics?.currentScore ?? 100;
  const scoreDelta = score - student.previousMonthScore;
  const tier = getScoreTier(score, settings);

  const stuViolations = visibleViolations.filter((v) => v.studentId === student.id);
  const stuCommitments = visibleCommitments.filter((c) => c.studentId === student.id);
  const stuInterventions = visibleInterventions.filter((i) => i.studentId === student.id);
  const stuPositive = visiblePositive.filter((p) => p.studentId === student.id);
  const stuNotifications = visibleNotifications.filter((n) => n.studentId === student.id);
  const stuAdjustments = scoreAdjustments.filter((a) => a.studentId === student.id);

  const avgSupportProgress = useMemo(() => {
    if (stuInterventions.length === 0) return 0;
    return Math.round(
      stuInterventions.reduce((acc, item) => acc + item.progress, 0) / stuInterventions.length,
    );
  }, [stuInterventions]);

  const scoreChartData = useMemo(() => {
    const hist = student.monthlyHistory ?? [
      { month: '09/2026', score: Math.min(100, student.previousMonthScore + 4) },
      { month: '10/2026', score: student.previousMonthScore },
    ];
    return [...hist, { month: 'Tháng này', score }];
  }, [student, score]);

  const timelineItems = useMemo(() => {
    const items: {
      id: string;
      at: string;
      bucket: Exclude<TimelineKind, 'ALL'>;
      kind: string;
      title: string;
      detail: string;
      violationId?: string;
    }[] = [];

    stuPositive.forEach((p) =>
      items.push({
        id: `pos-${p.id}`,
        at: p.occurredAt,
        bucket: 'POSITIVE',
        kind: 'Hành vi tích cực',
        title: p.category,
        detail: `${p.content} · Ghi nhận bởi ${p.recorderName}`,
      }),
    );

    stuViolations.forEach((v) =>
      items.push({
        id: `vio-${v.id}`,
        at: v.occurredAt,
        bucket: 'VIOLATION',
        kind: 'Sự việc hành vi',
        title: `${v.violationCode} · ${v.violationNameVi}`,
        detail: `${v.location} · ${v.reporterName} · ${
          v.status === 'CANCELLED' ? 'Đã hủy' : `-${v.pointsDeducted} điểm`
        }`,
        violationId: v.id,
      }),
    );

    stuInterventions.forEach((i) =>
      items.push({
        id: `int-${i.id}`,
        at: i.startDate,
        bucket: 'SUPPORT',
        kind:
          i.category === 'REMINDER'
            ? 'Nhắc nhở đồng hành'
            : i.category === 'PARENT_MEETING'
              ? 'Trao đổi phụ huynh'
              : 'Kế hoạch hỗ trợ',
        title: i.title,
        detail: `Tiến độ ${i.progress}% · Phụ trách: ${i.ownerName}`,
      }),
    );

    stuCommitments.forEach((c) =>
      items.push({
        id: `com-${c.id}`,
        at: c.createdDate,
        bucket: 'SUPPORT',
        kind: 'Cam kết rèn luyện',
        title: c.content.slice(0, 96),
        detail: `Hạn ${c.dueDate} · ${
          c.parentConfirmed ? 'Phụ huynh đã xác nhận' : 'Đang chờ phụ huynh xác nhận'
        }`,
      }),
    );

    return items.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [stuViolations, stuPositive, stuInterventions, stuCommitments]);

  const filteredTimeline = useMemo(
    () =>
      timelineFilter === 'ALL'
        ? timelineItems
        : timelineItems.filter((it) => it.bucket === timelineFilter),
    [timelineItems, timelineFilter],
  );

  const tabs: { id: ProfileTab; label: string; count?: number }[] = [
    { id: 'overview', label: 'Tổng quan' },
    { id: 'history', label: 'Lịch sử hành vi', count: timelineItems.length },
    { id: 'score', label: 'Điểm' },
    { id: 'commitments', label: 'Cam kết', count: stuCommitments.length },
    { id: 'support', label: 'Hỗ trợ', count: stuInterventions.length },
    { id: 'positive', label: 'Hành vi tích cực', count: stuPositive.length },
    { id: 'notifications', label: 'Thông báo', count: stuNotifications.length },
  ];

  const toneText = {
    success: 'text-[#16A34A]',
    info: 'text-[#3B82F6]',
    warning: 'text-amber-700',
    danger: 'text-[#EF4444]',
  }[tier.tone];

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb Back Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(activeUser?.role === 'PARENT' ? 'parent-portal' : 'students')}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600 hover:text-[#172B4D] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {activeUser?.role === 'PARENT' ? 'Về Cổng Phụ huynh' : 'Về danh sách học sinh'}
        </button>

        <span className="text-xs text-slate-400 hidden sm:inline">
          Hồ sơ phát triển toàn diện · Tập trung khích lệ, hỗ trợ và đồng hành
        </span>
      </div>

      {/* Hero Profile Header Card */}
      <Card padding="none" className="overflow-hidden">
        <div className="bg-gradient-to-r from-[#D9EAFF] via-[#EDF5FF] to-[#DCEBFF] px-5 sm:px-7 py-6 border-b border-blue-100/80">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            {/* Student Identity */}
            <div className="flex items-start sm:items-center gap-4 sm:gap-5 min-w-0">
              <Avatar name={student.fullName} size="xl" />
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#172B4D] tracking-tight font-display">
                    {student.fullName}
                  </h1>
                  <span className={`text-xs font-bold ${toneText}`}>· {tier.label}</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-slate-600">
                  <span className="font-mono font-semibold text-[#172B4D]">
                    {student.studentCode}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-semibold text-[#172B4D]">Lớp {student.className}</span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span>{student.grade}</span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span>GVCN: {student.homeroomTeacherName || 'Chưa phân công'}</span>
                </div>
                <p className="text-xs text-slate-500 max-w-xl leading-relaxed">
                  {metrics?.needsAttention
                    ? `Đề xuất đồng hành: ${metrics.attentionReason}. Khuyến khích trao đổi nhẹ nhàng cùng em và gia đình.`
                    : 'Học sinh đang duy trì nề nếp tích cực và tinh thần hợp tác tốt trong tháng này.'}
                </p>
              </div>
            </div>

            {/* Score Gauge + Actions */}
            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-5 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-200/60">
              <div className="flex items-center gap-3.5">
                <ScoreRing score={score} tone={tier.tone} />
                <div className="text-xs space-y-1">
                  <p className="font-bold text-[#172B4D]">Điểm hành vi tháng</p>
                  <p
                    className={`font-semibold tabular-nums ${
                      scoreDelta >= 0 ? 'text-[#16A34A]' : 'text-amber-700'
                    }`}
                  >
                    {scoreDelta >= 0 ? `+${scoreDelta}` : scoreDelta} điểm vs tháng trước
                  </p>
                  <p className="text-slate-400">Khởi đầu: {settings.monthlyBaseScore} điểm</p>
                </div>
              </div>

              {activeUser?.role !== 'PARENT' && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => navigate('ai-assistant', { studentId: student.id })}
                  >
                    <Sparkles className="w-4 h-4 text-[#3B82F6]" />
                    Gợi ý AI
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => navigate('positive', { studentId: student.id })}
                  >
                    <Award className="w-4 h-4 text-[#16A34A]" />
                    Ghi nhận tích cực
                  </Button>
                  <Button size="sm" variant="brand" onClick={() => setQuickEntryOpen(true)}>
                    <Plus className="w-4 h-4" />
                    Ghi nhận hành vi
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 4 Clean Integrated KPI Strips inside Profile Header */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-100 bg-white">
          <div className="px-5 sm:px-6 py-4">
            <p className="text-xs font-medium text-slate-500">Điểm tháng trước</p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-xl font-extrabold text-[#172B4D] tabular-nums font-display">
                {student.previousMonthScore}
              </span>
              <span className="text-xs text-slate-400">/ 100 điểm</span>
            </div>
          </div>

          <div className="px-5 sm:px-6 py-4">
            <p className="text-xs font-medium text-slate-500">Hành vi tích cực</p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-xl font-extrabold text-[#16A34A] tabular-nums font-display">
                {stuPositive.length}
              </span>
              <span className="text-xs text-slate-500">lần ghi nhận điểm sáng</span>
            </div>
          </div>

          <div className="px-5 sm:px-6 py-4">
            <p className="text-xs font-medium text-slate-500">Sự việc cần lưu ý</p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-xl font-extrabold text-[#172B4D] tabular-nums font-display">
                {metrics?.violationCountMonth ?? 0}
              </span>
              <span className="text-xs text-slate-500">
                {(metrics?.repeatCountMonth ?? 0) > 0
                  ? `Tái phạm ${metrics?.repeatCountMonth} lần`
                  : 'Không có tái phạm'}
              </span>
            </div>
          </div>

          <div className="px-5 sm:px-6 py-4">
            <p className="text-xs font-medium text-slate-500">Đồng hành & Cam kết</p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-xl font-extrabold text-[#3B82F6] tabular-nums font-display">
                {stuInterventions.length + stuCommitments.length}
              </span>
              <span className="text-xs text-slate-500">
                {stuInterventions.length > 0
                  ? `Tiến độ hỗ trợ TB ${avgSupportProgress}%`
                  : 'Đang theo dõi định kỳ'}
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* 7-Tab Navigation Bar */}
      <div className="bg-white border border-slate-200/85 rounded-2xl p-1.5 shadow-[0_1px_2px_rgba(23,43,77,0.03)] overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-[13px] font-semibold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                  active
                    ? 'bg-[#172B4D] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-[#F6F8FC] hover:text-[#172B4D]'
                }`}
              >
                <span>{t.label}</span>
                {t.count !== undefined && (
                  <span
                    className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded-md font-bold ${
                      active ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: TỔNG QUAN */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left 7 Cols: Progress Chart + Unified Recent Timeline */}
          <div className="xl:col-span-7 space-y-5">
            {/* Progress Chart */}
            <Card>
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-base font-bold text-[#172B4D] font-display">
                    Biểu đồ tiến bộ theo tháng
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Theo dõi hành trình rèn luyện và cải thiện điểm hành vi của {student.fullName}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#16A34A] tabular-nums">
                  <TrendingUp className="w-3.5 h-3.5" />
                  Mục tiêu ≥ 85đ
                </span>
              </div>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={scoreChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="stuProgressGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.22} />
                        <stop offset="100%" stopColor="#3B82F6" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 12, fill: '#475569' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[50, 100]}
                      tick={{ fontSize: 11.5, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        return (
                          <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-lg text-xs">
                            <p className="font-bold text-[#172B4D]">{label}</p>
                            <p className="text-[#3B82F6] font-bold tabular-nums mt-0.5">
                              {payload[0].value} / 100 điểm
                            </p>
                          </div>
                        );
                      }}
                    />
                    <ReferenceLine y={85} stroke="#16A34A" strokeDasharray="4 4" strokeOpacity={0.65} />
                    <Area
                      type="monotone"
                      dataKey="score"
                      name="Điểm hành vi"
                      stroke="#3B82F6"
                      fill="url(#stuProgressGrad)"
                      strokeWidth={2.5}
                      activeDot={{ r: 4.5, fill: '#3B82F6', stroke: '#fff', strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Recent Unified Growth Timeline */}
            <Card>
              <div className="flex items-center justify-between gap-3 mb-5">
                <div>
                  <h2 className="text-base font-bold text-[#172B4D] font-display">
                    Dòng thời gian hành vi & đồng hành gần đây
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Tổng hợp điểm sáng tích cực, hỗ trợ của giáo viên và các ghi nhận cần lưu ý
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('history')}
                  className="text-xs font-semibold text-[#3B82F6] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Xem toàn bộ
                </button>
              </div>

              {timelineItems.length === 0 ? (
                <EmptyState
                  title="Chưa có hoạt động nào được ghi nhận"
                  description="Mọi hành vi tích cực, trao đổi hỗ trợ và sự việc sẽ hiển thị trực quan theo dòng thời gian."
                />
              ) : (
                <div className="relative pl-6 space-y-5 before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
                  {timelineItems.slice(0, 6).map((item) => {
                    const dotColor =
                      item.bucket === 'POSITIVE'
                        ? 'bg-[#16A34A]'
                        : item.bucket === 'SUPPORT'
                          ? 'bg-[#3B82F6]'
                          : 'bg-[#F59E0B]';
                    const kindColor =
                      item.bucket === 'POSITIVE'
                        ? 'text-[#16A34A]'
                        : item.bucket === 'SUPPORT'
                          ? 'text-[#3B82F6]'
                          : 'text-amber-700';

                    return (
                      <div key={item.id} className="relative">
                        <span
                          className={`absolute -left-6 top-1 w-[11px] h-[11px] rounded-full ${dotColor} ring-4 ring-white`}
                        />
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs">
                              <span className={`font-bold ${kindColor}`}>{item.kind}</span>
                              <span className="text-slate-300" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-slate-400 tabular-nums">
                                {new Date(item.at).toLocaleDateString('vi-VN')}
                              </span>
                            </div>
                            {item.violationId ? (
                              <button
                                type="button"
                                onClick={() => setSelectedViolationId(item.violationId!)}
                                className="text-left text-sm font-bold text-[#172B4D] hover:text-[#3B82F6] transition-colors mt-0.5 cursor-pointer"
                              >
                                {item.title}
                              </button>
                            ) : (
                              <p className="text-sm font-bold text-[#172B4D] mt-0.5">{item.title}</p>
                            )}
                            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                              {item.detail}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

          {/* Right 5 Cols: Supportive Guidance & Strengths */}
          <div className="xl:col-span-5 space-y-5">
            {/* Support & Coordination Info Card */}
            <Card>
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="text-base font-bold text-[#172B4D] font-display">
                  Thông tin hỗ trợ & đồng hành
                </h2>
                <HeartHandshake className="w-4 h-4 text-[#3B82F6]" />
              </div>

              <div className="space-y-3 text-sm pb-4 border-b border-slate-100">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500 flex items-center gap-2">
                    <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                    GVCN đồng hành
                  </span>
                  <span className="text-xs font-bold text-[#172B4D]">
                    {student.homeroomTeacherName || 'Chưa phân công'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500 flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    Phụ huynh liên hệ
                  </span>
                  <span className="text-xs font-semibold text-[#172B4D]">
                    {student.parentName || 'Phụ huynh lớp ' + student.className}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500 flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    Gợi ý hướng hỗ trợ
                  </span>
                  <span className={`text-xs font-bold ${toneText}`}>{tier.label}</span>
                </div>
              </div>

              {/* Active Support Plans preview */}
              <div className="pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#172B4D]">
                    Kế hoạch hỗ trợ đang triển khai ({stuInterventions.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setTab('support')}
                    className="text-xs font-semibold text-[#3B82F6] hover:underline cursor-pointer"
                  >
                    Chi tiết
                  </button>
                </div>

                {stuInterventions.length === 0 ? (
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Hiện chưa cần kế hoạch can thiệp chuyên sâu. Tiếp tục duy trì khích lệ định kỳ.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {stuInterventions.slice(0, 2).map((it) => (
                      <div key={it.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-semibold text-[#172B4D] truncate">{it.title}</span>
                          <span className="font-bold text-[#3B82F6] tabular-nums shrink-0">
                            {it.progress}%
                          </span>
                        </div>
                        <ProgressBar
                          value={it.progress}
                          tone={it.progress >= 80 ? 'success' : 'blue'}
                          height="sm"
                        />
                        <p className="text-[11px] text-slate-500 truncate">
                          Mục tiêu: {it.goal}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {activeUser?.role !== 'PARENT' && (
                  <div className="pt-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="w-full"
                      onClick={() => navigate('interventions')}
                    >
                      Quản lý nhắc nhở & kế hoạch hỗ trợ
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            </Card>

            {/* Positive Strengths Card */}
            <Card>
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-base font-bold text-[#172B4D] font-display">
                    Điểm sáng & hành vi tích cực
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Ghi nhận những nỗ lực đáng khích lệ của học sinh
                  </p>
                </div>
                <Award className="w-4 h-4 text-[#16A34A] shrink-0" />
              </div>

              {stuPositive.length === 0 ? (
                <div className="text-center py-5 space-y-3">
                  <p className="text-xs text-slate-500">
                    Hãy ghi nhận những tiến bộ nhỏ hằng ngày để tiếp thêm động lực cho em.
                  </p>
                  {activeUser?.role !== 'PARENT' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => navigate('positive', { studentId: student.id })}
                    >
                      <Award className="w-3.5 h-3.5 text-[#16A34A]" />
                      Ghi nhận điểm sáng đầu tiên
                    </Button>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {stuPositive.slice(0, 3).map((p) => (
                    <div key={p.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#16A34A]">{p.category}</span>
                        <span className="text-slate-400 tabular-nums">
                          {new Date(p.occurredAt).toLocaleDateString('vi-VN')}
                        </span>
                      </div>
                      <p className="text-sm text-[#172B4D] leading-snug">{p.content}</p>
                      <p className="text-[11px] text-slate-400">Ghi nhận bởi {p.recorderName}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: LỊCH SỬ HÀNH VI (FULL TIMELINE) */}
      {tab === 'history' && (
        <Card>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-base font-bold text-[#172B4D] font-display">
                Lịch sử hành vi & đồng hành toàn diện
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Nhấp vào các sự việc hành vi để mở chi tiết, xác minh hoặc xem phản hồi phụ huynh
              </p>
            </div>
            <div className="flex items-center gap-1 bg-[#F6F8FC] border border-slate-200/80 p-1 rounded-xl overflow-x-auto">
              {[
                { id: 'ALL', label: 'Tất cả' },
                { id: 'POSITIVE', label: 'Tích cực' },
                { id: 'VIOLATION', label: 'Sự việc' },
                { id: 'SUPPORT', label: 'Hỗ trợ & Cam kết' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTimelineFilter(f.id as TimelineKind)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    timelineFilter === f.id
                      ? 'bg-white text-[#172B4D] shadow-xs'
                      : 'text-slate-500 hover:text-[#172B4D]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredTimeline.length === 0 ? (
            <EmptyState
              title="Chưa có dữ liệu trong mục lọc này"
              description="Thử chuyển sang bộ lọc Tất cả để xem toàn bộ quá trình rèn luyện của học sinh."
            />
          ) : (
            <div className="relative pl-6 space-y-6 before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
              {filteredTimeline.map((item) => {
                const dotColor =
                  item.bucket === 'POSITIVE'
                    ? 'bg-[#16A34A]'
                    : item.bucket === 'SUPPORT'
                      ? 'bg-[#3B82F6]'
                      : 'bg-[#F59E0B]';
                const kindColor =
                  item.bucket === 'POSITIVE'
                    ? 'text-[#16A34A]'
                    : item.bucket === 'SUPPORT'
                      ? 'text-[#3B82F6]'
                      : 'text-amber-700';

                return (
                  <div key={item.id} className="relative pb-5 border-b border-slate-100 last:border-0 last:pb-0">
                    <span
                      className={`absolute -left-6 top-1 w-[11px] h-[11px] rounded-full ${dotColor} ring-4 ring-white`}
                    />
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                      <span className={`font-bold ${kindColor}`}>{item.kind}</span>
                      <span className="text-slate-400 tabular-nums">
                        {new Date(item.at).toLocaleString('vi-VN')}
                      </span>
                    </div>
                    {item.violationId ? (
                      <button
                        type="button"
                        onClick={() => setSelectedViolationId(item.violationId!)}
                        className="text-left text-sm font-bold text-[#172B4D] hover:text-[#3B82F6] transition-colors mt-1 cursor-pointer"
                      >
                        {item.title}
                      </button>
                    ) : (
                      <p className="text-sm font-bold text-[#172B4D] mt-1">{item.title}</p>
                    )}
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.detail}</p>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* TAB 3: ĐIỂM */}
      {tab === 'score' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-7">
            <h2 className="text-base font-bold text-[#172B4D] font-display mb-1">
              Biểu đồ điểm hành vi theo tháng
            </h2>
            <p className="text-xs text-slate-500 mb-5">
              Điểm được làm mới vào đầu mỗi tháng nhưng giữ nguyên toàn bộ lịch sử tiến bộ
            </p>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={scoreChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="scoreTabGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="#3B82F6" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#172B4D' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <ReferenceLine y={85} stroke="#16A34A" strokeDasharray="4 4" strokeOpacity={0.65} />
                  <Area
                    type="monotone"
                    dataKey="score"
                    name="Điểm tháng"
                    stroke="#3B82F6"
                    fill="url(#scoreTabGrad)"
                    strokeWidth={2.5}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="lg:col-span-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#172B4D] font-display">
                Công thức tính điểm minh bạch
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Điểm tháng = Khởi đầu − Điểm trừ đã xác minh + Điều chỉnh
              </p>
            </div>
            <div className="divide-y divide-slate-100 text-sm">
              <div className="flex justify-between py-3">
                <span className="text-slate-500">Điểm khởi đầu tháng</span>
                <span className="font-bold text-[#172B4D] tabular-nums">
                  {settings.monthlyBaseScore} điểm
                </span>
              </div>
              <div className="flex justify-between py-3">
                <span className="text-slate-500">Tổng điểm trừ trong tháng</span>
                <span className="font-bold text-[#EF4444] tabular-nums">
                  -{metrics?.deductedThisMonth ?? 0} điểm
                </span>
              </div>
              <div className="flex justify-between py-3">
                <span className="text-slate-500">Điều chỉnh giáo dục có lý do</span>
                <span className="font-bold text-[#16A34A] tabular-nums">
                  {(metrics?.adjustedThisMonth ?? 0) >= 0 ? '+' : ''}
                  {metrics?.adjustedThisMonth ?? 0} điểm
                </span>
              </div>
              <div className="flex justify-between py-3.5 text-base font-extrabold text-[#172B4D]">
                <span>Điểm hiện tại</span>
                <span className="tabular-nums">{score} / 100</span>
              </div>
            </div>

            {stuAdjustments.length > 0 && (
              <div className="pt-2 space-y-2 border-t border-slate-100">
                <p className="text-xs font-bold text-[#172B4D]">Lịch sử điều chỉnh điểm</p>
                {stuAdjustments.map((a) => (
                  <div
                    key={a.id}
                    className="text-xs py-2 border-b border-slate-100 last:border-0 flex items-start justify-between gap-3"
                  >
                    <span className="text-slate-600">{a.reason}</span>
                    <span className="font-bold text-[#16A34A] tabular-nums shrink-0">
                      {a.delta > 0 ? `+${a.delta}` : a.delta}đ
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 4: CAM KẾT */}
      {tab === 'commitments' && (
        <Card>
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-bold text-[#172B4D] font-display">
                Cam kết rèn luyện & đồng hành
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Các mục tiêu rèn luyện được học sinh, giáo viên và phụ huynh cùng thống nhất
              </p>
            </div>
            {activeUser?.role !== 'PARENT' && (
              <Button size="sm" variant="secondary" onClick={() => navigate('commitments')}>
                <FileCheck2 className="w-4 h-4" />
                Quản lý cam kết
              </Button>
            )}
          </div>

          {stuCommitments.length === 0 ? (
            <EmptyState
              title="Chưa có bản cam kết nào"
              description="Học sinh chưa có cam kết cần theo dõi trong giai đoạn này."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {stuCommitments.map((c) => (
                <div key={c.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-500 tabular-nums">
                      Lập ngày {c.createdDate} · Mục tiêu hoàn thành {c.dueDate}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-[#3B82F6]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {c.parentConfirmed ? 'Phụ huynh đã xác nhận' : c.status}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#172B4D] leading-snug">{c.content}</p>
                  <p className="text-xs text-slate-500">
                    Thành phần tham gia: {c.participants} · Kết quả: {c.result || 'Đang theo dõi tích cực'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* TAB 5: HỖ TRỢ */}
      {tab === 'support' && (
        <Card>
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-bold text-[#172B4D] font-display">
                Kế hoạch hỗ trợ, nhắc nhở & trao đổi phụ huynh
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Lộ trình đồng hành giúp học sinh xây dựng thói quen học tập và ứng xử tích cực
              </p>
            </div>
            {activeUser?.role !== 'PARENT' && (
              <Button size="sm" variant="secondary" onClick={() => navigate('interventions')}>
                <HeartHandshake className="w-4 h-4" />
                Mở trang hỗ trợ
              </Button>
            )}
          </div>

          {stuInterventions.length === 0 ? (
            <EmptyState
              title="Chưa có kế hoạch hỗ trợ"
              description="Giáo viên chủ nhiệm có thể thiết lập mục tiêu hỗ trợ riêng cho học sinh tại mục Nhắc nhở & Hỗ trợ."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {stuInterventions.map((it) => (
                <div key={it.id} className="py-5 first:pt-0 last:pb-0 space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-bold text-[#172B4D]">{it.title}</span>
                    <span className="text-xs font-extrabold text-[#3B82F6] tabular-nums">
                      {it.progress}% hoàn thành
                    </span>
                  </div>
                  <ProgressBar value={it.progress} tone={it.progress >= 80 ? 'success' : 'blue'} />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-slate-600 pt-1">
                    <p>
                      <strong className="text-[#172B4D]">Mục tiêu:</strong> {it.goal}
                    </p>
                    <p>
                      <strong className="text-[#172B4D]">Biện pháp đồng hành:</strong> {it.actions}
                    </p>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Người phụ trách: {it.ownerName} · Hạn đánh giá: {it.dueDate}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* TAB 6: HÀNH VI TÍCH CỰC */}
      {tab === 'positive' && (
        <Card>
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-bold text-[#172B4D] font-display">
                Hành vi tích cực & điểm sáng phát triển
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Mỗi ghi nhận tích cực đều được chia sẻ tự động tới phụ huynh để cùng động viên em
              </p>
            </div>
            {activeUser?.role !== 'PARENT' && (
              <Button
                size="sm"
                variant="success"
                onClick={() => navigate('positive', { studentId: student.id })}
              >
                <Award className="w-4 h-4" />
                Ghi nhận điểm sáng
              </Button>
            )}
          </div>

          {stuPositive.length === 0 ? (
            <EmptyState
              title="Chưa có ghi nhận tích cực"
              description="Khích lệ sự tiến bộ, tự giác và tinh thần hợp tác của học sinh bằng một lời khen cụ thể."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {stuPositive.map((p) => (
                <div key={p.id} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#16A34A]">{p.category}</span>
                    <span className="text-slate-400 tabular-nums">
                      {new Date(p.occurredAt).toLocaleString('vi-VN')}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#172B4D]">{p.content}</p>
                  <p className="text-xs text-slate-500">
                    Người ghi nhận: {p.recorderName}
                    {p.evidenceNote ? ` · Minh chứng: ${p.evidenceNote}` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* TAB 7: THÔNG BÁO */}
      {tab === 'notifications' && (
        <Card>
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-bold text-[#172B4D] font-display">
                Lịch sử thông báo & trao đổi
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Các thông báo tự động và phản hồi từ phụ huynh liên quan tới {student.fullName}
              </p>
            </div>
            <Bell className="w-4 h-4 text-slate-400" />
          </div>

          {stuNotifications.length === 0 ? (
            <EmptyState
              title="Chưa có thông báo liên quan"
              description="Mọi thông báo gửi tới GVCN và phụ huynh của học sinh sẽ được lưu tại đây."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {stuNotifications.map((n) => (
                <div key={n.id} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#172B4D]">{n.title}</span>
                    <span className="text-slate-400 font-medium">{n.status}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{n.body}</p>
                  {n.parentReply && (
                    <p className="text-xs text-[#16A34A] font-semibold">
                      Phản hồi phụ huynh: {n.parentReply}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Subtle incidents quick-access strip on Overview when incidents exist */}
      {tab === 'overview' && stuViolations.length > 0 && (
        <Card padding="none" className="overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#3B82F6]" />
              <h3 className="text-sm font-bold text-[#172B4D] font-display">
                Chi tiết sự việc đã ghi nhận ({stuViolations.length})
              </h3>
            </div>
            <span className="text-xs text-slate-400">Nhấp để xem & xác minh</span>
          </div>
          <div className="divide-y divide-slate-100">
            {stuViolations.slice(0, 4).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedViolationId(v.id)}
                className="w-full text-left px-5 sm:px-6 py-3.5 hover:bg-[#EAF2FF]/35 transition-colors flex flex-wrap items-center justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#172B4D]">
                      {v.violationCode}
                    </span>
                    <LevelLabel level={v.level} />
                    <span className="text-xs text-slate-400 tabular-nums">
                      {new Date(v.occurredAt).toLocaleDateString('vi-VN')}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#172B4D] mt-1">{v.violationNameVi}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-bold text-slate-600 tabular-nums">
                    {v.status === 'CANCELLED' ? '0đ' : `-${v.pointsDeducted}đ`}
                  </span>
                  <ViolationStatusText status={v.status} />
                </div>
              </button>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
