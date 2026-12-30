import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Award, Bookmark, History, LayoutDashboard, LogOut, Menu, MessageCircle, Mic, Plus, Settings as SettingsIcon, User, X } from 'lucide-react';
import { LogoMark, Wordmark } from './components/Art';
import { currentAccount, FONT_FAMILY, useAppState } from './store';
import { hasToken, useServerWaking } from './services/api';
import { loadRemoteData, signOut } from './services/session';
import { setTranslationLanguage } from './services/translator';
import { clearSyncError, reportSyncError, useSyncError } from './services/sync';
import { VoiceStatusBanner } from './components/VoicePanel';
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
import { Assistant } from './pages/Assistant';

const NAV_GROUPS: { label: string; items: { to: string; label: string; icon: typeof Plus; end?: boolean }[] }[] = [
  {
    label: 'Learn',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/create', label: 'New Journey', icon: Plus },
      { to: '/assistant', label: 'Ask Nova', icon: MessageCircle },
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

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const nav = useNavigate();
  const state = useAppState();
  const acc = currentAccount(state);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition duration-150 ${
      isActive
        ? 'bg-accent/[0.08] font-semibold text-accent'
        : 'font-medium text-fg-muted hover:bg-surface-2 hover:text-fg'
    }`;

  return (
    <div className="flex h-full flex-col gap-4 p-4">
      <Link to="/" onClick={onNavigate} className="flex items-center gap-2.5 px-2 pt-1">
        <LogoMark size={34} />
        <div className="leading-tight">
          <Wordmark />
          <div className="text-[11px] text-fg-subtle">Learn it. Build it. Prove it.</div>
        </div>
      </Link>

      <SearchBox />

      <nav aria-label="Main" className="flex flex-col">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="nav-group-label">{group.label}</div>
            <div className="space-y-0.5">
              {group.items.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={linkClass} onClick={onNavigate}>
                  {({ isActive }) => (
                    <>
                      <Icon size={19} strokeWidth={isActive ? 2.25 : 1.85} className="shrink-0" />
                      {label}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="mt-auto space-y-2">
        {acc && (
          <Link to="/profile" onClick={onNavigate} className="flex items-center gap-3 rounded-xl border border-line p-2.5 transition hover:bg-surface-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/10 font-display text-sm font-bold text-accent">
              {acc.name.trim().charAt(0).toUpperCase() || '?'}
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-fg">{acc.name}</div>
              <div className="-mx-3"><ActiveTime key={acc.email} email={acc.email} saved={acc.activeSeconds ?? 0} /></div>
            </div>
          </Link>
        )}
        <button
          onClick={() => {
            onNavigate?.();
            signOut();
            nav('/login');
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-fg-muted transition hover:bg-danger/[0.06] hover:text-danger"
        >
          <LogOut size={19} strokeWidth={1.85} />
          Log out
        </button>
      </div>
    </div>
  );
}

const MOBILE_TABS = [
  { to: '/', label: 'Home', icon: LayoutDashboard, end: true },
  { to: '/create', label: 'New', icon: Plus },
  { to: '/library', label: 'Library', icon: Bookmark },
  { to: '/interview', label: 'Interview', icon: Mic },
  { to: '/profile', label: 'Profile', icon: User },
];

function Shell({ children }: { children: ReactNode }) {
  const syncError = useSyncError();
  const location = useLocation();
  const [drawer, setDrawer] = useState(false);

  // Close the mobile menu whenever the page changes.
  useEffect(() => setDrawer(false), [location.pathname]);

  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen theme-sidebar w-64 shrink-0 overflow-y-auto border-r border-line bg-surface lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      <div className={`fixed inset-0 z-50 lg:hidden ${drawer ? '' : 'pointer-events-none'}`} aria-hidden={!drawer}>
        <div className={`absolute inset-0 bg-black/30 transition-opacity duration-300 ${drawer ? 'opacity-100' : 'opacity-0'}`} onClick={() => setDrawer(false)} />
        <aside className={`theme-sidebar absolute inset-y-0 left-0 w-[85%] max-w-xs overflow-y-auto border-r border-line bg-surface shadow-2xl transition-transform duration-300 ease-out ${drawer ? 'translate-x-0' : '-translate-x-full'}`}>
          <button className="icon-btn absolute right-4 top-5 z-10" onClick={() => setDrawer(false)} aria-label="Close menu"><X size={18} /></button>
          <SidebarContent onNavigate={() => setDrawer(false)} />
        </aside>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-40 flex items-center justify-between border-b border-line bg-surface/95 px-4 py-2.5 backdrop-blur lg:hidden">
          <Link to="/" className="flex items-center gap-2"><LogoMark size={30} /><Wordmark /></Link>
          <button className="icon-btn" onClick={() => setDrawer(true)} aria-label="Open menu" aria-expanded={drawer}><Menu size={18} /></button>
        </header>

        <main className="min-w-0 flex-1 px-4 pb-24 pt-5 sm:px-6 lg:px-10 lg:pb-12 lg:pt-8">
          <div className="mx-auto max-w-6xl">
            {syncError && (
              <div role="alert" className="notice-danger mb-6 items-center justify-between">
                <span>{syncError}</span>
                <button className="btn-ghost !py-1" onClick={clearSyncError}>Dismiss</button>
              </div>
            )}
            <div key={location.pathname} className="page-enter">{children}</div>
          </div>
        </main>
        <VoiceStatusBanner />

        {/* Mobile bottom tab bar */}
        <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-line bg-surface/95 px-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-1 backdrop-blur lg:hidden">
          {MOBILE_TABS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition ${isActive ? 'text-accent' : 'text-fg-subtle hover:text-fg'}`}
            >
              <Icon size={21} strokeWidth={1.9} />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}

function Private({ children }: { children: ReactNode }) {
  const state = useAppState();
  return currentAccount(state) && hasToken() ? <Shell>{children}</Shell> : <Navigate to="/login" replace />;
}

// Shown on every page, the sign-in page included, while a request waits for the server to start.
function ServerWakingNotice() {
  const waking = useServerWaking();
  if (!waking) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-3 z-50 mx-auto flex w-fit max-w-[92vw] items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm text-fg shadow-lift">
      <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-accent" />
      The server is starting up. This can take up to two minutes after a quiet spell.
    </div>
  );
}

export default function App() {
  const state = useAppState();
  const { settings, preferences } = state;
  const accountId = currentAccount(state)?.email;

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

  // Show the interface in the language chosen in Settings (from the translation files in the app; works offline).
  useEffect(() => {
    setTranslationLanguage(accountId && hasToken() ? settings.language : 'English');
  }, [settings.language, accountId]);

  return (
    <>
    <ServerWakingNotice />
    <Routes>
      <Route path="/login" element={<Auth mode="login" />} />
      <Route path="/register" element={<Auth mode="register" />} />
      <Route path="/" element={<Private><Dashboard /></Private>} />
      <Route path="/create" element={<Private><CreateJourney /></Private>} />
      <Route path="/assistant" element={<Private><Assistant /></Private>} />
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
    </>
  );
}
