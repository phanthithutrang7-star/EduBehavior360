import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Database,
  FileCheck2,
  GraduationCap,
  HeartHandshake,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PageRoute, UserRole } from '../types';
import { Avatar, Button } from './ui/Primitives';

interface NavItem {
  id: PageRoute;
  label: string;
  icon: React.ReactNode;
  roles: UserRole[];
  badge?: number;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const PAGE_TITLES: Record<PageRoute, { group: string; title: string }> = {
  dashboard: { group: 'Tổng quan', title: 'Bảng điều khiển' },
  violations: { group: 'Hành vi', title: 'Danh sách sự việc' },
  verification: { group: 'Hành vi', title: 'Chờ xác minh' },
  alerts: { group: 'Hành vi', title: 'Trung tâm cảnh báo' },
  positive: { group: 'Hành vi', title: 'Hành vi tích cực' },
  students: { group: 'Học sinh', title: 'Danh sách học sinh' },
  'student-profile': { group: 'Học sinh', title: 'Hồ sơ học sinh' },
  classes: { group: 'Học sinh', title: 'Quản lý lớp học' },
  'class-detail': { group: 'Học sinh', title: 'Chi tiết lớp học' },
  interventions: { group: 'Quản lý giáo dục', title: 'Can thiệp & Hỗ trợ' },
  commitments: { group: 'Quản lý giáo dục', title: 'Quản lý cam kết' },
  'violation-codes': { group: 'Danh mục', title: 'Ngân hàng mã lỗi' },
  scores: { group: 'Danh mục', title: 'Quản lý điểm tháng' },
  notifications: { group: 'Thông báo', title: 'Trung tâm thông báo' },
  reports: { group: 'Báo cáo', title: 'Báo cáo & Phân tích' },
  'ai-assistant': { group: 'Hỗ trợ AI', title: 'Trợ lý AI Giáo dục' },
  'parent-portal': { group: 'Phụ huynh', title: 'Cổng thông tin Phụ huynh' },
  teachers: { group: 'Quản trị', title: 'Quản lý giáo viên' },
  users: { group: 'Quản trị', title: 'Tài khoản & Phân quyền' },
  'school-years': { group: 'Quản trị', title: 'Năm học & Học kỳ' },
  settings: { group: 'Quản trị', title: 'Cấu hình hệ thống' },
  'audit-logs': { group: 'Quản trị', title: 'Nhật ký hệ thống (Audit Log)' },
};

const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Quản trị (BGH)',
  GVCN: 'Giáo viên Chủ nhiệm',
  GVBM: 'Giáo viên Bộ môn',
  PARENT: 'Phụ huynh',
};

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeUser,
    isFirestoreSynced,
    currentPage,
    navigate,
    setQuickEntryOpen,
    globalSearch,
    setGlobalSearch,
    visibleViolations,
    visibleAlerts,
    visibleNotifications,
    unreadNotificationsCount,
    markNotificationRead,
    switchPreviewRole,
    signOutAll,
    seedDemoDataToFirestore,
  } = useApp();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const role = activeUser?.role ?? 'ADMIN';
  const pendingCount = visibleViolations.filter((v) => v.status === 'PENDING_VERIFICATION').length;
  const openAlertCount = visibleAlerts.filter((a) => a.status !== 'RESOLVED').length;

  const navGroups = useMemo<NavGroup[]>(() => {
    const groups: NavGroup[] = [
      {
        title: 'Tổng quan',
        items: [
          { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" />, roles: ['ADMIN', 'GVCN', 'GVBM'] },
          { id: 'parent-portal', label: 'Cổng Phụ huynh', icon: <HeartHandshake className="w-4 h-4" />, roles: ['PARENT', 'ADMIN'] },
        ],
      },
      {
        title: 'Hành vi',
        items: [
          { id: 'violations', label: 'Danh sách sự việc', icon: <Activity className="w-4 h-4" />, roles: ['ADMIN', 'GVCN', 'GVBM'] },
          { id: 'verification', label: 'Chờ xác minh', icon: <ClipboardCheck className="w-4 h-4" />, roles: ['ADMIN', 'GVCN'], badge: pendingCount },
          { id: 'alerts', label: 'Cảnh báo hỗ trợ', icon: <ShieldAlert className="w-4 h-4" />, roles: ['ADMIN', 'GVCN'], badge: openAlertCount },
          { id: 'positive', label: 'Hành vi tích cực', icon: <Award className="w-4 h-4" />, roles: ['ADMIN', 'GVCN', 'GVBM', 'PARENT'] },
        ],
      },
      {
        title: 'Học sinh & Lớp',
        items: [
          { id: 'students', label: 'Danh sách học sinh', icon: <GraduationCap className="w-4 h-4" />, roles: ['ADMIN', 'GVCN', 'GVBM'] },
          { id: 'classes', label: 'Quản lý lớp học', icon: <Building2 className="w-4 h-4" />, roles: ['ADMIN', 'GVCN', 'GVBM'] },
          { id: 'scores', label: 'Quản lý điểm tháng', icon: <Sliders className="w-4 h-4" />, roles: ['ADMIN', 'GVCN'] },
        ],
      },
      {
        title: 'Quản lý giáo dục',
        items: [
          { id: 'interventions', label: 'Nhắc nhở & Hỗ trợ', icon: <HeartHandshake className="w-4 h-4" />, roles: ['ADMIN', 'GVCN', 'PARENT'] },
          { id: 'commitments', label: 'Cam kết giáo dục', icon: <FileCheck2 className="w-4 h-4" />, roles: ['ADMIN', 'GVCN', 'PARENT'] },
          { id: 'ai-assistant', label: 'Trợ lý AI Giáo dục', icon: <Sparkles className="w-4 h-4" />, roles: ['ADMIN', 'GVCN', 'GVBM'] },
        ],
      },
      {
        title: 'Danh mục & Thông báo',
        items: [
          { id: 'violation-codes', label: 'Ngân hàng mã lỗi', icon: <BookOpen className="w-4 h-4" />, roles: ['ADMIN', 'GVCN', 'GVBM'] },
          { id: 'notifications', label: 'Trung tâm thông báo', icon: <Bell className="w-4 h-4" />, roles: ['ADMIN', 'GVCN', 'GVBM', 'PARENT'], badge: unreadNotificationsCount },
          { id: 'reports', label: 'Báo cáo & Thống kê', icon: <BarChart3 className="w-4 h-4" />, roles: ['ADMIN', 'GVCN'] },
        ],
      },
      {
        title: 'Quản trị hệ thống',
        items: [
          { id: 'teachers', label: 'Giáo viên', icon: <UserCheck className="w-4 h-4" />, roles: ['ADMIN'] },
          { id: 'users', label: 'Tài khoản & RBAC', icon: <Users className="w-4 h-4" />, roles: ['ADMIN'] },
          { id: 'school-years', label: 'Năm học & Học kỳ', icon: <CalendarDays className="w-4 h-4" />, roles: ['ADMIN'] },
          { id: 'settings', label: 'Cấu hình hệ thống', icon: <Settings className="w-4 h-4" />, roles: ['ADMIN'] },
          { id: 'audit-logs', label: 'Audit Log', icon: <ShieldCheck className="w-4 h-4" />, roles: ['ADMIN'] },
        ],
      },
    ];

    return groups
      .map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role)) }))
      .filter((g) => g.items.length > 0);
  }, [role, pendingCount, openAlertCount, unreadNotificationsCount]);

  const pageMeta = PAGE_TITLES[currentPage] ?? { group: 'EduBehavior 360', title: 'Tổng quan' };
  const canQuickEntry = role === 'ADMIN' || role === 'GVCN' || role === 'GVBM';

  const renderNavContent = (onItemClick?: () => void) => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className={`h-16 px-4 flex items-center justify-between border-b border-slate-100 shrink-0`}>
        <button
          type="button"
          onClick={() => {
            navigate(role === 'PARENT' ? 'parent-portal' : 'dashboard');
            onItemClick?.();
          }}
          className="flex items-center gap-2.5 text-left cursor-pointer min-w-0"
        >
          <div className="w-9 h-9 rounded-lg bg-[#172B4D] text-white flex items-center justify-center font-extrabold text-sm shrink-0">
            EB
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-[#172B4D] tracking-tight truncate">
                EduBehavior 360
              </div>
              <div className="text-[11px] text-slate-500 truncate">Phát triển hành vi học sinh</div>
            </div>
          )}
        </button>
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="hidden lg:flex p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          aria-label="Thu gọn thanh điều hướng"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Quick Entry CTA inside sidebar */}
      {canQuickEntry && (
        <div className="p-3 border-b border-slate-100">
          <button
            type="button"
            onClick={() => {
              setQuickEntryOpen(true);
              onItemClick?.();
            }}
            className="w-full flex items-center justify-center gap-2 bg-[#3B82F6] hover:bg-blue-600 text-white font-semibold text-sm py-2.5 px-3 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            {!collapsed && <span className="truncate">Ghi nhận nhanh</span>}
          </button>
        </div>
      )}

      {/* Navigation groups */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {navGroups.map((group) => (
          <div key={group.title}>
            {!collapsed && (
              <div className="px-2.5 mb-1.5 text-[11px] font-semibold text-slate-400">
                {group.title}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const isActive =
                  currentPage === item.id ||
                  (item.id === 'students' && currentPage === 'student-profile') ||
                  (item.id === 'classes' && currentPage === 'class-detail');
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={collapsed ? item.label : undefined}
                    onClick={() => {
                      navigate(item.id);
                      onItemClick?.();
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#EAF2FF] text-[#172B4D] font-semibold'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-[#172B4D]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className={isActive ? 'text-[#3B82F6]' : 'text-slate-400'}>
                        {item.icon}
                      </span>
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!collapsed && item.badge !== undefined && item.badge > 0 && (
                      <span className="text-[11px] font-bold tabular-nums text-[#3B82F6] bg-white border border-blue-100 px-1.5 py-0.5 rounded-md">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Data Source info */}
      {!collapsed && (
        <div className="p-3 border-t border-slate-100 text-xs text-slate-500 space-y-2">
          <div className="flex items-center justify-between">
            <span>Nguồn dữ liệu</span>
            <span className={`font-semibold ${isFirestoreSynced ? 'text-[#16A34A]' : 'text-amber-700'}`}>
              {isFirestoreSynced ? 'Firestore Live' : 'Dữ liệu Demo'}
            </span>
          </div>
          {activeUser?.isFirebaseAuth && role === 'ADMIN' && !isFirestoreSynced && (
            <button
              type="button"
              onClick={seedDemoDataToFirestore}
              className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md border border-slate-200 text-[#172B4D] hover:bg-slate-50 font-medium cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              Đồng bộ mẫu lên Firestore
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F8FC] flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-white border-r border-slate-200/90 fixed inset-y-0 left-0 z-30 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[260px]'
        }`}
      >
        {renderNavContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/45" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white h-full shadow-2xl flex flex-col">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-3 p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              aria-label="Đóng menu"
            >
              <X className="w-5 h-5" />
            </button>
            {renderNavContent(() => setMobileMenuOpen(false))}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          collapsed ? 'lg:pl-[72px]' : 'lg:pl-[260px]'
        }`}
      >
        {/* Top Header */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-slate-200/90 px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-slate-400 truncate">
                <span>{pageMeta.group}</span>
                <span aria-hidden="true">/</span>
                <span className="text-[#172B4D] font-semibold truncate">{pageMeta.title}</span>
              </div>
            </div>
          </div>

          {/* Search & Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden md:flex items-center relative w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && globalSearch.trim()) {
                    navigate(role === 'PARENT' ? 'parent-portal' : 'students');
                  }
                }}
                placeholder="Tìm học sinh, lớp, mã lỗi..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            {/* Role Preview Switcher (for Demo mode or Admin evaluation) */}
            {(activeUser?.isDemoSession || activeUser?.role === 'ADMIN') && (
              <div className="hidden xl:flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs">
                {(['ADMIN', 'GVCN', 'GVBM', 'PARENT'] as UserRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => switchPreviewRole(r)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      role === r ? 'bg-white text-[#172B4D] shadow-sm font-semibold' : 'text-slate-600 hover:text-[#172B4D]'
                    }`}
                  >
                    {r === 'ADMIN' ? 'Admin' : r === 'GVCN' ? 'GVCN' : r === 'GVBM' ? 'GVBM' : 'Phụ huynh'}
                  </button>
                ))}
              </div>
            )}

            {/* Notifications popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setAccountOpen(false);
                }}
                className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                aria-label="Thông báo"
              >
                <Bell className="w-5 h-5" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-bold text-[#172B4D]">Thông báo gần đây</span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('notifications');
                      }}
                      className="text-xs font-semibold text-[#3B82F6] hover:underline cursor-pointer"
                    >
                      Xem tất cả
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {visibleNotifications.slice(0, 5).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id);
                          setNotifOpen(false);
                          navigate('notifications');
                        }}
                        className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors cursor-pointer ${
                          n.status !== 'READ' ? 'bg-[#EAF2FF]/40' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-[#172B4D] line-clamp-1">{n.title}</p>
                          {n.status === 'READ' && <CheckCircle2 className="w-3.5 h-3.5 text-slate-300 shrink-0 mt-0.5" />}
                        </div>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">{n.body}</p>
                      </button>
                    ))}
                    {visibleNotifications.length === 0 && (
                      <p className="px-4 py-6 text-center text-xs text-slate-500">Chưa có thông báo nào.</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Account dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setAccountOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 pl-1.5 pr-2 py-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <Avatar name={activeUser?.displayName || 'User'} size="sm" />
                <div className="hidden sm:block text-left">
                  <div className="text-xs font-semibold text-[#172B4D] leading-tight max-w-[130px] truncate">
                    {activeUser?.displayName}
                  </div>
                  <div className="text-[11px] text-slate-500 leading-tight">{ROLE_LABELS[role]}</div>
                </div>
              </button>

              {accountOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-xl shadow-xl z-40 p-2">
                  <div className="px-3 py-2 border-b border-slate-100">
                    <p className="text-xs font-bold text-[#172B4D] truncate">{activeUser?.displayName}</p>
                    <p className="text-[11px] text-slate-500 truncate">{activeUser?.email}</p>
                    <p className="text-[11px] text-[#3B82F6] font-medium mt-1">
                      {ROLE_LABELS[role]} · {activeUser?.isDemoSession ? 'Chế độ Demo' : 'Tài khoản thực'}
                    </p>
                  </div>
                  <div className="py-1.5 border-b border-slate-100 xl:hidden">
                    <p className="px-3 py-1 text-[11px] font-semibold text-slate-400">Chuyển vai trò trải nghiệm</p>
                    <div className="grid grid-cols-2 gap-1 px-2">
                      {(['ADMIN', 'GVCN', 'GVBM', 'PARENT'] as UserRole[]).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => {
                            switchPreviewRole(r);
                            setAccountOpen(false);
                          }}
                          className={`px-2 py-1.5 rounded text-xs font-medium text-left cursor-pointer ${
                            role === r ? 'bg-[#EAF2FF] text-[#172B4D] font-semibold' : 'text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {ROLE_LABELS[r]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      signOutAll();
                    }}
                    className="w-full mt-1 flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Đăng xuất
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Demo Mode Transparency Strip */}
        {activeUser?.isDemoSession && (
          <div className="bg-[#EAF2FF] border-b border-blue-200/70 px-4 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#172B4D]">
            <span>
              <strong>Chế độ Dữ liệu mẫu (Demo)</strong> — Bạn đang xem giao diện với vai trò{' '}
              <strong>{ROLE_LABELS[role]}</strong>. Dữ liệu demo được đánh dấu rõ để phân biệt với dữ liệu trường học thực.
            </span>
            <Button size="sm" variant="secondary" onClick={signOutAll}>
              Đăng nhập tài khoản Google
            </Button>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 pb-20 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Compact Mobile Bottom Bar (<= 56px tall to respect <=15% sticky cap) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white border-t border-slate-200 flex items-center justify-around px-2 no-print">
        <button
          type="button"
          onClick={() => navigate(role === 'PARENT' ? 'parent-portal' : 'dashboard')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium px-2 py-1 ${
            currentPage === 'dashboard' || currentPage === 'parent-portal' ? 'text-[#3B82F6]' : 'text-slate-500'
          }`}
        >
          <LayoutDashboard className="w-4 h-4" />
          <span>Tổng quan</span>
        </button>

        {role !== 'PARENT' && (
          <button
            type="button"
            onClick={() => navigate('violations')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium px-2 py-1 ${
              currentPage === 'violations' ? 'text-[#3B82F6]' : 'text-slate-500'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Sự việc</span>
          </button>
        )}

        {canQuickEntry && (
          <button
            type="button"
            onClick={() => setQuickEntryOpen(true)}
            className="flex items-center gap-1.5 bg-[#3B82F6] text-white text-xs font-semibold px-3.5 py-2 rounded-lg shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Ghi nhận</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => navigate(role === 'PARENT' ? 'interventions' : 'students')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium px-2 py-1 ${
            currentPage === 'students' || currentPage === 'interventions' ? 'text-[#3B82F6]' : 'text-slate-500'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          <span>{role === 'PARENT' ? 'Hỗ trợ' : 'Học sinh'}</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('notifications')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium px-2 py-1 ${
            currentPage === 'notifications' ? 'text-[#3B82F6]' : 'text-slate-500'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>Thông báo</span>
        </button>
      </nav>
    </div>
  );
};
