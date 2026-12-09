import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { currentAccount, setState, useAppState } from '../store';
import { calcAge } from '../services/marks';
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
  const oldEmail = acc.email;

  function saveProfile(e: FormEvent) {
    e.preventDefault();
    const newEmail = form.email.trim().toLowerCase();
    if (form.name.trim().length < 2) return setMsg('Please enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(newEmail)) return setMsg('Please enter a valid email address.');
    if (newEmail !== oldEmail && state.accounts.some((a) => a.email === newEmail)) return setMsg('That email is already used by another account.');
    if (form.mobile && !/^\+?[0-9 ]{7,15}$/.test(form.mobile)) return setMsg('Please enter a valid mobile number.');

    // Changing the email moves the account, its journeys, reminders and session together.
    setState((s) => ({
      ...s,
      session: s.session === oldEmail ? newEmail : s.session,
      accounts: s.accounts.map((a) =>
        a.email === oldEmail ? { ...a, name: form.name.trim(), email: newEmail, country: form.country, mobile: form.mobile, dob: form.dob, gender: form.gender } : a,
      ),
      journeys: s.journeys.map((j) => (j.ownerEmail === oldEmail ? { ...j, ownerEmail: newEmail } : j)),
      reminders: s.reminders.map((r) => (r.ownerEmail === oldEmail ? { ...r, ownerEmail: newEmail } : r)),
    }));
    setForm((f) => ({ ...f, email: newEmail, name: f.name.trim() }));
    setMsg('Profile saved.');
  }

  function changePassword(e: FormEvent) {
    e.preventDefault();
    if (pw.current !== acc!.password) return setMsg('Your current password is incorrect.');
    if (pw.next.length < 6) return setMsg('The new password must be at least 6 characters.');
    if (pw.next !== pw.confirm) return setMsg('The new passwords do not match.');
    setState((s) => ({ ...s, accounts: s.accounts.map((a) => (a.email === oldEmail ? { ...a, password: pw.next } : a)) }));
    setPw({ current: '', next: '', confirm: '' });
    setMsg('Password updated.');
  }

  function deleteAccount() {
    if (!window.confirm('Delete your account, journeys, certificates and reminders? This cannot be undone.')) return;
    setState((s) => ({
      ...s,
      session: null,
      accounts: s.accounts.filter((a) => a.email !== oldEmail),
      journeys: s.journeys.filter((j) => j.ownerEmail !== oldEmail),
      reminders: s.reminders.filter((r) => r.ownerEmail !== oldEmail),
    }));
    nav('/login');
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold text-white">Profile</h1>
        <p className="mt-1 text-slate-400">Signed in as {acc.email}</p>
      </header>

      {msg && <div className="card text-sm text-pink-200">{msg}</div>}

      <form onSubmit={saveProfile} className="card grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2 text-sm font-semibold text-white">Personal details</div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Display name</label>
          <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Email</label>
          <input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Country</label>
          <input className="input" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Mobile number</label>
          <input className="input" placeholder="+91 98765 43210" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Date of birth {age !== null && <span className="text-pink-300">· Age {age}</span>}</label>
          <input className="input" type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Gender</label>
          <select className="input" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
            <option value="">Select</option>
            {GENDERS.map((g) => <option key={g}>{g}</option>)}
          </select>
        </div>
        <div className="md:col-span-2">
          <button className="btn" type="submit">Save profile</button>
        </div>
      </form>

      <form onSubmit={changePassword} className="card grid gap-4 md:grid-cols-3">
        <div className="md:col-span-3 text-sm font-semibold text-white">Change password</div>
        <input className="input" type="password" placeholder="Current password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
        <input className="input" type="password" placeholder="New password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
        <input className="input" type="password" placeholder="Confirm new password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
        <div className="md:col-span-3">
          <button className="btn" type="submit">Update password</button>
        </div>
      </form>

      <section className="card flex flex-wrap items-center justify-between gap-4 border-red-500/30">
        <div>
          <div className="font-semibold text-white">Delete account</div>
          <div className="text-sm text-slate-400">Permanently removes your journeys, certificates and reminders.</div>
        </div>
        <button className="btn-ghost text-red-300" onClick={deleteAccount}><Trash2 size={16} />Delete account</button>
      </section>
    </div>
  );
}
