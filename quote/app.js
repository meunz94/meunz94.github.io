'use strict';
/* 발췌기 — 글 → 이미지. 저장: 설정·글은 이 기기(localStorage), 페어·테마는 서버. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

const API = location.hostname === 'vance.love' ? 'https://marinara.vance.zip/quote-api' : 'api';
const W = 1080;
const QUOTES = '"“”„‟「」『』«»';

const FONTS = [
  { id: 'pretendard', name: 'Pretendard', css: "'Pretendard', sans-serif" },
  { id: 'notoserif', name: 'Noto Serif KR', css: "'Noto Serif KR', serif" },
  { id: 'notosans', name: 'Noto Sans KR', css: "'Noto Sans KR', sans-serif" },
  { id: 'tangba', name: '탕바', css: "'Tangba', serif" },
  { id: 'limgul', name: '림굴', css: "'Limgul', sans-serif" },
];
/* 제목 '꽉 채우기'에서만 쓰는 폰트 (본문 폰트도 고를 수 있다) */
const TITLE_FONTS = [...FONTS,
  { id: 'intertight', name: 'Inter Tight (영문)', css: "'Inter Tight', 'Pretendard', sans-serif" },
  { id: 'instrument', name: 'Instrument Serif (영문)', css: "'Instrument Serif', 'Noto Serif KR', serif" },
  { id: 'cormorant', name: 'Cormorant Garamond (영문)', css: "'Cormorant Garamond', 'Noto Serif KR', serif" },
  { id: 'hahmlet', name: '함렛', css: "'Hahmlet', serif" },
];

const TYPE_KEYS = ['font', 'size', 'weight', 'ls', 'lh', 'gap', 'cmLs'];
const LAYOUT_KEYS = ['col', 'padX', 'padY', 'indent', 'titleMode', 'titleSize', 'bmColor', 'bmHex', 'titleFont', 'titleWeight', 'titleLs', 'dLh', 'trLs', 'trLh', 'trSize', 'trWeight', 'trParen', 'cmSize', 'cmWeight', 'justify', 'charBreak', 'labelMode', 'dcolor', 'star', 'quote', 'creditTwo', 'creditAlign', 'ratio', 'valign', 'scale', 'htmlScale'];      // 테마에 같이 담는 값: 이름 칸 너비·여백·들여쓰기·제목 설정 (담겨 있는 테마에서만 적용)
const DEFAULT_SET = { cmSize: 0.5, cmWeight: 400, dLh: 1.8, trLs: 0, trLh: 1.6, trSize: 0.72, trWeight: 400, trParen: true, indent: 0, titleMode: 'normal', titleSize: 160, bmColor: 'fg', bmHex: '#1f2328', titleFont: 'pretendard', titleWeight: 100, titleLs: -0.02, charBreak: false, creditTwo: false, keepType: false, creditAlign: 'right', cmLs: 0, weight: 400, htmlScale: 1, font: 'pretendard', size: 34, ls: 0, lh: 1.8, gap: 0.8, padX: 90, padY: 90, justify: true, labelMode: 'col', col: 5, ratio: '4:5', valign: 'center', scale: '2', dcolor: false, star: true, quote: 'keep' };

/* 처음 한 번만 들어가는 기본값. 색·설명은 자리만 잡아둔 것이라 편집 화면에서 바꾸면 된다. */
const SEED = () => ({
  pairs: [
    { id: 'vb', name: '밴스X블랑', chars: [
      { id: 'vance', name: '밴스', aliases: '변정원, 책임자님', desc: '', user: false, light: '#2f5fd0', dark: '#8fb4ff' },
      { id: 'blanc', name: '블랑', aliases: '', desc: '', user: true, light: '#b8457a', dark: '#f2a3c4' } ] },
    { id: 'ki', name: '키요시X이즈미', chars: [
      { id: 'kiyoshi', name: '키요시', aliases: '', desc: '', user: false, light: '#2f5fd0', dark: '#9db8e8' },
      { id: 'izumi', name: '이즈미', aliases: '', desc: '', user: true, light: '#b8457a', dark: '#e8b09d' } ] },
  ],
  themes: [
    { id: 'light', type: { font: 'pretendard', size: 34, ls: 0, lh: 1.8, gap: 0.8 }, alt: '#7b8494', name: '라이트', pair: null, dark: false, bg: '#ffffff', fg: '#1f2328', sub: '#8a9099', h1: '#fff1a8', h2: '#ffd6e0', h3: '#cfe8ff', ul: '#1f2328', labels: {} },
    { id: 'dark', type: { font: 'pretendard', size: 34, ls: 0, lh: 1.8, gap: 0.8 }, alt: '#9aa0ab', name: '다크', pair: null, dark: true, bg: '#17181c', fg: '#e6e6e6', sub: '#7d828c', h1: '#5c5320', h2: '#5a2f3d', h3: '#27455f', ul: '#e6e6e6', labels: {} },
  ],
});

const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
let token = localStorage.getItem('qt.token') || '';
let store = load('qt.store', null);
const state = Object.assign({ text: '', title: '', credit: '', cr: {}, ann: {}, pairId: '', themeId: '', set: {} }, load('qt.state', {}));
function crMigrate(st) {                        // 예전 '종류 선택' 크레딧 → 굵은 부분 · 회색 부분
  const c = st.cr || {};
  if ('main' in c) return (st.cr = { main: c.main || '', sub: c.sub || '' });
  const n = (c.name || '').trim(), ty = c.type || (st.credit ? 'custom' : 'none'), au = (c.au || '').trim(), mk = (c.maker || '').trim().replace(/^@/, '');
  st.cr = ty === 'maker' ? { main: n, sub: mk ? '@' + mk : '' } : ty === 'char' ? { main: n, sub: '' }
    : ty === 'pair' ? { main: [n, (c.name2 || '').trim()].filter(Boolean).join(' X '), sub: '' }
    : ty === 'au' ? { main: n, sub: au ? au + (/au$/i.test(au) ? '' : ' AU') : '' }
    : ty === 'custom' ? { main: (st.credit || '').trim(), sub: '' } : { main: '', sub: '' };
  delete st.credit;
}
crMigrate(state);
if (state.set.pad != null && state.set.padX == null) state.set.padX = state.set.padY = state.set.pad;      // 예전 저장값(여백 하나) 옮기기
if (state.set.label === false && !state.set.labelMode) state.set.labelMode = 'off';
if (state.set.trLs == null && state.set.ls) state.set.trLs = +(state.set.ls / 0.72).toFixed(2);      // 예전에는 번역 자간이 본문 자간을 따라갔다
if (state.set.dLh == null && state.set.lh) state.set.dLh = state.set.lh;      // 대사 행간도 본문 행간을 따라가고 있었다
delete state.set.dLs;
state.set = Object.assign({}, DEFAULT_SET, state.set);
function labelMigrate(s) {                     // 이름 라벨: 글자(col)·칩(chip)·책갈피(tab)·끔(off). 예전 '대사 앞'은 왼쪽 칸으로
  if (s.labelMode === 'inline') s.labelMode = 'col';
  if (s.chip && s.labelMode === 'col') s.labelMode = 'chip';
  delete s.chip;
}
labelMigrate(state.set);
delete state.set.borderW; delete state.set.borderColor;
if (!TITLE_FONTS.some(f => f.id === state.set.titleFont)) state.set.titleFont = 'pretendard';
const set = state.set;

/* ───────── 서버 ───────── */
async function api(path, method = 'GET', body) {
  const r = await fetch(`${API}/${path}`, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.error || `오류 ${r.status}`); e.status = r.status; throw e; }
  return d;
}
const pushStore = debounce(() => api('store', 'PUT', { store }).catch(e => console.warn('저장 실패', e)), 600);
function saveStore() { localStorage.setItem('qt.store', JSON.stringify(store)); pushStore(); }
const saveState = debounce(() => {
  const keys = new Set(parse().map(i => i.key));
  for (const k of Object.keys(state.ann)) if (!keys.has(k)) delete state.ann[k];
  localStorage.setItem('qt.state', JSON.stringify(state));
  commit();
}, 400);

/* 되돌리기·다시 실행: 저장할 때마다 상태를 통째로 쌓아 둔다 */
const hist = []; let hi = -1;
function commit() {
  const snap = JSON.stringify(state);
  if (snap === hist[hi]) return;
  hist.splice(hi + 1); hist.push(snap); if (hist.length > 200) hist.shift();
  hi = hist.length - 1; syncHist();
}
function travel(d) {
  commit();                                     // 방금 한 일도 기록에 넣고 나서 움직인다
  if (!hist[hi + d]) return;
  hi += d;
  const snap = JSON.parse(hist[hi]); crMigrate(snap);
  labelMigrate(snap.set); Object.assign(set, snap.set); delete snap.set;
  Object.assign(state, snap);
  localStorage.setItem('qt.state', hist[hi]);
  syncControls(); renderPairTheme(); renderPenbar(); layout(); syncHist();
}
function syncHist() { const u = $('#undo'), r = $('#redo'); if (u) { u.disabled = hi <= 0; r.disabled = hi >= hist.length - 1; } }
document.addEventListener('keydown', e => {
  if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
  e.preventDefault(); travel(e.shiftKey ? 1 : -1);
});

/* ───────── 페어·테마 ───────── */
const themeType = t => Object.assign(Object.fromEntries(TYPE_KEYS.map(k => [k, DEFAULT_SET[k]])), t?.type);
function applyThemeType(force) { if (force || !set.keepType) { const t = curTheme(); Object.assign(set, themeType(t)); if (t?.title) state.title = t.title; } }      // '서체 유지'를 켜면 테마를 바꿔도 색만 바뀐다
/* 페어(홈) = vance.zip 의 페어. 그 아래에 인물 묶음(store.pairs — 인물 이름·형광펜 색·크레딧·전용 테마를 가진 단위)을 여러 개 둔다.
   '' 는 기타. 목록은 vance.zip 이 글을 넘길 때마다 알려 주는 것으로 고쳐 쓴다. */
