import React, { useMemo, useState } from 'react';
import { Download, Plus, Search, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Student, getScoreTier } from '../types';
import {
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  FieldLabel,
  inputCls,
  Modal,
  Pagination,
} from '../components/ui/Primitives';
import { exportToExcel, parseExcelFile } from '../utils/excel';

export const StudentsPage: React.FC = () => {
  const {
    visibleStudents,
    visibleClasses,
    studentMetricsMap,
    settings,
    activeUser,
    globalSearch,
    navigate,
    saveStudent,
    bulkImportStudents,
    deleteStudent,
  } = useApp();

  const [search, setSearch] = useState(globalSearch);
  const [classFilter, setClassFilter] = useState('ALL');
  const [tierFilter, setTierFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<Student>>({});
  const [archiveTarget, setArchiveTarget] = useState<Student | null>(null);

  // Excel import modal state
  const [importOpen, setImportOpen] = useState(false);
  const [importPreview, setImportPreview] = useState<
    { studentCode: string; fullName: string; classCode: string; parentName: string; parentEmail: string; error?: string }[]
  >([]);

  const pageSize = 10;
  const isAdmin = activeUser?.role === 'ADMIN';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleStudents
      .filter((s) => classFilter === 'ALL' || s.classId === classFilter)
      .filter((s) => {
        if (tierFilter === 'ALL') return true;
        const m = studentMetricsMap[s.id];
        if (!m) return true;
        if (tierFilter === 'ATTENTION') return m.needsAttention;
        if (tierFilter === 'REPEAT') return m.repeatCountMonth > 0;
        if (tierFilter === 'GOOD') return m.currentScore >= settings.goodThreshold;
        return true;
      })
      .filter(
        (s) =>
          !q ||
          s.fullName.toLowerCase().includes(q) ||
          s.studentCode.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q),
      );
  }, [visibleStudents, search, classFilter, tierFilter, studentMetricsMap, settings]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openCreate = () => {
    const defaultClass = visibleClasses[0];
    setEditing({
      studentCode: `HS26${String(visibleStudents.length + 101)}`,
      fullName: '',
      classId: defaultClass?.id || '',
      className: defaultClass?.code || '',
      grade: defaultClass?.grade || 'Khối 10',
      parentName: '',
      parentEmail: '',
      studentEmail: '',
      status: 'ACTIVE',
      previousMonthScore: 100,
    });
    setEditModalOpen(true);
  };

  const openEdit = (stu: Student) => {
    setEditing({ ...stu });
    setEditModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing.studentCode?.trim() || !editing.fullName?.trim() || !editing.classId) return;
    await saveStudent({
      id: editing.id,
      studentCode: editing.studentCode.trim(),
      fullName: editing.fullName.trim(),
      classId: editing.classId,
      className: editing.className || '',
      grade: editing.grade || 'Khối 10',
      homeroomTeacherId: editing.homeroomTeacherId || '',
      homeroomTeacherName: editing.homeroomTeacherName || '',
      parentUserId: editing.parentUserId || '',
      parentName: editing.parentName || '',
      parentEmail: editing.parentEmail || '',
      studentEmail: editing.studentEmail || '',
      schoolYearId: editing.schoolYearId || settings.activeSchoolYearId,
      status: editing.status || 'ACTIVE',
      previousMonthScore: editing.previousMonthScore ?? 100,
    });
    setEditModalOpen(false);
  };

  const handleExport = () => {
    exportToExcel(
      filtered.map((s) => {
        const m = studentMetricsMap[s.id];
        return {
          'Mã học sinh': s.studentCode,
          'Họ tên': s.fullName,
          'Lớp': s.className,
          'Khối': s.grade,
          'GVCN': s.homeroomTeacherName || '',
          'Điểm tháng hiện tại': m?.currentScore ?? 100,
          'Số sự việc tháng': m?.violationCountMonth ?? 0,
          'Hành vi tích cực': m?.positiveCountMonth ?? 0,
          'Trạng thái': s.status,
        };
      }),
      'danh-sach-hoc-sinh-edubehavior360.xlsx',
      'HocSinh',
    );
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const raw = await parseExcelFile(file);
    const existingCodes = new Set(visibleStudents.map((s) => s.studentCode.toLowerCase()));
    const parsed = raw.map((r) => {
      const studentCode = String(r['Mã học sinh'] || r['studentCode'] || r['MaHS'] || '').trim();
      const fullName = String(r['Họ tên'] || r['fullName'] || r['HoTen'] || '').trim();
      const classCode = String(r['Lớp'] || r['className'] || r['Lop'] || '10A1').trim();
      const parentName = String(r['Phụ huynh'] || r['parentName'] || '').trim();
      const parentEmail = String(r['Email phụ huynh'] || r['parentEmail'] || '').trim();
      let error = '';
      if (!studentCode || !fullName) error = 'Thiếu mã HS hoặc họ tên';
      else if (existingCodes.has(studentCode.toLowerCase())) error = 'Trùng mã học sinh đã tồn tại';
      return { studentCode, fullName, classCode, parentName, parentEmail, error: error || undefined };
    });
    setImportPreview(parsed);
  };

  const confirmImport = async () => {
    const valid = importPreview.filter((r) => !r.error);
    if (valid.length === 0) return;
    await bulkImportStudents(
      valid.map((r) => {
        const cls = visibleClasses.find((c) => c.code.toLowerCase() === r.classCode.toLowerCase()) || visibleClasses[0];
        return {
          studentCode: r.studentCode,
          fullName: r.fullName,
          classId: cls?.id || 'cls-10a1',
          className: cls?.code || r.classCode,
          grade: cls?.grade || 'Khối 10',
          homeroomTeacherId: cls?.homeroomTeacherId || 'demo-gvcn-10a1',
          homeroomTeacherName: cls?.homeroomTeacherName || '',
          parentUserId: `parent-${r.studentCode.toLowerCase()}`,
          parentName: r.parentName,
          parentEmail: r.parentEmail,
          schoolYearId: settings.activeSchoolYearId,
          status: 'ACTIVE',
          previousMonthScore: 100,
        };
      }),
    );
    setImportPreview([]);
    setImportOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D] tracking-tight">Danh sách học sinh</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Theo dõi điểm hành vi theo tháng, tiến bộ tích cực và mức độ cần đồng hành hỗ trợ.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={handleExport}>
            <Download className="w-4 h-4" />
            Xuất Excel
          </Button>
          {isAdmin && (
            <>
              <Button variant="secondary" onClick={() => setImportOpen(true)}>
                <Upload className="w-4 h-4" />
                Nhập Excel
              </Button>
              <Button onClick={openCreate}>
                <Plus className="w-4 h-4" />
                Thêm học sinh
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card padding="sm">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm theo tên học sinh, mã HS hoặc lớp..."
              className={`${inputCls} pl-9`}
            />
          </div>
          <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className={inputCls}>
            <option value="ALL">Tất cả lớp</option>
            {visibleClasses.map((c) => (
              <option key={c.id} value={c.id}>
                Lớp {c.code}
              </option>
            ))}
          </select>
          <select value={tierFilter} onChange={(e) => setTierFilter(e.target.value)} className={inputCls}>
            <option value="ALL">Tất cả nhóm theo dõi</option>
            <option value="ATTENTION">Học sinh cần quan tâm</option>
            <option value="REPEAT">Có hành vi tái phạm</option>
            <option value="GOOD">Điểm tháng Tốt (≥{settings.goodThreshold})</option>
          </select>
        </div>
      </Card>

      {/* Students Table */}
      <Card padding="none" className="overflow-hidden">
        {paged.length === 0 ? (
          <EmptyState title="Không tìm thấy học sinh" description="Thử thay đổi bộ lọc tìm kiếm hoặc thêm học sinh mới." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                    <th className="py-3 px-4">Học sinh</th>
                    <th className="py-3 px-4">Lớp & GVCN</th>
                    <th className="py-3 px-4 text-right">Điểm tháng</th>
                    <th className="py-3 px-4 text-right">Sự việc / Tích cực</th>
                    <th className="py-3 px-4">Mức hỗ trợ</th>
                    <th className="py-3 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {paged.map((stu) => {
                    const m = studentMetricsMap[stu.id];
                    const score = m?.currentScore ?? 100;
                    const tier = getScoreTier(score, settings);
                    return (
                      <tr key={stu.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <Avatar name={stu.fullName} size="sm" />
                            <div>
                              <button
                                type="button"
                                onClick={() => navigate('student-profile', { studentId: stu.id })}
                                className="font-bold text-[#172B4D] hover:text-[#3B82F6] cursor-pointer text-left"
                              >
                                {stu.fullName}
                              </button>
                              <div className="text-xs text-slate-400 font-mono">{stu.studentCode}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[#172B4D]">Lớp {stu.className}</div>
                          <div className="text-xs text-slate-500">{stu.homeroomTeacherName || '—'}</div>
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          <span
                            className={`text-base font-extrabold ${
                              tier.tone === 'success'
                                ? 'text-[#16A34A]'
                                : tier.tone === 'info'
                                  ? 'text-[#3B82F6]'
                                  : tier.tone === 'warning'
                                    ? 'text-amber-600'
                                    : 'text-[#EF4444]'
                            }`}
                          >
                            {score}
                          </span>
                          <span className="text-xs text-slate-400"> / 100</span>
                        </td>
                        <td className="py-3 px-4 text-right text-xs tabular-nums">
                          <span className="text-slate-700 font-semibold">{m?.violationCountMonth ?? 0} sự việc</span>
                          <span className="text-slate-300 mx-1.5">·</span>
                          <span className="text-[#16A34A] font-semibold">{m?.positiveCountMonth ?? 0} tích cực</span>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <span
                            className={`font-semibold ${
                              tier.tone === 'danger'
                                ? 'text-[#EF4444]'
                                : tier.tone === 'warning'
                                  ? 'text-amber-700'
                                  : tier.tone === 'info'
                                    ? 'text-[#3B82F6]'
                                    : 'text-[#16A34A]'
                            }`}
                          >
                            {tier.label}
                          </span>
                          {m?.repeatCountMonth ? (
                            <div className="text-[11px] text-amber-700 mt-0.5">Tái phạm: {m.repeatCountMonth}</div>
                          ) : null}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-2.5 text-xs">
                          <button
                            type="button"
                            onClick={() => navigate('student-profile', { studentId: stu.id })}
                            className="font-semibold text-[#3B82F6] hover:underline cursor-pointer"
                          >
                            Hồ sơ 360°
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(stu)}
                                className="font-semibold text-slate-600 hover:text-[#172B4D] cursor-pointer"
                              >
                                Sửa
                              </button>
                              <button
                                type="button"
                                onClick={() => setArchiveTarget(stu)}
                                className="font-semibold text-red-600 hover:underline cursor-pointer"
                              >
                                Lưu trữ
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-4">
              <Pagination page={page} totalPages={totalPages} totalItems={filtered.length} onPageChange={setPage} />
            </div>
          </>
        )}
      </Card>

      {/* Create / Edit Modal */}
      <Modal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title={editing.id ? 'Cập nhật hồ sơ học sinh' : 'Thêm học sinh mới'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Mã học sinh</FieldLabel>
              <input
                type="text"
                required
                value={editing.studentCode || ''}
                onChange={(e) => setEditing((p) => ({ ...p, studentCode: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel required>Họ và tên</FieldLabel>
              <input
                type="text"
                required
                value={editing.fullName || ''}
                onChange={(e) => setEditing((p) => ({ ...p, fullName: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel required>Lớp học</FieldLabel>
              <select
                required
                value={editing.classId || ''}
                onChange={(e) => {
                  const cls = visibleClasses.find((c) => c.id === e.target.value);
                  setEditing((p) => ({
                    ...p,
                    classId: e.target.value,
                    className: cls?.code || '',
                    grade: cls?.grade || '',
                  }));
                }}
                className={inputCls}
              >
                {visibleClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    Lớp {c.code} ({c.grade})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel>Trạng thái</FieldLabel>
              <select
                value={editing.status || 'ACTIVE'}
                onChange={(e) => setEditing((p) => ({ ...p, status: e.target.value as Student['status'] }))}
                className={inputCls}
              >
                <option value="ACTIVE">Đang học</option>
                <option value="TRANSFERRED">Chuyển trường</option>
                <option value="INACTIVE">Lưu trữ</option>
              </select>
            </div>
            <div>
              <FieldLabel>Họ tên Phụ huynh</FieldLabel>
              <input
                type="text"
                value={editing.parentName || ''}
                onChange={(e) => setEditing((p) => ({ ...p, parentName: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel>Email Phụ huynh</FieldLabel>
              <input
                type="email"
                value={editing.parentEmail || ''}
                onChange={(e) => setEditing((p) => ({ ...p, parentEmail: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="secondary" onClick={() => setEditModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">Lưu hồ sơ</Button>
          </div>
        </form>
      </Modal>

      {/* Excel Import Modal with Validation & Duplicate Check */}
      <Modal
        open={importOpen}
        onClose={() => {
          setImportOpen(false);
          setImportPreview([]);
        }}
        title="Nhập danh sách học sinh từ Excel"
        subtitle="Hỗ trợ tệp .xlsx / .csv với các cột: Mã học sinh, Họ tên, Lớp, Phụ huynh, Email phụ huynh"
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileImport}
            className="block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#EAF2FF] file:text-[#172B4D] hover:file:bg-blue-100 cursor-pointer"
          />

          {importPreview.length > 0 && (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-[#172B4D]">
                Xem trước {importPreview.length} dòng · Hợp lệ:{' '}
                <span className="text-[#16A34A]">{importPreview.filter((x) => !x.error).length}</span> · Lỗi/Trùng:{' '}
                <span className="text-[#EF4444]">{importPreview.filter((x) => Boolean(x.error)).length}</span>
              </div>
              <div className="max-h-64 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-500">
                      <th className="p-2.5">Mã HS</th>
                      <th className="p-2.5">Họ tên</th>
                      <th className="p-2.5">Lớp</th>
                      <th className="p-2.5">Kiểm tra</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {importPreview.map((r, i) => (
                      <tr key={i} className={r.error ? 'bg-red-50/50' : ''}>
                        <td className="p-2.5 font-mono">{r.studentCode || '—'}</td>
                        <td className="p-2.5 font-semibold">{r.fullName || '—'}</td>
                        <td className="p-2.5">{r.classCode}</td>
                        <td className="p-2.5">
                          {r.error ? (
                            <span className="text-red-600 font-semibold">{r.error}</span>
                          ) : (
                            <span className="text-[#16A34A] font-semibold">Hợp lệ</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setImportOpen(false)}>
              Đóng
            </Button>
            <Button
              disabled={importPreview.filter((x) => !x.error).length === 0}
              onClick={confirmImport}
            >
              Xác nhận nhập {importPreview.filter((x) => !x.error).length} học sinh
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title="Lưu trữ hồ sơ học sinh?"
        message={`Hồ sơ của em ${archiveTarget?.fullName} sẽ được chuyển sang trạng thái lưu trữ. Toàn bộ lịch sử hành vi và điểm các tháng trước vẫn được bảo toàn.`}
        confirmLabel="Xác nhận lưu trữ"
        danger
        onCancel={() => setArchiveTarget(null)}
        onConfirm={async () => {
          if (archiveTarget) await deleteStudent(archiveTarget.id);
          setArchiveTarget(null);
        }}
      />
    </div>
  );
};
