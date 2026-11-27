import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { QuickEntryModal } from './components/QuickEntryModal';
import { ViolationDetailDrawer } from './components/ViolationDetailDrawer';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ViolationsPage } from './pages/ViolationsPage';
import { StudentsPage } from './pages/StudentsPage';
import { StudentProfilePage } from './pages/StudentProfilePage';
import { ClassesPage } from './pages/ClassesPage';
import { ViolationCodesPage } from './pages/ViolationCodesPage';
import { ScoresPage } from './pages/ScoresPage';
import { AlertsPage } from './pages/AlertsPage';
import { InterventionsPage } from './pages/InterventionsPage';
import { PositivePage } from './pages/PositivePage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ReportsPage } from './pages/ReportsPage';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { ParentPortalPage } from './pages/ParentPortalPage';
import { AdminPage } from './pages/AdminPage';

const AppRouter: React.FC = () => {
  const { authReady, activeUser, currentPage } = useApp();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F8FC] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-11 h-11 rounded-xl bg-[#172B4D] text-white font-extrabold text-sm flex items-center justify-center mx-auto">
            EB
          </div>
          <p className="text-sm font-semibold text-[#172B4D]">Đang khởi tạo EduBehavior 360...</p>
        </div>
      </div>
    );
  }

  if (!activeUser) {
    return <LoginPage />;
  }

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return activeUser.role === 'PARENT' ? <ParentPortalPage /> : <DashboardPage />;
      case 'parent-portal':
        return <ParentPortalPage />;
      case 'violations':
        return <ViolationsPage />;
      case 'verification':
        return <ViolationsPage verificationOnly />;
      case 'alerts':
        return <AlertsPage />;
      case 'positive':
        return <PositivePage />;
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
      case 'interventions':
        return <InterventionsPage initialTab="SUPPORT_PLAN" />;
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
      case 'settings':
        return <AdminPage section="settings" />;
      case 'audit-logs':
        return <AdminPage section="audit-logs" />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <Layout>
      {renderPage()}
      <QuickEntryModal />
      <ViolationDetailDrawer />
    </Layout>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}
