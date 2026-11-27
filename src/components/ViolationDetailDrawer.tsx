import React, { useState } from 'react';
import { CheckCircle2, Clock, MessageSquare, ShieldAlert, Sliders, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Button, Drawer, FieldLabel, inputCls, LevelLabel, ViolationStatusText } from './ui/Primitives';

export const ViolationDetailDrawer: React.FC = () => {
  const {
    selectedViolationId,
    setSelectedViolationId,
    violationRecords,
    violationCodes,
    activeUser,
    updateViolationStatus,
    addViolationFeedback,
    navigate,
  } = useApp();

  const record = violationRecords.find((v) => v.id === selectedViolationId);
  const codeDef = violationCodes.find((c) => c.id === record?.violationCodeId);

  const [actionMode, setActionMode] = useState<'NONE' | 'VERIFY' | 'ADJUST' | 'EXPLAIN_REQ' | 'CANCEL'>('NONE');
  const [reason, setReason] = useState('');
  const [adjustedPoints, setAdjustedPoints] = useState<string>('');
  const [explanationInput, setExplanationInput] = useState('');
  const [parentReplyInput, setParentReplyInput] = useState('');

  if (!record) return null;

  const role = activeUser?.role ?? 'ADMIN';
  const canVerify = (role === 'ADMIN' || role === 'GVCN') && record.status !== 'CANCELLED';
  const canParentRespond = role === 'PARENT' || role === 'ADMIN';

  const submitAction = async () => {
    if (!reason.trim()) return;
    if (actionMode === 'VERIFY') {
      await updateViolationStatus(record.id, 'VERIFIED', reason.trim());
    } else if (actionMode === 'ADJUST') {
      const pts = Number(adjustedPoints);
      await updateViolationStatus(record.id, 'ADJUSTED', reason.trim(), {
        pointsDeducted: Number.isNaN(pts) ? record.pointsDeducted : Math.max(0, Math.min(100, pts)),
      });
    } else if (actionMode === 'EXPLAIN_REQ') {
      await updateViolationStatus(record.id, 'EXPLANATION_REQUESTED', reason.trim());
    } else if (actionMode === 'CANCEL') {
      await updateViolationStatus(record.id, 'CANCELLED', reason.trim(), { pointsDeducted: 0 });
    }
    setActionMode('NONE');
    setReason('');
    setAdjustedPoints('');
  };

  const handleSaveFeedback = async () => {
    if (!explanationInput.trim() && !parentReplyInput.trim()) return;
    await addViolationFeedback(record.id, {
      ...(explanationInput.trim() ? { studentExplanation: explanationInput.trim() } : {}),
      ...(parentReplyInput.trim() ? { parentFeedback: parentReplyInput.trim() } : {}),
    });
    setExplanationInput('');
    setParentReplyInput('');
  };

  return (
    <Drawer
      open={Boolean(selectedViolationId)}
      onClose={() => {
        setSelectedViolationId(null);
        setActionMode('NONE');
      }}
      title={`Chi tiết sự việc ${record.recordCode}`}
      subtitle={`${record.studentName} · Lớp ${record.className} · ${new Date(record.occurredAt).toLocaleString('vi-VN')}`}
    >
      <div className="space-y-6">
        {/* Top summary */}
        <div className="flex items-center justify-between flex-wrap gap-2 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-bold text-[#172B4D]">{record.violationCode}</span>
            <LevelLabel level={record.level} />
            {record.isRepeat && (
              <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md">
                Tái phạm lần {record.repeatCount}
              </span>
            )}
          </div>
          <ViolationStatusText status={record.status} />
        </div>

        {/* Incident metadata */}
        <div className="space-y-3 text-sm">
          <div>
            <p className="text-xs text-slate-500">Hành vi ghi nhận</p>
            <p className="font-semibold text-[#172B4D] mt-0.5">{record.violationNameVi}</p>
            <p className="text-xs text-slate-500">{record.violationNameEn}</p>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div>
              <p className="text-xs text-slate-500">Học sinh</p>
              <button
                type="button"
                onClick={() => {
                  setSelectedViolationId(null);
                  navigate('student-profile', { studentId: record.studentId });
                }}
                className="font-semibold text-[#3B82F6] hover:underline cursor-pointer text-left"
              >
                {record.studentName} ({record.studentCode})
              </button>
            </div>
            <div>
              <p className="text-xs text-slate-500">Điểm trừ tháng</p>
              <p className="font-bold text-[#172B4D] tabular-nums">
                {record.status === 'CANCELLED' ? '0 điểm (Đã hủy)' : `-${record.pointsDeducted} điểm`}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Địa điểm</p>
              <p className="font-medium text-[#172B4D]">{record.location}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Người ghi nhận</p>
              <p className="font-medium text-[#172B4D]">{record.reporterName}</p>
            </div>
          </div>

          <div className="pt-2">
            <p className="text-xs text-slate-500">Mô tả khách quan</p>
            <p className="text-slate-700 mt-1 leading-relaxed">{record.description || '—'}</p>
          </div>

          {record.evidenceNote && (
            <div>
              <p className="text-xs text-slate-500">Minh chứng / Xác nhận</p>
              <p className="text-slate-700 mt-0.5">{record.evidenceNote}</p>
            </div>
          )}

          {codeDef?.guidance && (
            <div className="p-3.5 rounded-xl bg-[#EAF2FF]/60 border border-blue-100">
              <p className="text-xs font-semibold text-[#172B4D]">Hướng xử lý giáo dục gợi ý</p>
              <p className="text-xs text-slate-700 mt-1 leading-relaxed">{codeDef.guidance}</p>
            </div>
          )}
        </div>

        {/* Actions for GVCN / Admin */}
        {canVerify && (
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <p className="text-xs font-semibold text-[#172B4D]">Thao tác xác minh & điều chỉnh (bắt buộc nêu lý do)</p>
            <div className="flex flex-wrap gap-2">
              {record.status !== 'VERIFIED' && (
                <Button size="sm" variant="success" onClick={() => setActionMode('VERIFY')}>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Xác minh
                </Button>
              )}
              <Button size="sm" variant="secondary" onClick={() => setActionMode('EXPLAIN_REQ')}>
                <MessageSquare className="w-3.5 h-3.5" />
                Yêu cầu giải trình
              </Button>
              {role === 'ADMIN' && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setAdjustedPoints(String(record.pointsDeducted));
                    setActionMode('ADJUST');
                  }}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  Điều chỉnh điểm
                </Button>
              )}
              <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setActionMode('CANCEL')}>
                <XCircle className="w-3.5 h-3.5" />
                Hủy bản ghi
              </Button>
            </div>

            {actionMode !== 'NONE' && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                {actionMode === 'ADJUST' && (
                  <div>
                    <FieldLabel required>Điểm trừ sau điều chỉnh</FieldLabel>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={adjustedPoints}
                      onChange={(e) => setAdjustedPoints(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                )}
                <div>
                  <FieldLabel required>Lý do thực hiện (lưu Audit Log)</FieldLabel>
                  <textarea
                    rows={2}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Ghi rõ căn cứ xác minh, điều chỉnh hoặc hủy bản ghi..."
                    className={inputCls}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setActionMode('NONE')}>
                    Hủy
                  </Button>
                  <Button size="sm" disabled={!reason.trim()} onClick={submitAction}>
                    Xác nhận lưu
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Student Explanation & Parent Feedback */}
        <div className="pt-4 border-t border-slate-100 space-y-3">
          <p className="text-xs font-semibold text-[#172B4D]">Giải trình học sinh & Phản hồi phụ huynh</p>

          {record.studentExplanation && (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
              <span className="font-semibold text-[#172B4D]">Giải trình học sinh:</span>
              <p className="text-slate-700 mt-1">{record.studentExplanation}</p>
            </div>
          )}

          {record.parentFeedback && (
            <div className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-200 text-xs">
              <span className="font-semibold text-[#16A34A]">Phản hồi phụ huynh:</span>
              <p className="text-slate-700 mt-1">{record.parentFeedback}</p>
            </div>
          )}

          <div className="space-y-2.5">
            {(role === 'GVCN' || role === 'ADMIN') && (
              <div>
                <FieldLabel>Ghi nhận giải trình từ học sinh</FieldLabel>
                <input
                  type="text"
                  value={explanationInput}
                  onChange={(e) => setExplanationInput(e.target.value)}
                  placeholder="Nhập nội dung trình bày của học sinh..."
                  className={inputCls}
                />
              </div>
            )}
            {canParentRespond && (
              <div>
                <FieldLabel>Ý kiến phối hợp từ phụ huynh</FieldLabel>
                <input
                  type="text"
                  value={parentReplyInput}
                  onChange={(e) => setParentReplyInput(e.target.value)}
                  placeholder="Nhập ý kiến trao đổi cùng giáo viên chủ nhiệm..."
                  className={inputCls}
                />
              </div>
            )}
            {(explanationInput.trim() || parentReplyInput.trim()) && (
              <Button size="sm" onClick={handleSaveFeedback}>
                Lưu phản hồi
              </Button>
            )}
          </div>
        </div>

        {/* Timeline */}
        <div className="pt-4 border-t border-slate-100">
          <p className="text-xs font-semibold text-[#172B4D] mb-3 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            Tiến trình xử lý sự việc
          </p>
          <div className="space-y-3">
            {(record.timeline ?? [
              { at: record.occurredAt, actor: record.reporterName, label: 'Ghi nhận sự việc' },
            ]).map((ev, idx) => (
              <div key={idx} className="flex gap-3 text-xs">
                <div className="w-1.5 h-1.5 rounded-full bg-[#3B82F6] mt-1.5 shrink-0" />
                <div>
                  <p className="font-semibold text-[#172B4D]">
                    {ev.label} <span className="font-normal text-slate-400">· {ev.actor}</span>
                  </p>
                  {ev.detail && <p className="text-slate-600 mt-0.5">{ev.detail}</p>}
                  <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                    {new Date(ev.at).toLocaleString('vi-VN')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {record.adjustReason && (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-amber-900">Lý do cập nhật gần nhất:</span>{' '}
              <span className="text-amber-800">{record.adjustReason}</span>
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
};
