import React, { useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Button, FieldLabel, inputCls } from './ui/Primitives';

export const FirstLoginPasswordModal: React.FC = () => {
  const { activeUser, completeFirstLoginPasswordChange } = useApp();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!activeUser?.mustChangePassword) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8) {
      setError('Mật khẩu mới phải có tối thiểu 8 ký tự để đảm bảo an toàn tài khoản.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }
    setSaving(true);
    try {
      const res = await completeFirstLoginPasswordChange(newPassword);
      if (!res.ok) {
        setError(res.error || 'Không thể đổi mật khẩu. Vui lòng thử lại.');
        return;
      }
      setNewPassword('');
      setConfirmPassword('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0E244D]/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Đổi mật khẩu lần đăng nhập đầu tiên"
    >
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-eb-fade">
        <div className="bg-gradient-to-r from-[#0E244D] to-[#1A428A] px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold font-display">
                Đổi mật khẩu bắt buộc
              </h2>
              <p className="text-xs text-blue-100 mt-0.5">
                Tài khoản vừa được khởi tạo hoặc cấp lại mật khẩu
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3.5 rounded-xl bg-[#EAF2FF]/70 border border-blue-200/70 text-xs text-[#172B4D] flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Xin chào <strong>{activeUser.displayName}</strong>. Mật khẩu mặc định chỉ dùng cho
              lần đăng nhập đầu tiên. Vui lòng thiết lập mật khẩu riêng của bạn để bảo mật dữ liệu
              trường học.
            </p>
          </div>

          <div>
            <FieldLabel required>Mật khẩu mới (tối thiểu 8 ký tự)</FieldLabel>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Nhập mật khẩu mới..."
              className={inputCls}
              autoFocus
            />
          </div>

          <div>
            <FieldLabel required>Xác nhận mật khẩu mới</FieldLabel>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Nhập lại mật khẩu mới..."
              className={inputCls}
            />
          </div>

          {error && (
            <p className="text-xs font-semibold text-[#EF4444] bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <Button type="submit" variant="brand" className="w-full" disabled={saving}>
            {saving ? 'Đang cập nhật...' : 'Xác nhận đổi mật khẩu & Tiếp tục'}
          </Button>
        </form>
      </div>
    </div>
  );
};