const HOMES = () => [{ id: 'by', name: 'LIMBIC SYSTEM' }, { id: 'kizu', name: 'KISS ME THIS IS ME' }, { id: 'llm', name: 'LOVE-LIKE-MARS' }, { id: 'wiu', name: 'THIS WORLD IS UNFAIR' }, { id: 'har', name: 'THE HERO HAS ALREADY RETURNED' }, { id: 'gp', name: 'The DIASPORA!' }];
const guessHome = name => /^변연/.test(name) || /밴스|블랑/.test(name) ? 'by' : /`P|디아스포라|DIASPORA/i.test(name) ? 'gp' : /키즈|키요시|이즈미/.test(name) ? 'kizu' : '';
function migrateStore() {                      // 예전 저장값(페어만 있던 것) → 홈 + 인물 묶음. 바뀐 것이 있으면 true
  let changed = false;
  if (!Array.isArray(store.homes)) { store.homes = HOMES(); changed = true; }
  for (const p of store.pairs) if (typeof p.home !== 'string') { p.home = guessHome(p.name || ''); changed = true; }
  return changed;
}
const homeName = id => store.homes.find(h => h.id === id)?.name || '기타';
const castsOf = home => store.pairs.filter(p => (store.homes.some(h => h.id === p.home) ? p.home : '') === home);
function newCast(home, chars) {                // 그 홈의 첫 인물 묶음: vance.zip 이 알려 준 인물이 있으면 그 이름·색으로
  const base = [{ light: '#2f5fd0', dark: '#8fb4ff' }, { light: '#b8457a', dark: '#f2a3c4' }];
  const list = (chars?.length ? chars : [{}, {}]).map((c, i) => ({ id: uid(), name: String(c.name || ''), aliases: String(c.aliases || ''), desc: String(c.desc || ''), user: chars?.length ? i === chars.length - 1 && chars.length > 1 : i === 1, light: c.light || base[i % 2].light, dark: c.dark || base[i % 2].dark }));
  const p = { id: uid(), name: homeName(home), home, chars: list };
  p.hl = pairHl(p.chars);
  store.pairs.push(p);
  return p;
}
function useHome(home, chars) {                // 그 홈의 인물 묶음으로 바꾼다 (없으면 하나 만든다). 만들었으면 true
  if ((curPair()?.home || '') === home && castsOf(home).includes(curPair())) return false;
  let made = false, p = castsOf(home)[0];
  if (!p) { p = newCast(home, chars); made = true; saveStore(); }
  state.pairId = p.id; state.themeId = ''; usePairCredit(); applyThemeType();
  return made;
}
const curPair = () => store.pairs.find(p => p.id === state.pairId) || store.pairs[0];
const themesFor = p => store.themes.filter(t => !t.pair || t.pair === p?.id);      // 공용 테마는 모든 페어가 함께 쓰고, 전용 테마만 페어마다 다르다
function curTheme() {
  const list = themesFor(curPair());
  return list.find(t => t.id === state.themeId) || list[0] || store.themes[0];
}
const HL = ['h1', 'h2', 'h3'];
function hlColor(k, t = curTheme(), p = curPair()) {      // 공용 테마의 형광펜 색은 페어마다 따로 (전용 테마는 테마의 색 그대로)
  return ((!t.pair || t.pairHl) && p?.hl?.[t.dark ? 'dark' : 'light']?.[k]) || t[k];      // 전용 테마도 '페어 형광펜 색 쓰기'를 켜면 페어의 색
}
function bmColor() {                           // 제목 책갈피 색: 본문 글자색 · 페어 인물 한 명의 색 · 직접 고른 색
  const m = /^c(\d+)$/.exec(set.bmColor);
  return (m && charColor(+m[1])) || (set.bmColor === 'custom' && set.bmHex) || curTheme().fg;
}
function charColor(n) {
  const c = curPair()?.chars[n - 1], t = curTheme();
  if (!c) return null;
  return t.labels?.[c.id] || (t.dark ? c.dark : c.light);
}

function usePairCredit() { const c = curPair()?.cr; state.cr = { main: c?.main || '', sub: c?.sub || '' }; }      // 크레딧은 페어마다 기억한다
function creditParts() {                      // [[글, 종류], ...] — 종류: 'b' 굵게(본문 색) / 's' 보통 굵기(보조 색)
  const m = state.cr.main.trim(), s = state.cr.sub.trim();
  return [[m, 'b'], [m && s && !set.creditTwo ? ' · ' : '', 's'], [s, 's']];      // 두 줄 쓰기: 가운뎃점 없이 줄을 나눈다
}

/* ───────── 글 → 문단 ───────── */
function parse() {
  const seen = {}; let fn = 0;
  const htmls = [];                              // ```html … ``` 블록(또는 태그 한 줄)은 글이 아니라 그림으로 넣는다
  const src = state.text.replace(/```[a-z]*[ \t]*\n?([\s\S]*?)```/gi, (m, body) => /^\s*</.test(body) ? `\n\u0000${htmls.push(body.trim()) - 1}\n` : m);
  const items = src.split('\n').map(l => l.trim()).filter(Boolean).map(t => {
    if (/^={3,}$/.test(t)) return { br: true };
    if (/^<([a-z][\w-]*)[\s>][\s\S]*<\/\1>$/i.test(t)) t = `\u0000${htmls.push(t) - 1}`;
    if (t[0] === '\u0000') { const h = htmls[+t.slice(1)]; return { html: h, key: 'html:' + h.length + ':' + h.slice(0, 40), notes: [] }; }
    const n = seen[t] = (seen[t] || 0) + 1, notes = [];
    for (const m of t.matchAll(/\^\[([^\]]*)\]/g)) notes.push({ a: m.index, b: m.index + m[0].length, n: ++fn, text: m[1].trim() });   // ^[주석]
    return { text: t, key: n > 1 ? `${t}#${n}` : t, notes };
  });
  const real = items.filter(i => i.text != null);
  real.forEach((it, i) => {                    // 다음 문단이 번역으로 시작하면 이 문단의 마지막 대사는 '원어'
    const nx = real[i + 1], first = nx && (state.ann[nx.key]?.segs || []).slice().sort((x, y) => x[0] - y[0]).find(s => s[2] !== 'x');
    it.transNext = !!first && first[2] === 't';
  });
  return items;
}
function sentenceCuts(it) {
  const out = [], re = /[.!?…。~]+["'”’」』)\]*]*\s+/g;
  let m; while ((m = re.exec(it.text))) { const c = m.index + m[0].length; if (!it.notes.some(n => c > n.a && c < n.b)) out.push(c); }
  return out;
}
const WRAP = QUOTES + '()（）';
const ALT_RE = /\([^()]*\)|（[^（）]*）|(?<![\p{L}\p{N}])'[^']+'(?![\p{L}\p{N}])|‘[^‘’]+’/gu;

/* 문단 하나(또는 그 일부 from~to)를 <p> 로. 글자마다 원문 위치(data-o)를 남겨서 선택 → 표시로 되돌린다.
   구간(segs) 종류: 숫자 = 그 인물의 대사(0 = 화자 모름), 't' = 바로 앞 대사의 번역, 'x' = 원문에 적힌 화자 이름(그리지 않음) */
function buildPara(it, from = 0, to = it.text.length) {
  const t = it.text, n = t.length, a = state.ann[it.key] || {};
  const segs = (a.segs || []).slice().sort((x, y) => x[0] - y[0]), marks = a.marks || [];
  const seg = new Int16Array(n).fill(-1), hl = new Uint8Array(n), ul = new Uint8Array(n), cm = new Int16Array(n), hide = new Uint8Array(n), alt = new Uint8Array(n), bd = new Uint8Array(n);
  segs.forEach((s, i) => { for (let k = s[0]; k < Math.min(s[1], n); k++) { seg[k] = i; if (s[2] === 'x') hide[k] = 1; } });
  marks.forEach(([x, y, ty], mi) => { for (let k = x; k < Math.min(y, n); k++) ty === 'b' ? bd[k] = 1 : ty === 'u' ? ul[k] = 1 : ty === 'c' ? (cm[k] = mi + 1, ul[k] = 1) : hl[k] = +ty[1]; });
  for (const m of t.matchAll(ALT_RE)) alt.fill(1, m.index, m.index + m[0].length);
  for (const f of it.notes) hide.fill(1, f.a, f.b);
  if (set.star) for (let k = 0; k < n; k++) if (t[k] === '*') hide[k] = 1;
  for (const s of segs) {
    const isT = s[2] === 't';
    if (s[2] === 'x' || (!isT && set.quote === 'keep')) continue;
    const x = s[0], y = Math.min(s[1], n) - 1, set_ = isT ? WRAP : QUOTES;
    if (set_.includes(t[x])) hide[x] = 1;
    if (y > x && set_.includes(t[y])) hide[y] = 1;
  }
  const kind = i => seg[i] < 0 || segs[seg[i]][2] === 'x' ? 'n' : segs[seg[i]][2] === 't' ? 't' : 'd';
  const nameOf = si => {                         // 인물 목록에 없는 화자는 원문에 적힌 이름(x 구간)을 쓴다
    const s = segs[si];
    if (s[3]) return s[3];                       // 직접 입력한 이름
    if (s[2] > 0) return curPair().chars[s[2] - 1]?.name || '';
    const px = segs[si - 1];
    return px && px[2] === 'x' ? t.slice(px[0], px[1]).replace(/[\s|:：]+$/, '').trim() : '';
  };
  const hasTrans = si => segs[si + 1]?.[2] === 't' || (it.transNext && !segs.slice(si + 1).some(s => s[2] !== 'x'));
  const colMode = set.labelMode !== 'off', p = el('p');
  p.dataset.k = it.key; p._notes = it.notes.filter(f => f.a >= from && f.a < to);
  let box = p, boxKey = null, ruby = null, rubyCm = 0, lastSpeaker = null;
  const opened = new Set();
  for (let k = 0; k < from; k++) if (kind(k) === 'd') lastSpeaker = segs[seg[k]][2];
  const extra = (cls, text, color, tag = 'span') => { const s = el(tag, cls, text); s.dataset.x = '1'; if (color) s.style.color = color; (ruby || box).append(s); return s; };
  const endRuby = () => {                        // 밑줄 설명: 밑줄 친 글은 그대로 흐르게 두고, 마지막 낱말만 묶어서 그 아래에 설명을 단다 (여러 줄에 걸쳐도 문단이 끊기지 않는다)
    if (!ruby) return;
    const last = ruby.lastChild, tail = el('span', 'cm'), tx = last.textContent, cut = tx.replace(/\s+$/, '').search(/\S+$/);
    if (cut > 0) {
      const t2 = last.cloneNode(false); t2.textContent = tx.slice(cut); t2.dataset.o = +last.dataset.o + cut;
      t2.classList.remove('us', 'hs', 'xs'); if (!t2.classList.contains('ue') && !t2.classList.contains('he')) t2.classList.remove('xe');
      last.textContent = tx.slice(0, cut); last.classList.remove('ue', 'he', 'xe');
      tail.append(t2);
    } else tail.append(last);
    const rt = el('span', 'cmt', marks[rubyCm - 1][3]); rt.dataset.x = '1'; rt.style.marginTop = cmShift + 'px'; rt.style.marginBottom = cmBottom + 'px'; rt.style.letterSpacing = set.cmLs + 'em';
    tail.append(rt); ruby.append(tail); ruby = null; rubyCm = 0;
  };
  const blank = i => hide[i] || /\s/.test(t[i]);
  let i = from;
  while (i < to) {
    const si = seg[i], kd = kind(i), s = kd === 'n' ? null : segs[si];
    const color = kd === 'd' && s[2] > 0 ? charColor(s[2]) : null;
    const key = kd === 'n' ? 'n' : kd + si;
    const note = it.notes.find(f => f.a === i);
    if (colMode && key !== boxKey) {              // 이름 칸 모드: 대사·번역·지문을 줄을 바꿔 따로 놓는다
      let j = i; while (j < to && blank(j) && (kind(j) === 'n' ? 'n' : kind(j) + seg[j]) === key && !it.notes.some(f => f.a === j)) j++;
      if (j < to && j > i && (kind(j) === 'n' ? 'n' : kind(j) + seg[j]) === key) { i = j; continue; }     // 칸 앞머리의 빈칸은 버린다
      if (j >= to && !note) break;
      endRuby();
      box = el('span', 'blk' + (kd === 'd' ? ' d' : kd === 't' ? ' d tr' : '') + (kd === 'd' && hasTrans(si) ? ' orig' : ''));
      if (kd !== 'n') box.style.paddingLeft = colPx + 'px';      // 번역 줄은 글자가 작아도 같은 자리에서 시작
      p.append(box); boxKey = key;
    }
    if (s && !opened.has(si) && from <= s[0]) {      // 구간의 첫 글자가 숨겨져 있어도(따옴표 등) 한 번은 연다
      opened.add(si);
      if (kd === 'd') {
        const name = nameOf(si);
        let lb = null;
        if (colMode && name) lb = extra('lb col', name, color);
        if (lb) lb.dataset.seg = s[0];
        if (lb && set.labelMode !== 'col') { const c = el('span', set.labelMode === 'tab' ? 'tabm' : 'chip'), tx = el('span', '', name); c.dataset.x = tx.dataset.x = '1'; lb.textContent = ''; c.append(tx); lb.append(c); }      // 칩·책갈피: 인물 색 바탕에 배경색 글자
        lastSpeaker = s[2];
        if (set.quote === 'add') extra('q', '“', set.dcolor ? color : null);
      } else if (kd === 't' && set.trParen) extra('q tr', '(');      // 번역 괄호: 끄면 괄호 없이 글자만
    }
    if (note) { endRuby(); extra('fn', note.n + ')', null, 'sup'); }
    if (!hide[i]) {
      let j = i + 1;
      while (j < to && !hide[j] && seg[j] === si && hl[j] === hl[i] && ul[j] === ul[i] && cm[j] === cm[i] && alt[j] === alt[i] && bd[j] === bd[i]) j++;
      const hs = hl[i] && (i === from || hl[i - 1] !== hl[i]), he = hl[i] && (j >= to || hl[j] !== hl[i]);
      const us = ul[i] && (i === from || !ul[i - 1] || cm[i - 1] !== cm[i]), ue = ul[i] && (j >= to || !ul[j] || cm[j] !== cm[i]);
      const cls = [hl[i] ? 'h' + hl[i] : '', ul[i] ? 'ul' : '', bd[i] ? 'b' : '', hs ? 'hs' : '', he ? 'he' : '', us ? 'us' : '', ue ? 'ue' : '', hs || us ? 'xs' : '', he || ue ? 'xe' : '', alt[i] ? 'alt' : '', kd === 't' ? 'tr' : '', /[\u3040-\u30ff\u4e00-\u9fff]/.test(t.slice(i, j)) ? 'cjk' : '', !colMode && kd === 'd' && hasTrans(si) ? 'orig' : ''].filter(Boolean).join(' ');
      const sp = el('span', cls, t.slice(i, j)); sp.dataset.o = i;
      if (set.dcolor && color) sp.style.color = color;
      if (cm[i] !== rubyCm) { endRuby(); if (cm[i]) { ruby = el('span', 'cmw'); box.append(ruby); rubyCm = cm[i]; } }
      (ruby || box).append(sp);
      i = j;
    } else i++;
    if (s && i >= Math.min(s[1], n) && (i >= to || seg[i] !== si)) {
      endRuby();
      if (kd === 'd' && set.quote === 'add') extra('q', '”', set.dcolor ? color : null);
      if (kd === 't' && set.trParen) extra('q tr', ')');
    }
  }
  endRuby();
  if (colMode) for (const b of $$('.blk', p)) {    // 칸 끝의 빈칸 정리, 빈 칸은 버림
    const last = [...b.querySelectorAll('[data-o]')].pop();
    if (last) last.textContent = last.textContent.replace(/\s+$/, '');
    if (!b.textContent.trim()) b.remove();
  }
  return p;
}

