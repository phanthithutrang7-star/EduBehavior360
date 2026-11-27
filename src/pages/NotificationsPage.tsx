import React, { useMemo, useState } from 'react';
import { CheckCircle2, Mail, Plus, Send } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NotificationItem } from '../types';
import { Button, Card, EmptyState, FieldLabel, inputCls, Modal } from '../components/ui/Primitives';

export const NotificationsPage: React.FC = () => {
  const {
    visibleNotifications,
    visibleStudents,
    activeUser,
    createNotification,
    markNotificationRead,
  } = useApp();

  const [tab, setTab] = useState<'ALL' | 'PARENT' | 'INTERNAL'>('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [composeOpen, setComposeOpen] = useState(false);

  const [targetStudentId, setTargetStudentId] = useState(visibleStudents[0]?.id || '');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [coordinationNote, setCoordinationNote] = useState('');
  const [replyTextMap, setReplyTextMap] = useState<Record<string, string>>({});

  const role = activeUser?.role ?? 'ADMIN';
  const canCompose = role === 'ADMIN' || role === 'GVCN';

  const filtered = useMemo(() => {
    return visibleNotifications
      .filter((n) =>
        tab === 'ALL'
          ? true
          : tab === 'PARENT'
            ? n.recipientRole === 'PARENT'
            : n.recipientRole !== 'PARENT',
      )
      .filter((n) => statusFilter === 'ALL' || n.status === statusFilter);
  }, [visibleNotifications, tab, statusFilter]);

  const statusText: Record<NotificationItem['status'], string> = {
    PENDING: 'Chờ gửi',
    SENT: 'Đã gửi',
    DELIVERED: 'Đã chuyển tới',
    READ: 'Đã đọc',
    FAILED: 'Gửi lỗi',
  };

  const handleCompose = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = visibleStudents.find((s) => s.id === targetStudentId);
    if (!stu || !title.trim() || !body.trim()) return;
    await createNotification({
      recipientId: stu.parentUserId,
      recipientRole: 'PARENT',
      recipientName: stu.parentName || `Phụ huynh em ${stu.fullName}`,
      studentId: stu.id,
      studentName: stu.fullName,
      classId: stu.classId,
      title: title.trim(),
      body: body.trim(),
      coordinationNote: coordinationNote.trim(),
      status: 'SENT',
      parentAcknowledged: false,
    });
    setTitle('');
    setBody('');
    setCoordinationNote('');
    setComposeOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D] tracking-tight">Trung tâm thông báo</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Theo dõi trạng thái gửi, trạng thái đọc và phản hồi phối hợp giữa Nhà trường – Giáo viên – Phụ huynh.
          </p>
        </div>
        {canCompose && (
          <Button onClick={() => setComposeOpen(true)}>
            <Plus className="w-4 h-4" />
            Gửi thông báo phụ huynh
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-white border border-slate-200 p-1 rounded-xl w-fit">
          {[
            { id: 'ALL', label: 'Tất cả' },
            { id: 'PARENT', label: 'Thông báo phụ huynh' },
            { id: 'INTERNAL', label: 'Thông báo nội bộ' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === t.id ? 'bg-[#172B4D] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${inputCls} sm:w-52`}>
          <option value="ALL">Tất cả trạng thái</option>
          <option value="PENDING">Chờ gửi</option>
          <option value="SENT">Đã gửi</option>
          <option value="DELIVERED">Đã chuyển tới</option>
          <option value="READ">Đã đọc</option>
        </select>
      </div>

      {/* List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <Card>
            <EmptyState title="Chưa có thông báo nào" description="Các thông báo mới sẽ xuất hiện theo thời gian thực tại đây." />
          </Card>
        ) : (
          filtered.map((n) => (
            <Card key={n.id} className={n.status !== 'READ' ? 'border-[#3B82F6]/40 bg-[#EAF2FF]/15' : ''}>
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#3B82F6]">
                      {n.recipientRole === 'PARENT' ? 'Phụ huynh' : 'Nội bộ'}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-600">Người nhận: {n.recipientName}</span>
                    {n.studentName && (
                      <>
                        <span className="text-slate-300">·</span>
                        <span className="text-slate-600">HS: {n.studentName}</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-[#172B4D]">{n.title}</h3>
                  <p className="text-sm text-slate-700 leading-relaxed">{n.body}</p>
                  {n.coordinationNote && (
                    <p className="text-xs text-[#172B4D] bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2">
                      <strong>Hướng phối hợp:</strong> {n.coordinationNote}
                    </p>
                  )}
                  {n.parentReply && (
                    <p className="text-xs text-[#16A34A] bg-emerald-50/70 border border-emerald-200/70 rounded-lg px-3 py-2">
                      <strong>Phản hồi phụ huynh:</strong> {n.parentReply}
                    </p>
                  )}
                </div>

                <div className="flex flex-col items-start md:items-end gap-2 shrink-0 text-xs">
                  <span
                    className={`font-semibold ${
                      n.status === 'READ' ? 'text-[#16A34A]' : 'text-[#3B82F6]'
                    }`}
                  >
                    {statusText[n.status]}
                  </span>
                  {n.createdAt && (
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {new Date(n.createdAt).toLocaleString('vi-VN')}
                    </span>
                  )}
                  {n.status !== 'READ' && (
                    <Button size="sm" variant="secondary" onClick={() => markNotificationRead(n.id)}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Đánh dấu đã đọc
                    </Button>
                  )}
                </div>
              </div>

              {role === 'PARENT' && !n.parentReply && (
                <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={replyTextMap[n.id] || ''}
                    onChange={(e) => setReplyTextMap((p) => ({ ...p, [n.id]: e.target.value }))}
                    placeholder="Gửi phản hồi phối hợp tới Giáo viên chủ nhiệm..."
                    className={inputCls}
                  />
                  <Button
                    size="sm"
                    disabled={!(replyTextMap[n.id] || '').trim()}
                    onClick={() => {
                      markNotificationRead(n.id, (replyTextMap[n.id] || '').trim());
                      setReplyTextMap((p) => ({ ...p, [n.id]: '' }));
                    }}
                  >
                    <Send className="w-3.5 h-3.5" />
                    Gửi phản hồi
                  </Button>
                </div>
              )}
            </Card>
          ))
        )}
      </div>

      {/* Compose Parent Notification Modal */}
      <Modal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="Gửi thông báo phối hợp phụ huynh"
        subtitle="Sử dụng ngôn ngữ tôn trọng, khách quan và hướng tới đồng hành phát triển học sinh."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCompose} className="space-y-4">
          <div>
            <FieldLabel required>Chọn học sinh</FieldLabel>
            <select
              required
              value={targetStudentId}
              onChange={(e) => setTargetStudentId(e.target.value)}
              className={inputCls}
            >
              {visibleStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.className}) — PH: {s.parentName || 'Phụ huynh'}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel required>Tiêu đề thông báo</FieldLabel>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Trao đổi định kỳ về tiến bộ học tập & nề nếp tuần 12"
              className={inputCls}
            />
          </div>
          <div>
            <FieldLabel required>Nội dung thông báo</FieldLabel>
            <textarea
              rows={3}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <FieldLabel>Hướng phối hợp cùng gia đình</FieldLabel>
            <input
              type="text"
              value={coordinationNote}
              onChange={(e) => setCoordinationNote(e.target.value)}
              placeholder="Gợi ý cách gia đình và giáo viên cùng hỗ trợ em..."
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="secondary" onClick={() => setComposeOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">
              <Mail className="w-4 h-4" />
              Gửi thông báo
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
