import { useEffect, type ReactNode } from 'react';
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { Award, Bookmark, History, LayoutDashboard, LogOut, Mic, Plus, Settings as SettingsIcon, Sparkles, User } from 'lucide-react';
import { currentAccount, FONT_FAMILY, useAppState } from './store';
import { hasToken } from './services/api';
import { loadRemoteData, signOut } from './services/session';
import { clearSyncError, reportSyncError, useSyncError } from './services/sync';
import { SearchBox } from './components/SearchBox';
import { ActiveTime } from './components/ActiveTime';
import { Auth } from './pages/Auth';
import { Dashboard } from './pages/Dashboard';
import { CreateJourney } from './pages/CreateJourney';
import { JourneyRoadmap, StepWorkspace } from './pages/Journey';
import { FinalPage, McqPage } from './pages/Assessments';
import { HistoryPage } from './pages/History';
import { Profile } from './pages/Profile';
import { Settings } from './pages/Settings';
import { Library } from './pages/Library';
import { Certificates, CertificateView } from './pages/Certificates';
import { InterviewSetup } from './pages/interview/Setup';
import { InterviewSession } from './pages/interview/Session';
import { InterviewReport } from './pages/interview/Report';
import { InterviewHistory } from './pages/interview/History';

const NAV_GROUPS: { label: string; items: { to: string; label: string; icon: typeof Plus; end?: boolean }[] }[] = [
  {
    label: 'Learn',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/create', label: 'New Journey', icon: Plus },
      { to: '/library', label: 'Library', icon: Bookmark },
      { to: '/certificates', label: 'Certificates', icon: Award },
    ],
  },
  {
    label: 'Practise',
    items: [{ to: '/interview', label: 'Mock Interview', icon: Mic }],
  },
  {
    label: 'Account',
    items: [
      { to: '/profile', label: 'Profile', icon: User },
      { to: '/settings', label: 'Settings', icon: SettingsIcon },
      { to: '/history', label: 'History', icon: History },
    ],
  },
];

function Shell({ children }: { children: ReactNode }) {
  const nav = useNavigate();
  const state = useAppState();
  const acc = currentAccount(state);
  const syncError = useSyncError();

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `group flex shrink-0 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
      isActive ? 'bg-accent/15 text-fg shadow-[inset_3px_0_0_rgb(var(--accent))]' : 'text-fg-muted hover:bg-surface-2 hover:text-fg'
    }`;

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b border-line bg-surface/85 backdrop-blur md:sticky md:top-0 md:h-screen md:w-72 md:shrink-0 md:overflow-y-auto md:border-b-0 md:border-r">
        <div className="flex flex-col gap-4 p-4 md:min-h-full md:p-5">
          <div className="flex items-center gap-3 px-2 pt-1">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-accent-strong text-on-accent shadow-sm">
              <Sparkles size={18} />
            </span>
            <div className="leading-tight">
              <div className="font-bold text-fg">MindForge AI</div>
              <div className="text-xs text-fg-subtle">Learn it. Build it. Prove it.</div>
            </div>
          </div>

          <SearchBox />

          <nav aria-label="Main" className="no-scrollbar flex gap-1 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0">
            {NAV_GROUPS.map((group) => (
              <div key={group.label} className="flex gap-1 md:contents">
                <div className="nav-group-label hidden md:block">{group.label}</div>
                {group.items.map(({ to, label, icon: Icon, end }) => (
                  <NavLink key={to} to={to} end={end} className={linkClass}>
                    <Icon size={18} className="shrink-0" />
                    {label}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>

          <div className="mt-auto space-y-3 border-t border-line pt-4">
            {acc && (
              <div className="flex items-center gap-3 px-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/20 text-sm font-semibold text-fg">
                  {acc.name.trim().charAt(0).toUpperCase() || '?'}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-fg">{acc.name}</div>
                  <ActiveTime key={acc.email} email={acc.email} saved={acc.activeSeconds ?? 0} />
                </div>
              </div>
            )}
            <button
              onClick={() => {
                signOut();
                nav('/login');
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-fg-muted transition hover:bg-surface-2 hover:text-fg"
            >
              <LogOut size={18} />Log out
            </button>
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-8 md:px-10 md:py-10">
        <div className="mx-auto max-w-6xl">
          {syncError && (
            <div role="alert" className="mb-6 flex items-start justify-between gap-4 rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
              <span>{syncError}</span>
              <button className="btn-ghost !py-1" onClick={clearSyncError}>Dismiss</button>
            </div>
          )}
          {children}
        </div>
      </main>
    </div>
  );
}

function Private({ children }: { children: ReactNode }) {
  const state = useAppState();
  return currentAccount(state) && hasToken() ? <Shell>{children}</Shell> : <Navigate to="/login" replace />;
}

export default function App() {
  const { settings, preferences } = useAppState();

  // Refresh this user's data from the backend whenever the app opens with a saved sign-in.
  useEffect(() => {
    if (!hasToken()) return;
    loadRemoteData().catch(() => reportSyncError('Could not load your data from the server. Check that the backend is running.'));
  }, []);

  // Apply theme, large text, font size and font type to the whole page.
  useEffect(() => {
    document.body.classList.toggle('theme-light', preferences.theme === 'light');
    document.body.classList.toggle('theme-large-text', preferences.largeText);
    document.documentElement.style.fontSize = `${settings.fontSize + (preferences.largeText ? 4 : 0)}px`;
    document.body.style.fontFamily = FONT_FAMILY[settings.fontFamily];
  }, [settings.fontSize, settings.fontFamily, preferences.theme, preferences.largeText]);

  return (
    <Routes>
      <Route path="/login" element={<Auth mode="login" />} />
      <Route path="/register" element={<Auth mode="register" />} />
      <Route path="/" element={<Private><Dashboard /></Private>} />
      <Route path="/create" element={<Private><CreateJourney /></Private>} />
      <Route path="/history" element={<Private><HistoryPage /></Private>} />
      <Route path="/library" element={<Private><Library /></Private>} />
      <Route path="/certificates" element={<Private><Certificates /></Private>} />
      <Route path="/certificates/:id" element={<Private><CertificateView /></Private>} />
      <Route path="/interview" element={<Private><InterviewSetup /></Private>} />
      <Route path="/interview/session" element={<Private><InterviewSession /></Private>} />
      <Route path="/interview/history" element={<Private><InterviewHistory /></Private>} />
      <Route path="/interview/report/:id" element={<Private><InterviewReport /></Private>} />
      <Route path="/profile" element={<Private><Profile /></Private>} />
      <Route path="/settings" element={<Private><Settings /></Private>} />
      <Route path="/journeys/:id" element={<Private><JourneyRoadmap /></Private>} />
      <Route path="/journeys/:id/steps/:n" element={<Private><StepWorkspace /></Private>} />
      <Route path="/journeys/:id/steps/:n/mcq" element={<Private><McqPage /></Private>} />
      <Route path="/journeys/:id/final" element={<Private><FinalPage /></Private>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
