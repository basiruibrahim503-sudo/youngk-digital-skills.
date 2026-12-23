import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { LoginScreen } from './components/auth/LoginScreen';
import { Sidebar } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { GlobalSearchModal } from './components/layout/GlobalSearchModal';
import { ToastContainer } from './components/ui/Common';
import { DashboardPage } from './components/pages/DashboardPage';
import { StudentsPage } from './components/pages/StudentsPage';
import { CoursesPage } from './components/pages/CoursesPage';
import { StaffPage } from './components/pages/StaffPage';
import { AttendancePage } from './components/pages/AttendancePage';
import { PaymentsPage } from './components/pages/PaymentsPage';
import { ExamsPage } from './components/pages/ExamsPage';
import { CertificatesPage } from './components/pages/CertificatesPage';
import { DataManagementPage } from './components/pages/DataManagementPage';
import { ReportsPage } from './components/pages/ReportsPage';
import { NotificationsPage } from './components/pages/NotificationsPage';
import { SettingsPage } from './components/pages/SettingsPage';

const AppShell: React.FC = () => {
  const { currentUser, activePage, toasts, dismissToast } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!currentUser) {
    return (
      <>
        <LoginScreen />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'students':
        return <StudentsPage />;
      case 'courses':
        return <CoursesPage />;
      case 'staff':
        return <StaffPage />;
      case 'attendance':
        return <AttendancePage />;
      case 'payments':
        return <PaymentsPage />;
      case 'exams':
        return <ExamsPage />;
      case 'certificates':
        return <CertificatesPage />;
      case 'data':
        return <DataManagementPage />;
      case 'reports':
        return <ReportsPage />;
      case 'notifications':
        return <NotificationsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#071121] text-slate-900 dark:text-slate-100">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="flex-1 min-w-0 flex flex-col">
        <Topbar onOpenMobile={() => setMobileOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {renderPage()}
        </main>
        <footer className="px-6 py-4 border-t border-slate-200 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2 no-print">
          <span>© {new Date().getFullYear()} YOUNGK DIGITAL SKILLS. All rights reserved.</span>
          <span>Data persists locally in this browser · Use Data Management to back up snapshots.</span>
        </footer>
      </div>
      <GlobalSearchModal />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
