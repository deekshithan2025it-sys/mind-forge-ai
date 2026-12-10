import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Sparkles } from 'lucide-react';
import { setState, useAppState } from '../store';
import type { Account } from '../types';

export function Auth({ mode }: { mode: 'login' | 'register' }) {
  const nav = useNavigate();
  const { accounts } = useAppState();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const isRegister = mode === 'register';

  function submit(e: FormEvent) {
    e.preventDefault();
    const mail = email.trim().toLowerCase();
    const existing = accounts.find((a) => a.email === mail);
    if (!/^\S+@\S+\.\S+$/.test(mail)) return setError('Please enter a valid email address.');

    if (isRegister) {
      if (name.trim().length < 2) return setError('Please enter your full name.');
      if (existing) return setError('This email already has an account. Each email can have only one password, so please log in instead.');
      if (password.length < 6) return setError('Password must be at least 6 characters.');
      if (password !== confirm) return setError('The two passwords do not match.');
      const account: Account = {
        email: mail, password, name: name.trim(), country: '', mobile: '', dob: '', gender: '',
        createdAt: new Date().toISOString(),
      };
      setState((s) => ({ ...s, accounts: [...s.accounts, account], session: mail }));
      return nav('/');
    }

    if (!existing) return setError('No account was found for this email. Please register first.');
    if (existing.password !== password) return setError('Incorrect password for this email.');
    setState((s) => ({ ...s, session: mail }));
    nav('/');
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-accent to-accent-strong p-12 text-on-accent lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-2 text-lg font-bold">
          <Sparkles size={20} /> MindForge AI
        </div>
        <div className="max-w-md space-y-6">
          <p className="eyebrow !text-on-accent/80">Learn it. Build it. Prove it.</p>
          <h2 className="text-4xl font-bold leading-tight tracking-tight">Turn any topic into a practical, step-by-step path.</h2>
          <ul className="space-y-3 text-sm text-on-accent/90">
            <li>Guided journeys with lessons, practice and checkpoints</li>
            <li>Certificates to show what you have completed</li>
            <li>Mock interviews to practise before the real thing</li>
          </ul>
        </div>
        <p className="text-xs text-on-accent/70">Your progress is saved on this device.</p>
      </aside>

      <main className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2 text-lg font-bold text-fg lg:hidden">
            <Sparkles className="text-accent" size={20} /> MindForge AI
          </div>
          <p className="eyebrow mb-2">{isRegister ? 'Get started' : 'Welcome back'}</p>
          <h1 className="mb-6 text-3xl font-bold tracking-tight text-fg">{isRegister ? 'Create your account' : 'Sign in to continue'}</h1>

          <form onSubmit={submit} className="card space-y-4 !p-6 sm:!p-8">
            {isRegister && (
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-fg">Full name</span>
                <input className="input" placeholder="Full name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              </label>
            )}
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-fg">Email</span>
              <input className="input" placeholder="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-fg">Password</span>
              <span className="relative block">
                <input
                  className="input pr-10"
                  type={showPw ? 'text' : 'password'}
                  placeholder="Password"
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-2.5 text-fg-muted transition hover:text-fg" aria-label="Toggle password visibility">
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </span>
            </label>
            {isRegister && (
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-fg">Confirm password</span>
                <input className="input" placeholder="Confirm password" type={showPw ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              </label>
            )}
            {error && <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
            <button type="submit" className="btn w-full !py-2.5">{isRegister ? 'Create account' : 'Log in'}</button>
          </form>

          <p className="mt-6 text-center text-sm text-fg-muted">
            {isRegister ? 'Already have an account? ' : 'New here? '}
            <Link className="font-semibold text-accent hover:underline" to={isRegister ? '/login' : '/register'}>
              {isRegister ? 'Log in' : 'Create an account'}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
