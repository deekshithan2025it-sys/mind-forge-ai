// Shows the whole interface in the language chosen in Settings, without the internet and without AI.
//
// The translations are files that ship with the app (src/i18n/<code>.json): English text -> translated
// text. Each visible text (and placeholder, title and aria-label) is looked up there and replaced on
// screen, and new text is translated as it appears. The English text is remembered, so React can keep
// updating it and switching back to English restores it exactly.
// Numbers are filled in: the entry "Lesson {0} of {1}" also translates "Lesson 3 of 10".
// Code, what the learner types, and anything marked data-no-translate are left as they are. Text that
// is not in the files (a lesson written in English, an email address) stays as it is.
// To add new interface text to the files, see scripts/i18n.cjs.
import { inLanguageScript } from './language';

export const LANGUAGE_OPTIONS: { value: string; label: string; code: string }[] = [
  { value: 'English', label: 'English', code: 'en' },
  { value: 'Tamil', label: 'தமிழ் (Tamil)', code: 'ta' },
  { value: 'Hindi', label: 'हिन्दी (Hindi)', code: 'hi' },
  { value: 'Malayalam', label: 'മലയാളം (Malayalam)', code: 'ml' },
  { value: 'Telugu', label: 'తెలుగు (Telugu)', code: 'te' },
  { value: 'French', label: 'Français (French)', code: 'fr' },
];

type Dict = Record<string, string>;

// Each language is its own file, loaded when it is chosen (the others follow quietly, so the
// language can still be changed without a connection).
const LOADERS: Record<string, () => Promise<{ default: Dict }>> = {
  Tamil: () => import('../i18n/ta.json'),
  Hindi: () => import('../i18n/hi.json'),
  Malayalam: () => import('../i18n/ml.json'),
  Telugu: () => import('../i18n/te.json'),
  French: () => import('../i18n/fr.json'),
};

const SKIP = 'script,style,noscript,pre,code,textarea,input,select option:not([value]),[data-no-translate],[translate="no"],[contenteditable="true"]';
const ATTRIBUTES = ['placeholder', 'title', 'aria-label'];
const HAS_LETTERS = /\p{L}/u;
const MAX_TEXT = 5000;

// ---- The translation files ----

// An entry with its numbers taken out: "Lesson {0} of 10" -> shape "Lesson {#} of {#}", with the
// parts {0} (a number filled in later) and "10" (a number that must match).
interface Pattern {
  parts: (number | string)[];
  value: string;
}
interface Loaded {
  exact: Map<string, string>;
  patterns: Map<string, Pattern[]>;
}
const NUMBERS = /\{(\d+)\}|\d+(?:[.,]\d+)?/g;
const loaded = new Map<string, Loaded>();
const loading = new Map<string, Promise<Loaded | null>>();

function shapeOf(text: string): { shape: string; parts: (number | string)[] } {
  const parts: (number | string)[] = [];
  const shape = text.replace(NUMBERS, (m, slot?: string) => {
    parts.push(slot !== undefined ? Number(slot) : m);
    return '{#}';
  });
  return { shape, parts };
}

function index(dict: Dict): Loaded {
  const exact = new Map<string, string>();
  const patterns = new Map<string, Pattern[]>();
  for (const [english, translated] of Object.entries(dict)) {
    if (!/\{\d+\}/.test(english)) exact.set(english, translated);
    const { shape, parts } = shapeOf(english);
    if (parts.length === 0) continue;
    const list = patterns.get(shape) ?? [];
    list.push({ parts, value: translated });
    patterns.set(shape, list);
  }
  return { exact, patterns };
}

function loadLanguage(lang: string): Promise<Loaded | null> {
  const ready = loaded.get(lang);
  if (ready) return Promise.resolve(ready);
  const loader = LOADERS[lang];
  if (!loader) return Promise.resolve(null);
  let pending = loading.get(lang);
  if (!pending) {
    pending = loader()
      .then((m) => {
        const l = index(m.default);
        loaded.set(lang, l);
        return l;
      })
      .catch(() => {
        loading.delete(lang); // not downloaded yet (offline before it was ever loaded): try again later
        return null;
      });
    loading.set(lang, pending);
  }
  return pending;
}

// Looks a whole text up, filling in its numbers. Undefined when it is not in the file.
function lookupWhole(l: Loaded, text: string): string | undefined {
  const found = l.exact.get(text);
  if (found !== undefined) return found;
  const { shape, parts } = shapeOf(text);
  if (parts.length === 0) return undefined;
  for (const p of l.patterns.get(shape) ?? []) {
    if (p.parts.length !== parts.length) continue;
    const slots: string[] = [];
    const fits = p.parts.every((part, i) => {
      if (typeof part === 'string') return part === parts[i];
      slots[part] = String(parts[i]);
      return true;
    });
    if (!fits) continue;
    let ok = true;
    const value = p.value.replace(/\{(\d+)\}/g, (m, n: string) => {
      const v = slots[Number(n)];
      if (v === undefined) ok = false;
      return v ?? m;
    });
    if (ok) return value;
  }
  return undefined;
}

