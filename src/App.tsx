/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { MotionConfig } from 'motion/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { useNavigation } from './hooks/useNavigation';
import { DashboardLayout, DashboardSection } from './layouts/DashboardLayout';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { BiodiversityView } from './pages/dashboard/BiodiversityView';
import { DnaAnalysisView } from './pages/dashboard/DnaAnalysisView';
import { HelpSupportView } from './pages/dashboard/HelpSupportView';
import { MyDatasetsView } from './pages/dashboard/MyDatasetsView';
import { OverviewView } from './pages/dashboard/OverviewView';
import { ProfileSettingsView } from './pages/dashboard/ProfileSettingsView';
import { ReportsView } from './pages/dashboard/ReportsView';
import { TaxonomyResultsView } from './pages/dashboard/TaxonomyResultsView';
import { UploadDatasetView } from './pages/dashboard/UploadDatasetView';
import { VisualisationsView } from './pages/dashboard/VisualisationsView';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

function resolveDashboardSection(pathname: string): DashboardSection {
  if (pathname === '/dashboard/upload') return 'upload';
  if (pathname === '/dashboard/datasets') return 'datasets';
  if (pathname === '/dashboard/analysis') return 'analysis';
  if (pathname === '/dashboard/taxonomy') return 'taxonomy';
  if (pathname === '/dashboard/biodiversity') return 'biodiversity';
  if (pathname === '/dashboard/visualisations') return 'visualisations';
  if (pathname === '/dashboard/reports') return 'reports';
  if (pathname === '/dashboard/profile') return 'profile';
  if (pathname === '/dashboard/help') return 'help';
  return 'overview';
}

function AppRouter() {
  const { pathname, navigate } = useNavigation();
  const { user, loading } = useAuth();

  const isDashboardRoute = pathname === '/dashboard' || pathname.startsWith('/dashboard/');

  useEffect(() => {
    if (!loading && isDashboardRoute && !user) {
      navigate('/login');
    } else if (!loading && user && (pathname === '/login' || pathname === '/register')) {
      navigate('/dashboard');
    }
  }, [loading, isDashboardRoute, user, pathname, navigate]);

  if (pathname === '/admin') {
    return <AdminDashboardPage onNavigate={navigate} />;
  }

  if (pathname === '/login') {
    if (!loading && user) {
      return null;
    }
    return <LoginPage onNavigate={navigate} />;
  }

  if (pathname === '/register') {
    if (!loading && user) {
      return null;
    }
    return <RegisterPage onNavigate={navigate} />;
  }

  if (isDashboardRoute) {
    if (loading || !user) {
      return (
        <div className="min-h-screen bg-[#F7FAF8] flex items-center justify-center p-6">
          <div className="text-sm text-slate-600 font-mono">Loading researcher workspace...</div>
        </div>
      );
    }

    const section = resolveDashboardSection(pathname);

    return (
      <DashboardLayout activeSection={section} onNavigate={navigate}>
        {section === 'overview' && <OverviewView onNavigate={navigate} />}
        {section === 'upload' && <UploadDatasetView onNavigate={navigate} />}
        {section === 'datasets' && <MyDatasetsView onNavigate={navigate} />}
        {section === 'analysis' && <DnaAnalysisView onNavigate={navigate} />}
        {section === 'taxonomy' && <TaxonomyResultsView onNavigate={navigate} />}
        {section === 'biodiversity' && <BiodiversityView onNavigate={navigate} />}
        {section === 'visualisations' && <VisualisationsView onNavigate={navigate} />}
        {section === 'reports' && <ReportsView onNavigate={navigate} />}
        {section === 'profile' && <ProfileSettingsView onNavigate={navigate} />}
        {section === 'help' && <HelpSupportView />}
      </DashboardLayout>
    );
  }

  return <LandingPage onNavigate={navigate} />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
          <AuthProvider>
            <AppRouter />
          </AuthProvider>
        </ThemeProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
