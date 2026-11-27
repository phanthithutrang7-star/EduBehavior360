import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CommitmentItem, InterventionCategory, InterventionItem } from '../types';
import {
  Button,
  Card,
  EmptyState,
  FieldLabel,
  inputCls,
  Modal,
  ProgressBar,
} from '../components/ui/Primitives';

export const InterventionsPage: React.FC<{ initialTab?: 'REMINDER' | 'PARENT_MEETING' | 'SUPPORT_PLAN' | 'COMMITMENTS' }> = ({
  initialTab = 'SUPPORT_PLAN',
}) => {
  const {
    visibleInterventions,
    visibleCommitments,
    visibleStudents,
    activeUser,
    saveIntervention,
    saveCommitment,
    confirmCommitmentByParent,
    navigate,
  } = useApp();

  const [tab, setTab] = useState<'REMINDER' | 'PARENT_MEETING' | 'SUPPORT_PLAN' | 'COMMITMENTS'>(initialTab);
  const [studentFilter, setStudentFilter] = useState('ALL');

  const [intModalOpen, setIntModalOpen] = useState(false);
  const [intForm, setIntForm] = useState<Partial<InterventionItem>>({});
  const [cmtModalOpen, setCmtModalOpen] = useState(false);
  const [cmtForm, setCmtForm] = useState<Partial<CommitmentItem>>({});

  const role = activeUser?.role ?? 'ADMIN';
  const canCreate = role === 'ADMIN' || role === 'GVCN';

  const filteredInterventions = useMemo(() => {
    if (tab === 'COMMITMENTS') return [];
    return visibleInterventions
      .filter((i) => i.category === tab)
      .filter((i) => studentFilter === 'ALL' || i.studentId === studentFilter);
  }, [visibleInterventions, tab, studentFilter]);

  const filteredCommitments = useMemo(
    () => visibleCommitments.filter((c) => studentFilter === 'ALL' || c.studentId === studentFilter),
    [visibleCommitments, studentFilter],
  );

  const openCreateIntervention = (category: InterventionCategory) => {
    const firstStu = visibleStudents[0];
    const today = new Date().toISOString().slice(0, 10);
    const nextTwoWeeks = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    setIntForm({
      category,
      studentId: firstStu?.id || '',
      title: '',
      issue: '',
      goal: '',
      actions: '',
      channel: 'Điện thoại & Gặp trực tiếp',
      parentOpinion: '',
      ownerName: activeUser?.displayName || 'GVCN',
      startDate: today,
      dueDate: nextTwoWeeks,
      progress: 20,
      status: 'IN_PROGRESS',
      outcome: '',
    });
    setIntModalOpen(true);
  };

  const openCreateCommitment = () => {
    const firstStu = visibleStudents[0];
    const today = new Date().toISOString().slice(0, 10);
    const nextTwoWeeks = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    setCmtForm({
      studentId: firstStu?.id || '',
      content: '',
      createdDate: today,
      dueDate: nextTwoWeeks,
      participants: `Học sinh, ${activeUser?.displayName || 'GVCN'}, Phụ huynh`,
      parentConfirmed: false,
      status: 'ACTIVE',
      result: '',
    });
    setCmtModalOpen(true);
  };

  const handleSaveInt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!intForm.studentId || !intForm.title?.trim()) return;
    await saveIntervention({
      id: intForm.id,
      category: intForm.category || 'SUPPORT_PLAN',
      studentId: intForm.studentId,
      studentName: intForm.studentName || '',
      classId: intForm.classId || '',
      className: intForm.className || '',
      homeroomTeacherId: intForm.homeroomTeacherId || '',
      parentUserId: intForm.parentUserId || '',
      title: intForm.title.trim(),
      issue: intForm.issue || '',
      goal: intForm.goal || '',
      actions: intForm.actions || '',
      channel: intForm.channel,
      parentOpinion: intForm.parentOpinion,
      ownerName: intForm.ownerName || activeUser?.displayName || 'GVCN',
      startDate: intForm.startDate || new Date().toISOString().slice(0, 10),
      dueDate: intForm.dueDate || new Date().toISOString().slice(0, 10),
      progress: Number(intForm.progress) || 0,
      status: intForm.status || 'IN_PROGRESS',
      outcome: intForm.outcome || '',
    });
    setIntModalOpen(false);
  };

  const handleSaveCmt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cmtForm.studentId || !cmtForm.content?.trim()) return;
    await saveCommitment({
      id: cmtForm.id,
      studentId: cmtForm.studentId,
      studentName: cmtForm.studentName || '',
      classId: cmtForm.classId || '',
      className: cmtForm.className || '',
      homeroomTeacherId: cmtForm.homeroomTeacherId || '',
      parentUserId: cmtForm.parentUserId || '',
      content: cmtForm.content.trim(),
      createdDate: cmtForm.createdDate || new Date().toISOString().slice(0, 10),
      dueDate: cmtForm.dueDate || new Date().toISOString().slice(0, 10),
      participants: cmtForm.participants || '',
      parentConfirmed: Boolean(cmtForm.parentConfirmed),
      parentComment: cmtForm.parentComment,
      status: cmtForm.status || 'ACTIVE',
      result: cmtForm.result || '',
    });
    setCmtModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D] tracking-tight">Can thiệp & Đồng hành Giáo dục</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Quy trình hỗ trợ tiến bộ: Sự việc → Nhắc nhở → Trao đổi phụ huynh → Cam kết → Kế hoạch hỗ trợ → Đánh giá tiến bộ.
          </p>
        </div>
        {canCreate && (
          <Button
            onClick={() =>
              tab === 'COMMITMENTS'
                ? openCreateCommitment()
                : openCreateIntervention(tab)
            }
          >
            <Plus className="w-4 h-4" />
            {tab === 'COMMITMENTS'
              ? 'Lập cam kết mới'
              : tab === 'REMINDER'
                ? 'Ghi nhận nhắc nhở'
                : tab === 'PARENT_MEETING'
                  ? 'Ghi nhận trao đổi PH'
                  : 'Tạo kế hoạch hỗ trợ'}
          </Button>
        )}
      </div>

      {/* Tabs + Student filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto bg-white border border-slate-200 p-1 rounded-xl">
          {[
            { id: 'SUPPORT_PLAN', label: 'Kế hoạch hỗ trợ' },
            { id: 'REMINDER', label: 'Nhắc nhở' },
            { id: 'PARENT_MEETING', label: 'Trao đổi phụ huynh' },
            { id: 'COMMITMENTS', label: 'Cam kết giáo dục' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                tab === t.id ? 'bg-[#172B4D] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <select
          value={studentFilter}
          onChange={(e) => setStudentFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#172B4D] min-h-[40px]"
        >
          <option value="ALL">Tất cả học sinh</option>
          {visibleStudents.map((s) => (
            <option key={s.id} value={s.id}>
              {s.fullName} ({s.className})
            </option>
          ))}
        </select>
      </div>

      {/* Interventions View */}
      {tab !== 'COMMITMENTS' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredInterventions.length === 0 ? (
            <Card className="lg:col-span-2">
              <EmptyState title="Chưa có bản ghi trong mục này" description="Bắt đầu ghi nhận các bước đồng hành để theo dõi tiến bộ của học sinh." />
            </Card>
          ) : (
            filteredInterventions.map((it) => (
              <Card key={it.id} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <button
                      type="button"
                      onClick={() => navigate('student-profile', { studentId: it.studentId })}
                      className="text-xs font-bold text-[#3B82F6] hover:underline cursor-pointer"
                    >
                      {it.studentName} · Lớp {it.className}
                    </button>
                    <h3 className="text-base font-bold text-[#172B4D] mt-0.5">{it.title}</h3>
                  </div>
                  <span className="text-xs font-semibold text-slate-600 tabular-nums">{it.progress}%</span>
                </div>

                <ProgressBar value={it.progress} tone={it.progress >= 80 ? 'success' : 'blue'} />

                <div className="text-xs text-slate-600 space-y-1.5">
                  {it.issue && (
                    <p>
                      <strong className="text-[#172B4D]">Vấn đề cần hỗ trợ:</strong> {it.issue}
                    </p>
                  )}
                  {it.goal && (
                    <p>
                      <strong className="text-[#172B4D]">Mục tiêu:</strong> {it.goal}
                    </p>
                  )}
                  {it.actions && (
                    <p className="whitespace-pre-line">
                      <strong className="text-[#172B4D]">Biện pháp:</strong> {it.actions}
                    </p>
                  )}
                  {it.parentOpinion && (
                    <p className="text-[#16A34A]">
                      <strong>Ý kiến phụ huynh:</strong> {it.parentOpinion}
                    </p>
                  )}
                  {it.outcome && (
                    <p>
                      <strong className="text-[#172B4D]">Kết quả đánh giá:</strong> {it.outcome}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                  <span>
                    Phụ trách: {it.ownerName} · Hạn {it.dueDate}
                  </span>
                  {canCreate && (
                    <button
                      type="button"
                      onClick={() => {
                        setIntForm({ ...it });
                        setIntModalOpen(true);
                      }}
                      className="font-semibold text-[#3B82F6] hover:underline cursor-pointer"
                    >
                      Cập nhật tiến độ
                    </button>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Commitments View */}
      {tab === 'COMMITMENTS' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredCommitments.length === 0 ? (
            <Card className="lg:col-span-2">
              <EmptyState title="Chưa có bản cam kết nào" description="Lập cam kết rèn luyện có sự đồng hành giữa học sinh, giáo viên và phụ huynh." />
            </Card>
          ) : (
            filteredCommitments.map((c) => (
              <Card key={c.id} className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => navigate('student-profile', { studentId: c.studentId })}
                    className="font-bold text-[#3B82F6] hover:underline cursor-pointer"
                  >
                    {c.studentName} · Lớp {c.className}
                  </button>
                  <span
                    className={`font-bold ${
                      c.status === 'OVERDUE'
                        ? 'text-red-600'
                        : c.status === 'COMPLETED'
                          ? 'text-[#16A34A]'
                          : 'text-[#3B82F6]'
                    }`}
                  >
                    {c.status === 'OVERDUE'
                      ? 'Đến hạn đánh giá'
                      : c.status === 'COMPLETED'
                        ? 'Hoàn thành tốt'
                        : 'Đang thực hiện'}
                  </span>
                </div>
                <p className="text-sm font-semibold text-[#172B4D] leading-relaxed">{c.content}</p>
                <div className="text-xs text-slate-600 space-y-1">
                  <p>
                    <strong>Thành phần tham gia:</strong> {c.participants}
                  </p>
                  <p className="tabular-nums">
                    <strong>Thời hạn:</strong> {c.createdDate} → {c.dueDate}
                  </p>
                  <p>
                    <strong>Kết quả:</strong> {c.result || 'Đang theo dõi'}
                  </p>
                  {c.parentComment && (
                    <p className="text-[#16A34A]">
                      <strong>Phụ huynh xác nhận:</strong> {c.parentComment}
                    </p>
                  )}
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <span className={c.parentConfirmed ? 'text-[#16A34A] font-semibold' : 'text-amber-700 font-semibold'}>
                    {c.parentConfirmed ? 'Phụ huynh đã xác nhận đồng hành' : 'Chờ phụ huynh xác nhận'}
                  </span>
                  {role === 'PARENT' && !c.parentConfirmed && (
                    <Button
                      size="sm"
                      variant="success"
                      onClick={() => confirmCommitmentByParent(c.id, 'Gia đình đã xem và đồng hành cùng con thực hiện cam kết.')}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Xác nhận đồng hành
                    </Button>
                  )}
                  {canCreate && (
                    <button
                      type="button"
                      onClick={() => {
                        setCmtForm({ ...c });
                        setCmtModalOpen(true);
                      }}
                      className="font-semibold text-[#3B82F6] hover:underline cursor-pointer"
                    >
                      Đánh giá / Sửa
                    </button>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Intervention Modal */}
      <Modal
        open={intModalOpen}
        onClose={() => setIntModalOpen(false)}
        title={intForm.id ? 'Cập nhật tiến độ hỗ trợ' : 'Tạo bản ghi can thiệp / hỗ trợ'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveInt} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Học sinh</FieldLabel>
              <select
                required
                value={intForm.studentId || ''}
                onChange={(e) => setIntForm((p) => ({ ...p, studentId: e.target.value }))}
                className={inputCls}
              >
                {visibleStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.className})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel required>Phân loại</FieldLabel>
              <select
                value={intForm.category || 'SUPPORT_PLAN'}
                onChange={(e) => setIntForm((p) => ({ ...p, category: e.target.value as InterventionCategory }))}
                className={inputCls}
              >
                <option value="REMINDER">Nhắc nhở giáo dục</option>
                <option value="PARENT_MEETING">Trao đổi phụ huynh</option>
                <option value="SUPPORT_PLAN">Kế hoạch hỗ trợ</option>
              </select>
            </div>
          </div>

          <div>
            <FieldLabel required>Tiêu đề</FieldLabel>
            <input
              type="text"
              required
              value={intForm.title || ''}
              onChange={(e) => setIntForm((p) => ({ ...p, title: e.target.value }))}
              className={inputCls}
            />
          </div>

          <div>
            <FieldLabel>Vấn đề cần hỗ trợ</FieldLabel>
            <textarea rows={2} value={intForm.issue || ''} onChange={(e) => setIntForm((p) => ({ ...p, issue: e.target.value }))} className={inputCls} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel>Mục tiêu giáo dục</FieldLabel>
              <textarea rows={2} value={intForm.goal || ''} onChange={(e) => setIntForm((p) => ({ ...p, goal: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <FieldLabel>Biện pháp phối hợp</FieldLabel>
              <textarea rows={2} value={intForm.actions || ''} onChange={(e) => setIntForm((p) => ({ ...p, actions: e.target.value }))} className={inputCls} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <FieldLabel>Tiến độ ({intForm.progress ?? 0}%)</FieldLabel>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={intForm.progress ?? 0}
                onChange={(e) => setIntForm((p) => ({ ...p, progress: Number(e.target.value) }))}
                className="w-full mt-2"
              />
            </div>
            <div>
              <FieldLabel>Trạng thái</FieldLabel>
              <select
                value={intForm.status || 'IN_PROGRESS'}
                onChange={(e) => setIntForm((p) => ({ ...p, status: e.target.value as InterventionItem['status'] }))}
                className={inputCls}
              >
                <option value="PLANNED">Lên kế hoạch</option>
                <option value="IN_PROGRESS">Đang thực hiện</option>
                <option value="NEEDS_REVIEW">Cần đánh giá</option>
                <option value="COMPLETED">Hoàn thành</option>
              </select>
            </div>
            <div>
              <FieldLabel>Hạn đánh giá</FieldLabel>
              <input
                type="date"
                value={intForm.dueDate || ''}
                onChange={(e) => setIntForm((p) => ({ ...p, dueDate: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <FieldLabel>Kết quả / Nhận xét tiến bộ</FieldLabel>
            <input
              type="text"
              value={intForm.outcome || ''}
              onChange={(e) => setIntForm((p) => ({ ...p, outcome: e.target.value }))}
              className={inputCls}
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="secondary" onClick={() => setIntModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">Lưu kế hoạch</Button>
          </div>
        </form>
      </Modal>

      {/* Commitment Modal */}
      <Modal
        open={cmtModalOpen}
        onClose={() => setCmtModalOpen(false)}
        title={cmtForm.id ? 'Đánh giá / Cập nhật cam kết' : 'Lập bản cam kết mới'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveCmt} className="space-y-4">
          <div>
            <FieldLabel required>Học sinh</FieldLabel>
            <select
              required
              value={cmtForm.studentId || ''}
              onChange={(e) => setCmtForm((p) => ({ ...p, studentId: e.target.value }))}
              className={inputCls}
            >
              {visibleStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.className})
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel required>Nội dung cam kết (tích cực, cụ thể, đo lường được)</FieldLabel>
            <textarea
              rows={3}
              required
              value={cmtForm.content || ''}
              onChange={(e) => setCmtForm((p) => ({ ...p, content: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Thời hạn đánh giá</FieldLabel>
              <input
                type="date"
                required
                value={cmtForm.dueDate || ''}
                onChange={(e) => setCmtForm((p) => ({ ...p, dueDate: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel>Trạng thái</FieldLabel>
              <select
                value={cmtForm.status || 'ACTIVE'}
                onChange={(e) => setCmtForm((p) => ({ ...p, status: e.target.value as CommitmentItem['status'] }))}
                className={inputCls}
              >
                <option value="ACTIVE">Đang thực hiện</option>
                <option value="COMPLETED">Hoàn thành tốt</option>
                <option value="OVERDUE">Đến hạn đánh giá</option>
                <option value="REVIEWED">Đã tổng kết</option>
              </select>
            </div>
          </div>
          <div>
            <FieldLabel>Kết quả thực hiện</FieldLabel>
            <input
              type="text"
              value={cmtForm.result || ''}
              onChange={(e) => setCmtForm((p) => ({ ...p, result: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="secondary" onClick={() => setCmtModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">Lưu cam kết</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
