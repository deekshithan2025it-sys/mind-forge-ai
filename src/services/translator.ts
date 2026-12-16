// Translates the whole interface into the language chosen in Settings, using the AI on the server.
//
// It works on what is on screen: every visible text (and placeholder, title and aria-label) is
// translated in place, and new text is translated as it appears. The English text is remembered,
// so React can keep updating it and switching back to English restores it exactly.
// Code, what the learner types, and anything marked data-no-translate are left as they are.
import { api, hasToken } from './api';
import { inLanguageScript } from './language';

export const LANGUAGE_OPTIONS: { value: string; label: string; code: string }[] = [
  { value: 'English', label: 'English', code: 'en' },
  { value: 'Tamil', label: 'தமிழ் (Tamil)', code: 'ta' },
  { value: 'Hindi', label: 'हिन्दी (Hindi)', code: 'hi' },
  { value: 'Malayalam', label: 'മലയാളം (Malayalam)', code: 'ml' },
  { value: 'Telugu', label: 'తెలుగు (Telugu)', code: 'te' },
  { value: 'French', label: 'Français (French)', code: 'fr' },
];

const SKIP = 'script,style,noscript,pre,code,textarea,input,select option:not([value]),[data-no-translate],[translate="no"],[contenteditable="true"]';
const ATTRIBUTES = ['placeholder', 'title', 'aria-label'];
const HAS_LETTERS = /\p{L}/u;
const MAX_TEXT = 5000;
const BATCH = 40;
const MAX_IN_FLIGHT = 3;
// A text the server could not translate is tried again a few times before it is left in English.
const MAX_ATTEMPTS = 3;
const RETRY_MS = 15_000;
const CACHE_LIMIT = 5000;

// For each translated text node: its English text, and the value this translator last put there.
interface Saved {
  orig: string;
  set: string;
}
const texts = new WeakMap<Text, Saved>();
const attrs = new WeakMap<Element, Map<string, Saved>>();
const touchedTexts = new Set<Text>();
const touchedAttrs = new Set<Element>();

let language = 'English';
let cache = new Map<string, string>();
const pending = new Set<string>();
const requested = new Set<string>();
const attempts = new Map<string, number>();
let inFlight = 0;
let observer: MutationObserver | null = null;
let flushTimer: number | undefined;
let passTimer: number | undefined;
let pausedUntil = 0;
const dirty = new Set<Node>();

// v2: earlier versions could keep English text as if it were the translation, so their caches are dropped.
const cacheKey = (lang: string) => `mindforge-translations-v2-${lang}`;
const oldCacheKey = (lang: string) => `mindforge-translations-${lang}`;

function loadCache(lang: string): Map<string, string> {
  try {
    localStorage.removeItem(oldCacheKey(lang));
    return new Map(Object.entries(JSON.parse(localStorage.getItem(cacheKey(lang)) ?? '{}') as Record<string, string>));
  } catch {
    return new Map();
  }
}

let saveTimer: number | undefined;
function saveCache(): void {
  window.clearTimeout(saveTimer);
  const lang = language;
  saveTimer = window.setTimeout(() => {
    try {
      const entries = Array.from(cache.entries()).slice(-CACHE_LIMIT);
      localStorage.setItem(cacheKey(lang), JSON.stringify(Object.fromEntries(entries)));
    } catch {
      // Storage full: the server cache still makes translations quick.
    }
  }, 1000);
}

const translatable = (s: string) => s.trim().length > 0 && s.length <= MAX_TEXT && HAS_LETTERS.test(s);

function skipped(el: Element | null): boolean {
  return !el || el.closest(SKIP) !== null;
}

// The translation of a text, keeping its leading and trailing spaces; undefined if not known yet.
function lookup(source: string): string | undefined {
  const core = source.trim();
  // Text already in the language's own script (a lesson written in Tamil, an AI answer) stays as it is.
  if (!translatable(core) || inLanguageScript(core, language)) return source;
  const found = cache.get(core);
  if (found === undefined) {
    if (!requested.has(core)) pending.add(core);
    return undefined;
  }
  return source.slice(0, source.length - source.trimStart().length) + found + source.slice(source.trimEnd().length);
}