/* HTML 블록: 붙여넣은 HTML 을 그대로 보여 준다. 본문 스타일과 섞이지 않게 따로 가두고(shadow), 스크립트류는 뺀다. */
const HTML_BASE = 'font: 16px/1.5 -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif; color: #000; text-align: left; letter-spacing: 0; word-break: normal; display: flow-root;';      // flow-root: 위젯의 바깥 여백까지 높이에 포함
function cleanHtml(html) {
  const t = document.createElement('template'); t.innerHTML = html;
  for (const e of t.content.querySelectorAll('script, iframe, object, embed, link, meta, base, form')) e.remove();
  for (const e of t.content.querySelectorAll('*')) for (const a of [...e.attributes]) if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)) e.removeAttribute(a.name);
  return t.content;
}
const htmlScale = () => set.size / 16 * set.htmlScale;      // 채팅 화면(글자 16px) 기준으로 만든 위젯을 본문 글자 크기에 맞춰 키운다
const DECO_VARS = ['bg', 'fg', 'sub', 'alt', 'h1', 'h2', 'h3', 'ul'];
function buildDeco(html) {                      // 테마의 배경 꾸밈: 장 전체를 덮는 층(글 뒤)에 HTML 을 그대로 놓는다. var(--fg) 같은 테마 색을 쓸 수 있다
  const host = el('div', 'p-deco'), w = el('div');
  w.style.cssText = HTML_BASE + 'position: absolute; inset: 0; overflow: hidden;';
  w.append(cleanHtml(html));
  host.attachShadow({ mode: 'open' }).append(w);
  return host;
}
function buildHtml(it) {
  const host = el('div', 'htmlblk'); host.dataset.k = it.key; host._notes = [];
  const w = el('div'); w.style.cssText = HTML_BASE + `zoom: ${htmlScale()};`;
  w.append(cleanHtml(it.html));
  host.attachShadow({ mode: 'open' }).append(w);
  return host;
}
async function paintHtml(ctx, host, X, Y, z, scale, k = htmlScale(), extra = '') {      // SVG 안에 HTML 을 담아 그림으로 바꾼 뒤 캔버스에 올린다
  const r = host.getBoundingClientRect(), w = r.width / z / k, h = r.height / z / k;
  const box = document.createElement('div'); box.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
  box.style.cssText = HTML_BASE + `width: ${w}px; margin: 0;` + extra;
  box.append(cleanHtml(host.shadowRoot.firstChild.innerHTML));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(w * k * scale)}" height="${Math.ceil(h * k * scale)}" viewBox="0 0 ${w} ${h}"><foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(box)}</foreignObject></svg>`;
  const img = new Image();
  await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('HTML 블록을 그림으로 바꾸지 못했습니다')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  ctx.drawImage(img, X(r.left), Y(r.top), w * k, h * k);
}

/* ───────── 장 나누기 + 화면 그리기 ───────── */
const stage = $('#stage');
let pages = [];
const isAuto = () => set.ratio === 'auto';
function fixedHeight() { const [a, b] = set.ratio.split(':').map(Number); return Math.round(W * b / a); }

function newPage(first) {
  const t = curTheme();
  const wrap = el('div', 'pagewrap'), clip = el('div', 'pageclip'), page = el('div', 'page' + (set.justify ? ' justify' : '') + (isAuto() ? ' auto' : ''));
  for (const k of ['bg', 'fg', 'sub', 'ul']) page.style.setProperty('--' + k, t[k]);
  for (const k of HL) page.style.setProperty('--' + k, hlColor(k, t));
  page.style.setProperty('--alt', t.alt || t.sub);
  page.style.setProperty('--tc', t.tc || t.fg);
  page.style.setProperty('--gap', set.gap + 'em');
  page.style.setProperty('--padx', set.padX + 'px');
  page.style.setProperty('--indent', set.indent + 'em');
  page.style.setProperty('--cmfs', set.cmSize + 'em'); page.style.setProperty('--cmfw', set.cmWeight);
  page.style.setProperty('--dlh', set.dLh); page.style.setProperty('--trls', set.trLs + 'em'); page.style.setProperty('--trlh', set.trLh); page.style.setProperty('--trsz', set.trSize + 'em'); page.style.setProperty('--trw', set.trWeight);
  page.classList.toggle('tabmode', set.labelMode === 'tab');
  page.classList.toggle('charbreak', !!set.charBreak);
  page.style.setProperty('--bold', set.weight >= 600 ? 900 : 700);
  Object.assign(page.style, {
    height: isAuto() ? 'auto' : fixedHeight() + 'px', padding: `${set.padY}px ${set.padX}px`, fontFamily: FONTS.find(f => f.id === set.font)?.css || FONTS[0].css,
    fontSize: set.size + 'px', fontWeight: set.weight, letterSpacing: set.ls + 'em', lineHeight: set.lh,
  });
  const corner = set.titleMode === 'corner';      // 좌상단에 붙이기: 딱 붙이기와 같되 크기는 폭에 맞추지 않고 정한 값을 쓴다
  const edge = set.titleMode === 'edge' || corner, fill = first && state.title.trim() && (edge || set.titleMode === 'fill') ? el('div', 'p-title fill' + (edge ? ' edge' : '')) : null;
  if (fill) {                                    // 꽉 채우기: 여백을 무시하고 장 위쪽 폭에 딱 맞는 크기로
    const sp = el('span', '', state.title.trim()); fill.append(sp); page.append(fill);
    Object.assign(fill.style, { margin: `${-set.padY}px ${-set.padX}px ${set.size * 0.62 * 1.2}px`, fontFamily: TITLE_FONTS.find(f => f.id === set.titleFont)?.css || FONTS[0].css, fontWeight: set.titleWeight, letterSpacing: set.titleLs + 'em', fontSize: '100px' });
  } else if (first && state.title.trim() && (set.titleMode === 'band' || set.titleMode === 'tab')) {      // 책갈피: 띠(왼쪽 끝에서 제목까지) · 색인 탭(위쪽 끝에 붙음)
    const bm = el('div', 'p-title bm ' + set.titleMode, state.title.trim());
    bm.style.background = bmColor();
    if (set.titleMode === 'tab') bm.style.marginTop = -set.padY + 'px';
    page.append(bm);
  } else if (first && state.title.trim()) page.append(el('div', 'p-title', state.title.trim()));
  const body = el('div', 'p-body' + (set.valign === 'center' ? ' center' : '')), inner = el('div', 'p-inner'), notes = el('div', 'p-notes');
  body.append(inner); page.append(body, notes);
  const parts = creditParts().filter(x => x[0]);
  if (parts.length) { const c = el('div', 'p-credit' + (set.creditTwo ? ' two' : '')); c.style.textAlign = set.creditAlign; for (const [tx, kind] of parts) c.append(el('span', kind === 'b' ? 'main' : 'sub', tx)); page.append(c); }
  if (t.deco?.trim()) page.prepend(buildDeco(t.deco));
  const bar = el('div', 'pagebar');
  clip.append(page); wrap.append(clip, bar); stage.append(wrap);
  if (fill && edge) {                            // 딱 붙이기: 글자의 실제 획이 위·좌·우 끝에 닿게 (획 크기는 캔버스로 잰다)
    const sp = fill.firstChild, cs = getComputedStyle(fill), mc = (newPage.mc ||= document.createElement('canvas').getContext('2d'));
    mc.font = `${cs.fontWeight} 100px ${cs.fontFamily}`;
    const m = mc.measureText(sp.textContent), ink = m.actualBoundingBoxLeft + m.actualBoundingBoxRight + (graphemes(sp.textContent).length - 1) * set.titleLs * 100;      // 자간은 글자 사이마다 더해진다
    if (ink > 0) {
      const k = corner ? set.titleSize / 100 : Math.min(8, W / ink), base = el('i', 'tbase');
      fill.style.fontSize = 100 * k + 'px'; sp.style.marginLeft = m.actualBoundingBoxLeft * k + 'px'; sp.append(base);
      fill.style.marginTop = -set.padY + (m.actualBoundingBoxAscent * k - (fill.offsetTop + base.offsetTop)) + 'px';
    }
  } else if (fill) { const sp = fill.firstChild, avail = W - 28, w = sp.offsetWidth; if (w) fill.style.fontSize = Math.max(10, Math.min(600, 100 * avail / w)) + 'px'; }
  if (t.decoSpace > 0) {                         // 꾸밈이 설 자리: 장 맨 아래에서 이 높이만큼은 본문·주석이 내려오지 않는다
    const credit = page.querySelector('.p-credit'), sp = el('div', 'p-space');
    sp.style.height = Math.max(0, t.decoSpace - set.padY - (credit?.offsetHeight || 0)) + 'px';
    notes.after(sp);
  }
  const pg = { wrap, clip, page, body, inner, notes, bar };
  pages.push(pg);
  return pg;
}

