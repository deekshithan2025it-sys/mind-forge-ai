// Offline translations, without AI: the interface text is translated by files that ship with the
// app (src/i18n/<code>.json, English text -> translated text). The app never translates at run time.
//
//   node scripts/i18n.cjs check   Lists interface texts that a language file does not have yet.
//   node scripts/i18n.cjs prune   Removes entries for text the app no longer shows.
//
// To add a missing text, add a line to each language file: "English text": "translated text".
// Translations are written and checked by people. "{0}", "{1}" stand for values filled in when the
// app runs (keep them in the translation); other numbers are matched automatically.
const fs = require('fs');
const path = require('path');

const FRONT = path.resolve(__dirname, '..');
const ts = require(path.join(FRONT, 'node_modules/typescript'));
const SRC = path.join(FRONT, 'src');
const I18N = path.join(SRC, 'i18n');
// Interview questions come from the backend and are shown as they are (when the backend is checked out beside it).
const QUESTIONS = path.resolve(FRONT, '../backend/app/data/questions.json');
// Topic notes and streams shown on the New Journey page ({topic} becomes {0}).
const CLASSIFIER = path.resolve(FRONT, '../backend/app/data/classifier.json');
const LANGS = { Tamil: 'ta', Hindi: 'hi', Malayalam: 'ml', Telugu: 'te', French: 'fr' };
const KEEP = new Set(['Mind Forge', 'Mind Forge AI Academy', 'MindForge AI', 'MindForge', 'Nova', 'Valkyrie', 'Python', 'SQL', 'AI', 'English', 'ApiError',
  // shown as they are in every language
  'Français (French)', 'px', 'Q{0} ·', 'Q{0} · {1}/10', 'const answer = await listen();', '. Task feedback: {0}',
  // the suggested file name of a downloaded certificate
  'Mind Forge AI Certificate - {0} - {1}']);
const found = new Map(); // text -> first file

const SKIP_ATTRS = new Set(['className', 'key', 'to', 'href', 'type', 'id', 'name', 'role', 'htmlFor', 'src', 'value', 'd', 'viewBox', 'fill', 'stroke', 'path', 'element', 'accept', 'autoComplete', 'inputMode', 'target', 'rel', 'method', 'lang', 'dir', 'download', 'pattern', 'size', 'strokeWidth', 'mode', 'variant', 'tone', 'kind', 'as', 'icon', 'color', 'style', 'sizes']);
// Prompts sent to the AI are not shown on screen.
const SKIP_FILES = /(aiCurriculum|grader|llm|rag|classify|piperEngine|piperWorker|piperVoice)\.ts$/;

const clean = (s) => s.replace(/\s+/g, ' ').trim();
const hasLetters = (s) => /\p{L}/u.test(s);

