import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Award, BookOpen, CheckCircle2, KeyRound, Mail, Save, Trash2, UserRound } from 'lucide-react';
import { currentAccount, myJourneys, useAppState } from '../store';
import { calcAge } from '../services/marks';
import { ApiError } from '../services/api';
import { changePassword as changePasswordOnServer, deleteAccount as deleteAccountOnServer, updateProfile } from '../services/session';
import { journeyCertificateEligible } from '../services/completion';
import { Glows } from '../components/Art';
import type { Account } from '../types';

const GENDERS = ['Female', 'Male', 'Other', 'Prefer not to say'];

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
      {/* Identity banner */}
      <section className="rise relative overflow-hidden rounded-2xl border border-line/70 bg-surface/70 shadow-card">
        <div className="relative h-32 bg-accent/10 sm:h-40">
          <Glows />
          <div aria-hidden="true" className="dot-grid absolute inset-0 opacity-60" />
        </div>
        <div className="relative flex flex-wrap items-end gap-5 px-6 pb-6 sm:px-10">
          <span className="-mt-14 flex h-28 w-28 shrink-0 items-center justify-center rounded-2xl border-4 border-canvas bg-accent font-display text-4xl font-semibold text-on-accent shadow-glow">
            {initials}
          </span>
          <div className="min-w-0 flex-1 pb-1">
            <h1 className="display truncate text-3xl">{acc.name}</h1>
            <p className="flex items-center gap-1.5 text-sm text-fg-muted"><Mail size={14} />Signed in as {acc.email}</p>
          </div>
          <div className="flex gap-3">
            <div className="rounded-2xl border border-line/70 bg-surface-2/50 px-4 py-2 text-center">
              <div className="flex items-center justify-center gap-1.5 font-display text-xl font-semibold text-fg"><BookOpen size={15} className="text-accent" />{journeys.length}</div>
              <div className="text-[11px] text-fg-subtle">journeys</div>
            </div>
            <div className="rounded-2xl border border-line/70 bg-surface-2/50 px-4 py-2 text-center">
              <div className="flex items-center justify-center gap-1.5 font-display text-xl font-semibold text-fg"><Award size={15} className="text-ember" />{certificates}</div>
              <div className="text-[11px] text-fg-subtle">certificates</div>
            </div>
          </div>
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
