import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Award, BookOpen, BrainCircuit, Code2, Lightbulb, Sparkles, CheckCircle2, KeyRound, Mail, Save, Trash2, UserRound } from 'lucide-react';
import { currentAccount, myJourneys, useAppState } from '../store';
import { calcAge } from '../services/marks';
import { ApiError } from '../services/api';
import { changePassword as changePasswordOnServer, deleteAccount as deleteAccountOnServer, updateProfile } from '../services/session';
import { journeyCertificateEligible } from '../services/completion';
import type { Account } from '../types';

const GENDERS = ['Female', 'Male', 'Other', 'Prefer not to say'];

// Floating learning tiles in the banner: knowledge, code, ideas and AI. Placed to the right so
// the avatar area on the left stays calm. Positions are percentages of the banner.
const BANNER_TILES = [
  { icon: BookOpen, left: '46%', top: '30%', size: 40, delay: '0s', hideSm: true },
  { icon: Code2, left: '60%', top: '16%', size: 46, delay: '-3s', hideSm: false },
  { icon: Lightbulb, left: '73%', top: '48%', size: 42, delay: '-6s', hideSm: false },
  { icon: BrainCircuit, left: '86%', top: '14%', size: 48, delay: '-9s', hideSm: false },
];

/** Decorative banner for the profile header. Purely visual and hidden from screen readers. */
function ProfileBanner() {
  return (
    <div
      aria-hidden="true"
      className="relative h-28 overflow-hidden sm:h-32"
      style={{ background: 'linear-gradient(120deg, rgb(var(--accent)) 0%, rgb(var(--accent-strong)) 55%, rgb(30 41 110) 100%)' }}
    >
      {/* Neural network of connected nodes */}
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 800 128" preserveAspectRatio="xMidYMid slice">
        <g stroke="rgb(255 255 255 / 0.16)" strokeWidth="1">
          <path d="M330 96 L420 40 L520 82 L610 30 L700 76 L790 24" fill="none" />
          <path d="M420 40 L470 118 L520 82 M610 30 L650 112 L700 76 M560 4 L610 30" fill="none" />
          <path d="M250 20 L330 96" fill="none" strokeDasharray="3 5" />
        </g>
        <g fill="rgb(255 255 255 / 0.5)">
          {[[330, 96], [420, 40], [520, 82], [610, 30], [700, 76], [790, 24], [470, 118], [650, 112], [560, 4], [250, 20]].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="2.5" />
          ))}
        </g>
      </svg>
      {/* Soft light and fine grid for depth */}
      <div className="absolute -left-10 -top-16 h-48 w-72 rounded-full bg-white/10 blur-2xl" />
      <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'radial-gradient(rgb(255 255 255 / 0.35) 1px, transparent 1px)', backgroundSize: '18px 18px', maskImage: 'linear-gradient(to right, transparent 30%, black)' }} />
      {/* Floating 3D-style tiles */}
      {BANNER_TILES.map(({ icon: Icon, left, top, size, delay, hideSm }) => (
        <span
          key={left}
          className={`drift absolute items-center justify-center rounded-xl border border-white/25 bg-white/15 text-white backdrop-blur-sm ${hideSm ? 'hidden sm:flex' : 'flex'}`}
          style={{ left, top, width: size, height: size, animationDelay: delay, boxShadow: '0 10px 24px -8px rgb(0 0 0 / 0.35), inset 0 1px 0 rgb(255 255 255 / 0.35)' }}
        >
          <Icon size={Math.round(size * 0.46)} strokeWidth={1.8} />
        </span>
      ))}
      <Sparkles size={16} className="absolute text-amber-200" style={{ left: '93%', top: '62%' }} />
      <Sparkles size={12} className="absolute text-white/70" style={{ left: '53%', top: '70%' }} />
    </div>
  );
}

// The page is only rendered inside <Private>, so an account always exists here.
// Splitting it keeps every hook call unconditional (rules of hooks).
export function Profile() {
  const acc = currentAccount(useAppState());
  return acc ? <ProfileForm acc={acc} /> : null;
}

