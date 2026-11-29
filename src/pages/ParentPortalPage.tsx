import React, { useState } from 'react';
import { Bell, CheckCircle2, ClipboardCheck, Send } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getCurrentMonthKey, getScoreTier } from '../types';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  LevelLabel,
  ProgressBar,
  inputCls,
} from '../components/ui/Primitives';

export const ParentPortalPage: React.FC = () => {
  const {
    visibleStudents,
    visibleViolations,
    visibleNotifications,
    visibleCommitments,
    studentMetricsMap,
    settings,
    markNotificationRead,
    confirmCommitmentByParent,
  } = useApp();

  const [selectedChildId, setSelectedChildId] = useState<string>(visibleStudents[0]?.id || '');
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});
  const [commitComment, setCommitComment] = useState<Record<string, string>>({});

  const child =
    visibleStudents.find((s) => s.id === selectedChildId) || visibleStudents[0];

  const currentMonth = getCurrentMonthKey();

  if (!child) {
    return (
      <Card>
        <EmptyState
          title="Chưa liên kết học sinh"
          description="Tài khoản phụ huynh của bạn chưa được gắn với hồ sơ học sinh nào. Vui lòng liên hệ GVCN hoặc Quản trị nhà trường."
        />
      </Card>
    );
  }

  const metrics = studentMetricsMap[child.id];
  const score = metrics?.currentScore ?? 100;
  const deducted = metrics?.deductedThisMonth ?? 0;
  const tier = metrics?.monthlyRank ?? getScoreTier(score, settings);

  const childViolations = visibleViolations
    .filter((v) => v.studentId === child.id && v.status !== 'CANCELLED')
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

  const childNotifs = visibleNotifications
    .filter((n) => n.studentId === child.id || n.recipientRole === 'PARENT')
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

  const childCommitments = visibleCommitments.filter((c) => c.studentId === child.id);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D]">Cổng thông tin Phụ huynh</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Theo dõi điểm văn minh tháng ({currentMonth}), lịch sử vi phạm và trao đổi trực tiếp cùng giáo viên.
          </p>
        </div>

        {visibleStudents.length > 1 && (
          <div className="flex items-center gap-2">
            {visibleStudents.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedChildId(s.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  s.id === child.id
                    ? 'bg-[#172B4D] text-white'
                    : 'bg-white border border-slate-200 text-slate-600'
                }`}
              >
                {s.fullName} ({s.className})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Child Civilization Score Summary */}
      <Card className="bg-gradient-to-r from-[#EAF2FF] via-white to-white">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <Avatar name={child.fullName} size="xl" />
            <div>
              <h2 className="text-xl font-extrabold text-[#172B4D]">{child.fullName}</h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                Mã HS: <span className="font-mono font-bold">{child.studentCode}</span> · Lớp{' '}
                <strong>{child.className}</strong> ({child.educationLevel}) · GVCN:{' '}
                <strong>{child.homeroomTeacherName || '—'}</strong>
              </p>
              <span
                className={`inline-flex mt-2 px-2.5 py-1 rounded-lg text-xs font-bold ${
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
            </div>
          </div>

          <div className="min-w-[220px] space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold text-slate-500">Điểm văn minh tháng này</span>
              <span className="text-3xl font-extrabold text-[#172B4D] tabular-nums">
                {score}
                <span className="text-sm font-semibold text-slate-400">/100</span>
              </span>
            </div>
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
            <p className="text-xs text-slate-500">
              Khởi đầu: 100đ · Tổng trừ tháng: <strong className="text-[#EF4444]">-{deducted}đ</strong> ({metrics?.violationCountMonth ?? 0} lượt)
            </p>
          </div>
        </div>
      </Card>

      {/* Main Content: Notifications + Violation History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Notifications from School / Teachers */}
        <Card className="lg:col-span-6 space-y-4">
          <h3 className="text-base font-bold text-[#172B4D] flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#2563EB]" />
            Thông báo từ Nhà trường & Giáo viên ({childNotifs.length})
          </h3>
          {childNotifs.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">Chưa có thông báo mới.</p>
          ) : (
            <div className="space-y-3">
              {childNotifs.map((n) => (
                <div key={n.id} className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-bold text-[#172B4D]">{n.title}</h4>
                    <span className="text-[11px] text-slate-400 whitespace-nowrap">
                      {n.createdAt ? new Date(n.createdAt).toLocaleString('vi-VN') : ''}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                    {n.body}
                  </p>
                  {n.parentAcknowledged ? (
                    <div className="text-xs text-[#16A34A] font-semibold flex items-center gap-1.5 pt-1">
                      <CheckCircle2 className="w-4 h-4" />
                      Phụ huynh đã xác nhận{n.parentReply ? `: "${n.parentReply}"` : ''}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 pt-2">
                      <input
                        value={replyMap[n.id] || ''}
                        onChange={(e) => setReplyMap((p) => ({ ...p, [n.id]: e.target.value }))}
                        placeholder="Nhập phản hồi cho giáo viên (không bắt buộc)..."
                        className={`${inputCls} text-xs py-2 min-h-[36px]`}
                      />
                      <Button
                        size="sm"
                        variant="brand"
                        onClick={() => markNotificationRead(n.id, replyMap[n.id] || 'Gia đình đã nắm thông tin.')}
                      >
                        <Send className="w-3.5 h-3.5" />
                        Xác nhận
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Violation History */}
        <Card className="lg:col-span-6 space-y-4">
          <h3 className="text-base font-bold text-[#172B4D]">
            Lịch sử ghi nhận vi phạm của con ({childViolations.length})
          </h3>
          {childViolations.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Chưa có lỗi vi phạm nào được ghi nhận.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {childViolations.map((v) => (
                <div key={v.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-xs font-bold text-[#2563EB]">
                        {v.violationCode}
                      </span>
                      <span className="text-sm font-bold text-[#172B4D] truncate">
                        {v.violationNameVi}
                      </span>
                    </div>
                    <span className="font-extrabold text-[#EF4444] tabular-nums shrink-0">
                      -{v.pointsDeducted}đ
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <LevelLabel level={v.level} />
                    <span>{new Date(v.occurredAt).toLocaleString('vi-VN')}</span>
                    <span>
                      · GV: {v.reporterName}
                      {v.reporterSubject ? ` (${v.reporterSubject})` : ''}
                    </span>
                  </div>
                  {v.description && <p className="text-xs text-slate-600">{v.description}</p>}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Commitments */}
      {childCommitments.length > 0 && (
        <Card className="space-y-3">
          <h3 className="text-base font-bold text-[#172B4D] flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-[#2563EB]" />
            Cam kết rèn luyện cần phối hợp ({childCommitments.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {childCommitments.map((c) => (
              <div key={c.id} className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/60 space-y-2">
                <p className="text-sm font-semibold text-[#172B4D]">{c.content}</p>
                <p className="text-xs text-slate-500">Hạn theo dõi: {c.dueDate}</p>
                {c.parentConfirmed ? (
                  <p className="text-xs font-bold text-[#16A34A]">
                    ✓ Phụ huynh đã xác nhận {c.parentComment ? `· ${c.parentComment}` : ''}
                  </p>
                ) : (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      value={commitComment[c.id] || ''}
                      onChange={(e) => setCommitComment((p) => ({ ...p, [c.id]: e.target.value }))}
                      placeholder="Ý kiến phối hợp của gia đình..."
                      className={`${inputCls} text-xs min-h-[36px]`}
                    />
                    <Button
                      size="sm"
                      onClick={() =>
                        confirmCommitmentByParent(
                          c.id,
                          commitComment[c.id] || 'Gia đình đồng thuận và cùng nhắc nhở con.',
                        )
                      }
                    >
                      Đồng thuận
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
