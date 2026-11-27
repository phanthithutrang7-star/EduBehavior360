import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AlertItem } from '../types';
import { Button, Card, EmptyState, inputCls, SeverityLabel } from '../components/ui/Primitives';

export const AlertsPage: React.FC = () => {
  const { visibleAlerts, updateAlertStatus, navigate } = useApp();
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ACTIVE');

  const filtered = useMemo(() => {
    return visibleAlerts
      .filter((a) => severityFilter === 'ALL' || a.severity === severityFilter)
      .filter((a) =>
        statusFilter === 'ACTIVE'
          ? a.status !== 'RESOLVED'
          : statusFilter === 'ALL'
            ? true
            : a.status === statusFilter,
      );
  }, [visibleAlerts, severityFilter, statusFilter]);

  const statusLabels: Record<AlertItem['status'], string> = {
    OPEN: 'Mới phát sinh',
    IN_PROGRESS: 'Đang phối hợp xử lý',
    RESOLVED: 'Đã hoàn tất hỗ trợ',
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D] tracking-tight">Trung tâm cảnh báo hỗ trợ sớm</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Tự động phát hiện từ dữ liệu thực (điểm dưới ngưỡng, hành vi tái phạm, sự việc cấp độ cao, cam kết đến hạn). Không gán nhãn định kiến học sinh.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} className={inputCls}>
            <option value="ALL">Mọi mức độ</option>
            <option value="CRITICAL">Cần hỗ trợ khẩn</option>
            <option value="HIGH">Ưu tiên cao</option>
            <option value="WARNING">Lưu ý</option>
            <option value="INFO">Thông tin</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={inputCls}>
            <option value="ACTIVE">Đang mở / Đang xử lý</option>
            <option value="RESOLVED">Đã hoàn tất</option>
            <option value="ALL">Tất cả trạng thái</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            title="Không có cảnh báo phù hợp"
            description="Tất cả cảnh báo trong bộ lọc hiện tại đã được xử lý hoặc chưa phát sinh."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((al) => (
            <Card key={al.id} className="flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <SeverityLabel severity={al.severity} />
                  <span className="text-xs font-semibold text-slate-500">{statusLabels[al.status]}</span>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => navigate('student-profile', { studentId: al.studentId })}
                    className="text-base font-bold text-[#172B4D] hover:text-[#3B82F6] cursor-pointer text-left"
                  >
                    {al.studentName} · Lớp {al.className}
                  </button>
                  <p className="text-xs font-semibold text-[#3B82F6] mt-0.5">{al.type}</p>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{al.reason}</p>
                <div className="p-3 rounded-lg bg-[#EAF2FF]/60 border border-blue-100 text-xs text-slate-700">
                  <strong className="text-[#172B4D]">Hướng xử lý gợi ý:</strong> {al.suggestedAction}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-400">
                  Phụ trách: <strong className="text-slate-600">{al.assigneeName}</strong>
                </span>
                <div className="flex items-center gap-2">
                  {al.status === 'OPEN' && (
                    <Button size="sm" variant="secondary" onClick={() => updateAlertStatus(al.id, 'IN_PROGRESS')}>
                      <Clock className="w-3.5 h-3.5" />
                      Tiếp nhận
                    </Button>
                  )}
                  {al.status !== 'RESOLVED' && (
                    <Button size="sm" variant="success" onClick={() => updateAlertStatus(al.id, 'RESOLVED')}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Hoàn tất hỗ trợ
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
