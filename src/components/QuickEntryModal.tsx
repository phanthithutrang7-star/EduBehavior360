import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  MessageSquareText,
  Search,
  Send,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  LEVEL_DEDUCTION_POINTS,
  LEVEL_RANGE_LABELS,
  QUICK_LOCATIONS,
  STUDENT_QUALITIES,
  ViolationLevel,
  calculateRepeatDeduction,
  evaluateMonthlyRank,
  formatViolationPointsRange,
  renderParentMessageTemplate,
} from '../types';
import { Avatar, FieldLabel, inputCls, LevelLabel } from './ui/Primitives';

const QUALITY_LABELS = new Map(STUDENT_QUALITIES.map((q) => [q.key, q.label]));

const STEPS = [
  { id: 1 as const, short: 'Chọn lớp', title: 'Chọn lớp học' },
  { id: 2 as const, short: 'Học sinh', title: 'Chọn học sinh (hỗ trợ nhiều HS)' },
  { id: 3 as const, short: 'Mã lỗi', title: 'Chọn mã lỗi & mô tả (không bắt buộc)' },
  { id: 4 as const, short: 'Gửi & Lưu', title: 'Kiểm tra tin nhắn phụ huynh & Xác nhận' },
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
    teachers,
    settings,
    activeUser,
    getMonthlyCodeCount,
    checkDuplicateViolations,
    createViolationRecords,
  } = useApp();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [studentQuery, setStudentQuery] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [levelFilter, setLevelFilter] = useState<ViolationLevel | 'ALL'>('ALL');
  const [codeQuery, setCodeQuery] = useState('');
  const [selectedCodeId, setSelectedCodeId] = useState<string>('');
  const [customBasePoints, setCustomBasePoints] = useState<number | null>(null);
  const [occurredAt, setOccurredAt] = useState<string>(getLocalNowInput);
  const [location, setLocation] = useState('Lớp học');
  const [description, setDescription] = useState('');
  const [parentMessageDraft, setParentMessageDraft] = useState('');
  const [sendParentNotification, setSendParentNotification] = useState(true);
  const [confirmChecked, setConfirmChecked] = useState(true);
  const [confirmDuplicateOverride, setConfirmDuplicateOverride] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const teacherSubject = useMemo(() => {
    if (activeUser?.subject) return activeUser.subject;
    const t = teachers.find((x) => x.userId === activeUser?.uid);
    return t?.subject || 'Giáo dục';
  }, [activeUser, teachers]);

  // Pre-fill class/student intelligently on open for fastest workflow
  useEffect(() => {
    if (!quickEntryOpen) return;
    setOccurredAt(getLocalNowInput());
    setConfirmDuplicateOverride(false);
    setConfirmChecked(true);
    setSendParentNotification(true);

    if (currentPage === 'student-profile' && selectedStudentId) {
      const stu = visibleStudents.find((s) => s.id === selectedStudentId);
      if (stu) {
        setSelectedClassId(stu.classId);
        setSelectedStudentIds([stu.id]);
        setStep(3);
        return;
      }
    }

    if (visibleClasses.length === 1) {
      setSelectedClassId(visibleClasses[0].id);
      setStep(2);
    } else {
      setStep(1);
    }
  }, [quickEntryOpen, currentPage, selectedStudentId, visibleClasses, visibleStudents]);

  const selectedClass = visibleClasses.find((c) => c.id === selectedClassId);
  const selectedCode = violationCodes.find((c) => c.id === selectedCodeId);
  const selectedStudents = useMemo(
    () => visibleStudents.filter((s) => selectedStudentIds.includes(s.id)),
    [visibleStudents, selectedStudentIds],
  );

  const defaultBasePoints = selectedCode
    ? selectedCode.points >= 0
      ? selectedCode.points
      : LEVEL_DEDUCTION_POINTS[selectedCode.level]
    : 0;
  const baseMinPoints = selectedCode ? (selectedCode.minPoints ?? defaultBasePoints) : 0;
  const baseMaxPoints = selectedCode ? (selectedCode.maxPoints ?? defaultBasePoints) : 0;
  const isRangedCode = Boolean(selectedCode && baseMinPoints < baseMaxPoints);

  const deductionValue = selectedCode
    ? Math.max(
        baseMinPoints,
        Math.min(
          baseMaxPoints,
          customBasePoints !== null && !Number.isNaN(customBasePoints)
            ? Math.round(customBasePoints)
            : defaultBasePoints,
        ),
      )
    : 0;

  const rangeQuickPicks = useMemo(() => {
    if (!isRangedCode) return [];
    const span = baseMaxPoints - baseMinPoints;
    if (span <= 4) {
      return Array.from({ length: span + 1 }, (_, i) => baseMinPoints + i);
    }
    if (baseMinPoints === 10 && baseMaxPoints === 15) return [10, 12, 15];
    if (baseMinPoints === 10 && baseMaxPoints === 20) return [10, 15, 20];
    if (baseMinPoints === 15 && baseMaxPoints === 20) return [15, 18, 20];
    if (baseMinPoints === 20 && baseMaxPoints === 50) return [20, 30, 40, 50];
    const mid = Math.round((baseMinPoints + baseMaxPoints) / 2);
    return Array.from(new Set([baseMinPoints, mid, baseMaxPoints]));
  }, [isRangedCode, baseMinPoints, baseMaxPoints]);

  // Duplicate warning check for Step 4
  const duplicateWarnings = useMemo(() => {
    if (!selectedCodeId || selectedStudentIds.length === 0) return [];
    return checkDuplicateViolations(
      selectedStudentIds,
      selectedCodeId,
      new Date(occurredAt).toISOString(),
    );
  }, [selectedStudentIds, selectedCodeId, occurredAt, checkDuplicateViolations]);

  // Auto-generate editable parent notification message whenever entering Step 4 or changing code/students
  useEffect(() => {
    if (!selectedCode || selectedStudents.length === 0) return;
    const formattedTime = new Date(occurredAt).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });

    if (selectedStudents.length === 1) {
      const stu = selectedStudents[0];
      const nextCount = getMonthlyCodeCount(stu.id, selectedCode.id) + 1;
      const repeatCalc = calculateRepeatDeduction(deductionValue, nextCount);
      const beforeScore = studentMetricsMap[stu.id]?.currentScore ?? 100;
      const remaining = Math.max(0, beforeScore - repeatCalc.points);
      setParentMessageDraft(
        renderParentMessageTemplate(settings.notificationTemplate, {
          studentName: stu.fullName,
          className: stu.className,
          violationCode: selectedCode.code,
          violationName: selectedCode.nameVi,
          level: selectedCode.level,
          points: repeatCalc.points,
          repeatCount: nextCount,
          remainingScore: remaining,
          teacherName: activeUser?.displayName || 'Giáo viên',
          subject: teacherSubject,
          time: formattedTime,
        }),
      );
    } else {
      // Multi-student batch template preserves {studentName}, {points}, {repeatCount}, {remainingScore} so each student gets accurate Mục V repeat deduction
      setParentMessageDraft(
        settings.notificationTemplate
          .replaceAll('{className}', selectedClass?.code || selectedStudents[0].className)
          .replaceAll('{violationCode}', selectedCode.code)
          .replaceAll('{violationName}', selectedCode.nameVi)
          .replaceAll('{level}', String(selectedCode.level))
          .replaceAll('{teacherName}', activeUser?.displayName || 'Giáo viên')
          .replaceAll('{subject}', teacherSubject)
          .replaceAll('{time}', formattedTime),
      );
    }
  }, [
    step,
    selectedCode,
    selectedStudents,
    occurredAt,
    deductionValue,
    settings.notificationTemplate,
    activeUser?.displayName,
    teacherSubject,
    selectedClass?.code,
    getMonthlyCodeCount,
    studentMetricsMap,
  ]);

  const resetForm = () => {
    setStep(1);
    setSelectedClassId('');
    setStudentQuery('');
    setSelectedStudentIds([]);
    setLevelFilter('ALL');
    setCodeQuery('');
    setSelectedCodeId('');
    setCustomBasePoints(null);
    setOccurredAt(getLocalNowInput());
    setLocation('Lớp học');
    setDescription('');
    setParentMessageDraft('');
    setSendParentNotification(true);
    setConfirmChecked(true);
    setConfirmDuplicateOverride(false);
  };

  const handleClose = () => {
    setQuickEntryOpen(false);
    resetForm();
  };

  const classStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    return visibleStudents
      .filter((s) => s.status === 'ACTIVE')
      .filter((s) => !selectedClassId || s.classId === selectedClassId)
      .filter(
        (s) =>
          !q ||
          s.fullName.toLowerCase().includes(q) ||
          s.studentCode.toLowerCase().includes(q),
      );
  }, [visibleStudents, selectedClassId, studentQuery]);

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
          (c.sourceRef || '').toLowerCase().includes(q) ||
          c.groupName.toLowerCase().includes(q),
      );
  }, [violationCodes, levelFilter, codeQuery]);

  const toggleStudent = (id: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSubmit = async () => {
    if (!selectedCode || selectedStudentIds.length === 0 || submitting) return;
    if (duplicateWarnings.length > 0 && !confirmDuplicateOverride) return;
    if (!confirmChecked) return;

    setSubmitting(true);
    try {
      await createViolationRecords({
        studentIds: selectedStudentIds,
        violationCodeId: selectedCode.id,
        customBasePoints: deductionValue,
        occurredAt: new Date(occurredAt).toISOString(),
        location,
        description: description.trim() || selectedCode.nameVi,
        parentMessageOverride: parentMessageDraft.trim(),
        sendParentNotification,
        allowDuplicate: confirmDuplicateOverride,
      });
      handleClose();
    } finally {
      setSubmitting(false);
    }
  };

  if (!quickEntryOpen) return null;

  const canGoStep = (target: 1 | 2 | 3 | 4) => {
    if (target === 1) return true;
    if (target === 2) return Boolean(selectedClassId);
    if (target === 3) return selectedStudentIds.length > 0;
    return selectedStudentIds.length > 0 && Boolean(selectedCodeId);
  };

  const canSubmit =
    Boolean(selectedCode) &&
    selectedStudentIds.length > 0 &&
    confirmChecked &&
    (duplicateWarnings.length === 0 || confirmDuplicateOverride) &&
    !submitting;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0E244D]/55 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Ghi nhận lỗi vi phạm nhanh"
    >
      <div className="fixed inset-0" onClick={handleClose} />

      <div className="relative z-10 w-full sm:max-w-2xl bg-white h-[94dvh] sm:h-auto sm:max-h-[92vh] rounded-t-[24px] sm:rounded-[20px] shadow-2xl border border-slate-200/80 flex flex-col overflow-hidden animate-eb-sheet">
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300" />
        </div>

        {/* Sticky Header + 4-Step Progress Stepper */}
        <div className="px-4 sm:px-6 pt-3 sm:pt-5 pb-4 border-b border-slate-100 bg-white shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#172B4D] tracking-tight font-display">
                Ghi nhận lỗi vi phạm nhanh
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2">
                <span>
                  Bước {step}/4 · {STEPS[step - 1].title}
                </span>
                <span className="text-slate-300">·</span>
                <span className="font-semibold text-[#2563EB]">
                  {activeUser?.displayName} ({teacherSubject})
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Đóng"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-[#172B4D] hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 4-Step Stepper */}
          <div className="mt-4 grid grid-cols-4 gap-2">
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
                    clickable ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'
                  }`}
                >
                  <div
                    className={`w-full h-1.5 rounded-full transition-all duration-200 ${
                      isDone ? 'bg-[#16A34A]' : isActive ? 'bg-[#2563EB]' : 'bg-slate-200'
                    }`}
                  />
                  <div className="flex items-center gap-1 min-w-0">
                    <span
                      className={`w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 tabular-nums ${
                        isDone
                          ? 'bg-[#16A34A] text-white'
                          : isActive
                            ? 'bg-[#2563EB] text-white'
                            : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {isDone ? <Check className="w-2.5 h-2.5" /> : s.id}
                    </span>
                    <span
                      className={`text-[11px] font-semibold truncate ${
                        isActive ? 'text-[#172B4D]' : isDone ? 'text-[#16A34A]' : 'text-slate-400'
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

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 bg-[#F2F6FC]/70">
          {/* STEP 1: CHỌN LỚP (1-tap) */}
          {step === 1 && (
            <div className="space-y-4 animate-eb-fade">
              <p className="text-xs font-semibold text-slate-600">
                Chọn lớp trong phạm vi giảng dạy được phân công ({visibleClasses.length} lớp):
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {visibleClasses.map((cls) => {
                  const active = selectedClassId === cls.id;
                  const count = visibleStudents.filter((s) => s.classId === cls.id).length;
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => {
                        setSelectedClassId(cls.id);
                        setSelectedStudentIds([]);
                        setStep(2);
                      }}
                      className={`p-4 rounded-2xl border text-left transition-all active:scale-[0.98] cursor-pointer ${
                        active
                          ? 'bg-[#EAF2FF] border-[#2563EB] ring-1 ring-[#2563EB]/30'
                          : 'bg-white border-slate-200/90 hover:border-[#2563EB]/60 hover:shadow-xs'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-extrabold text-[#172B4D] font-display">
                          Lớp {cls.code}
                        </span>
                        <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-[#F2F6FC] text-[#2563EB]">
                          {cls.educationLevel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1.5 flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        {cls.grade} · {count} HS
                      </p>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        GVCN: {cls.homeroomTeacherName}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: CHỌN HỌC SINH (HỖ TRỢ NHIỀU HS) */}
          {step === 2 && (
            <div className="space-y-3.5 animate-eb-fade">
              <div className="flex items-center justify-between gap-2 bg-white px-4 py-2.5 rounded-xl border border-slate-200/90">
                <div className="text-xs">
                  <span className="text-slate-500">Đang chọn lớp:</span>{' '}
                  <strong className="text-[#172B4D]">
                    {selectedClass ? `Lớp ${selectedClass.code} (${selectedClass.grade})` : 'Tất cả'}
                  </strong>
                </div>
                {visibleClasses.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-xs font-bold text-[#2563EB] hover:underline cursor-pointer"
                  >
                    Đổi lớp
                  </button>
                )}
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  placeholder="Tìm nhanh tên hoặc mã học sinh..."
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-white border border-slate-200/95 text-sm text-[#172B4D] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none"
                  autoFocus
                />
              </div>

              <div className="flex items-center justify-between gap-2 text-xs px-1">
                <span className="font-semibold text-slate-600">
                  Có thể chọn <strong>nhiều học sinh</strong> cùng vi phạm 1 mã lỗi
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedStudentIds(classStudents.map((s) => s.id))}
                    className="font-bold text-[#2563EB] hover:underline cursor-pointer"
                  >
                    Chọn cả lớp
                  </button>
                  {selectedStudentIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedStudentIds([])}
                      className="font-bold text-slate-500 hover:text-[#EF4444] cursor-pointer"
                    >
                      Bỏ chọn ({selectedStudentIds.length})
                    </button>
                  )}
                </div>
              </div>

              <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden divide-y divide-slate-100">
                {classStudents.map((stu) => {
                  const checked = selectedStudentIds.includes(stu.id);
                  const m = studentMetricsMap[stu.id];
                  const score = m?.currentScore ?? 100;
                  return (
                    <button
                      key={stu.id}
                      type="button"
                      onClick={() => toggleStudent(stu.id)}
                      className={`w-full min-h-[58px] flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                        checked ? 'bg-[#EAF2FF]/75' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={stu.fullName} size="md" />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#172B4D] truncate">
                            {stu.fullName}
                          </div>
                          <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                            {stu.studentCode} · Điểm văn minh:{' '}
                            <span className="font-extrabold text-[#172B4D]">{score}/100</span>
                            {m && m.violationCountMonth > 0 && (
                              <span className="text-amber-700 ml-1.5">
                                ({m.violationCountMonth} lỗi tháng này)
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div
                        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                          checked
                            ? 'bg-[#2563EB] border-[#2563EB] text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                      </div>
                    </button>
                  );
                })}
                {classStudents.length === 0 && (
                  <div className="py-10 text-center text-sm text-slate-500">
                    Không tìm thấy học sinh phù hợp trong lớp này.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: CHỌN MÃ LỖI + MÔ TẢ TÙY CHỌN */}
          {step === 3 && (
            <div className="space-y-3.5 animate-eb-fade">
              {/* 4-Group Quick Filter showing unified point ranges */}
              <div className="grid grid-cols-5 gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200/90">
                {(['ALL', 1, 2, 3, 4] as const).map((lv) => (
                  <button
                    key={String(lv)}
                    type="button"
                    onClick={() => setLevelFilter(lv)}
                    className={`min-h-[42px] rounded-lg text-[11px] font-bold transition-all cursor-pointer flex flex-col items-center justify-center leading-tight px-1 ${
                      levelFilter === lv
                        ? 'bg-[#172B4D] text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <span>{lv === 'ALL' ? 'Tất cả' : `Nhóm ${lv}`}</span>
                    {lv !== 'ALL' && (
                      <span
                        className={`text-[9.5px] tabular-nums ${
                          levelFilter === lv ? 'text-blue-200' : 'text-[#EF4444]'
                        }`}
                      >
                        {LEVEL_RANGE_LABELS[lv]}
                      </span>
                    )}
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
                  placeholder="Tìm nhanh mã lỗi VM01–VM47, tiếng Anh hoặc từ khóa (vd: VM19, điện thoại, đi muộn)..."
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-white border border-slate-200/95 text-sm text-[#172B4D] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              {/* Optional description + location quick picker */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#172B4D]">
                    Mô tả chi tiết (không bắt buộc) & Địa điểm
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {QUICK_LOCATIONS.slice(0, 4).map((loc) => (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => setLocation(loc)}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                          location === loc
                            ? 'bg-[#172B4D] text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {loc}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Để trống nếu không cần bổ sung chi tiết..."
                  className={inputCls}
                />
              </div>

              {/* Tactile Violation Code List */}
              <div className="space-y-2">
                {filteredCodes.map((vc) => {
                  const active = selectedCodeId === vc.id;
                  const basePts = vc.points >= 0 ? vc.points : LEVEL_DEDUCTION_POINTS[vc.level];
                  const hasRange = (vc.minPoints ?? basePts) < (vc.maxPoints ?? basePts);
                  const firstStudentRepeat =
                    selectedStudents.length === 1
                      ? getMonthlyCodeCount(selectedStudents[0].id, vc.id) + 1
                      : null;
                  const singleRepeatCalc =
                    firstStudentRepeat !== null
                      ? calculateRepeatDeduction(basePts, firstStudentRepeat)
                      : null;

                  return (
                    <button
                      key={vc.id}
                      type="button"
                      onClick={() => {
                        setSelectedCodeId(vc.id);
                        setCustomBasePoints(basePts);
                        setStep(4);
                      }}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all active:scale-[0.99] cursor-pointer ${
                        active
                          ? 'bg-[#EAF2FF] border-[#2563EB] ring-1 ring-[#2563EB]/30'
                          : 'bg-white border-slate-200/90 hover:border-[#2563EB]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-xs font-extrabold text-[#172B4D]">
                            {vc.code}
                          </span>
                          <LevelLabel level={vc.level} />
                          {vc.requiresOfficialHandling && (
                            <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-red-50 text-[#EF4444]">
                              Xử lý QĐ 67
                            </span>
                          )}
                          {(vc.qualities ?? []).slice(0, 2).map((q) => (
                            <span
                              key={q}
                              className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#EAF2FF] text-[#1D4ED8]"
                            >
                              {QUALITY_LABELS.get(q) || q}
                            </span>
                          ))}
                          {singleRepeatCalc && firstStudentRepeat && firstStudentRepeat >= 2 && (
                            <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800">
                              Lần {firstStudentRepeat} ({singleRepeatCalc.multiplier}×)
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-extrabold tabular-nums px-2.5 py-1 rounded-lg bg-red-50 text-[#EF4444] shrink-0">
                          {hasRange
                            ? formatViolationPointsRange(vc)
                            : `-${singleRepeatCalc ? singleRepeatCalc.points : basePts}đ`}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-[#172B4D] mt-1.5 leading-snug">
                        {vc.nameVi}
                      </p>
                      {vc.nameEn && (
                        <p className="text-[11.5px] text-slate-500 mt-0.5 leading-snug italic">
                          {vc.nameEn}
                        </p>
                      )}
                    </button>
                  );
                })}
                {filteredCodes.length === 0 && (
                  <div className="bg-white rounded-2xl border border-slate-200 py-8 text-center text-sm text-slate-500">
                    Không tìm thấy mã lỗi phù hợp.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: AUTO-FILLED METADATA + DUPLICATE GUARD + EDITABLE PARENT MESSAGE */}
          {step === 4 && selectedCode && (
            <div className="space-y-4 animate-eb-fade">
              {/* Duplicate Violation Warning */}
              {duplicateWarnings.length > 0 && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 space-y-2.5 text-xs text-amber-950">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-extrabold text-sm text-amber-900">
                        Cảnh báo có khả năng nhập trùng lỗi hôm nay
                      </p>
                      <ul className="mt-1 space-y-0.5 list-disc pl-4">
                        {duplicateWarnings.map((d) => (
                          <li key={d.studentId}>
                            <strong>{d.studentName}</strong> đã có lỗi{' '}
                            <span className="font-mono font-bold">{selectedCode.code}</span> (
                            {d.recordCode}) lúc{' '}
                            {new Date(d.existingAt).toLocaleTimeString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 font-bold text-amber-900 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={confirmDuplicateOverride}
                      onChange={(e) => setConfirmDuplicateOverride(e.target.checked)}
                    />
                    Tôi xác nhận đây là lượt vi phạm mới khác biệt và vẫn muốn ghi nhận
                  </label>
                </div>
              )}

              {/* Nhóm 4 Official Handling or Repeat >= 4 Warning */}
              {(selectedCode.requiresOfficialHandling ||
                selectedStudents.some((s) => getMonthlyCodeCount(s.id, selectedCode.id) + 1 >= 4)) && (
                <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-950 space-y-1">
                  <p className="font-extrabold text-sm text-[#DC2626] flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    Lưu ý phối hợp & xử lý theo quy định Nhà trường
                  </p>
                  <p className="leading-relaxed">
                    {selectedCode.requiresOfficialHandling
                      ? `Mã ${selectedCode.code} thuộc Nhóm 4 (Vi phạm đặc biệt nghiêm trọng): điểm văn minh chỉ là công cụ theo dõi nội bộ, không thay thế quy trình xử lý chính thức theo QĐ 67/QĐ-PTFPT. Cần báo cáo ngay BGH.`
                      : 'Có học sinh tái phạm từ lần thứ 4 trở lên cùng mã lỗi trong tháng: GVCN phối hợp phụ huynh, xem xét biện pháp giáo dục/xử lý; không chỉ xử lý bằng điểm.'}
                  </p>
                </div>
              )}

              {/* Auto-populated Violation Summary */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-extrabold text-[#2563EB]">
                        {selectedCode.code}
                      </span>
                      <LevelLabel level={selectedCode.level} />
                      {selectedCode.level === 3 && (
                        <span className="text-[10.5px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800">
                          Nhóm 3 · Báo GVCN/BGH & phối hợp PHHS
                        </span>
                      )}
                      {selectedCode.level === 4 && (
                        <span className="text-[10.5px] font-bold px-2 py-0.5 rounded bg-red-50 text-[#EF4444]">
                          Nhóm 4 · Báo ngay BGH & xử lý theo QĐ 67
                        </span>
                      )}
                    </div>
                    <p className="text-base font-extrabold text-[#172B4D] mt-1 font-display">
                      {selectedCode.nameVi}
                    </p>
                    {selectedCode.nameEn && (
                      <p className="text-xs text-slate-500 italic mt-0.5">{selectedCode.nameEn}</p>
                    )}
                    {description.trim() && (
                      <p className="text-xs text-slate-600 mt-1">Mô tả thêm: {description.trim()}</p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[11px] font-semibold text-slate-400">
                      Cơ bản (1×){isRangedCode ? ` · Khung ${baseMinPoints}–${baseMaxPoints}đ` : ''}
                    </p>
                    <p className="text-2xl font-extrabold text-[#EF4444] tabular-nums font-display">
                      -{deductionValue}đ
                    </p>
                  </div>
                </div>

                {/* Ranged Deduction Picker for VM25 (5–8đ), VM31 (10–15đ), VM32–VM40 (10–20đ / 15–20đ), VM41–VM47 (20–50đ) */}
                {isRangedCode && (
                  <div className="p-3.5 rounded-xl bg-[#F8FBFF] border border-blue-100 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#172B4D]">
                        Chọn điểm trừ cơ bản trong khung quy định ({baseMinPoints}–{baseMaxPoints} điểm/lần):
                      </span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={baseMinPoints}
                          max={baseMaxPoints}
                          value={deductionValue}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (!Number.isNaN(val)) setCustomBasePoints(val);
                          }}
                          className="w-20 h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-extrabold text-[#172B4D] text-center tabular-nums"
                        />
                        <span className="text-xs font-semibold text-slate-500">điểm</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {rangeQuickPicks.map((pts) => (
                        <button
                          key={pts}
                          type="button"
                          onClick={() => setCustomBasePoints(pts)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-extrabold tabular-nums transition-all cursor-pointer ${
                            deductionValue === pts
                              ? 'bg-[#2563EB] text-white shadow-xs'
                              : 'bg-white border border-slate-200 text-[#172B4D] hover:border-[#2563EB]'
                          }`}
                        >
                          -{pts}đ
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Auto-filled Teacher, Subject, Time */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#2563EB] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-slate-400">Giáo viên</p>
                      <p className="font-bold text-[#172B4D] truncate">{activeUser?.displayName}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#2563EB] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-slate-400">Môn học</p>
                      <p className="font-bold text-[#172B4D] truncate">{teacherSubject}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 col-span-2 sm:col-span-1">
                    <Clock className="w-4 h-4 text-[#2563EB] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-slate-400">Thời gian tự động</p>
                      <p className="font-bold text-[#172B4D] tabular-nums">
                        {new Date(occurredAt).toLocaleString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          day: '2-digit',
                          month: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Selected Students with Auto Mục V Repeat Multiplier & Projected 6-Tier Rank */}
                <div className="space-y-1.5 pt-2 border-t border-slate-100">
                  <p className="text-xs font-bold text-slate-500">
                    Học sinh áp dụng ({selectedStudents.length} HS) · Tự động tính hệ số tái phạm Mục V
                  </p>
                  <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl px-3">
                    {selectedStudents.map((stu) => {
                      const prevMetrics = studentMetricsMap[stu.id];
                      const before = prevMetrics?.currentScore ?? 100;
                      const countThisMonth = getMonthlyCodeCount(stu.id, selectedCode.id) + 1;
                      const repeatCalc = calculateRepeatDeduction(deductionValue, countThisMonth);
                      const after = Math.max(0, before - repeatCalc.points);
                      const projectedRank = evaluateMonthlyRank(after, {
                        hasLevel3OrAbove:
                          Boolean(prevMetrics?.hasLevel3OrAbove) || selectedCode.level >= 3,
                        hasOfficialHandlingViolation:
                          Boolean(prevMetrics?.hasOfficialHandlingViolation) ||
                          Boolean(selectedCode.requiresOfficialHandling),
                        maxRepeatCount: Math.max(prevMetrics?.maxRepeatCount ?? 0, countThisMonth),
                      });
                      return (
                        <div
                          key={stu.id}
                          className="py-2.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar name={stu.fullName} size="sm" />
                            <div className="min-w-0">
                              <p className="font-bold text-[#172B4D] truncate">
                                {stu.fullName}{' '}
                                <span className="font-medium text-slate-400">({stu.className})</span>
                              </p>
                              <p
                                className={`text-[11px] font-semibold ${
                                  countThisMonth >= 3
                                    ? 'text-[#EF4444]'
                                    : countThisMonth === 2
                                      ? 'text-amber-700'
                                      : 'text-slate-500'
                                }`}
                              >
                                {repeatCalc.ruleLabel}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-bold tabular-nums text-slate-500">
                              {before}đ{' '}
                              <span className="text-[#EF4444]">(-{repeatCalc.points}đ)</span> →{' '}
                              <span className="text-[#172B4D]">{after}đ</span>
                            </div>
                            <div className="text-[10.5px] font-bold text-[#2563EB]">
                              Mức theo dõi: {projectedRank.label}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Editable Auto-Drafted Parent Notification Message */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageSquareText className="w-4 h-4 text-[#2563EB]" />
                    <FieldLabel className="!mb-0">
                      Tin nhắn gửi Phụ huynh (tự động soạn — thầy/cô có thể chỉnh sửa trước khi gửi)
                    </FieldLabel>
                  </div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[#172B4D] cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={sendParentNotification}
                      onChange={(e) => setSendParentNotification(e.target.checked)}
                    />
                    Gửi Phụ huynh
                  </label>
                </div>

                {sendParentNotification && (
                  <textarea
                    rows={4}
                    value={parentMessageDraft}
                    onChange={(e) => setParentMessageDraft(e.target.value)}
                    className={inputCls}
                  />
                )}

                <label className="flex items-start gap-2.5 pt-1 text-xs text-[#172B4D] font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmChecked}
                    onChange={(e) => setConfirmChecked(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    Tôi đã kiểm tra đúng học sinh, mã lỗi ({selectedCode.code}), mức điểm trừ cơ bản (-{deductionValue}đ)
                    và nội dung thông báo trước khi cập nhật điểm văn minh & gửi tới GVCN, Phụ huynh.
                  </span>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-100 bg-white flex items-center gap-3 shrink-0">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
              className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-sm font-bold text-[#172B4D] hover:bg-slate-50 flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
              Quay lại
            </button>
          ) : (
            <button
              type="button"
              onClick={handleClose}
              className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer shrink-0"
            >
              Hủy
            </button>
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
              disabled={
                (step === 1 && !selectedClassId) ||
                (step === 2 && selectedStudentIds.length === 0) ||
                (step === 3 && !selectedCodeId)
              }
              className="flex-1 h-11 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-bold shadow-[0_2px_10px_rgba(37,99,235,0.3)] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {step === 1
                ? 'Chọn lớp để tiếp tục'
                : step === 2
                  ? selectedStudentIds.length > 0
                    ? `Tiếp tục (${selectedStudentIds.length} học sinh)`
                    : 'Chọn ít nhất 1 học sinh'
                  : 'Xem tin nhắn & Xác nhận'}
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!canSubmit}
              className="flex-1 h-11 rounded-xl bg-[#172B4D] hover:bg-[#0E244D] disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-bold shadow-[0_2px_12px_rgba(23,43,77,0.28)] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {submitting
                ? 'Đang cập nhật & gửi...'
                : `Xác nhận & Gửi thông báo (${selectedStudents.length} HS)`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
