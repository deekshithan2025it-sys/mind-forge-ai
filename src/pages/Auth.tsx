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
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="card w-full max-w-md">
        <div className="mb-6 flex items-center gap-2 text-xl font-bold text-white">
          <Sparkles className="text-purple-400" /> MindForge AI
        </div>
        <p className="mb-6 text-sm text-slate-400">Learn it. Build it. Prove it.</p>
        <h1 className="mb-4 text-2xl font-semibold text-white">{isRegister ? 'Create your account' : 'Sign in to your account'}</h1>
        <form onSubmit={submit} className="space-y-4">
          {isRegister && <input className="input" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />}
          <input className="input" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <div className="relative">
            <input className="input pr-10" type={showPw ? 'text' : 'password'} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-2.5 text-slate-400 hover:text-white" aria-label="Toggle password visibility">
              {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {isRegister && (
            <input className="input" type={showPw ? 'text' : 'password'} placeholder="Confirm password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          )}
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button type="submit" className="btn w-full">{isRegister ? 'Register' : 'Log in'}</button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-400">
          {isRegister ? 'Already have an account? ' : 'New here? '}
          <Link className="text-purple-400 hover:underline" to={isRegister ? '/login' : '/register'}>
            {isRegister ? 'Log in' : 'Create an account'}
          </Link>
        </p>
      </div>
    </div>
  );
}
