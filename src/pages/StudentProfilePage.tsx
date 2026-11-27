import React, { useMemo, useState } from 'react';
import { ArrowLeft, Award, Plus, Sparkles } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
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

type ProfileTab = 'overview' | 'history' | 'score' | 'commitments' | 'support' | 'positive' | 'notifications';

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
  const tier = getScoreTier(score, settings);

  const stuViolations = visibleViolations.filter((v) => v.studentId === student.id);
  const stuCommitments = visibleCommitments.filter((c) => c.studentId === student.id);
  const stuInterventions = visibleInterventions.filter((i) => i.studentId === student.id);
  const stuPositive = visiblePositive.filter((p) => p.studentId === student.id);
  const stuNotifications = visibleNotifications.filter((n) => n.studentId === student.id);
  const stuAdjustments = scoreAdjustments.filter((a) => a.studentId === student.id);

  const scoreChartData = useMemo(() => {
    const hist = student.monthlyHistory ?? [
      { month: '09/2026', score: Math.min(100, student.previousMonthScore + 4) },
      { month: '10/2026', score: student.previousMonthScore },
    ];
    return [...hist, { month: 'Tháng này', score }];
  }, [student, score]);

  const timelineItems = useMemo(() => {
    const items: { at: string; kind: string; title: string; detail: string; tone: string }[] = [];
    stuViolations.forEach((v) =>
      items.push({
        at: v.occurredAt,
        kind: 'Sự việc hành vi',
        title: `${v.violationCode} · ${v.violationNameVi}`,
        detail: `${v.location} · ${v.reporterName} · ${v.status === 'CANCELLED' ? 'Đã hủy' : `-${v.pointsDeducted} điểm`}`,
        tone: 'text-amber-700',
      }),
    );
    stuPositive.forEach((p) =>
      items.push({
        at: p.occurredAt,
        kind: 'Hành vi tích cực',
        title: `${p.category}`,
        detail: `${p.content} (${p.recorderName})`,
        tone: 'text-[#16A34A]',
      }),
    );
    stuInterventions.forEach((i) =>
      items.push({
        at: i.startDate,
        kind: i.category === 'REMINDER' ? 'Nhắc nhở' : i.category === 'PARENT_MEETING' ? 'Trao đổi PH' : 'Kế hoạch hỗ trợ',
        title: i.title,
        detail: `Tiến độ ${i.progress}% · Phụ trách: ${i.ownerName}`,
        tone: 'text-[#3B82F6]',
      }),
    );
    stuCommitments.forEach((c) =>
      items.push({
        at: c.createdDate,
        kind: 'Cam kết giáo dục',
        title: c.content.slice(0, 90),
        detail: `Hạn: ${c.dueDate} · ${c.parentConfirmed ? 'Phụ huynh đã xác nhận' : 'Chờ PH xác nhận'}`,
        tone: 'text-[#172B4D]',
      }),
    );
    return items.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [stuViolations, stuPositive, stuInterventions, stuCommitments]);

  const tabs: { id: ProfileTab; label: string }[] = [
    { id: 'overview', label: '1. Tổng quan' },
    { id: 'history', label: `2. Lịch sử (${timelineItems.length})` },
    { id: 'score', label: '3. Điểm theo tháng' },
    { id: 'commitments', label: `4. Cam kết (${stuCommitments.length})` },
    { id: 'support', label: `5. Hỗ trợ (${stuInterventions.length})` },
    { id: 'positive', label: `6. Tích cực (${stuPositive.length})` },
    { id: 'notifications', label: `7. Thông báo (${stuNotifications.length})` },
  ];

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => navigate(activeUser?.role === 'PARENT' ? 'parent-portal' : 'students')}
            className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            aria-label="Quay lại"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <Avatar name={student.fullName} size="lg" />
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#172B4D]">{student.fullName}</h1>
            <p className="text-xs sm:text-sm text-slate-500">
              <span className="font-mono">{student.studentCode}</span> · Lớp {student.className} ({student.grade}) · GVCN:{' '}
              {student.homeroomTeacherName || '—'}
            </p>
          </div>
        </div>

        {activeUser?.role !== 'PARENT' && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => navigate('ai-assistant', { studentId: student.id })}>
              <Sparkles className="w-4 h-4 text-[#3B82F6]" />
              Phân tích AI
            </Button>
            <Button variant="secondary" onClick={() => navigate('positive', { studentId: student.id })}>
              <Award className="w-4 h-4 text-[#16A34A]" />
              Ghi nhận tích cực
            </Button>
            <Button onClick={() => setQuickEntryOpen(true)}>
              <Plus className="w-4 h-4" />
              Ghi nhận hành vi
            </Button>
          </div>
        )}
      </div>

      {/* 7-Tab Bar */}
      <div className="flex items-center gap-1 overflow-x-auto bg-white border border-slate-200 p-1.5 rounded-xl">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              tab === t.id ? 'bg-[#172B4D] text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-[#172B4D]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <p className="text-xs text-slate-500">Điểm hành vi tháng này</p>
              <p className="text-3xl font-extrabold text-[#172B4D] tabular-nums mt-2">
                {score} <span className="text-sm font-normal text-slate-400">/ 100</span>
              </p>
              <p className="text-xs font-semibold text-[#3B82F6] mt-1">Gợi ý: {tier.label}</p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Điểm tháng trước</p>
              <p className="text-3xl font-extrabold text-[#172B4D] tabular-nums mt-2">{student.previousMonthScore}</p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                Chênh lệch: {score - student.previousMonthScore >= 0 ? '+' : ''}
                {score - student.previousMonthScore} điểm
              </p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Sự việc / Tái phạm tháng</p>
              <p className="text-3xl font-extrabold text-[#172B4D] tabular-nums mt-2">
                {metrics?.violationCountMonth ?? 0}
              </p>
              <p className="text-xs text-amber-700 mt-1">Tái phạm: {metrics?.repeatCountMonth ?? 0} lần</p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Hành vi tích cực</p>
              <p className="text-3xl font-extrabold text-[#16A34A] tabular-nums mt-2">{stuPositive.length}</p>
              <p className="text-xs text-slate-500 mt-1">Cam kết đang theo dõi: {stuCommitments.length}</p>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card>
              <h3 className="text-base font-bold text-[#172B4D] mb-3">Sự việc gần đây</h3>
              <div className="space-y-3">
                {stuViolations.slice(0, 4).map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedViolationId(v.id)}
                    className="w-full text-left p-3 rounded-lg border border-slate-200/80 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#172B4D]">{v.violationCode}</span>
                      <LevelLabel level={v.level} />
                    </div>
                    <p className="text-sm font-semibold text-[#172B4D] mt-1">{v.violationNameVi}</p>
                    <div className="flex items-center justify-between text-xs text-slate-500 mt-1">
                      <span className="tabular-nums">{new Date(v.occurredAt).toLocaleDateString('vi-VN')}</span>
                      <ViolationStatusText status={v.status} />
                    </div>
                  </button>
                ))}
                {stuViolations.length === 0 && (
                  <p className="text-sm text-slate-500 py-4">Chưa có sự việc hành vi nào được ghi nhận.</p>
                )}
              </div>
            </Card>

            <Card>
              <h3 className="text-base font-bold text-[#172B4D] mb-3">Điểm sáng & Tiến bộ gần đây</h3>
              <div className="space-y-3">
                {stuPositive.slice(0, 4).map((p) => (
                  <div key={p.id} className="p-3 rounded-lg bg-emerald-50/50 border border-emerald-100">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#16A34A]">{p.category}</span>
                      <span className="text-slate-400 tabular-nums">
                        {new Date(p.occurredAt).toLocaleDateString('vi-VN')}
                      </span>
                    </div>
                    <p className="text-sm text-[#172B4D] mt-1">{p.content}</p>
                    <p className="text-xs text-slate-500 mt-1">Ghi nhận bởi: {p.recorderName}</p>
                  </div>
                ))}
                {stuPositive.length === 0 && (
                  <p className="text-sm text-slate-500 py-4">Hãy ghi nhận những tiến bộ nhỏ của học sinh để khích lệ em.</p>
                )}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: HISTORY TIMELINE */}
      {tab === 'history' && (
        <Card>
          <h3 className="text-base font-bold text-[#172B4D] mb-4">Dòng thời gian hành vi & đồng hành</h3>
          {timelineItems.length === 0 ? (
            <EmptyState title="Chưa có dữ liệu dòng thời gian" description="Mọi ghi nhận, nhắc nhở, cam kết và tiến bộ sẽ hiển thị tại đây." />
          ) : (
            <div className="space-y-4">
              {timelineItems.map((it, idx) => (
                <div key={idx} className="flex gap-4 pb-4 border-b border-slate-100 last:border-0">
                  <div className="w-24 text-xs text-slate-400 tabular-nums shrink-0 pt-0.5">
                    {new Date(it.at).toLocaleDateString('vi-VN')}
                  </div>
                  <div className="flex-1">
                    <p className={`text-xs font-bold ${it.tone}`}>{it.kind}</p>
                    <p className="text-sm font-semibold text-[#172B4D] mt-0.5">{it.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{it.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* TAB 3: SCORE CHART & BREAKDOWN */}
      {tab === 'score' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-7">
            <h3 className="text-base font-bold text-[#172B4D] mb-4">Biểu đồ điểm hành vi theo tháng</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={scoreChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#172B4D' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="score" name="Điểm tháng" stroke="#3B82F6" fill="#EAF2FF" strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="lg:col-span-5 space-y-3">
            <h3 className="text-base font-bold text-[#172B4D]">Chi tiết tính điểm tháng</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Điểm khởi đầu tháng</span>
                <span className="font-bold tabular-nums">{settings.monthlyBaseScore}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Tổng điểm trừ trong tháng</span>
                <span className="font-bold text-red-600 tabular-nums">-{metrics?.deductedThisMonth ?? 0}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Điều chỉnh có lý do</span>
                <span className="font-bold text-[#16A34A] tabular-nums">
                  {(metrics?.adjustedThisMonth ?? 0) >= 0 ? '+' : ''}
                  {metrics?.adjustedThisMonth ?? 0}
                </span>
              </div>
              <div className="flex justify-between py-2 text-base font-extrabold text-[#172B4D]">
                <span>Điểm hiện tại</span>
                <span className="tabular-nums">{score} / 100</span>
              </div>
            </div>
            {stuAdjustments.length > 0 && (
              <div className="pt-2 space-y-2">
                <p className="text-xs font-semibold text-slate-500">Lịch sử điều chỉnh điểm</p>
                {stuAdjustments.map((a) => (
                  <div key={a.id} className="text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="font-bold text-[#16A34A] tabular-nums">
                      {a.delta > 0 ? `+${a.delta}` : a.delta} điểm
                    </span>{' '}
                    · {a.reason}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 4: COMMITMENTS */}
      {tab === 'commitments' && (
        <Card>
          <h3 className="text-base font-bold text-[#172B4D] mb-4">Cam kết rèn luyện & đồng hành</h3>
          {stuCommitments.length === 0 ? (
            <EmptyState title="Chưa có cam kết nào" description="Học sinh chưa có bản cam kết nào cần theo dõi." />
          ) : (
            <div className="space-y-3">
              {stuCommitments.map((c) => (
                <div key={c.id} className="p-4 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-500 tabular-nums">
                      Lập ngày {c.createdDate} · Hạn {c.dueDate}
                    </span>
                    <span className="font-bold text-[#3B82F6]">{c.status}</span>
                  </div>
                  <p className="text-sm font-semibold text-[#172B4D]">{c.content}</p>
                  <p className="text-xs text-slate-600">Thành phần: {c.participants}</p>
                  <p className="text-xs text-slate-600">Kết quả: {c.result || 'Đang theo dõi'}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* TAB 5: SUPPORT PLANS */}
      {tab === 'support' && (
        <Card>
          <h3 className="text-base font-bold text-[#172B4D] mb-4">Kế hoạch hỗ trợ, nhắc nhở & trao đổi phụ huynh</h3>
          {stuInterventions.length === 0 ? (
            <EmptyState title="Chưa có kế hoạch hỗ trợ" description="Giáo viên chủ nhiệm có thể tạo kế hoạch hỗ trợ cho học sinh tại mục Can thiệp & Hỗ trợ." />
          ) : (
            <div className="space-y-4">
              {stuInterventions.map((it) => (
                <div key={it.id} className="p-4 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#172B4D]">{it.title}</span>
                    <span className="text-xs font-semibold text-[#3B82F6] tabular-nums">{it.progress}%</span>
                  </div>
                  <ProgressBar value={it.progress} tone={it.progress >= 80 ? 'success' : 'blue'} />
                  <p className="text-xs text-slate-600">
                    <strong>Mục tiêu:</strong> {it.goal}
                  </p>
                  <p className="text-xs text-slate-600">
                    <strong>Biện pháp:</strong> {it.actions}
                  </p>
                  <p className="text-xs text-slate-500">
                    Người phụ trách: {it.ownerName} · Hạn đánh giá: {it.dueDate}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* TAB 6: POSITIVE */}
      {tab === 'positive' && (
        <Card>
          <h3 className="text-base font-bold text-[#172B4D] mb-4">Ghi nhận hành vi tích cực</h3>
          {stuPositive.length === 0 ? (
            <EmptyState title="Chưa có ghi nhận tích cực" description="Ghi nhận sự tiến bộ, tự giác và hợp tác của học sinh tại mục Hành vi tích cực." />
          ) : (
            <div className="space-y-3">
              {stuPositive.map((p) => (
                <div key={p.id} className="p-4 rounded-xl bg-emerald-50/40 border border-emerald-200/80 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#16A34A]">{p.category}</span>
                    <span className="text-slate-400 tabular-nums">{new Date(p.occurredAt).toLocaleString('vi-VN')}</span>
                  </div>
                  <p className="text-sm font-medium text-[#172B4D]">{p.content}</p>
                  <p className="text-xs text-slate-500">
                    Người ghi nhận: {p.recorderName} {p.evidenceNote ? `· Minh chứng: ${p.evidenceNote}` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* TAB 7: NOTIFICATIONS */}
      {tab === 'notifications' && (
        <Card>
          <h3 className="text-base font-bold text-[#172B4D] mb-4">Lịch sử thông báo liên quan</h3>
          {stuNotifications.length === 0 ? (
            <EmptyState title="Chưa có thông báo" description="Các thông báo gửi tới GVCN hoặc phụ huynh của học sinh sẽ lưu tại đây." />
          ) : (
            <div className="space-y-3">
              {stuNotifications.map((n) => (
                <div key={n.id} className="p-4 rounded-xl border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#172B4D]">{n.title}</span>
                    <span className="text-slate-500">{n.status}</span>
                  </div>
                  <p className="text-xs text-slate-600">{n.body}</p>
                  {n.parentReply && (
                    <p className="text-xs text-[#16A34A] font-medium">Phản hồi PH: {n.parentReply}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
};
