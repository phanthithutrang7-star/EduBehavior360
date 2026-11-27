import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, Plus, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  Button,
  Card,
  EmptyState,
  inputCls,
  LevelLabel,
  Pagination,
  ViolationStatusText,
} from '../components/ui/Primitives';
import { exportToExcel } from '../utils/excel';

export const ViolationsPage: React.FC<{ verificationOnly?: boolean }> = ({ verificationOnly = false }) => {
  const {
    visibleViolations,
    visibleClasses,
    violationCodes,
    activeUser,
    setSelectedViolationId,
    setQuickEntryOpen,
    updateViolationStatus,
  } = useApp();

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState(verificationOnly ? 'PENDING_VERIFICATION' : 'ALL');
  const [repeatOnly, setRepeatOnly] = useState(false);
  const [page, setPage] = useState(1);

  const pageSize = 8;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleViolations
      .filter((v) => (verificationOnly ? v.status === 'PENDING_VERIFICATION' || v.status === 'EXPLANATION_REQUESTED' : true))
      .filter((v) => classFilter === 'ALL' || v.classId === classFilter)
      .filter((v) => levelFilter === 'ALL' || String(v.level) === levelFilter)
      .filter((v) => verificationOnly || statusFilter === 'ALL' || v.status === statusFilter)
      .filter((v) => !repeatOnly || v.isRepeat)
      .filter(
        (v) =>
          !q ||
          v.recordCode.toLowerCase().includes(q) ||
          v.studentName.toLowerCase().includes(q) ||
          v.studentCode.toLowerCase().includes(q) ||
          v.violationCode.toLowerCase().includes(q) ||
          v.violationNameVi.toLowerCase().includes(q) ||
          v.reporterName.toLowerCase().includes(q),
      );
  }, [visibleViolations, verificationOnly, search, classFilter, levelFilter, statusFilter, repeatOnly]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleExport = () => {
    exportToExcel(
      filtered.map((v) => ({
        'Mã sự việc': v.recordCode,
        'Thời gian': new Date(v.occurredAt).toLocaleString('vi-VN'),
        'Mã HS': v.studentCode,
        'Học sinh': v.studentName,
        'Lớp': v.className,
        'Mã lỗi': v.violationCode,
        'Hành vi': v.violationNameVi,
        'Cấp độ': v.level,
        'Điểm trừ': v.status === 'CANCELLED' ? 0 : v.pointsDeducted,
        'Tái phạm': v.isRepeat ? `Có (lần ${v.repeatCount})` : 'Không',
        'Người ghi nhận': v.reporterName,
        'Trạng thái': v.status,
      })),
      verificationOnly ? 'cho-xac-minh-edubehavior360.xlsx' : 'danh-sach-su-viec-edubehavior360.xlsx',
      'SuViec',
    );
  };

  const canQuickVerify = activeUser?.role === 'ADMIN' || activeUser?.role === 'GVCN';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D] tracking-tight">
            {verificationOnly ? 'Sự việc chờ xác minh' : 'Danh sách sự việc hành vi'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {verificationOnly
              ? 'Xác minh khách quan trước khi tính điểm chính thức và gửi thông báo nghiêm trọng tới phụ huynh.'
              : `Hiển thị ${filtered.length} bản ghi theo đúng phạm vi phân quyền tài khoản.`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={handleExport} disabled={filtered.length === 0}>
            <Download className="w-4 h-4" />
            Xuất Excel
          </Button>
          {activeUser?.role !== 'PARENT' && (
            <Button onClick={() => setQuickEntryOpen(true)}>
              <Plus className="w-4 h-4" />
              Ghi nhận nhanh
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card padding="sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm mã sự việc, học sinh, mã lỗi, giáo viên..."
              className={`${inputCls} pl-9`}
            />
          </div>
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
                Lớp {c.code}
              </option>
            ))}
          </select>
          <select
            value={levelFilter}
            onChange={(e) => {
              setLevelFilter(e.target.value);
              setPage(1);
            }}
            className={inputCls}
          >
            <option value="ALL">Tất cả cấp độ ({violationCodes.length} mã)</option>
            <option value="1">Cấp độ 1 · Nhẹ</option>
            <option value="2">Cấp độ 2 · Trung bình</option>
            <option value="3">Cấp độ 3 · Nặng</option>
            <option value="4">Cấp độ 4 · Nghiêm trọng</option>
          </select>
          {!verificationOnly && (
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className={inputCls}
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="PENDING_VERIFICATION">Chờ xác minh</option>
              <option value="VERIFIED">Đã xác minh</option>
              <option value="ADJUSTED">Đã điều chỉnh</option>
              <option value="EXPLANATION_REQUESTED">Yêu cầu giải trình</option>
              <option value="CANCELLED">Đã hủy</option>
            </select>
          )}
          <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-[#172B4D] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={repeatOnly}
              onChange={(e) => {
                setRepeatOnly(e.target.checked);
                setPage(1);
              }}
              className="rounded border-slate-300 text-[#3B82F6]"
            />
            Chỉ hành vi tái phạm
          </label>
        </div>
      </Card>

      {/* Table (Desktop) & Cards (Mobile) */}
      <Card padding="none" className="overflow-hidden">
        {paged.length === 0 ? (
          <EmptyState
            title={verificationOnly ? 'Không còn sự việc chờ xác minh' : 'Không tìm thấy bản ghi phù hợp'}
            description="Thử điều chỉnh bộ lọc tìm kiếm hoặc ghi nhận sự việc mới."
          />
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                    <th className="py-3 px-4">ID & Thời gian</th>
                    <th className="py-3 px-4">Học sinh & Lớp</th>
                    <th className="py-3 px-4">Mã lỗi & Nội dung</th>
                    <th className="py-3 px-4">Cấp độ</th>
                    <th className="py-3 px-4 text-right">Điểm trừ</th>
                    <th className="py-3 px-4">Người ghi nhận</th>
                    <th className="py-3 px-4">Trạng thái</th>
                    <th className="py-3 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {paged.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono text-xs font-bold text-[#172B4D]">{v.recordCode}</div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {new Date(v.occurredAt).toLocaleString('vi-VN')}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-[#172B4D]">{v.studentName}</div>
                        <div className="text-xs text-slate-500">
                          {v.studentCode} · Lớp {v.className}
                        </div>
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-[#172B4D]">{v.violationCode}</span>
                          {v.isRepeat && (
                            <span className="text-[11px] font-semibold text-amber-700">· Tái phạm lần {v.repeatCount}</span>
                          )}
                        </div>
                        <div className="text-xs text-slate-600 truncate">{v.violationNameVi}</div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <LevelLabel level={v.level} />
                      </td>
                      <td className="py-3 px-4 text-right font-bold tabular-nums text-[#172B4D] whitespace-nowrap">
                        {v.status === 'CANCELLED' ? '0' : `-${v.pointsDeducted}`}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">{v.reporterName}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <ViolationStatusText status={v.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        {canQuickVerify && v.status === 'PENDING_VERIFICATION' && (
                          <button
                            type="button"
                            onClick={() =>
                              updateViolationStatus(v.id, 'VERIFIED', 'GVCN đã đối chiếu và xác nhận sự việc')
                            }
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#16A34A] hover:underline cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Xác minh
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedViolationId(v.id)}
                          className="text-xs font-semibold text-[#3B82F6] hover:underline cursor-pointer"
                        >
                          Chi tiết
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {paged.map((v) => (
                <div
                  key={v.id}
                  onClick={() => setSelectedViolationId(v.id)}
                  className="p-4 space-y-2 hover:bg-slate-50 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#172B4D]">{v.recordCode}</span>
                    <ViolationStatusText status={v.status} />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-[#172B4D]">
                      {v.studentName} ({v.className})
                    </span>
                    <LevelLabel level={v.level} />
                  </div>
                  <p className="text-xs text-slate-600">
                    <span className="font-mono font-semibold">{v.violationCode}</span> · {v.violationNameVi}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>{v.reporterName}</span>
                    <span className="tabular-nums">{new Date(v.occurredAt).toLocaleString('vi-VN')}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="px-4 pb-4">
              <Pagination page={page} totalPages={totalPages} totalItems={filtered.length} onPageChange={setPage} />
            </div>
          </>
        )}
      </Card>
    </div>
  );
};
