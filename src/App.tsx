import { useState } from 'react';
import {
  BookOpen,
  Calendar,
  ClipboardCheck,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider } from './components/Toast';
import { SignInView } from './components/SignInView';
import { VerifyEmailView } from './components/VerifyEmailView';
import { TeacherDeskProvider, useTeacherDesk } from './context/TeacherDeskContext';
import { signOutTeacher } from './lib/firebase';
import { OverviewView } from './views/OverviewView';
import { ClassesView } from './views/ClassesView';
import { StudentsView } from './views/StudentsView';
import { ExamsView } from './views/ExamsView';
import { MarksEntryView } from './views/MarksEntryView';
import { ResultsView } from './views/ResultsView';
import { ReportCardsView } from './views/ReportCardsView';
import { SettingsView } from './views/SettingsView';
import type { AppRoute } from './types';

const NAV_ITEMS: { id: AppRoute; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'classes', label: 'Classes', icon: BookOpen },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'exams', label: 'Exams', icon: Calendar },
  { id: 'marks', label: 'Marks Entry', icon: ClipboardCheck },
  { id: 'results', label: 'Results', icon: GraduationCap },
  { id: 'report-cards', label: 'Report Cards', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function WorkspaceShell() {
  const {
    user,
    emailVerified,
    authReady,
    loadingData,
    profile,
    classes,
    activeClassId,
    theme,
    toggleTheme,
  } = useTeacherDesk();

  const [route, setRoute] = useState<AppRoute>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F7F5] dark:bg-[#111614] text-[#5C6660] dark:text-[#9AA69F]">
        <div className="flex items-center gap-2.5 text-sm">
          <Loader2 className="h-4 w-4 animate-spin text-[#2F664D] dark:text-[#5FA684]" />
          Loading TeacherDesk…
        </div>
      </div>
    );
  }

  if (!user) {
    return <SignInView />;
  }

  if (!emailVerified) {
    return <VerifyEmailView />;
  }

  const activeClass = classes.find((c) => c.id === activeClassId);
  const currentNav = NAV_ITEMS.find((n) => n.id === route) || NAV_ITEMS[0];

  const handleNavigate = (next: AppRoute) => {
    setRoute(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  return (
    <div className="min-h-screen flex bg-[#F7F7F5] dark:bg-[#111614] text-[#1C2421] dark:text-[#EDF1EE]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] sticky top-0 h-screen">
        <div className="px-5 py-5 flex items-center gap-2.5 border-b border-[#E4E5E0] dark:border-[#27312C]">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2F664D] text-white shrink-0">
            <BookOpen className="h-4 w-4" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap truncate">
            TeacherDesk
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#EBF2EE] dark:bg-[#22332B] text-[#2F664D] dark:text-[#5FA684]'
                    : 'text-[#5C6660] dark:text-[#9AA69F] hover:bg-[#F0F1ED] dark:hover:bg-[#1F2925] hover:text-[#1C2421] dark:hover:text-[#EDF1EE]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E4E5E0] dark:border-[#27312C] space-y-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#1C2421] dark:text-[#EDF1EE] truncate">
              {profile?.displayName || user.displayName || 'Teacher'}
            </p>
            <p className="text-xs text-[#5C6660] dark:text-[#9AA69F] truncate">
              {profile?.schoolName || user.email}
            </p>
          </div>
          <button
            type="button"
            onClick={() => signOutTeacher()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] px-3 py-2 text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] hover:text-[#1C2421] dark:hover:text-[#EDF1EE] hover:bg-[#F0F1ED] dark:hover:bg-[#222C28] transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-64 max-w-[82vw] flex-col bg-white dark:bg-[#18201D] border-r border-[#E4E5E0] dark:border-[#27312C] h-full">
            <div className="px-5 py-4 flex items-center justify-between border-b border-[#E4E5E0] dark:border-[#27312C]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2F664D] text-white">
                  <BookOpen className="h-4 w-4" />
                </div>
                <span className="font-display text-base font-bold">TeacherDesk</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1 text-[#5C6660] dark:text-[#9AA69F]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#EBF2EE] dark:bg-[#22332B] text-[#2F664D] dark:text-[#5FA684]'
                        : 'text-[#5C6660] dark:text-[#9AA69F] hover:bg-[#F0F1ED] dark:hover:bg-[#1F2925]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#E4E5E0] dark:border-[#27312C]">
              <button
                type="button"
                onClick={() => signOutTeacher()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] px-3 py-2 text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-30 h-14 px-4 sm:px-8 border-b border-[#E4E5E0] dark:border-[#27312C] bg-[#F7F7F5]/95 dark:bg-[#111614]/95 backdrop-blur-xs flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] text-[#1C2421] dark:text-[#EDF1EE] shrink-0"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="font-medium text-[#1C2421] dark:text-[#EDF1EE] whitespace-nowrap">
                {currentNav.label}
              </span>
              {activeClass && route !== 'settings' && (
                <>
                  <span className="text-[#5C6660] dark:text-[#9AA69F]" aria-hidden="true">
                    /
                  </span>
                  <span className="text-[#5C6660] dark:text-[#9AA69F] truncate">
                    {activeClass.name}
                    {activeClass.section ? ` - ${activeClass.section}` : ''}
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle light or dark mode"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] hover:text-[#1C2421] dark:hover:text-[#EDF1EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-[1360px] w-full mx-auto">
          {loadingData ? (
            <div className="space-y-4">
              <div className="h-8 w-56 rounded-lg bg-[#E8EAE5] dark:bg-[#1E2622] animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-28 rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] animate-pulse"
                  />
                ))}
              </div>
              <div className="h-64 rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] animate-pulse" />
            </div>
          ) : (
            <>
              {route === 'overview' && <OverviewView onNavigate={handleNavigate} />}
              {route === 'classes' && <ClassesView />}
              {route === 'students' && <StudentsView />}
              {route === 'exams' && <ExamsView onNavigate={handleNavigate} />}
              {route === 'marks' && <MarksEntryView />}
              {route === 'results' && <ResultsView />}
              {route === 'report-cards' && <ReportCardsView />}
              {route === 'settings' && <SettingsView />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <TeacherDeskProvider>
          <WorkspaceShell />
        </TeacherDeskProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
