import React, { useMemo, useState } from 'react';
import { RefreshCw, Sliders } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getCurrentMonthKey, getScoreTier } from '../types';
import { Avatar, Button, Card, FieldLabel, inputCls, Modal, ProgressBar } from '../components/ui/Primitives';

export const ScoresPage: React.FC = () => {
  const {
    visibleStudents,
    visibleClasses,
    studentMetricsMap,
    scoreAdjustments,
    settings,
    activeUser,
    navigate,
    createScoreAdjustment,
    resetMonthlyScores,
  } = useApp();

  const [classFilter, setClassFilter] = useState('ALL');
  const [adjustModalStudentId, setAdjustModalStudentId] = useState<string | null>(null);
  const [delta, setDelta] = useState<string>('3');
  const [reason, setReason] = useState('');
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetReason, setResetReason] = useState('Chốt bảng điểm hành vi cuối tháng và lưu trữ lịch sử.');

  const isAdmin = activeUser?.role === 'ADMIN';
  const monthKey = getCurrentMonthKey();

  const rows = useMemo(() => {
    return visibleStudents
      .filter((s) => classFilter === 'ALL' || s.classId === classFilter)
      .map((s) => studentMetricsMap[s.id])
      .filter((m): m is NonNullable<typeof m> => Boolean(m))
      .sort((a, b) => a.currentScore - b.currentScore);
  }, [visibleStudents, classFilter, studentMetricsMap]);

  const counts = useMemo(() => {
    const good = rows.filter((r) => r.currentScore >= settings.goodThreshold).length;
    const adjust = rows.filter(
      (r) => r.currentScore < settings.goodThreshold && r.currentScore >= settings.adjustThreshold,
    ).length;
    const warning = rows.filter(
      (r) => r.currentScore < settings.adjustThreshold && r.currentScore >= settings.warningThreshold,
    ).length;
    const critical = rows.filter((r) => r.currentScore < settings.warningThreshold).length;
    return { good, adjust, warning, critical };
  }, [rows, settings]);

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustModalStudentId || !reason.trim()) return;
    await createScoreAdjustment({
      studentId: adjustModalStudentId,
      delta: Number(delta) || 0,
      reason: reason.trim(),
      monthKey,
    });
    setAdjustModalStudentId(null);
    setReason('');
    setDelta('3');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D] tracking-tight">Quản lý điểm hành vi tháng {monthKey}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Công thức: Điểm tháng = {settings.monthlyBaseScore} – Tổng điểm trừ trong tháng + Điều chỉnh có lý do. Ngưỡng điểm chỉ là gợi ý hỗ trợ giáo dục.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className={inputCls}>
            <option value="ALL">Tất cả lớp</option>
            {visibleClasses.map((c) => (
              <option key={c.id} value={c.id}>
                Lớp {c.code}
              </option>
            ))}
          </select>
          {isAdmin && (
            <Button variant="secondary" onClick={() => setResetModalOpen(true)}>
              <RefreshCw className="w-4 h-4" />
              Chốt kỳ & Reset tháng
            </Button>
          )}
        </div>
      </div>

      {/* 4 Educational Threshold Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <p className="text-xs font-semibold text-[#16A34A]">Tốt ({settings.goodThreshold}–100 đ)</p>
          <p className="text-2xl font-extrabold text-[#172B4D] tabular-nums mt-2">{counts.good} HS</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold text-[#3B82F6]">
            Cần điều chỉnh ({settings.adjustThreshold}–{settings.goodThreshold - 1} đ)
          </p>
          <p className="text-2xl font-extrabold text-[#172B4D] tabular-nums mt-2">{counts.adjust} HS</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold text-amber-700">
            Cảnh báo ({settings.warningThreshold}–{settings.adjustThreshold - 1} đ)
          </p>
          <p className="text-2xl font-extrabold text-[#172B4D] tabular-nums mt-2">{counts.warning} HS</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold text-[#EF4444]">Đặc biệt cần quan tâm (&lt;{settings.warningThreshold} đ)</p>
          <p className="text-2xl font-extrabold text-[#172B4D] tabular-nums mt-2">{counts.critical} HS</p>
        </Card>
      </div>

      {/* Score Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                <th className="py-3 px-4">Học sinh</th>
                <th className="py-3 px-4 text-right">Đầu tháng</th>
                <th className="py-3 px-4 text-right">Điểm trừ</th>
                <th className="py-3 px-4 text-right">Điều chỉnh</th>
                <th className="py-3 px-4 w-44">Điểm hiện tại</th>
                <th className="py-3 px-4">Gợi ý hỗ trợ</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {rows.map((m) => {
                const tier = getScoreTier(m.currentScore, settings);
                const tone =
                  tier.tone === 'success'
                    ? 'success'
                    : tier.tone === 'info'
                      ? 'blue'
                      : tier.tone === 'warning'
                        ? 'warning'
                        : 'danger';
                return (
                  <tr key={m.student.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <Avatar name={m.student.fullName} size="sm" />
                        <div>
                          <button
                            type="button"
                            onClick={() => navigate('student-profile', { studentId: m.student.id })}
                            className="font-bold text-[#172B4D] hover:text-[#3B82F6] cursor-pointer text-left"
                          >
                            {m.student.fullName}
                          </button>
                          <div className="text-xs text-slate-500">
                            {m.student.studentCode} · Lớp {m.student.className}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-500">{settings.monthlyBaseScore}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold text-red-600">
                      -{m.deductedThisMonth}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold text-[#16A34A]">
                      {m.adjustedThisMonth >= 0 ? `+${m.adjustedThisMonth}` : m.adjustedThisMonth}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-extrabold text-[#172B4D] tabular-nums">{m.currentScore} / 100</span>
                      </div>
                      <ProgressBar value={m.currentScore} tone={tone} />
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-700">{tier.label}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {isAdmin ? (
                        <Button size="sm" variant="secondary" onClick={() => setAdjustModalStudentId(m.student.id)}>
                          <Sliders className="w-3.5 h-3.5" />
                          Điều chỉnh
                        </Button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => navigate('student-profile', { studentId: m.student.id })}
                          className="text-xs font-semibold text-[#3B82F6] hover:underline cursor-pointer"
                        >
                          Xem chi tiết
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Adjustment History */}
      <Card>
        <h2 className="text-base font-bold text-[#172B4D] mb-3">Lịch sử điều chỉnh điểm (Audit)</h2>
        {scoreAdjustments.length === 0 ? (
          <p className="text-sm text-slate-500">Chưa có bản ghi điều chỉnh điểm nào trong tháng.</p>
        ) : (
          <div className="space-y-2.5">
            {scoreAdjustments.map((adj) => (
              <div key={adj.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200/80 text-xs">
                <div>
                  <span className="font-bold text-[#172B4D]">{adj.studentName}</span>
                  <span className="text-slate-400 mx-1.5">·</span>
                  <span className={`font-bold tabular-nums ${adj.delta >= 0 ? 'text-[#16A34A]' : 'text-red-600'}`}>
                    {adj.delta >= 0 ? `+${adj.delta}` : adj.delta} điểm
                  </span>
                  <p className="text-slate-600 mt-0.5">Lý do: {adj.reason}</p>
                </div>
                <span className="text-slate-400 tabular-nums shrink-0">Tháng {adj.monthKey}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Adjust Score Modal */}
      <Modal
        open={Boolean(adjustModalStudentId)}
        onClose={() => setAdjustModalStudentId(null)}
        title="Điều chỉnh điểm hành vi có lý do"
        subtitle="Mọi điều chỉnh đều được lưu vết trong Audit Log, không ghi đè dữ liệu sự việc gốc."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAdjust} className="space-y-4">
          <div>
            <FieldLabel required>Mức điều chỉnh (+ cộng ghi nhận tiến bộ / - trừ bổ sung)</FieldLabel>
            <input
              type="number"
              min={-50}
              max={50}
              required
              value={delta}
              onChange={(e) => setDelta(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <FieldLabel required>Lý do điều chỉnh bắt buộc</FieldLabel>
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ví dụ: Ghi nhận nỗ lực khắc phục và hoàn thành xuất sắc cam kết tuần..."
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAdjustModalStudentId(null)}>
              Hủy
            </Button>
            <Button type="submit" disabled={!reason.trim()}>
              Lưu điều chỉnh
            </Button>
          </div>
        </form>
      </Modal>

      {/* Monthly Reset Modal */}
      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Chốt kỳ điểm tháng & Lưu lịch sử"
        subtitle="Điểm tháng hiện tại sẽ được lưu vào lịch sử từng học sinh; toàn bộ sự việc cũ vẫn được bảo toàn."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div>
            <FieldLabel required>Ghi chú chốt kỳ</FieldLabel>
            <textarea
              rows={2}
              value={resetReason}
              onChange={(e) => setResetReason(e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setResetModalOpen(false)}>
              Hủy
            </Button>
            <Button
              onClick={async () => {
                await resetMonthlyScores(resetReason);
                setResetModalOpen(false);
              }}
            >
              Xác nhận chốt kỳ
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
