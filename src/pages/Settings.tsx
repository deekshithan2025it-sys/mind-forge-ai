import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { FONT_FAMILY, setState, useAppState } from '../store';
import type { FontFamilyKey, ReadAloudAccent, Settings as SettingsT, UserPreferences } from '../types';
import { accentStatus, speak } from '../services/speech';

const LANGUAGES = ['English', 'Tamil', 'Hindi', 'Malayalam', 'Telugu', 'French'];
const FONT_SIZES = [14, 16, 18, 20];
const FONT_TYPES: { value: FontFamilyKey; label: string }[] = [
  { value: 'default', label: 'Inter / system sans-serif (default)' },
  { value: 'serif', label: 'Georgia (serif)' },
  { value: 'palatino', label: 'Palatino (book serif)' },
  { value: 'verdana', label: 'Verdana (wide sans-serif)' },
  { value: 'trebuchet', label: 'Trebuchet MS (friendly sans-serif)' },
  { value: 'arial', label: 'Arial (classic sans-serif)' },
  { value: 'mono', label: 'Consolas (monospace)' },
  { value: 'courier', label: 'Courier New (typewriter)' },
];
const ACCENTS: { code: ReadAloudAccent; label: string }[] = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'en-IN', label: 'English (India)' },
  { code: 'en-AU', label: 'English (Australia)' },
];
const ACCENT_MESSAGE = {
  exact: 'A voice for this accent is installed on this device.',
  similar: 'This device has no voice for this accent, so a similar English voice is used. Accent voices can be added in your system speech settings (Windows: Settings > Time & language > Speech).',
  none: 'No English voice was found on this device, so the browser default is used.',
};

function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description: string }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex w-full items-center justify-between gap-6 text-left" aria-pressed={checked}>
      <div>
        <div className="font-medium text-white">{label}</div>
        <div className="mt-1 text-sm text-slate-400">{description}</div>
      </div>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-purple-600' : 'bg-slate-600'}`}>
        <span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${checked ? 'left-6' : 'left-1'}`} />
      </span>
    </button>
  );
}

export function Settings() {
  const { settings, preferences } = useAppState();
  // Browsers load speech voices asynchronously; re-render when they are ready.
  const [, setVoicesVersion] = useState(0);

  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const onChange = () => setVoicesVersion((v) => v + 1);
    window.speechSynthesis.addEventListener('voiceschanged', onChange);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', onChange);
  }, []);

  const updateSettings = (patch: Partial<SettingsT>) => setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  const updatePrefs = (patch: Partial<UserPreferences>) => setState((s) => ({ ...s, preferences: { ...s.preferences, ...patch } }));
  const accent = accentStatus(preferences.readAloudAccent);

  const themeButton = (value: UserPreferences['theme'], icon: JSX.Element, label: string) => (
    <button
      type="button"
      onClick={() => updatePrefs({ theme: value })}
      className={`rounded-xl border p-4 text-sm transition ${preferences.theme === value ? 'border-purple-500 bg-purple-500/15 text-white' : 'border-white/10 text-slate-400 hover:bg-white/5'}`}
    >
      <div className="mb-2">{icon}</div>
      {label}
    </button>
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold text-white">Settings</h1>
        <p className="mt-1 text-slate-400">Changes apply immediately and are saved on this device.</p>
      </header>

      <section className="card max-w-2xl space-y-5">
        <div>
          <div className="mb-3 font-semibold text-white">Appearance</div>
          <div className="grid grid-cols-2 gap-3">
            {themeButton('dark', <Moon size={18} className="text-purple-400" />, 'Dark')}
            {themeButton('light', <Sun size={18} className="text-amber-400" />, 'Light')}
          </div>
        </div>
        <div className="space-y-5 border-t border-white/10 pt-5">
          <Toggle checked={preferences.readAloud} onChange={(readAloud) => updatePrefs({ readAloud })} label="Read aloud" description="Show the Read Aloud button on lessons." />
          <Toggle checked={preferences.voiceSearch} onChange={(voiceSearch) => updatePrefs({ voiceSearch })} label="Voice search" description="Show the voice search button in the sidebar and History." />
          <Toggle checked={preferences.largeText} onChange={(largeText) => updatePrefs({ largeText })} label="Large text" description="Increase text size by 4 pixels across the app." />
        </div>
      </section>

      <section className="card max-w-2xl space-y-4">
        <div className="font-semibold text-white">Read aloud accent</div>
        <div className="flex flex-wrap items-center gap-3">
          <select className="input max-w-xs" value={preferences.readAloudAccent} onChange={(e) => updatePrefs({ readAloudAccent: e.target.value as ReadAloudAccent })}>
            {ACCENTS.map((a) => <option key={a.code} value={a.code}>{a.label}</option>)}
          </select>
          <button type="button" className="btn-ghost" onClick={() => speak('Hello, this is how your lessons will sound.', undefined, preferences.readAloudAccent)}>
            Preview
          </button>
        </div>
        <p className="text-xs text-slate-400">{ACCENT_MESSAGE[accent]}</p>
      </section>

      <section className="card grid gap-5 md:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs text-slate-400">Language</label>
          <select className="input" value={settings.language} onChange={(e) => updateSettings({ language: e.target.value })}>
            {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Font size</label>
          <select className="input" value={settings.fontSize} onChange={(e) => updateSettings({ fontSize: Number(e.target.value) })}>
            {FONT_SIZES.map((f) => <option key={f} value={f}>{f}px</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Font type</label>
          <select className="input" value={settings.fontFamily} onChange={(e) => updateSettings({ fontFamily: e.target.value as FontFamilyKey })}>
            {FONT_TYPES.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>
        </div>
      </section>

      {settings.language !== 'English' && (
        <p className="card text-sm text-pink-200">
          {settings.language} is saved as your preference. Full interface translation is not included in this version, so the app stays in English for now.
        </p>
      )}

      <p style={{ fontSize: settings.fontSize + (preferences.largeText ? 4 : 0), fontFamily: FONT_FAMILY[settings.fontFamily] }} className="text-slate-300">
        Preview: the quick brown fox learns step by step.
      </p>
    </div>
  );
}