// The English text of a node: if React (or anything else) changed it since we last set it, that is the new English.
function original(node: Text): string {
  const value = node.nodeValue ?? '';
  const rec = texts.get(node);
  if (rec && value === rec.set) return rec.orig;
  texts.set(node, { orig: value, set: value });
  touchedTexts.add(node);
  return value;
}

function put(node: Text, value: string): void {
  const rec = texts.get(node);
  if (rec) rec.set = value;
  if (node.nodeValue !== value) node.nodeValue = value;
}

// Translates the text directly inside one element. When the element holds only text (React often
// splits "3 of 10 answered" into several pieces), the pieces are translated together as one sentence.
function translateElementText(el: Element): void {
  if (skipped(el)) return;
  const nodes = Array.from(el.childNodes).filter((n): n is Text => n.nodeType === Node.TEXT_NODE);
  if (nodes.length === 0) return;
  const onlyText = nodes.length === el.childNodes.length;
  const filled = nodes.filter((n) => original(n).trim());
  if (onlyText && filled.length > 1) {
    const source = nodes.map(original).join('');
    const translated = lookup(source);
    if (translated === undefined) {
      nodes.forEach((n) => put(n, original(n)));
      return;
    }
    nodes.forEach((n, i) => put(n, i === 0 ? translated : ''));
    return;
  }
  for (const n of nodes) {
    const source = original(n);
    const translated = lookup(source);
    put(n, translated ?? source);
  }
}

function translateAttributes(el: Element): void {
  if (skipped(el) && !(el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement)) return;
  if (el.closest('[data-no-translate]')) return;
  for (const name of ATTRIBUTES) {
    const value = el.getAttribute(name);
    if (value === null) continue;
    let map = attrs.get(el);
    if (!map) {
      map = new Map();
      attrs.set(el, map);
      touchedAttrs.add(el);
    }
    let rec = map.get(name);
    if (!rec || value !== rec.set) {
      rec = { orig: value, set: value };
      map.set(name, rec);
    }
    const translated = lookup(rec.orig) ?? rec.orig;
    rec.set = translated;
    if (value !== translated) el.setAttribute(name, translated);
  }
}

function translateTree(root: Node): void {
  if (language === 'English') return;
  const start = root.nodeType === Node.ELEMENT_NODE ? (root as Element) : root.parentElement;
  if (!start) return;
  if (skipped(start)) {
    translateAttributes(start);
    return;
  }
  // Every element that holds text directly, leaving out code, inputs and anything marked data-no-translate.
  const visit = (el: Element) => {
    let hasText = false;
    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) hasText = true;
      else if (child.nodeType === Node.ELEMENT_NODE && !(child as Element).matches(SKIP)) visit(child as Element);
    }
    if (hasText) translateElementText(el);
  };
  visit(start);
  translateAttributes(start);
  start.querySelectorAll(ATTRIBUTES.map((a) => `[${a}]`).join(',')).forEach(translateAttributes);
  if (pending.size) scheduleFlush();
}

function schedulePass(): void {
  window.clearTimeout(passTimer);
  passTimer = window.setTimeout(() => {
    const roots = Array.from(dirty);
    dirty.clear();
    roots.forEach((r) => r.isConnected && translateTree(r));
  }, 30);
}

function scheduleFlush(): void {
  window.clearTimeout(flushTimer);
  flushTimer = window.setTimeout(flush, 120);
}

