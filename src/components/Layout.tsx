import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Database,
  GraduationCap,
  Home,
  Layers,
  LogOut,
  Menu,
  PenSquare,
  Plus,
  Repeat2,
  Search,
  Settings,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PageRoute, UserRole } from '../types';
import { Avatar, Button } from './ui/Primitives';
import { EduBehaviorLogoMark } from './SchoolIllustration';

interface NavSubItem {
  id: PageRoute;
  label: string;
  roles: UserRole[];
  badge?: number;
}

interface SidebarEntry {
  key: string;
  label: string;
  icon: React.ReactNode;
  route?: PageRoute;
  action?: 'QUICK_ENTRY';
  roles: UserRole[];
  badge?: number;
  children?: NavSubItem[];
}

const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Quản trị',
  BGH: 'BGH',
  GVCN: 'GVCN',
  GVBM: 'GVBM',
  PARENT: 'PHHS',
};

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeUser,
    switchTeacherWorkspace,
    openWorkspaceChooser,
    isFirestoreSynced,
    currentPage,
    navigate,
    setQuickEntryOpen,
    globalSearch,
    setGlobalSearch,
    visibleStudents,
    visibleClasses,
    violationCodes,
    visibleAlerts,
    visibleNotifications,
    unreadNotificationsCount,
    markNotificationRead,
    signOutAll,
    seedDemoDataToFirestore,
  } = useApp();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const role = activeUser?.role ?? 'ADMIN';
  const canSwitchTeacherMode = Boolean(
    activeUser?.teacherRoles && activeUser.teacherRoles.length > 1,
  );
  const openAlertCount = visibleAlerts.filter((a) => a.status !== 'RESOLVED').length;

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return { students: [], classes: [], codes: [] };
    return {
      students: visibleStudents
        .filter(
          (s) =>
            s.fullName.toLowerCase().includes(q) ||
            s.studentCode.toLowerCase().includes(q) ||
            s.className.toLowerCase().includes(q),
        )
        .slice(0, 4),
      classes: visibleClasses
        .filter((c) => c.code.toLowerCase().includes(q) || c.grade.toLowerCase().includes(q))
        .slice(0, 3),
      codes: violationCodes
        .filter(
          (vc) =>
            vc.code.toLowerCase().includes(q) ||
            vc.nameVi.toLowerCase().includes(q) ||
            vc.groupName.toLowerCase().includes(q),
        )
        .slice(0, 3),
    };
  }, [globalSearch, visibleStudents, visibleClasses, violationCodes]);

  const hasSearchResults =
    searchResults.students.length > 0 ||
    searchResults.classes.length > 0 ||
    searchResults.codes.length > 0;

  const sidebarEntries = useMemo<SidebarEntry[]>(() => {
    const all: SidebarEntry[] = [
      {
        key: 'dashboard',
        label: role === 'GVCN' ? 'Lớp chủ nhiệm' : 'Tổng quan',
        icon: <Home className="w-[17px] h-[17px]" />,
        route: role === 'PARENT' ? 'parent-portal' : 'dashboard',
        roles: ['ADMIN', 'BGH', 'GVCN', 'GVBM', 'PARENT'],
      },
      {
        key: 'quick-entry',
        label: 'Ghi nhận lỗi',
        icon: <PenSquare className="w-[17px] h-[17px]" />,
        action: 'QUICK_ENTRY',
        roles: ['ADMIN', 'GVCN', 'GVBM'],
      },
      {
        key: 'violations',
        label: 'Lịch sử lỗi',
        icon: <ClipboardCheck className="w-[17px] h-[17px]" />,
        route: 'violations',
        roles: ['ADMIN', 'BGH', 'GVCN', 'GVBM'],
      },
      {
        key: 'students-group',
        label: 'Học sinh & Điểm',
        icon: <Users className="w-[17px] h-[17px]" />,
        route: 'students',
        roles: ['ADMIN', 'BGH', 'GVCN', 'GVBM'],
        children: [
          { id: 'students', label: 'Học sinh', roles: ['ADMIN', 'BGH', 'GVCN', 'GVBM'] },
          { id: 'scores', label: 'Điểm tháng', roles: ['ADMIN', 'BGH', 'GVCN'] },
          { id: 'alerts', label: 'Cảnh báo', roles: ['ADMIN', 'BGH', 'GVCN'], badge: openAlertCount },
        ],
      },
      {
        key: 'classes',
        label: 'Lớp học',
        icon: <Building2 className="w-[17px] h-[17px]" />,
        route: 'classes',
        roles: ['ADMIN', 'BGH', 'GVCN', 'GVBM'],
      },
      {
        key: 'notifications',
        label: 'Thông báo',
        icon: <Bell className="w-[17px] h-[17px]" />,
        route: 'notifications',
        roles: ['ADMIN', 'BGH', 'GVCN', 'GVBM', 'PARENT'],
        badge: unreadNotificationsCount,
      },
      {
        key: 'reports',
        label: 'Báo cáo',
        icon: <BarChart3 className="w-[17px] h-[17px]" />,
        route: 'reports',
        roles: ['ADMIN', 'BGH', 'GVCN'],
      },
      {
        key: 'violation-codes',
        label: 'Mã lỗi',
        icon: <Layers className="w-[17px] h-[17px]" />,
        route: 'violation-codes',
        roles: ['ADMIN', 'BGH', 'GVCN', 'GVBM'],
      },
      {
        key: 'admin-group',
        label: 'Quản trị',
        icon: <Settings className="w-[17px] h-[17px]" />,
        route: 'users',
        roles: ['ADMIN'],
        children: [
          { id: 'users', label: 'Tài khoản', roles: ['ADMIN'] },
          { id: 'teachers', label: 'Giáo viên', roles: ['ADMIN'] },
          { id: 'school-years', label: 'Năm học', roles: ['ADMIN'] },
          { id: 'settings', label: 'Cấu hình', roles: ['ADMIN'] },
          { id: 'audit-logs', label: 'Nhật ký', roles: ['ADMIN'] },
        ],
      },
    ];

    return all
      .filter((entry) => entry.roles.includes(role))
      .map((entry) =>
        entry.children
          ? { ...entry, children: entry.children.filter((c) => c.roles.includes(role)) }
          : entry,
      );
  }, [role, openAlertCount, unreadNotificationsCount]);

  const canQuickEntry = role === 'ADMIN' || role === 'GVCN' || role === 'GVBM';

  const isEntryActive = (entry: SidebarEntry): boolean => {
    if (entry.route === currentPage) return true;
    if (entry.key === 'students-group' && currentPage === 'student-profile') return true;
    if (entry.key === 'classes' && currentPage === 'class-detail') return true;
    if (entry.children?.some((c) => c.id === currentPage)) return true;
    return false;
  };

  const renderSidebarContent = (onItemClick?: () => void) => (
    <div className="flex flex-col h-full bg-[#0F172A] text-white select-none border-r border-slate-800/80">
      {/* Brand */}
      <div className="h-[60px] px-4 flex items-center justify-between border-b border-white/[0.06] shrink-0">
        <button
          type="button"
          onClick={() => {
            navigate(role === 'PARENT' ? 'parent-portal' : 'dashboard');
            onItemClick?.();
          }}
          className="flex items-center gap-2.5 text-left cursor-pointer min-w-0"
        >
          <EduBehaviorLogoMark size="sm" />
          {!collapsed && (
            <span className="text-[15px] font-bold text-white tracking-tight truncate font-display">
              EduBehavior 360
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
          aria-label="Thu gọn thanh điều hướng"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Dual-Role Teacher Switcher */}
      {canSwitchTeacherMode && (
        <div className="px-3 pt-3 pb-1 shrink-0">
          {!collapsed ? (
            <div className="p-1 rounded-lg bg-white/[0.06] grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => {
                  if (role !== 'GVCN') switchTeacherWorkspace('GVCN');
                  onItemClick?.();
                }}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  role === 'GVCN'
                    ? 'bg-white text-[#0F172A]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                GVCN
              </button>
              <button
                type="button"
                onClick={() => {
                  if (role !== 'GVBM') switchTeacherWorkspace('GVBM');
                  onItemClick?.();
                }}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  role === 'GVBM'
                    ? 'bg-[#16A34A] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                GVBM
              </button>
            </div>
          ) : (
            <button
              type="button"
              title={`Chuyển sang ${role === 'GVCN' ? 'GVBM' : 'GVCN'}`}
              onClick={() => switchTeacherWorkspace(role === 'GVCN' ? 'GVBM' : 'GVCN')}
              className="w-full py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold cursor-pointer"
            >
              <Repeat2 className="w-3.5 h-3.5" />
              <span>{role}</span>
            </button>
          )}
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto sidebar-scroll px-2.5 py-3 space-y-0.5">
        {sidebarEntries.map((entry) => {
          const active = isEntryActive(entry);
          const hasChildren = Boolean(entry.children && entry.children.length > 0 && !collapsed);
          const expanded = openGroups[entry.key] ?? (hasChildren && active && entry.key !== 'dashboard');

          return (
            <div key={entry.key}>
              <button
                type="button"
                title={collapsed ? entry.label : undefined}
                onClick={() => {
                  if (entry.action === 'QUICK_ENTRY') {
                    setQuickEntryOpen(true);
                    onItemClick?.();
                    return;
                  }
                  if (hasChildren) {
                    setOpenGroups((prev) => ({ ...prev, [entry.key]: !expanded }));
                    if (entry.route && !active) {
                      navigate(entry.route);
                    }
                    return;
                  }
                  if (entry.route) {
                    navigate(entry.route);
                    onItemClick?.();
                  }
                }}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                  active && !hasChildren
                    ? 'bg-[#2563EB] text-white font-semibold'
                    : active && hasChildren
                      ? 'bg-white/[0.09] text-white font-semibold'
                      : 'text-slate-300 hover:bg-white/[0.06] hover:text-white font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={active ? 'text-white' : 'text-slate-400'}>{entry.icon}</span>
                  {!collapsed && <span className="truncate">{entry.label}</span>}
                </span>

                {!collapsed && (
                  <span className="flex items-center gap-1.5 shrink-0">
                    {entry.badge !== undefined && entry.badge > 0 && (
                      <span className="text-[11px] font-bold text-red-400 tabular-nums">
                        {entry.badge}
                      </span>
                    )}
                    {hasChildren && (
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
                          expanded ? 'rotate-180' : ''
                        }`}
                      />
                    )}
                  </span>
                )}
              </button>

              {hasChildren && expanded && (
                <div className="mt-0.5 ml-4 pl-2.5 border-l border-white/10 space-y-0.5">
                  {entry.children!.map((sub) => {
                    const subActive =
                      currentPage === sub.id ||
                      (sub.id === 'students' && currentPage === 'student-profile');
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          navigate(sub.id);
                          onItemClick?.();
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-[12.5px] transition-colors cursor-pointer ${
                          subActive
                            ? 'bg-[#2563EB] text-white font-semibold'
                            : 'text-slate-400 hover:text-white hover:bg-white/[0.05] font-medium'
                        }`}
                      >
                        <span className="truncate">{sub.label}</span>
                        {sub.badge !== undefined && sub.badge > 0 && (
                          <span className="text-[11px] font-bold tabular-nums text-amber-300">
                            {sub.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {!collapsed && activeUser?.isFirebaseAuth && role === 'ADMIN' && !isFirestoreSynced && (
          <div className="pt-3 px-1">
            <button
              type="button"
              onClick={seedDemoDataToFirestore}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-slate-200 text-xs font-medium transition-colors cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              Đồng bộ Firestore
            </button>
          </div>
        )}
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 transition-all duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[236px]'
        }`}
      >
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[82vw] h-full shadow-2xl flex flex-col">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-3.5 right-3 z-20 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              aria-label="Đóng menu"
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebarContent(() => setMobileMenuOpen(false))}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          collapsed ? 'lg:pl-[68px]' : 'lg:pl-[236px]'
        }`}
      >
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-[60px] bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-md min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
              aria-label="Mở menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div ref={searchBoxRef} className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={globalSearch}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  setSearchFocused(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && globalSearch.trim()) {
                    setSearchFocused(false);
                    navigate(role === 'PARENT' ? 'parent-portal' : 'students');
                  }
                  if (e.key === 'Escape') setSearchFocused(false);
                }}
                placeholder="Tìm học sinh, lớp, mã lỗi..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-[#0F172A] placeholder:text-slate-400 focus:bg-white focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-colors"
              />

              {searchFocused && globalSearch.trim().length > 0 && (
                <div className="absolute left-0 mt-1.5 w-full sm:w-96 bg-white border border-slate-200 rounded-xl shadow-lg z-40 overflow-hidden animate-eb-fade">
                  {!hasSearchResults ? (
                    <div className="px-4 py-4 text-center text-xs text-slate-500">
                      Không có kết quả cho &ldquo;{globalSearch}&rdquo;
                    </div>
                  ) : (
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {searchResults.students.length > 0 && (
                        <div className="p-1.5">
                          <p className="px-2.5 py-1 text-[11px] font-semibold text-slate-400">Học sinh</p>
                          {searchResults.students.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                setSearchFocused(false);
                                navigate('student-profile', { studentId: s.id });
                              }}
                              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-slate-50 text-left transition-colors cursor-pointer"
                            >
                              <Avatar name={s.fullName} size="sm" />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#0F172A] truncate">
                                  {s.fullName}
                                </div>
                                <div className="text-[11px] text-slate-500 tabular-nums">
                                  {s.studentCode} · Lớp {s.className}
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.classes.length > 0 && (
                        <div className="p-1.5">
                          <p className="px-2.5 py-1 text-[11px] font-semibold text-slate-400">Lớp học</p>
                          {searchResults.classes.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setSearchFocused(false);
                                navigate('class-detail', { classId: c.id });
                              }}
                              className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-slate-50 text-left transition-colors cursor-pointer"
                            >
                              <span className="text-xs font-semibold text-[#0F172A]">Lớp {c.code}</span>
                              <span className="text-[11px] text-slate-500">
                                {c.educationLevel} · {c.grade}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.codes.length > 0 && (
                        <div className="p-1.5">
                          <p className="px-2.5 py-1 text-[11px] font-semibold text-slate-400">Mã lỗi</p>
                          {searchResults.codes.map((vc) => (
                            <button
                              key={vc.id}
                              type="button"
                              onClick={() => {
                                setSearchFocused(false);
                                navigate('violation-codes');
                              }}
                              className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-50 text-left transition-colors cursor-pointer"
                            >
                              <div className="text-xs font-mono font-bold text-[#2563EB]">
                                {vc.code} (-{vc.points}đ)
                              </div>
                              <div className="text-xs text-[#0F172A] truncate">{vc.nameVi}</div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canQuickEntry && (
              <Button
                size="sm"
                variant="brand"
                className="hidden sm:inline-flex"
                onClick={() => setQuickEntryOpen(true)}
              >
                <Plus className="w-4 h-4" />
                Ghi lỗi
              </Button>
            )}

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setAccountOpen(false);
                }}
                className="relative w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Thông báo"
              >
                <Bell className="w-[18px] h-[18px]" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-1.5 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-lg z-40 overflow-hidden animate-eb-fade">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F172A]">
                      Thông báo ({unreadNotificationsCount})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('notifications');
                      }}
                      className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                    >
                      Xem tất cả
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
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
                          n.status !== 'READ' ? 'bg-blue-50/40' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-[#0F172A] line-clamp-1">{n.title}</p>
                          {n.status === 'READ' && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-slate-300 shrink-0 mt-0.5" />
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{n.body}</p>
                      </button>
                    ))}
                    {visibleNotifications.length === 0 && (
                      <p className="px-4 py-6 text-center text-xs text-slate-400">
                        Chưa có thông báo.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="h-5 w-px bg-slate-200 hidden sm:block" />

            {/* Profile */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setAccountOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <Avatar name={activeUser?.displayName || 'User'} size="sm" />
                <div className="hidden sm:block text-left">
                  <div className="text-xs font-semibold text-[#0F172A] leading-tight max-w-[130px] truncate">
                    {activeUser?.displayName}
                  </div>
                  <div className="text-[11px] text-slate-500 leading-tight">
                    {ROLE_LABELS[role]}
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
              </button>

              {accountOpen && (
                <div className="absolute right-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-xl shadow-lg z-40 p-1.5 animate-eb-fade">
                  <div className="px-3 py-2 border-b border-slate-100">
                    <p className="text-xs font-semibold text-[#0F172A] truncate">
                      {activeUser?.displayName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {activeUser?.username || activeUser?.email} · {ROLE_LABELS[role]}
                    </p>
                  </div>
                  {canSwitchTeacherMode && (
                    <div className="py-1 border-b border-slate-100 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOpen(false);
                          switchTeacherWorkspace(role === 'GVCN' ? 'GVBM' : 'GVCN');
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#0F172A] hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <Repeat2 className="w-3.5 h-3.5 text-[#2563EB]" />
                        Chuyển sang {role === 'GVCN' ? 'GVBM' : 'GVCN'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOpen(false);
                          openWorkspaceChooser();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5 text-slate-400" />
                        Chọn phân hệ
                      </button>
                    </div>
                  )}
                  {role !== 'PARENT' && (
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        navigate('ai-assistant');
                      }}
                      className="w-full mt-0.5 flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
                      Trợ lý soạn thông báo
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      signOutAll();
                    }}
                    className="w-full mt-0.5 flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-[#DC2626] hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Đăng xuất
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-7 max-w-[1440px] w-full mx-auto pb-20 lg:pb-8 animate-eb-fade">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white border-t border-slate-200 flex items-center justify-around px-2 no-print">
        <button
          type="button"
          onClick={() => navigate(role === 'PARENT' ? 'parent-portal' : 'dashboard')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold px-2.5 min-h-[44px] ${
            currentPage === 'dashboard' || currentPage === 'parent-portal'
              ? 'text-[#2563EB]'
              : 'text-slate-500'
          }`}
        >
          <Home className="w-[18px] h-[18px]" />
          <span>Tổng quan</span>
        </button>

        {role !== 'PARENT' && (
          <button
            type="button"
            onClick={() => navigate('violations')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold px-2.5 min-h-[44px] ${
              currentPage === 'violations' ? 'text-[#2563EB]' : 'text-slate-500'
            }`}
          >
            <Activity className="w-[18px] h-[18px]" />
            <span>Vi phạm</span>
          </button>
        )}

        {canQuickEntry && (
          <button
            type="button"
            onClick={() => setQuickEntryOpen(true)}
            className="flex items-center gap-1 bg-[#2563EB] active:scale-95 text-white text-xs font-semibold px-3.5 h-9 rounded-lg transition-transform"
          >
            <Plus className="w-4 h-4" />
            <span>Ghi lỗi</span>
          </button>
        )}

        {role !== 'PARENT' && (
          <button
            type="button"
            onClick={() => navigate('students')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold px-2.5 min-h-[44px] ${
              currentPage === 'students' || currentPage === 'student-profile'
                ? 'text-[#2563EB]'
                : 'text-slate-500'
            }`}
          >
            <GraduationCap className="w-[18px] h-[18px]" />
            <span>Học sinh</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => navigate('notifications')}
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold px-2.5 min-h-[44px] ${
            currentPage === 'notifications' ? 'text-[#2563EB]' : 'text-slate-500'
          }`}
        >
          <Bell className="w-[18px] h-[18px]" />
          {unreadNotificationsCount > 0 && (
            <span className="absolute top-1.5 right-2 min-w-[14px] h-3.5 px-1 rounded-full bg-[#DC2626] text-white text-[9px] font-bold flex items-center justify-center">
              {unreadNotificationsCount}
            </span>
          )}
          <span>Thông báo</span>
        </button>
      </nav>
    </div>
  );
};
