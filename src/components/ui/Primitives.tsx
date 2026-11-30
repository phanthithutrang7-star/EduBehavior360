import React from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Info,
  ArrowUpRight,
} from 'lucide-react';
import { AlertSeverity, ViolationLevel, ViolationStatus } from '../../types';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'brand' | 'secondary' | 'ghost' | 'danger' | 'success';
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
    'inline-flex items-center justify-center gap-1.5 font-semibold rounded-lg transition-colors duration-150 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer';
  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-[#0F172A] text-white hover:bg-[#1E293B]',
    brand: 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]',
    secondary: 'bg-white text-[#0F172A] border border-slate-200 hover:bg-slate-50 hover:border-slate-300',
    ghost: 'bg-transparent text-slate-600 hover:text-[#0F172A] hover:bg-slate-100',
    danger: 'bg-[#DC2626] text-white hover:bg-red-700',
    success: 'bg-[#16A34A] text-white hover:bg-green-700',
  };
  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'px-3 py-1.5 text-xs min-h-[34px]',
    md: 'px-3.5 py-2 text-sm min-h-[38px]',
    lg: 'px-4 py-2.5 text-sm min-h-[42px]',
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
    <div className={`bg-white border border-slate-200 rounded-xl ${padMap[padding]} ${className}`}>
      {children}
    </div>
  );
};

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  trend?: string;
  trendPositive?: boolean;
  icon?: React.ReactNode;
  accent?: 'navy' | 'blue' | 'success' | 'warning' | 'danger';
  onClick?: () => void;
}> = ({ label, value, trend, trendPositive, onClick }) => {
  const trendColor =
    trendPositive === true
      ? 'text-[#16A34A]'
      : trendPositive === false
        ? 'text-[#DC2626]'
        : 'text-slate-500';

  return (
    <button
      type="button"
      onClick={onClick}
      className="eb-card eb-card-interactive w-full text-left p-4 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500 truncate">{label}</span>
        <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#2563EB] transition-colors shrink-0" />
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-2xl leading-none font-bold text-[#0F172A] tabular-nums tracking-tight font-display">
          {value}
        </span>
        {trend && (
          <span className={`text-xs font-medium tabular-nums truncate ${trendColor}`}>{trend}</span>
        )}
      </div>
    </button>
  );
};

/* Clean unboxed metadata labels (zero pill clutter) */
export const LevelLabel: React.FC<{ level: ViolationLevel }> = ({ level }) => {
  const styles: Record<ViolationLevel, { text: string; label: string }> = {
    1: { text: 'text-slate-600', label: 'Nhóm 1' },
    2: { text: 'text-[#2563EB]', label: 'Nhóm 2' },
    3: { text: 'text-[#D97706]', label: 'Nhóm 3' },
    4: { text: 'text-[#DC2626]', label: 'Nhóm 4' },
  };
  return (
    <span className={`text-xs font-semibold whitespace-nowrap ${styles[level].text}`}>
      {styles[level].label}
    </span>
  );
};

export const SeverityLabel: React.FC<{ severity: AlertSeverity }> = ({ severity }) => {
  const map: Record<AlertSeverity, { cls: string; text: string }> = {
    INFO: { cls: 'text-[#2563EB]', text: 'Thông tin' },
    WARNING: { cls: 'text-[#D97706]', text: 'Lưu ý' },
    HIGH: { cls: 'text-orange-600', text: 'Ưu tiên cao' },
    CRITICAL: { cls: 'text-[#DC2626]', text: 'Khẩn' },
  };
  return (
    <span className={`text-xs font-semibold whitespace-nowrap ${map[severity].cls}`}>
      {map[severity].text}
    </span>
  );
};

export const ViolationStatusText: React.FC<{ status: ViolationStatus }> = ({ status }) => {
  const map: Record<ViolationStatus, { cls: string; label: string }> = {
    PENDING_VERIFICATION: { cls: 'text-[#D97706]', label: 'Chờ xác minh' },
    VERIFIED: { cls: 'text-[#16A34A]', label: 'Đã xác minh' },
    ADJUSTED: { cls: 'text-[#2563EB]', label: 'Đã điều chỉnh' },
    EXPLANATION_REQUESTED: { cls: 'text-orange-600', label: 'Chờ giải trình' },
    CANCELLED: { cls: 'text-slate-400 line-through', label: 'Đã hủy' },
  };
  return (
    <span className={`text-xs font-medium whitespace-nowrap ${map[status].cls}`}>
      {map[status].label}
    </span>
  );
};

const AVATAR_TONES = [
  'bg-slate-100 text-slate-700',
  'bg-blue-50 text-blue-700',
  'bg-sky-50 text-sky-700',
  'bg-emerald-50 text-emerald-700',
  'bg-indigo-50 text-indigo-700',
];

export const Avatar: React.FC<{ name: string; size?: 'sm' | 'md' | 'lg' | 'xl' }> = ({
  name,
  size = 'md',
}) => {
  const clean = name.trim() || 'HS';
  const parts = clean.split(/\s+/);
  const initials =
    parts.length >= 2
      ? (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase()
      : clean.slice(0, 2).toUpperCase();

  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) % AVATAR_TONES.length;
  }
  const tone = AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];

  const sizes = {
    sm: 'w-7 h-7 text-[11px]',
    md: 'w-8 h-8 text-xs',
    lg: 'w-11 h-11 text-sm',
    xl: 'w-14 h-14 text-base',
  };

  return (
    <div
      className={`${sizes[size]} ${tone} rounded-full font-bold flex items-center justify-center shrink-0 select-none`}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
};

