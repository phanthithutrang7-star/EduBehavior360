import React from 'react';
import { X, ChevronLeft, ChevronRight, AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { AlertSeverity, ViolationLevel, ViolationStatus } from '../../types';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 font-semibold rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer';
  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-[#172B4D] text-white hover:bg-[#0F1E38]',
    secondary: 'bg-white text-[#172B4D] border border-slate-200 hover:bg-slate-50',
    ghost: 'bg-transparent text-slate-600 hover:text-[#172B4D] hover:bg-slate-100',
    danger: 'bg-[#EF4444] text-white hover:bg-red-600',
    success: 'bg-[#16A34A] text-white hover:bg-green-700',
  };
  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'px-3 py-1.5 text-xs min-h-[34px]',
    md: 'px-4 py-2 text-sm min-h-[40px]',
    lg: 'px-5 py-2.5 text-sm min-h-[44px]',
  };
  return (
    <button className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...props}>
      {children}
    </button>
  );
};

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}> = ({ children, className = '', padding = 'md' }) => {
  const padMap = { none: '', sm: 'p-4', md: 'p-5', lg: 'p-6' };
  return (
    <div className={`bg-white border border-slate-200/90 rounded-xl ${padMap[padding]} ${className}`}>
      {children}
    </div>
  );
};

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  trend?: string;
  trendPositive?: boolean;
  icon: React.ReactNode;
  accent?: 'navy' | 'blue' | 'success' | 'warning' | 'danger';
  onClick?: () => void;
}> = ({ label, value, trend, trendPositive, icon, accent = 'navy', onClick }) => {
  const iconBg: Record<string, string> = {
    navy: 'bg-slate-100 text-[#172B4D]',
    blue: 'bg-[#EAF2FF] text-[#3B82F6]',
    success: 'bg-emerald-50 text-[#16A34A]',
    warning: 'bg-amber-50 text-[#D97706]',
    danger: 'bg-red-50 text-[#EF4444]',
  };
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full text-left bg-white border border-slate-200/90 rounded-xl p-5 hover:border-slate-300 hover:bg-slate-50/40 transition-colors cursor-pointer group"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-slate-500 leading-snug">{label}</span>
        <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${iconBg[accent]}`}>
          {icon}
        </span>
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="text-2xl font-bold text-[#172B4D] tabular-nums tracking-tight">{value}</span>
        {trend && (
          <span
            className={`text-xs font-medium tabular-nums ${
              trendPositive === true
                ? 'text-[#16A34A]'
                : trendPositive === false
                  ? 'text-[#EF4444]'
                  : 'text-slate-500'
            }`}
          >
            {trend}
          </span>
        )}
      </div>
    </button>
  );
};

export const LevelLabel: React.FC<{ level: ViolationLevel }> = ({ level }) => {
  const styles: Record<ViolationLevel, { text: string; label: string }> = {
    1: { text: 'text-slate-700 bg-slate-100', label: 'Cấp 1 · Nhẹ' },
    2: { text: 'text-[#2563EB] bg-[#EAF2FF]', label: 'Cấp 2 · Trung bình' },
    3: { text: 'text-amber-800 bg-amber-50', label: 'Cấp 3 · Nặng' },
    4: { text: 'text-red-700 bg-red-50', label: 'Cấp 4 · Nghiêm trọng' },
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap ${styles[level].text}`}>
      {styles[level].label}
    </span>
  );
};

