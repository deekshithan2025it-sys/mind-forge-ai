import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { currentAccount, useAppState } from '../store';
import { calcAge } from '../services/marks';
import { ApiError } from '../services/api';
import { changePassword as changePasswordOnServer, deleteAccount as deleteAccountOnServer, updateProfile } from '../services/session';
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

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-fg">Profile</h1>
        <p className="mt-1 text-fg-muted">Signed in as {acc.email}</p>
      </header>

      {msg && <div className="card text-sm text-accent">{msg}</div>}

      <form onSubmit={saveProfile} className="card grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2 text-sm font-semibold text-fg">Personal details</div>
        <div>
          <label className="mb-1 block text-xs text-fg-muted">Display name</label>
          <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-fg-muted">Email</label>
          <input className="input" type="email" value={form.email} readOnly aria-describedby="email-note" />
          <span id="email-note" className="text-xs text-fg-subtle">Your sign-in email cannot be changed yet.</span>
        </div>
        <div>
          <label className="mb-1 block text-xs text-fg-muted">Country</label>
          <input className="input" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-fg-muted">Mobile number</label>
          <input className="input" placeholder="+91 98765 43210" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-fg-muted">Date of birth {age !== null && <span className="text-accent">· Age {age}</span>}</label>
          <input className="input" type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-fg-muted">Gender</label>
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
        <div className="md:col-span-3 text-sm font-semibold text-fg">Change password</div>
        <input className="input" type="password" placeholder="Current password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
        <input className="input" type="password" placeholder="New password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
        <input className="input" type="password" placeholder="Confirm new password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
        <div className="md:col-span-3">
          <button className="btn" type="submit">Update password</button>
        </div>
      </form>

      <section className="card flex flex-wrap items-center justify-between gap-4 border-danger/30">
        <div>
          <div className="font-semibold text-fg">Delete account</div>
          <div className="text-sm text-fg-muted">Permanently removes your journeys, certificates and reminders.</div>
        </div>
        <button className="btn-ghost text-danger" onClick={deleteAccount}><Trash2 size={16} />Delete account</button>
      </section>
    </div>
  );
}