// A text made of several sentences ("Question 3. What is a compiler?") is translated sentence by
// sentence when the whole of it is not in the file: the longest run of sentences found wins.
function lookupSentences(l: Loaded, text: string): string | undefined {
  const sentences = text.match(/[^.!?।]+[.!?।]+["')\]]*\s*|[^.!?।]+$/g);
  if (!sentences || sentences.length < 2) return undefined;
  const out: string[] = [];
  let any = false;
  for (let i = 0; i < sentences.length; ) {
    let done = false;
    for (let j = sentences.length; j > i; j--) {
      const run = sentences.slice(i, j).join('').trim();
      const hit = lookupWhole(l, run);
      if (hit !== undefined) {
        out.push(hit);
        any = true;
        i = j;
        done = true;
        break;
      }
    }
    if (!done) {
      out.push(sentences[i].trim());
      i++;
    }
  }
  return any ? out.join(' ') : undefined;
}

// The translation of a text into a language, or undefined when the file does not have it
// (or the file is not loaded yet).
export function translationOf(text: string, lang: string = language): string | undefined {
  const core = text.trim();
  if (lang === 'English' || !core) return undefined;
  const l = loaded.get(lang);
  if (!l) return undefined;
  return lookupWhole(l, core) ?? lookupSentences(l, core);
}

// A text in the chosen language when the file has it, otherwise the text unchanged.
export function translateText(text: string, lang: string = language): string {
  return translationOf(text, lang) ?? text;
}

export function translationReady(lang: string = language): Promise<unknown> {
  return lang === 'English' ? Promise.resolve() : loadLanguage(lang);
}

// ---- Translating the page ----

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
let observer: MutationObserver | null = null;
let passTimer: number | undefined;
const dirty = new Set<Node>();

const translatable = (s: string) => s.trim().length > 0 && s.length <= MAX_TEXT && HAS_LETTERS.test(s);

function skipped(el: Element | null): boolean {
  return !el || el.closest(SKIP) !== null;
}

// The translation of a text, keeping its leading and trailing spaces; the text itself if not in the file.
function lookup(source: string): string {
  const core = source.trim();
  // Text already in the language's own script (a lesson written in Tamil, an AI answer) stays as it is.
  if (!translatable(core) || inLanguageScript(core, language)) return source;
  const found = translationOf(core);
  if (found === undefined) return source;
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
    if (translated !== source) {
      nodes.forEach((n, i) => put(n, i === 0 ? translated : ''));
      return;
    }
    // Not in the file as one sentence: translate the pieces one by one below.
  }
  for (const n of nodes) put(n, lookup(original(n)));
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
    const translated = lookup(rec.orig);
    rec.set = translated;
    if (value !== translated) el.setAttribute(name, translated);
  }
}

function translateTree(root: Node): void {
  if (language === 'English' || !loaded.has(language)) return;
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
}

function schedulePass(): void {
  window.clearTimeout(passTimer);
  passTimer = window.setTimeout(() => {
    const roots = Array.from(dirty);
    dirty.clear();
    for (const r of roots) {
      if (!r.isConnected) continue;
      try {
        translateTree(r);
      } catch (err) {
        // One part of the page failing must not leave the rest untranslated.
        console.error(err);
      }
    }
  }, 30);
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

let prefetched = false;
// Fetches the other languages' files in the background once the app is running, so the language
// can be changed later even without a connection.
function prefetchOthers(): void {
  if (prefetched) return;
  prefetched = true;
  window.setTimeout(() => Object.keys(LOADERS).forEach((lang) => void loadLanguage(lang)), 5000);
}

export function setTranslationLanguage(next: string): void {
  const option = LANGUAGE_OPTIONS.find((o) => o.value === next) ?? LANGUAGE_OPTIONS[0];
  if (option.value === language) return;
  observer?.disconnect();
  observer = null;
  restoreEnglish();
  language = option.value;
  document.documentElement.lang = option.code;
  if (language === 'English') return;

  const lang = language;
  observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === 'childList') m.addedNodes.forEach((n) => dirty.add(n));
      else dirty.add(m.target);
    }
    schedulePass();
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
  void loadLanguage(lang).then(() => {
    if (lang === language) translateTree(document.body);
  });
  prefetchOthers();
}

export function currentTranslationLanguage(): string {
  return language;
}
