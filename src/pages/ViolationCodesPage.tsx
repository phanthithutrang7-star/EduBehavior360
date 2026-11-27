import React, { useMemo, useState } from 'react';
import { Download, Plus, Search, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LEVEL_DEDUCTION_POINTS, ViolationCode, ViolationLevel } from '../types';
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

export const ViolationCodesPage: React.FC = () => {
  const { violationCodes, activeUser, saveViolationCode, bulkImportViolationCodes } = useApp();

  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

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
      .filter((c) => statusFilter === 'ALL' || c.status === statusFilter)
      .filter(
        (c) =>
          !q ||
          c.code.toLowerCase().includes(q) ||
          c.nameVi.toLowerCase().includes(q) ||
          c.nameEn.toLowerCase().includes(q) ||
          c.groupName.toLowerCase().includes(q),
      );
  }, [violationCodes, search, levelFilter, groupFilter, statusFilter]);

  const openCreate = () => {
    setForm({
      code: '',
      level: 1,
      groupCode: 'N1',
      groupName: groups[0] || 'Nề nếp & Tác phong',
      nameVi: '',
      nameEn: '',
      description: '',
      example: '',
      points: LEVEL_DEDUCTION_POINTS[1],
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
    setForm({ ...vc });
    setEditOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.code?.trim() || !form.nameVi?.trim()) return;
    const lvl = (Number(form.level) as ViolationLevel) || 1;
    await saveViolationCode({
      id: form.id,
      code: form.code.trim(),
      level: lvl,
      groupCode: form.groupCode || `L${lvl}`,
      groupName: form.groupName || 'Nề nếp & Tác phong',
      nameVi: form.nameVi.trim(),
      nameEn: form.nameEn?.trim() || '',
      description: form.description?.trim() || '',
      example: form.example?.trim() || '',
      points:
        form.points === undefined || Number.isNaN(Number(form.points)) || Number(form.points) < 0
          ? LEVEL_DEDUCTION_POINTS[lvl]
          : Number(form.points),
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
      filtered.map((c) => ({
        'Mã': c.code,
        'Cấp độ': c.level,
        'Nhóm hành vi': c.groupName,
        'Tên tiếng Việt': c.nameVi,
        'Tên tiếng Anh': c.nameEn,
        'Điểm trừ': c.points >= 0 ? c.points : LEVEL_DEDUCTION_POINTS[c.level],
        'Thông báo phụ huynh': c.notifyParent ? 'Có' : 'Không',
        'Ngưỡng tái phạm': `${c.repeatThreshold} lần / ${c.repeatWindowDays} ngày`,
        'Hướng xử lý': c.guidance,
        'Trạng thái': c.status,
      })),
      'ngan-hang-ma-loi-edubehavior360.xlsx',
      'MaLoi',
    );
  };

  const handleExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const raw = await parseExcelFile(file);
    const mapped: Omit<ViolationCode, 'id'>[] = raw
      .map((r) => {
        const code = String(r['Mã'] || r['Code'] || r['code'] || '').trim();
        const levelNum = Math.min(4, Math.max(1, Number(r['Cấp độ'] || r['Level'] || r['level'] || 1))) as ViolationLevel;
        const nameVi = String(r['Tên tiếng Việt'] || r['Nội dung'] || r['nameVi'] || '').trim();
        const nameEn = String(r['Tên tiếng Anh'] || r['English'] || r['nameEn'] || '').trim();
        const groupName = String(r['Nhóm hành vi'] || r['Nhóm'] || r['groupName'] || 'Danh mục chuẩn').trim();
        const rawPoints = r['Điểm trừ'] ?? r['Points'] ?? r['points'];
        const parsedPoints =
          rawPoints !== '' && rawPoints !== undefined && rawPoints !== null && !Number.isNaN(Number(rawPoints))
            ? Math.abs(Number(rawPoints))
            : LEVEL_DEDUCTION_POINTS[levelNum];
        return {
          code,
          level: levelNum,
          groupCode: `L${levelNum}`,
          groupName,
          nameVi,
          nameEn,
          description: String(r['Mô tả'] || r['description'] || '').trim(),
          example: String(r['Ví dụ'] || r['example'] || '').trim(),
          points: parsedPoints,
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
          <h1 className="text-2xl font-extrabold text-[#172B4D] tracking-tight">Danh mục mã lỗi vi phạm</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Quy định trừ điểm văn minh cố định theo 4 cấp độ: Cấp 1 (-2đ), Cấp 2 (-5đ), Cấp 3 (-7đ), Cấp 4 (-10đ).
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
                Nhập từ Excel gốc
              </Button>
              <Button onClick={openCreate}>
                <Plus className="w-4 h-4" />
                Thêm mã hành vi
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card padding="sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã lỗi, tên tiếng Việt, tiếng Anh hoặc từ khóa..."
              className={`${inputCls} pl-9`}
            />
          </div>
          <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)} className={inputCls}>
            <option value="ALL">Tất cả 4 cấp độ</option>
            <option value="1">Cấp độ 1 · Nhẹ</option>
            <option value="2">Cấp độ 2 · Trung bình</option>
            <option value="3">Cấp độ 3 · Nặng</option>
            <option value="4">Cấp độ 4 · Nghiêm trọng</option>
          </select>
          <select value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)} className={inputCls}>
            <option value="ALL">Tất cả nhóm hành vi</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={inputCls}>
            <option value="ALL">Mọi trạng thái</option>
            <option value="ACTIVE">Đang áp dụng</option>
            <option value="DISABLED">Tạm ngưng</option>
          </select>
        </div>
      </Card>

      {/* Catalog Table */}
      <Card padding="none" className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState title="Không tìm thấy mã hành vi" description="Thử thay đổi từ khóa hoặc bộ lọc cấp độ." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-4">Mã</th>
                  <th className="py-3 px-4">Cấp độ & Nhóm</th>
                  <th className="py-3 px-4">Tên hành vi (Việt / Anh)</th>
                  <th className="py-3 px-4 text-right">Điểm trừ</th>
                  <th className="py-3 px-4">TB Phụ huynh</th>
                  <th className="py-3 px-4">Tái phạm</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((vc) => (
                  <tr key={vc.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-[#172B4D] whitespace-nowrap">
                      {vc.code}
                      <div className="text-[10px] font-normal text-slate-400">v{vc.version}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <LevelLabel level={vc.level} />
                      <div className="text-xs text-slate-500 mt-1">{vc.groupName}</div>
                    </td>
                    <td className="py-3 px-4 max-w-md">
                      <div className="font-semibold text-[#172B4D]">{vc.nameVi}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{vc.nameEn || '—'}</div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap tabular-nums">
                      {vc.points >= 0 ? (
                        <span className="font-bold text-[#172B4D]">-{vc.points} đ</span>
                      ) : (
                        <span className="text-xs font-semibold text-amber-700">Chưa cấu hình</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span className={vc.notifyParent ? 'font-semibold text-[#3B82F6]' : 'text-slate-400'}>
                        {vc.notifyParent ? 'Có thông báo' : 'Nội bộ'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      ≥{vc.repeatThreshold} lần / {vc.repeatWindowDays} ngày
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Detail Drawer */}
      <Drawer
        open={Boolean(selectedCode)}
        onClose={() => setSelectedCode(null)}
        title={selectedCode ? `Chi tiết mã ${selectedCode.code}` : ''}
        subtitle={selectedCode ? `${selectedCode.groupName} · Phiên bản v${selectedCode.version}` : ''}
      >
        {selectedCode && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <LevelLabel level={selectedCode.level} />
              <span className="font-bold tabular-nums text-[#172B4D]">
                {selectedCode.points >= 0 ? `Điểm trừ: -${selectedCode.points}` : 'Chưa cấu hình điểm trừ'}
              </span>
            </div>
            <div>
              <p className="text-xs text-slate-500">Tên tiếng Việt</p>
              <p className="font-bold text-[#172B4D] mt-0.5">{selectedCode.nameVi}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Tên tiếng Anh</p>
              <p className="text-slate-700 mt-0.5">{selectedCode.nameEn || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Mô tả chi tiết</p>
              <p className="text-slate-700 mt-0.5 leading-relaxed">{selectedCode.description || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Ví dụ minh họa</p>
              <p className="text-slate-700 mt-0.5">{selectedCode.example || '—'}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#EAF2FF]/60 border border-blue-100">
              <p className="text-xs font-semibold text-[#172B4D]">Hướng xử lý giáo dục</p>
              <p className="text-xs text-slate-700 mt-1 leading-relaxed">{selectedCode.guidance}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-100">
              <div>
                <p className="text-slate-500">Quy tắc thông báo phụ huynh</p>
                <p className="font-semibold text-[#172B4D] mt-0.5">
                  {selectedCode.notifyParent ? 'Tự động thông báo (sau xác minh nếu cấp 3–4)' : 'Lưu theo dõi nội bộ'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Quy tắc phát hiện tái phạm</p>
                <p className="font-semibold text-[#172B4D] mt-0.5 tabular-nums">
                  Từ {selectedCode.repeatThreshold} lần trong {selectedCode.repeatWindowDays} ngày
                </p>
              </div>
            </div>
            {isAdmin && (
              <div className="pt-4 border-t border-slate-100 flex justify-end">
                <Button onClick={() => openEdit(selectedCode)}>Chỉnh sửa & Cấu hình điểm</Button>
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* Admin Edit / Configure Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={form.id ? `Cấu hình mã ${form.code}` : 'Thêm mã hành vi mới'}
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
                placeholder="VD: L1-05"
                className={`${inputCls} font-mono ${form.id ? 'bg-slate-50' : ''}`}
              />
            </div>
            <div>
              <FieldLabel required>Cấp độ (1–4)</FieldLabel>
              <select
                value={form.level || 1}
                onChange={(e) => {
                  const lvl = Number(e.target.value) as ViolationLevel;
                  setForm((p) => ({
                    ...p,
                    level: lvl,
                    points: LEVEL_DEDUCTION_POINTS[lvl],
                  }));
                }}
                className={inputCls}
              >
                <option value={1}>Cấp 1 · Nhẹ (-2đ)</option>
                <option value={2}>Cấp 2 · Trung bình (-5đ)</option>
                <option value={3}>Cấp 3 · Nặng (-7đ)</option>
                <option value={4}>Cấp 4 · Nghiêm trọng (-10đ)</option>
              </select>
            </div>
            <div>
              <FieldLabel>Điểm trừ cố định theo cấp</FieldLabel>
              <input
                type="number"
                min={0}
                max={100}
                value={form.points ?? LEVEL_DEDUCTION_POINTS[(form.level as ViolationLevel) || 1]}
                onChange={(e) => setForm((p) => ({ ...p, points: Math.abs(Number(e.target.value)) }))}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Nhóm hành vi</FieldLabel>
              <input
                type="text"
                required
                value={form.groupName || ''}
                onChange={(e) => setForm((p) => ({ ...p, groupName: e.target.value }))}
                className={inputCls}
              />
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
          </div>

          <div>
            <FieldLabel required>Tên hành vi (Tiếng Việt)</FieldLabel>
            <input
              type="text"
              required
              value={form.nameVi || ''}
              onChange={(e) => setForm((p) => ({ ...p, nameVi: e.target.value }))}
              className={inputCls}
            />
          </div>

          <div>
            <FieldLabel>Tên hành vi (Tiếng Anh)</FieldLabel>
            <input
              type="text"
              value={form.nameEn || ''}
              onChange={(e) => setForm((p) => ({ ...p, nameEn: e.target.value }))}
              className={inputCls}
            />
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
            <div>
              <FieldLabel>Ngưỡng tái phạm (lần)</FieldLabel>
              <input
                type="number"
                min={1}
                max={20}
                value={form.repeatThreshold ?? 2}
                onChange={(e) => setForm((p) => ({ ...p, repeatThreshold: Number(e.target.value) }))}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel>Chu kỳ theo dõi (ngày)</FieldLabel>
              <input
                type="number"
                min={1}
                max={365}
                value={form.repeatWindowDays ?? 30}
                onChange={(e) => setForm((p) => ({ ...p, repeatWindowDays: Number(e.target.value) }))}
                className={inputCls}
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-[#172B4D] pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.notifyParent)}
                onChange={(e) => setForm((p) => ({ ...p, notifyParent: e.target.checked }))}
              />
              Thông báo phụ huynh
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
        title="Nhập Ngân hàng mã lỗi từ tệp Excel gốc"
        subtitle="Giữ nguyên Mã, Cấp độ, Tên tiếng Việt, Tên tiếng Anh. Không tự gán điểm trừ nếu tệp chưa cung cấp."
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
                    <th className="p-2.5">Cấp</th>
                    <th className="p-2.5">Tiếng Việt</th>
                    <th className="p-2.5">Điểm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {importRows.map((r, idx) => (
                    <tr key={idx}>
                      <td className="p-2.5 font-mono font-bold">{r.code}</td>
                      <td className="p-2.5">{r.level}</td>
                      <td className="p-2.5">{r.nameVi}</td>
                      <td className="p-2.5">{r.points >= 0 ? `-${r.points}` : 'Chờ cấu hình'}</td>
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
