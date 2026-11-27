import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, MapPin, Search, ShieldAlert, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { QUICK_LOCATIONS, ViolationLevel } from '../types';
import { Avatar, Button, FieldLabel, inputCls, LevelLabel, Modal } from './ui/Primitives';

export const QuickEntryModal: React.FC = () => {
  const {
    quickEntryOpen,
    setQuickEntryOpen,
    visibleStudents,
    violationCodes,
    activeUser,
    createViolationRecords,
  } = useApp();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [studentQuery, setStudentQuery] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [levelFilter, setLevelFilter] = useState<ViolationLevel | 'ALL'>('ALL');
  const [codeQuery, setCodeQuery] = useState('');
  const [selectedCodeId, setSelectedCodeId] = useState<string>('');
  const [occurredAt, setOccurredAt] = useState(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  });
  const [location, setLocation] = useState('Lớp học');
  const [description, setDescription] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const resetForm = () => {
    setStep(1);
    setStudentQuery('');
    setSelectedStudentIds([]);
    setLevelFilter('ALL');
    setCodeQuery('');
    setSelectedCodeId('');
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    setOccurredAt(now.toISOString().slice(0, 16));
    setLocation('Lớp học');
    setDescription('');
    setEvidenceNote('');
    setNote('');
  };

  const handleClose = () => {
    setQuickEntryOpen(false);
    resetForm();
  };

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    return visibleStudents
      .filter((s) => s.status === 'ACTIVE')
      .filter(
        (s) =>
          !q ||
          s.fullName.toLowerCase().includes(q) ||
          s.studentCode.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q),
      );
  }, [visibleStudents, studentQuery]);

  const filteredCodes = useMemo(() => {
    const q = codeQuery.trim().toLowerCase();
    return violationCodes
      .filter((c) => c.status === 'ACTIVE')
      .filter((c) => levelFilter === 'ALL' || c.level === levelFilter)
      .filter(
        (c) =>
          !q ||
          c.code.toLowerCase().includes(q) ||
          c.nameVi.toLowerCase().includes(q) ||
          c.nameEn.toLowerCase().includes(q) ||
          c.groupName.toLowerCase().includes(q),
      );
  }, [violationCodes, levelFilter, codeQuery]);

  const selectedCode = violationCodes.find((c) => c.id === selectedCodeId);
  const selectedStudents = visibleStudents.filter((s) => selectedStudentIds.includes(s.id));

  const toggleStudent = (id: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSubmit = async () => {
    if (!selectedCode || selectedStudentIds.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      await createViolationRecords({
        studentIds: selectedStudentIds,
        violationCodeId: selectedCode.id,
        occurredAt: new Date(occurredAt).toISOString(),
        location,
        description: description || selectedCode.nameVi,
        evidenceNote,
        note,
      });
      handleClose();
    } finally {
      setSubmitting(false);
    }
  };

  const steps = [
    { id: 1, label: '1. Học sinh' },
    { id: 2, label: '2. Mã hành vi' },
    { id: 3, label: '3. Chi tiết' },
    { id: 4, label: '4. Xác nhận' },
  ] as const;

  return (
    <Modal
      open={quickEntryOpen}
      onClose={handleClose}
      title="Ghi nhận hành vi nhanh"
      subtitle="Hoàn tất trong 10–15 giây · Dữ liệu hỗ trợ giáo dục và phối hợp kịp thời"
      maxWidth="max-w-3xl"
    >
      {/* Step progress */}
      <div className="grid grid-cols-4 gap-2 mb-5">
        {steps.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              if (s.id === 1) setStep(1);
              if (s.id === 2 && selectedStudentIds.length > 0) setStep(2);
              if (s.id === 3 && selectedStudentIds.length > 0 && selectedCodeId) setStep(3);
              if (s.id === 4 && selectedStudentIds.length > 0 && selectedCodeId) setStep(4);
            }}
            className={`text-left px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
              step === s.id
                ? 'border-[#3B82F6] bg-[#EAF2FF] text-[#172B4D]'
                : step > s.id
                  ? 'border-emerald-200 bg-emerald-50/50 text-[#16A34A]'
                  : 'border-slate-200 text-slate-400'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* STEP 1: SELECT STUDENTS */}
      {step === 1 && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={studentQuery}
              onChange={(e) => setStudentQuery(e.target.value)}
              placeholder="Tìm nhanh theo tên học sinh, mã HS hoặc tên lớp (ví dụ: Gia Bảo, 10A1)..."
              className={`${inputCls} pl-9`}
              autoFocus
            />
          </div>

          {selectedStudents.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#172B4D] bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">
              <Users className="w-3.5 h-3.5 text-[#3B82F6]" />
              <span className="font-semibold">Đã chọn {selectedStudents.length} học sinh</span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-600">
                {selectedStudents.map((s) => `${s.fullName} (${s.className})`).join(', ')}
              </span>
            </div>
          )}

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {filteredStudents.map((stu) => {
              const checked = selectedStudentIds.includes(stu.id);
              return (
                <button
                  key={stu.id}
                  type="button"
                  onClick={() => toggleStudent(stu.id)}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                    checked ? 'bg-[#EAF2FF]/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={stu.fullName} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#172B4D] truncate">{stu.fullName}</div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {stu.studentCode} · Lớp {stu.className} · {stu.grade}
                      </div>
                    </div>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                      checked ? 'bg-[#3B82F6] border-[#3B82F6] text-white' : 'border-slate-300'
                    }`}
                  >
                    {checked && <Check className="w-3.5 h-3.5" />}
                  </div>
                </button>
              );
            })}
            {filteredStudents.length === 0 && (
              <div className="py-8 text-center text-sm text-slate-500">Không tìm thấy học sinh phù hợp.</div>
            )}
          </div>
          <p className="text-xs text-slate-500">
            Có thể chọn nhiều học sinh cùng lúc; hệ thống sẽ tự động tạo bản ghi riêng cho từng học sinh.
          </p>
        </div>
      )}

      {/* STEP 2: SELECT LEVEL & CODE */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
            {(['ALL', 1, 2, 3, 4] as const).map((lv) => (
              <button
                key={String(lv)}
                type="button"
                onClick={() => setLevelFilter(lv)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  levelFilter === lv ? 'bg-white text-[#172B4D] shadow-sm' : 'text-slate-600 hover:text-[#172B4D]'
                }`}
              >
                {lv === 'ALL' ? 'Tất cả 4 cấp độ' : `Cấp độ ${lv}`}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={codeQuery}
              onChange={(e) => setCodeQuery(e.target.value)}
              placeholder="Tìm mã lỗi, tên tiếng Việt hoặc tiếng Anh..."
              className={`${inputCls} pl-9`}
            />
          </div>

          <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
            {filteredCodes.map((vc) => {
              const active = selectedCodeId === vc.id;
              return (
                <button
                  key={vc.id}
                  type="button"
                  onClick={() => {
                    setSelectedCodeId(vc.id);
                    setStep(3);
                  }}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'border-[#3B82F6] bg-[#EAF2FF]/60'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#172B4D]">{vc.code}</span>
                      <LevelLabel level={vc.level} />
                      <span className="text-xs text-slate-500">{vc.groupName}</span>
                    </div>
                    <span className="text-xs font-semibold tabular-nums text-slate-700">
                      {vc.points >= 0 ? `-${vc.points} điểm` : 'Chưa cấu hình điểm'}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#172B4D] mt-1.5">{vc.nameVi}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{vc.nameEn}</p>
                  <p className="text-xs text-slate-600 mt-1.5">
                    <span className="font-medium text-[#172B4D]">Hướng xử lý:</span> {vc.guidance}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 3: DETAILS */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Thời điểm ghi nhận</FieldLabel>
              <input
                type="datetime-local"
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel>Người ghi nhận</FieldLabel>
              <input
                type="text"
                value={activeUser?.displayName || ''}
                disabled
                className={`${inputCls} bg-slate-50 text-slate-500`}
              />
            </div>
          </div>

          <div>
            <FieldLabel required>Địa điểm (Chọn nhanh)</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {QUICK_LOCATIONS.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setLocation(loc)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    location === loc
                      ? 'bg-[#172B4D] text-white border-[#172B4D]'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5" />
                  {loc}
                </button>
              ))}
            </div>
          </div>

          <div>
            <FieldLabel>Mô tả khách quan sự việc</FieldLabel>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mô tả ngắn gọn, trung lập, tránh phán xét..."
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel>Minh chứng / Nguồn xác nhận</FieldLabel>
              <input
                type="text"
                value={evidenceNote}
                onChange={(e) => setEvidenceNote(e.target.value)}
                placeholder="Ví dụ: Ghi nhận trực tiếp trong giờ Vật lý..."
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel>Ghi chú hỗ trợ GVCN</FieldLabel>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ghi chú thêm về thái độ hợp tác của học sinh..."
                className={inputCls}
              />
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: REVIEW SUMMARY */}
      {step === 4 && selectedCode && (
        <div className="space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-sm">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-semibold text-slate-500">Học sinh ({selectedStudents.length})</span>
              <span className="font-semibold text-[#172B4D]">
                {selectedStudents.map((s) => `${s.fullName} (${s.className})`).join(', ')}
              </span>
            </div>
            <div className="flex items-center justify-between flex-wrap gap-2 border-t border-slate-200/70 pt-2.5">
              <span className="text-xs font-semibold text-slate-500">Mã hành vi</span>
              <span className="flex items-center gap-2 font-semibold text-[#172B4D]">
                <span className="font-mono">{selectedCode.code}</span>
                <LevelLabel level={selectedCode.level} />
              </span>
            </div>
            <div className="border-t border-slate-200/70 pt-2.5">
              <p className="text-xs font-semibold text-slate-500">Nội dung hành vi</p>
              <p className="font-semibold text-[#172B4D] mt-0.5">{selectedCode.nameVi}</p>
            </div>
            <div className="grid grid-cols-3 gap-3 border-t border-slate-200/70 pt-2.5 text-xs">
              <div>
                <p className="text-slate-500">Điểm trừ cấu hình</p>
                <p className="font-bold text-[#172B4D] tabular-nums mt-0.5">
                  {selectedCode.points >= 0 ? `-${selectedCode.points} điểm` : 'Chưa cấu hình (0đ)'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Địa điểm</p>
                <p className="font-semibold text-[#172B4D] mt-0.5">{location}</p>
              </div>
              <div>
                <p className="text-slate-500">Thời gian</p>
                <p className="font-semibold text-[#172B4D] tabular-nums mt-0.5">
                  {new Date(occurredAt).toLocaleString('vi-VN')}
                </p>
              </div>
            </div>
          </div>

          {selectedCode.level >= 3 && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <p>
                Sự việc cấp độ {selectedCode.level} sẽ được chuyển tới <strong>GVCN xác minh</strong> trước khi gửi thông báo chính thức đến phụ huynh theo quy trình giáo dục của nhà trường.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Footer buttons */}
      <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
        <div>
          {step > 1 && (
            <Button variant="secondary" onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}>
              <ChevronLeft className="w-4 h-4" />
              Quay lại
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={handleClose}>
            Hủy
          </Button>
          {step < 4 ? (
            <Button
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
              disabled={
                (step === 1 && selectedStudentIds.length === 0) ||
                (step === 2 && !selectedCodeId)
              }
            >
              Tiếp tục
              <ChevronRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button onClick={handleSubmit} disabled={submitting}>
              {submitting ? 'Đang lưu...' : `Lưu ${selectedStudents.length} bản ghi`}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
};
