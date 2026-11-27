import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Calendar,
  Download,
  FileSpreadsheet,
  Filter,
  HeartHandshake,
  PenLine,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { getCurrentMonthKey, getScoreTier } from '../types';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  LevelLabel,
  ProgressBar,
  SeverityLabel,
  ViolationStatusText,
  inputCls,
} from '../components/ui/Primitives';
import { exportToExcel } from '../utils/excel';

type ProfileTab = 'overview' | 'violations' | 'scores' | 'notifications' | 'support';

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

export const StudentProfilePage: React.FC = () => {
  const {
    activeUser,
    selectedStudentId,
    visibleStudents,
    visibleViolations,
    visibleAlerts,
    visibleInterventions,
    visibleCommitments,
    visibleNotifications,
    violationCodes,
    studentMetricsMap,
    settings,
    navigate,
    setSelectedViolationId,
    setQuickEntryOpen,
    addToast,
  } = useApp();

  const [tab, setTab] = useState<ProfileTab>('overview');
  const [timeFilter, setTimeFilter] = useState<'ALL' | 'TODAY' | 'WEEK' | 'MONTH'>('ALL');
  const [codeFilter, setCodeFilter] = useState<string>('ALL');
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [teacherFilter, setTeacherFilter] = useState<string>('ALL');

  const student = useMemo(
    () => visibleStudents.find((s) => s.id === selectedStudentId) || visibleStudents[0],
    [visibleStudents, selectedStudentId],
  );

  const currentMonth = getCurrentMonthKey();
  const today = useMemo(() => new Date(), []);

  if (!student) {
    return (
      <Card>
        <EmptyState
          title="Không tìm thấy hồ sơ học sinh"
          description="Học sinh không tồn tại hoặc nằm ngoài phạm vi phân quyền của bạn."
          action={
            <Button onClick={() => navigate('students')}>Quay lại danh sách học sinh</Button>
          }
        />
      </Card>
    );
  }

  const metrics = studentMetricsMap[student.id];
  const score = metrics?.currentScore ?? 100;
  const scoreDelta = metrics?.scoreDelta ?? 0;
  const deductedThisMonth = metrics?.deductedThisMonth ?? 0;
  const tier = getScoreTier(score, settings);

  const allStudentViolations = useMemo(
    () =>
      visibleViolations
        .filter((v) => v.studentId === student.id)
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    [visibleViolations, student.id],
  );

  const reporterOptions = useMemo(() => {
    const map = new Map<string, string>();
    allStudentViolations.forEach((v) => {
      if (!map.has(v.reporterId)) {
        map.set(v.reporterId, `${v.reporterName}${v.reporterSubject ? ` (${v.reporterSubject})` : ''}`);
      }
    });
    return Array.from(map.entries());
  }, [allStudentViolations]);

  const filteredViolations = useMemo(() => {
    return allStudentViolations.filter((v) => {
      if (timeFilter === 'TODAY' && !isSameDay(v.occurredAt, today)) return false;
      if (timeFilter === 'WEEK' && !isWithinDays(v.occurredAt, 7, today)) return false;
      if (timeFilter === 'MONTH' && v.monthKey !== currentMonth) return false;
      if (codeFilter !== 'ALL' && v.violationCodeId !== codeFilter) return false;
      if (levelFilter !== 'ALL' && String(v.level) !== levelFilter) return false;
      if (teacherFilter !== 'ALL' && v.reporterId !== teacherFilter) return false;
      return true;
    });
  }, [allStudentViolations, timeFilter, codeFilter, levelFilter, teacherFilter, today, currentMonth]);

  const stuAlerts = visibleAlerts.filter((a) => a.studentId === student.id);
  const stuInterventions = visibleInterventions.filter((i) => i.studentId === student.id);
  const stuCommitments = visibleCommitments.filter((c) => c.studentId === student.id);
  const stuNotifs = visibleNotifications.filter((n) => n.studentId === student.id);

  const chartData = useMemo(() => {
    const history = student.monthlyHistory && student.monthlyHistory.length > 0
      ? student.monthlyHistory.map((h) => ({ month: h.month, score: h.score }))
      : [{ month: 'Tháng trước', score: student.previousMonthScore }];
    return [...history, { month: 'Hiện tại', score }];
  }, [student, score]);

  const handleExportStudentExcel = (period: 'WEEK' | 'MONTH') => {
    const list = allStudentViolations.filter(
      (v) =>
        v.status !== 'CANCELLED' &&
        (period === 'WEEK' ? isWithinDays(v.occurredAt, 7, today) : v.monthKey === currentMonth),
    );
    const rows =
      list.length > 0
        ? list.map((v) => ({
            'Mã HS': student.studentCode,
            'Họ và tên': student.fullName,
            Lớp: student.className,
            'Cấp học': student.educationLevel,
            'Thời gian': new Date(v.occurredAt).toLocaleString('vi-VN'),
            'Mã lỗi': v.violationCode,
            'Tên lỗi vi phạm': v.violationNameVi,
            'Cấp độ': `Cấp ${v.level}`,
            'Điểm trừ': -v.pointsDeducted,
            'Lần vi phạm trong tháng': v.repeatCount,
            'Giáo viên ghi nhận': v.reporterName,
            'Môn học': v.reporterSubject || '—',
            'Mô tả': v.description || '—',
            'Điểm văn minh tháng': score,
          }))
        : [
            {
              'Mã HS': student.studentCode,
              'Họ và tên': student.fullName,
              Lớp: student.className,
              'Cấp học': student.educationLevel,
              'Thời gian': period === 'WEEK' ? '7 ngày qua' : `Tháng ${currentMonth}`,
              'Mã lỗi': 'Không có vi phạm',
              'Tên lỗi vi phạm': 'Học sinh không có lỗi vi phạm trong kỳ này',
              'Cấp độ': '—',
              'Điểm trừ': 0,
              'Lần vi phạm trong tháng': 0,
              'Giáo viên ghi nhận': '—',
              'Môn học': '—',
              'Mô tả': '—',
              'Điểm văn minh tháng': score,
            },
          ];

    exportToExcel(
      rows,
      `BaoCao_${student.studentCode}_${period === 'WEEK' ? 'Tuan' : 'Thang'}_${currentMonth}.xlsx`,
      student.studentCode,
    );
    addToast(
      'success',
      `Đã xuất báo cáo Excel (${period === 'WEEK' ? 'Tuần' : 'Tháng'}) của học sinh ${student.fullName}.`,
    );
  };

  const canRecord = activeUser?.role !== 'PARENT' && activeUser?.role !== 'BGH';

  const scoreRingColor =
    score >= settings.goodThreshold
      ? '#16A34A'
      : score >= settings.adjustThreshold
        ? '#3B82F6'
        : score >= settings.warningThreshold
          ? '#F59E0B'
          : '#EF4444';

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (Math.max(0, Math.min(100, score)) / 100) * circumference;

  return (
    <div className="space-y-5">
      {/* Back bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate(activeUser?.role === 'GVCN' ? 'dashboard' : 'students')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#172B4D] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại danh sách
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => handleExportStudentExcel('WEEK')}>
            <FileSpreadsheet className="w-4 h-4 text-[#16A34A]" />
            Xuất Excel tuần
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleExportStudentExcel('MONTH')}>
            <Download className="w-4 h-4 text-[#2563EB]" />
            Xuất Excel tháng
          </Button>
          {canRecord && (
            <Button variant="brand" size="sm" onClick={() => setQuickEntryOpen(true)}>
              <PenLine className="w-4 h-4" />
              Ghi nhận lỗi mới
            </Button>
          )}
        </div>
      </div>

      {/* Profile Header Card */}
      <Card className="bg-gradient-to-r from-white via-white to-[#F4F8FF]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <Avatar name={student.fullName} size="xl" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#172B4D]">
                  {student.fullName}
                </h1>
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                  {student.studentCode}
                </span>
                <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-[#EAF2FF] text-[#2563EB]">
                  Lớp {student.className} · {student.educationLevel}
                </span>
              </div>

              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                <span>
                  GVCN: <strong className="text-[#172B4D]">{student.homeroomTeacherName || '—'}</strong>
                </span>
                <span>
                  Phụ huynh: <strong className="text-[#172B4D]">{student.parentName || '—'}</strong>
                </span>
                {student.parentPhone && (
                  <span>
                    SĐT: <strong className="text-[#172B4D] tabular-nums">{student.parentPhone}</strong>
                  </span>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex px-2.5 py-1 rounded-lg text-xs font-bold ${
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
                  {scoreDelta > 0 ? `+${scoreDelta}` : scoreDelta}đ so với tháng trước ({student.previousMonthScore}đ)
                </span>
              </div>
            </div>
          </div>

          {/* Score Ring */}
          <div className="flex items-center gap-5 shrink-0">
            <div className="relative w-24 h-24">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="8"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  fill="none"
                  stroke={scoreRingColor}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-extrabold text-[#172B4D] tabular-nums leading-none">
                  {score}
                </span>
                <span className="text-[10px] font-semibold text-slate-400 mt-0.5">/ 100đ</span>
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <div>
                <span className="text-slate-500">Khởi đầu tháng:</span>{' '}
                <strong className="text-[#172B4D] tabular-nums">100đ</strong>
              </div>
              <div>
                <span className="text-slate-500">Tổng điểm trừ tháng:</span>{' '}
                <strong className="text-[#EF4444] tabular-nums">-{deductedThisMonth}đ</strong>
              </div>
              <div>
                <span className="text-slate-500">Lượt vi phạm tháng:</span>{' '}
                <strong className="text-[#172B4D] tabular-nums">
                  {metrics?.violationCountMonth ?? 0} lượt
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Lượt tái phạm:</span>{' '}
                <strong className="text-amber-700 tabular-nums">
                  {metrics?.repeatCountMonth ?? 0} lượt
                </strong>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'overview', label: 'Tổng quan' },
            { id: 'violations', label: `Tất cả lỗi vi phạm (${allStudentViolations.length})` },
            { id: 'scores', label: 'Biểu đồ điểm văn minh' },
            { id: 'notifications', label: `Thông báo (${stuNotifs.length})` },
            { id: 'support', label: `Cam kết & Hỗ trợ (${stuCommitments.length + stuInterventions.length})` },
          ] as { id: ProfileTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer ${
              tab === t.id
                ? 'bg-[#172B4D] text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-5">
            <Card>
              <h2 className="text-base font-bold text-[#172B4D] mb-1">
                Công thức điểm văn minh tháng {currentMonth}
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Điểm văn minh = 100đ khởi đầu − tổng điểm trừ các lỗi hợp lệ trong tháng (không dưới 0đ, không cộng điểm).
              </p>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[11px] font-semibold text-slate-500">Điểm khởi đầu</p>
                  <p className="text-xl font-extrabold text-[#172B4D] tabular-nums mt-1">100đ</p>
                </div>
                <div className="p-3 rounded-xl bg-red-50/70 border border-red-100">
                  <p className="text-[11px] font-semibold text-red-700">Tổng điểm trừ</p>
                  <p className="text-xl font-extrabold text-[#EF4444] tabular-nums mt-1">
                    -{deductedThisMonth}đ
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#EAF2FF] border border-blue-200/70">
                  <p className="text-[11px] font-semibold text-[#1D4ED8]">Điểm hiện tại</p>
                  <p className="text-xl font-extrabold text-[#172B4D] tabular-nums mt-1">{score}đ</p>
                </div>
              </div>
              <div className="mt-4">
                <ProgressBar
                  value={score}
                  tone={
                    score >= settings.goodThreshold
                      ? 'success'
                      : score >= settings.adjustThreshold
                        ? 'blue'
                        : score >= settings.warningThreshold
                          ? 'warning'
                          : 'danger'
                  }
                />
              </div>
            </Card>

            <Card>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold text-[#172B4D]">Lỗi vi phạm gần nhất</h2>
                <button
                  type="button"
                  onClick={() => setTab('violations')}
                  className="text-xs font-bold text-[#2563EB] hover:underline cursor-pointer"
                >
                  Xem toàn bộ →
                </button>
              </div>
              {allStudentViolations.length === 0 ? (
                <p className="text-sm text-slate-500 py-4 text-center">
                  Học sinh chưa có lỗi vi phạm nào được ghi nhận.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {allStudentViolations.slice(0, 5).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedViolationId(v.id)}
                      className="w-full text-left py-3 flex items-center justify-between gap-3 hover:bg-slate-50 px-2 rounded-lg transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#2563EB]">
                            {v.violationCode}
                          </span>
                          <span className="text-sm font-bold text-[#172B4D] truncate">
                            {v.violationNameVi}
                          </span>
                          <LevelLabel level={v.level} />
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {new Date(v.occurredAt).toLocaleString('vi-VN')} · GV: {v.reporterName}
                          {v.reporterSubject ? ` (${v.reporterSubject})` : ''}
                        </p>
                      </div>
                      <span className="font-extrabold text-[#EF4444] tabular-nums shrink-0">
                        {v.status === 'CANCELLED' ? 'Đã hủy' : `-${v.pointsDeducted}đ`}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <Card>
              <h2 className="text-base font-bold text-[#172B4D] mb-3">
                Diễn biến điểm văn minh qua các tháng
              </h2>
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="stuScoreFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="#3B82F6" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(val: unknown) => [`${val} điểm`, 'Điểm văn minh']} />
                    <Area
                      type="monotone"
                      dataKey="score"
                      stroke="#2563EB"
                      strokeWidth={2.5}
                      fill="url(#stuScoreFill)"
                      dot={{ r: 4, fill: '#2563EB', stroke: '#fff', strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <h2 className="text-base font-bold text-[#172B4D] mb-3 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#EF4444]" />
                Cảnh báo của học sinh ({stuAlerts.length})
              </h2>
              {stuAlerts.length === 0 ? (
                <p className="text-xs text-slate-500">Không có cảnh báo nào.</p>
              ) : (
                <div className="space-y-2.5">
                  {stuAlerts.map((a) => (
                    <div key={a.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#172B4D]">{a.type}</span>
                        <SeverityLabel severity={a.severity} />
                      </div>
                      <p className="text-xs text-slate-600">{a.reason}</p>
                      <p className="text-[11px] text-[#2563EB] font-medium">Gợi ý: {a.suggestedAction}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: ALL VIOLATIONS RECORDED BY ALL TEACHERS WITH FILTERS */}
      {tab === 'violations' && (
        <Card padding="none" className="overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 space-y-3">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-[#2563EB]" />
              <h2 className="text-base font-bold text-[#172B4D]">
                Toàn bộ lỗi vi phạm do tất cả giáo viên ghi nhận ({filteredViolations.length})
              </h2>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              <select
                value={timeFilter}
                onChange={(e) => setTimeFilter(e.target.value as typeof timeFilter)}
                className={inputCls}
              >
                <option value="ALL">Tất cả thời gian</option>
                <option value="TODAY">Hôm nay</option>
                <option value="WEEK">7 ngày qua (Tuần)</option>
                <option value="MONTH">Tháng hiện tại</option>
              </select>

              <select
                value={codeFilter}
                onChange={(e) => setCodeFilter(e.target.value)}
                className={inputCls}
              >
                <option value="ALL">Tất cả mã lỗi</option>
                {violationCodes.map((vc) => (
                  <option key={vc.id} value={vc.id}>
                    {vc.code} – {vc.nameVi}
                  </option>
                ))}
              </select>

              <select
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                className={inputCls}
              >
                <option value="ALL">Tất cả cấp độ</option>
                <option value="1">Cấp 1 (-2đ)</option>
                <option value="2">Cấp 2 (-5đ)</option>
                <option value="3">Cấp 3 (-7đ)</option>
                <option value="4">Cấp 4 (-10đ)</option>
              </select>

              <select
                value={teacherFilter}
                onChange={(e) => setTeacherFilter(e.target.value)}
                className={inputCls}
              >
                <option value="ALL">Tất cả giáo viên</option>
                {reporterOptions.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredViolations.length === 0 ? (
            <EmptyState
              title="Không có bản ghi vi phạm phù hợp"
              description="Thay đổi bộ lọc ngày/tuần/tháng, mã lỗi, cấp độ hoặc giáo viên để kiểm tra lại."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-100 text-[11px] font-bold text-slate-500">
                    <th className="py-3 px-4">Thời gian</th>
                    <th className="py-3 px-4">Mã lỗi & Mô tả</th>
                    <th className="py-3 px-4">Cấp độ</th>
                    <th className="py-3 px-4">Giáo viên & Môn</th>
                    <th className="py-3 px-4">Trạng thái</th>
                    <th className="py-3 px-4 text-right">Điểm trừ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredViolations.map((v) => (
                    <tr
                      key={v.id}
                      onClick={() => setSelectedViolationId(v.id)}
                      className="hover:bg-[#F5F9FF] cursor-pointer"
                    >
                      <td className="py-3 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {new Date(v.occurredAt).toLocaleString('vi-VN')}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#172B4D]">
                          <span className="font-mono text-[#2563EB] mr-1.5">{v.violationCode}</span>
                          {v.violationNameVi}
                        </div>
                        {v.description && (
                          <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{v.description}</p>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <LevelLabel level={v.level} />
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-semibold text-[#172B4D]">{v.reporterName}</div>
                        <div className="text-slate-400">{v.reporterSubject || 'Giáo viên'}</div>
                      </td>
                      <td className="py-3 px-4">
                        <ViolationStatusText status={v.status} />
                      </td>
                      <td className="py-3 px-4 text-right font-extrabold text-[#EF4444] tabular-nums">
                        {v.status === 'CANCELLED' ? '0đ' : `-${v.pointsDeducted}đ`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* TAB 3: SCORE CHART */}
      {tab === 'scores' && (
        <Card className="space-y-5">
          <div>
            <h2 className="text-base font-bold text-[#172B4D]">Lịch sử điểm văn minh theo tháng</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Điểm được khởi tạo lại về 100đ mỗi đầu tháng, nhưng toàn bộ lịch sử vi phạm và điểm các tháng trước được lưu giữ liên tục.
            </p>
          </div>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="scoreTabFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563EB" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#2563EB" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip formatter={(val: unknown) => [`${val}/100 điểm`, 'Điểm văn minh']} />
                <Area
                  type="monotone"
                  dataKey="score"
                  stroke="#2563EB"
                  strokeWidth={3}
                  fill="url(#scoreTabFill)"
                  dot={{ r: 5, fill: '#2563EB', stroke: '#fff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* TAB 4: NOTIFICATIONS */}
      {tab === 'notifications' && (
        <Card className="space-y-3">
          <h2 className="text-base font-bold text-[#172B4D] flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#2563EB]" />
            Lịch sử thông báo gửi Phụ huynh & GVCN ({stuNotifs.length})
          </h2>
          {stuNotifs.length === 0 ? (
            <EmptyState
              title="Chưa có thông báo"
              description="Mọi thông báo tự động khi ghi nhận lỗi vi phạm sẽ hiển thị tại đây."
            />
          ) : (
            <div className="space-y-3">
              {stuNotifs.map((n) => (
                <div key={n.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50/60 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#172B4D]">{n.title}</span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      Gửi tới: {n.recipientName} ({n.recipientRole}) ·{' '}
                      {n.createdAt ? new Date(n.createdAt).toLocaleString('vi-VN') : ''}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-line">{n.body}</p>
                  {n.parentReply && (
                    <p className="text-xs text-[#16A34A] font-semibold bg-emerald-50 px-3 py-1.5 rounded-lg">
                      Phản hồi phụ huynh: {n.parentReply}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* TAB 5: SUPPORT & COMMITMENTS */}
      {tab === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card className="space-y-3">
            <h2 className="text-base font-bold text-[#172B4D] flex items-center gap-2">
              <HeartHandshake className="w-4 h-4 text-[#2563EB]" />
              Trao đổi & Phối hợp hỗ trợ ({stuInterventions.length})
            </h2>
            {stuInterventions.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">Chưa có kế hoạch hỗ trợ nào.</p>
            ) : (
              stuInterventions.map((i) => (
                <div key={i.id} className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/70 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#172B4D]">{i.title}</span>
                    <span className="text-[11px] font-bold text-[#2563EB]">{i.status}</span>
                  </div>
                  <p className="text-xs text-slate-600">{i.issue}</p>
                  <p className="text-xs text-slate-700">
                    <strong>Mục tiêu:</strong> {i.goal}
                  </p>
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> {i.startDate} → {i.dueDate} · Phụ trách: {i.ownerName}
                  </p>
                </div>
              ))
            )}
          </Card>

          <Card className="space-y-3">
            <h2 className="text-base font-bold text-[#172B4D]">
              Cam kết khắc phục vi phạm ({stuCommitments.length})
            </h2>
            {stuCommitments.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">Chưa có cam kết nào.</p>
            ) : (
              stuCommitments.map((c) => (
                <div key={c.id} className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/70 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#172B4D]">
                      Hạn hoàn thành: {c.dueDate}
                    </span>
                    <span className="text-[11px] font-bold text-[#16A34A]">
                      {c.parentConfirmed ? 'Phụ huynh đã xác nhận' : 'Chờ PH xác nhận'}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700">{c.content}</p>
                  {c.parentComment && (
                    <p className="text-xs text-[#2563EB]">Ý kiến PH: {c.parentComment}</p>
                  )}
                </div>
              ))
            )}
          </Card>
        </div>
      )}
    </div>
  );
};
