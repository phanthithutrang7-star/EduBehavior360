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
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] tracking-tight">Cảnh báo</h1>
        <div className="flex items-center gap-2">
          <select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} className={inputCls}>
            <option value="ALL">Mọi mức độ</option>
            <option value="CRITICAL">Khẩn</option>
            <option value="HIGH">Ưu tiên cao</option>
            <option value="WARNING">Lưu ý</option>
            <option value="INFO">Thông tin</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={inputCls}>
            <option value="ACTIVE">Đang mở</option>
            <option value="RESOLVED">Đã xong</option>
            <option value="ALL">Tất cả</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            title="Không có cảnh báo"
            description="Chưa có cảnh báo nào trong bộ lọc hiện tại."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((al) => (
            <Card key={al.id} className="flex flex-col justify-between gap-3.5">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <SeverityLabel severity={al.severity} />
                  <span className="text-xs font-medium text-slate-500">{statusLabels[al.status]}</span>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => navigate('student-profile', { studentId: al.studentId })}
                    className="text-base font-bold text-[#0F172A] hover:text-[#2563EB] cursor-pointer text-left"
                  >
                    {al.studentName} · Lớp {al.className}
                  </button>
                  <p className="text-xs font-semibold text-[#2563EB] mt-0.5">{al.type}</p>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{al.reason}</p>
                <p className="text-xs text-slate-500 pt-1">
                  <strong className="text-[#0F172A]">Gợi ý:</strong> {al.suggestedAction}
                </p>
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
