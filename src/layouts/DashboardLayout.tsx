import React, { useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Database,
  Dna,
  FileText,
  FolderOpen,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Microscope,
  PieChart,
  Settings,
  Upload,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';

export type DashboardSection =
  | 'overview'
  | 'upload'
  | 'datasets'
  | 'analysis'
  | 'taxonomy'
  | 'biodiversity'
  | 'visualisations'
  | 'reports'
  | 'profile'
  | 'help';

interface DashboardLayoutProps {
  activeSection: DashboardSection;
  onNavigate: (to: string) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: DashboardSection;
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', path: '/dashboard', icon: LayoutDashboard },
  { id: 'upload', label: 'Upload Dataset', path: '/dashboard/upload', icon: Upload },
  { id: 'datasets', label: 'My Datasets', path: '/dashboard/datasets', icon: FolderOpen },
  { id: 'analysis', label: 'DNA Analysis', path: '/dashboard/analysis', icon: Dna },
  { id: 'taxonomy', label: 'Taxonomy Results', path: '/dashboard/taxonomy', icon: Microscope },
  { id: 'biodiversity', label: 'Biodiversity Assessment', path: '/dashboard/biodiversity', icon: BarChart3 },
  { id: 'visualisations', label: 'Visualisations', path: '/dashboard/visualisations', icon: PieChart },
  { id: 'reports', label: 'Reports', path: '/dashboard/reports', icon: FileText },
  { id: 'profile', label: 'Profile Settings', path: '/dashboard/profile', icon: Settings },
  { id: 'help', label: 'Help and Support', path: '/dashboard/help', icon: HelpCircle },
];

export function DashboardLayout({
  activeSection,
  onNavigate,
  children,
}: DashboardLayoutProps) {
  const { user, profile, logout, resendVerification, refreshProfile } = useAuth();
  const { preset, compactMode } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [verificationMsg, setVerificationMsg] = useState<string | null>(null);

  const activeItem = NAV_ITEMS.find((i) => i.id === activeSection) || NAV_ITEMS[0];

  const handleLogout = async () => {
    await logout();
    onNavigate('/');
  };

  const handleResendVerification = async () => {
    try {
      await resendVerification();
      setVerificationMsg('Verification email sent. Check your inbox and then click Refresh Status.');
    } catch {
      setVerificationMsg('Please wait a moment before requesting another verification email.');
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0B1F3A] text-slate-200 border-r border-slate-800">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-white whitespace-nowrap cursor-pointer"
        >
          <span className="w-7 h-7 rounded-lg bg-[#115E3B] text-white inline-flex items-center justify-center">
            <Dna className="w-4 h-4" />
          </span>
          <span>eDNA Explorer</span>
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:bg-slate-800 rounded-lg"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeSection;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                onNavigate(item.path);
              }}
              style={isActive ? { backgroundColor: preset.primary } : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors text-left cursor-pointer ${
                isActive
                  ? 'text-white shadow-xs'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-200' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-800/80 space-y-2 shrink-0">
        <div className="px-3 py-2.5 bg-white/5 rounded-lg border border-white/10">
          <div className="text-xs font-semibold text-white truncate">
            {profile?.fullName || user?.displayName || 'Researcher'}
          </div>
          <div className="text-xs text-slate-400 truncate">
            {profile?.email || user?.email}
          </div>
          {profile?.institution && (
            <div className="text-[11px] text-emerald-300/90 truncate mt-0.5">
              {profile.institution}
            </div>
          )}
        </div>
        {profile?.role === 'ADMIN' && (
          <button
            type="button"
            onClick={() => onNavigate('/admin')}
            className="w-full flex items-center justify-center px-3 py-1.5 text-xs font-semibold text-emerald-200 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg transition-colors cursor-pointer"
          >
            Admin Console
          </button>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 text-sm font-medium text-slate-300 hover:text-rose-300 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7FAF8] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
              aria-label="Open navigation drawer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline">Researcher Workspace</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {activeItem.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeSwitcher showDensity />
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/upload')}
              style={{ backgroundColor: preset.primary }}
              className="px-3.5 py-2 text-xs font-semibold text-white rounded-lg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              Upload Dataset
            </button>
          </div>
        </header>

        {user && !user.emailVerified && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
            <div>
              Please verify your email address ({user.email}) to unlock full cloud profile synchronization.
              {verificationMsg && <span className="ml-2 font-medium">{verificationMsg}</span>}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResendVerification}
                className="px-2.5 py-1 font-medium bg-white border border-amber-300 rounded hover:bg-amber-100 cursor-pointer"
              >
                Resend Verification
              </button>
              <button
                type="button"
                onClick={() => void refreshProfile()}
                className="inline-flex items-center gap-1 px-2.5 py-1 font-medium bg-amber-900 text-white rounded hover:bg-amber-800 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Refresh Status</span>
              </button>
            </div>
          </div>
        )}

        <main className={`flex-1 max-w-7xl w-full mx-auto ${compactMode ? 'p-3 sm:p-4' : 'p-4 sm:p-6 lg:p-8'}`}>
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

export function EmptySectionState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto">
      <Database className="w-8 h-8 text-slate-400 mx-auto mb-3" />
      <h3 className="font-display text-base font-semibold text-slate-900 mb-1.5">{title}</h3>
      <p className="text-sm text-slate-600 mb-5">{description}</p>
      <button
        type="button"
        onClick={onAction}
        className="px-4 py-2 text-sm font-semibold text-white bg-[#115E3B] rounded-lg hover:bg-[#0D4A2E] transition-colors cursor-pointer"
      >
        {actionLabel}
      </button>
    </div>
  );
}