export const ProgressBar: React.FC<{
  value: number;
  tone?: 'blue' | 'success' | 'warning' | 'danger';
  height?: 'sm' | 'md';
}> = ({ value, tone = 'blue', height = 'md' }) => {
  const clamped = Math.max(0, Math.min(100, value));
  const colors = {
    blue: 'bg-[#2563EB]',
    success: 'bg-[#16A34A]',
    warning: 'bg-[#D97706]',
    danger: 'bg-[#DC2626]',
  };
  return (
    <div
      className={`w-full ${height === 'sm' ? 'h-1.5' : 'h-2'} bg-slate-100 rounded-full overflow-hidden`}
    >
      <div
        className={`h-full rounded-full transition-all duration-300 ease-out ${colors[tone]}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="py-10 px-6 text-center">
    <p className="text-sm font-semibold text-[#0F172A]">{title}</p>
    {description && (
      <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto leading-relaxed">{description}</p>
    )}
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-[2px] p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="fixed inset-0" onClick={onClose} />
      <div
        className={`relative z-10 bg-white w-full ${maxWidth} rounded-2xl border border-slate-200 shadow-xl my-auto max-h-[90vh] flex flex-col animate-eb-sheet`}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-100 shrink-0">
          <div>
            <h3 className="text-base font-bold text-[#0F172A] tracking-tight">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-5 py-4 overflow-y-auto flex-1">{children}</div>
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
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl bg-white h-full border-l border-slate-200 shadow-xl flex flex-col animate-eb-drawer">
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-100 shrink-0">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#0F172A] tracking-tight truncate">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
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
    <div className="mt-5 flex justify-end gap-2">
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
    <div className="flex items-center justify-between pt-3.5 mt-2 border-t border-slate-100 text-xs text-slate-500">
      <span className="tabular-nums">
        Trang {page}/{totalPages} · {totalItems} mục
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
          aria-label="Trang trước"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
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
  <div className="fixed bottom-16 lg:bottom-5 right-4 sm:right-5 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:w-full pointer-events-none">
    {toasts.map((t) => (
      <div
        key={t.id}
        className="pointer-events-auto bg-white border border-slate-200 shadow-lg rounded-xl px-4 py-3 flex items-start gap-2.5 animate-eb-sheet"
      >
        {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-[#16A34A] mt-0.5 shrink-0" />}
        {t.type === 'error' && <AlertCircle className="w-4 h-4 text-[#DC2626] mt-0.5 shrink-0" />}
        {t.type === 'info' && <Info className="w-4 h-4 text-[#2563EB] mt-0.5 shrink-0" />}
        <p className="text-xs sm:text-sm text-[#0F172A] flex-1 leading-snug font-medium">{t.message}</p>
        <button
          type="button"
          onClick={() => onDismiss(t.id)}
          className="text-slate-400 hover:text-slate-600 cursor-pointer p-0.5"
          aria-label="Đóng thông báo"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    ))}
  </div>
);

export const FieldLabel: React.FC<{
  children: React.ReactNode;
  required?: boolean;
  className?: string;
}> = ({ children, required, className = '' }) => (
  <label className={`block text-xs font-semibold text-slate-700 mb-1.5 ${className}`}>
    {children}
    {required && <span className="text-[#DC2626] ml-0.5">*</span>}
  </label>
);

export const inputCls =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 transition-colors focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 min-h-[38px]';
