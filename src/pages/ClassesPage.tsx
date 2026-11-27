import React, { useState } from 'react';
import { ArrowLeft, Building2, Plus, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../context/AppContext';
import { ClassRoom, EducationLevel, getEducationLevelFromGrade } from '../types';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  FieldLabel,
  LevelLabel,
  Modal,
  SeverityLabel,
  ViolationStatusText,
  inputCls,
} from '../components/ui/Primitives';

const GRADE_NUMBERS = [6, 7, 8, 9, 10, 11, 12];

export const ClassesPage: React.FC<{ detailMode?: boolean }> = ({ detailMode = false }) => {
  const {
    visibleClasses,
    visibleStudents,
    visibleViolations,
    visibleAlerts,
    teachers,
    studentMetricsMap,
    selectedClassId,
    settings,
    activeUser,
    navigate,
    saveClassRoom,
    setSelectedViolationId,
  } = useApp();

  const [eduFilter, setEduFilter] = useState<'ALL' | EducationLevel>('ALL');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Partial<ClassRoom>>({});
  const [detailTab, setDetailTab] = useState<'overview' | 'students' | 'behavior' | 'score' | 'alerts' | 'reports'>('overview');

  const isAdmin = activeUser?.role === 'ADMIN';

  const openCreate = () => {
    const firstGvcn = teachers.find((t) => t.role === 'GVCN') || teachers[0];
    setForm({
      code: '',
      name: '',
      grade: 'Khối 10',
      gradeNumber: 10,
      educationLevel: 'THPT',
      homeroomTeacherId: firstGvcn?.userId || firstGvcn?.id || '',
      homeroomTeacherName: firstGvcn?.fullName || '',
      schoolYearId: settings.activeSchoolYearId,
      status: 'ACTIVE',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.code?.trim() || !form.name?.trim()) return;
    const gNum = Number(form.gradeNumber || 10);
    await saveClassRoom({
      id: form.id,
      code: form.code.trim(),
      name: form.name.trim(),
      grade: `Khối ${gNum}`,
      gradeNumber: gNum,
      educationLevel: getEducationLevelFromGrade(gNum),
      homeroomTeacherId: form.homeroomTeacherId || 'demo-gvcn-1',
      homeroomTeacherName: form.homeroomTeacherName || 'GVCN',
      schoolYearId: form.schoolYearId || settings.activeSchoolYearId,
      status: form.status || 'ACTIVE',
    });
    setModalOpen(false);
  };

  // DETAIL VIEW
  if (detailMode) {
    const cls = visibleClasses.find((c) => c.id === selectedClassId) ?? visibleClasses[0];
    if (!cls) {
      return (
        <Card>
          <EmptyState
            title="Chưa chọn lớp học"
            description="Vui lòng chọn một lớp từ danh sách."
            action={<Button onClick={() => navigate('classes')}>Về danh sách lớp</Button>}
          />
        </Card>
      );
    }

    const clsStudents = visibleStudents.filter((s) => s.classId === cls.id);
    const clsViolations = visibleViolations.filter((v) => v.classId === cls.id && v.status !== 'CANCELLED');
    const clsAlerts = visibleAlerts.filter((a) => a.classId === cls.id && a.status !== 'RESOLVED');
    const totalDeducted = clsViolations.reduce((sum, v) => sum + v.pointsDeducted, 0);
    const avgScore =
      clsStudents.length > 0
        ? (
            clsStudents.reduce((sum, s) => sum + (studentMetricsMap[s.id]?.currentScore ?? 100), 0) /
            clsStudents.length
          ).toFixed(1)
        : '100.0';

    const scoreChart = clsStudents.map((s) => ({
      name: s.fullName.split(' ').slice(-2).join(' '),
      diem: studentMetricsMap[s.id]?.currentScore ?? 100,
    }));

    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('classes')}
              className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
              aria-label="Quay lại danh sách lớp"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-2xl font-extrabold text-[#172B4D]">{cls.name}</h1>
              <p className="text-sm text-slate-500">
                {cls.educationLevel} · {cls.grade} · GVCN: {cls.homeroomTeacherName} · {clsStudents.length} học sinh
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto bg-white border border-slate-200 p-1.5 rounded-xl">
          {[
            { id: 'overview', label: 'Tổng quan' },
            { id: 'students', label: `Học sinh (${clsStudents.length})` },
            { id: 'behavior', label: `Vi phạm (${clsViolations.length})` },
            { id: 'score', label: 'Điểm văn minh' },
            { id: 'alerts', label: `Cảnh báo (${clsAlerts.length})` },
            { id: 'reports', label: 'Báo cáo nhanh' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setDetailTab(t.id as typeof detailTab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                detailTab === t.id ? 'bg-[#172B4D] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {detailTab === 'overview' && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <p className="text-xs text-slate-500">Sĩ số lớp</p>
              <p className="text-2xl font-extrabold text-[#172B4D] tabular-nums mt-2">{clsStudents.length}</p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Điểm văn minh TB</p>
              <p className="text-2xl font-extrabold text-[#2563EB] tabular-nums mt-2">{avgScore} / 100</p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Tổng lượt vi phạm</p>
              <p className="text-2xl font-extrabold text-amber-600 tabular-nums mt-2">{clsViolations.length}</p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Tổng điểm trừ lớp</p>
              <p className="text-2xl font-extrabold text-[#EF4444] tabular-nums mt-2">-{totalDeducted}đ</p>
            </Card>
          </div>
        )}

        {detailTab === 'students' && (
          <Card padding="none" className="overflow-hidden">
            <div className="divide-y divide-slate-100">
              {clsStudents.map((s) => {
                const m = studentMetricsMap[s.id];
                return (
                  <div key={s.id} className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50">
                    <div className="flex items-center gap-3">
                      <Avatar name={s.fullName} size="sm" />
                      <div>
                        <button
                          type="button"
                          onClick={() => navigate('student-profile', { studentId: s.id })}
                          className="font-bold text-sm text-[#172B4D] hover:text-[#2563EB] cursor-pointer"
                        >
                          {s.fullName}
                        </button>
                        <p className="text-xs text-slate-400 font-mono">{s.studentCode}</p>
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="text-sm font-extrabold text-[#172B4D]">{m?.currentScore ?? 100} / 100đ</span>
                      <p className="text-xs text-slate-500">
                        {m?.violationCountMonth ?? 0} lượt vi phạm · -{m?.deductedThisMonth ?? 0}đ
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {detailTab === 'behavior' && (
          <Card padding="none" className="overflow-hidden">
            {clsViolations.length === 0 ? (
              <EmptyState title="Lớp chưa có lỗi vi phạm" description="Chưa ghi nhận lỗi vi phạm nào trong lớp này." />
            ) : (
              <div className="divide-y divide-slate-100">
                {clsViolations.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedViolationId(v.id)}
                    className="w-full text-left p-4 hover:bg-slate-50 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[#172B4D]">{v.studentName}</span>
                        <span className="font-mono text-xs text-[#2563EB] font-bold">{v.violationCode}</span>
                        <LevelLabel level={v.level} />
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {v.violationNameVi} · GV: {v.reporterName}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-extrabold text-[#EF4444] text-sm tabular-nums">
                        -{v.pointsDeducted}đ
                      </div>
                      <ViolationStatusText status={v.status} />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>
        )}

        {detailTab === 'score' && (
          <Card>
            <h3 className="text-base font-bold text-[#172B4D] mb-4">Phân bố điểm văn minh học sinh lớp {cls.code}</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={scoreChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#172B4D' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip />
                  <Bar dataKey="diem" name="Điểm văn minh" fill="#2563EB" radius={[6, 6, 0, 0]} barSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}

        {detailTab === 'alerts' && (
          <Card>
            {clsAlerts.length === 0 ? (
              <EmptyState title="Không có cảnh báo mở" description="Lớp không có học sinh nào đang có cảnh báo mở." />
            ) : (
              <div className="space-y-3">
                {clsAlerts.map((a) => (
                  <div key={a.id} className="p-4 rounded-xl border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-[#172B4D]">
                        {a.studentName} · {a.type}
                      </span>
                      <SeverityLabel severity={a.severity} />
                    </div>
                    <p className="text-xs text-slate-600">{a.reason}</p>
                    <p className="text-xs text-[#2563EB]">Gợi ý: {a.suggestedAction}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {detailTab === 'reports' && (
          <Card className="space-y-3">
            <h3 className="text-base font-bold text-[#172B4D]">Tóm tắt điểm văn minh lớp {cls.code}</h3>
            <p className="text-sm text-slate-600">
              Điểm văn minh trung bình đạt <strong className="text-[#172B4D]">{avgScore}/100</strong>. Lớp ghi nhận{' '}
              <strong>{clsViolations.length}</strong> lượt vi phạm (tổng trừ <strong>-{totalDeducted}đ</strong>) và{' '}
              <strong>{clsAlerts.length}</strong> cảnh báo đang mở.
            </p>
            <Button variant="secondary" onClick={() => navigate('reports')}>
              Mở Trung tâm Báo cáo & Xuất Excel
            </Button>
          </Card>
        )}
      </div>
    );
  }

  // LIST VIEW
  const grades = Array.from(
    new Set(
      visibleClasses
        .filter((c) => eduFilter === 'ALL' || c.educationLevel === eduFilter)
        .map((c) => c.gradeNumber),
    ),
  ).sort((a, b) => a - b);

  const filtered = visibleClasses
    .filter((c) => eduFilter === 'ALL' || c.educationLevel === eduFilter)
    .filter((c) => gradeFilter === 'ALL' || String(c.gradeNumber) === gradeFilter)
    .sort((a, b) => a.gradeNumber - b.gradeNumber || a.code.localeCompare(b.code));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D] tracking-tight">Quản lý lớp học (THCS & THPT)</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Theo dõi sĩ số, GVCN phụ trách, điểm văn minh trung bình và cảnh báo của các lớp khối 6–12.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={eduFilter}
            onChange={(e) => {
              setEduFilter(e.target.value as 'ALL' | EducationLevel);
              setGradeFilter('ALL');
            }}
            className={`${inputCls} w-36`}
          >
            <option value="ALL">Tất cả cấp</option>
            <option value="THCS">Cấp THCS</option>
            <option value="THPT">Cấp THPT</option>
          </select>
          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            className={`${inputCls} w-36`}
          >
            <option value="ALL">Tất cả khối</option>
            {grades.map((g) => (
              <option key={g} value={String(g)}>
                Khối {g}
              </option>
            ))}
          </select>
          {isAdmin && (
            <Button onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Tạo lớp mới
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((cls) => {
          const clsStudents = visibleStudents.filter((s) => s.classId === cls.id);
          const avgScore =
            clsStudents.length > 0
              ? (
                  clsStudents.reduce((s, x) => s + (studentMetricsMap[x.id]?.currentScore ?? 100), 0) /
                  clsStudents.length
                ).toFixed(1)
              : '100.0';
          const openAlerts = visibleAlerts.filter((a) => a.classId === cls.id && a.status !== 'RESOLVED').length;
          return (
            <Card key={cls.id} className="flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#EAF2FF] text-[#172B4D] flex items-center justify-center font-bold">
                    <Building2 className="w-5 h-5 text-[#2563EB]" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#172B4D]">{cls.name}</h3>
                    <p className="text-xs text-slate-500">
                      {cls.educationLevel} · {cls.grade} · GVCN: {cls.homeroomTeacherName}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#EAF2FF] text-[#2563EB]">
                  {cls.educationLevel}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <p className="text-slate-400">Học sinh</p>
                  <p className="font-bold text-[#172B4D] tabular-nums mt-0.5 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    {clsStudents.length}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Điểm TB</p>
                  <p className="font-bold text-[#2563EB] tabular-nums mt-0.5">{avgScore} / 100</p>
                </div>
                <div>
                  <p className="text-slate-400">Cảnh báo</p>
                  <p className={`font-bold tabular-nums mt-0.5 ${openAlerts > 0 ? 'text-amber-600' : 'text-slate-600'}`}>
                    {openAlerts} mở
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => {
                      setForm({ ...cls });
                      setModalOpen(true);
                    }}
                    className="text-xs font-semibold text-slate-500 hover:text-[#172B4D] cursor-pointer"
                  >
                    Chỉnh sửa lớp
                  </button>
                ) : (
                  <span />
                )}
                <Button size="sm" variant="secondary" onClick={() => navigate('class-detail', { classId: cls.id })}>
                  Xem chi tiết lớp
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? 'Cập nhật lớp học' : 'Tạo lớp học mới'} maxWidth="max-w-lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Mã lớp</FieldLabel>
              <input
                type="text"
                required
                value={form.code || ''}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value, name: p.id ? p.name : `Lớp ${e.target.value}` }))}
                placeholder="VD: 8A2 hoặc 10A3"
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel required>Khối (6–12)</FieldLabel>
              <select
                value={form.gradeNumber || 10}
                onChange={(e) => {
                  const g = Number(e.target.value);
                  setForm((p) => ({
                    ...p,
                    gradeNumber: g,
                    grade: `Khối ${g}`,
                    educationLevel: getEducationLevelFromGrade(g),
                  }));
                }}
                className={inputCls}
              >
                {GRADE_NUMBERS.map((g) => (
                  <option key={g} value={g}>
                    Khối {g} ({g <= 9 ? 'THCS' : 'THPT'})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <FieldLabel required>Tên lớp hiển thị</FieldLabel>
            <input
              type="text"
              required
              value={form.name || ''}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div>
            <FieldLabel required>Giáo viên chủ nhiệm</FieldLabel>
            <select
              value={form.homeroomTeacherName || ''}
              onChange={(e) => {
                const t = teachers.find((x) => x.fullName === e.target.value);
                setForm((p) => ({
                  ...p,
                  homeroomTeacherId: t?.userId || t?.id || '',
                  homeroomTeacherName: e.target.value,
                }));
              }}
              className={inputCls}
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.fullName}>
                  {t.fullName} ({t.subject})
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">Lưu lớp học</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
