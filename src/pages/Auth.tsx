import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Award, Eye, EyeOff, Loader2, Lock, Mail, Mic, Route, User } from 'lucide-react';
import { register, signIn } from '../services/session';
import { ApiError } from '../services/api';
import { Constellation, LogoMark, Wordmark } from '../components/Art';

const FEATURES = [
  { icon: Route, title: 'Guided journeys', text: 'Ten-lesson roadmaps with practice and checkpoints.' },
  { icon: Award, title: 'Earn certificates', text: 'Prove what you have completed, lesson by lesson.' },
  { icon: Mic, title: 'Mock interviews', text: 'Rehearse out loud with a voice interviewer.' },
];

function Field({ label, icon: Icon, children }: { label: string; icon: typeof Mail; children: ReactNode }) {
  return (
    <label className="block">
      <span className="field-label">{label}</span>
      <span className="group relative block">
        <Icon size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-fg-subtle transition group-focus-within:text-accent" />
        {children}
      </span>
    </label>
  );
}

// Visual hint only: the server still decides what it accepts.
function strength(pw: string): { score: number; label: string } {
  let s = 0;
  if (pw.length >= 6) s++;
  if (pw.length >= 10) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) s++;
  return { score: s, label: ['Too short', 'Weak', 'Fair', 'Good', 'Strong'][s] };
}

export function Auth({ mode }: { mode: 'login' | 'register' }) {
  const nav = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isRegister = mode === 'register';

  async function submit(e: FormEvent) {
    e.preventDefault();
    const mail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(mail)) return setError('Please enter a valid email address.');

    if (isRegister) {
      if (name.trim().length < 2) return setError('Please enter your full name.');
      if (password.length < 6) return setError('Password must be at least 6 characters.');
      if (password !== confirm) return setError('The two passwords do not match.');
    }

    setError('');
    setBusy(true);
    try {
      if (isRegister) await register(name.trim(), mail, password);
      else await signIn(mail, password);
      nav('/');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const pw = strength(password);
  const strengthColor = ['bg-danger', 'bg-danger', 'bg-warning', 'bg-sky', 'bg-accent'][pw.score];

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {/* Brand side */}
      <aside className="relative hidden overflow-hidden border-r border-line/60 bg-surface/40 lg:flex lg:flex-col lg:justify-between lg:gap-6 lg:p-12 xl:px-16">
        <div aria-hidden="true" className="dot-grid absolute inset-0 opacity-70 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />

        <div className="relative flex items-center gap-3">
          <LogoMark size={42} />
          <Wordmark />
        </div>

        <div className="relative">
          <Constellation className="mx-auto -mb-8 -mt-6 w-full max-w-[22rem] 2xl:max-w-md" />
          <h2 className="display max-w-lg text-3xl leading-[1.08] xl:text-3xl">
            Turn any topic into a <span className="text-gradient">path you can walk.</span>
          </h2>
          <div className="mt-8 grid gap-3 xl:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }, i) => (
              <div key={title} className={`rise rise-${i + 1} glass rounded-2xl p-4`}>
                <Icon size={18} className="text-accent" />
                <div className="mt-2 text-sm font-bold text-fg">{title}</div>
                <div className="mt-1 text-xs leading-relaxed text-fg-muted">{text}</div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-fg-subtle">Your progress is saved to your account.</p>
      </aside>

      {/* Form side */}
      <main className="relative flex items-center justify-center overflow-hidden p-6 sm:p-8">
        <div key={mode} className="page-enter relative w-full max-w-md">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <LogoMark size={38} />
            <Wordmark />
          </div>

          {/* Login / register switch */}
          <div className="mb-8 grid grid-cols-2 rounded-full border border-line bg-surface-2/60 p-1 text-sm font-semibold">
            <Link to="/login" className={`rounded-full py-2 text-center transition ${!isRegister ? 'bg-accent text-on-accent shadow-glow' : 'text-fg-muted hover:text-fg'}`}>Log in</Link>
            <Link to="/register" className={`rounded-full py-2 text-center transition ${isRegister ? 'bg-accent text-on-accent shadow-glow' : 'text-fg-muted hover:text-fg'}`}>Create account</Link>
          </div>

          <p className="eyebrow mb-3">{isRegister ? 'Start forging' : 'Welcome back'}</p>
          <h1 className="page-title">{isRegister ? 'Create your account' : 'Continue your journey'}</h1>
          <p className="mb-8 mt-3 text-fg-muted">
            {isRegister ? 'A few details and your first learning path is one click away.' : 'Sign in to pick up right where you left off.'}
          </p>

          <form onSubmit={submit} className="space-y-4" noValidate>
            {isRegister && (
              <Field label="Full name" icon={User}>
                <input className="input !pl-11" placeholder="Your full name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
            )}
            <Field label="Email" icon={Mail}>
              <input className="input !pl-11" placeholder="you@example.com" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label="Password" icon={Lock}>
              <input
                className="input !pl-11 !pr-12"
                type={showPw ? 'text' : 'password'}
                placeholder={isRegister ? 'At least 6 characters' : 'Your password'}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPw(!showPw)}
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-fg-subtle transition hover:bg-surface-2 hover:text-fg"
                aria-label={showPw ? 'Hide password' : 'Show password'}
                aria-pressed={showPw}
              >
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </Field>
            {isRegister && password && (
              <div className="flex items-center gap-3" aria-live="polite">
                <div className="flex flex-1 gap-1">
                  {[1, 2, 3, 4].map((i) => (
                    <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i <= pw.score ? strengthColor : 'bg-surface-2'}`} />
                  ))}
                </div>
                <span className="w-16 text-right text-xs font-semibold text-fg-subtle">{pw.label}</span>
              </div>
            )}
            {isRegister && (
              <Field label="Confirm password" icon={Lock}>
                <input className="input !pl-11" placeholder="Type it again" type={showPw ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              </Field>
            )}

            {error && (
              <p role="alert" className="notice-danger page-enter">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                {error}
              </p>
            )}

            <button type="submit" className="btn group w-full !py-3 text-[0.95rem]" disabled={busy}>
              {busy ? <Loader2 size={18} className="animate-spin" /> : null}
              {busy ? 'Please wait...' : isRegister ? 'Create account' : 'Log in'}
              {!busy && <ArrowRight size={18} className="transition group-hover:translate-x-1" />}
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-fg-muted">
            {isRegister ? 'Already have an account? ' : 'New to Mind Forge AI? '}
            <Link className="font-bold text-accent hover:underline" to={isRegister ? '/login' : '/register'}>
              {isRegister ? 'Log in' : 'Create an account'}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