function looksLikeUi(s, onScreen) {
  if (!hasLetters(s) || s.length < 2 || s.length > 400) return false;
  // A plain word written as text on screen ("overall", "lessons") is a label.
  if (onScreen && /^\p{L}+$/u.test(s)) return !KEEP.has(s);
  if (/^[a-z0-9_.\-/:#@%[\]!]+$/.test(s)) return false; // identifiers, keys, paths, single class names
  if (/^(https?:|\/|\.\/|data:|mailto:)/.test(s)) return false;
  if (/[{}<>]|=>|\bfunction\b|\$\{/.test(s.replace(/\{\d+\}/g, "").replace(/ > /g, " "))) return false; // " > " is a menu path, not code
  if (!hasLetters(s.replace(/\{\d+\}/g, ""))) return false;
  if (KEEP.has(s)) return false; // names that stay as they are
  if (/(sans-serif|serif|monospace)$|^M[\d .]|prefers-|^\.[a-z]+,/.test(s)) return false; // fonts, SVG paths, CSS
  if (/^(translate\(|rotate\(|scale\(|xMid|Bearer )|^[a-z]+,[a-z]+,/.test(s)) return false; // SVG transforms, headers, selectors
  if (/^#[0-9a-f]{3,8}$/i.test(s)) return false; // colours
  const words = s.split(' ').filter((w) => !/^\{\d+\}$/.test(w));
  // Tailwind class lists: lowercase tokens, several with - or :
  if (words.length > 1 && words.every((w) => /^[!a-z0-9\-:/[\].%#_]+$/.test(w)) && words.some((w) => /[-:]/.test(w))) return false;
  if (/^[a-z]+(-[a-z]+)+$/.test(s)) return false;
  // a single lowercase word is usually a key ('completed'), not a label
  if (words.length === 1 && /^[a-z]/.test(s) && !onScreen) return false;
  return true;
}

function add(text, file, onScreen = false) {
  const t = clean(text);
  if (!looksLikeUi(t, onScreen)) return;
  if (!found.has(t)) found.set(t, file);
}

// A template literal as a pattern: `Lesson ${n} of 10` -> "Lesson {0} of 10".
function templatePattern(node) {
  let out = node.head.text;
  node.templateSpans.forEach((span, i) => {
    out += `{${i}}` + span.literal.text;
  });
  return out;
}

function jsxAttrName(node) {
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isJsxAttribute(p)) return p.name.getText();
    if (ts.isJsxElement(p) || ts.isJsxSelfClosingElement(p) || ts.isCallExpression(p) || ts.isBlock(p)) return null;
  }
  return null;
}

function inSkippedContext(node) {
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p)) return true;
    if (ts.isPropertyAssignment(p) && p.name === node) return true;
    if (ts.isElementAccessExpression(p)) return true;
    if (ts.isCallExpression(p)) {
      const callee = p.expression.getText();
      if (/(^|\.)(querySelector|querySelectorAll|getItem|setItem|removeItem|addEventListener|removeEventListener|closest|matches|getAttribute|setAttribute|createElement|startsWith|endsWith|includes|split|replace|join|test|match|request|get|post|put|patch|del|fetch|cn|clsx|navigate|nav|toLocaleString|toLocaleDateString|padStart)$/.test(callee)) return true;
    }
    if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken].includes(p.operatorToken.kind)) return true;
    if (ts.isCaseClause(p)) return true;
    if (ts.isTypeNode(p)) return true;
    if (ts.isBlock(p) || ts.isSourceFile(p)) return false;
  }
  return false;
}

// Children of an element that holds only text and {expressions}: the translator reads them as one sentence.
function jsxSentence(children) {
  let out = '';
  let n = 0;
  let hasText = false;
  for (const c of children) {
    if (ts.isJsxText(c)) {
      out += c.text;
      if (clean(c.text)) hasText = true;
    } else if (ts.isJsxExpression(c)) {
      if (!c.expression) continue;
      if (ts.isStringLiteral(c.expression)) out += c.expression.text;
      else out += `{${n++}}`;
    } else return null;
  }
  return hasText && n > 0 ? out : null;
}

// An element always marked data-no-translate is shown as it is, with everything inside it.
// (One marked only sometimes, data-no-translate={cond ? true : undefined}, is still read.)
function noTranslate(node) {
  const el = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : null;
  return !!el && el.attributes.properties.some((a) => {
    if (!ts.isJsxAttribute(a) || a.name.getText() !== 'data-no-translate') return false;
    const v = a.initializer;
    return !v || ts.isStringLiteral(v) || (ts.isJsxExpression(v) && v.expression?.kind === ts.SyntaxKind.TrueKeyword);
  });
}

function visit(node, file) {
  if (noTranslate(node)) return;
  if (ts.isJsxText(node)) add(node.text, file, true);
  else if ((ts.isJsxElement(node) || ts.isJsxFragment(node)) && node.children.length) {
    const s = jsxSentence(node.children);
    if (s) add(s, file);
  } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    const attr = jsxAttrName(node);
    if (attr && (SKIP_ATTRS.has(attr) || attr.startsWith('data-') || attr.startsWith('aria-') && attr !== 'aria-label')) return;
    if (!inSkippedContext(node)) add(node.text, file);
  } else if (ts.isTemplateExpression(node)) {
    const attr = jsxAttrName(node);
    if (!(attr && SKIP_ATTRS.has(attr)) && !inSkippedContext(node)) add(templatePattern(node), file);
  }
  ts.forEachChild(node, (c) => visit(c, file));
}

function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) {
      if (f !== 'i18n') walk(p);
    } else if (/\.(tsx?|ts)$/.test(f) && !/\.d\.ts$/.test(f) && !SKIP_FILES.test(f)) {
      const sf = ts.createSourceFile(p, fs.readFileSync(p, 'utf8'), ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
      visit(sf, path.relative(SRC, p));
    }
  }
}
walk(SRC);

function extract() {
  walk(SRC);
  if (fs.existsSync(QUESTIONS)) {
    for (const q of JSON.parse(fs.readFileSync(QUESTIONS, 'utf8'))) {
      for (const v of [q.text, q.modelAnswer]) if (typeof v === 'string' && !found.has(clean(v))) found.set(clean(v), 'questions.json');
    }
  }
  if (fs.existsSync(CLASSIFIER)) {
    const c = JSON.parse(fs.readFileSync(CLASSIFIER, 'utf8'));
    for (const v of Object.values(c.messages ?? {})) if (typeof v === 'string') found.set(clean(v.replace(/\{topic\}/g, '{0}')), 'classifier.json');
    for (const list of Object.values(c.subjectTracks ?? {})) for (const v of list) found.set(clean(v), 'classifier.json');
  }
  return [...found.keys()].sort();
}

const readDict = (code) => {
  const file = path.join(I18N, `${code}.json`);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
};
const texts = extract();
if (process.argv[2] === 'prune') {
  const wanted = new Set(texts);
  for (const code of Object.values(LANGS)) {
    const dict = readDict(code);
    const keep = Object.keys(dict).filter((k) => wanted.has(k)).sort();
    console.log(`${code}: removed ${Object.keys(dict).length - keep.length}`);
    fs.writeFileSync(path.join(I18N, `${code}.json`), JSON.stringify(Object.fromEntries(keep.map((k) => [k, dict[k]])), null, 1) + '\n');
  }
}
let missing = 0;
for (const [lang, code] of Object.entries(LANGS)) {
  const dict = readDict(code);
  const left = texts.filter((t) => !(t in dict));
  missing += left.length;
  console.log(`${lang}: ${Object.keys(dict).length} entries, ${left.length} missing`);
  left.slice(0, 20).forEach((t) => console.log(`   ${t.slice(0, 100)}`));
}
console.log(`${texts.length} interface texts found.`);
process.exitCode = missing ? 1 : 0;
