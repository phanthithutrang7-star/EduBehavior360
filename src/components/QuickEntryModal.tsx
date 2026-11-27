import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Search,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { QUICK_LOCATIONS, ViolationLevel } from '../types';
import { Avatar, FieldLabel, inputCls, LevelLabel } from './ui/Primitives';

const STEPS = [
  { id: 1 as const, short: 'Học sinh', title: 'Chọn học sinh' },
  { id: 2 as const, short: 'Hành vi', title: 'Chọn mã hành vi' },
  { id: 3 as const, short: 'Địa điểm', title: 'Thời gian & Địa điểm' },
  { id: 4 as const, short: 'Xác nhận', title: 'Xác nhận & Lưu' },
];

const getLocalNowInput = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
};

export const QuickEntryModal: React.FC = () => {
  const {
    quickEntryOpen,
    setQuickEntryOpen,
    currentPage,
    selectedStudentId,
    visibleStudents,
    visibleClasses,
    studentMetricsMap,
    violationCodes,
    activeUser,
    createViolationRecords,
  } = useApp();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [studentQuery, setStudentQuery] = useState('');
  const [classQuickFilter, setClassQuickFilter] = useState<string>('ALL');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [levelFilter, setLevelFilter] = useState<ViolationLevel | 'ALL'>('ALL');
  const [codeQuery, setCodeQuery] = useState('');
  const [selectedCodeId, setSelectedCodeId] = useState<string>('');
  const [occurredAt, setOccurredAt] = useState<string>(getLocalNowInput);
  const [editingTime, setEditingTime] = useState(false);
  const [location, setLocation] = useState('Lớp học');
  const [description, setDescription] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [note, setNote] = useState('');
  const [showOptionalNotes, setShowOptionalNotes] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Auto-refresh timestamp and pre-select student if opened from Student Profile 360
  useEffect(() => {
    if (quickEntryOpen) {
      setOccurredAt(getLocalNowInput());
      setEditingTime(false);
      if (currentPage === 'student-profile' && selectedStudentId) {
        setSelectedStudentIds([selectedStudentId]);
      }
    }
  }, [quickEntryOpen, currentPage, selectedStudentId]);

  const resetForm = () => {
    setStep(1);
    setStudentQuery('');
    setClassQuickFilter('ALL');
    setSelectedStudentIds([]);
    setLevelFilter('ALL');
    setCodeQuery('');
    setSelectedCodeId('');
    setOccurredAt(getLocalNowInput());
    setEditingTime(false);
    setLocation('Lớp học');
    setDescription('');
    setEvidenceNote('');
    setNote('');
    setShowOptionalNotes(false);
  };

  const handleClose = () => {
    setQuickEntryOpen(false);
    resetForm();
  };

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    return visibleStudents
      .filter((s) => s.status === 'ACTIVE')
      .filter((s) => classQuickFilter === 'ALL' || s.classId === classQuickFilter)
      .filter(
        (s) =>
          !q ||
          s.fullName.toLowerCase().includes(q) ||
          s.studentCode.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q),
      );
  }, [visibleStudents, classQuickFilter, studentQuery]);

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

  if (!quickEntryOpen) return null;

  const canGoStep = (target: 1 | 2 | 3 | 4) => {
    if (target === 1) return true;
    if (target === 2) return selectedStudentIds.length > 0;
    return selectedStudentIds.length > 0 && Boolean(selectedCodeId);
  };

  const deductionValue = selectedCode && selectedCode.points >= 0 ? selectedCode.points : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F1E38]/55 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Ghi nhận hành vi nhanh"
    >
      <div className="fixed inset-0" onClick={handleClose} />

      {/* Mobile-First Native Sheet Container (Full-height on mobile, crisp focused modal on desktop) */}
      <div className="relative z-10 w-full sm:max-w-xl bg-white h-[94dvh] sm:h-auto sm:max-h-[90vh] rounded-t-[24px] sm:rounded-[20px] shadow-2xl border border-slate-200/80 flex flex-col overflow-hidden animate-eb-sheet">
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300" />
        </div>

        {/* Sticky Top Header + Visual 4-Step Progress Stepper */}
        <div className="px-4 sm:px-6 pt-3 sm:pt-5 pb-4 border-b border-slate-100 bg-white shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#172B4D] tracking-tight font-display">
                Ghi nhận hành vi nhanh
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Bước {step}/4 · {STEPS[step - 1].title} · Tối ưu 10–15 giây
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Đóng"
              className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-[#172B4D] hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 4-Step Connected Stepper */}
          <div className="mt-4">
            <div className="grid grid-cols-4 gap-2">
              {STEPS.map((s) => {
                const isDone = step > s.id;
                const isActive = step === s.id;
                const clickable = canGoStep(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={!clickable}
                    onClick={() => clickable && setStep(s.id)}
                    className={`flex flex-col items-start gap-1.5 text-left transition-all ${
                      clickable ? 'cursor-pointer' : 'cursor-not-allowed opacity-55'
                    }`}
                  >
                    <div
                      className={`w-full h-1.5 rounded-full transition-all duration-200 ${
                        isDone
                          ? 'bg-[#16A34A]'
                          : isActive
                            ? 'bg-[#3B82F6]'
                            : 'bg-slate-200'
                      }`}
                    />
                    <div className="flex items-center gap-1 min-w-0">
                      <span
                        className={`w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 tabular-nums ${
                          isDone
                            ? 'bg-[#16A34A] text-white'
                            : isActive
                              ? 'bg-[#3B82F6] text-white'
                              : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {isDone ? <Check className="w-2.5 h-2.5" /> : s.id}
                      </span>
                      <span
                        className={`text-[11px] font-semibold truncate ${
                          isActive
                            ? 'text-[#172B4D]'
                            : isDone
                              ? 'text-[#16A34A]'
                              : 'text-slate-400'
                        }`}
                      >
                        {s.short}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Scrollable Middle Stretch Zone */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 bg-[#F6F8FC]/60">
          {/* STEP 1: SEARCH & SELECT STUDENTS */}
          {step === 1 && (
            <div className="space-y-3.5 animate-eb-fade">
              {/* Large Touch Search Input */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  placeholder="Nhập tên, mã học sinh hoặc lớp (vd: Gia Bảo, 10A1)..."
                  className="w-full h-12 pl-10 pr-10 rounded-xl bg-white border border-slate-200/95 text-sm text-[#172B4D] placeholder:text-slate-400 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/15 shadow-xs"
                  autoFocus
                />
                {studentQuery && (
                  <button
                    type="button"
                    onClick={() => setStudentQuery('')}
                    aria-label="Xóa tìm kiếm"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* 1-Tap Class Quick Filter Bar */}
              {visibleClasses.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  <button
                    type="button"
                    onClick={() => setClassQuickFilter('ALL')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer min-h-[36px] ${
                      classQuickFilter === 'ALL'
                        ? 'bg-[#172B4D] text-white'
                        : 'bg-white text-slate-600 border border-slate-200/90 hover:bg-slate-50'
                    }`}
                  >
                    Tất cả lớp
                  </button>
                  {visibleClasses.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setClassQuickFilter(c.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer min-h-[36px] ${
                        classQuickFilter === c.id
                          ? 'bg-[#172B4D] text-white'
                          : 'bg-white text-slate-600 border border-slate-200/90 hover:bg-slate-50'
                      }`}
                    >
                      Lớp {c.code}
                    </button>
                  ))}
                </div>
              )}

              {/* Selected Students Summary Bar */}
              {selectedStudents.length > 0 && (
                <div className="bg-[#EAF2FF] border border-blue-200/70 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0 text-[#172B4D]">
                    <Users className="w-4 h-4 text-[#3B82F6] shrink-0" />
                    <span className="font-bold shrink-0">Đã chọn {selectedStudents.length}:</span>
                    <span className="truncate font-medium">
                      {selectedStudents.map((s) => `${s.fullName} (${s.className})`).join(', ')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedStudentIds([])}
                    className="text-[#3B82F6] font-semibold hover:underline shrink-0 cursor-pointer"
                  >
                    Bỏ chọn
                  </button>
                </div>
              )}

              {/* Large Touch Student List */}
              <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden divide-y divide-slate-100">
                {filteredStudents.map((stu) => {
                  const checked = selectedStudentIds.includes(stu.id);
                  const currentScore = studentMetricsMap[stu.id]?.currentScore ?? 100;
                  return (
                    <button
                      key={stu.id}
                      type="button"
                      onClick={() => toggleStudent(stu.id)}
                      className={`w-full min-h-[62px] flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors cursor-pointer active:bg-[#EAF2FF]/70 ${
                        checked ? 'bg-[#EAF2FF]/65' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={stu.fullName} size="md" />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#172B4D] truncate">
                            {stu.fullName}
                          </div>
                          <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                            {stu.studentCode} · Lớp {stu.className} ·{' '}
                            <span className="font-semibold text-[#172B4D]">{currentScore}đ</span>
                          </div>
                        </div>
                      </div>
                      <div
                        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                          checked
                            ? 'bg-[#3B82F6] border-[#3B82F6] text-white scale-105'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                      </div>
                    </button>
                  );
                })}
                {filteredStudents.length === 0 && (
                  <div className="py-10 text-center text-sm text-slate-500">
                    Không tìm thấy học sinh phù hợp.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: SELECT BEHAVIOR & CODE (WITH AUTO POINT DISPLAY) */}
          {step === 2 && (
            <div className="space-y-3.5 animate-eb-fade">
              {/* 4-Level Quick Filter */}
              <div className="grid grid-cols-5 gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200/90">
                {(['ALL', 1, 2, 3, 4] as const).map((lv) => (
                  <button
                    key={String(lv)}
                    type="button"
                    onClick={() => setLevelFilter(lv)}
                    className={`min-h-[38px] rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      levelFilter === lv
                        ? 'bg-[#172B4D] text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {lv === 'ALL' ? 'Tất cả' : `Cấp ${lv}`}
                  </button>
                ))}
              </div>

              {/* Search Code */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={codeQuery}
                  onChange={(e) => setCodeQuery(e.target.value)}
                  placeholder="Tìm mã lỗi, tên hành vi hoặc nhóm (vd: L1-01, đi muộn)..."
                  className="w-full h-12 pl-10 pr-4 rounded-xl bg-white border border-slate-200/95 text-sm text-[#172B4D] placeholder:text-slate-400 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/15 shadow-xs"
                  autoFocus
                />
              </div>

              {/* Tactile Behavior Code Cards (1-tap select & advance!) */}
              <div className="space-y-2.5">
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
                      className={`w-full text-left p-4 rounded-2xl border transition-all duration-150 active:scale-[0.99] cursor-pointer ${
                        active
                          ? 'bg-[#EAF2FF]/70 border-[#3B82F6] ring-1 ring-[#3B82F6]/30'
                          : 'bg-white border-slate-200/90 hover:border-[#3B82F6]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-extrabold text-[#172B4D]">
                            {vc.code}
                          </span>
                          <LevelLabel level={vc.level} />
                          <span className="text-[11px] font-medium text-slate-400">
                            {vc.groupName}
                          </span>
                        </div>
                        <span
                          className={`text-xs font-extrabold tabular-nums px-2.5 py-1 rounded-lg shrink-0 ${
                            vc.points >= 0
                              ? 'bg-red-50 text-[#EF4444]'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {vc.points >= 0 ? `-${vc.points} điểm` : 'Chưa cấu hình'}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-[#172B4D] mt-2 leading-snug">
                        {vc.nameVi}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">{vc.nameEn}</p>
                    </button>
                  );
                })}
                {filteredCodes.length === 0 && (
                  <div className="bg-white rounded-2xl border border-slate-200 py-10 text-center text-sm text-slate-500">
                    Không tìm thấy mã hành vi phù hợp.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: AUTO TIME, QUICK LOCATION & OPTIONAL NOTES */}
          {step === 3 && selectedCode && (
            <div className="space-y-4 animate-eb-fade">
              {/* Auto-deduction Summary Banner */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-extrabold text-[#3B82F6]">
                      {selectedCode.code}
                    </span>
                    <LevelLabel level={selectedCode.level} />
                  </div>
                  <p className="text-sm font-bold text-[#172B4D] truncate mt-1">
                    {selectedCode.nameVi}
                  </p>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    {selectedStudents.length} học sinh:{' '}
                    {selectedStudents.map((s) => s.fullName).join(', ')}
                  </p>
                </div>
                <div className="text-right shrink-0 pl-3 border-l border-slate-100">
                  <p className="text-[11px] font-medium text-slate-400">Điểm trừ tự động</p>
                  <p className="text-lg font-extrabold text-[#EF4444] tabular-nums font-display">
                    {selectedCode.points >= 0 ? `-${selectedCode.points}đ` : '0đ'}
                  </p>
                </div>
              </div>

              {/* Automatic Timestamp Row */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#EAF2FF] text-[#3B82F6] flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#172B4D]">Thời gian tự động</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {new Date(occurredAt).toLocaleString('vi-VN')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingTime((v) => !v)}
                    className="text-xs font-semibold text-[#3B82F6] hover:underline px-2.5 py-1.5 rounded-lg hover:bg-[#EAF2FF]/60 cursor-pointer"
                  >
                    {editingTime ? 'Xong' : 'Điều chỉnh'}
                  </button>
                </div>
                {editingTime && (
                  <input
                    type="datetime-local"
                    value={occurredAt}
                    onChange={(e) => setOccurredAt(e.target.value)}
                    className={inputCls}
                  />
                )}
              </div>

              {/* Quick Location Big Touch Buttons */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-4">
                <FieldLabel required>Chọn nhanh địa điểm</FieldLabel>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-2">
                  {QUICK_LOCATIONS.map((loc) => {
                    const active = location === loc;
                    return (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => setLocation(loc)}
                        className={`min-h-[46px] px-3 py-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer ${
                          active
                            ? 'bg-[#172B4D] text-white border-[#172B4D] shadow-xs'
                            : 'bg-[#F6F8FC] text-[#172B4D] border-slate-200/80 hover:border-[#3B82F6]/50'
                        }`}
                      >
                        <MapPin className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#60A5FA]' : 'text-slate-400'}`} />
                        <span className="truncate">{loc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Details Accordion (keeps 10s fast flow clean) */}
              <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowOptionalNotes((v) => !v)}
                  className="w-full px-4 py-3.5 flex items-center justify-between text-xs font-bold text-[#172B4D] hover:bg-slate-50 cursor-pointer"
                >
                  <span>Thêm mô tả khách quan, minh chứng hoặc ghi chú GVCN (tùy chọn)</span>
                  <ChevronRight
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      showOptionalNotes ? 'rotate-90' : ''
                    }`}
                  />
                </button>
                {showOptionalNotes && (
                  <div className="px-4 pb-4 space-y-3 border-t border-slate-100 pt-3">
                    <div>
                      <FieldLabel>Mô tả ngắn gọn, khách quan</FieldLabel>
                      <textarea
                        rows={2}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder={`Mặc định: ${selectedCode.nameVi}`}
                        className={inputCls}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <FieldLabel>Minh chứng / Nguồn xác nhận</FieldLabel>
                        <input
                          type="text"
                          value={evidenceNote}
                          onChange={(e) => setEvidenceNote(e.target.value)}
                          placeholder="Ví dụ: Ghi nhận trực tiếp trong giờ học..."
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <FieldLabel>Ghi chú đồng hành gửi GVCN</FieldLabel>
                        <input
                          type="text"
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="Thái độ hợp tác của học sinh..."
                          className={inputCls}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: CONFIRMATION RECEIPT */}
          {step === 4 && selectedCode && (
            <div className="space-y-4 animate-eb-fade">
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-slate-100">
                  <div>
                    <p className="text-xs font-medium text-slate-400">Hành vi ghi nhận</p>
                    <p className="text-base font-extrabold text-[#172B4D] mt-0.5 font-display">
                      {selectedCode.nameVi}
                    </p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span className="font-mono text-xs font-bold text-[#3B82F6]">
                        {selectedCode.code}
                      </span>
                      <LevelLabel level={selectedCode.level} />
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[11px] font-medium text-slate-400">Điểm trừ</p>
                    <p className="text-2xl font-extrabold text-[#EF4444] tabular-nums font-display">
                      {selectedCode.points >= 0 ? `-${selectedCode.points}` : '0'}
                    </p>
                  </div>
                </div>

                {/* Selected Students with Projected Score */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-400">
                    Học sinh áp dụng ({selectedStudents.length})
                  </p>
                  <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl px-3">
                    {selectedStudents.map((stu) => {
                      const before = studentMetricsMap[stu.id]?.currentScore ?? 100;
                      const after = Math.max(0, before - deductionValue);
                      return (
                        <div
                          key={stu.id}
                          className="py-2.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar name={stu.fullName} size="sm" />
                            <div className="min-w-0">
                              <p className="font-bold text-[#172B4D] truncate">{stu.fullName}</p>
                              <p className="text-slate-500">Lớp {stu.className}</p>
                            </div>
                          </div>
                          <span className="font-bold tabular-nums text-slate-600 shrink-0">
                            {before}đ → <span className="text-[#172B4D]">{after}đ</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 text-xs">
                  <div>
                    <p className="text-slate-400">Thời điểm</p>
                    <p className="font-bold text-[#172B4D] tabular-nums mt-0.5">
                      {new Date(occurredAt).toLocaleString('vi-VN')}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Địa điểm</p>
                    <p className="font-bold text-[#172B4D] mt-0.5">{location}</p>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <p className="text-slate-400">Người ghi nhận</p>
                    <p className="font-bold text-[#172B4D] mt-0.5">
                      {activeUser?.displayName}
                    </p>
                  </div>
                </div>
              </div>

              {selectedCode.level >= 3 ? (
                <div className="flex items-start gap-2.5 p-4 rounded-2xl bg-amber-50 border border-amber-200/80 text-xs text-amber-900">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <p className="leading-relaxed">
                    Sự việc cấp độ {selectedCode.level} sẽ chuyển tới{' '}
                    <strong>GVCN xác minh</strong> trước khi gửi thông báo chính thức đến phụ huynh
                    theo quy trình giáo dục của nhà trường.
                  </p>
                </div>
              ) : (
                <div className="flex items-start gap-2.5 p-4 rounded-2xl bg-[#EAF2FF]/75 border border-blue-200/60 text-xs text-[#172B4D]">
                  <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-[#3B82F6]" />
                  <p className="leading-relaxed">
                    Hướng xử lý gợi ý: <strong>{selectedCode.guidance}</strong>
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Thumb-Zone Footer CTA Bar */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-100 bg-white flex items-center gap-3 shrink-0">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
              className="h-12 px-4 rounded-xl border border-slate-200 bg-white text-sm font-bold text-[#172B4D] hover:bg-slate-50 active:scale-[0.98] transition-all flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
              Quay lại
            </button>
          ) : (
            <button
              type="button"
              onClick={handleClose}
              className="h-12 px-4 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
            >
              Hủy
            </button>
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
              disabled={
                (step === 1 && selectedStudentIds.length === 0) ||
                (step === 2 && !selectedCodeId)
              }
              className="flex-1 h-12 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.99] text-white text-sm font-bold shadow-[0_2px_10px_rgba(59,130,246,0.3)] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {step === 1
                ? selectedStudentIds.length > 0
                  ? `Tiếp tục (${selectedStudentIds.length} học sinh)`
                  : 'Chọn ít nhất 1 học sinh'
                : step === 2
                  ? 'Tiếp tục chọn địa điểm'
                  : 'Xem lại & Xác nhận'}
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="flex-1 h-12 rounded-xl bg-[#172B4D] hover:bg-[#0F1E38] disabled:opacity-50 active:scale-[0.99] text-white text-sm font-bold shadow-[0_2px_12px_rgba(23,43,77,0.28)] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {submitting
                ? 'Đang lưu bản ghi...'
                : `Xác nhận & Lưu (${selectedStudents.length} bản ghi)`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
