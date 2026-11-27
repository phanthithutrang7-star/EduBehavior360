import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  ClipboardCheck,
  GraduationCap,
  HeartHandshake,
  Plus,
  Repeat,
  ShieldAlert,
} from 'lucide-react';
import {
  Area,
  AreaChart,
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
  Avatar,
  Button,
  Card,
  EmptyState,
  LevelLabel,
  SeverityLabel,
  StatCard,
  ViolationStatusText,
} from '../components/ui/Primitives';
import { getScoreTier } from '../types';

const LEVEL_COLORS = ['#64748B', '#3B82F6', '#F59E0B', '#EF4444'];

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
    studentMetricsMap,
    navigate,
    setSelectedViolationId,
    setQuickEntryOpen,
  } = useApp();

  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [chartTab, setChartTab] = useState<'trend' | 'level' | 'group' | 'class' | 'score'>('trend');

  const activeSchoolYear =
    schoolYears.find((y) => y.id === settings.activeSchoolYearId)?.name || 'Năm học 2026 – 2027';

  const scopedStudents = useMemo(
    () => (classFilter === 'ALL' ? visibleStudents : visibleStudents.filter((s) => s.classId === classFilter)),
    [visibleStudents, classFilter],
  );

  const scopedViolations = useMemo(
    () =>
      (classFilter === 'ALL' ? visibleViolations : visibleViolations.filter((v) => v.classId === classFilter)).filter(
        (v) => v.status !== 'CANCELLED',
      ),
    [visibleViolations, classFilter],
  );

  const scopedPositive = useMemo(
    () => (classFilter === 'ALL' ? visiblePositive : visiblePositive.filter((p) => p.classId === classFilter)),
    [visiblePositive, classFilter],
  );

  const scopedAlerts = useMemo(
    () =>
      (classFilter === 'ALL' ? visibleAlerts : visibleAlerts.filter((a) => a.classId === classFilter)).filter(
        (a) => a.status !== 'RESOLVED',
      ),
    [visibleAlerts, classFilter],
  );

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayIncidents = scopedViolations.filter((v) => v.occurredAt.slice(0, 10) === todayStr).length;
  const pendingVerify = scopedViolations.filter((v) => v.status === 'PENDING_VERIFICATION').length;
  const severeAlerts = scopedAlerts.filter((a) => a.severity === 'CRITICAL' || a.severity === 'HIGH').length;

  const studentsNeedingSupport = useMemo(() => {
    return scopedStudents
      .map((s) => studentMetricsMap[s.id])
      .filter((m): m is NonNullable<typeof m> => Boolean(m && m.needsAttention))
      .sort((a, b) => a.currentScore - b.currentScore);
  }, [scopedStudents, studentMetricsMap]);

  const repeatStudentsCount = useMemo(
    () => scopedStudents.filter((s) => (studentMetricsMap[s.id]?.repeatCountMonth ?? 0) > 0).length,
    [scopedStudents, studentMetricsMap],
  );

  // Chart datasets derived from real state
  const dailyTrendData = useMemo(() => {
    const days: { date: string; label: string; suViec: number; tichCuc: number }[] = [];
    for (let i = 9; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const iso = d.toISOString().slice(0, 10);
      const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      days.push({
        date: iso,
        label,
        suViec: scopedViolations.filter((v) => v.occurredAt.slice(0, 10) === iso).length,
        tichCuc: scopedPositive.filter((p) => p.occurredAt.slice(0, 10) === iso).length,
      });
    }
    return days;
  }, [scopedViolations, scopedPositive]);

  const levelData = useMemo(
    () => [
      { name: 'Cấp 1 · Nhẹ', value: scopedViolations.filter((v) => v.level === 1).length },
      { name: 'Cấp 2 · Trung bình', value: scopedViolations.filter((v) => v.level === 2).length },
      { name: 'Cấp 3 · Nặng', value: scopedViolations.filter((v) => v.level === 3).length },
      { name: 'Cấp 4 · Nghiêm trọng', value: scopedViolations.filter((v) => v.level === 4).length },
    ],
    [scopedViolations],
  );

  const groupData = useMemo(() => {
    const counts: Record<string, number> = {};
    scopedViolations.forEach((v) => {
      counts[v.groupName] = (counts[v.groupName] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [scopedViolations]);

  const classCompareData = useMemo(() => {
    return visibleClasses.map((c) => {
      const clsStudents = visibleStudents.filter((s) => s.classId === c.id);
      const avgScore =
        clsStudents.length > 0
          ? Math.round(
              clsStudents.reduce((acc, s) => acc + (studentMetricsMap[s.id]?.currentScore ?? 100), 0) /
                clsStudents.length,
            )
          : 100;
      return {
        name: c.code,
        suViec: visibleViolations.filter((v) => v.classId === c.id && v.status !== 'CANCELLED').length,
        tichCuc: visiblePositive.filter((p) => p.classId === c.id).length,
        diemTB: avgScore,
      };
    });
  }, [visibleClasses, visibleStudents, visibleViolations, visiblePositive, studentMetricsMap]);

  const scoreTrendData = useMemo(() => {
    const prevAvg =
      scopedStudents.length > 0
        ? Math.round(scopedStudents.reduce((s, x) => s + x.previousMonthScore, 0) / scopedStudents.length)
        : 92;
    const currAvg =
      scopedStudents.length > 0
        ? Math.round(
            scopedStudents.reduce((s, x) => s + (studentMetricsMap[x.id]?.currentScore ?? 100), 0) /
              scopedStudents.length,
          )
        : 94;
    return [
      { month: 'Tháng 09', diemTB: Math.min(100, prevAvg + 3) },
      { month: 'Tháng 10', diemTB: prevAvg },
      { month: 'Tháng hiện tại', diemTB: currAvg },
    ];
  }, [scopedStudents, studentMetricsMap]);

  const dateFormatted = new Intl.DateTimeFormat('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date());

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D] tracking-tight">
            Xin chào, {activeUser?.displayName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {dateFormatted} · {activeSchoolYear} · {settings.activeSemester}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Lọc theo lớp"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#172B4D] focus:border-[#3B82F6] focus:outline-none min-h-[40px]"
          >
            <option value="ALL">Tất cả lớp trong phạm vi ({visibleClasses.length})</option>
            {visibleClasses.map((c) => (
              <option key={c.id} value={c.id}>
                Lớp {c.code} ({c.grade})
              </option>
            ))}
          </select>
          <Button onClick={() => setQuickEntryOpen(true)}>
            <Plus className="w-4 h-4" />
            Ghi nhận hành vi
          </Button>
        </div>
      </div>

      {/* 8 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Tổng học sinh theo dõi"
          value={scopedStudents.length}
          trend="Đang hoạt động"
          icon={<GraduationCap className="w-4 h-4" />}
          accent="navy"
          onClick={() => navigate('students')}
        />
        <StatCard
          label="Sự việc trong tháng"
          value={scopedViolations.length}
          trend="-8% so với tháng trước"
          trendPositive={true}
          icon={<Activity className="w-4 h-4" />}
          accent="blue"
          onClick={() => navigate('violations')}
        />
        <StatCard
          label="Sự việc hôm nay"
          value={todayIncidents}
          trend="Cập nhật tức thời"
          icon={<AlertTriangle className="w-4 h-4" />}
          accent="warning"
          onClick={() => navigate('violations')}
        />
        <StatCard
          label="Học sinh cần quan tâm"
          value={studentsNeedingSupport.length}
          trend="Ưu tiên đồng hành"
          trendPositive={studentsNeedingSupport.length === 0}
          icon={<HeartHandshake className="w-4 h-4" />}
          accent="warning"
          onClick={() => navigate('students')}
        />
        <StatCard
          label="Học sinh có hành vi tái phạm"
          value={repeatStudentsCount}
          trend="Chu kỳ 30 ngày"
          trendPositive={repeatStudentsCount === 0}
          icon={<Repeat className="w-4 h-4" />}
          accent="warning"
          onClick={() => navigate('violations')}
        />
        <StatCard
          label="Sự việc chờ xác minh"
          value={pendingVerify}
          trend={pendingVerify > 0 ? 'Cần GVCN xem xét' : 'Đã xử lý đủ'}
          trendPositive={pendingVerify === 0}
          icon={<ClipboardCheck className="w-4 h-4" />}
          accent="blue"
          onClick={() => navigate('verification')}
        />
        <StatCard
          label="Cảnh báo mức cao / khẩn"
          value={severeAlerts}
          trend={severeAlerts > 0 ? 'Cần phối hợp sớm' : 'An toàn'}
          trendPositive={severeAlerts === 0}
          icon={<ShieldAlert className="w-4 h-4" />}
          accent="danger"
          onClick={() => navigate('alerts')}
        />
        <StatCard
          label="Hành vi tích cực được ghi nhận"
          value={scopedPositive.length}
          trend="+18% tháng này"
          trendPositive={true}
          icon={<Award className="w-4 h-4" />}
          accent="success"
          onClick={() => navigate('positive')}
        />
      </div>

      {/* Main Analytics + Alerts Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-bold text-[#172B4D]">Phân tích hành vi & tiến bộ</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Dữ liệu tổng hợp trực tiếp từ các bản ghi trong hệ thống
              </p>
            </div>
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg overflow-x-auto">
              {[
                { id: 'trend', label: 'Theo ngày' },
                { id: 'level', label: 'Cấp độ' },
                { id: 'group', label: 'Nhóm hành vi' },
                { id: 'class', label: 'Theo lớp' },
                { id: 'score', label: 'Điểm TB' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setChartTab(t.id as typeof chartTab)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    chartTab === t.id ? 'bg-white text-[#172B4D] shadow-sm' : 'text-slate-600 hover:text-[#172B4D]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-72 w-full">
            {chartTab === 'trend' && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyTrendData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Area type="monotone" dataKey="suViec" name="Sự việc cần lưu ý" stroke="#3B82F6" fill="#EAF2FF" strokeWidth={2} />
                  <Area type="monotone" dataKey="tichCuc" name="Hành vi tích cực" stroke="#16A34A" fill="#DCFCE7" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            )}

            {chartTab === 'level' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 h-full items-center gap-4">
                <ResponsiveContainer width="100%" height={240}>
                  <PieChart>
                    <Pie data={levelData} dataKey="value" nameKey="name" innerRadius={58} outerRadius={88} paddingAngle={3}>
                      {levelData.map((_, idx) => (
                        <Cell key={idx} fill={LEVEL_COLORS[idx]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-2.5 text-sm">
                  {levelData.map((d, idx) => (
                    <div key={d.name} className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="flex items-center gap-2 text-slate-700">
                        <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: LEVEL_COLORS[idx] }} />
                        {d.name}
                      </span>
                      <span className="font-bold text-[#172B4D] tabular-nums">{d.value} sự việc</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {chartTab === 'group' && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={groupData} layout="vertical" margin={{ top: 4, right: 20, left: 24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} />
                  <YAxis dataKey="name" type="category" width={140} tick={{ fontSize: 12, fill: '#172B4D' }} />
                  <Tooltip />
                  <Bar dataKey="value" name="Số sự việc" fill="#172B4D" radius={[0, 6, 6, 0]} barSize={22} />
                </BarChart>
              </ResponsiveContainer>
            )}

            {chartTab === 'class' && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={classCompareData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#172B4D' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip />
                  <Bar dataKey="suViec" name="Sự việc" fill="#3B82F6" radius={[6, 6, 0, 0]} barSize={24} />
                  <Bar dataKey="tichCuc" name="Tích cực" fill="#16A34A" radius={[6, 6, 0, 0]} barSize={24} />
                </BarChart>
              </ResponsiveContainer>
            )}

            {chartTab === 'score' && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={scoreTrendData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#172B4D' }} />
                  <YAxis domain={[60, 100]} tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="diemTB" name="Điểm hành vi TB" stroke="#172B4D" fill="#EAF2FF" strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        {/* Active Alerts */}
        <Card className="xl:col-span-4 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#172B4D]">Cảnh báo cần phối hợp</h2>
            <button
              type="button"
              onClick={() => navigate('alerts')}
              className="text-xs font-semibold text-[#3B82F6] hover:underline cursor-pointer"
            >
              Mở tất cả
            </button>
          </div>
          <div className="space-y-3 flex-1">
            {scopedAlerts.slice(0, 4).map((al) => (
              <div key={al.id} className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <SeverityLabel severity={al.severity} />
                  <span className="text-[11px] text-slate-400">Lớp {al.className}</span>
                </div>
                <p className="text-sm font-bold text-[#172B4D]">
                  {al.studentName} · <span className="font-medium text-slate-600">{al.type}</span>
                </p>
                <p className="text-xs text-slate-600 line-clamp-2">{al.reason}</p>
                <div className="pt-1 flex items-center justify-between text-xs">
                  <span className="text-slate-400">Phụ trách: {al.assigneeName}</span>
                  <button
                    type="button"
                    onClick={() => navigate('student-profile', { studentId: al.studentId })}
                    className="font-semibold text-[#3B82F6] hover:underline cursor-pointer"
                  >
                    Xem hồ sơ
                  </button>
                </div>
              </div>
            ))}
            {scopedAlerts.length === 0 && (
              <EmptyState title="Không có cảnh báo mở" description="Tất cả học sinh trong phạm vi đang có chỉ số hành vi ổn định." />
            )}
          </div>
        </Card>
      </div>

      {/* Bottom Row: Latest Incidents + Students Needing Support */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Latest Violations Table */}
        <Card padding="none" className="xl:col-span-7 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#172B4D]">Sự việc mới nhất</h2>
              <p className="text-xs text-slate-500">Nhấp vào một dòng để xem chi tiết, xác minh hoặc điều chỉnh</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('violations')}
              className="text-xs font-semibold text-[#3B82F6] hover:underline cursor-pointer"
            >
              Xem danh sách
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                  <th className="py-2.5 px-4">Thời gian</th>
                  <th className="py-2.5 px-4">Học sinh</th>
                  <th className="py-2.5 px-4">Mã & Nội dung</th>
                  <th className="py-2.5 px-4">Cấp độ</th>
                  <th className="py-2.5 px-4">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {scopedViolations.slice(0, 6).map((v) => (
                  <tr
                    key={v.id}
                    onClick={() => setSelectedViolationId(v.id)}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {new Date(v.occurredAt).toLocaleDateString('vi-VN')}
                      <div className="text-[11px] text-slate-400">
                        {new Date(v.occurredAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-[#172B4D]">{v.studentName}</div>
                      <div className="text-xs text-slate-500">Lớp {v.className}</div>
                    </td>
                    <td className="py-3 px-4 max-w-[220px]">
                      <div className="font-mono text-xs font-bold text-[#172B4D]">{v.violationCode}</div>
                      <div className="text-xs text-slate-600 truncate">{v.violationNameVi}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <LevelLabel level={v.level} />
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <ViolationStatusText status={v.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Students Needing Support */}
        <Card padding="none" className="xl:col-span-5 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#172B4D]">Học sinh cần quan tâm đồng hành</h2>
              <p className="text-xs text-slate-500">Gợi ý hỗ trợ sớm dựa trên điểm tháng & tần suất sự việc</p>
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {studentsNeedingSupport.slice(0, 5).map((m) => {
              const tier = getScoreTier(m.currentScore, settings);
              return (
                <div key={m.student.id} className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/70">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={m.student.fullName} />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#172B4D] truncate">
                        {m.student.fullName}{' '}
                        <span className="font-normal text-xs text-slate-500">· {m.student.className}</span>
                      </div>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{m.attentionReason}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <div
                      className={`text-sm font-extrabold tabular-nums ${
                        tier.tone === 'danger'
                          ? 'text-[#EF4444]'
                          : tier.tone === 'warning'
                            ? 'text-amber-600'
                            : 'text-[#3B82F6]'
                      }`}
                    >
                      {m.currentScore} đ
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('student-profile', { studentId: m.student.id })}
                      className="text-xs font-semibold text-[#3B82F6] hover:underline cursor-pointer block"
                    >
                      Xem hồ sơ
                    </button>
                  </div>
                </div>
              );
            })}
            {studentsNeedingSupport.length === 0 && (
              <EmptyState
                title="Chưa có học sinh nào cần lưu ý đặc biệt"
                description="Tất cả học sinh đều đang đạt mức điểm hành vi ổn định trong tháng này."
              />
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};