function ProfileForm({ acc }: { acc: Account }) {
  const nav = useNavigate();
  const state = useAppState();

  const [form, setForm] = useState({ name: acc.name, email: acc.email, country: acc.country, mobile: acc.mobile, dob: acc.dob, gender: acc.gender });
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [msg, setMsg] = useState('');
  const age = calcAge(form.dob);
  const journeys = myJourneys(state);
  const certificates = journeys.filter(journeyCertificateEligible).length;
  const ok = /saved|updated/i.test(msg);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    if (form.name.trim().length < 2) return setMsg('Please enter your name.');
    if (form.mobile && !/^\+?[0-9 ]{7,15}$/.test(form.mobile)) return setMsg('Please enter a valid mobile number.');
    try {
      await updateProfile({ name: form.name.trim(), country: form.country, mobile: form.mobile, dob: form.dob, gender: form.gender });
      setForm((f) => ({ ...f, name: f.name.trim() }));
      setMsg('Profile saved.');
    } catch (err) {
      setMsg(err instanceof ApiError ? err.message : 'Could not save your profile. Please try again.');
    }
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    if (pw.next.length < 6) return setMsg('The new password must be at least 6 characters.');
    if (pw.next !== pw.confirm) return setMsg('The new passwords do not match.');
    try {
      await changePasswordOnServer(pw.current, pw.next);
      setPw({ current: '', next: '', confirm: '' });
      setMsg('Password updated.');
    } catch (err) {
      setMsg(err instanceof ApiError ? err.message : 'Could not change your password. Please try again.');
    }
  }

  async function deleteAccount() {
    if (!window.confirm('Delete your account, journeys, certificates and reminders? This cannot be undone.')) return;
    try {
      await deleteAccountOnServer();
      nav('/login');
    } catch (err) {
      setMsg(err instanceof ApiError ? err.message : 'Could not delete your account. Please try again.');
    }
  }

  const initials = acc.name.trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase() || '?';

  return (
    <div className="space-y-8">
      {/* Identity header: learning-themed banner with the avatar overlapping it */}
      <section className="rise overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        <ProfileBanner />
        <div className="flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-start sm:gap-5 sm:px-8 sm:pb-6">
          <span className="relative -mt-11 flex h-[5.5rem] w-[5.5rem] shrink-0 items-center justify-center rounded-2xl bg-accent font-display text-[1.75rem] font-bold tracking-[-0.02em] text-on-accent shadow-lift ring-4 ring-surface sm:-mt-12 sm:h-24 sm:w-24">
            {initials}
          </span>
          <div className="min-w-0 flex-1 sm:pt-4">
            <h1 className="truncate font-display text-[1.375rem] font-bold leading-tight tracking-[-0.02em] text-fg sm:text-[1.6rem]">{acc.name}</h1>
            <p className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-fg-muted">
              <Mail size={14} className="shrink-0 text-fg-subtle" />
              <span className="truncate">{acc.email}</span>
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-2 sm:mt-4 sm:flex sm:gap-3">
            <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/60 px-4 py-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 text-accent"><BookOpen size={16} /></span>
              <div>
                <dd className="font-display text-lg font-bold leading-none text-fg">{journeys.length}</dd>
                <dt className="mt-1 text-[11px] text-fg-subtle">{journeys.length === 1 ? 'Journey' : 'Journeys'}</dt>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/60 px-4 py-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ember/10 text-ember"><Award size={16} /></span>
              <div>
                <dd className="font-display text-lg font-bold leading-none text-fg">{certificates}</dd>
                <dt className="mt-1 text-[11px] text-fg-subtle">{certificates === 1 ? 'Certificate' : 'Certificates'}</dt>
              </div>
            </div>
          </dl>
        </div>
      </section>

      {msg && (
        <div className={`page-enter ${ok ? 'notice-accent' : 'notice-danger'}`} role="status">
          {ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <AlertTriangle size={16} className="mt-0.5 shrink-0" />}
          {msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <form onSubmit={saveProfile} className="card grid gap-5 !p-6 sm:!p-8 md:grid-cols-2">
          <h2 className="section-title flex items-center gap-2 md:col-span-2"><UserRound size={20} className="text-accent" />Personal details</h2>
          <div>
            <label className="field-label" htmlFor="p-name">Display name</label>
            <input id="p-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="field-label" htmlFor="p-email">Email</label>
            <input id="p-email" className="input cursor-not-allowed opacity-70" type="email" value={form.email} readOnly aria-describedby="email-note" />
            <span id="email-note" className="mt-1 block text-[11px] text-fg-subtle">Your sign-in email cannot be changed yet.</span>
          </div>
          <div>
            <label className="field-label" htmlFor="p-country">Country</label>
            <input id="p-country" className="input" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
          </div>
          <div>
            <label className="field-label" htmlFor="p-mobile">Mobile number</label>
            <input id="p-mobile" className="input" placeholder="+91 98765 43210" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
          </div>
          <div>
            <label className="field-label" htmlFor="p-dob">Date of birth {age !== null && <span className="normal-case tracking-normal text-accent">· Age {age}</span>}</label>
            <input id="p-dob" className="input" type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} />
          </div>
          <div>
            <label className="field-label" htmlFor="p-gender">Gender</label>
            <select id="p-gender" className="input" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
              <option value="">Select</option>
              {GENDERS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div className="md:col-span-2">
            <button className="btn" type="submit"><Save size={16} />Save profile</button>
          </div>
        </form>

        <div className="space-y-6">
          <form onSubmit={changePassword} className="card space-y-4 !p-6 sm:!p-8">
            <h2 className="section-title flex items-center gap-2"><KeyRound size={20} className="text-sky" />Change password</h2>
            <input className="input" type="password" aria-label="Current password" placeholder="Current password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
            <input className="input" type="password" aria-label="New password" placeholder="New password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
            <input className="input" type="password" aria-label="Confirm new password" placeholder="Confirm new password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
            <button className="btn-secondary w-full" type="submit">Update password</button>
          </form>

          <section className="card space-y-3 !border-danger/30 !p-6">
            <h2 className="flex items-center gap-2 font-bold text-fg"><AlertTriangle size={18} className="text-danger" />Danger zone</h2>
            <p className="text-sm text-fg-muted">Permanently removes your journeys, certificates and reminders.</p>
            <button className="btn-danger" onClick={deleteAccount}><Trash2 size={16} />Delete account</button>
          </section>
        </div>
      </div>
    </div>
  );
}
