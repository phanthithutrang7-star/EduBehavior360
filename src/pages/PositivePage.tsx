import React, { useMemo, useState } from 'react';
import { Award, Plus, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { POSITIVE_CATEGORIES, PositiveCategory, getCurrentMonthKey } from '../types';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  FieldLabel,
  inputCls,
  Modal,
} from '../components/ui/Primitives';

export const PositivePage: React.FC = () => {
  const {
    visiblePositive,
    visibleStudents,
    visibleClasses,
    selectedStudentId,
    activeUser,
    createPositiveRecord,
    navigate,
  } = useApp();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [studentId, setStudentId] = useState(selectedStudentId || visibleStudents[0]?.id || '');
  const [category, setCategory] = useState<PositiveCategory>('Tiến bộ');
  const [content, setContent] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [note, setNote] = useState('');

  const canCreate = activeUser?.role !== 'PARENT';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visiblePositive
      .filter((p) => categoryFilter === 'ALL' || p.category === categoryFilter)
      .filter((p) => classFilter === 'ALL' || p.classId === classFilter)
      .filter(
        (p) =>
          !q ||
          p.studentName.toLowerCase().includes(q) ||
          p.content.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q),
      );
  }, [visiblePositive, search, categoryFilter, classFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || !content.trim()) return;
    await createPositiveRecord({
      studentId,
      studentName: '',
      classId: '',
      className: '',
      homeroomTeacherId: '',
      parentUserId: '',
      category,
      content: content.trim(),
      occurredAt: new Date().toISOString(),
      recorderId: activeUser?.uid || '',
      recorderName: activeUser?.displayName || '',
      evidenceNote: evidenceNote.trim(),
      note: note.trim(),
      monthKey: getCurrentMonthKey(),
    });
    setContent('');
    setEvidenceNote('');
    setNote('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D] tracking-tight">Ghi nhận hành vi tích cực</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Tôn vinh sự tiến bộ, tinh thần tự giác, hợp tác và trách nhiệm của từng học sinh — tự động chia sẻ tin vui tới phụ huynh.
          </p>
        </div>
        {canCreate && (
          <Button variant="success" onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            Ghi nhận hành vi tích cực
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card padding="sm">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm học sinh hoặc nội dung khen ngợi..."
              className={`${inputCls} pl-9`}
            />
          </div>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className={inputCls}>
            <option value="ALL">Tất cả 9 nhóm tích cực</option>
            {POSITIVE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className={inputCls}>
            <option value="ALL">Tất cả lớp</option>
            {visibleClasses.map((c) => (
              <option key={c.id} value={c.id}>
                Lớp {c.code}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* Positive Cards */}
      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            title="Chưa có ghi nhận tích cực phù hợp"
            description="Hãy bắt đầu ghi nhận những nỗ lực và hành động đẹp của học sinh hôm nay."
            action={
              canCreate ? (
                <Button variant="success" onClick={() => setModalOpen(true)}>
                  Ghi nhận ngay
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((p) => (
            <Card key={p.id} className="flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#16A34A]">
                    <Award className="w-4 h-4" />
                    {p.category}
                  </span>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {new Date(p.occurredAt).toLocaleDateString('vi-VN')}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Avatar name={p.studentName} size="sm" />
                  <div>
                    <button
                      type="button"
                      onClick={() => navigate('student-profile', { studentId: p.studentId })}
                      className="text-sm font-bold text-[#172B4D] hover:text-[#3B82F6] cursor-pointer text-left"
                    >
                      {p.studentName}
                    </button>
                    <p className="text-xs text-slate-500">Lớp {p.className}</p>
                  </div>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{p.content}</p>
                {p.evidenceNote && <p className="text-xs text-slate-500">Minh chứng: {p.evidenceNote}</p>}
              </div>
              <div className="pt-3 border-t border-slate-100 text-xs text-slate-400 flex items-center justify-between">
                <span>Người ghi nhận: {p.recorderName}</span>
                {p.note && <span className="text-[#16A34A] font-medium truncate max-w-[140px]">{p.note}</span>}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create Positive Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Ghi nhận hành vi tích cực"
        subtitle="Tin vui sẽ được lưu vào Hồ sơ học sinh và gửi tự động tới Cổng Phụ huynh."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <FieldLabel required>Học sinh</FieldLabel>
            <select required value={studentId} onChange={(e) => setStudentId(e.target.value)} className={inputCls}>
              {visibleStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} — Lớp {s.className}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel required>Nhóm hành vi tích cực</FieldLabel>
            <select value={category} onChange={(e) => setCategory(e.target.value as PositiveCategory)} className={inputCls}>
              {POSITIVE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel required>Nội dung ghi nhận cụ thể</FieldLabel>
            <textarea
              rows={3}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Mô tả hành động đẹp, sự tiến bộ hoặc nỗ lực đáng khích lệ của học sinh..."
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel>Minh chứng</FieldLabel>
              <input
                type="text"
                value={evidenceNote}
                onChange={(e) => setEvidenceNote(e.target.value)}
                placeholder="Ghi nhận trực tiếp, hoạt động CLB..."
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel>Lời nhắn khích lệ</FieldLabel>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Rất đáng tuyên dương!"
                className={inputCls}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="success">
              Lưu & Gửi tin vui
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
