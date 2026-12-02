// ===== SmartFM study app — macOS Finder-style interface =====
const IS_ELECTRON = /Electron/i.test(navigator.userAgent);
document.documentElement.classList.toggle('electron', IS_ELECTRON);

const MODES = { manual: 'Manual', suggested: 'Suggested', automatic: 'Automatic' };
const ORDERS = [
  ['manual', 'suggested', 'automatic'], ['manual', 'automatic', 'suggested'],
  ['suggested', 'manual', 'automatic'], ['suggested', 'automatic', 'manual'],
  ['automatic', 'manual', 'suggested'], ['automatic', 'suggested', 'manual']
];
const MODE_PILL = { manual: 'Off', suggested: 'Suggest', automatic: 'Auto-save' };
const MODE_INSTR = {
  manual: 'When a file needs saving, a Save window appears. <b>Browse to the folder you want</b> (double-click to open a folder) and click <b>Save</b>.',
  suggested: 'When a file needs saving, a Save window appears with <b>SmartFM suggestions</b> at the top. Click a suggestion to save there, or browse to your own folder and click <b>Save</b>.',
  automatic: 'When a file needs saving, click <b>Save</b> and <b>SmartFM chooses the folder for you</b>.'
};

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const now = () => performance.now();
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function shuffle(a, r) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function h32(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const crumb = p => p ? p.split('/').join(' › ') : 'Home';

// ---------------- icons ----------------
const ICON = {
  folder: '<svg class="ic" viewBox="0 0 32 26"><path d="M2 4.6A2.6 2.6 0 0 1 4.6 2h7.1l2.7 2.7h13A2.6 2.6 0 0 1 30 7.3v14.1A2.6 2.6 0 0 1 27.4 24H4.6A2.6 2.6 0 0 1 2 21.4z" fill="#e8584a"/><path d="M2 9.1A2.6 2.6 0 0 1 4.6 6.5h22.8A2.6 2.6 0 0 1 30 9.1v12.3A2.6 2.6 0 0 1 27.4 24H4.6A2.6 2.6 0 0 1 2 21.4z" fill="#ff8b7a"/></svg>',
  home: '<svg class="gl" viewBox="0 0 20 20"><path d="M3.5 9.2 10 3.8l6.5 5.4M5.3 8v8h3.6v-4.6h2.2V16h3.6V8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  dl: '<svg class="gl" viewBox="0 0 20 20"><circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10 6v7.2M7 10.4l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  sfolder: '<svg class="gl" viewBox="0 0 20 20"><path d="M2.8 5.2c0-.8.6-1.4 1.4-1.4h3.6l1.6 1.6h6.4c.8 0 1.4.6 1.4 1.4v7.8c0 .8-.6 1.4-1.4 1.4H4.2c-.8 0-1.4-.6-1.4-1.4z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  back: '<svg viewBox="0 0 16 16"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  fwd: '<svg viewBox="0 0 16 16"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  app: '<svg class="appicon" viewBox="0 0 64 64"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a5c"/><stop offset="1" stop-color="#ff3d3d"/></linearGradient></defs><rect x="4" y="4" width="56" height="56" rx="13" fill="url(#sg)"/><path d="M15 22a3 3 0 0 1 3-3h9l3 3h16a3 3 0 0 1 3 3v17a3 3 0 0 1-3 3H18a3 3 0 0 1-3-3z" fill="#fff" opacity=".95"/><path d="m44 10 1.8 4.2L50 16l-4.2 1.8L44 22l-1.8-4.2L38 16l4.2-1.8z" fill="#ffd43b"/><path d="M26 34.5 30 38l8-8" fill="none" stroke="#e0402f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
const EXT_COLOR = { pdf: '#e5482f', docx: '#2b6fd6', xlsx: '#1f8a4c', png: '#8e5bd6', jpg: '#8e5bd6' };
function fileIcon(name) {
  const e = ext(name);
  if (e === 'jpg' || e === 'png') return `<svg class="ic" viewBox="0 0 32 26"><rect x="3" y="2.5" width="26" height="21" rx="2" fill="#fff" stroke="#c9c9ce"/><rect x="5.5" y="5" width="21" height="16" fill="#9fd0f5"/><path d="M5.5 21 13 13l5 5 3-3 5.5 6z" fill="#5fb35a"/><circle cx="21.5" cy="9.5" r="2" fill="#ffd43b"/></svg>`;
  if (e === 'exe' || e === 'dmg') return `<svg class="ic" viewBox="0 0 32 26"><rect x="6" y="2" width="20" height="22" rx="4" fill="#d4d4d9" stroke="#a9a9b0"/><circle cx="16" cy="13" r="5" fill="#fff" stroke="#a9a9b0"/></svg>`;
  return `<svg class="ic" viewBox="0 0 32 26"><path d="M8 1.5h11.5L25 7v17.5H8z" fill="#fff" stroke="#c4c4ca"/><path d="M19.5 1.5V7H25" fill="#ececf0" stroke="#c4c4ca"/><rect x="8.5" y="16" width="16" height="5" fill="${EXT_COLOR[e] || '#8e8e93'}"/></svg>`;
}

// ---------------- fake file metadata (deterministic) ----------------
const KIND = { pdf: 'PDF document', docx: 'Microsoft Word document', xlsx: 'Microsoft Excel spreadsheet', jpg: 'JPEG image', png: 'PNG image', exe: 'Windows executable', dmg: 'Disk Image' };
const SIZE_RANGE = { pdf: [80, 2400], docx: [14, 95], xlsx: [9, 70], jpg: [1200, 4800], png: [180, 1500], exe: [40000, 180000], dmg: [40000, 180000] };
const savedAt = {}; // file name -> Date (files saved during the session)
function fmtTime(d) { return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
function dateOf(name) {
  if (savedAt[name]) return 'Today at ' + fmtTime(savedAt[name]);
  const h = h32(name), d = new Date(2026, 7, 1 + (h % 95), 8 + (h >> 8) % 11, (h >> 4) % 60);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + ' at ' + fmtTime(d);
}
function sizeOf(name) {
  const [lo, hi] = SIZE_RANGE[ext(name)] || [10, 200], kb = lo + (h32(name + 's') % (hi - lo));
  return kb >= 1000 ? (kb / 1000).toFixed(1) + ' MB' : kb + ' KB';
}

// ---------------- logging ----------------
let S = null;
function logEvent(type, detail) {
  if (!S) return;
  const b = S.blocks[S.bi];
  S.events.push({ participant: S.pid, t_ms: Math.round(now() - S.t0), block: S.bi + 1, mode: b ? b.mode : '', scenario: b ? b.scenario.id : '', type, detail: detail || '' });
}
function persist() {
  try { localStorage.setItem('smartfm_' + S.pid, JSON.stringify({ pid: S.pid, order: S.order, saves: S.saves, refinds: S.refinds, events: S.events, distractor: S.distractor })); } catch (e) { }
}
function toCSV(rows) {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  const q = v => { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  return [cols.join(',')].concat(rows.map(r => cols.map(c => q(r[c])).join(','))).join('\n');
}
function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
let clickCount = 0;
document.addEventListener('pointerdown', () => { clickCount++; }, true);

// ---------------- Finder pane (used by the main window and the Save sheet) ----------------
function makeCtx(onNav) { return { path: '', back: [], fwd: [], sel: null, onNav, n: { open: 0, sidebar: 0, pathbar: 0, back: 0, fwd: 0, select: 0 } }; }
function ctxGo(ctx, path, how) {
  if (path === ctx.path) { ctx.sel = null; return; }
  ctx.back.push(ctx.path); ctx.fwd = []; ctx.path = path; ctx.sel = null;
  ctx.n[how]++; ctx.onNav && ctx.onNav(path, how);
}
function ctxStep(ctx, dir) {
  const from = dir === 'back' ? ctx.back : ctx.fwd, to = dir === 'back' ? ctx.fwd : ctx.back;
  if (!from.length) return;
  to.push(ctx.path); ctx.path = from.pop(); ctx.sel = null;
  ctx.n[dir]++; ctx.onNav && ctx.onNav(ctx.path, dir);
}

function sidebarHTML(tree, path) {
  const items = [{ p: '', n: 'Home', ic: ICON.home }].concat(tree.children.map(c => ({ p: c.name, n: c.name, ic: c.name === 'Downloads' ? ICON.dl : ICON.sfolder })));
  return `<div class="side-h">Favorites</div>` + items.map(it => `<div class="side-item ${it.p === path ? 'active' : ''}" data-go="${esc(it.p)}" data-how="sidebar">${it.ic}<span>${esc(it.n)}</span></div>`).join('');
}
function listHTML(tree, path, sel) {
  const node = getFolder(tree, path);
  const entries = node.children.map(c => ({ k: 'folder', n: c.name })).concat(node.files.map(f => ({ k: 'file', n: f })))
    .sort((a, b) => a.n.localeCompare(b.n, undefined, { sensitivity: 'base', numeric: true }));
  const rows = entries.map(e => `<div class="row ${sel === e.n ? 'sel' : ''}" data-k="${e.k}" data-n="${esc(e.n)}">
      <div class="c-name">${e.k === 'folder' ? ICON.folder : fileIcon(e.n)}<span>${esc(e.n)}</span></div>
      <div class="c-date">${dateOf(e.n)}</div><div class="c-size">${e.k === 'folder' ? '--' : sizeOf(e.n)}</div>
      <div class="c-kind">${e.k === 'folder' ? 'Folder' : (KIND[ext(e.n)] || 'Document')}</div></div>`).join('');
  return `<div class="lh"><div class="c-name">Name</div><div class="c-date">Date Modified</div><div class="c-size">Size</div><div class="c-kind">Kind</div></div>
    <div class="rows">${rows}<div class="filler"></div></div>`;
}
function pathbarHTML(path) {
  const parts = path ? path.split('/') : [];
  let h = `<span class="pb" data-go="" data-how="pathbar">${ICON.home}Home</span>`;
  parts.forEach((p, i) => { h += `<span class="pb-sep">›</span><span class="pb" data-go="${esc(parts.slice(0, i + 1).join('/'))}" data-how="pathbar">${ICON.folder}${esc(p)}</span>`; });
  return h;
}

// el must contain .p-side .p-list and optionally .p-path .p-title .p-status .p-back .p-fwd
function mountPane(el, ctx, getTree, opts = {}) {
  ctx.paint = () => {
    const tree = getTree();
    if (!getFolder(tree, ctx.path)) { ctx.path = ''; ctx.back = []; ctx.fwd = []; ctx.sel = null; } // folder gone (scenario changed)
    const node = getFolder(tree, ctx.path);
    el.querySelector('.p-side').innerHTML = sidebarHTML(tree, ctx.path);
    el.querySelector('.p-list').innerHTML = listHTML(tree, ctx.path, ctx.sel);
    const q = c => el.querySelector(c);
    if (q('.p-path')) q('.p-path').innerHTML = pathbarHTML(ctx.path);
    if (q('.p-title')) q('.p-title').innerHTML = (opts.titleIcon ? ICON.folder : '') + esc(ctx.path ? ctx.path.split('/').pop() : 'Home');
    if (q('.p-status')) { const k = node.children.length + node.files.length; q('.p-status').textContent = k + (k === 1 ? ' item' : ' items'); }
    if (q('.p-back')) q('.p-back').disabled = !ctx.back.length;
    if (q('.p-fwd')) q('.p-fwd').disabled = !ctx.fwd.length;
  };
  el.addEventListener('click', e => {
    const go = e.target.closest('[data-go]');
    if (go) { ctxGo(ctx, go.dataset.go, go.dataset.how); return ctx.paint(); }
    if (e.target.closest('.p-back')) { ctxStep(ctx, 'back'); return ctx.paint(); }
    if (e.target.closest('.p-fwd')) { ctxStep(ctx, 'fwd'); return ctx.paint(); }
    const row = e.target.closest('.row');
    // update selection in place (re-rendering here would break double-click)
    const mark = () => { el.querySelectorAll('.row.sel').forEach(r => r.classList.remove('sel')); if (row) row.classList.add('sel'); ctx.afterSelect && ctx.afterSelect(); };
    if (row) { if (ctx.sel !== row.dataset.n) { ctx.sel = row.dataset.n; ctx.n.select++; logEvent('select', row.dataset.n); } mark(); }
    else if (e.target.closest('.rows')) { ctx.sel = null; mark(); }
  });
  el.addEventListener('dblclick', e => {
    const row = e.target.closest('.row');
    if (!row) return;
    if (row.dataset.k === 'folder') { ctxGo(ctx, (ctx.path ? ctx.path + '/' : '') + row.dataset.n, 'open'); ctx.paint(); }
    else if (opts.onOpenFile) opts.onOpenFile(row.dataset.n, row);
  });
  ctx.paint();
}

// ---------------- main window ----------------
let MAIN = makeCtx(null);
const previewTree = cloneTree(SCENARIOS[0].tree);
const curTree = () => (S && S.blocks[S.bi]) ? S.blocks[S.bi].tree : previewTree;

function buildWindow() {
  document.body.innerHTML = `
  <div class="win inert" id="win">
    <aside class="sidebar"><div class="lights"><i></i><i></i><i></i></div><div class="p-side"></div></aside>
    <section class="main" id="main">
      <header class="toolbar">
        <div class="navbtns"><button class="tb p-back">${ICON.back}</button><button class="tb p-fwd">${ICON.fwd}</button></div>
        <div class="p-title title"></div>
        <div class="ext-pill" id="ext-pill" title="SmartFM extension">${ICON.app}<span>SmartFM</span><b id="ext-mode">Ready</b></div>
      </header>
      <div class="p-list list"></div>
      <footer class="pathbar p-path"></footer>
      <div class="statusbar p-status"></div>
    </section>
  </div>
  <div id="sheet-layer"></div>
  <div id="hud"></div>
  <div id="modal-layer"></div>
  <div id="banner"></div>`;
  MAIN = makeCtx(null);
  mountPane($('#win'), MAIN, curTree, {});
}
function setMainInteractive(on) { $('#win').classList.toggle('inert', !on); }
function resetMain(onNav, onOpenFile) {
  MAIN.path = ''; MAIN.back = []; MAIN.fwd = []; MAIN.sel = null; MAIN.onNav = onNav;
  MAIN.n = { open: 0, sidebar: 0, pathbar: 0, back: 0, fwd: 0, select: 0 };
  MAIN.onOpenFile = onOpenFile; MAIN.paint();
}
// main window file-open handler is routed through MAIN.onOpenFile
document.addEventListener('dblclick', e => {
  const row = e.target.closest('#win .row[data-k="file"]');
  if (row && MAIN.onOpenFile && !$('#win').classList.contains('inert')) MAIN.onOpenFile(row.dataset.n, row);
});
function setPill(mode) { $('#ext-mode').textContent = mode ? MODE_PILL[mode] : 'Ready'; $('#ext-pill').dataset.mode = mode || ''; }

// ---------------- modals, sheets, banners ----------------
function modal(html, cls = '') {
  $('#modal-layer').innerHTML = `<div class="backdrop"><div class="modal ${cls}">${html}</div></div>`;
}
function closeModal() { $('#modal-layer').innerHTML = ''; }
function alertBox({ title, body, button, secondary, icon = true }) {
  modal(`${icon ? ICON.app : ''}<h2>${title}</h2><div class="m-body">${body}</div>
    <div class="m-btns">${secondary ? `<button class="mac-btn" id="m2">${secondary}</button>` : ''}<button class="mac-btn default" id="m1">${button}</button></div>`, 'alert');
}
let bannerTimer = null;
function banner(title, body) {
  $('#banner').innerHTML = `<div class="note">${ICON.app}<div class="note-t"><div class="note-h"><b>${title}</b><span>now</span></div><div>${body}</div></div></div>`;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { $('#banner').innerHTML = ''; }, (S ? S.cfg.toast : 2500) + 400);
}

// ---------------- setup (experimenter) ----------------
function screenSetup() {
  buildWindow(); setPill(null);
  let saved = [];
  try { saved = Object.keys(localStorage).filter(k => k.startsWith('smartfm_')); } catch (e) { }
  modal(`<div class="prefs-h">${ICON.app}<div><h2>SmartFM Study Setup</h2><div class="muted">Experimenter only. Complete before handing over the computer.</div></div></div>
    <div class="form">
      <label>Participant</label><input id="pid" type="number" min="1" value="1">
      <label>Mode order</label><select id="order">${ORDERS.map((o, i) => `<option value="${i}">${i + 1}. ${o.map(m => MODES[m]).join(' → ')}</option>`).join('')}</select>
      <span></span><div class="note-sm">Set automatically from the participant number. Scenarios always run Student → Photographer → Organizer.</div>
      <label>Files to refind</label><input id="nref" type="number" min="1" max="12" value="6">
      <label>Distractor (s)</label><input id="dsec" type="number" min="0" value="60">
      <label>Refind limit (s)</label><input id="rto" type="number" min="10" value="60">
      <label>Notification (s)</label><input id="toast" type="number" min="1" step="0.5" value="2.5">
    </div>
    <div class="m-btns">${saved.length ? `<button class="mac-btn" id="dlall">Export ${saved.length} stored session${saved.length > 1 ? 's' : ''}…</button>` : ''}<span class="grow"></span><button class="mac-btn default" id="start">Start Session</button></div>`, 'prefs');
  const pid = $('#pid'), order = $('#order');
  pid.oninput = () => { order.value = String((Math.max(1, +pid.value || 1) - 1) % 6); };
  $('#start').onclick = () => startSession(+pid.value || 1, ORDERS[+order.value], {
    nref: +$('#nref').value || 6, dsec: +$('#dsec').value, rto: +$('#rto').value || 60, toast: (+$('#toast').value || 2.5) * 1000
  });
  if ($('#dlall')) $('#dlall').onclick = () => {
    const all = saved.map(k => JSON.parse(localStorage.getItem(k)));
    download('smartfm_all_save_trials.csv', toCSV(all.flatMap(d => d.saves)));
    download('smartfm_all_refind_trials.csv', toCSV(all.flatMap(d => d.refinds)));
  };
}

function startSession(pid, order, cfg) {
  const r = rng(pid * 7919);
  for (const k in savedAt) delete savedAt[k];
  S = {
    pid, order, cfg, t0: now(), bi: 0, saves: [], refinds: [], events: [], distractor: [], r,
    blocks: order.map((mode, i) => ({ mode, scenario: SCENARIOS[i], tree: cloneTree(SCENARIOS[i].tree), queue: shuffle(SCENARIOS[i].incoming, r), history: [], savedFiles: [] }))
  };
  logEvent('session_start', 'order=' + order.join('>'));
  alertBox({
    title: 'Welcome to SmartFM',
    body: `<p>In this study you'll save some files on a pretend Mac, then try to find them again.</p><p>There are <b>3 parts</b>. Each part has a different set of folders and a different way of saving.</p><p>Work at a natural pace. We're testing the software, not you.</p>`,
    button: 'Begin'
  });
  $('#m1').onclick = screenBlockIntro;
}

function screenBlockIntro() {
  const b = S.blocks[S.bi];
  resetMain(null, null); setPill(b.mode); setMainInteractive(false); // new scenario: start the window at Home
  alertBox({
    title: `Part ${S.bi + 1} of 3: ${esc(b.scenario.label)}`,
    body: `<p>${esc(b.scenario.intro)}</p><div class="instr">${MODE_INSTR[b.mode]}</div><p class="muted">You'll save ${b.queue.length} files. After each one, a notification shows where it went.</p>`,
    button: `Start Part ${S.bi + 1}`
  });
  $('#m1').onclick = () => { closeModal(); logEvent('block_start'); b.ti = 0; trialStart(); };
}

// ---------------- SAVE phase ----------------
function trialStart() {
  const b = S.blocks[S.bi];
  if (b.ti >= b.queue.length) return screenDistractor();
  const [name, desc, intended] = b.queue[b.ti];
  const T = b.trial = { name, desc, intended, preds: predict(b.tree, name, b.history), start: now(), visited: new Set() };
  clickCount = 0;
  logEvent('save_trial_start', name);
  renderSheet();
}

function renderSheet() {
  const b = S.blocks[S.bi], T = b.trial;
  const head = `<div class="sheet-head">
      <div class="saveas"><label>Save As:</label><input readonly value="${esc(T.name)}"></div>
      <div class="sheet-desc">${esc(T.desc)}</div></div>`;
  const prog = `<span class="progress">File ${b.ti + 1} of ${b.queue.length}</span>`;
  if (b.mode === 'automatic') {
    $('#sheet-layer').innerHTML = `<div class="sheet compact">${head}
      <div class="saveas where"><label>Where:</label><div class="auto-where">${ICON.app}<span>Chosen by SmartFM</span></div></div>
      <div class="sheet-foot">${prog}<button class="mac-btn default" id="save">Save</button></div></div>`;
    $('#save').onclick = () => finishSave(T.preds[0].path, 'auto', 1, null);
    return;
  }
  const sugg = b.mode === 'suggested' ? `<div class="sfm">
      <div class="sfm-h">${ICON.app}<b>SmartFM</b><span>Suggested locations</span></div>
      ${T.preds.slice(0, 3).map((p, i) => `<button class="sfm-item" data-s="${i}">${ICON.folder}<span class="sfm-path">${esc(crumb(p.path))}</span><span class="sfm-why">${esc(p.reason)}</span></button>`).join('')}
    </div>` : '';
  $('#sheet-layer').innerHTML = `<div class="sheet">${head}${sugg}
    <div class="sheet-browser" id="sb">
      <div class="sb-bar"><div class="navbtns"><button class="tb p-back">${ICON.back}</button><button class="tb p-fwd">${ICON.fwd}</button></div><div class="p-title sb-loc"></div><span></span></div>
      <div class="sb-body"><div class="sidebar small"><div class="p-side"></div></div><div class="p-list list"></div></div>
    </div>
    <div class="sheet-foot">${prog}<span class="dest" id="dest"></span><button class="mac-btn default" id="save">Save</button></div></div>`;
  const ctx = T.ctx = makeCtx((p, how) => { T.visited.add(p); logEvent('save_nav', how + ':' + (p || 'Home')); });
  const target = () => ctx.sel && getFolder(b.tree, ctx.path).children.some(c => c.name === ctx.sel) ? (ctx.path ? ctx.path + '/' : '') + ctx.sel : ctx.path;
  mountPane($('#sb'), ctx, () => b.tree, { titleIcon: true });
  const paint = ctx.paint, showDest = () => { $('#dest').innerHTML = 'Save to: <b>' + esc(crumb(target())) + '</b>'; };
  ctx.paint = () => { paint(); showDest(); };
  ctx.afterSelect = showDest;
  ctx.paint();
  document.querySelectorAll('[data-s]').forEach(x => x.onclick = () => finishSave(T.preds[+x.dataset.s].path, 'suggestion', +x.dataset.s + 1, ctx));
  $('#save').onclick = () => finishSave(target(), ctx.sel && target() !== ctx.path ? 'selected_folder' : 'current_folder', 0, ctx);
}

function finishSave(path, via, rank, ctx) {
  const b = S.blocks[S.bi], T = b.trial;
  const ms = Math.round(now() - T.start);
  getFolder(b.tree, path).files.push(T.name);
  savedAt[T.name] = new Date();
  b.history.push(path); b.savedFiles.push({ name: T.name, path });
  const top3 = T.preds.slice(0, 3).map(p => p.path), n = ctx ? ctx.n : { open: 0, sidebar: 0, pathbar: 0, back: 0, fwd: 0, select: 0 };
  S.saves.push({
    participant: S.pid, block: S.bi + 1, mode: b.mode, scenario: b.scenario.id, trial: b.ti + 1,
    file: T.name, intended_folder: T.intended, saved_folder: path || 'Home', saved_matches_intended: path === T.intended ? 1 : 0,
    pred_top1: top3[0], pred_top1_correct: top3[0] === T.intended ? 1 : 0, pred_in_top3: top3.includes(T.intended) ? 1 : 0,
    saved_via: via, suggestion_rank_used: b.mode === 'manual' ? '' : rank,
    time_ms: ms, clicks: clickCount, folders_opened: n.open, sidebar_clicks: n.sidebar, pathbar_clicks: n.pathbar,
    back_clicks: n.back, forward_clicks: n.fwd, selections: n.select, distinct_folders_visited: T.visited.size
  });
  logEvent('save', T.name + ' -> ' + (path || 'Home') + ' via ' + via);
  persist();
  $('#sheet-layer').innerHTML = '';
  // identical notification in every mode, so exposure to the location is equal across conditions
  banner('File Saved', `“${esc(T.name)}” was saved to <b>${esc(crumb(path))}</b>`);
  setTimeout(() => { b.ti++; trialStart(); }, S.cfg.toast);
}

// ---------------- distractor ----------------
function screenDistractor() {
  const b = S.blocks[S.bi];
  logEvent('save_phase_end');
  if (!S.cfg.dsec) return screenRefindIntro();
  let end = now() + S.cfg.dsec * 1000, correct = 0, attempted = 0, q;
  modal(`<h2>Quick break: maths</h2><div class="m-body"><p>Answer as many as you can. Press Return after each answer.</p>
    <div id="q" class="q"></div><input id="ans" type="number" class="ans" autocomplete="off"><div class="muted" id="timer"></div></div>`, 'alert');
  const next = () => { const a = 10 + Math.floor(S.r() * 40), c = 10 + Math.floor(S.r() * 40); q = { a, c }; $('#q').textContent = `${a} + ${c} = ?`; $('#ans').value = ''; $('#ans').focus(); };
  next();
  $('#ans').onkeydown = e => { if (e.key === 'Enter' && $('#ans').value !== '') { attempted++; if (+$('#ans').value === q.a + q.c) correct++; next(); } };
  const tick = setInterval(() => {
    const left = Math.ceil((end - now()) / 1000);
    if (left <= 0) {
      clearInterval(tick);
      S.distractor.push({ participant: S.pid, block: S.bi + 1, mode: b.mode, attempted, correct });
      logEvent('distractor_end', `attempted=${attempted} correct=${correct}`);
      screenRefindIntro();
    } else $('#timer').textContent = left + ' seconds left';
  }, 250);
}

// ---------------- REFIND phase ----------------
function screenRefindIntro() {
  const b = S.blocks[S.bi];
  b.targets = shuffle(b.savedFiles, S.r).slice(0, Math.min(S.cfg.nref, b.savedFiles.length));
  alertBox({
    title: 'Now find some of your files',
    body: `<div class="instr">You'll be shown a file name. <b>Browse the folders and double-click the file</b> when you find it. There is no search.</div><p class="muted">${b.targets.length} files. If you can't find one, click “I Can't Find It”.</p>`,
    button: 'Start'
  });
  $('#m1').onclick = () => { closeModal(); b.ri = 0; refindStart(); };
}

function refindStart() {
  const b = S.blocks[S.bi];
  if (b.ri >= b.targets.length) { $('#hud').innerHTML = ''; setMainInteractive(false); return endBlock(); }
  const tg = b.targets[b.ri];
  const R = b.rtrial = { ...tg, start: now(), wrongFolders: 0, wrongFiles: 0, visited: new Set(), done: false };
  clickCount = 0;
  logEvent('refind_start', tg.name);
  const onPath = p => !p || tg.path === p || tg.path.startsWith(p + '/');
  resetMain((p, how) => { R.visited.add(p); if (!onPath(p)) R.wrongFolders++; logEvent('refind_nav', how + ':' + (p || 'Home')); },
    (f) => {
      if (R.done) return;
      if (f === tg.name && MAIN.path === tg.path) return finishRefind(true, false);
      R.wrongFiles++; logEvent('refind_wrong_file', f); hudMsg('That’s not the file. Keep looking.', 'bad');
    });
  setMainInteractive(true);
  $('#hud').innerHTML = `<div class="hud"><div class="hud-l">${fileIcon(tg.name)}<div><div class="muted small">Find this file (${b.ri + 1} of ${b.targets.length})</div><b>${esc(tg.name)}</b></div></div>
    <div class="hud-msg" id="hudmsg"></div><button class="mac-btn" id="giveup">I Can’t Find It</button></div>`;
  $('#giveup').onclick = () => finishRefind(false, false);
  R.timer = setTimeout(() => finishRefind(false, true), S.cfg.rto * 1000);
}
let hudTimer;
function hudMsg(t, cls) { const m = $('#hudmsg'); if (!m) return; m.textContent = t; m.className = 'hud-msg ' + cls; clearTimeout(hudTimer); hudTimer = setTimeout(() => { if ($('#hudmsg')) $('#hudmsg').textContent = ''; }, 1400); }

function finishRefind(success, timedOut) {
  const b = S.blocks[S.bi], R = b.rtrial;
  if (R.done) return; R.done = true;
  clearTimeout(R.timer);
  const save = S.saves.find(s => s.block === S.bi + 1 && s.file === R.name), n = MAIN.n;
  S.refinds.push({
    participant: S.pid, block: S.bi + 1, mode: b.mode, scenario: b.scenario.id, trial: b.ri + 1,
    file: R.name, saved_folder: R.path, saved_matches_intended: save ? save.saved_matches_intended : '',
    success: success ? 1 : 0, gave_up: !success && !timedOut ? 1 : 0, timed_out: timedOut ? 1 : 0,
    time_ms: Math.round(now() - R.start), clicks: clickCount, folders_opened: n.open, wrong_folders_entered: R.wrongFolders,
    sidebar_clicks: n.sidebar, pathbar_clicks: n.pathbar, back_clicks: n.back, forward_clicks: n.fwd, wrong_file_opens: R.wrongFiles
  });
  logEvent('refind_end', `${R.name} success=${success ? 1 : 0}${timedOut ? ' timeout' : ''}`);
  persist();
  const go = () => { b.ri++; refindStart(); };
  if (success) { hudMsg('Found it!', 'good'); setMainInteractive(false); setTimeout(go, 700); } else go();
}

function endBlock() {
  logEvent('block_end'); persist();
  S.bi++;
  if (S.bi < S.blocks.length) {
    alertBox({ title: `Part ${S.bi} complete`, body: '<p>Take a short break if you like.</p>', button: `Continue to Part ${S.bi + 1}` });
    $('#m1').onclick = screenBlockIntro;
  } else screenEnd();
}

function screenEnd() {
  logEvent('session_end'); persist(); setPill(null);
  modal(`${ICON.app}<h2>All done. Thank you!</h2><div class="m-body"><p>Please let the researcher know you've finished.</p>
    <div class="exp">Researcher: export data for participant ${S.pid}</div></div>
    <div class="m-btns col"><button class="mac-btn" id="d1">Save Trials CSV…</button><button class="mac-btn" id="d2">Refind Trials CSV…</button>
    <button class="mac-btn" id="d3">Event Log CSV…</button><button class="mac-btn" id="d4">Distractor CSV…</button><button class="mac-btn default" id="new">Back to Setup</button></div>`, 'alert');
  const p = 'smartfm_P' + S.pid + '_';
  $('#d1').onclick = () => download(p + 'save_trials.csv', toCSV(S.saves));
  $('#d2').onclick = () => download(p + 'refind_trials.csv', toCSV(S.refinds));
  $('#d3').onclick = () => download(p + 'events.csv', toCSV(S.events));
  $('#d4').onclick = () => download(p + 'distractor.csv', toCSV(S.distractor));
  $('#new').onclick = () => { S = null; screenSetup(); };
}

screenSetup();
