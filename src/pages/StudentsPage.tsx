import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Edit2,
  Plus,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  EducationLevel,
  Student,
  getEducationLevelFromGrade,
  getScoreTier,
} from '../types';
import {
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  FieldLabel,
  Modal,
  Pagination,
  ProgressBar,
  inputCls,
} from '../components/ui/Primitives';
import { exportToExcel, parseExcelFile } from '../utils/excel';

const PAGE_SIZE = 12;

export const StudentsPage: React.FC = () => {
  const {
    activeUser,
    visibleStudents,
    visibleClasses,
    studentMetricsMap,
    settings,
    navigate,
    saveStudent,
    bulkImportStudents,
    deleteStudent,
    addToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [eduFilter, setEduFilter] = useState<'ALL' | EducationLevel>('ALL');
  const [gradeFilter, setGradeFilter] = useState<string>('ALL');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Partial<Student>>({});
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const isAdmin = activeUser?.role === 'ADMIN';

  const gradeOptions = useMemo(() => {
    const set = new Set<number>();
    visibleClasses.forEach((c) => {
      if (eduFilter === 'ALL' || c.educationLevel === eduFilter) set.add(c.gradeNumber);
    });
    return Array.from(set).sort((a, b) => a - b);
  }, [visibleClasses, eduFilter]);

  const classOptions = useMemo(
    () =>
      visibleClasses
        .filter((c) => (eduFilter === 'ALL' ? true : c.educationLevel === eduFilter))
        .filter((c) => (gradeFilter === 'ALL' ? true : String(c.gradeNumber) === gradeFilter)),
    [visibleClasses, eduFilter, gradeFilter],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleStudents.filter((s) => {
      if (eduFilter !== 'ALL' && s.educationLevel !== eduFilter) return false;
      if (gradeFilter !== 'ALL' && String(s.gradeNumber) !== gradeFilter) return false;
      if (classFilter !== 'ALL' && s.classId !== classFilter) return false;
      if (
        q &&
        !s.fullName.toLowerCase().includes(q) &&
        !s.studentCode.toLowerCase().includes(q) &&
        !s.className.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [visibleStudents, eduFilter, gradeFilter, classFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleExport = () => {
    exportToExcel(
      filtered.map((s) => {
        const m = studentMetricsMap[s.id];
        return {
          'Mã HS': s.studentCode,
          'Họ và tên': s.fullName,
          Lớp: s.className,
          'Cấp học': s.educationLevel,
          Khối: s.gradeNumber,
          GVCN: s.homeroomTeacherName || '',
          'Phụ huynh': s.parentName || '',
          'SĐT PH': s.parentPhone || '',
          'Điểm văn minh tháng': m?.currentScore ?? 100,
          'Điểm trừ tháng': m?.deductedThisMonth ?? 0,
          'Lượt vi phạm tháng': m?.violationCountMonth ?? 0,
          'Biến động điểm': m?.scoreDelta ?? 0,
        };
      }),
      `DanhSachHocSinh_${new Date().toISOString().slice(0, 10)}.xlsx`,
      'HocSinh',
    );
    addToast('success', `Đã xuất ${filtered.length} học sinh ra file Excel.`);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await parseExcelFile(file);
      const parsed: Omit<Student, 'id'>[] = raw
        .map((r, idx) => {
          const fullName = String(r['Họ và tên'] || r['fullName'] || '').trim();
          if (!fullName) return null;
          const classCode = String(r['Lớp'] || r['className'] || visibleClasses[0]?.code || '10A1').trim();
          const cls = visibleClasses.find((c) => c.code === classCode) || visibleClasses[0];
          const gradeNum = cls?.gradeNumber || Number(classCode.match(/\d+/)?.[0] || 10);
          return {
            studentCode: String(r['Mã HS'] || r['studentCode'] || `HS${Date.now().toString().slice(-4)}${idx}`),
            fullName,
            classId: cls?.id || 'cls-10a1',
            className: cls?.code || classCode,
            grade: cls?.grade || `Khối ${gradeNum}`,
            gradeNumber: gradeNum,
            educationLevel: cls?.educationLevel || getEducationLevelFromGrade(gradeNum),
            homeroomTeacherId: cls?.homeroomTeacherId || 'demo-gvcn-1',
            homeroomTeacherName: cls?.homeroomTeacherName || 'GVCN',
            parentUserId: 'demo-parent-1',
            parentName: String(r['Phụ huynh'] || 'Phụ huynh'),
            parentPhone: String(r['SĐT PH'] || ''),
            schoolYearId: settings.activeSchoolYearId,
            status: 'ACTIVE' as const,
            previousMonthScore: 100,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
      if (parsed.length === 0) {
        addToast('error', 'Không tìm thấy cột "Họ và tên" hợp lệ trong file Excel.');
      } else {
        await bulkImportStudents(parsed);
      }
    } catch {
      addToast('error', 'Không thể đọc file Excel. Vui lòng kiểm tra định dạng .xlsx.');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D]">Quản lý Học sinh ({filtered.length})</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Theo dõi danh sách học sinh cấp THCS & THPT, điểm văn minh tháng và lịch sử vi phạm từng em.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleExport}>
            <Download className="w-4 h-4 text-[#16A34A]" />
            Xuất Excel
          </Button>
          {isAdmin && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={handleImport}
              />
              <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload className="w-4 h-4" />
                Nhập Excel
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  const defaultCls = visibleClasses[0];
                  setForm({
                    studentCode: `HS2026${String(visibleStudents.length + 1).padStart(3, '0')}`,
                    fullName: '',
                    classId: defaultCls?.id || '',
                    parentName: '',
                    parentPhone: '',
                    status: 'ACTIVE',
                    previousMonthScore: 100,
                  });
                  setModalOpen(true);
                }}
              >
                <Plus className="w-4 h-4" />
                Thêm học sinh
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card padding="sm">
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
              placeholder="Tìm tên, mã HS hoặc lớp..."
              className={`${inputCls} pl-9`}
            />
          </div>

          <select
            value={eduFilter}
            onChange={(e) => {
              setEduFilter(e.target.value as 'ALL' | EducationLevel);
              setGradeFilter('ALL');
              setClassFilter('ALL');
              setPage(1);
            }}
            className={inputCls}
          >
            <option value="ALL">Tất cả cấp học</option>
            <option value="THCS">Cấp THCS (Khối 6–9)</option>
            <option value="THPT">Cấp THPT (Khối 10–12)</option>
          </select>

          <select
            value={gradeFilter}
            onChange={(e) => {
              setGradeFilter(e.target.value);
              setClassFilter('ALL');
              setPage(1);
            }}
            className={inputCls}
          >
            <option value="ALL">Tất cả khối</option>
            {gradeOptions.map((g) => (
              <option key={g} value={String(g)}>
                Khối {g}
              </option>
            ))}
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
            {classOptions.map((c) => (
              <option key={c.id} value={c.id}>
                Lớp {c.code}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* Table */}
      <Card padding="none" className="overflow-hidden">
        {pageItems.length === 0 ? (
          <EmptyState
            title="Không tìm thấy học sinh"
            description="Thử thay đổi bộ lọc cấp học, khối, lớp hoặc từ khóa tìm kiếm."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold text-slate-500">
                  <th className="py-3 px-4">Học sinh</th>
                  <th className="py-3 px-4">Lớp / Cấp</th>
                  <th className="py-3 px-4 min-w-[170px]">Điểm văn minh tháng</th>
                  <th className="py-3 px-4 text-center">Vi phạm tháng</th>
                  <th className="py-3 px-4 text-center">Biến động</th>
                  <th className="py-3 px-4">Xếp loại</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageItems.map((s) => {
                  const m = studentMetricsMap[s.id];
                  const sc = m?.currentScore ?? 100;
                  const delta = m?.scoreDelta ?? 0;
                  const tier = m?.monthlyRank ?? getScoreTier(sc, settings);
                  const tone =
                    sc >= settings.goodThreshold
                      ? 'success'
                      : sc >= settings.adjustThreshold
                        ? 'blue'
                        : sc >= settings.warningThreshold
                          ? 'warning'
                          : 'danger';
                  return (
                    <tr
                      key={s.id}
                      onClick={() => navigate('student-profile', { studentId: s.id })}
                      className="hover:bg-[#F5F9FF] cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={s.fullName} size="sm" />
                          <div>
                            <div className="font-bold text-[#172B4D]">{s.fullName}</div>
                            <div className="text-[11px] text-slate-400 font-mono">{s.studentCode}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span className="font-bold text-[#172B4D]">{s.className}</span>
                        <span className="ml-1.5 text-slate-400">{s.educationLevel}</span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-extrabold text-[#172B4D] tabular-nums">{sc}/100đ</span>
                          {(m?.deductedThisMonth ?? 0) > 0 && (
                            <span className="text-[11px] font-bold text-[#EF4444]">
                              -{m?.deductedThisMonth}đ
                            </span>
                          )}
                        </div>
                        <ProgressBar value={sc} tone={tone} height="sm" />
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-[#172B4D] tabular-nums">
                        {m?.violationCountMonth ?? 0}
                      </td>
                      <td className="py-3 px-4 text-center text-xs font-bold tabular-nums">
                        <span
                          className={`inline-flex items-center gap-0.5 ${
                            delta > 0
                              ? 'text-[#16A34A]'
                              : delta < 0
                                ? 'text-[#EF4444]'
                                : 'text-slate-400'
                          }`}
                        >
                          {delta > 0 ? (
                            <TrendingUp className="w-3.5 h-3.5" />
                          ) : delta < 0 ? (
                            <TrendingDown className="w-3.5 h-3.5" />
                          ) : null}
                          {delta > 0 ? `+${delta}` : delta}đ
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md text-[11px] font-bold ${
                            tier.tone === 'success'
                              ? 'bg-emerald-50 text-[#16A34A]'
                              : tier.tone === 'info'
                                ? 'bg-[#EAF2FF] text-[#2563EB]'
                                : tier.tone === 'warning'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-red-50 text-[#EF4444]'
                          }`}
                        >
                          {tier.label}
                        </span>
                      </td>
                      <td
                        className="py-3 px-4 text-right whitespace-nowrap space-x-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => navigate('student-profile', { studentId: s.id })}
                          className="text-xs font-bold text-[#2563EB] hover:underline cursor-pointer"
                        >
                          Hồ sơ
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setForm({ ...s });
                                setModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                              aria-label="Sửa học sinh"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(s)}
                              className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 cursor-pointer"
                              aria-label="Xóa học sinh"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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

      {/* Add / Edit Student Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Cập nhật hồ sơ học sinh' : 'Thêm học sinh mới'}
        maxWidth="max-w-lg"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!form.studentCode || !form.fullName || !form.classId) return;
            const cls = visibleClasses.find((c) => c.id === form.classId);
            const gradeNumber = cls?.gradeNumber || 10;
            await saveStudent({
              id: form.id,
              studentCode: form.studentCode,
              fullName: form.fullName,
              classId: form.classId,
              className: cls?.code || form.className || '10A1',
              grade: cls?.grade || `Khối ${gradeNumber}`,
              gradeNumber,
              educationLevel: cls?.educationLevel || getEducationLevelFromGrade(gradeNumber),
              homeroomTeacherId: cls?.homeroomTeacherId || form.homeroomTeacherId || 'demo-gvcn-1',
              homeroomTeacherName: cls?.homeroomTeacherName || form.homeroomTeacherName || 'GVCN',
              parentUserId: form.parentUserId || 'demo-parent-1',
              parentName: form.parentName || 'Phụ huynh',
              parentPhone: form.parentPhone || '',
              schoolYearId: settings.activeSchoolYearId,
              status: form.status || 'ACTIVE',
              previousMonthScore: form.previousMonthScore ?? 100,
            });
            setModalOpen(false);
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Mã học sinh</FieldLabel>
              <input
                required
                value={form.studentCode || ''}
                onChange={(e) => setForm((p) => ({ ...p, studentCode: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel required>Lớp học</FieldLabel>
              <select
                required
                value={form.classId || ''}
                onChange={(e) => setForm((p) => ({ ...p, classId: e.target.value }))}
                className={inputCls}
              >
                <option value="">Chọn lớp</option>
                {visibleClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    Lớp {c.code} ({c.educationLevel} · Khối {c.gradeNumber})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <FieldLabel required>Họ và tên học sinh</FieldLabel>
            <input
              required
              value={form.fullName || ''}
              onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <FieldLabel>Tên phụ huynh</FieldLabel>
              <input
                value={form.parentName || ''}
                onChange={(e) => setForm((p) => ({ ...p, parentName: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel>Số điện thoại phụ huynh</FieldLabel>
              <input
                value={form.parentPhone || ''}
                onChange={(e) => setForm((p) => ({ ...p, parentPhone: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">Lưu học sinh</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa học sinh"
        message={`Bạn có chắc muốn xóa hồ sơ học sinh "${deleteTarget?.fullName}" (${deleteTarget?.studentCode}) khỏi danh sách hiện tại?`}
        confirmLabel="Xóa học sinh"
        danger
        onConfirm={async () => {
          if (deleteTarget) await deleteStudent(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
