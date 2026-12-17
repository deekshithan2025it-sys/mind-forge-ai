import { useEffect, useState } from 'react';
import { Check, Download, Loader2, Trash2, Volume2, X } from 'lucide-react';
import { builtInSupported, builtInVoice, clearVoiceStatus, ENGINE_MB, prepareVoice, removeVoice, storedVoices, useVoiceStatus, VOICE_CREDITS } from '../services/piperVoice';
import { deviceVoice } from '../services/speech';
import { speechLangFor } from '../services/language';

// Shown at the bottom of any page while a built-in voice downloads, or when it could not.
export function VoiceStatusBanner() {
  const status = useVoiceStatus();
  if (!status) return null;
  return (
    <div role="status" className="fixed bottom-4 right-4 z-50 w-80 rounded-2xl border border-line bg-surface p-4 text-sm shadow-lg">
      {status.phase === 'downloading' ? (
        <>
          <div className="flex items-center gap-2 font-semibold text-fg">
            <Loader2 size={16} className="animate-spin text-accent" />
            <span>Downloading the voice for reading aloud</span>
          </div>
          <p className="mt-1 text-xs text-fg-muted">This happens once. Afterwards it works without the internet.</p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full bg-accent transition-all" style={{ width: `${status.percent ?? 0}%` }} />
          </div>
          <div className="mt-1 text-right text-xs text-fg-subtle" data-no-translate>{status.percent ?? 0}%</div>
        </>
      ) : (
        <div className="flex items-start gap-2">
          <p className="flex-1 text-ember">
            {status.message === 'offline'
              ? 'The voice for reading aloud is not on this device yet. Connect to the internet once to download it.'
              : 'The voice for reading aloud could not be downloaded. Please try again.'}
          </p>
          <button type="button" className="text-fg-subtle hover:text-fg" aria-label="Close" onClick={clearVoiceStatus}>
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

// Settings: which voice reads the chosen language aloud, and the built-in voice download.
export function BuiltInVoicePanel({ language }: { language: string }) {
  const status = useVoiceStatus();
  const [stored, setStored] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const voice = builtInVoice(language);
  const onDevice = deviceVoice(speechLangFor(language));

  useEffect(() => {
    let live = true;
    storedVoices()
      .then((list) => live && setStored(list))
      .catch(() => live && setStored([]));
    return () => {
      live = false;
    };
  }, [language, busy]);

  if (language === 'English' || !voice) return null;
  const isStored = stored?.includes(language) ?? false;
  const downloading = status?.phase === 'downloading' && status.language === language;
  // The engine is downloaded with the first voice only.
  const size = voice.mb + (stored && stored.length > 0 ? 0 : ENGINE_MB);

  async function download() {
    setBusy(true);
    try {
      await prepareVoice(language);
    } catch {
      // shown by the status banner
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    try {
      await removeVoice(language);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-line/70 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-fg">
        <Volume2 size={16} className="text-accent" />
        <span>Voice for reading aloud</span>
      </div>
      {onDevice?.localService ? (
        <p className="notice-accent !text-xs">This device has its own voice for this language, so it is used for reading aloud.</p>
      ) : !builtInSupported() ? (
        <p className="notice-warning !text-xs">This browser cannot run the built-in voice. Use a recent Chrome, Edge, Firefox or Safari.</p>
      ) : isStored ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="notice-accent !text-xs flex-1">
            <Check size={14} className="mt-0.5 shrink-0" />
            The built-in voice for this language is on this device, so reading aloud works without the internet.
          </p>
          <button type="button" className="btn-ghost !text-xs" disabled={busy} onClick={remove}>
            <Trash2 size={14} />Remove voice
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-fg-muted">
            This device has no voice for this language, so the app uses its built-in voice. It is downloaded the first time you use Read aloud ({size} MB), then it works without the internet.
          </p>
          <button type="button" className="btn-secondary !text-xs" disabled={busy || downloading} onClick={download}>
            {downloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            {downloading ? 'Downloading...' : 'Download voice now'}
          </button>
        </div>
      )}
      <p className="text-[11px] leading-relaxed text-fg-subtle" data-no-translate>{VOICE_CREDITS}</p>
    </div>
  );
}