// Sends the texts still waiting for a translation to the server, in batches.
async function flush(): Promise<void> {
  if (language === 'English' || !hasToken() || Date.now() < pausedUntil || pending.size === 0) return;
  // A few small requests at once: the first parts of a page appear quickly while the rest follow.
  if (inFlight >= MAX_IN_FLIGHT) return;
  const lang = language;
  const batch = Array.from(pending).slice(0, BATCH);
  batch.forEach((t) => {
    pending.delete(t);
    requested.add(t);
  });
  inFlight++;
  if (pending.size) scheduleFlush();
  try {
    const { translations, missing = [] } = await api.translate({ language: lang, texts: batch });
    if (lang !== language) return;
    // Texts the server could not translate this time are asked for again shortly, not kept in English.
    const failed = new Set(missing);
    const retry: string[] = [];
    batch.forEach((t, i) => {
      if (failed.has(i)) {
        const tries = (attempts.get(t) ?? 0) + 1;
        attempts.set(t, tries);
        if (tries < MAX_ATTEMPTS) {
          retry.push(t);
          return;
        }
      }
      cache.set(t, translations[i] ?? t);
    });
    if (retry.length) {
      window.setTimeout(() => {
        if (lang !== language) return;
        retry.forEach((t) => {
          requested.delete(t);
          pending.add(t);
        });
        scheduleFlush();
      }, RETRY_MS);
    }
    saveCache();
    dirty.add(document.body);
    schedulePass();
  } catch {
    // AI unavailable or offline: try these texts again in a minute; the page stays in English meanwhile.
    batch.forEach((t) => {
      requested.delete(t);
      pending.add(t);
    });
    pausedUntil = Date.now() + 60_000;
    window.setTimeout(scheduleFlush, 60_000);
  } finally {
    inFlight--;
    if (pending.size && Date.now() >= pausedUntil) scheduleFlush();
  }
}

// Puts every translated text back into English.
function restoreEnglish(): void {
  touchedTexts.forEach((node) => {
    const rec = texts.get(node);
    if (rec && node.isConnected && node.nodeValue === rec.set) node.nodeValue = rec.orig;
    texts.delete(node);
  });
  touchedTexts.clear();
  touchedAttrs.forEach((el) => {
    attrs.get(el)?.forEach((rec, name) => {
      if (el.getAttribute(name) === rec.set) el.setAttribute(name, rec.orig);
    });
    attrs.delete(el);
  });
  touchedAttrs.clear();
}

export function setTranslationLanguage(next: string): void {
  const option = LANGUAGE_OPTIONS.find((o) => o.value === next) ?? LANGUAGE_OPTIONS[0];
  if (option.value === language) {
    if (language !== 'English') {
      // Signed in since the last call: translate anything that was waiting.
      dirty.add(document.body);
      schedulePass();
    }
    return;
  }
  observer?.disconnect();
  observer = null;
  restoreEnglish();
  pending.clear();
  requested.clear();
  attempts.clear();
  pausedUntil = 0;
  language = option.value;
  document.documentElement.lang = option.code;
  if (language === 'English') return;

  cache = loadCache(language);
  observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === 'childList') m.addedNodes.forEach((n) => dirty.add(n));
      else dirty.add(m.target);
    }
    schedulePass();
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
  translateTree(document.body);
}

export function currentTranslationLanguage(): string {
  return language;
}

// Translates texts into a language for use outside the page (for example reading aloud), using the
// same caches as the page. Texts that cannot be translated right now come back unchanged.
export async function translateTexts(texts: string[], target: string = language): Promise<string[]> {
  if (target === 'English' || !hasToken()) return texts;
  const local = target === language ? cache : loadCache(target);
  const missing = Array.from(new Set(texts.map((t) => t.trim()).filter((t) => translatable(t) && !inLanguageScript(t, target) && !local.has(t))));
  for (let i = 0; i < missing.length; i += BATCH) {
    const batch = missing.slice(i, i + BATCH);
    try {
      const { translations, missing = [] } = await api.translate({ language: target, texts: batch });
      const failed = new Set(missing);
      batch.forEach((t, k) => {
        if (!failed.has(k)) local.set(t, translations[k] ?? t);
      });
    } catch {
      break;
    }
  }
  if (target === language) saveCache();
  return texts.map((t) => local.get(t.trim()) ?? t);
}
