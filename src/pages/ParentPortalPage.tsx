import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, HeartHandshake, Send } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../context/AppContext';
import { getScoreTier } from '../types';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  inputCls,
  LevelLabel,
  ProgressBar,
  ViolationStatusText,
} from '../components/ui/Primitives';

export const ParentPortalPage: React.FC = () => {
  const {
    visibleStudents,
    studentMetricsMap,
    visibleViolations,
    visibleNotifications,
    visibleCommitments,
    visibleInterventions,
    visiblePositive,
    settings,
    setSelectedViolationId,
    markNotificationRead,
    confirmCommitmentByParent,
    createNotification,
    activeUser,
  } = useApp();

  const [selectedChildId, setSelectedChildId] = useState(visibleStudents[0]?.id || '');
  const [messageToGvcn, setMessageToGvcn] = useState('');

  const child = visibleStudents.find((s) => s.id === selectedChildId) ?? visibleStudents[0];

  if (!child) {
    return (
      <Card>
        <EmptyState
          title="Chưa liên kết hồ sơ học sinh"
          description="Tài khoản phụ huynh chỉ hiển thị dữ liệu của con em mình sau khi được nhà trường liên kết."
        />
      </Card>
    );
  }

  const metrics = studentMetricsMap[child.id];
  const score = metrics?.currentScore ?? 100;
  const tier = getScoreTier(score, settings);

  const childViolations = visibleViolations.filter((v) => v.studentId === child.id);
  const childPositive = visiblePositive.filter((p) => p.studentId === child.id);
  const childCommitments = visibleCommitments.filter((c) => c.studentId === child.id);
  const childInterventions = visibleInterventions.filter((i) => i.studentId === child.id);
  const childNotifications = visibleNotifications.filter((n) => n.studentId === child.id || !n.studentId);

  const chartData = useMemo(() => {
    const hist = child.monthlyHistory ?? [
      { month: '09/2026', score: Math.min(100, child.previousMonthScore + 4) },
      { month: '10/2026', score: child.previousMonthScore },
    ];
    return [...hist, { month: 'Tháng này', score }];
  }, [child, score]);

  const sendToGvcn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageToGvcn.trim()) return;
    await createNotification({
      recipientId: child.homeroomTeacherId,
      recipientRole: 'GVCN',
      recipientName: child.homeroomTeacherName || 'Giáo viên chủ nhiệm',
      studentId: child.id,
      studentName: child.fullName,
      classId: child.classId,
      title: `Ý kiến phối hợp từ Phụ huynh em ${child.fullName} (${child.className})`,
      body: messageToGvcn.trim(),
      status: 'SENT',
    });
    setMessageToGvcn('');
  };

  return (
    <div className="space-y-6">
      {/* Warm Header + Child Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D] tracking-tight">
            Cổng thông tin Phụ huynh
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Xin chào {activeUser?.displayName} · Kết nối đồng hành phát triển tích cực cùng con em mình (dữ liệu được bảo mật riêng tư).
          </p>
        </div>

        {visibleStudents.length > 1 && (
          <div className="flex items-center gap-1.5 bg-white border border-slate-200 p-1 rounded-xl">
            {visibleStudents.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedChildId(s.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  s.id === child.id ? 'bg-[#172B4D] text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {s.fullName} ({s.className})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Child Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="md:col-span-2 flex items-center gap-4">
          <Avatar name={child.fullName} size="lg" />
          <div>
            <h2 className="text-lg font-extrabold text-[#172B4D]">{child.fullName}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Mã HS: <span className="font-mono">{child.studentCode}</span> · Lớp {child.className} · GVCN: {child.homeroomTeacherName}
            </p>
            <p className="text-xs font-semibold text-[#3B82F6] mt-1.5">
              Mức theo dõi tháng này: {tier.label}
            </p>
          </div>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">Điểm hành vi tháng</p>
          <p className="text-3xl font-extrabold text-[#172B4D] tabular-nums mt-1.5">
            {score} <span className="text-sm font-normal text-slate-400">/ 100</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">Tháng trước: {child.previousMonthScore} đ</p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">Điểm sáng tích cực</p>
          <p className="text-3xl font-extrabold text-[#16A34A] tabular-nums mt-1.5">{childPositive.length}</p>
          <p className="text-xs text-slate-500 mt-1">Ghi nhận khen ngợi</p>
        </Card>
      </div>

      {/* Score Chart + Positive Highlights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <h3 className="text-base font-bold text-[#172B4D] mb-4">Tiến trình điểm hành vi theo tháng</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#172B4D' }} />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Area type="monotone" dataKey="score" name="Điểm tháng" stroke="#3B82F6" fill="#EAF2FF" strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5 space-y-3">
          <h3 className="text-base font-bold text-[#172B4D] flex items-center gap-2">
            <Award className="w-4 h-4 text-[#16A34A]" />
            Hành vi tích cực của con
          </h3>
          {childPositive.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">Chưa có ghi nhận tích cực mới trong tháng.</p>
          ) : (
            <div className="space-y-2.5">
              {childPositive.map((p) => (
                <div key={p.id} className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-100 text-xs">
                  <div className="flex justify-between font-bold text-[#16A34A]">
                    <span>{p.category}</span>
                    <span className="text-slate-400 font-normal">{new Date(p.occurredAt).toLocaleDateString('vi-VN')}</span>
                  </div>
                  <p className="text-slate-700 mt-1 text-sm">{p.content}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Incidents + Commitments & Support */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6 space-y-3">
          <h3 className="text-base font-bold text-[#172B4D]">Sự việc cần lưu ý gần đây</h3>
          {childViolations.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">Không có sự việc nào cần lưu ý. Con đang rèn luyện rất tốt!</p>
          ) : (
            <div className="space-y-2.5">
              {childViolations.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedViolationId(v.id)}
                  className="w-full text-left p-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#172B4D]">{v.violationCode}</span>
                    <LevelLabel level={v.level} />
                  </div>
                  <p className="text-sm font-semibold text-[#172B4D] mt-1">{v.violationNameVi}</p>
                  <div className="flex items-center justify-between text-xs text-slate-500 mt-1.5">
                    <span>{new Date(v.occurredAt).toLocaleDateString('vi-VN')} · Nhấp để xem & gửi phản hồi</span>
                    <ViolationStatusText status={v.status} />
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-6 space-y-4">
          <h3 className="text-base font-bold text-[#172B4D] flex items-center gap-2">
            <HeartHandshake className="w-4 h-4 text-[#3B82F6]" />
            Cam kết & Kế hoạch hỗ trợ
          </h3>
          {childCommitments.map((c) => (
            <div key={c.id} className="p-3.5 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between font-semibold">
                <span className="text-[#172B4D]">Cam kết đến {c.dueDate}</span>
                <span className={c.parentConfirmed ? 'text-[#16A34A]' : 'text-amber-700'}>
                  {c.parentConfirmed ? 'Đã xác nhận' : 'Chờ xác nhận'}
                </span>
              </div>
              <p className="text-sm text-slate-700">{c.content}</p>
              {!c.parentConfirmed && (
                <Button
                  size="sm"
                  variant="success"
                  onClick={() => confirmCommitmentByParent(c.id, 'Gia đình xác nhận đồng hành cùng con.')}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Xác nhận đồng hành
                </Button>
              )}
            </div>
          ))}
          {childInterventions.map((it) => (
            <div key={it.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
              <div className="flex justify-between font-bold text-[#172B4D]">
                <span>{it.title}</span>
                <span className="tabular-nums text-[#3B82F6]">{it.progress}%</span>
              </div>
              <ProgressBar value={it.progress} tone={it.progress >= 80 ? 'success' : 'blue'} />
              <p className="text-slate-600">{it.goal}</p>
            </div>
          ))}
        </Card>
      </div>

      {/* Notifications & Direct Message to GVCN */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 space-y-3">
          <h3 className="text-base font-bold text-[#172B4D]">Thông báo từ Nhà trường</h3>
          {childNotifications.map((n) => (
            <div key={n.id} className="p-3.5 rounded-xl border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-[#172B4D]">{n.title}</p>
                {n.status !== 'READ' ? (
                  <Button size="sm" variant="secondary" onClick={() => markNotificationRead(n.id)}>
                    Xác nhận đã đọc
                  </Button>
                ) : (
                  <span className="text-xs font-semibold text-[#16A34A]">Đã đọc</span>
                )}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{n.body}</p>
            </div>
          ))}
        </Card>

        <Card className="lg:col-span-5">
          <h3 className="text-base font-bold text-[#172B4D] mb-2">Trao đổi trực tiếp với GVCN</h3>
          <p className="text-xs text-slate-500 mb-3">
            Gửi chia sẻ, thông tin sinh hoạt tại nhà hoặc đề xuất phối hợp tới <strong>{child.homeroomTeacherName}</strong>.
          </p>
          <form onSubmit={sendToGvcn} className="space-y-3">
            <textarea
              rows={4}
              value={messageToGvcn}
              onChange={(e) => setMessageToGvcn(e.target.value)}
              placeholder="Nhập ý kiến phối hợp gửi cô/thầy chủ nhiệm..."
              className={inputCls}
            />
            <Button type="submit" className="w-full" disabled={!messageToGvcn.trim()}>
              <Send className="w-4 h-4" />
              Gửi trao đổi tới GVCN
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
};
