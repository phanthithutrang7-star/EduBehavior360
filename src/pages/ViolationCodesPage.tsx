import React, { useMemo, useState } from 'react';
import { AlertTriangle, Download, Info, Plus, Search, ShieldAlert, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  LEVEL_DEDUCTION_POINTS,
  LEVEL_RANGE_LABELS,
  MONTHLY_RANK_TIERS,
  STUDENT_QUALITIES,
  StudentQuality,
  VIOLATION_GROUP_META,
  ViolationCode,
  ViolationLevel,
  calculateRepeatDeduction,
  formatViolationPointsRange,
} from '../types';
import {
  Button,
  Card,
  Drawer,
  EmptyState,
  FieldLabel,
  inputCls,
  LevelLabel,
  Modal,
} from '../components/ui/Primitives';
import { exportToExcel, parseExcelFile } from '../utils/excel';

const QUALITY_LABEL_MAP = new Map(STUDENT_QUALITIES.map((q) => [q.key, q.label]));

export const ViolationCodesPage: React.FC = () => {
  const { violationCodes, activeUser, saveViolationCode, bulkImportViolationCodes } = useApp();

  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [qualityFilter, setQualityFilter] = useState<'ALL' | StudentQuality>('ALL');
  const [officialOnly, setOfficialOnly] = useState(false);

  const [selectedCode, setSelectedCode] = useState<ViolationCode | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState<Partial<ViolationCode>>({});
  const [importOpen, setImportOpen] = useState(false);
  const [importRows, setImportRows] = useState<Omit<ViolationCode, 'id'>[]>([]);

  const isAdmin = activeUser?.role === 'ADMIN';
  const groups = useMemo(() => Array.from(new Set(violationCodes.map((c) => c.groupName))), [violationCodes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return violationCodes
      .filter((c) => levelFilter === 'ALL' || String(c.level) === levelFilter)
      .filter((c) => groupFilter === 'ALL' || c.groupName === groupFilter)
      .filter((c) => qualityFilter === 'ALL' || (c.qualities ?? []).includes(qualityFilter))
      .filter((c) => !officialOnly || Boolean(c.requiresOfficialHandling))
      .filter(
        (c) =>
          !q ||
          c.code.toLowerCase().includes(q) ||
          c.nameVi.toLowerCase().includes(q) ||
          c.nameEn.toLowerCase().includes(q) ||
          c.groupName.toLowerCase().includes(q) ||
          (c.sourceRef || '').toLowerCase().includes(q),
      );
  }, [violationCodes, search, levelFilter, groupFilter, qualityFilter, officialOnly]);

  const openCreate = () => {
    setForm({
      code: '',
      level: 1,
      groupCode: 'NHOM_1',
      groupName: VIOLATION_GROUP_META[1].name,
      nameVi: '',
      nameEn: '',
      description: '',
      example: '',
      points: LEVEL_DEDUCTION_POINTS[1],
      minPoints: LEVEL_DEDUCTION_POINTS[1],
      maxPoints: LEVEL_DEDUCTION_POINTS[1],
      sourceRef: '',
      requiresOfficialHandling: false,
      qualities: ['TRACH_NHIEM'],
      guidance: '',
      notifyParent: true,
      repeatThreshold: 2,
      repeatWindowDays: 30,
      status: 'ACTIVE',
      version: 1,
    });
    setEditOpen(true);
  };

  const openEdit = (vc: ViolationCode) => {
    setForm({ ...vc, qualities: vc.qualities ? [...vc.qualities] : [] });
    setEditOpen(true);
  };

  const toggleFormQuality = (q: StudentQuality) => {
    setForm((prev) => {
      const current = prev.qualities ?? [];
      const next = current.includes(q) ? current.filter((x) => x !== q) : [...current, q];
      return { ...prev, qualities: next };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.code?.trim() || !form.nameVi?.trim()) return;
    const lvl = (Number(form.level) as ViolationLevel) || 1;
    const basePts =
      form.points === undefined || Number.isNaN(Number(form.points)) || Number(form.points) < 0
        ? LEVEL_DEDUCTION_POINTS[lvl]
        : Number(form.points);
    const minPts =
      form.minPoints !== undefined && !Number.isNaN(Number(form.minPoints))
        ? Math.min(basePts, Math.abs(Number(form.minPoints)))
        : basePts;
    const maxPts =
      form.maxPoints !== undefined && !Number.isNaN(Number(form.maxPoints))
        ? Math.max(basePts, Math.abs(Number(form.maxPoints)))
        : basePts;
    await saveViolationCode({
      id: form.id,
      code: form.code.trim().toUpperCase(),
      level: lvl,
      groupCode: form.groupCode || `NHOM_${lvl}`,
      groupName: form.groupName || VIOLATION_GROUP_META[lvl].name,
      nameVi: form.nameVi.trim(),
      nameEn: form.nameEn?.trim() || '',
      description: form.description?.trim() || '',
      example: form.example?.trim() || '',
      points: basePts,
      minPoints: minPts,
      maxPoints: maxPts,
      sourceRef: form.sourceRef?.trim() || '',
      requiresOfficialHandling: Boolean(form.requiresOfficialHandling) || lvl === 4,
      qualities: form.qualities && form.qualities.length > 0 ? form.qualities : ['TRACH_NHIEM'],
      guidance: form.guidance?.trim() || '',
      notifyParent: Boolean(form.notifyParent),
      repeatThreshold: Number(form.repeatThreshold) || 2,
      repeatWindowDays: Number(form.repeatWindowDays) || 30,
      status: form.status || 'ACTIVE',
      version: form.version || 1,
    });
    setEditOpen(false);
    setSelectedCode(null);
  };

  const handleExport = () => {
    exportToExcel(
      filtered.map((c) => {
        const base = c.points >= 0 ? c.points : LEVEL_DEDUCTION_POINTS[c.level];
        return {
          'Mã lỗi': c.code,
          'Nhóm vi phạm': `Nhóm ${c.level}`,
          'Phân nhóm': c.groupName,
          'Hành vi vi phạm (Tiếng Việt)': c.nameVi,
          'Violation (English)': c.nameEn || '',
          'Khung điểm trừ (Lần 1)': formatViolationPointsRange(c),
          'Điểm mặc định (1×)': -base,
          'Điểm tái phạm lần 2 (1,5×)': -calculateRepeatDeduction(base, 2).points,
          'Điểm tái phạm lần 3+ (2×)': -calculateRepeatDeduction(base, 3).points,
          'Mã nguồn đối chiếu': c.sourceRef || '',
          'Quy trình xử lý QĐ 67 (*)': c.requiresOfficialHandling ? 'Có (*)' : 'Không',
          'Phẩm chất GDPT 2018': (c.qualities ?? []).map((q) => QUALITY_LABEL_MAP.get(q) || q).join(', '),
          'Hướng xử lý': c.guidance,
          'Trạng thái': c.status,
        };
      }),
      'danh-muc-ma-loi-van-minh-VM01-VM47.xlsx',
      'MaLoiVanMinh',
    );
  };

  const handleExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const raw = await parseExcelFile(file);
    const mapped: Omit<ViolationCode, 'id'>[] = raw
      .map((r) => {
        const code = String(r['Mã'] || r['Mã lỗi'] || r['Code'] || r['code'] || '').trim();
        const rawLvl = String(r['Nhóm vi phạm'] || r['Cấp độ'] || r['Mức độ'] || r['Level'] || r['level'] || '1');
        const extractedLvl = Number(rawLvl.replace(/[^\d]/g, '') || 1);
        const levelNum = Math.min(4, Math.max(1, extractedLvl)) as ViolationLevel;
        const nameVi = String(
          r['Hành vi vi phạm (Tiếng Việt)'] ||
            r['Tên tiếng Việt'] ||
            r['Hành vi vi phạm (QĐ 67)'] ||
            r['Nội dung'] ||
            r['nameVi'] ||
            '',
        ).trim();
        const nameEn = String(
          r['Violation (English)'] || r['Tên tiếng Anh'] || r['English'] || r['nameEn'] || '',
        ).trim();
        const groupName = String(
          r['Phân nhóm'] || r['Nhóm hành vi'] || r['Nhóm'] || r['groupName'] || VIOLATION_GROUP_META[levelNum].name,
        ).trim();
        const rawPoints = r['Điểm mặc định (1×)'] ?? r['Điểm trừ'] ?? r['Điểm trừ lần 1 (1×)'] ?? r['Points'] ?? r['points'];
        const parsedPoints =
          rawPoints !== '' && rawPoints !== undefined && rawPoints !== null && !Number.isNaN(Number(rawPoints))
            ? Math.abs(Number(rawPoints))
            : LEVEL_DEDUCTION_POINTS[levelNum];
        const rangeStr = String(r['Khung điểm trừ (Lần 1)'] || '');
        const rangeNums = rangeStr.match(/\d+/g)?.map(Number) || [];
        const minPoints = rangeNums.length >= 2 ? Math.min(rangeNums[0], rangeNums[1]) : parsedPoints;
        const maxPoints = rangeNums.length >= 2 ? Math.max(rangeNums[0], rangeNums[1]) : parsedPoints;
        const officialRaw = String(r['Quy trình xử lý QĐ 67 (*)'] || r['Xử lý chính thức QĐ 67 (*)'] || '').toLowerCase();
        return {
          code,
          level: levelNum,
          groupCode: `NHOM_${levelNum}`,
          groupName,
          nameVi,
          nameEn,
          description: String(r['Mô tả'] || r['description'] || '').trim(),
          example: String(r['Ví dụ'] || r['example'] || '').trim(),
          points: parsedPoints,
          minPoints,
          maxPoints,
          sourceRef: String(r['Mã nguồn đối chiếu'] || r['sourceRef'] || '').trim(),
          requiresOfficialHandling: officialRaw.includes('có') || officialRaw.includes('*') || levelNum === 4,
          qualities: ['TRACH_NHIEM'] as StudentQuality[],
          guidance: String(r['Hướng xử lý'] || r['guidance'] || 'Trao đổi nhắc nhở học sinh và phối hợp phụ huynh.').trim(),
          notifyParent: true,
          repeatThreshold: 2,
          repeatWindowDays: 30,
          status: 'ACTIVE' as const,
          version: 1,
        };
      })
      .filter((x) => x.code && x.nameVi);
    setImportRows(mapped);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172B4D] tracking-tight">
            Danh mục mã lỗi văn minh học sinh (Bản hợp nhất Việt – Anh)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {violationCodes.length} mã lỗi chuẩn hóa VM01–VM47 theo 4 nhóm ({LEVEL_RANGE_LABELS[1]}, {LEVEL_RANGE_LABELS[2]}, {LEVEL_RANGE_LABELS[3]}, {LEVEL_RANGE_LABELS[4]}) · Quỹ khởi đầu 100đ/tháng, sàn 0đ.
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
                Thêm mã lỗi
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Regulation Summary Strip: Mục V Repeat Rules + Mục VI 4-Tier Monitoring Thresholds */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <Card padding="sm" className="xl:col-span-5 bg-[#F8FBFF] border-blue-100">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
            <div className="space-y-1.5 text-xs">
              <p className="font-bold text-[#172B4D]">Quy tắc trừ điểm khi tái phạm trong tháng (Mục V)</p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-slate-600">
                <span>• <strong>Lần 1:</strong> 1× điểm trừ cơ bản</span>
                <span>• <strong>Lần 2 cùng lỗi:</strong> 1,5× (làm tròn lên)</span>
                <span>• <strong>Lần 3 cùng lỗi:</strong> 2× điểm trừ cơ bản</span>
                <span>• <strong>Từ lần 4+:</strong> 2× + GVCN & PHHS xử lý</span>
              </div>
              <p className="text-[11px] text-amber-800 font-medium pt-0.5">
                (*) Nhóm 4 (VM41–VM47): Điểm văn minh chỉ là công cụ theo dõi nội bộ, không thay thế quy trình xử lý chính thức theo QĐ 67/QĐ-PTFPT.
              </p>
            </div>
          </div>
        </Card>

        <Card padding="sm" className="xl:col-span-7">
          <div className="flex items-center gap-2 mb-2">
            <Info className="w-4 h-4 text-[#2563EB]" />
            <p className="text-xs font-bold text-[#172B4D]">
              Ngưỡng theo dõi và hỗ trợ điểm văn minh trong tháng (Mục VI · 4 mức)
            </p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {MONTHLY_RANK_TIERS.map((tier) => (
              <div
                key={tier.key}
                className="rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-2 text-center"
              >
                <div
                  className={`text-[11px] font-extrabold ${
                    tier.tone === 'success'
                      ? 'text-[#16A34A]'
                      : tier.tone === 'info'
                        ? 'text-[#2563EB]'
                        : tier.tone === 'warning'
                          ? 'text-amber-700'
                          : 'text-[#EF4444]'
                  }`}
                >
                  {tier.label}
                </div>
                <div className="text-[11px] font-bold text-[#172B4D] tabular-nums mt-0.5">
                  {tier.rangeLabel}đ
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Lưu ý: Các ngưỡng trên là <strong>mức cảnh báo và can thiệp</strong> trong hệ thống quản lý điểm văn minh, <strong>không phải xếp loại rèn luyện</strong>.
          </p>
        </Card>
      </div>

      {/* Filters */}
      <Card padding="sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-center">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã VM01–VM47, tiếng Việt hoặc tiếng Anh..."
              className={`${inputCls} pl-9`}
            />
          </div>
          <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)} className={inputCls}>
            <option value="ALL">Tất cả 4 nhóm vi phạm</option>
            <option value="1">Nhóm 1 · Thông thường ({LEVEL_RANGE_LABELS[1]})</option>
            <option value="2">Nhóm 2 · Cần can thiệp ({LEVEL_RANGE_LABELS[2]})</option>
            <option value="3">Nhóm 3 · Nghiêm trọng ({LEVEL_RANGE_LABELS[3]})</option>
            <option value="4">Nhóm 4 · Đặc biệt nghiêm trọng ({LEVEL_RANGE_LABELS[4]})</option>
          </select>
          <select
            value={qualityFilter}
            onChange={(e) => setQualityFilter(e.target.value as 'ALL' | StudentQuality)}
            className={inputCls}
          >
            <option value="ALL">Tất cả 5 phẩm chất GDPT 2018</option>
            {STUDENT_QUALITIES.map((q) => (
              <option key={q.key} value={q.key}>
                Phẩm chất: {q.label}
              </option>
            ))}
          </select>
          <select value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)} className={inputCls}>
            <option value="ALL">Tất cả phân nhóm</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-xs font-bold text-[#172B4D] px-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={officialOnly}
              onChange={(e) => setOfficialOnly(e.target.checked)}
            />
            Chỉ lỗi Nhóm 4 (QĐ 67)
          </label>
        </div>
      </Card>

      {/* Catalog Table */}
      <Card padding="none" className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState title="Không tìm thấy mã lỗi phù hợp" description="Thử thay đổi từ khóa hoặc bộ lọc mức độ / phẩm chất." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-4">Mã</th>
                  <th className="py-3 px-4">Nhóm vi phạm</th>
                  <th className="py-3 px-4">Hành vi vi phạm (Việt – Anh) & Đối chiếu</th>
                  <th className="py-3 px-4 text-right">Điểm trừ (L1 / L2 / L3+)</th>
                  <th className="py-3 px-4">Quy trình xử lý</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((vc) => {
                  const basePts = vc.points >= 0 ? vc.points : LEVEL_DEDUCTION_POINTS[vc.level];
                  const l2Pts = calculateRepeatDeduction(basePts, 2).points;
                  const l3Pts = calculateRepeatDeduction(basePts, 3).points;
                  return (
                    <tr key={vc.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs font-extrabold text-[#172B4D] whitespace-nowrap">
                        {vc.code}
                        {vc.requiresOfficialHandling && (
                          <span className="ml-1 text-[#EF4444]" title="Nhóm 4: Xử lý theo QĐ 67/QĐ-PTFPT">
                            *
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <LevelLabel level={vc.level} />
                      </td>
                      <td className="py-3 px-4 max-w-lg">
                        <div className="font-semibold text-[#172B4D] leading-snug">{vc.nameVi}</div>
                        {vc.nameEn && (
                          <div className="text-xs text-slate-500 italic mt-0.5 leading-snug">{vc.nameEn}</div>
                        )}
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          {(vc.qualities ?? []).map((q) => (
                            <span
                              key={q}
                              className="inline-flex px-2 py-0.5 rounded bg-[#EAF2FF] text-[#1D4ED8] text-[10.5px] font-semibold"
                            >
                              {QUALITY_LABEL_MAP.get(q) || q}
                            </span>
                          ))}
                          {vc.sourceRef && (
                            <span className="inline-flex px-2 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-mono">
                              {vc.sourceRef}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap tabular-nums">
                        <div className="font-extrabold text-[#EF4444]">
                          {formatViolationPointsRange(vc)}{vc.requiresOfficialHandling ? '*' : ''}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Mặc định -{basePts}đ · L2: -{l2Pts}đ · L3+: -{l3Pts}đ
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        {vc.requiresOfficialHandling ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-50 text-[#EF4444] font-bold">
                            <ShieldAlert className="w-3 h-3" />
                            Xử lý QĐ 67 (*)
                          </span>
                        ) : (
                          <span className="text-slate-500 font-medium">Ghi nhận & phối hợp</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2.5 text-xs">
                        <button
                          type="button"
                          onClick={() => setSelectedCode(vc)}
                          className="font-semibold text-[#3B82F6] hover:underline cursor-pointer"
                        >
                          Chi tiết
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => openEdit(vc)}
                            className="font-semibold text-slate-600 hover:text-[#172B4D] cursor-pointer"
                          >
                            Cấu hình
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Detail Drawer */}
      <Drawer
        open={Boolean(selectedCode)}
        onClose={() => setSelectedCode(null)}
        title={selectedCode ? `Chi tiết mã ${selectedCode.code}${selectedCode.requiresOfficialHandling ? ' (*)' : ''}` : ''}
        subtitle={selectedCode ? `${selectedCode.groupName} · Phiên bản v${selectedCode.version}` : ''}
      >
        {selectedCode && (() => {
          const base = selectedCode.points >= 0 ? selectedCode.points : LEVEL_DEDUCTION_POINTS[selectedCode.level];
          const l2 = calculateRepeatDeduction(base, 2);
          const l3 = calculateRepeatDeduction(base, 3);
          return (
            <div className="space-y-4 text-sm">
              <div className="flex items-center justify-between">
                <LevelLabel level={selectedCode.level} />
                <span className="font-extrabold tabular-nums text-[#EF4444] text-base">
                  {formatViolationPointsRange(selectedCode)}{selectedCode.requiresOfficialHandling ? '*' : ''}
                </span>
              </div>

              {selectedCode.requiresOfficialHandling && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 space-y-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-[#EF4444]" />
                    Vi phạm đặc biệt nghiêm trọng (Nhóm 4 · QĐ 67/QĐ-PTFPT)
                  </p>
                  <p className="leading-relaxed">
                    Điểm văn minh chỉ là công cụ theo dõi nội bộ, không thay thế quy trình xử lý chính thức theo Quyết định 67/QĐ-PTFPT. Cần báo cáo BGH và phối hợp gia đình.
                  </p>
                </div>
              )}

              <div>
                <p className="text-xs text-slate-500">Nội dung hành vi (Tiếng Việt)</p>
                <p className="font-bold text-[#172B4D] mt-0.5">{selectedCode.nameVi}</p>
                {selectedCode.nameEn && (
                  <p className="text-xs text-slate-500 italic mt-1">{selectedCode.nameEn}</p>
                )}
              </div>

              {selectedCode.sourceRef && (
                <div>
                  <p className="text-xs text-slate-500">Mã nguồn đối chiếu (Bản hợp nhất)</p>
                  <p className="font-mono text-xs text-slate-700 mt-0.5">{selectedCode.sourceRef}</p>
                </div>
              )}

              <div>
                <p className="text-xs text-slate-500">
                  Bậc trừ điểm tái phạm trong tháng (Mục V · tính theo mặc định -{base}đ)
                </p>
                <div className="grid grid-cols-3 gap-2 mt-1.5 text-center text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-slate-500">Lần 1 (1×)</p>
                    <p className="font-extrabold text-[#172B4D] tabular-nums mt-0.5">-{base}đ</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-200">
                    <p className="text-amber-800">Lần 2 (1,5×)</p>
                    <p className="font-extrabold text-amber-800 tabular-nums mt-0.5">-{l2.points}đ</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-red-50/70 border border-red-200">
                    <p className="text-red-800">Lần 3+ (2×)</p>
                    <p className="font-extrabold text-[#EF4444] tabular-nums mt-0.5">-{l3.points}đ</p>
                  </div>
                </div>
              </div>

              <div>
                <p className="text-xs text-slate-500">Phẩm chất liên hệ (Chương trình GDPT 2018 & TT22)</p>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {(selectedCode.qualities ?? []).map((q) => (
                    <span
                      key={q}
                      className="px-2.5 py-1 rounded-lg bg-[#EAF2FF] text-[#1D4ED8] text-xs font-bold"
                    >
                      {QUALITY_LABEL_MAP.get(q) || q}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs text-slate-500">Mô tả chi tiết</p>
                <p className="text-slate-700 mt-0.5 leading-relaxed">{selectedCode.description || '—'}</p>
              </div>

              <div className="p-3.5 rounded-xl bg-[#EAF2FF]/60 border border-blue-100">
                <p className="text-xs font-semibold text-[#172B4D]">Hướng xử lý giáo dục & phối hợp</p>
                <p className="text-xs text-slate-700 mt-1 leading-relaxed">{selectedCode.guidance}</p>
              </div>

              {isAdmin && (
                <div className="pt-4 border-t border-slate-100 flex justify-end">
                  <Button onClick={() => openEdit(selectedCode)}>Chỉnh sửa & Cấu hình mã</Button>
                </div>
              )}
            </div>
          );
        })()}
      </Drawer>

      {/* Admin Edit / Configure Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={form.id ? `Cấu hình mã ${form.code}` : 'Thêm mã lỗi mới'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <FieldLabel required>Mã chuẩn</FieldLabel>
              <input
                type="text"
                required
                disabled={Boolean(form.id)}
                value={form.code || ''}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
                placeholder="VD: VM48"
                className={`${inputCls} font-mono ${form.id ? 'bg-slate-50' : ''}`}
              />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel required>Nhóm vi phạm (1–4)</FieldLabel>
              <select
                value={form.level || 1}
                onChange={(e) => {
                  const lvl = Number(e.target.value) as ViolationLevel;
                  const def = LEVEL_DEDUCTION_POINTS[lvl];
                  setForm((p) => ({
                    ...p,
                    level: lvl,
                    groupCode: `NHOM_${lvl}`,
                    groupName: VIOLATION_GROUP_META[lvl].name,
                    points: def,
                    minPoints: lvl === 3 ? 10 : lvl === 4 ? 20 : def,
                    maxPoints: lvl === 3 ? 20 : lvl === 4 ? 50 : def,
                    requiresOfficialHandling: lvl === 4 ? true : p.requiresOfficialHandling,
                  }));
                }}
                className={inputCls}
              >
                <option value={1}>Nhóm 1 · Vi phạm thông thường ({LEVEL_RANGE_LABELS[1]})</option>
                <option value={2}>Nhóm 2 · Vi phạm cần can thiệp ({LEVEL_RANGE_LABELS[2]})</option>
                <option value={3}>Nhóm 3 · Vi phạm nghiêm trọng ({LEVEL_RANGE_LABELS[3]})</option>
                <option value={4}>Nhóm 4 · Vi phạm đặc biệt nghiêm trọng ({LEVEL_RANGE_LABELS[4]})</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <FieldLabel required>Điểm trừ mặc định (Lần 1)</FieldLabel>
              <input
                type="number"
                min={0}
                max={100}
                value={form.points ?? LEVEL_DEDUCTION_POINTS[(form.level as ViolationLevel) || 1]}
                onChange={(e) => setForm((p) => ({ ...p, points: Math.abs(Number(e.target.value)) }))}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel>Khung tối thiểu</FieldLabel>
              <input
                type="number"
                min={0}
                max={100}
                value={form.minPoints ?? form.points ?? LEVEL_DEDUCTION_POINTS[(form.level as ViolationLevel) || 1]}
                onChange={(e) => setForm((p) => ({ ...p, minPoints: Math.abs(Number(e.target.value)) }))}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel>Khung tối đa</FieldLabel>
              <input
                type="number"
                min={0}
                max={100}
                value={form.maxPoints ?? form.points ?? LEVEL_DEDUCTION_POINTS[(form.level as ViolationLevel) || 1]}
                onChange={(e) => setForm((p) => ({ ...p, maxPoints: Math.abs(Number(e.target.value)) }))}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Phân nhóm hành vi</FieldLabel>
              <input
                type="text"
                required
                value={form.groupName || ''}
                onChange={(e) => setForm((p) => ({ ...p, groupName: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel>Mã nguồn đối chiếu</FieldLabel>
              <input
                type="text"
                value={form.sourceRef || ''}
                onChange={(e) => setForm((p) => ({ ...p, sourceRef: e.target.value }))}
                placeholder="VD: Excel: L10; Word cũ: L01"
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Tên hành vi vi phạm (Tiếng Việt)</FieldLabel>
              <input
                type="text"
                required
                value={form.nameVi || ''}
                onChange={(e) => setForm((p) => ({ ...p, nameVi: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel>Violation name (English)</FieldLabel>
              <input
                type="text"
                value={form.nameEn || ''}
                onChange={(e) => setForm((p) => ({ ...p, nameEn: e.target.value }))}
                placeholder="English equivalent..."
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <FieldLabel>Trạng thái</FieldLabel>
            <select
              value={form.status || 'ACTIVE'}
              onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as ViolationCode['status'] }))}
              className={inputCls}
            >
              <option value="ACTIVE">Đang áp dụng</option>
              <option value="DISABLED">Tạm ngưng</option>
            </select>
          </div>

          <div>
            <FieldLabel>Phẩm chất liên hệ (Chương trình GDPT 2018)</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {STUDENT_QUALITIES.map((q) => {
                const checked = (form.qualities ?? []).includes(q.key);
                return (
                  <label
                    key={q.key}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                      checked
                        ? 'bg-[#EAF2FF] border-[#2563EB] text-[#172B4D]'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleFormQuality(q.key)}
                    />
                    {q.label}
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <FieldLabel>Hướng xử lý giáo dục</FieldLabel>
            <textarea
              rows={2}
              value={form.guidance || ''}
              onChange={(e) => setForm((p) => ({ ...p, guidance: e.target.value }))}
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#172B4D] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.requiresOfficialHandling)}
                onChange={(e) => setForm((p) => ({ ...p, requiresOfficialHandling: e.target.checked }))}
              />
              Hành vi nghiêm trọng (*) cần xử lý chính thức theo QĐ 67
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-[#172B4D] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.notifyParent)}
                onChange={(e) => setForm((p) => ({ ...p, notifyParent: e.target.checked }))}
              />
              Tự động thông báo phụ huynh
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="secondary" onClick={() => setEditOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">Lưu cấu hình mã</Button>
          </div>
        </form>
      </Modal>

      {/* Excel Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => {
          setImportOpen(false);
          setImportRows([]);
        }}
        title="Nhập danh mục mã lỗi từ tệp Excel"
        subtitle="Hỗ trợ nhập hàng loạt cột Mã lỗi, Nhóm vi phạm, Hành vi vi phạm (Việt – Anh), Khung điểm trừ."
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleExcelFile}
            className="block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#EAF2FF] file:text-[#172B4D] cursor-pointer"
          />
          {importRows.length > 0 && (
            <div className="border border-slate-200 rounded-xl max-h-64 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50 text-slate-500">
                    <th className="p-2.5">Mã</th>
                    <th className="p-2.5">Nhóm</th>
                    <th className="p-2.5">Hành vi vi phạm</th>
                    <th className="p-2.5">Điểm trừ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {importRows.map((r, idx) => (
                    <tr key={idx}>
                      <td className="p-2.5 font-mono font-bold">
                        {r.code}
                        {r.requiresOfficialHandling ? '*' : ''}
                      </td>
                      <td className="p-2.5">Nhóm {r.level}</td>
                      <td className="p-2.5">{r.nameVi}</td>
                      <td className="p-2.5">-{r.points}đ</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setImportOpen(false)}>
              Đóng
            </Button>
            <Button
              disabled={importRows.length === 0}
              onClick={async () => {
                await bulkImportViolationCodes(importRows);
                setImportRows([]);
                setImportOpen(false);
              }}
            >
              Nhập {importRows.length} mã vào danh mục
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