export const SeverityLabel: React.FC<{ severity: AlertSeverity }> = ({ severity }) => {
  const map: Record<AlertSeverity, { cls: string; text: string }> = {
    INFO: { cls: 'text-[#2563EB] bg-[#EAF2FF]', text: 'Thông tin' },
    WARNING: { cls: 'text-amber-800 bg-amber-50', text: 'Lưu ý' },
    HIGH: { cls: 'text-orange-800 bg-orange-50', text: 'Ưu tiên cao' },
    CRITICAL: { cls: 'text-red-700 bg-red-50', text: 'Cần hỗ trợ khẩn' },
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap ${map[severity].cls}`}>
      {map[severity].text}
    </span>
  );
};

export const ViolationStatusText: React.FC<{ status: ViolationStatus }> = ({ status }) => {
  const map: Record<ViolationStatus, { cls: string; label: string }> = {
    PENDING_VERIFICATION: { cls: 'text-amber-700', label: 'Chờ xác minh' },
    VERIFIED: { cls: 'text-[#16A34A]', label: 'Đã xác minh' },
    ADJUSTED: { cls: 'text-[#2563EB]', label: 'Đã điều chỉnh' },
    EXPLANATION_REQUESTED: { cls: 'text-orange-700', label: 'Yêu cầu giải trình' },
    CANCELLED: { cls: 'text-slate-400 line-through', label: 'Đã hủy' },
  };
  return <span className={`text-xs font-semibold whitespace-nowrap ${map[status].cls}`}>{map[status].label}</span>;
};

export const Avatar: React.FC<{ name: string; size?: 'sm' | 'md' | 'lg' }> = ({ name, size = 'md' }) => {
  const parts = name.trim().split(/\s+/);
  const initials =
    parts.length >= 2
      ? (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase()
      : name.slice(0, 2).toUpperCase();
  const sizes = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-9 h-9 text-xs',
    lg: 'w-12 h-12 text-sm',
  };
  return (
    <div
      className={`${sizes[size]} rounded-full bg-[#EAF2FF] text-[#172B4D] font-bold flex items-center justify-center shrink-0 select-none`}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
};

export const ProgressBar: React.FC<{ value: number; tone?: 'blue' | 'success' | 'warning' | 'danger' }> = ({
  value,
  tone = 'blue',
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  const colors = {
    blue: 'bg-[#3B82F6]',
    success: 'bg-[#16A34A]',
    warning: 'bg-[#F59E0B]',
    danger: 'bg-[#EF4444]',
  };
  return (
    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
      <div
        className={`h-full rounded-full transition-all duration-200 ${colors[tone]}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="py-12 px-6 text-center">
    <p className="text-base font-semibold text-[#172B4D]">{title}</p>
    <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">{description}</p>
    {action && <div className="mt-4 flex justify-center">{action}</div>}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidth = 'max-w-2xl', children }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className={`bg-white w-full ${maxWidth} rounded-xl border border-slate-200 shadow-xl my-auto max-h-[90vh] flex flex-col`}>
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-100 shrink-0">
          <div>
            <h3 className="text-lg font-bold text-[#172B4D]">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
};

export const Drawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" role="dialog" aria-modal="true">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col">
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-100 shrink-0">
          <div>
            <h3 className="text-lg font-bold text-[#172B4D]">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, message, confirmLabel = 'Xác nhận', danger, onConfirm, onCancel }) => (
  <Modal open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
    <p className="text-sm text-slate-600 leading-relaxed">{message}</p>
    <div className="mt-6 flex justify-end gap-2">
      <Button variant="secondary" onClick={onCancel}>
        Hủy
      </Button>
      <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
        {confirmLabel}
      </Button>
    </div>
  </Modal>
);

export const Pagination: React.FC<{
  page: number;
  totalPages: number;
  totalItems: number;
  onPageChange: (next: number) => void;
}> = ({ page, totalPages, totalItems, onPageChange }) => {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs text-slate-500">
      <span className="tabular-nums">
        Trang {page} / {totalPages} · {totalItems} mục
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="p-1.5 rounded-md border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          aria-label="Trang trước"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="p-1.5 rounded-md border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          aria-label="Trang sau"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export const ToastStack: React.FC<{
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => (
  <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
    {toasts.map((t) => (
      <div
        key={t.id}
        className="pointer-events-auto bg-white border border-slate-200 shadow-lg rounded-xl px-4 py-3 flex items-start gap-3"
      >
        {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-[#16A34A] mt-0.5 shrink-0" />}
        {t.type === 'error' && <AlertCircle className="w-4 h-4 text-[#EF4444] mt-0.5 shrink-0" />}
        {t.type === 'info' && <Info className="w-4 h-4 text-[#3B82F6] mt-0.5 shrink-0" />}
        <p className="text-sm text-[#172B4D] flex-1 leading-snug">{t.message}</p>
        <button
          type="button"
          onClick={() => onDismiss(t.id)}
          className="text-slate-400 hover:text-slate-600 cursor-pointer"
          aria-label="Đóng thông báo"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    ))}
  </div>
);

export const FieldLabel: React.FC<{ children: React.ReactNode; required?: boolean }> = ({
  children,
  required,
}) => (
  <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">
    {children}
    {required && <span className="text-[#EF4444] ml-0.5">*</span>}
  </label>
);

export const inputCls =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#172B4D] placeholder:text-slate-400 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/15 min-h-[40px]';
