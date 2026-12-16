import { useEffect, useState, type ReactNode } from 'react';
import { Accessibility, Languages, Moon, Palette, Play, Settings as SettingsIcon, Sun, Type, Volume2 } from 'lucide-react';
import { FONT_FAMILY, setPreferences, setSettings, useAppState } from '../store';
import type { FontFamilyKey, ReadAloudAccent, Settings as SettingsT, UserPreferences } from '../types';
import { accentStatus, speakText } from '../services/speech';
import { speechLangFor } from '../services/language';
import { PageHeader } from '../components/ui';
import { LANGUAGE_OPTIONS } from '../services/translator';

const FONT_SIZES = [14, 16, 18, 20];
const FONT_TYPES: { value: FontFamilyKey; label: string }[] = [
  { value: 'default', label: 'Plus Jakarta Sans (default)' },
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
    <button type="button" role="switch" onClick={() => onChange(!checked)} className="group flex w-full items-center justify-between gap-6 rounded-2xl p-3 text-left transition hover:bg-surface-2/50" aria-checked={checked}>
      <div>
        <div className="font-semibold text-fg">{label}</div>
        <div className="mt-0.5 text-sm text-fg-muted">{description}</div>
      </div>
      <span className={`relative h-7 w-12 shrink-0 rounded-full border transition duration-300 ${checked ? 'border-accent bg-accent shadow-glow' : 'border-line bg-surface-2'}`}>
        <span className={`absolute top-1 h-[1.125rem] w-[1.125rem] rounded-full shadow transition-all duration-300 ${checked ? 'left-6 bg-on-accent' : 'left-1 bg-fg-subtle'}`} />
      </span>
    </button>
  );
}

