import React, { useMemo, useState } from 'react';
import { Download, PenLine, Search, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ViolationRecord, getCurrentMonthKey } from '../types';
import {
  Button,
  Card,
  EmptyState,
  FieldLabel,
  LevelLabel,
  Modal,
  Pagination,
  ViolationStatusText,
  inputCls,
} from '../components/ui/Primitives';
import { exportToExcel } from '../utils/excel';

const PAGE_SIZE = 12;

function isSameDay(iso: string, ref: Date): boolean {
  const d = new Date(iso);
  return (
    d.getFullYear() === ref.getFullYear() &&
    d.getMonth() === ref.getMonth() &&
    d.getDate() === ref.getDate()
  );
}

function isWithinDays(iso: string, days: number, ref: Date): boolean {
  const diff = ref.getTime() - new Date(iso).getTime();
  return diff >= 0 && diff <= days * 24 * 3600 * 1000;
}

export const ViolationsPage: React.FC<{ verificationMode?: boolean }> = ({
  verificationMode = false,
}) => {
  const {
    activeUser,
    visibleViolations,
    visibleClasses,
    violationCodes,
    setSelectedViolationId,
    setQuickEntryOpen,
    updateViolationStatus,
    addToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [timeFilter, setTimeFilter] = useState<'ALL' | 'TODAY' | 'WEEK' | 'MONTH'>('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [codeFilter, setCodeFilter] = useState('ALL');
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [teacherFilter, setTeacherFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState(
    verificationMode ? 'PENDING_VERIFICATION' : 'ALL',
  );
  const [page, setPage] = useState(1);

  // Cancel erroneous violation modal (Admin / GVCN)
  const [cancelTarget, setCancelTarget] = useState<ViolationRecord | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const today = useMemo(() => new Date(), []);
  const currentMonth = getCurrentMonthKey();

  const reporterOptions = useMemo(() => {
    const map = new Map<string, string>();
    visibleViolations.forEach((v) => {
      if (!map.has(v.reporterId)) {
        map.set(v.reporterId, `${v.reporterName}${v.reporterSubject ? ` (${v.reporterSubject})` : ''}`);
      }
    });
    return Array.from(map.entries());
  }, [visibleViolations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleViolations
      .filter((v) => {
        if (verificationMode && v.status !== 'PENDING_VERIFICATION' && statusFilter === 'PENDING_VERIFICATION') {
          return false;
        }
        if (timeFilter === 'TODAY' && !isSameDay(v.occurredAt, today)) return false;
        if (timeFilter === 'WEEK' && !isWithinDays(v.occurredAt, 7, today)) return false;
        if (timeFilter === 'MONTH' && v.monthKey !== currentMonth) return false;
        if (classFilter !== 'ALL' && v.classId !== classFilter) return false;
        if (codeFilter !== 'ALL' && v.violationCodeId !== codeFilter) return false;
        if (levelFilter !== 'ALL' && String(v.level) !== levelFilter) return false;
        if (teacherFilter !== 'ALL' && v.reporterId !== teacherFilter) return false;
        if (statusFilter !== 'ALL' && v.status !== statusFilter) return false;
        if (
          q &&
          !v.studentName.toLowerCase().includes(q) &&
          !v.studentCode.toLowerCase().includes(q) &&
          !v.violationCode.toLowerCase().includes(q) &&
          !v.violationNameVi.toLowerCase().includes(q) &&
          !v.reporterName.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  }, [
    visibleViolations,
    verificationMode,
    timeFilter,
    classFilter,
    codeFilter,
    levelFilter,
    teacherFilter,
    statusFilter,
    search,
    today,
    currentMonth,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const canCancel = activeUser?.role === 'ADMIN' || activeUser?.role === 'GVCN';
  const canRecord = activeUser?.role !== 'PARENT' && activeUser?.role !== 'BGH';

  const handleExport = () => {
    exportToExcel(
      filtered.map((v) => ({
        'Mã phiếu': v.recordCode,
        'Thời gian': new Date(v.occurredAt).toLocaleString('vi-VN'),
        'Mã HS': v.studentCode,
        'Học sinh': v.studentName,
        Lớp: v.className,
        'Mã lỗi': v.violationCode,
        'Tên lỗi': v.violationNameVi,
        'Cấp độ': `Cấp ${v.level}`,
        'Điểm trừ': v.status === 'CANCELLED' ? 0 : -v.pointsDeducted,
        'Lần vi phạm/tháng': v.repeatCount,
        'Giáo viên ghi nhận': v.reporterName,
        'Môn học': v.reporterSubject || '—',
        'Trạng thái': v.status,
        'Mô tả': v.description || '—',
      })),
      `DanhSachViPham_${currentMonth}.xlsx`,
      'ViPham',
    );
    addToast('success', `Đã xuất ${filtered.length} bản ghi vi phạm ra Excel.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D]">
            {verificationMode ? 'Xác minh & Rà soát lỗi vi phạm' : 'Danh sách lỗi vi phạm'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Lọc theo ngày, tuần, tháng, mã lỗi, cấp độ và giáo viên ghi nhận. Admin/GVCN có thể hủy lỗi sai kèm lý do bắt buộc (lưu Audit Log).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="secondary" onClick={handleExport}>
            <Download className="w-4 h-4 text-[#16A34A]" />
            Xuất Excel
          </Button>
          {canRecord && (
            <Button variant="brand" onClick={() => setQuickEntryOpen(true)}>
              <PenLine className="w-4 h-4" />
              Ghi nhận lỗi nhanh
            </Button>
          )}
        </div>
      </div>

      {/* Multi-Filter Bar */}
      <Card padding="sm" className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm học sinh, mã lỗi, giáo viên..."
              className={`${inputCls} pl-9`}
            />
          </div>

          <select
            value={timeFilter}
            onChange={(e) => {
              setTimeFilter(e.target.value as typeof timeFilter);
              setPage(1);
            }}
            className={inputCls}
          >
            <option value="ALL">Tất cả thời gian</option>
            <option value="TODAY">Hôm nay</option>
            <option value="WEEK">7 ngày qua (Tuần)</option>
            <option value="MONTH">Tháng hiện tại</option>
          </select>

          <select
            value={classFilter}
            onChange={(e) => {
              setClassFilter(e.target.value);
              setPage(1);
            }}
            className={inputCls}
          >
            <option value="ALL">Tất cả lớp</option>
            {visibleClasses.map((c) => (
              <option key={c.id} value={c.id}>
                Lớp {c.code} ({c.educationLevel})
              </option>
            ))}
          </select>

          <select
            value={codeFilter}
            onChange={(e) => {
              setCodeFilter(e.target.value);
              setPage(1);
            }}
            className={inputCls}
          >
            <option value="ALL">Tất cả mã lỗi</option>
            {violationCodes.map((vc) => (
              <option key={vc.id} value={vc.id}>
                {vc.code} – {vc.nameVi}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <select
            value={levelFilter}
            onChange={(e) => {
              setLevelFilter(e.target.value);
              setPage(1);
            }}
            className={inputCls}
          >
            <option value="ALL">Tất cả cấp độ</option>
            <option value="1">Cấp 1 (-2đ)</option>
            <option value="2">Cấp 2 (-5đ)</option>
            <option value="3">Cấp 3 (-7đ)</option>
            <option value="4">Cấp 4 (-10đ)</option>
          </select>

          <select
            value={teacherFilter}
            onChange={(e) => {
              setTeacherFilter(e.target.value);
              setPage(1);
            }}
            className={inputCls}
          >
            <option value="ALL">Tất cả giáo viên ghi nhận</option>
            {reporterOptions.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className={inputCls}
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="VERIFIED">Đã ghi nhận / Xác minh</option>
            <option value="PENDING_VERIFICATION">Chờ xác minh</option>
            <option value="ADJUSTED">Đã điều chỉnh</option>
            <option value="CANCELLED">Đã hủy (Lỗi sai)</option>
          </select>
        </div>
      </Card>

      {/* Table */}
      <Card padding="none" className="overflow-hidden">
        {pageItems.length === 0 ? (
          <EmptyState
            title="Không tìm thấy bản ghi vi phạm phù hợp"
            description="Thử thay đổi bộ lọc thời gian, lớp, mã lỗi, cấp độ hoặc giáo viên."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold text-slate-500">
                  <th className="py-3 px-4">Thời gian</th>
                  <th className="py-3 px-4">Học sinh & Lớp</th>
                  <th className="py-3 px-4">Mã lỗi & Nội dung</th>
                  <th className="py-3 px-4">Cấp độ</th>
                  <th className="py-3 px-4">Giáo viên & Môn</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4 text-right">Điểm trừ</th>
                  {canCancel && <th className="py-3 px-4 text-right">Thao tác</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageItems.map((v) => (
                  <tr
                    key={v.id}
                    onClick={() => setSelectedViolationId(v.id)}
                    className="hover:bg-[#F5F9FF] cursor-pointer"
                  >
                    <td className="py-3 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {new Date(v.occurredAt).toLocaleString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        day: '2-digit',
                        month: '2-digit',
                      })}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-bold text-[#172B4D]">{v.studentName}</div>
                      <div className="text-[11px] text-slate-400">
                        {v.className} · {v.studentCode}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div>
                        <span className="font-mono text-xs font-bold text-[#2563EB] mr-1.5">
                          {v.violationCode}
                        </span>
                        <span className="font-medium text-[#172B4D]">{v.violationNameVi}</span>
                        {v.repeatCount >= 2 && (
                          <span className="ml-1.5 text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                            Lần {v.repeatCount}/tháng
                          </span>
                        )}
                      </div>
                      {v.description && (
                        <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{v.description}</p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <LevelLabel level={v.level} />
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="font-semibold text-[#172B4D]">{v.reporterName}</div>
                      <div className="text-slate-400">{v.reporterSubject || 'Giáo viên'}</div>
                    </td>
                    <td className="py-3 px-4">
                      <ViolationStatusText status={v.status} />
                    </td>
                    <td className="py-3 px-4 text-right font-extrabold text-[#EF4444] tabular-nums">
                      {v.status === 'CANCELLED' ? (
                        <span className="text-slate-400 line-through">-{v.pointsDeducted}đ</span>
                      ) : (
                        `-${v.pointsDeducted}đ`
                      )}
                    </td>
                    {canCancel && (
                      <td
                        className="py-3 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {v.status !== 'CANCELLED' && (
                          <button
                            type="button"
                            onClick={() => {
                              setCancelTarget(v);
                              setCancelReason('');
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                            title="Hủy lỗi ghi nhận sai (lưu Audit Log)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hủy lỗi
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="px-4 pb-4">
          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        </div>
      </Card>

      {/* Cancel Erroneous Violation Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Hủy lỗi vi phạm ghi nhận sai"
        subtitle={
          cancelTarget
            ? `${cancelTarget.recordCode} · ${cancelTarget.studentName} (${cancelTarget.className}) · ${cancelTarget.violationCode} (-${cancelTarget.pointsDeducted}đ)`
            : ''
        }
        maxWidth="max-w-md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!cancelTarget || !cancelReason.trim()) return;
            await updateViolationStatus(cancelTarget.id, 'CANCELLED', cancelReason.trim());
            setCancelTarget(null);
            setCancelReason('');
          }}
          className="space-y-4"
        >
          <p className="text-xs text-slate-600 leading-relaxed">
            Điểm trừ <strong>-{cancelTarget?.pointsDeducted}đ</strong> sẽ được hoàn lại tự động vào điểm văn minh tháng của học sinh, và toàn bộ thao tác hủy cùng lý do sẽ được lưu bất biến trong Audit Log.
          </p>
          <div>
            <FieldLabel required>Lý do hủy lỗi</FieldLabel>
            <textarea
              required
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="VD: Ghi nhận nhầm học sinh cùng tên trong lớp..."
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCancelTarget(null)}>
              Đóng
            </Button>
            <Button type="submit" variant="danger">
              Xác nhận hủy lỗi
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