let colPx = 0, cmShift = 0, cmBottom = 0;
const measureCtx = document.createElement('canvas').getContext('2d');
function contentArea() {                        // 지금 폰트에서 글자 상자 높이(글자 크기 대비) — 밑줄과 설명 사이 간격 계산용
  measureCtx.font = `${set.size}px ${FONTS.find(f => f.id === set.font)?.css || FONTS[0].css}`;
  const m = measureCtx.measureText('가Hg');
  return ((m.fontBoundingBoxAscent ?? set.size * 0.9) + (m.fontBoundingBoxDescent ?? set.size * 0.25)) / set.size;
}
function layout() {
  if (!store || $('#app').hidden) return;
  colPx = set.col * set.size;
  {                                             // 밑줄 아래 설명: 밑줄과의 거리는 고정, 아랫줄에 닿을 때만 그 줄의 높이를 필요한 만큼 늘린다
    const s = set.size, lead = (set.lh - contentArea()) * s, gap = 0.19 * s, clear = 0.12 * s, ch = set.cmSize * s * 1.3;
    const over = -lead / 2 + gap + ch;          // 설명이 그 줄 아래로 삐져나오는 양
    const grow = Math.max(0, over - (lead / 2 - clear));
    cmShift = -lead / 2 + gap; cmBottom = grow - over;
  }
  layoutPass();
  const need = Math.max(0, ...$$('.lb.col', stage).map(e => e.offsetWidth)) + set.size * 0.9;     // 이름이 칸보다 길면 칸을 늘려 다시 놓는다
  if (need > colPx + 0.5 && $('.lb.col', stage)) { colPx = need; layoutPass(); }
}
function layoutPass() {
  const keepScroll = stage.scrollTop;
  stage.textContent = ''; pages = [];
  const add = (pg, p) => {
    if (pg.inner.children.length) p.style.marginTop = p.firstElementChild?.classList.contains('tr') ? '.2em' : set.gap + 'em';
    pg.inner.append(p);
    p._n = p._notes.map(f => { const d = el('div', '', `${f.n}) ${f.text}`); pg.notes.append(d); return d; });
  };
  const drop = p => { p.remove(); p._n.forEach(d => d.remove()); };
  const fits = pg => isAuto() || pg.inner.offsetHeight <= pg.body.clientHeight + 0.5;
  const queue = parse().map(it => it.br ? it : it.html ? { it, html: true } : { it, from: 0, to: it.text.length });
  let pg = newPage(true);
  while (queue.length) {
    const u = queue.shift();
    if (u.br) { if (pg.inner.children.length) pg = newPage(); continue; }
    if (u.html) {                                // HTML 블록은 나누지 않는다: 안 들어가면 통째로 다음 장
      const h = buildHtml(u.it); add(pg, h);
      if (!fits(pg) && pg.inner.children.length > 1) { drop(h); pg = newPage(); add(pg, buildHtml(u.it)); }
      continue;
    }
    const p = buildPara(u.it, u.from, u.to);
    add(pg, p);
    if (fits(pg)) continue;
    const used = pg.inner.children.length > 1;
    const tooBig = p.offsetHeight > pg.body.clientHeight + pg.notes.offsetHeight + (pg.page.querySelector('.p-title')?.offsetHeight || 0);
    drop(p);
    if (used && !tooBig) { pg = newPage(); queue.unshift(u); continue; }            // 문단은 통째로 다음 장으로
    // 한 문단이 한 장보다 길 때만 문장 경계에서 나눈다 (앞 장에 남은 자리부터 채움)
    const cuts = sentenceCuts(u.it).filter(c => c > u.from && c < u.to);
    let best = null;
    for (const c of cuts) {
      const q = buildPara(u.it, u.from, c); add(pg, q);
      const ok = fits(pg); drop(q);
      if (!ok) break;
      best = c;
    }
    if (best == null) {
      if (used) { pg = newPage(); queue.unshift(u); continue; }
      best = cuts[0] ?? u.to;                          // 한 문장이 한 장보다 길면 그대로 둔다(아래가 잘림)
    }
    add(pg, buildPara(u.it, u.from, best));
    if (best < u.to) { queue.unshift({ it: u.it, from: best, to: u.to }); pg = newPage(); }
  }
  pages.forEach((g, i) => {
    g.bar.append(el('span', '', `${i + 1} / ${pages.length}`));
    const c = el('button', 'btn', '복사'), s = el('button', 'btn', '저장');
    c.onclick = () => copyPage(i); s.onclick = () => savePages([i]);
    g.bar.append(c, s);
  });
  for (const w of $$('.page .cmw', stage)) {      // 밑줄 설명은 마지막 줄의 밑줄이 시작하는 자리에서 시작한다
    const tail = w.lastChild, rt = tail.lastChild, z = w.closest('.page').getBoundingClientRect().width / W || 1;
    rt.style.marginLeft = '';
    const tr = tail.firstChild.getClientRects()[0]; if (!tr) continue;
    let left = tr.left;
    for (const sp of w.children) if (sp !== tail) for (const r of sp.getClientRects()) if (r.width && r.bottom > tr.top + 2 && r.top < tr.bottom - 2) left = Math.min(left, r.left);
    rt.style.marginLeft = -(tr.left - left) / z + 'px';
  }
  zoom();
  stage.scrollTop = keepScroll;
  document.body.dataset.pages = pages.length;
}
const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];
let viewZoom = +localStorage.getItem('qt.zoom') || 1;
$('#zoombar').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = +b.dataset.z, i = ZOOMS.reduce((best, v, k) => Math.abs(v - viewZoom) < Math.abs(ZOOMS[best] - viewZoom) ? k : best, 0);
  viewZoom = d ? ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, i + d))] : 1;
  localStorage.setItem('qt.zoom', viewZoom); zoom();
});
function zoom() {
  const cs = getComputedStyle(stage), avail = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const z = Math.min(1, avail / W) * viewZoom;      // 화면 폭에 맞춘 크기 × 사용자가 고른 배율
  stage.classList.toggle('wide', W * z > avail + 1);
  $('#zoomVal').textContent = Math.round(viewZoom * 100) + '%';
  $('#zoombar').style.bottom = innerHeight - stage.getBoundingClientRect().bottom + 12 + 'px';      // 미리보기 영역의 오른쪽 아래(모바일은 설정 서랍 바로 위)
  for (const g of pages) {
    g.wrap.style.width = W * z + 'px'; g.clip.style.height = g.page.offsetHeight * z + 'px';
    g.page.style.transform = `scale(${z})`;
  }
}
const relayout = debounce(layout, 120);
window.addEventListener('resize', debounce(zoom, 80));
document.fonts?.addEventListener?.('loadingdone', relayout);

/* ───────── 이미지로 그리기 ─────────
   화면에 놓인 글자 위치를 그대로 읽어 캔버스에 옮긴다. 외부 변환 라이브러리 없이도 폰트·자간·줄바꿈이 화면과 같다. */
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('ko', { granularity: 'grapheme' }) : null;
const graphemes = s => seg ? [...seg.segment(s)].map(g => [g.index, g.segment]) : [...s].reduce((a, ch) => (a.push([a.length ? a[a.length - 1][0] + a[a.length - 1][1].length : 0, ch]), a), []);

async function paint(pg, scale) {
  await document.fonts.ready;
  const page = pg.page, pr = page.getBoundingClientRect(), z = pr.width / W, H = page.offsetHeight;
  const cv = document.createElement('canvas'); cv.width = W * scale; cv.height = H * scale;
  const ctx = cv.getContext('2d'); ctx.scale(scale, scale);
  const X = v => (v - pr.left) / z, Y = v => (v - pr.top) / z;
  ctx.fillStyle = getComputedStyle(page).backgroundColor; ctx.fillRect(0, 0, W, H);
  const deco = $('.p-deco', page);
  if (deco) { const cs = getComputedStyle(page); await paintHtml(ctx, deco, X, Y, z, scale, 1, `height: ${H}px; position: relative; overflow: hidden;` + DECO_VARS.map(v => `--${v}: ${cs.getPropertyValue('--' + v).trim()};`).join('')); }
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  const rr = (x, y, w, h, l, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, [l, r, r, l]); else ctx.rect(x, y, w, h); ctx.fill(); };
  for (const pass of ['h', 'u']) for (const e of $$(pass === 'h' ? '.h1,.h2,.h3' : '.ul', page)) {      // 형광펜을 먼저, 밑줄을 그 위에
    const cs = getComputedStyle(e), c = e.classList, fs = parseFloat(cs.fontSize);
    const rects = [...e.getClientRects()];
    rects.forEach((r, n) => {                    // 줄이 바뀌어 이어지는 쪽은 각지게, 실제 시작·끝만 둥글게
      const x = X(r.left), w = r.width / z, h = r.height / z, first = n === 0, last = n === rects.length - 1;
      if (pass === 'h') { ctx.fillStyle = cs.backgroundColor; rr(x, Y(r.top), w, h, first && c.contains('hs') ? parseFloat(cs.borderTopLeftRadius) : 0, last && c.contains('he') ? parseFloat(cs.borderTopRightRadius) : 0); }
      else { const t = fs * 0.1; ctx.fillStyle = cs.getPropertyValue('--ul').trim(); rr(x, Y(r.bottom) - t, w, t, first && c.contains('us') ? t / 2 : 0, last && c.contains('ue') ? t / 2 : 0); }
    });
  }
  for (const e of $$('.p-title.bm', page)) {      // 제목 책갈피 바탕 (색인 탭은 아래 모서리만 둥글다)
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e), rad = parseFloat(cs.borderBottomLeftRadius) || 0;
    ctx.fillStyle = cs.backgroundColor; ctx.beginPath();
    if (ctx.roundRect && rad) ctx.roundRect(X(r.left), Y(r.top), r.width / z, r.height / z, [0, 0, rad, rad]); else ctx.rect(X(r.left), Y(r.top), r.width / z, r.height / z);
    ctx.fill();
  }
  for (const e of $$('.chip, .tabm', page)) { const r = e.getBoundingClientRect(), h = r.height / z; ctx.fillStyle = getComputedStyle(e).backgroundColor; ctx.beginPath(); if (ctx.roundRect && e.className === 'chip') ctx.roundRect(X(r.left), Y(r.top), r.width / z, h, h / 2); else ctx.rect(X(r.left), Y(r.top), r.width / z, h); ctx.fill(); }      // 이름 칩·책갈피 바탕
  const metrics = new Map(), range = document.createRange(), walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
  ctx.textBaseline = 'alphabetic';
  for (let node; (node = walker.nextNode());) {
    const cs = getComputedStyle(node.parentElement);
    const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.font = font; ctx.fillStyle = cs.color;
    if (!metrics.has(font)) { const m = ctx.measureText('가Hg'); metrics.set(font, [m.fontBoundingBoxAscent ?? parseFloat(cs.fontSize) * 0.88, m.fontBoundingBoxDescent ?? parseFloat(cs.fontSize) * 0.22]); }
    const [asc, desc] = metrics.get(font);
    for (const [idx, g] of graphemes(node.data)) {
      if (!g.trim()) continue;
      range.setStart(node, idx); range.setEnd(node, idx + g.length);
      const r = range.getClientRects()[0];
      if (!r || !r.width) continue;
      const h = r.height / z;
      ctx.fillText(g, X(r.left), Y(r.top) + (h - (asc + desc)) / 2 + asc);
    }
  }
  for (const host of $$('.htmlblk', page)) await paintHtml(ctx, host, X, Y, z, scale);
  ctx.restore();
  return cv;
}
const toBlob = cv => new Promise(res => cv.toBlob(res, 'image/png'));
const outMsg = (m, err) => { const e = $('#outMsg'); e.textContent = m; e.classList.toggle('err', !!err); };

