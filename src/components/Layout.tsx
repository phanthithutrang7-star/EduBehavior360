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
  HelpCircle,
  Home,
  Layers,
  LogOut,
  Menu,
  PenSquare,
  Plus,
  Repeat2,
  Search,
  Settings,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PageRoute, UserRole } from '../types';
import { Avatar, Button } from './ui/Primitives';
import { EduBehaviorLogoMark, SidebarSchoolIllustration } from './SchoolIllustration';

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
  ADMIN: 'Quản trị hệ thống',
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

  // Minimalist, fast navigation tailored to the 5 roles (ZERO positive behavior items!)
  const sidebarEntries = useMemo<SidebarEntry[]>(() => {
    const all: SidebarEntry[] = [
      {
        key: 'dashboard',
        label: role === 'GVCN' ? 'Lớp chủ nhiệm' : role === 'BGH' ? 'Dashboard BGH' : 'Tổng quan',
        icon: <Home className="w-[18px] h-[18px]" />,
        route: role === 'PARENT' ? 'parent-portal' : 'dashboard',
        roles: ['ADMIN', 'BGH', 'GVCN', 'GVBM', 'PARENT'],
      },
      {
        key: 'quick-entry',
        label: 'Ghi nhận vi phạm',
        icon: <PenSquare className="w-[18px] h-[18px]" />,
        action: 'QUICK_ENTRY',
        roles: ['ADMIN', 'GVCN', 'GVBM'],
      },
      {
        key: 'violations',
        label: 'Lịch sử vi phạm',
        icon: <ClipboardCheck className="w-[18px] h-[18px]" />,
        route: 'violations',
        roles: ['ADMIN', 'BGH', 'GVCN', 'GVBM'],
      },
      {
        key: 'students-group',
        label: 'Học sinh & Điểm',
        icon: <Users className="w-[18px] h-[18px]" />,
        route: 'students',
        roles: ['ADMIN', 'BGH', 'GVCN', 'GVBM'],
        children: [
          { id: 'students', label: 'Danh sách học sinh', roles: ['ADMIN', 'BGH', 'GVCN', 'GVBM'] },
          { id: 'scores', label: 'Điểm văn minh tháng', roles: ['ADMIN', 'BGH', 'GVCN'] },
          { id: 'alerts', label: 'Cảnh báo vi phạm', roles: ['ADMIN', 'BGH', 'GVCN'], badge: openAlertCount },
        ],
      },
      {
        key: 'classes',
        label: 'Lớp học (THCS/THPT)',
        icon: <Building2 className="w-[18px] h-[18px]" />,
        route: 'classes',
        roles: ['ADMIN', 'BGH', 'GVCN', 'GVBM'],
      },
      {
        key: 'notifications',
        label: 'Thông báo',
        icon: <Bell className="w-[18px] h-[18px]" />,
        route: 'notifications',
        roles: ['ADMIN', 'BGH', 'GVCN', 'GVBM', 'PARENT'],
        badge: unreadNotificationsCount,
      },
      {
        key: 'reports',
        label: 'Báo cáo & Xuất Excel',
        icon: <BarChart3 className="w-[18px] h-[18px]" />,
        route: 'reports',
        roles: ['ADMIN', 'BGH', 'GVCN'],
      },
      {
        key: 'violation-codes',
        label: 'Danh mục mã lỗi',
        icon: <Layers className="w-[18px] h-[18px]" />,
        route: 'violation-codes',
        roles: ['ADMIN', 'BGH', 'GVCN', 'GVBM'],
      },
      {
        key: 'admin-group',
        label: 'Quản trị hệ thống',
        icon: <Settings className="w-[18px] h-[18px]" />,
        route: 'users',
        roles: ['ADMIN'],
        children: [
          { id: 'users', label: 'Tài khoản & Cấp lại MK', roles: ['ADMIN'] },
          { id: 'teachers', label: 'Phân công GVCN / GVBM', roles: ['ADMIN'] },
          { id: 'school-years', label: 'Năm học & Học kỳ', roles: ['ADMIN'] },
          { id: 'settings', label: 'Mẫu thông báo & Quy tắc', roles: ['ADMIN'] },
          { id: 'audit-logs', label: 'Lịch sử chỉnh sửa (Audit)', roles: ['ADMIN'] },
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

  const renderNavySidebarContent = (onItemClick?: () => void) => (
    <div className="relative flex flex-col h-full bg-gradient-to-b from-[#0E244D] via-[#132E62] to-[#1A428A] text-white select-none overflow-hidden">
      {/* Brand Lockup */}
      <div className="h-[70px] px-4 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => {
            navigate(role === 'PARENT' ? 'parent-portal' : 'dashboard');
            onItemClick?.();
          }}
          className="flex items-center gap-2.5 text-left cursor-pointer min-w-0"
        >
          <EduBehaviorLogoMark size={collapsed ? 'sm' : 'md'} />
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-[17px] font-extrabold text-white tracking-tight truncate font-display leading-tight">
                EduBehavior 360
              </div>
              <div className="text-[11px] text-blue-200/80 truncate mt-0.5">
                Quản lý điểm văn minh
              </div>
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="hidden lg:flex p-1.5 rounded-lg text-blue-200/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          aria-label="Thu gọn thanh điều hướng"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Dual-Role Teacher Workspace Switcher inside Navy Sidebar */}
      {canSwitchTeacherMode && (
        <div className="px-3 pb-2 shrink-0">
          {!collapsed ? (
            <div className="p-1 rounded-xl bg-white/10 border border-white/12 grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => {
                  if (role !== 'GVCN') switchTeacherWorkspace('GVCN');
                  onItemClick?.();
                }}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  role === 'GVCN'
                    ? 'bg-white text-[#0E244D] shadow-xs'
                    : 'text-blue-100/80 hover:text-white hover:bg-white/10'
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
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  role === 'GVBM'
                    ? 'bg-[#22C55E] text-white shadow-xs'
                    : 'text-blue-100/80 hover:text-white hover:bg-white/10'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                GVBM
              </button>
            </div>
          ) : (
            <button
              type="button"
              title={`Đang ở chế độ ${role} — Bấm để chuyển sang ${role === 'GVCN' ? 'GVBM' : 'GVCN'}`}
              onClick={() => switchTeacherWorkspace(role === 'GVCN' ? 'GVBM' : 'GVCN')}
              className="w-full py-2 rounded-xl bg-white/12 hover:bg-white/20 text-white flex flex-col items-center justify-center gap-0.5 text-[10px] font-extrabold cursor-pointer"
            >
              <Repeat2 className="w-4 h-4" />
              <span>{role}</span>
            </button>
          )}
        </div>
      )}

      {/* Navigation Items */}
      <nav className="relative z-10 flex-1 overflow-y-auto sidebar-scroll px-3 py-1.5 space-y-1">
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
                className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all duration-150 cursor-pointer ${
                  active && !hasChildren
                    ? 'bg-gradient-to-r from-[#2563EB] to-[#3B82F6] text-white font-bold shadow-[0_4px_14px_rgba(37,99,235,0.42)]'
                    : active && hasChildren
                      ? 'bg-white/12 text-white font-bold'
                      : 'text-blue-100/85 hover:bg-white/[0.08] hover:text-white font-medium'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className={active ? 'text-white' : 'text-blue-200/80'}>{entry.icon}</span>
                  {!collapsed && <span className="truncate">{entry.label}</span>}
                </span>

                {!collapsed && (
                  <span className="flex items-center gap-1.5 shrink-0">
                    {entry.badge !== undefined && entry.badge > 0 && (
                      <span className="min-w-[22px] h-5 px-1.5 rounded-full bg-[#EF4444] text-white text-[11px] font-bold flex items-center justify-center tabular-nums shadow-xs">
                        {entry.badge}
                      </span>
                    )}
                    {hasChildren && (
                      <ChevronDown
                        className={`w-4 h-4 text-blue-200/70 transition-transform duration-150 ${
                          expanded ? 'rotate-180' : ''
                        }`}
                      />
                    )}
                  </span>
                )}
              </button>

              {hasChildren && expanded && (
                <div className="mt-1 ml-4 pl-3 border-l border-white/15 space-y-0.5">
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
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[12.5px] transition-colors cursor-pointer ${
                          subActive
                            ? 'bg-[#3B82F6] text-white font-semibold'
                            : 'text-blue-100/75 hover:text-white hover:bg-white/[0.07] font-medium'
                        }`}
                      >
                        <span className="truncate">{sub.label}</span>
                        {sub.badge !== undefined && sub.badge > 0 && (
                          <span className="text-[10.5px] font-bold tabular-nums px-1.5 py-0.5 rounded-full bg-white/15 text-white">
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
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer border border-white/10"
            >
              <Database className="w-3.5 h-3.5" />
              Đồng bộ mẫu lên Firestore
            </button>
          </div>
        )}
      </nav>

      {/* Bottom Friendly Illustrated School Horizon */}
      {!collapsed && (
        <div className="relative shrink-0 mt-auto pointer-events-none select-none">
          <SidebarSchoolIllustration className="w-full h-36 object-cover block" />
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F2F6FC] flex">
      {/* Desktop Navy Sidebar */}
      <aside
        className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 transition-all duration-200 shadow-[4px_0_24px_rgba(14,36,77,0.12)] ${
          collapsed ? 'w-[76px]' : 'w-[258px]'
        }`}
      >
        {renderNavySidebarContent()}
      </aside>

      {/* Mobile Navy Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0E244D]/55 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl flex flex-col">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-3 z-20 p-2 rounded-xl text-blue-100 hover:text-white hover:bg-white/10"
              aria-label="Đóng menu"
            >
              <X className="w-5 h-5" />
            </button>
            {renderNavySidebarContent(() => setMobileMenuOpen(false))}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          collapsed ? 'lg:pl-[76px]' : 'lg:pl-[258px]'
        }`}
      >
        {/* Top White Luminous Header */}
        <header className="sticky top-0 z-20 h-[68px] bg-white/95 backdrop-blur-md border-b border-slate-200/75 px-4 lg:px-7 flex items-center justify-between gap-4 shadow-[0_1px_6px_rgba(15,38,78,0.03)]">
          {/* Left: Mobile Menu + Pill Search Bar */}
          <div className="flex items-center gap-3 flex-1 max-w-xl min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-[#172B4D] hover:bg-slate-100 cursor-pointer shrink-0"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div ref={searchBoxRef} className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                className="w-full pl-11 pr-4 py-2.5 text-sm bg-[#F5F8FD] border border-slate-200/85 rounded-full text-[#172B4D] placeholder:text-slate-400 focus:bg-white focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/15 transition-all"
              />

              {searchFocused && globalSearch.trim().length > 0 && (
                <div className="absolute left-0 mt-2 w-full sm:w-96 bg-white border border-slate-200/90 rounded-2xl shadow-xl shadow-[#0E244D]/12 z-40 overflow-hidden animate-eb-fade">
                  {!hasSearchResults ? (
                    <div className="px-4 py-5 text-center text-xs text-slate-500">
                      Không tìm thấy kết quả cho &ldquo;{globalSearch}&rdquo;
                    </div>
                  ) : (
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {searchResults.students.length > 0 && (
                        <div className="p-2">
                          <p className="px-2.5 py-1 text-[11px] font-semibold text-slate-400">
                            Học sinh
                          </p>
                          {searchResults.students.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                setSearchFocused(false);
                                navigate('student-profile', { studentId: s.id });
                              }}
                              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#EAF2FF]/65 text-left transition-colors cursor-pointer"
                            >
                              <Avatar name={s.fullName} size="sm" />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#172B4D] truncate">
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
                        <div className="p-2">
                          <p className="px-2.5 py-1 text-[11px] font-semibold text-slate-400">
                            Lớp học
                          </p>
                          {searchResults.classes.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setSearchFocused(false);
                                navigate('class-detail', { classId: c.id });
                              }}
                              className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-[#EAF2FF]/65 text-left transition-colors cursor-pointer"
                            >
                              <span className="text-xs font-bold text-[#172B4D]">Lớp {c.code}</span>
                              <span className="text-[11px] text-slate-500">
                                {c.educationLevel} · {c.grade}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.codes.length > 0 && (
                        <div className="p-2">
                          <p className="px-2.5 py-1 text-[11px] font-semibold text-slate-400">
                            Mã lỗi vi phạm
                          </p>
                          {searchResults.codes.map((vc) => (
                            <button
                              key={vc.id}
                              type="button"
                              onClick={() => {
                                setSearchFocused(false);
                                navigate('violation-codes');
                              }}
                              className="w-full px-2.5 py-2 rounded-xl hover:bg-[#EAF2FF]/65 text-left transition-colors cursor-pointer"
                            >
                              <div className="text-xs font-mono font-bold text-[#2563EB]">
                                {vc.code} (-{vc.points}đ)
                              </div>
                              <div className="text-xs text-[#172B4D] truncate">{vc.nameVi}</div>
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

          {/* Right: Workspace Switcher + Quick Entry + Bell + Profile */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {canSwitchTeacherMode && (
              <div
                className="hidden md:inline-flex items-center p-1 rounded-full bg-[#EEF4FD] border border-slate-200/90"
                role="group"
                aria-label="Chuyển đổi phân hệ GVCN và GVBM"
              >
                <button
                  type="button"
                  onClick={() => {
                    if (role !== 'GVCN') switchTeacherWorkspace('GVCN');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    role === 'GVCN'
                      ? 'bg-[#2563EB] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#172B4D]'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  GVCN
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (role !== 'GVBM') switchTeacherWorkspace('GVBM');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    role === 'GVBM'
                      ? 'bg-[#16A34A] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#172B4D]'
                  }`}
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  GVBM
                </button>
              </div>
            )}

            {canQuickEntry && (
              <Button
                size="sm"
                variant="brand"
                className="hidden sm:inline-flex !rounded-full !px-3.5"
                onClick={() => setQuickEntryOpen(true)}
              >
                <Plus className="w-4 h-4" />
                Ghi nhận lỗi
              </Button>
            )}

            {/* Notifications Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setAccountOpen(false);
                }}
                className="relative w-10 h-10 rounded-full flex items-center justify-center text-[#172B4D] hover:bg-[#F2F6FC] transition-colors cursor-pointer"
                aria-label="Thông báo"
              >
                <Bell className="w-5 h-5" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-[#EF4444] ring-2 ring-white" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200/90 rounded-2xl shadow-xl shadow-[#0E244D]/12 z-40 overflow-hidden animate-eb-fade">
                  <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-bold text-[#172B4D]">
                      Thông báo ({unreadNotificationsCount} chưa đọc)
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
                        className={`w-full text-left px-4 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer ${
                          n.status !== 'READ' ? 'bg-[#EAF2FF]/50' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-bold text-[#172B4D] line-clamp-1">{n.title}</p>
                          {n.status === 'READ' && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-slate-300 shrink-0 mt-0.5" />
                          )}
                        </div>
                        <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                          {n.body}
                        </p>
                      </button>
                    ))}
                    {visibleNotifications.length === 0 && (
                      <p className="px-4 py-8 text-center text-xs text-slate-500">
                        Chưa có thông báo nào.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {role !== 'PARENT' && (
              <button
                type="button"
                onClick={() => navigate('ai-assistant')}
                title="Trợ lý AI soạn thông báo & tổng hợp"
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#172B4D] hover:bg-[#F2F6FC] transition-colors cursor-pointer"
                aria-label="Trợ lý AI"
              >
                <HelpCircle className="w-5 h-5" />
              </button>
            )}

            <div className="h-6 w-px bg-slate-200/90 hidden sm:block" />

            {/* User Account Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setAccountOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-full hover:bg-[#F2F6FC] transition-colors cursor-pointer"
              >
                <Avatar name={activeUser?.displayName || 'User'} size="md" />
                <div className="hidden sm:block text-left">
                  <div className="text-[13px] font-bold text-[#172B4D] leading-tight max-w-[145px] truncate">
                    {activeUser?.displayName}
                  </div>
                  <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                    {ROLE_LABELS[role]}
                  </div>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-400 hidden sm:block" />
              </button>

              {accountOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200/90 rounded-2xl shadow-xl shadow-[#0E244D]/12 z-40 p-2 animate-eb-fade">
                  <div className="px-3 py-2.5 border-b border-slate-100">
                    <p className="text-xs font-bold text-[#172B4D] truncate">
                      {activeUser?.displayName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {activeUser?.username ? `TK: ${activeUser.username}` : activeUser?.email}
                    </p>
                    <p className="text-[11px] text-[#2563EB] font-semibold mt-1.5">
                      Phân hệ hiện tại: {ROLE_LABELS[role]}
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
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#172B4D] hover:bg-[#EAF2FF] transition-colors cursor-pointer"
                      >
                        <Repeat2 className="w-4 h-4 text-[#2563EB]" />
                        Chuyển sang {role === 'GVCN' ? 'Giáo viên Bộ môn (GVBM)' : 'Giáo viên Chủ nhiệm (GVCN)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOpen(false);
                          openWorkspaceChooser();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <Layers className="w-4 h-4 text-slate-400" />
                        Màn hình chọn phân hệ GVCN / GVBM
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      signOutAll();
                    }}
                    className="w-full mt-1 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#EF4444] hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Đăng xuất
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-4 py-4 sm:px-6 lg:px-7 lg:py-5 pb-20 lg:pb-8 max-w-[1520px] w-full mx-auto animate-eb-fade">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200/90 flex items-center justify-around px-2 no-print shadow-[0_-2px_12px_rgba(14,36,77,0.06)]">
        <button
          type="button"
          onClick={() => navigate(role === 'PARENT' ? 'parent-portal' : 'dashboard')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold px-2.5 min-h-[44px] ${
            currentPage === 'dashboard' || currentPage === 'parent-portal'
              ? 'text-[#2563EB]'
              : 'text-slate-500'
          }`}
        >
          <Home className="w-[19px] h-[19px]" />
          <span>{role === 'GVCN' ? 'Lớp CN' : 'Tổng quan'}</span>
        </button>

        {role !== 'PARENT' && (
          <button
            type="button"
            onClick={() => navigate('violations')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold px-2.5 min-h-[44px] ${
              currentPage === 'violations' ? 'text-[#2563EB]' : 'text-slate-500'
            }`}
          >
            <Activity className="w-[19px] h-[19px]" />
            <span>Vi phạm</span>
          </button>
        )}

        {canQuickEntry && (
          <button
            type="button"
            onClick={() => setQuickEntryOpen(true)}
            className="flex items-center gap-1.5 bg-gradient-to-r from-[#2563EB] to-[#3B82F6] active:scale-95 text-white text-xs font-bold px-4 h-10 rounded-full shadow-[0_3px_12px_rgba(37,99,235,0.38)] transition-transform"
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
            <GraduationCap className="w-[19px] h-[19px]" />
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
          <Bell className="w-[19px] h-[19px]" />
          {unreadNotificationsCount > 0 && (
            <span className="absolute top-1.5 right-2 min-w-[14px] h-3.5 px-1 rounded-full bg-[#EF4444] text-white text-[9px] font-bold flex items-center justify-center">
              {unreadNotificationsCount}
            </span>
          )}
          <span>Thông báo</span>
        </button>
      </nav>
    </div>
  );
};
