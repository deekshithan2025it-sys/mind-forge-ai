import { useEffect, type ReactNode } from 'react';
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { Award, Bookmark, History, LayoutDashboard, LogOut, Mic, Plus, Settings as SettingsIcon, Sparkles, User } from 'lucide-react';
import { currentAccount, FONT_FAMILY, setState, useAppState } from './store';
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

function Shell({ children }: { children: ReactNode }) {
  const nav = useNavigate();
  const state = useAppState();
  const acc = currentAccount(state);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${
      isActive ? 'bg-purple-600/20 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'
    }`;

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex flex-col gap-2 border-b border-white/5 bg-[#0e1a40] p-4 md:sticky md:top-0 md:h-screen md:w-64 md:shrink-0 md:overflow-y-auto md:border-b-0 md:border-r">
        <div className="flex items-center gap-2 px-3 py-2 text-lg font-bold">
          <Sparkles size={18} className="text-purple-400" />
          <span className="bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">MindForge AI</span>
        </div>
        <SearchBox />
        <NavLink to="/" end className={linkClass}><LayoutDashboard size={18} />Dashboard</NavLink>
        <NavLink to="/create" className={linkClass}><Plus size={18} />New Journey</NavLink>
        <NavLink to="/library" className={linkClass}><Bookmark size={18} />Library</NavLink>
        <NavLink to="/certificates" className={linkClass}><Award size={18} />Certificates</NavLink>
        <NavLink to="/interview" className={linkClass}><Mic size={18} />Mock Interview</NavLink>
        <NavLink to="/profile" className={linkClass}><User size={18} />Profile</NavLink>
        <NavLink to="/settings" className={linkClass}><SettingsIcon size={18} />Settings</NavLink>
        <NavLink to="/history" className={linkClass}><History size={18} />History</NavLink>

        <div className="mt-auto truncate px-3 pt-4 text-xs text-slate-500">{acc?.name}</div>
        {acc && <ActiveTime key={acc.email} email={acc.email} saved={acc.activeSeconds ?? 0} />}
        <button
          onClick={() => {
            setState((s) => ({ ...s, session: null }));
            nav('/login');
          }}
          className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-400 transition hover:bg-white/5 hover:text-white"
        >
          <LogOut size={18} />Logout
        </button>
      </aside>
      <main className="flex-1 p-6 md:p-10">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>
    </div>
  );
}

function Private({ children }: { children: ReactNode }) {
  const state = useAppState();
  return currentAccount(state) ? <Shell>{children}</Shell> : <Navigate to="/login" replace />;
}

export default function App() {
  const { settings, preferences } = useAppState();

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