function Group({ icon: Icon, title, hint, children }: { icon: typeof Sun; title: string; hint: string; children: ReactNode }) {
  return (
    <section className="card grid gap-6 !p-6 sm:!p-8 md:grid-cols-[14rem_1fr]">
      <div>
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/15 text-accent"><Icon size={20} /></span>
        <h2 className="section-title mt-3">{title}</h2>
        <p className="mt-1 text-sm text-fg-subtle">{hint}</p>
      </div>
      <div className="min-w-0 space-y-4">{children}</div>
    </section>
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

  const updateSettings = (patch: Partial<SettingsT>) => setSettings(patch);
  const updatePrefs = (patch: Partial<UserPreferences>) => setPreferences(patch);
  // In another language, lessons and the interviewer use a voice for that language instead of an English accent.
  const otherLanguage = settings.language !== 'English';
  const accent = accentStatus(otherLanguage ? speechLangFor(settings.language) : preferences.readAloudAccent);
  const voiceMessage = otherLanguage
    ? accent === 'none'
      ? `This device has no ${settings.language} voice, so lessons may be read with another voice or not at all. ${settings.language} voices can be added in your system speech settings (Windows: Settings > Time & language > Speech > Add voices).`
      : `Lessons, AI answers and the interviewer are read aloud in ${settings.language}.`
    : ACCENT_MESSAGE[accent];

  const themeButton = (value: UserPreferences['theme'], icon: JSX.Element, label: string, preview: string) => {
    const on = preferences.theme === value;
    return (
      <button
        type="button"
        aria-pressed={on}
        onClick={() => updatePrefs({ theme: value })}
        className={`group overflow-hidden rounded-2xl border text-left transition ${on ? 'border-accent shadow-glow' : 'border-line hover:border-accent/40'}`}
      >
        <div className={`relative h-24 ${preview}`}>
          <div className="absolute left-3 top-3 h-14 w-10 rounded-lg bg-black/10" />
          <div className="absolute left-16 right-3 top-3 h-3 rounded-full bg-[#2de2b3]" />
          <div className="absolute left-16 right-8 top-9 h-2 rounded-full bg-black/15" />
          <div className="absolute left-16 right-12 top-[3.25rem] h-2 rounded-full bg-black/10" />
          <div className="absolute bottom-3 right-3 h-4 w-10 rounded-full bg-[#ff8a4c]" />
        </div>
        <div className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold ${on ? 'bg-accent/10 text-fg' : 'text-fg-muted'}`}>{icon}{label}</div>
      </button>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Preferences" icon={SettingsIcon} title="Settings" description="Changes apply immediately and are saved on this device." />

      <Group icon={Palette} title="Appearance" hint="Choose how Mind Forge AI looks.">
        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          {themeButton('dark', <Moon size={16} className="text-accent" />, 'Dark', 'bg-[#17181e]')}
          {themeButton('light', <Sun size={16} className="text-ember" />, 'Light', 'bg-[#f7f7f5]')}
        </div>
      </Group>

      <Group icon={Accessibility} title="Accessibility" hint="Reading and voice helpers.">
        <div className="-m-3 divide-y divide-line/60">
          <Toggle checked={preferences.readAloud} onChange={(readAloud) => updatePrefs({ readAloud })} label="Read aloud" description="Show the Read Aloud button on lessons." />
          <Toggle checked={preferences.voiceSearch} onChange={(voiceSearch) => updatePrefs({ voiceSearch })} label="Voice search" description="Show the voice search button in the sidebar and History." />
          <Toggle checked={preferences.largeText} onChange={(largeText) => updatePrefs({ largeText })} label="Large text" description="Increase text size by 4 pixels across the app." />
        </div>
      </Group>

      <Group icon={Volume2} title="Read aloud accent" hint="Voice used for lessons and the interviewer.">
        <div className="flex flex-wrap items-center gap-3">
          <select className="input max-w-xs" aria-label="Read aloud accent" value={preferences.readAloudAccent} onChange={(e) => updatePrefs({ readAloudAccent: e.target.value as ReadAloudAccent })}>
            {ACCENTS.map((a) => <option key={a.code} value={a.code}>{a.label}</option>)}
          </select>
          <button type="button" className="btn-secondary" onClick={() => speakText('Hello, this is how your lessons will sound.', undefined, preferences.readAloudAccent)}>
            <Play size={14} className="fill-current" />Preview
          </button>
        </div>
        <p className={accent === 'none' || (!otherLanguage && accent !== 'exact') ? 'notice-warning !text-xs' : 'notice-accent !text-xs'}>{voiceMessage}</p>
      </Group>

      <Group icon={Type} title="Language & text" hint="Interface language and reading comfort.">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="field-label" htmlFor="s-lang"><Languages size={11} className="mr-1 inline" />Language</label>
            <select id="s-lang" className="input" data-no-translate value={settings.language} onChange={(e) => updateSettings({ language: e.target.value })}>
              {LANGUAGE_OPTIONS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="s-size">Font size</label>
            <select id="s-size" className="input" value={settings.fontSize} onChange={(e) => updateSettings({ fontSize: Number(e.target.value) })}>
              {FONT_SIZES.map((f) => <option key={f} value={f}>{f}px</option>)}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="s-font">Font type</label>
            <select id="s-font" className="input" value={settings.fontFamily} onChange={(e) => updateSettings({ fontFamily: e.target.value as FontFamilyKey })}>
              {FONT_TYPES.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
            </select>
          </div>
        </div>
        {settings.language !== 'English' && (
          <p className="notice-accent !text-sm">
            The app is shown in {settings.language}. Text is translated by AI the first time it appears, so a few words may stay in English for a moment. Code and what you write are not translated, and Nova answers in {settings.language}.
          </p>
        )}
        <div className="rounded-2xl border border-dashed border-line p-4">
          <div className="field-label">Preview</div>
          <p style={{ fontSize: settings.fontSize + (preferences.largeText ? 4 : 0), fontFamily: FONT_FAMILY[settings.fontFamily] }} className="text-fg">
            The quick brown fox learns step by step.
          </p>
        </div>
      </Group>
    </div>
  );
}
