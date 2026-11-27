import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  MessageSquare,
  ShieldAlert,
  Sliders,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  Button,
  Drawer,
  FieldLabel,
  inputCls,
  LevelLabel,
  ViolationStatusText,
} from './ui/Primitives';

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
              <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md">
                Tái phạm lần {record.repeatCount}
              </span>
            )}
          </div>
          <ViolationStatusText status={record.status} />
        </div>

        {/* Incident metadata */}
        <div className="space-y-4 text-sm">
          <div>
            <p className="text-xs font-medium text-slate-400">Hành vi ghi nhận</p>
            <p className="font-bold text-[#172B4D] mt-1">{record.violationNameVi}</p>
            <p className="text-xs text-slate-500 mt-0.5">{record.violationNameEn}</p>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <p className="text-xs text-slate-400">Học sinh</p>
              <button
                type="button"
                onClick={() => {
                  setSelectedViolationId(null);
                  navigate('student-profile', { studentId: record.studentId });
                }}
                className="font-bold text-[#3B82F6] hover:underline cursor-pointer text-left mt-0.5"
              >
                {record.studentName} ({record.studentCode})
              </button>
            </div>
            <div>
              <p className="text-xs text-slate-400">Điểm trừ tháng</p>
              <p className="font-bold text-[#172B4D] tabular-nums mt-0.5">
                {record.status === 'CANCELLED' ? '0 điểm (Đã hủy)' : `-${record.pointsDeducted} điểm`}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Địa điểm</p>
              <p className="font-semibold text-[#172B4D] mt-0.5">{record.location}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Người ghi nhận & Môn học</p>
              <p className="font-semibold text-[#172B4D] mt-0.5">
                {record.reporterName}
                {record.reporterSubject ? ` (${record.reporterSubject})` : ''}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <p className="text-xs text-slate-400">Mô tả chi tiết</p>
            <p className="text-slate-700 mt-1 leading-relaxed">{record.description || '—'}</p>
          </div>

          {record.parentMessageSent && (
            <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80">
              <p className="text-xs font-bold text-[#16A34A]">Nội dung thông báo đã gửi phụ huynh</p>
              <p className="text-xs text-slate-700 mt-1 leading-relaxed whitespace-pre-line">
                {record.parentMessageSent}
              </p>
            </div>
          )}

          {record.evidenceNote && (
            <div>
              <p className="text-xs text-slate-400">Minh chứng / Xác nhận</p>
              <p className="text-slate-700 mt-0.5">{record.evidenceNote}</p>
            </div>
          )}

          {codeDef?.guidance && (
            <div className="p-4 rounded-2xl bg-[#EAF2FF]/60 border border-blue-100">
              <p className="text-xs font-bold text-[#172B4D]">Hướng xử lý gợi ý</p>
              <p className="text-xs text-slate-700 mt-1 leading-relaxed">{codeDef.guidance}</p>
            </div>
          )}
        </div>

        {/* Actions for GVCN / Admin */}
        {canVerify && (
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <p className="text-xs font-bold text-[#172B4D]">
              Thao tác xác minh & điều chỉnh (bắt buộc nêu lý do)
            </p>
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
              <Button
                size="sm"
                variant="ghost"
                className="text-[#EF4444]"
                onClick={() => setActionMode('CANCEL')}
              >
                <XCircle className="w-3.5 h-3.5" />
                Hủy bản ghi
              </Button>
            </div>

            {actionMode !== 'NONE' && (
              <div className="p-4 rounded-2xl bg-[#F6F8FC] border border-slate-200/80 space-y-3">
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
          <p className="text-xs font-bold text-[#172B4D]">
            Giải trình học sinh & Phản hồi phụ huynh
          </p>

          {record.studentExplanation && (
            <div className="p-3.5 rounded-xl bg-[#F6F8FC] border border-slate-200/80 text-xs">
              <span className="font-bold text-[#172B4D]">Giải trình học sinh:</span>
              <p className="text-slate-700 mt-1 leading-relaxed">{record.studentExplanation}</p>
            </div>
          )}

          {record.parentFeedback && (
            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-xs">
              <span className="font-bold text-[#16A34A]">Phản hồi phụ huynh:</span>
              <p className="text-slate-700 mt-1 leading-relaxed">{record.parentFeedback}</p>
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
              <Button size="sm" variant="brand" onClick={handleSaveFeedback}>
                Lưu phản hồi
              </Button>
            )}
          </div>
        </div>

        {/* Timeline */}
        <div className="pt-4 border-t border-slate-100">
          <p className="text-xs font-bold text-[#172B4D] mb-3.5 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            Tiến trình xử lý sự việc
          </p>
          <div className="relative pl-4 space-y-4 before:absolute before:left-[5px] before:top-1.5 before:bottom-1.5 before:w-px before:bg-slate-200">
            {(record.timeline ?? [
              { at: record.occurredAt, actor: record.reporterName, label: 'Ghi nhận sự việc' },
            ]).map((ev, idx) => (
              <div key={idx} className="relative text-xs">
                <div className="absolute -left-4 top-1 w-2.5 h-2.5 rounded-full bg-[#3B82F6] ring-4 ring-white" />
                <p className="font-bold text-[#172B4D]">
                  {ev.label} <span className="font-normal text-slate-400">· {ev.actor}</span>
                </p>
                {ev.detail && <p className="text-slate-600 mt-0.5 leading-relaxed">{ev.detail}</p>}
                <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                  {new Date(ev.at).toLocaleString('vi-VN')}
                </p>
              </div>
            ))}
          </div>
        </div>

        {record.adjustReason && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200/80 text-xs flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-amber-900">Lý do cập nhật gần nhất:</span>{' '}
              <span className="text-amber-800">{record.adjustReason}</span>
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
};
