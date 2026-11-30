import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { QuickEntryModal } from './components/QuickEntryModal';
import { ViolationDetailDrawer } from './components/ViolationDetailDrawer';
import { FirstLoginPasswordModal } from './components/FirstLoginPasswordModal';
import { TeacherWorkspaceChooser } from './components/TeacherWorkspaceChooser';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { StudentsPage } from './pages/StudentsPage';
import { StudentProfilePage } from './pages/StudentProfilePage';
import { ClassesPage } from './pages/ClassesPage';
import { ViolationCodesPage } from './pages/ViolationCodesPage';
import { ViolationsPage } from './pages/ViolationsPage';
import { ScoresPage } from './pages/ScoresPage';
import { AlertsPage } from './pages/AlertsPage';
import { InterventionsPage } from './pages/InterventionsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ReportsPage } from './pages/ReportsPage';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { AdminPage } from './pages/AdminPage';
import { ParentPortalPage } from './pages/ParentPortalPage';

const AppContent: React.FC = () => {
  const { authReady, activeUser, needsWorkspaceChoice, currentPage } = useApp();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F2F6FC] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#172B4D] mx-auto animate-pulse" />
          <p className="text-sm font-semibold text-[#172B4D]">Đang khởi tạo EduBehavior 360...</p>
        </div>
      </div>
    );
  }

  if (!activeUser) {
    return <LoginPage />;
  }

  if (needsWorkspaceChoice) {
    return (
      <>
        <TeacherWorkspaceChooser />
        <FirstLoginPasswordModal />
      </>
    );
  }

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'violations':
        return <ViolationsPage />;
      case 'verification':
        return <ViolationsPage verificationMode />;
      case 'students':
        return <StudentsPage />;
      case 'student-profile':
        return <StudentProfilePage />;
      case 'classes':
        return <ClassesPage />;
      case 'class-detail':
        return <ClassesPage detailMode />;
      case 'violation-codes':
        return <ViolationCodesPage />;
      case 'scores':
        return <ScoresPage />;
      case 'alerts':
        return <AlertsPage />;
      case 'interventions':
        return <InterventionsPage />;
      case 'commitments':
        return <InterventionsPage initialTab="COMMITMENTS" />;
      case 'notifications':
        return <NotificationsPage />;
      case 'reports':
        return <ReportsPage />;
      case 'ai-assistant':
        return <AiAssistantPage />;
      case 'teachers':
        return <AdminPage section="teachers" />;
      case 'users':
        return <AdminPage section="users" />;
      case 'school-years':
        return <AdminPage section="school-years" />;
      case 'audit-logs':
        return <AdminPage section="audit-logs" />;
      case 'settings':
        return <AdminPage section="settings" />;
      case 'parent-portal':
        return <ParentPortalPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <Layout>
      {renderPage()}
      <QuickEntryModal />
      <ViolationDetailDrawer />
      <FirstLoginPasswordModal />
    </Layout>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </ErrorBoundary>
  );
}
