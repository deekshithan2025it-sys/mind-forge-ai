import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

// Copies a whole chat answer to the clipboard.
export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked by the browser; nothing to do.
    }
  }
  return (
    <button type="button" onClick={copy} className="flex items-center gap-1 text-xs text-fg-subtle hover:text-fg" aria-label="Copy answer">
      {copied ? <Check size={13} /> : <Copy size={13} />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}