async function pageFiles(idx) {
  const files = [];
  for (const i of idx) files.push(new File([await toBlob(await paint(pages[i], +set.scale))], `quote-${String(i + 1).padStart(2, '0')}.png`, { type: 'image/png' }));
  return files;
}
async function savePages(idx) {
  for (const f of await pageFiles(idx)) {
    const a = el('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    await new Promise(r => setTimeout(r, 250));
  }
  outMsg(`${idx.length}장 저장했습니다.`);
}
async function copyPage(i) {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': paint(pages[i], +set.scale).then(toBlob) })]);
    outMsg(`${i + 1}번 장을 복사했습니다.`);
  } catch (e) { outMsg('복사를 지원하지 않는 브라우저입니다. 저장을 이용해 주세요.', true); }
}
async function shareAll() {
  try {
    const files = await pageFiles(pages.map((_, i) => i));
    if (!navigator.canShare?.({ files })) return outMsg('이 브라우저에서는 공유할 수 없습니다. 저장을 이용해 주세요.', true);
    await navigator.share({ files });
  } catch (e) { if (e.name !== 'AbortError') outMsg('공유하지 못했습니다: ' + e.message, true); }
}

/* ───────── 선택 → 형광펜·밑줄·화자 ───────── */
const selbar = $('#selbar');
function selRanges() {
  const sel = getSelection();
  if (!sel.rangeCount || sel.isCollapsed) return null;
  const r = sel.getRangeAt(0), out = new Map();
  if (!stage.contains(r.commonAncestorContainer)) return null;
  for (const sp of $$('.page [data-o]', stage)) {
    if (!r.intersectsNode(sp)) continue;
    const tn = sp.firstChild, o = +sp.dataset.o;
    let a = 0, b = tn.length;
    if (r.startContainer === tn) a = r.startOffset;
    if (r.endContainer === tn) b = r.endOffset;
    if (b <= a) continue;
    const k = sp.closest('[data-k]').dataset.k, cur = out.get(k);
    out.set(k, cur ? [Math.min(cur[0], o + a), Math.max(cur[1], o + b)] : [o + a, o + b]);
  }
  return out.size ? { ranges: out, rect: r.getBoundingClientRect() } : null;
}
const cut = (list, a, b, match = () => true) => list.flatMap(r => {
  if (!match(r) || r[1] <= a || r[0] >= b) return [r];
  const out = [];
  if (r[0] < a) out.push([r[0], a, ...r.slice(2)]);
  if (r[1] > b) out.push([b, r[1], ...r.slice(2)]);
  return out;
});
function joinMarks(marks, t) {
  const out = marks.filter(r => r[2] === 'c');
  for (const ty of ['h1', 'h2', 'h3', 'u', 'b']) {
    let cur = null;
    for (const r of marks.filter(x => x[2] === ty).sort((x, y) => x[0] - y[0])) {
      if (cur && (r[0] <= cur[1] || /^[\s*"“”'‘’「」『』()（）.,!?…~·:;\-—–]*$/.test(t.slice(cur[1], r[0])))) cur[1] = Math.max(cur[1], r[1]);
      else out.push(cur = [r[0], r[1], ty]);
    }
  }
  return out;
}
function applyMark(act, ranges, note = null) {
  const s = ranges ? { ranges } : selRanges(); if (!s) return;
  const text = Object.fromEntries(parse().filter(i => i.text != null).map(i => [i.key, i.text]));
  for (let [k, [a, b]] of s.ranges) {
    const an = state.ann[k] ||= {}; an.marks ||= []; an.segs ||= [];
    const isU = r => r[2] === (act === 'b' ? 'b' : 'u'), isH = r => /^h\d$/.test(r[2]);
    if (/^h\d$/.test(act)) {
      const same = ranges && pen && an.marks.some(r => r[2] === act && r[0] <= a && r[1] >= b);      // 칠한 단어를 같은 펜으로 다시 누르면 지운다
      an.marks = cut(an.marks, a, b, isH);
      if (!same) an.marks.push([a, b, act]);
    }
    else if (act === 'u' || act === 'b') {
      const covered = an.marks.some(r => isU(r) && r[0] <= a && r[1] >= b);
      an.marks = cut(an.marks, a, b, isU);
      if (!covered) an.marks.push([a, b, act]);
    } else if (act === 'c') {
      if (!note?.trim()) return;
      an.marks = [...cut(an.marks, a, b, r => r[2] === 'c' || r[2] === 'u'), [a, b, 'c', note.trim()]];
    } else if (act === 'clear') an.marks = cut(an.marks, a, b);
    else {
      const t = text[k] || '';
      while (a < b && /\s/.test(t[a])) a++;
      while (b > a && /\s/.test(t[b - 1])) b--;
      an.segs = cut(an.segs, a, b);
      if (act !== 'narr' && b > a) an.segs.push([a, b, act === 't' || act === 'x' ? act : +act]);
    }
    an.marks = joinMarks(an.marks, text[k] || '');
  }
  getSelection().removeAllRanges();
  selbar.hidden = true;
  layout(); saveState();
}
function showSelbar() {
  const s = pen ? null : selRanges();
  if (!s) { selbar.hidden = true; return; }
  const t = curTheme(), chars = curPair()?.chars || [];
  selbar.innerHTML = [1, 2, 3].map(n => `<button data-a="h${n}" title="형광펜 ${n}"><i style="background:${esc(hlColor('h' + n, t))}"></i></button>`).join('')
    + `<button data-a="u"><u>밑줄</u></button><button data-a="b"><b>굵게</b></button><button data-a="c">설명</button><button data-a="clear">지우기</button><span class="sep"></span>`
    + chars.map((c, i) => `<button data-a="${i + 1}"><i style="background:${esc(charColor(i + 1))}"></i>${esc(c.name)}</button>`).join('')
    + `<button data-a="0">대사</button><button data-a="t">번역</button><button data-a="narr">지문</button><button data-a="x">숨김</button>`;
  selbar.hidden = false;
  const bw = selbar.offsetWidth, bh = selbar.offsetHeight;
  if (matchMedia('(max-width: 820px)').matches) {       // 모바일: 기본 선택 메뉴와 겹치지 않게 설정 서랍 바로 위에 고정
    selbar.style.left = Math.max(8, (innerWidth - bw) / 2) + 'px';
    selbar.style.top = $('.side').getBoundingClientRect().top - bh - 8 + 'px';
  } else {
    selbar.style.left = Math.min(innerWidth - bw - 8, Math.max(8, s.rect.left + s.rect.width / 2 - bw / 2)) + 'px';
    selbar.style.top = (s.rect.top - bh - 10 > 4 ? s.rect.top - bh - 10 : s.rect.bottom + 10) + 'px';
  }
}
document.addEventListener('selectionchange', debounce(showSelbar, 180));

/* 대사로 잘못 잡힌 구간을 지문으로 되돌린다 — 그 대사, 거기 딸린 번역, 바로 앞의 숨긴 이름 표기까지 같이 푼다 */
function dropSeg(k, g) {
  const an = state.ann[k]; if (!an?.segs) return;
  const sorted = an.segs.slice().sort((x, y) => x[0] - y[0]), i = sorted.indexOf(g), gone = new Set([g]);
  if (g[2] !== 't') {
    if (sorted[i - 1]?.[2] === 'x') gone.add(sorted[i - 1]);
    for (let j = i + 1; sorted[j]?.[2] === 't'; j++) gone.add(sorted[j]);
  }
  an.segs = an.segs.filter(x => !gone.has(x));
  layout(); saveState();
}

/* 이름 라벨을 누르면 다른 인물로 바꾸거나 이름을 직접 입력한다 */
const namemenu = $('#namemenu');
stage.addEventListener('click', e => {
  const lb = e.target.closest('.lb[data-seg]'); if (!lb) return;
  e.stopPropagation();
  const k = lb.closest('[data-k]').dataset.k, start = +lb.dataset.seg, chars = curPair()?.chars || [];
  namemenu.innerHTML = chars.map((c, i) => `<button data-n="${i + 1}"><i style="background:${esc(charColor(i + 1))}"></i>${esc(c.name)}</button>`).join('') + `<button data-n="custom">직접 입력</button><button data-n="narr">지문으로 되돌리기</button>`;
  namemenu.hidden = false;
  const r = lb.getBoundingClientRect();
  namemenu.style.left = Math.min(innerWidth - namemenu.offsetWidth - 8, Math.max(8, r.left)) + 'px';
  namemenu.style.top = (r.bottom + 6 + namemenu.offsetHeight < innerHeight ? r.bottom + 6 : r.top - namemenu.offsetHeight - 6) + 'px';
  namemenu.onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    const g = (state.ann[k]?.segs || []).find(x => x[0] === start); namemenu.hidden = true;
    if (!g) return;
    if (b.dataset.n === 'narr') return dropSeg(k, g);
    if (b.dataset.n === 'custom') {
      return ask('화자 이름', lb.textContent).then(name => { if (name) { g[2] = 0; g[3] = name; layout(); saveState(); } });
    }
    g[2] = +b.dataset.n; g.length = 3;
    layout(); saveState();
  };
});
stage.addEventListener('click', e => {         // 밑줄·형광펜이 있는 글자를 누르면 지우기(설명은 수정도)
  const sp = e.target.closest('.page [data-o]');
  if (pen || !sp || !getSelection().isCollapsed) return;
  const k = sp.closest('[data-k]').dataset.k, o = +sp.dataset.o, an = state.ann[k];
  const hits = (an?.marks || []).filter(r => r[0] <= o && r[1] > o);
  const dlg = (an?.segs || []).find(g => g[0] <= o && g[1] > o && g[2] !== 'x');      // 대사·번역 글자를 눌러도 지문으로 되돌릴 수 있다 (이름 라벨이 없는 대사 포함)
  if (!hits.length && !dlg) return;
  e.stopPropagation();
  const label = r => r[2] === 'u' ? '밑줄' : r[2] === 'b' ? '굵게' : r[2] === 'c' ? '밑줄·설명' : '형광펜';
  namemenu.innerHTML = hits.map((r, i) => (r[2] === 'c' ? `<button data-e="${i}">설명 수정</button>` : '') + `<button data-d="${i}">${label(r)} 삭제</button>`).join('') + (dlg ? `<button data-g="1">지문으로 되돌리기</button>` : '');
  namemenu.hidden = false;
  const r = sp.getBoundingClientRect();
  namemenu.style.left = Math.min(innerWidth - namemenu.offsetWidth - 8, Math.max(8, e.clientX - namemenu.offsetWidth / 2)) + 'px';
  namemenu.style.top = (r.top - namemenu.offsetHeight - 8 > 4 ? r.top - namemenu.offsetHeight - 8 : r.bottom + 8) + 'px';
  namemenu.onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    namemenu.hidden = true;
    if (b.dataset.g) return dropSeg(k, dlg);
    if (b.dataset.e) { const m = hits[+b.dataset.e]; return ask('밑줄 아래에 넣을 설명', m[3]).then(v => { if (v) { m[3] = v; layout(); saveState(); } }); }
    an.marks = an.marks.filter(x => x !== hits[+b.dataset.d]);
    layout(); saveState();
  };
});
document.addEventListener('click', e => { if (!e.target.closest('#namemenu')) namemenu.hidden = true; });

/* 펜 모드: 위쪽 펜 버튼을 켜 두면 글자를 선택하는 즉시 칠해진다 (다시 누르면 꺼짐) */
const penbar = $('#penbar');
const PEN_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
const ICON = d => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const LOCK_ICON = ICON('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>');
const UNLOCK_ICON = ICON('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>');
const UL_ICON = ICON('<path d="M7 4v7a5 5 0 0 0 10 0V4"/><path d="M5 20h14"/>');
const BOLD_ICON = ICON('<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7z"/><path d="M7 12h7a3.5 3.5 0 0 1 0 7H7z"/>');
const TRASH_ICON = ICON('<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>');
const ERASE_ICON = ICON('<path d="M20 20H9l-5-5a2 2 0 0 1 0-2.8l8.4-8.4a2 2 0 0 1 2.8 0l5 5a2 2 0 0 1 0 2.8L13 19"/><path d="M8.5 9.5l6 6"/>');
$('#undo').onclick = () => travel(-1); $('#redo').onclick = () => travel(1);
let pen = null, pointerDown = false, penFolded = !!localStorage.getItem('qt.penFold');
function renderPenbar() {
  const t = curTheme();
  penbar.innerHTML = [1, 2, 3].map(n => `<button data-p="h${n}" title="형광펜 ${n}"><i style="background:${esc(hlColor('h' + n, t))}"></i></button>`).join('')
    + `<button data-p="u" title="밑줄">${UL_ICON}</button><button data-p="b" title="굵게">${BOLD_ICON}</button><button data-p="clear" title="지우개">${ERASE_ICON}</button>`;
  penbar.insertAdjacentHTML('beforeend', `<span class="sep"></span><button id="penFold" title="${penFolded ? '펜 펼치기' : '펜 접기'}">${PEN_ICON}</button>`);
  penbar.classList.toggle('folded', penFolded);
  $('#penFold').onclick = () => { penFolded = !penFolded; localStorage.setItem('qt.penFold', penFolded ? '1' : ''); if (penFolded) pen = null; renderPenbar(); };
  for (const b of $$('button[data-p]', penbar)) b.classList.toggle('on', b.dataset.p === pen);
  $('#topbar').hidden = false; $('#zoombar').hidden = false;
  document.body.dataset.pen = pen || '';
}
penbar.addEventListener('click', e => { const b = e.target.closest('button[data-p]'); if (!b) return; pen = pen === b.dataset.p ? null : b.dataset.p; renderPenbar(); });
function wordAt(x, y) {                        // 화면 좌표 → 그 자리 단어의 [문단 키, 시작, 끝]
  const c = document.caretPositionFromPoint?.(x, y), r = c ? null : document.caretRangeFromPoint?.(x, y);
  const node = c ? c.offsetNode : r?.startContainer, off = c ? c.offset : r?.startOffset;
  const sp = node?.nodeType === 3 ? node.parentElement?.closest('.page [data-o]') : null;
  if (!sp) return null;
  const k = sp.closest('[data-k]').dataset.k, it = parse().find(i => i.key === k); if (!it) return null;
  const t = it.text, stop = ch => ch == null || /\s/.test(ch) || ch === '*';
  let a = +sp.dataset.o + Math.min(off, node.length - 1), b = a;
  if (stop(t[a])) return null;
  while (a > 0 && !stop(t[a - 1])) a--;
  while (b < t.length && !stop(t[b])) b++;
  const edge = /["“”'‘’「」『』()（）.,!?…~]/;
  while (a < b && edge.test(t[a])) a++;
  while (b > a && edge.test(t[b - 1])) b--;
  return b > a ? new Map([[k, [a, b]]]) : null;
}
stage.addEventListener('click', e => {         // 펜을 켠 채 끌지 않고 누르기만 하면 그 단어에 적용
  if (!pen || !getSelection().isCollapsed) return;
  const w = wordAt(e.clientX, e.clientY); if (w) applyMark(pen, w);
});
const penApply = () => { if (pen && !pointerDown && selRanges()) applyMark(pen); };
const penLater = debounce(penApply, matchMedia('(pointer: coarse)').matches ? 700 : 120);   // 터치는 선택 손잡이를 끌 시간을 준다
document.addEventListener('pointerdown', e => { if (stage.contains(e.target)) pointerDown = true; });
document.addEventListener('pointerup', () => { pointerDown = false; penLater(); });
document.addEventListener('pointercancel', () => { pointerDown = false; });
document.addEventListener('selectionchange', penLater);
selbar.addEventListener('pointerdown', e => {
  const b = e.target.closest('button'); if (!b) return;
  e.preventDefault();
  if (b.dataset.a !== 'c') return applyMark(b.dataset.a);
  const s = selRanges(); if (!s) return;        // 입력 창이 뜨면 선택이 풀리므로 범위를 먼저 잡아 둔다
  selbar.hidden = true;
  ask('밑줄 아래에 넣을 설명').then(note => { if (note) applyMark('c', s.ranges, note); });
});

/* ───────── AI 화자 분리 ───────── */
async function runAI() {
  const items = parse().filter(i => i.text != null), msg = $('#aiMsg'), btn = $('#ai');
  if (!items.length) return;
  btn.disabled = true; msg.classList.remove('err'); msg.textContent = 'AI가 읽는 중입니다…';
  try {
    const chars = (curPair()?.chars || []).map(c => ({ name: c.name, aliases: c.aliases, desc: c.desc, user: c.user }));
    const clean = items.map(it => { const map = []; for (let k = 0; k < it.text.length; k++) if (!it.notes.some(f => k >= f.a && k < f.b)) map.push(k); return { map, text: map.map(k => it.text[k]).join('') }; });
    const { results } = await api('split', 'POST', { paragraphs: clean.map(c => c.text), chars });
    let fail = 0;
    results.forEach((r, i) => {
      if (!r) return fail++;
      const m = clean[i].map;
      const segs = r.filter(g => g[1] > g[0] && g[1] <= m.length).map(g => [m[g[0]], m[g[1] - 1] + 1, g[2]]);
      segs.forEach((g, n) => { if (g[2] === 0 && segs[n - 1]?.[2] !== 'x') g[3] = '???'; });      // 누구 말인지 모르는 대사(원문에 이름도 없음)는 ??? 로 — 눌러서 바꿀 수 있다
      (state.ann[items[i].key] ||= {}).segs = segs;
    });
    msg.textContent = `${items.length}문단 중 ${items.length - fail}문단을 표시했습니다.` + (fail ? ` ${fail}문단은 원문과 달라져서 건너뛰었습니다.` : '');
    layout(); saveState();
  } catch (e) { msg.classList.add('err'); msg.textContent = e.message; }
  btn.disabled = false;
}

/* ───────── 설정 화면 ───────── */
function fmt(k, v) { return k === 'weight' ? String(v) : k === 'htmlScale' ? Math.round(v * 100) + '%' : k === 'size' || k === 'padX' || k === 'padY' ? v + 'px' : k === 'ls' || k === 'trLs' || k === 'indent' || k === 'titleLs' || k === 'gap' || k === 'col' || k === 'cmLs' ? (+v).toFixed(2) + 'em' : (+v).toFixed(2); }
const UNIT = { cmSize: '배', trSize: '배', titleSize: 'px', trLs: 'em', indent: 'em', titleLs: 'em', size: 'px', padX: 'px', padY: 'px', ls: 'em', gap: 'em', col: 'em', cmLs: 'em', htmlScale: '배' };
let locked = !!localStorage.getItem('qt.lock');
function setupNumbers() {                      // 슬라이더마다 숫자 입력 칸을 붙이고, 슬라이더가 있는 탭에는 잠금 버튼을 둔다
  for (const e of $$('input[type=range][data-set]')) {
    const k = e.dataset.set, num = el('input', 'num'), box = el('span', 'numbox');
    Object.assign(num, { type: 'number', min: e.min, max: e.max, step: e.step, inputMode: 'decimal' });
    box.append(num, UNIT[k] || '');
    e.closest('.f').querySelector('output').replaceWith(box);
    e._num = num;
    const apply = clamp => {
      let v = parseFloat(num.value); if (Number.isNaN(v)) return;
      if (clamp) { v = Math.min(+e.max, Math.max(+e.min, v)); num.value = v; }
      else if (v < +e.min || v > +e.max) return;          // 치는 도중의 값은 범위 안일 때만 반영
      set[k] = v; e.value = v; relayout(); saveState();
    };
    num.addEventListener('input', () => apply(false));
    num.addEventListener('change', () => apply(true));
  }
  for (const p of $$('.panel')) if ($('input[type=range]', p)) {
    const b = el('button', 'btn lock'); b.type = 'button';
    b.onclick = () => { locked = !locked; localStorage.setItem('qt.lock', locked ? '1' : ''); syncControls(); };
    p.prepend(b);
  }
}
function syncControls() {
  for (const b of $$('.btn.lock')) { b.innerHTML = locked ? LOCK_ICON : UNLOCK_ICON; b.title = locked ? '잠김 — 눌러서 풀기' : '수치·체크박스 잠그기'; b.classList.toggle('on', locked); }
  const bm = $('#bmColor'), chars = curPair()?.chars || [];      // 책갈피 색 선택지는 지금 페어의 인물을 따른다
  bm.innerHTML = '<option value="fg">본문 글자색</option>' + chars.map((c, i) => `<option value="c${i + 1}">${esc(c.name)}</option>`).join('') + '<option value="custom">직접 고르기</option>';
  if (![...bm.options].some(o => o.value === set.bmColor)) set.bmColor = 'fg';
  for (const e of $$('[data-set]')) {
    const k = e.dataset.set;
    if (e.type === 'checkbox') e.checked = !!set[k]; else e.value = set[k];
    if (e._num && document.activeElement !== e._num) e._num.value = set[k];
    if (e.type === 'range') e.disabled = e._num.disabled = locked;
    if (e.type === 'checkbox') e.disabled = locked;
  }
  for (const g of $$('[data-seg]')) for (const b of $$('button', g)) b.classList.toggle('on', b.dataset.v === String(set[g.dataset.seg]));
  $('#title').value = state.title; $('#text').value = state.text;
  $('#colRow').hidden = set.labelMode === 'off';
  const isBm = set.titleMode === 'band' || set.titleMode === 'tab';
  for (const e of $$('.titleFill')) e.hidden = set.titleMode === 'normal' || isBm;
  for (const e of $$('.titleBm')) e.hidden = !isBm;
  $('#titleSizeRow').hidden = set.titleMode !== 'corner';
  $('#bmHex').closest('.f').hidden = !isBm || set.bmColor !== 'custom';
  syncCredit();
}
function syncCredit() { $('#crMain').value = state.cr.main; $('#crSub').value = state.cr.sub; }
function renderPairTheme() {
  const p = curPair(); state.pairId = p.id;
  const home = store.homes.some(h => h.id === p.home) ? p.home : '';
  $('#home').innerHTML = [...store.homes, { id: '', name: '기타' }].map(h => `<option value="${esc(h.id)}"${h.id === home ? ' selected' : ''}>${esc(h.name)}</option>`).join('');
  $('#pair').innerHTML = castsOf(home).map(x => `<option value="${esc(x.id)}"${x.id === p.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('');
  const t = curTheme(); state.themeId = t.id;
  $('#themes').innerHTML = themesFor(p).map(x => `<button class="chip${x.id === t.id ? ' on' : ''}" data-id="${esc(x.id)}"><i style="background:${esc(x.bg)}"></i>${esc(x.name)}${x.pair ? ' <small>전용</small>' : ''}</button>`).join('');
}
function refresh() { renderPairTheme(); renderPenbar(); syncCredit(); layout(); saveState(); }

function bind() {
  setupNumbers();
  $('#titleFont').innerHTML = TITLE_FONTS.map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join('');
  $('#font').innerHTML = FONTS.map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join('');
  $('#tabs').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    $$('#tabs button').forEach(x => x.classList.toggle('on', x === b));
    $$('.panel').forEach(x => x.classList.toggle('on', x.dataset.panel === b.dataset.tab));
    zoom();
  };
  for (const e of $$('[data-set]')) e.addEventListener('input', () => {
    const k = e.dataset.set;
    set[k] = e.type === 'checkbox' ? e.checked : e.type === 'range' ? +e.value : e.value;
    syncControls(); relayout(); saveState();
  });
  for (const g of $$('[data-seg]')) g.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    set[g.dataset.seg] = b.dataset.v; syncControls(); layout(); saveState();
  };
  for (const k of ['title', 'text']) $('#' + k).addEventListener('input', e => { state[k] = e.target.value; relayout(); saveState(); });
  for (const [id, k] of [['crMain', 'main'], ['crSub', 'sub']]) $('#' + id).oninput = e => { state.cr[k] = e.target.value; curPair().cr = { ...state.cr }; saveStore(); relayout(); saveState(); };
  $('#textClear').innerHTML = TRASH_ICON;
  $('#textClear').onclick = () => { state.text = ''; state.ann = {}; syncControls(); layout(); saveState(); $('#text').focus(); };
  $('#typeReset').onclick = () => { applyThemeType(true); syncControls(); layout(); saveState(); };
  $('#paste').onclick = async () => {
    try { const t = await navigator.clipboard.readText(); if (t) { state.text = t; syncControls(); layout(); saveState(); } }
    catch { $('#aiMsg').textContent = '클립보드를 읽을 수 없습니다. 본문 칸에 직접 붙여넣어 주세요.'; }
  };
  $('#ai').onclick = runAI;
  $('#clearAnn').onclick = () => { state.ann = {}; layout(); saveState(); };
  $('#pair').onchange = e => { state.pairId = e.target.value; state.themeId = ''; usePairCredit(); applyThemeType(); syncControls(); refresh(); };
  $('#themes').onclick = e => { const b = e.target.closest('.chip'); if (b) { state.themeId = b.dataset.id; applyThemeType(); syncControls(); refresh(); } };
  $('#home').onchange = e => { const made = useHome(e.target.value); syncControls(); refresh(); if (made) editPair(curPair()); };      // 인물 묶음이 없던 홈이면 하나 만들어 바로 편집 창을 연다
  $('#pairEdit').onclick = () => editPair(curPair());
  $('#pairNew').onclick = () => editPair(null);
  $('#themeEdit').onclick = () => editTheme(curTheme());
  $('#themeNew').onclick = () => editTheme(null);
  $('#saveAll').onclick = () => savePages(pages.map((_, i) => i));
  $('#shareAll').onclick = shareAll;
  $('#logout').onclick = () => { localStorage.removeItem('qt.token'); location.reload(); };
}

/* ───────── 페어·테마 편집 창 ───────── */
const dlg = $('#dlg'), dlgBody = $('#dlgBody');
function openDlg(html, onClick) {
  dlgBody.innerHTML = html;
  dlgBody.onclick = e => { const b = e.target.closest('button[data-act]'); if (b) { e.preventDefault(); onClick(b.dataset.act, b); } };
  dlg.showModal();
}
function ask(title, value = '') {
  return new Promise(res => {
    let done = false; const finish = v => { if (done) return; done = true; dlg.close(); res(v); };
    openDlg(`<h2>${esc(title)}</h2><input type="text" name="ask" value="${esc(value)}" autocomplete="off">
      <div class="foot"><button class="btn" data-act="cancel">취소</button><button class="btn primary" data-act="ok">확인</button></div>`,
    act => finish(act === 'ok' ? $('[name=ask]', dlgBody).value.trim() || null : null));
    const inp = $('[name=ask]', dlgBody);
    inp.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); finish(inp.value.trim() || null); } };
    dlg.addEventListener('close', () => finish(null), { once: true });
    setTimeout(() => { inp.focus(); inp.select(); }, 30);
  });
}
function sure(b, text) {                       // 삭제 버튼: 한 번 누르면 문구가 바뀌고, 한 번 더 눌러야 실행
  if (b.dataset.sure) return true;
  b.dataset.sure = '1'; b.textContent = text; return false;
}
/* 새 페어의 기본 전용 테마: 형광펜 색을 인물 색에서 뽑는다 (1 = 첫 인물, 2 = 둘째 인물, 3 = 두 색의 중간 색상) */
function hexToHsl(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}
function hslToHex(h, s, l) {
  const f = n => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
  return '#' + f(0) + f(8) + f(4);
}
function hlFromChars(chars, dark) {
  const hs = chars.slice(0, 2).map(c => hexToHsl(dark ? c.dark : c.light));
  if (!hs.length) hs.push([220, 0.6, 0.5]);
  if (hs.length < 2) hs.push([(hs[0][0] + 40) % 360, hs[0][1], hs[0][2]]);
  let d = hs[1][0] - hs[0][0]; if (d > 180) d -= 360; if (d < -180) d += 360;
  const mid = Math.abs(d) < 25 ? (hs[0][0] + 180) % 360 : (hs[0][0] + d / 2 + 360) % 360;      // 두 색이 비슷하면 반대쪽 색상으로
  const tint = (h, sat) => dark ? hslToHex(h, Math.min(0.5, Math.max(0.25, sat * 0.6)), 0.27) : hslToHex(h, Math.min(0.9, Math.max(0.45, sat)), 0.87);
  return { h1: tint(hs[0][0], hs[0][1]), h2: tint(hs[1][0], hs[1][1]), h3: tint(mid, (hs[0][1] + hs[1][1]) / 2) };
}
const pairHl = chars => ({ light: hlFromChars(chars, false), dark: hlFromChars(chars, true) });
function copyPair(src) {                       // 인물·형광펜 색·전용 테마까지 새 id 로 복사
  const ids = {}, p = JSON.parse(JSON.stringify(src));
  p.id = uid(); p.name = src.name + ' 복사';
  for (const c of p.chars) { const n = uid(); ids[c.id] = n; c.id = n; }
  store.pairs.splice(store.pairs.indexOf(src) + 1, 0, p);
  for (const t of store.themes.filter(t => t.pair === src.id)) {
    const c = JSON.parse(JSON.stringify(t)); c.id = uid(); c.pair = p.id;
    c.labels = Object.fromEntries(Object.entries(c.labels || {}).map(([k, v]) => [ids[k] || k, v]));
    store.themes.push(c);
  }
  return p;
}
const charForm = c => `<div class="char" data-id="${esc(c.id)}">
  <label class="f"><span>이름</span><input type="text" name="name" value="${esc(c.name)}"></label>
  <label class="f"><span>지칭 표현 (쉼표로 구분)</span><input type="text" name="aliases" value="${esc(c.aliases)}"></label>
  <label class="f"><span>설명 (말투·특징 — AI 화자 분리에 쓰임)</span><textarea name="desc" rows="2">${esc(c.desc)}</textarea></label>
  <div class="colors"><label>밝은 배경용 색<input type="color" name="light" value="${esc(c.light)}"></label><label>어두운 배경용 색<input type="color" name="dark" value="${esc(c.dark)}"></label></div>
  <div class="row"><label class="ck"><input type="checkbox" name="user"${c.user ? ' checked' : ''}> 유저 캐릭터</label><button class="btn danger" data-act="delChar" style="margin-left:auto">인물 삭제</button></div>
</div>`;
function editPair(pair) {
  const isNew = !pair;
  const baseHl = dark => { const t = store.themes.find(t => !t.pair && !!t.dark === dark) || SEED().themes[dark ? 1 : 0]; return Object.fromEntries(HL.map(k => [k, pair?.hl?.[dark ? 'dark' : 'light']?.[k] || t[k]])); };
  const hl = { light: baseHl(false), dark: baseHl(true) };
  let hlTouched = false;
  const readChars = () => $$('.char', dlgBody).map(c => ({ id: c.dataset.id, name: $('[name=name]', c).value.trim(), aliases: $('[name=aliases]', c).value.trim(), desc: $('[name=desc]', c).value.trim(), user: $('[name=user]', c).checked, light: $('[name=light]', c).value, dark: $('[name=dark]', c).value }));
  const p = pair || { id: uid(), name: '', home: curPair()?.home || '', chars: [{ id: uid(), name: '', aliases: '', desc: '', user: false, light: '#2f5fd0', dark: '#8fb4ff' }, { id: uid(), name: '', aliases: '', desc: '', user: true, light: '#b8457a', dark: '#f2a3c4' }] };
  openDlg(`<h2>${isNew ? '새 인물 묶음' : '인물 묶음 편집'}</h2>
    <label class="f"><span>페어</span><select name="phome">${[...store.homes, { id: '', name: '기타' }].map(h => `<option value="${esc(h.id)}"${h.id === (store.homes.some(x => x.id === p.home) ? p.home : '') ? ' selected' : ''}>${esc(h.name)}</option>`).join('')}</select></label>
    <label class="f"><span>인물 묶음 이름</span><input type="text" name="pname" value="${esc(p.name)}"></label>
    <div id="chars" style="display:grid;gap:10px">${p.chars.map(charForm).join('')}</div>
    <button class="btn" data-act="addChar">인물 추가</button>
    <div class="f"><span>형광펜 색 (공용 테마에서 이 인물 묶음만 쓰는 색)</span>
      ${[['light', '밝은 배경'], ['dark', '어두운 배경']].map(([m, n]) => `<div class="colors">${HL.map((k, i) => `<label>${n} ${i + 1}<input type="color" name="hl-${m}-${k}" value="${esc(hl[m][k])}"></label>`).join('')}</div>`).join('')}
      <div class="row"><button class="btn" data-act="autoHl">인물 색에서 뽑기</button></div>
      <p class="help">${isNew ? '그대로 두면 저장할 때 인물 색에서 자동으로 뽑습니다.' : '전용 테마에서는 그 테마에 정한 색을 씁니다.'}</p></div>
    <div class="foot">${isNew ? '' : '<button class="btn danger" data-act="del">인물 묶음 삭제</button><button class="btn" data-act="copy">복사</button>'}<button class="btn" data-act="cancel">취소</button><button class="btn primary" data-act="save">저장</button></div>`,
  (act, b) => {
    if (act === 'cancel') return dlg.close();
    if (act === 'addChar') return $('#chars').insertAdjacentHTML('beforeend', charForm({ id: uid(), name: '', aliases: '', desc: '', user: false, light: '#2f5fd0', dark: '#8fb4ff' }));
    if (act === 'delChar') return b.closest('.char').remove();
    if (act === 'autoHl') { const a = pairHl(readChars()); for (const m of ['light', 'dark']) for (const k of HL) $(`[name=hl-${m}-${k}]`, dlgBody).value = a[m][k]; hlTouched = true; return; }
    if (act === 'copy') { const c = copyPair(p); state.pairId = c.id; state.themeId = ''; usePairCredit(); dlg.close(); saveStore(); applyThemeType(); syncControls(); refresh(); return editPair(c); }
    if (act === 'del') {
      if (!sure(b, '전용 테마까지 삭제 — 한 번 더 누르기')) return;
      store.pairs = store.pairs.filter(x => x.id !== p.id); store.themes = store.themes.filter(t => t.pair !== p.id);
    } else {
      p.name = $('[name=pname]', dlgBody).value.trim() || '이름 없음';
      p.home = $('[name=phome]', dlgBody).value;
      p.chars = readChars();
      const picked = Object.fromEntries(['light', 'dark'].map(m => [m, Object.fromEntries(HL.map(k => [k, $(`[name=hl-${m}-${k}]`, dlgBody).value]))]));
      p.hl = isNew && !hlTouched && JSON.stringify(picked) === JSON.stringify(hl) ? pairHl(p.chars) : picked;
      if (isNew) { store.pairs.push(p); state.themeId = ''; }
      state.pairId = p.id;
    }
    if (!store.pairs.length) newCast('');
    if (isNew || !store.pairs.includes(p)) { state.pairId = curPair().id; usePairCredit(); }
    dlg.close(); saveStore(); refresh();
  });
}
const THEME_COLORS = [['bg', '배경'], ['fg', '본문 글자'], ['tc', '제목 글자'], ['sub', '보조 글자 (크레딧·번역·주석)'], ['alt', '괄호·작은따옴표 글자'], ['h1', '형광펜 1'], ['h2', '형광펜 2'], ['h3', '형광펜 3'], ['ul', '밑줄']];
function editTheme(theme) {
  const isNew = !theme, base = curTheme();
  const t = theme || { ...base, id: uid(), name: '', pair: curPair().id, labels: {} };
  t.alt ||= t.sub; t.tc ||= t.fg;
  const ty = themeType(t), tyText = x => `${FONTS.find(f => f.id === x.font)?.name} · ${x.size}px · 자간 ${x.ls} · 행간 ${x.lh} · 문단 ${x.gap}` + (x.padX == null ? '' : ` · 이름 칸 ${x.col} · 여백 가로 ${x.padX} 상하 ${x.padY}`);
  const owner = store.pairs.find(p => p.id === t.pair);
  openDlg(`<h2>${isNew ? '새 테마' : '테마 편집'}</h2>
    <label class="f"><span>테마 이름</span><input type="text" name="tname" value="${esc(t.name)}"></label>
    <label class="f"><span>쓰는 곳</span><select name="scope"><option value="">공용 (모든 인물 묶음)</option>${store.pairs.map(p => `<option value="${esc(p.id)}"${p.id === t.pair ? ' selected' : ''}>${esc(p.name)} 전용</option>`).join('')}</select></label>
    <label class="ck"><input type="checkbox" name="dark"${t.dark ? ' checked' : ''}> 어두운 배경 (이름 라벨에 어두운 배경용 색 사용)</label>
    <div class="colors">${THEME_COLORS.map(([k, n]) => `<label>${n}<input type="color" name="${k}" value="${esc(t[k])}"></label>`).join('')}</div>
    <label class="ck"><input type="checkbox" name="pairHl"${t.pairHl ? ' checked' : ''}> 전용 테마에서도 인물 묶음의 형광펜 색 쓰기 (공용 테마와 같은 색)</label>
    ${t.pair ? '' : '<p class="help">공용 테마의 형광펜 색은 인물 묶음마다 따로 정합니다(인물 묶음 편집). 여기 형광펜 색은 인물 묶음이 따로 정하지 않았을 때만 쓰입니다.</p>'}
    <div class="f"><span>배경 꾸밈 (HTML)</span><textarea name="deco" rows="4" spellcheck="false" placeholder="<style>…</style><div>…</div>">${esc(t.deco || '')}</textarea>
      <p class="help">장 전체를 덮는 층에 글 뒤로 그려집니다. 색은 <code>var(--fg)</code> <code>var(--sub)</code> <code>var(--h1)</code> 처럼 테마 색을 쓸 수 있습니다. 바깥 주소의 이미지·웹폰트는 저장한 이미지에 나오지 않습니다.</p>
      <label class="row">장 아래에 비워 둘 높이 <input class="num" type="number" name="decoSpace" min="0" max="800" value="${+t.decoSpace || 0}"> px</label></div>
    <div class="f"><span>글자·레이아웃 기본값</span><p class="help">${esc(tyText(ty))}</p>
      <label class="ck"><input type="checkbox" name="takeType"${isNew ? ' checked' : ''}> 지금 설정으로 바꾸기</label></div>
    ${owner ? `<div class="f"><span>이 테마에서만 쓰는 이름 라벨 색 (체크하면 적용)</span>${owner.chars.map(c => `<div class="row" data-char="${esc(c.id)}"><label class="ck" style="flex:1"><input type="checkbox" name="on"${t.labels?.[c.id] ? ' checked' : ''}> ${esc(c.name)}</label><input type="color" name="lc" value="${esc(t.labels?.[c.id] || (t.dark ? c.dark : c.light))}" style="width:70px"></div>`).join('')}</div>` : ''}
    <div class="foot">${isNew ? '' : '<button class="btn danger" data-act="del">테마 삭제</button><button class="btn" data-act="copy">테마 복사</button>'}<button class="btn" data-act="cancel">취소</button><button class="btn primary" data-act="save">저장</button></div>`,
  (act, b) => {
    if (act === 'cancel') return dlg.close();
    if (act === 'copy') {                        // 저장돼 있는 테마를 그대로 복사해서, 복사본의 편집 창을 연다
      const c = JSON.parse(JSON.stringify(theme)); c.id = uid(); c.name = theme.name + ' 복사';
      store.themes.push(c); state.themeId = c.id; dlg.close(); saveStore(); applyThemeType(); syncControls(); refresh(); return editTheme(c);
    }
    if (act === 'del') {
      if (store.themes.length <= 1) return void (b.textContent = '테마는 하나 이상 있어야 합니다');
      if (!sure(b, '삭제 — 한 번 더 누르기')) return;
      store.themes = store.themes.filter(x => x.id !== t.id);
    } else {
      t.name = $('[name=tname]', dlgBody).value.trim() || '이름 없음';
      t.pair = $('[name=scope]', dlgBody).value || null;
      t.dark = $('[name=dark]', dlgBody).checked;
      t.pairHl = $('[name=pairHl]', dlgBody).checked;
      for (const [k] of THEME_COLORS) t[k] = $(`[name=${k}]`, dlgBody).value;
      t.type = $('[name=takeType]', dlgBody).checked ? Object.fromEntries([...TYPE_KEYS, ...LAYOUT_KEYS].map(k => [k, set[k]])) : ty;
      if ($('[name=takeType]', dlgBody).checked) { if (state.title.trim()) t.title = state.title; else delete t.title; }      // 제목 문구도 있으면 같이 담는다
      t.deco = $('[name=deco]', dlgBody).value.trim();
      t.decoSpace = Math.min(800, Math.max(0, +$('[name=decoSpace]', dlgBody).value || 0));
      t.labels = {};
      if (t.pair === owner?.id) for (const r of $$('[data-char]', dlgBody)) if ($('[name=on]', r).checked) t.labels[r.dataset.char] = $('[name=lc]', r).value;
      if (isNew) store.themes.push(t);
      state.themeId = t.id;
    }
    dlg.close(); saveStore(); refresh();
  });
}

/* ───────── 시작 ───────── */
function takeShared() {                       // 안드로이드 공유 메뉴에서 넘어온 글
  const q = new URLSearchParams(location.search), t = [q.get('text'), q.get('url')].filter(Boolean).join('\n');
  if (!t) return;
  state.text = t; state.ann = {};
  history.replaceState(null, '', location.pathname);
}
function useIncoming(d) {                     // 로그 사이트에서 드래그해 넘긴 글을 본문으로
  state.text = d.text; state.ann = {};
  if (Array.isArray(d.homes) && d.homes.length) {      // vance.zip 의 지금 페어 목록으로 고쳐 쓴다
    const homes = d.homes.filter(h => h && typeof h.id === 'string' && h.id).map(h => ({ id: h.id.slice(0, 40), name: String(h.name || h.id).slice(0, 80) }));
    if (homes.length && JSON.stringify(homes) !== JSON.stringify(store.homes)) { store.homes = homes; saveStore(); }
  }
  if (typeof d.pairId !== 'string') return;
  if (store.pairs.some(p => p.id === d.pairId)) { if (d.pairId !== state.pairId) { state.pairId = d.pairId; state.themeId = ''; usePairCredit(); applyThemeType(); } }      // 예전 방식: 인물 묶음 id
  else if (!d.pairId || store.homes.some(h => h.id === d.pairId)) useHome(d.pairId, Array.isArray(d.chars) ? d.chars : null);
}
function takeIncoming() {                     // 같은 주소에서 넘긴 글은 localStorage 로 받는다
  let d; try { d = JSON.parse(localStorage.getItem('qt.incoming')); } catch {}
  localStorage.removeItem('qt.incoming');
  if (d?.text && Date.now() - d.at <= 60000) useIncoming(d);
}
/* 다른 주소(vance.zip 의 로그 백업)에서 이 창을 열었으면, 준비됐다고 알리고 글을 메시지로 받는다 */
const INCOMING_FROM = ['https://vance.zip', ...(/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? [`http://localhost:${location.port}`, `http://127.0.0.1:${location.port}`, 'http://localhost:5173'] : [])].filter(o => o !== location.origin);
function listenIncoming() {
  if (!window.opener) return;
  addEventListener('message', e => {
    if (!INCOMING_FROM.includes(e.origin) || e.data?.type !== 'qt-incoming' || typeof e.data.text !== 'string' || !e.data.text.trim()) return;
    useIncoming({ text: e.data.text, pairId: e.data.pairId, homes: e.data.homes, chars: e.data.chars });
    syncControls(); refresh(); commit();
    e.source?.postMessage({ type: 'qt-taken', length: state.text.length, pairId: state.pairId }, e.origin);
  });
  for (const o of INCOMING_FROM) { try { window.opener.postMessage({ type: 'qt-ready' }, o); } catch {} }
}
function start() {
  $('#login').hidden = true; $('#app').hidden = false;
  takeShared(); takeIncoming(); bind();
  { const p = curPair(); if (p && !p.cr && (state.cr.main || state.cr.sub)) { p.cr = { ...state.cr }; saveStore(); } }      // 페어별 크레딧이 생기기 전에 쓰던 값은 지금 페어의 것으로
  syncControls(); refresh(); commit();
  document.fonts?.ready.then(layout);
  listenIncoming();
}
async function boot() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
  $('#loginForm').onsubmit = async e => {
    e.preventDefault();
    const msg = $('#loginMsg'); msg.classList.remove('err'); msg.textContent = '확인 중…';
    try { token = (await api('login', 'POST', { password: $('#loginPw').value })).token; localStorage.setItem('qt.token', token); location.reload(); }
    catch (err) { msg.classList.add('err'); msg.textContent = err.message; }
  };
  if (!token) { $('#login').hidden = false; return; }
  try {
    const d = await api('store');
    if (d.store) { store = d.store; localStorage.setItem('qt.store', JSON.stringify(store)); }
    else { store = store || SEED(); saveStore(); }
    if (migrateStore()) saveStore();
  } catch (e) {
    if (e.status === 401) { localStorage.removeItem('qt.token'); $('#login').hidden = false; return; }
    if (!store) { $('#login').hidden = false; $('#loginMsg').textContent = '서버에 연결할 수 없습니다.'; return; }
    migrateStore();   // 서버가 꺼져 있어도 저장해 둔 값으로 연다
  }
  start();
}
boot();
