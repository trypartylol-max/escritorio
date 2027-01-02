'use strict';
/* Escritorio — app independiente. Los datos llegan de la API de Apps Script con una clave
   que solo vive en este dispositivo (localStorage). Este archivo no contiene datos personales. */
const API = 'https://script.google.com/macros/s/AKfycbyljFHpv10NvGR2XKSZTw401TdhNsw_KeL53iIgMKIHxaL5y1ll-J5PwLUepsBu1FkVDQ/exec';
const PRIV = 'https://script.google.com/macros/s/AKfycbz7uwOF4lhMMvCY0L_ttaWZ09Bi6fUaO7t3C49FxJXe6mVxvvBvZuizQhfC5DKJ-Y6hPw/exec';
/* Abrir Caja ya filtrada (mes actual; t = real|fut|all, cat = categoría, q = texto) */
const cajaUrl = (o = {}) => PRIV + '?p=caja&m=' + (new Date().getMonth() + 1) + Object.entries(o).filter(([, v]) => v != null && v !== '').map(([k, v]) => '&' + k + '=' + encodeURIComponent(v)).join('');
const cajaA = (o, label) => '<a class="cj" href="' + cajaUrl(o) + '" target="_blank" rel="noopener" title="Ver sus movimientos en Caja">' + label + '</a>';
const LS = { proj: 'esc-proj-v1', key: 'esc-key', cache: 'esc-cache-v1', queue: 'esc-queue-v1', priv: 'esc-priv', apps: 'hub-custom-v1', cmp: 'esc-cmp-open', agc: 'esc-ag-col', pjsort: 'esc-pj-sort' };
const SECTIONS = ['Diario', 'Dinero', 'Sistema', 'Forms', 'Otros'];
const OLD_SEC = { Apps: 'Diario' };   // apps propias guardadas con la sección vieja
/* f: 1 = va dentro de la carpeta del dock (FOLDER), como en el celular */
const FOLDER = 'Más';
const BUILTIN = [
  // Diario: lo que se abre casi todos los días
  { s: 'Diario', n: 'Cocina', img: './icons/cocina.png', i: '🍳', c: '#2a1f14', u: 'https://trypartylol-max.github.io/cocina/' },
  { s: 'Diario', n: 'Coach', img: './icons/coach.png', i: '🤸', c: '#1b2430', u: 'https://trypartylol-max.github.io/coach/' },
  // Dinero
  { s: 'Dinero', n: 'Caja', img: './icons/caja.png', i: '₪', c: '#142a22', u: PRIV + '?p=caja' },
  { s: 'Dinero', n: 'Radar', img: './icons/radar.svg', i: '◎', c: '#123c34', u: 'https://radar.dafhq.com/' },
  // Sistema: casa y desarrollo
  { s: 'Sistema', n: 'netaudit', f: 1, img: './icons/netaudit.png', i: '📡', c: '#13232e', u: 'https://homecloud.taild07c37.ts.net:8445/' },
  { s: 'Sistema', n: 'SHAAH local', img: './icons/shaah.png', i: '⌂', c: '#16202a', u: 'http://localhost:8080/' },
  // Forms
  { s: 'Forms', n: 'Event Scorecard', img: './icons/scorecard.png', i: '🎪', c: '#2a2418', u: 'https://trypartylol-max.github.io/scorecard/' },
  // Otros: casi no se usan, quedan al fondo
  { s: 'Otros', n: 'Agencia de viajes', img: './icons/kosher.png', i: '✈️', c: '#0f3d5e', u: 'https://kosher-viajes.trypartylol.workers.dev/' },
  { s: 'Otros', n: 'Torre de Control', f: 1, img: './icons/control.png', i: '🗼', c: '#1f1b2b', u: 'https://trypartylol-max.github.io/shaah/control/' },
  { s: 'Otros', n: 'Libro Mayor', f: 1, img: './icons/libro.png', i: '📒', c: '#2a2618', u: PRIV + '?p=libro' }
];

const $ = id => document.getElementById(id);
const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => (n < 0 ? '−' : '') + '₪' + Math.abs(Math.round(n || 0)).toLocaleString('en-US');
const moneyH = n => (n < 0 ? '−' : '') + '<span class="cur">₪</span>' + Math.abs(Math.round(n || 0)).toLocaleString('en-US');
const B = s => '<b>' + esc(s) + '</b>';
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const cap = s => String(s || '').replace(/^./, c => c.toUpperCase());

let KEY = get(LS.key, '');
let D = null, AG = [];
let custom = get(LS.apps, []);

/* ---------- red ---------- */
/* Sesión: la de Google de SHAAH (mismo sitio) o, si no hay, la clave del dispositivo. */
const SB_URL = 'https://llpyxktcfubhmthqujpa.supabase.co';
const SB_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxscHl4a3RjZnViaG10aHF1anBhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk4MTQyMzEsImV4cCI6MjA5NTM5MDIzMX0.4dutcaJzjhuR9IQRlpBetGgLalaSZCiEDdl3oSI_f2A';
let sb = null;
try { if (window.supabase) sb = window.supabase.createClient(SB_URL, SB_ANON, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce', storage: window.localStorage } }); } catch (e) {}
async function session() {
  if (!sb) return null;
  try { const r = await sb.auth.getSession(); return (r && r.data && r.data.session) || null; } catch (e) { return null; }
}
async function cred() {
  if (KEY) return { key: KEY };
  const s = await session();
  return s ? { jwt: s.access_token } : null;
}
async function apiPost(body) {
  const c = await cred();
  if (!c) throw new Error('clave');
  const r = await fetch(API, { method: 'POST', body: JSON.stringify(Object.assign({ tipo: 'esc' }, c, body)) });
  return r.json();
}
async function apiGet(force) {
  const j = await apiPost({ op: 'all', force: force ? 1 : 0 });
  if (!j.ok) throw new Error(j.error || 'error');
  return j;
}

/* ---------- animación de cifras ---------- */
/* Ganado = cobrado (recibos de Wolt, neto) + estimado (lo apuntado en SHAAH de los días que aún no tienen recibo).
   La API nueva manda `cobrado` y `estimado`. La anterior, desde Plata27, manda en `earned` solo el bruto de los recibos
   y en `week` el estimado: se le quita el 5% de retención de Wolt y se suman. Antes de 2027 `earned` ya era el total. */
const WOLT_RET = .05;
function ingresos(d) {
  if (typeof d.cobrado === 'number' || typeof d.estimado === 'number') { const c = d.cobrado || 0, e = d.estimado || 0; return { cob: c, est: e, tot: c + e, split: true }; }
  const yy = Number((/(\d\d)$/.exec(String(d.sheet || '').trim()) || [])[1] || 0);
  if (yy >= 27) { const c = (d.earned || 0) * (1 - WOLT_RET), e = d.week || 0; return { cob: c, est: e, tot: c + e, split: true }; }
  return { cob: d.earned || 0, est: 0, tot: d.earned || 0, split: false };
}
function countTo(el, v) {
  if (!el) return;
  const from = typeof el._v === 'number' ? el._v : 0;
  el._v = v;
  if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches || from === v) { el.innerHTML = moneyH(v); return; }
  const t0 = performance.now(), dur = 700;
  const step = t => {
    const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    el.innerHTML = moneyH(from + (v - from) * e);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---------- render ---------- */
function render(d) {
  if (!d) return;
  D = d;
  const now = new Date(), day = now.getDate(), dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  $('month').textContent = d.month || 'Escritorio';
  const budget = d.budget || 0, spent = d.spent || 0, inc = ingresos(d), earned = inc.tot, fut = d.future || 0;
  const left = budget - spent, p = budget ? spent / budget : 0, m = day / dim;

  countTo($('left'), left);
  countTo($('ioEarn'), earned); countTo($('ioSpent'), spent);
  $('ioSplit').hidden = !inc.split;
  $('ioSplit').innerHTML = inc.split ? '<span>' + money(inc.cob) + ' cobrado</span> <span>' + money(inc.est) + ' estimado</span>' : '';
  // Una sola barra: rojo = gastado, verde = lo que queda de lo ganado, rayado = lo gastado por encima de lo ganado.
  const E = Math.max(0, earned), G = Math.max(0, spent), io = v => v / Math.max(E, G, 1) * 100 + '%';
  $('ioSpentBar').style.width = io(Math.min(E, G)); $('ioEarnBar').style.width = io(Math.max(0, E - G)); $('ioOverBar').style.width = io(Math.max(0, G - E));
  $('left').style.color = left < 0 ? 'var(--c-spent)' : '';
  // Ritmo hoy: todo el budget (renta incluida) repartido por días: budget ÷ días del mes × días pasados.
  const paceAmt = budget * m, ahead = spent > paceAmt * 1.05;
  // Por día: lo que queda repartido entre los días que faltan (el último día cuenta como uno).
  $('dayBox').hidden = left <= 0;
  if (left > 0) countTo($('perDay'), Math.floor(left / Math.max(1, dim - day)));

  // Detalle: el budget del mes en cifras. No repite lo de arriba (te quedan, por día, ganado, gastado): lo gastado va solo en %.
  const rest = budget - spent - fut;
  renderStats([
    { k: 'budget', n: 'Budget', v: budget, d: 'budget' },
    { k: 'used', c: p >= 1 ? 'bad' : ahead ? 'warn' : '', n: 'Usado', txt: Math.round(p * 100) + '%', d: 'spent' },
    { k: 'pace', n: 'Ritmo hoy', v: paceAmt, d: 'pace' },
    fut ? { k: 'fut', n: 'Futuros', v: fut, d: 'fut' } : null,
    rest > 0 ? { k: 'free', n: 'Libre', v: rest, d: 'free' } : rest < 0 && fut ? { k: 'over', n: 'Te faltan', v: -rest, d: 'free' } : null
  ].filter(Boolean));

  const C = d.cmp || [], tn = C.reduce((s, x) => s + x.now, 0), tf = C.reduce((s, x) => s + (x.prevFull || 0), 0), df = Math.round(tn - tf);

  // foco
  if (!$('focus').hidden) buildFocus(true);

  // categorías
  const sel = $('aCat'), cur = sel.value;
  if (d.cats && d.cats.length) { sel.innerHTML = '<option value="">Categoría</option>' + d.cats.map(c => '<option value="' + esc(c.code) + '">' + esc(c.name) + '</option>').join(''); sel.value = cur; }

  renderMetas(d.metas || []);
  renderCmp(d, C, tn, tf, df);
  renderVouchers(d.vouchers || []);
  renderQuick(d);
  renderAlerts(d);
  if (!$('drawer').hidden && $('drawer').dataset.kind) openDrawer($('drawer').dataset.kind);
}

/* ---------- detalle del budget: una fila de cifras; tocar una abre su detalle ---------- */
const statPrev = {};
function renderStats(list) {
  const box = $('moBar'), foc = box.contains(document.activeElement) ? document.activeElement.dataset.detail : null;
  box.innerHTML = list.map(a => '<button type="button" class="bs bs-' + a.k + (a.c ? ' ' + a.c : '') + '" data-detail="' + a.d + '"><small>' + esc(a.n) + '</small><b class="pv">' + (a.txt || money(a.v)) + '</b></button>').join('');
  [...box.children].forEach((b, i) => {
    const a = list[i], el = b.querySelector('b');
    b.onclick = () => openDrawer(a.d);
    if (!a.txt) { el._v = statPrev[a.k] ?? 0; countTo(el, a.v); statPrev[a.k] = a.v; }
  });
  if (foc) box.querySelector('[data-detail="' + foc + '"]')?.focus();
}

/* ---------- categorías en alerta (≥90 % del budget) ---------- */
function catAlerts(d) {
  return (d.catb || []).filter(c => c.budget > 0 && c.spent / c.budget >= 0.9 && Math.round(c.spent) !== Math.round(c.budget))
    .map(c => Object.assign({}, c, { over: c.spent - c.budget, p: c.spent / c.budget }))
    .sort((a, b) => (b.over > 0) - (a.over > 0) || b.over - a.over || b.p - a.p);
}
function renderAlerts(d) {
  const A = catAlerts(d);
  $('alerts').hidden = !A.length;
  $('alerts').innerHTML = A.map(c => '<button type="button" class="al' + (c.over > 0 ? ' over' : '') + '" title="' + esc(money(c.spent) + ' de ' + money(c.budget)) + '"><span>' + esc(c.name) + '</span><b class="pv">' + (c.over > 0 ? '+' + money(c.over) : Math.round(c.p * 100) + '%') + '</b></button>').join('');
}
$('alerts').addEventListener('click', ev => { if (ev.target.closest('.al')) openDrawer('spent'); });

/* ---------- borrar gastos recientes ---------- */
async function borrarGasto(x) {
  try {
    const r = await apiPost({ op: 'gasto_borrar', row: x.row, monto: x.monto, comercio: x.com });
    if (!r.ok) throw new Error(r.error);
    render(r.data); toast('Borrado: ' + money(x.monto) + ' · ' + x.com);
    return true;
  } catch (e) { toast('No pude borrarlo: ' + (e.message || 'sin conexión')); return false; }
}

/* ---------- gastos rápidos ----------
   Cada botón rellena merchant y categoría y te deja el cursor en el monto.
   Los "acc" (ej. gasolina) suman el monto a la fila del mes en vez de crear una nueva. */
function renderQuick(d) {
  const names = {}; (d.cats || []).forEach(c => { names[c.code] = c.name; });
  const Q = (d.quick || []).slice(0, 12);
  $('quick').hidden = !Q.length;
  $('quick').innerHTML = Q.map((q, i) => '<button type="button" class="qc' + (q.acc ? ' acc' : '') + '" data-i="' + i + '" title="' + esc((names[q.cat] || q.cat) + (q.acc ? ' · suma al total del mes' : '')) + '"><span>' + esc(cap(q.label || q.com)) + '</span>' +
    (q.monto ? '<b class="pv">' + money(q.monto) + '</b>' : q.acc ? '<b>+ suma</b>' : '') + '</button>').join('');
  $('quick')._q = Q;
}
$('quick').addEventListener('click', ev => {
  const b = ev.target.closest('.qc'); if (!b) return;
  const q = $('quick')._q[+b.dataset.i];
  $('aCat').value = q.cat; $('aCom').value = q.com;
  if (q.monto) $('aMonto').value = q.monto;
  $('aCom').placeholder = q.ask || $('aCom').dataset.ph || $('aCom').placeholder;
  $('addForm').dataset.acc = q.acc ? q.com : '';
  [...$('quick').children].forEach(x => x.classList.toggle('armed', x === b));
  if (q.ask) $('aCom').focus(); else { $('aMonto').focus(); $('aMonto').select(); }
});
$('aCom').dataset.ph = $('aCom').placeholder;
['aCat', 'aCom'].forEach(id => $(id).addEventListener('input', () => { $('addForm').dataset.acc = ''; [...$('quick').children].forEach(x => x.classList.remove('armed')); }));

/* ---------- SHAAH: anillos de hoy y de la semana ---------- */
const ymd = dt => dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
const gradeColor = g => /^S/.test(g) ? 'var(--gold)' : g === 'A' ? 'var(--in)' : g === 'B' ? '#5fb3c7' : g === 'C' ? '#d9a54a' : '#e0796b';
let SH = null;
// Mismos anillos que SHAAH: su escala de notas (GRADE) y su dibujo (ring), piel Original.
const shGrade = p => p >= 95 ? ['S+', '#FFF1A8', '#FFD70099'] : p >= 85 ? ['S', '#FFD700', '#FFD70055'] : p >= 72 ? ['A', '#4ade80', '#4ade8055'] : p >= 45 ? ['B', '#60a5fa', '#60a5fa55'] :
  p >= 30 ? ['C', '#f59e0b', '#f59e0b55'] : p >= 15 ? ['D', '#f97316', '#f9731655'] : ['F', '#ef4444', '#ef444455'];
const shRing = (name, p) => {
  const [l, c, g] = p == null ? ['—', '#9090aa', '#9090aa00'] : shGrade(p), r = 90, len = 2 * Math.PI * r;
  return '<div class="sr1" style="--c:' + c + ';--g:' + g + '"><div class="srg"><svg viewBox="0 0 196 196" aria-hidden="true"><circle cx="98" cy="98" r="' + r + '"/>' +
    (p > 0 ? '<circle class="on" cx="98" cy="98" r="' + r + '" stroke-dasharray="' + len + '" stroke-dashoffset="' + len * (1 - Math.min(100, p) / 100) + '"/>' : '') +
    '</svg><b>' + l + '</b></div><span>' + name + (p == null ? '' : ' · ' + Math.round(p) + '%') + '</span></div>';
};
async function loadShaah() {
  const s = await session();
  if (!s) { $('shaahCard').hidden = true; return; }
  try {
    const t = new Date(), from = new Date(t.getFullYear(), t.getMonth(), t.getDate() - 60);
    const { data, error } = await sb.from('day_logs').select('date,score:data->score,grade:data->>grade,pct:data->pct,max:data->max').gte('date', ymd(from)).lte('date', ymd(t)).order('date', { ascending: false });
    if (error) throw error;
    const H = {}; (data || []).forEach(r => { H[r.date] = r; });
    const ok = r => r && r.max > 0 && r.score >= r.max * 0.3;
    let streak = 0;
    for (let i = 0; i < 60; i++) { const r = H[ymd(new Date(t.getFullYear(), t.getMonth(), t.getDate() - i))]; if (ok(r)) streak++; else if (i > 0) break; }
    const today = H[ymd(t)];
    SH = { today, streak, grade: today && today.grade ? today.grade : null };
    // Semana: promedio de los últimos 7 días con registro, igual que en el historial de SHAAH.
    const pcOf = r => r.pct != null ? +r.pct : r.max ? Math.round(r.score / r.max * 100) : 0;
    const wk = [];
    for (let i = 0; i < 7; i++) { const r = H[ymd(new Date(t.getFullYear(), t.getMonth(), t.getDate() - i))]; if (r) wk.push(pcOf(r)); }
    const week = wk.length ? Math.round(wk.reduce((a, x) => a + x, 0) / wk.length) : null;
    $('shRings').innerHTML = shRing('Diario', today ? (today.max ? today.score / today.max * 100 : pcOf(today)) : null) + shRing('Semanal', week);
    $('shaahCard').hidden = false;
  } catch (e) { /* sin datos de SHAAH: se queda oculto */ }
}

/* Metas: Actual, Milestone, Meta, PONER (lo que falta para el milestone) y Porcentaje — leídos por nombre de columna */
function metaInfo(x) {
  const saved = x.saved || 0, used = x.used || 0;
  const miles = (x.miles && x.miles.length ? x.miles : (x.target ? [x.target] : [])).filter(v => v > 0).sort((a, b) => a - b);
  const total = x.final > 0 ? x.final : (miles[miles.length - 1] || 0);
  let st = 0; while (st < miles.length && saved >= miles[st]) st++;
  const allHit = miles.length > 0 && st >= miles.length;
  const mile = allHit ? miles[miles.length - 1] : (miles[st] || 0);
  const hasMile = miles.length > 0 && mile < total;
  // Mientras queden milestones, la barra va de 0 al último milestone (así se ven los dos bien separados)
  // y el % grande es hacia el milestone que toca ahora. Pasados todos, la barra y el % son hacia la meta final.
  const scale = hasMile && !allHit ? miles[miles.length - 1] : total;
  const pc = hasMile && !allHit ? Math.min(100, saved / mile * 100) : total ? Math.min(100, saved / total * 100) : 0;
  const mileLabel = miles.length > 1 ? 'Milestone ' + (Math.min(st, miles.length - 1) + 1) : 'Milestone';
  return { saved, used, miles, mile, st, total, scale, pc, hasMile, mileLabel, allHit, toMile: Math.max(0, mile - saved), mileHit: allHit, falta: Math.max(0, total - saved), done: total > 0 && saved >= total };
}
function metaBar(m) {
  // Un tramo por milestone (M1, M2…) que nunca desaparece: los pasados quedan en verde con ✓.
  // Cuando ya pasaste todos, se añade el tramo final hacia la meta.
  if (m.hasMile || m.allHit) {
    const steps = m.miles.map((v, i) => ({ v, l: 'M' + (i + 1) }));
    if (m.allHit && m.total > m.miles[m.miles.length - 1]) steps.push({ v: m.total, l: 'Meta' });
    let from = 0;
    return '<div class="segs">' + steps.map((st, i) => {
      const fr = Math.max(0, Math.min(1, (m.saved - from) / (st.v - from || 1)));
      const cls = fr >= 1 ? ' hit' : (from <= m.saved ? ' now' : '');
      from = st.v;
      return '<div class="seg' + cls + '"><div class="tr2"><span class="f" style="width:' + (fr > 0 ? Math.max(fr * 100, 3) : 0) + '%"></span></div>' +
        '<div class="sl pv">' + (fr >= 1 ? '✓ ' : '') + st.l + ' · ' + money(st.v) + (fr >= 1 && st.l !== 'Meta' ? ' superado' : '') + '</div></div>';
    }).join('') + '</div>';
  }
  const fill = m.saved > 0 ? Math.max(Math.min(100, m.total ? m.saved / m.total * 100 : 0), 2.5) : 0;
  return '<div class="tr2' + (m.done ? ' done' : '') + '"><span class="f" style="width:' + fill + '%"></span></div>';
}
/* Metas ocultas (por dispositivo) */
const HID = 'esc-metas-ocultas';
let showHidden = false;
const hiddenMetas = () => get(HID, []);
function setMetaHidden(name, on) {
  const h = hiddenMetas().filter(n => n !== name); if (on) h.push(name);
  set(HID, h); if (D) renderMetas(D.metas || []);
}
function renderMetas(all) {
  const H = hiddenMetas(), vis = all.filter(x => !H.includes(x.name)), hid = all.filter(x => H.includes(x.name));
  const M = showHidden ? vis.concat(hid) : vis;
  $('metasCard').hidden = !all.length;
  $('metasHidBtn').hidden = !hid.length;
  $('metasHidBtn').textContent = showHidden ? 'Ocultar las ocultas' : hid.length + (hid.length === 1 ? ' oculta · mostrar' : ' ocultas · mostrar');
  $('metas').innerHTML = M.map(x => {
    const m = metaInfo(x), isHid = H.includes(x.name);
    return '<div class="mc' + (m.done ? ' done' : '') + (m.pc <= 0 ? ' zero' : '') + (isHid ? ' hid' : '') + '" data-meta="' + esc(x.name) + '">' +
      '<button type="button" class="mc-eye" data-act="' + (isHid ? 'show' : 'hide') + '" title="' + (isHid ? 'Mostrar en el panel' : 'Ocultar del panel') + '" aria-label="' + (isHid ? 'Mostrar ' : 'Ocultar ') + esc(x.name) + '">' + (isHid ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>' : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l18 18M10.6 5.1A10.9 10.9 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7c1.8 0 3.4-.5 4.8-1.3M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>') + '</button>' +
      '<div class="t"><span class="nm">' + esc(x.name) + '</span><span class="pc">' + Math.round(m.pc) + '%</span></div>' +
      '<div class="sv pv"><b>' + money(m.saved) + '</b><span>ahorrado</span></div>' +
      metaBar(m) +
      '<div class="s pv"><span>' + (m.done ? '✓ meta lista' : '<b class="nx">faltan ' + money(m.hasMile && !m.allHit ? m.toMile : m.falta) + '</b> para ' + (m.hasMile && !m.allHit ? m.mileLabel.replace('Milestone', 'M').replace(' ', '') : 'la meta')) + '</span><span>Meta ' + money(m.total) + '</span></div>' +
      (m.used ? '<div class="s2 use pv">en caja ' + money(Math.max(0, m.saved - m.used)) + ' · ya usado ' + money(m.used) + '</div>' : '') +
      '<div class="ap"><button type="button" class="add">+ aportar</button></div></div>';
  }).join('');
}

function renderCmp(d, C, tn, tf, df) {
  $('cmpCard').hidden = !C.length;
  if (!C.length) return;
  $('prevName').textContent = d.prevMonth || 'mes pasado';
  $('cmpS').innerHTML = '<span class="' + (df > 0 ? 'up' : 'dn') + '">' + (df > 0 ? '+' : '−') + money(Math.abs(df)) + '</span><small>vs ' + esc(d.prevMonth || '') + ' completo</small>';
  const Dd = C.map(x => ({ n: x.name, d: Math.round(x.now - (x.prevFull || 0)) })).filter(x => Math.abs(x.d) >= 10);
  const ups = Dd.filter(x => x.d > 0).sort((a, b) => b.d - a.d).slice(0, 5), dns = Dd.filter(x => x.d < 0).sort((a, b) => a.d - b.d).slice(0, 5);
  const mx = Math.max(1, ...Dd.map(x => Math.abs(x.d)));
  const col = (t, L, cls, clr) => '<div class="mvc"><h3>' + t + '</h3>' + (L.length ? L.map(x => '<div class="mvr"><div class="t"><span>' + cajaA({ t: 'real', cat: x.n }, esc(x.n)) + '</span><b class="' + cls + ' pv">' + (x.d > 0 ? '+' : '−') + money(Math.abs(x.d)) + '</b></div><div class="tb"><i style="width:' + (Math.abs(x.d) / mx * 100) + '%;background:' + clr + '"></i></div></div>').join('') : '<div class="muted">nada</div>') + '</div>';
  $('cmp').innerHTML = '<div class="mv">' + col('Gastas más en', ups, 'up', '#e0796b') + col('Gastas menos en', dns, 'dn', 'var(--in)') + '</div>';
}

function vState(x, today) {
  if (!x.vence) return { cls: '', txt: '' };
  if (/venc/i.test(x.vence)) return { cls: ' gone', txt: 'vencido' };
  if (/^\d{4}-\d{2}-\d{2}$/.test(x.vence)) {
    const dd = Math.round((new Date(x.vence + 'T00:00:00') - today) / 864e5);
    return dd < 0 ? { cls: ' gone', txt: 'vencido' } : { cls: dd <= 30 ? ' soon' : '', txt: dd === 0 ? 'vence hoy' : 'vence en ' + dd + ' días' };
  }
  return { cls: '', txt: 'vence ' + x.vence };
}
let VL = [];
function renderVouchers(V) {
  $('vouCard').hidden = !V.length;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  VL = V.map(x => Object.assign({}, x, vState(x, today))).sort((a, b) => ((a.cls === ' gone') - (b.cls === ' gone')) || (b.amount - a.amount));
  const live = VL.filter(x => x.cls !== ' gone');
  $('vouTot').textContent = money(live.reduce((s, x) => s + (x.amount || 0), 0));
  const G = {}; live.forEach(x => { const g = cap(x.group || 'otros'); G[g] = (G[g] || 0) + (x.amount || 0); });
  const gs = Object.keys(G).sort((a, b) => G[b] - G[a]);
  const GC = ['#5dd3a2', '#e0b04f', '#a993f2', '#ee7a68', '#6bb6ee', '#e88fc0'];
  const gcol = {}; gs.forEach((g, k) => { gcol[g] = GC[k % GC.length]; });
  $('vouGroups').innerHTML = gs.length > 1 ? gs.map(g => '<span style="--g:' + gcol[g] + '"><small><i></i>' + esc(g) + '</small><b class="pv">' + money(G[g]) + '</b></span>').join('') : '';
  $('vou').innerHTML = VL.map((x, i) => {
    const g = cap(x.group || 'otros'), nm = cap(([x.name, x.what].filter(Boolean).join(' · ') || x.group || 'Voucher').trim());
    const title = cap(x.what && x.name && x.name !== x.group ? x.what : (x.what || x.name || g)), sub = x.name && x.what && x.name !== x.group ? cap(x.name) : g;
    return '<div class="vc' + x.cls + '" data-i="' + i + '" tabindex="0" role="button" aria-label="Usar ' + esc(nm) + '" style="--g:' + (gcol[g] || '#9aa3ad') + '">' +
      '<span class="vt"><span class="vg">' + esc(sub) + '</span>' + (x.txt ? '<span class="vv">' + esc(x.txt) + '</span>' : '') + '</span>' +
      '<span class="a pv">' + money(x.amount) + '</span><span class="n">' + esc(title) + '</span></div>';
  }).join('');
  vouMore();
}
function vouClose() { document.querySelectorAll('.vc .use').forEach(u => u.remove()); document.querySelectorAll('.vc.open').forEach(v => v.classList.remove('open')); }
async function vouUse(vc, monto) {
  const x = VL[+vc.dataset.i], u = vc.querySelector('.use');
  monto = parseFloat(String(monto).replace(',', '.'));
  if (!x || !x.row || !(monto > 0)) return;
  u.innerHTML = '<span class="muted">Guardando…</span>';
  try {
    const r = await apiPost({ op: 'voucher', row: x.row, nombre: x.name, que: x.what, monto });
    if (!r.ok) throw new Error(r.error);
    render(r.data);
    toast('✓ ' + money(monto) + ' usados · quedan ' + money(Math.max(0, x.amount - monto)));
  } catch (e) { u.innerHTML = '<span class="muted">Error: ' + esc(e.message || 'sin conexión') + '</span>'; }
}
$('vou').addEventListener('click', ev => {
  const vc = ev.target.closest('.vc'); if (!vc) return;
  const x = VL[+vc.dataset.i];
  if (ev.target.closest('.use')) {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.a === 'x') { vouClose(); return; }
    if (b.dataset.a === 'all') { vouUse(vc, x.amount); return; }
    vouUse(vc, vc.querySelector('.use input').value); return;
  }
  if (vc.classList.contains('open') || vc.classList.contains('gone') || !x.row) { vouClose(); return; }
  vouClose(); vc.classList.add('open');
  vc.insertAdjacentHTML('beforeend', '<div class="use"><input type="number" inputmode="decimal" step="any" min="0" placeholder="₪ cuánto usaste" aria-label="Monto usado"><button type="button" class="ok" data-a="use">Usar</button><button type="button" data-a="all">Todo</button><button type="button" class="x" data-a="x" aria-label="Cancelar">✕</button></div>');
  vc.querySelector('.use input').focus();
});
$('vou').addEventListener('keydown', ev => {
  const vc = ev.target.closest('.vc'); if (!vc) return;
  if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.preventDefault(); vouUse(vc, ev.target.value); }
  else if (ev.key === 'Enter' && ev.target === vc) { ev.preventDefault(); vc.click(); }
});
function vouMore() {
  const n = $('vou').children.length;
  $('vouMore').hidden = n <= 6;
  $('vouMore').textContent = $('vou').classList.contains('all') ? 'Ver menos' : '+ ' + (n - 6) + ' más';
}

function renderAgenda(list) {
  AG = list || [];
  const t0 = new Date(); t0.setHours(0, 0, 0, 0);
  const days = [];
  for (let i = 0; i < 5; i++) days.push({ d: new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + i), ev: [], i });
  AG.forEach(e => {
    const s = new Date(e.s);
    let i = Math.round((new Date(s.getFullYear(), s.getMonth(), s.getDate()) - t0) / 864e5);
    if (i < 0 && e.e > t0.getTime()) i = 0;
    if (i >= 0 && i < 5) days[i].ev.push(e);
  });
  const busy = days.filter(x => x.ev.length);
  $('agenda').classList.toggle('muted', !busy.length);
  $('agenda').innerHTML = busy.length ? busy.map(x => '<div class="day"><div class="dd' + (x.i ? '' : ' today') + '"><small>' + (x.i ? esc(x.d.toLocaleDateString('es', { weekday: 'short' }).replace('.', '')) : 'Hoy') + '</small><b>' + x.d.getDate() + '</b></div><div class="devs">' +
    x.ev.map(e => '<div class="ev"><span class="d" style="background:' + esc(e.c || '#6aa0e6') + '"></span><span class="h">' + (e.all ? 'día' : new Date(e.s).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })) + '</span><span>' + esc(e.t) + '</span></div>').join('') + '</div></div>').join('')
    : 'Libre los próximos 5 días';
  const more = busy.length - 1;
  $('agMore').textContent = more > 0 ? '+' + more + (more === 1 ? ' día' : ' días') : '';
}
function agCol(c) {
  $('agCard').classList.toggle('col', c);
  $('agTog').setAttribute('aria-expanded', String(!c));
  set(LS.agc, c);
}
agCol(get(LS.agc, false));
$('agTog').onclick = () => agCol(!$('agCard').classList.contains('col'));

/* ---------- carga ---------- */
function setStatus(ok, at) {
  const t = new Date(at || Date.now()).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  $('status').textContent = ok ? 'en vivo · ' + t : 'sin conexión · datos de las ' + t;
  $('liveDot').classList.toggle('off', !ok);
}
let loading = false;
async function load(force) {
  if (!(await cred())) { showSetup(); return; }
  loadShaah(); loadProyectos();
  if (loading) return;
  loading = true;
  try {
    const j = await apiGet(force);
    set(LS.cache, { data: j.data, agenda: j.agenda || [], at: Date.now() });
    render(j.data); renderAgenda(j.agenda || []);
    setStatus(true);
  } catch (e) {
    if (String(e.message) === 'clave') { const had = !!KEY; KEY = ''; set(LS.key, ''); showSetup(had ? 'La clave no es válida.' : 'Inicia sesión otra vez.'); }
    else { const c = get(LS.cache, null); setStatus(false, c && c.at); }
  } finally { loading = false; }
}

/* ---------- gastos (con cola sin conexión) ---------- */
function toast(msg, act, fn) {
  const t = $('toast'); t.textContent = msg; t.hidden = false;
  if (act) { const b = document.createElement('button'); b.type = 'button'; b.className = 'tact'; b.textContent = act; b.onclick = () => { t.hidden = true; fn(); }; t.appendChild(b); }
  clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, act ? 7000 : 3200);
}

/* ---------- agregar evento (texto libre, con vista previa) ---------- */
const EV_HIST = 'esc-ev-hist';
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const pagoTxt = p => { const a = new Date(p.from + 'T12:00'), b = new Date(p.to + 'T12:00'); return a.getDate() + '–' + b.getDate() + ' ' + b.toLocaleDateString('es', { month: 'short' }).replace('.', ''); };
const pagoCobro = p => { const c = new Date(p.to + 'T12:00'); c.setDate(c.getDate() + 2); return c.getDate() + ' ' + c.toLocaleDateString('es', { month: 'short' }).replace('.', ''); };
const fmtDay = d => { const t0 = new Date(); t0.setHours(0, 0, 0, 0); const n = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - t0) / 864e5); return n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : cap(d.toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '')); };
const fmtHM = d => d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
function evWhen(r) {
  if (r.all) { const days = Math.round((r.end - r.start) / 864e5); return fmtDay(r.start) + ' · todo el día' + (days > 1 ? ' (' + days + ' días)' : ''); }
  return fmtDay(r.start) + ' · ' + fmtHM(r.start) + '–' + fmtHM(r.end);
}
function evChipsBuild() {
  const t0 = new Date(), out = [];
  out.push({ g: 'date', t: 'hoy', l: 'Hoy' }, { g: 'date', t: 'mañana', l: 'Mañana' });
  for (let i = 2; i <= 4; i++) { const d = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + i); out.push({ g: 'date', t: DIAS[d.getDay()], l: cap(DIAS[d.getDay()].slice(0, 3)) }); }
  ['9:00', '13:00', '18:00', '20:00', '21:30'].forEach(h => out.push({ g: 'time', t: h, l: h }));
  out.push({ g: 'dur', t: 'por 30 min', l: '30 min' }, { g: 'dur', t: 'por 2 horas', l: '2 h' }, { g: 'all', t: 'todo el día', l: 'Todo el día' });
  $('evChips').innerHTML = out.map((c, i) => (i && out[i - 1].g !== c.g ? '<i class="sep"></i>' : '') + '<button type="button" class="evc" data-g="' + c.g + '" data-t="' + esc(c.t) + '">' + esc(c.l) + '</button>').join('');
}
function evRender() {
  const q = $('evIn').value, r = EscEvento.parse(q);
  const ok = !!r.title;
  $('evOk').disabled = !ok;
  $('evPrev').innerHTML = q.trim() ? '<span class="evw">' + esc(evWhen(r)) + '</span><b>' + (ok ? esc(r.title) : '<span class="muted">¿qué es?</span>') + '</b>' : '<span class="muted">Escribe como hablas: "cena con Lior viernes 21", "vuelo 3/12 todo el día".</span>';
  document.querySelectorAll('.evc').forEach(c => {
    const g = c.dataset.g, x = EscEvento.parse('x ' + c.dataset.t);
    let on = false;
    if (g === 'date') on = r.hasDate && x.start.toDateString() === r.start.toDateString();
    if (g === 'time') on = r.hasTime && x.start.getHours() === r.start.getHours() && x.start.getMinutes() === r.start.getMinutes();
    if (g === 'dur') on = !r.all && r.dur === x.dur;
    if (g === 'all') on = r.all && r.hasDate;
    c.classList.toggle('on', on);
  });
}
function evOpen() {
  $('evForm').hidden = false; evChipsBuild();
  const hist = get(EV_HIST, []), titles = Array.from(new Set(hist.concat(AG.map(e => e.t)))).slice(0, 40);
  $('evList').innerHTML = titles.map(t => '<option value="' + esc(t) + '">').join('');
  evRender(); $('evIn').focus();
}
function evClose() { $('evForm').hidden = true; $('evIn').value = ''; }
$('evAdd').onclick = () => { $('evForm').hidden ? evOpen() : evClose(); };
$('evX').onclick = evClose;
$('evIn').addEventListener('input', evRender);
$('evChips').addEventListener('click', ev => {
  const c = ev.target.closest('.evc'); if (!c) return;
  const g = c.dataset.g, strip = g === 'date' ? ['date'] : g === 'time' ? ['time', 'all'] : g === 'dur' ? ['dur', 'all'] : ['time', 'dur', 'all'];
  const base = EscEvento.strip($('evIn').value, strip);
  $('evIn').value = c.classList.contains('on') ? base : (base + ' ' + c.dataset.t).trim();
  evRender(); $('evIn').focus();
});
async function addEvento(text) {
  const r = EscEvento.parse(text);
  if (!r.title) { toast('Falta qué es el evento'); return false; }
  try {
    const j = await apiPost({ op: 'evento', t: r.title, s: r.start.getTime(), e: r.end.getTime(), all: r.all });
    if (!j.ok) throw new Error(j.error);
    renderAgenda(j.agenda || []);
    const c = get(LS.cache, null); if (c) { c.agenda = j.agenda || []; set(LS.cache, c); }
    set(EV_HIST, [r.title].concat(get(EV_HIST, []).filter(t => t !== r.title)).slice(0, 30));
    toast('✓ ' + r.title + ' · ' + evWhen(r), 'Deshacer', async () => {
      try { const k = await apiPost({ op: 'evento_borrar', id: j.id }); if (k.ok) { renderAgenda(k.agenda || []); toast('Evento borrado'); } } catch (e) { toast('No pude borrarlo'); }
    });
    return true;
  } catch (e) { toast('Error: ' + (e.message || 'sin conexión')); return false; }
}
$('evForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  $('evOk').disabled = true; $('evOk').textContent = 'Guardando…';
  const ok = await addEvento($('evIn').value);
  $('evOk').textContent = 'Agendar'; $('evOk').disabled = false;
  if (ok) evClose();
});
async function sendGasto(g) {
  const r = await apiPost({ op: 'gasto', monto: g.monto, categoria: g.categoria, comercio: g.comercio, acc: g.acc ? 1 : 0 });
  if (!r || !r.ok) throw Object.assign(new Error((r && r.error) || 'error'), { server: true });
  return r;
}
async function addGasto(g) {
  try {
    const r = await sendGasto(g);
    if (r.sumado) toast('✓ +' + money(g.monto) + ' sumado a ' + g.comercio + (r.total ? ' · total del mes ' + money(r.total) : ''));
    else toast('✓ ' + money(g.monto) + ' · ' + g.comercio + ' guardado en ' + (r.pestana || 'Plata26'), r.fila ? 'Deshacer' : null, () => borrarGasto({ row: r.fila, monto: Number(g.monto), com: g.comercio }));
    load(true);
    return true;
  } catch (e) {
    if (e.server) { toast('Error: ' + e.message); return false; }
    const q = get(LS.queue, []); q.push(g); set(LS.queue, q);
    toast('Sin conexión: ' + money(g.monto) + ' se guardará al volver');
    return true;
  }
}
async function flushQueue() {
  const q = get(LS.queue, []);
  if (!q.length || !(await cred())) return;
  const rest = [];
  for (const g of q) { try { await sendGasto(g); } catch (e) { if (!e.server) rest.push(g); } }
  set(LS.queue, rest);
  if (rest.length < q.length) { toast('✓ ' + (q.length - rest.length) + ' gasto(s) pendientes enviados'); load(true); }
}
$('addForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  const monto = parseFloat(String($('aMonto').value).replace(',', '.')), com = $('aCom').value.trim();
  if (!monto || !com) return;
  $('aBtn').disabled = true;
  const acc = $('addForm').dataset.acc && $('addForm').dataset.acc === com;
  const ok = await addGasto({ monto, categoria: $('aCat').value, comercio: com, acc });
  $('aBtn').disabled = false;
  if (ok) { $('aMonto').value = ''; $('aCom').value = ''; $('aCom').placeholder = $('aCom').dataset.ph; $('addForm').dataset.acc = ''; [...$('quick').children].forEach(x => x.classList.remove('armed')); }
});

/* ---------- aportar a metas ---------- */
$('metasHidBtn').onclick = () => { showHidden = !showHidden; if (D) renderMetas(D.metas || []); };
$('metas').addEventListener('click', async ev => {
  const mc = ev.target.closest('.mc'); if (!mc) return;
  const eye = ev.target.closest('.mc-eye');
  if (eye) {
    const name = mc.dataset.meta;
    if (eye.dataset.act === 'hide') { setMetaHidden(name, true); toast('Ocultaste ' + name, 'Deshacer', () => setMetaHidden(name, false)); }
    else { setMetaHidden(name, false); toast(name + ' vuelve al panel'); }
    return;
  }
  const ap = mc.querySelector('.ap'), name = mc.dataset.meta;
  if (ev.target.classList.contains('add')) {
    ap.innerHTML = '<input type="number" inputmode="decimal" step="any" placeholder="₪ cuánto" aria-label="Monto a aportar"><button type="button" class="ok">Sumar</button><button type="button" class="x" aria-label="Cancelar">✕</button>';
    ap.classList.add("open"); ap.querySelector("input").focus(); return;
  }
  if (ev.target.classList.contains("x")) { ap.classList.remove("open"); ap.innerHTML = '<button type="button" class="add">+ aportar</button>'; return; }
  if (ev.target.classList.contains('ok')) {
    const v = ap.querySelector('input').value; if (!v) return;
    ap.innerHTML = '<span class="muted">Guardando…</span>';
    try { const r = await apiPost({ op: 'aporte', nombre: name, monto: v }); if (!r.ok) throw new Error(r.error); render(r.data); toast('✓ ' + money(+v) + ' sumado a ' + name); }
    catch (e) { ap.innerHTML = '<span class="muted">Error: ' + esc(e.message || 'sin conexión') + '</span>'; }
  }
});
$('metas').addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.closest('.ap')) { const b = ev.target.closest('.ap').querySelector('.ok'); if (b) b.click(); } });
$('vouMore').addEventListener('click', () => { $('vou').classList.toggle('all'); vouMore(); });
$('cmpCard').addEventListener('toggle', () => set(LS.cmp, $('cmpCard').open));
$('cmpCard').open = !!get(LS.cmp, false);

/* ---------- panel de detalle ---------- */
function openDrawer(kind) {
  if (!D) return;
  const d = D, budget = d.budget || 0, spent = d.spent || 0, inc = ingresos(d), earned = inc.tot, fut = d.future || 0;
  const row = (a, b, s) => '<div class="row2"><span>' + a + (s ? '<small>' + s + '</small>' : '') + '</span><span class="pv">' + b + '</span></div>';
  let h = '';
  const now0 = new Date(), dayN = now0.getDate(), dimN = new Date(now0.getFullYear(), now0.getMonth() + 1, 0).getDate(), leftN = dimN - dayN;
  const catName = {}; (d.cats || []).forEach(c => { catName[c.code] = c.name; }); (d.catb || []).forEach(c => { catName[c.code] = c.name; });
  const COTD = ['sup', 'com', 'jag', 'alc', 'gas', 'cas', 'dat', 'soc', 'gen', 'cp'];
  const bar = (a, b) => '<div class="dbar"><i style="width:' + Math.max(0, Math.min(100, b ? a / b * 100 : 0)) + '%"></i></div>';
  const list = (items) => items.map(x => '<div class="row2 drow"><span>' + x.a + (x.s ? '<small>' + x.s + '</small>' : '') + (x.bar || '') + '</span><span class="pv">' + x.b + '</span></div>').join('');
  if (kind === 'budget') {
    const cb = (d.catb || []).filter(c => c.budget > 1);
    const grp = { fij: 0, cot: 0, otr: 0 }, grpS = { fij: 0, cot: 0, otr: 0 };
    cb.forEach(c => { const k = c.code === 'fij' ? 'fij' : COTD.includes(c.code) ? 'cot' : 'otr'; grp[k] += c.budget; grpS[k] += c.spent || 0; });
    h = '<h2>Budget de ' + esc(d.month) + '</h2><div class="big pv">' + moneyH(budget) + '</div>' +
      '<p class="dsub">' + Math.round(budget ? spent / budget * 100 : 0) + '% usado · ' + money(budget / dimN) + ' por día</p>' +
      list([
        { a: 'Fijos', s: money(grpS.fij) + ' pagado', b: money(grp.fij), bar: bar(grpS.fij, grp.fij) },
        { a: 'Día a día', s: 'súper, comida, jagim, transporte, dates… · ' + money(grpS.cot) + ' gastado', b: money(grp.cot), bar: bar(grpS.cot, grp.cot) },
        { a: 'Resto', s: 'ahorro, cursos, deudas, negocio… · ' + money(grpS.otr) + ' gastado', b: money(grp.otr), bar: bar(grpS.otr, grp.otr) }
      ]) +
      '<h3 class="dh">Más grandes</h3>' + list(cb.slice().sort((a, b) => b.budget - a.budget).slice(0, 6).map(c => ({ a: esc(c.name), s: money(c.spent || 0) + ' gastado', b: money(c.budget), bar: bar(c.spent || 0, c.budget) }))) +
      '<div class="row2"><span>Editar budget en Caja</span><span><a href="' + PRIV + '?p=caja" target="_blank" rel="noopener" style="color:var(--in)">abrir ↗</a></span></div>';
  }
  if (kind === 'fut') {
    const F = d.futList || [], sure = F.filter(x => x.m === '#').reduce((s, x) => s + x.a, 0), maybe = F.filter(x => x.m === '?').reduce((s, x) => s + x.a, 0);
    h = '<h2>Futuros</h2><div class="big pv" style="color:var(--c-fut,#e2c27a)">' + moneyH(fut) + '</div>' +
      '<p class="dsub">Agendados para este mes y todavía sin pagar</p>' +
      (F.length ? list(F.slice().sort((a, b) => b.a - a.a).map(x => ({ a: esc(x.n || catName[x.c] || x.c), s: esc(catName[x.c] || x.c || '') + (x.m === '?' ? ' · <span class="dmaybe">quizá</span>' : ''), b: money(x.a) }))) : '') +
      (maybe ? row('Seguros (#)', money(sure)) + row('Quizá (?)', money(maybe), 'si no se pagan, te quedan libres') : '') +
      row('Con futuros te queda', money(budget - spent - fut), leftN > 0 ? money((budget - spent - fut) / leftN) + ' por día · ' + leftN + ' días' : '') +
      '<p class="dnote">Se apuntan en la hoja del mes, arriba de "PAGADO", con # (seguro) o ? (quizá). Al pagarlos, muévelos abajo.</p>';
  }
  if (kind === 'free') {
    const rest = budget - spent - fut, perDay = leftN > 0 ? rest / leftN : rest;
    const cot = (d.catb || []).filter(c => COTD.includes(c.code) && c.budget > 1).map(c => ({ c, r: c.budget - (c.spent || 0) })).sort((a, b) => b.r - a.r);
    h = '<h2>Libre</h2><div class="big pos pv">' + moneyH(Math.max(0, rest)) + '</div>' +
      '<p class="dsub">Budget − gastado − futuros</p>' +
      row('Por día', money(perDay), leftN + (leftN === 1 ? ' día' : ' días') + ' hasta fin de mes') +
      row('Por semana', money(perDay * 7)) +
      row('Si no gastas más', money(rest), 'lo que ahorrarías este mes') +
      (cot.length ? '<h3 class="dh">Lo que queda del día a día</h3>' + list(cot.map(x => ({ a: esc(x.c.name), s: money(x.c.spent || 0) + ' de ' + money(x.c.budget), b: x.r >= 0 ? money(x.r) : '<span style="color:var(--c-spent)">−' + money(-x.r) + '</span>', bar: bar(x.c.spent || 0, x.c.budget) }))) : '');
  }
  if (kind === 'over') {
    const ov = (d.catb || []).filter(c => (c.spent || 0) > c.budget && c.budget > 0).map(c => ({ c, x: c.spent - c.budget })).sort((a, b) => b.x - a.x);
    h = '<h2>Exceso</h2><div class="big neg pv">' + moneyH(spent - budget) + '</div><p class="dsub">Gastado por encima del budget del mes</p>' +
      (ov.length ? '<h3 class="dh">Categorías pasadas</h3>' + list(ov.map(o => ({ a: esc(o.c.name), s: money(o.c.spent) + ' de ' + money(o.c.budget), b: '+' + money(o.x), bar: bar(o.c.spent, o.c.budget) }))) : '');
  }
  if (kind === 'earn') {
    const pg = d.pago, closed = earned - (pg ? pg.amount || 0 : 0);
    h = '<h2>Ganado en ' + esc(d.month) + '</h2><div class="big pos pv">' + moneyH(earned) + '</div>' +
      '<p class="dsub">Por fecha de cobro: lo del 23 a fin de mes cuenta en el mes siguiente</p>' +
      (inc.split ? row('Cobrado', money(inc.cob), 'recibos de Wolt, ya sin la retención') + row('Estimado', money(inc.est), 'apuntado en SHAAH, días que aún no tienen recibo') : row('Pagos cerrados del mes', money(closed))) +
      (pg && !inc.split ? row('Este pago · ' + pagoTxt(pg), money(pg.amount || 0), 'milestones + Work extra · entra el ' + pagoCobro(pg)) : '') +
      row('Gastado', money(spent)) +
      row('Balance', '<span style="color:' + (earned - spent < 0 ? 'var(--c-spent)' : 'var(--c-earn)') + '">' + (earned - spent < 0 ? '−' : '') + money(Math.abs(earned - spent)) + '</span>', fut ? 'con futuros ' + money(earned - spent - fut) : '') +
      '<div class="row2"><span>Apuntar Work extra</span><span><a href="../shaah/" target="_blank" rel="noopener" style="color:var(--in)">SHAAH ↗</a></span></div>';
  }
  if (kind === 'pace') {
    const now = new Date(), day = now.getDate(), dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), left = dim - day;
    const perDay = budget / dim, pace = perDay * day, diff = spent - pace, rest = budget - spent - fut;
    const over = (d.catb || []).filter(c => c.budget > 1 && c.spent > c.budget * day / dim * 1.05).map(c => ({ n: c.name, x: c.spent - c.budget * day / dim })).sort((a, b) => b.x - a.x).slice(0, 4);
    h = '<h2>Ritmo hoy</h2><div class="big pv">' + moneyH(pace) + '</div>' +
      row('Budget del mes', money(budget), money(perDay) + ' por día (' + dim + ' días)') +
      row('Días que ya pasaron', day + ' de ' + dim, money(perDay) + ' × ' + day) +
      row('Gastado', money(spent), diff > 0 ? money(diff) + ' por encima del ritmo' : money(-diff) + ' por debajo del ritmo') +
      (left > 0 ? row('Para el resto del mes', money(Math.max(0, rest)), (rest > 0 ? money(rest / left) + ' por día' : 'sin margen') + ' · ' + left + (left === 1 ? ' día' : ' días') + (fut ? ' · ya descontados ' + money(fut) + ' de futuros' : '')) : '') +
      (over.length ? '<div class="row2"><span>Por encima de su ritmo<small>' + over.map(o => esc(o.n) + ' +' + money(o.x)).join(' · ') + '</small></span><span></span></div>' : '') +
      '<p class="dnote">El ritmo reparte todo el budget (renta incluida) por igual entre los días del mes. Los pagos grandes de principio de mes te ponen por encima un tiempo; es normal.</p>';
  }
  if (kind === 'spent') {
    const names = {}; (d.cats || []).forEach(c => { names[c.code] = c.name; });
    const prev = {}; (d.cmp || []).forEach(x => { prev[x.name] = x.prevFull || 0; });
    const R = d.recent || [];
    const B = (d.catb || []).filter(c => c.spent > 0 || c.budget > 0).sort((a, b) => (b.spent / (b.budget || 1)) - (a.spent / (a.budget || 1)));
    h = '<h2>Gastado en ' + esc(d.month) + '</h2><div class="big neg pv">' + moneyH(spent) + '</div>' +
      (R.length ? '<h3 class="dh">Últimos gastos</h3><div class="rec">' + R.map((x, i) => '<div class="rc' + (x.fut ? ' fut' : '') + '"><span>' + esc(cap(x.com)) + '<small>' + esc(names[x.cat] || x.cat || 'sin categoría') + (x.fut ? ' · futuro' : '') + '</small></span><b class="pv">' + money(x.monto) + '</b><button type="button" class="rdel" data-i="' + i + '" aria-label="Borrar ' + esc(x.com) + '">✕</button></div>').join('') + '</div>' : '') +
      '<h3 class="dh">Por categoría</h3>' + B.map(c => {
        const p = c.budget ? c.spent / c.budget : (c.spent ? 2 : 0), col = p > 1 ? 'var(--out)' : p >= .9 ? 'var(--gold)' : 'var(--in)';
        return '<div class="row2"><span>' + cajaA({ t: 'real', cat: c.name }, esc(c.name)) + '<small>' + (c.budget ? 'budget ' + money(c.budget) : 'sin budget') + (prev[c.name] !== undefined ? ' · ' + esc(d.prevMonth || '') + ' ' + money(prev[c.name]) : '') + '</small></span><span class="pv" style="color:' + (p > 1 ? 'var(--out)' : '') + '">' + money(c.spent) + '</span></div><div class="bar" style="margin:-4px 0 6px"><i style="width:' + Math.min(100, p * 100) + '%;background:' + col + '"></i></div>';
      }).join('');
    $('drawerBody')._recent = R;
  }
  if (kind === 'bal') h = '<h2>Balance</h2><div class="big pv" style="color:' + (earned - spent < 0 ? 'var(--out)' : 'var(--in)') + '">' + moneyH(earned - spent) + '</div>' + row('Ganado', money(earned)) + row('Gastado', money(spent)) + row('Futuros', money(fut)) + row('Con futuros', money(earned - spent - fut));
  const CJ = { spent: [{ t: 'real' }, 'Ver todos los gastos en Caja'], fut: [{ t: 'fut' }, 'Ver futuros en Caja'], over: [{ t: 'real' }, 'Ver gastos en Caja'], free: [{ t: 'real' }, 'Ver gastos en Caja'], bal: [{ t: 'all' }, 'Ver movimientos en Caja'] }[kind];
  if (CJ) h += '<a class="cjfoot" href="' + cajaUrl(CJ[0]) + '" target="_blank" rel="noopener">' + CJ[1] + ' ↗<small>toca un movimiento para corregirlo</small></a>';
  showDrawer(h, kind);
}
function showDrawer(h, kind) {
  $('drawerBody').innerHTML = h; $('drawer').dataset.kind = kind;
  clearTimeout(drawerCloseT); $('drawer').classList.remove('closing'); $('scrim').classList.remove('closing');
  if ($('drawer').hidden) drawerOpener = document.activeElement;
  $('drawer').hidden = false; $('scrim').hidden = false;
  $('drawerX').focus({ preventScroll: true });
}
let drawerOpener = null, drawerCloseT = 0;
function closeDrawer() {
  if ($('drawer').hidden) return;
  const dr = $('drawer'), sc = $('scrim');
  const done = () => { dr.classList.remove('closing'); sc.classList.remove('closing'); dr.hidden = true; sc.hidden = true; dr.dataset.kind = ''; };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) done();
  else { dr.classList.add('closing'); sc.classList.add('closing'); drawerCloseT = setTimeout(done, 190); }
  const o = drawerOpener; drawerOpener = null;
  if (o && document.contains(o)) o.focus({ preventScroll: true });
  else { const k = document.querySelector('#moBar .bs:focus'); if (k) k.blur(); }
}
// Tab se queda dentro del panel mientras está abierto
$('drawer').addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const f = [...$('drawer').querySelectorAll('button,a[href],input,select,[tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent);
  if (!f.length) return;
  const a = f[0], z = f[f.length - 1];
  if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
  else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
});
$('drawerBody').addEventListener('click', async ev => {
  const b = ev.target.closest('.rdel'); if (!b) return;
  const x = ($('drawerBody')._recent || [])[+b.dataset.i]; if (!x) return;
  if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = '¿Borrar?'; setTimeout(() => { if (b.isConnected) { b.classList.remove('sure'); b.textContent = '✕'; } }, 3500); return; }
  b.disabled = true; b.textContent = '…';
  await borrarGasto(x);
});
/* Budget resumido: «Te quedan», «por día», «Ganado» y «Gastado»; el resto se despliega al tocar (se recuerda en este dispositivo). */
function setBudgetOpen(open) {
  $('money').classList.toggle('mini', !open);
  $('moMain').setAttribute('aria-expanded', String(open));
}
$('moMain').onclick = () => { const open = $('money').classList.contains('mini'); set('esc-budget-abierto', open); setBudgetOpen(open); };
setBudgetOpen(!!get('esc-budget-abierto', false));
document.querySelectorAll('[data-detail]').forEach(b => b.addEventListener('click', () => {
  openDrawer(b.dataset.detail);
}));
$('drawerX').onclick = closeDrawer; $('scrim').onclick = closeDrawer;

/* ---------- modos ---------- */
function setPriv(on) { document.body.classList.toggle('priv', on); set(LS.priv, on); }
setPriv(!!get(LS.priv, false));
$('privBtn').onclick = () => setPriv(!document.body.classList.contains('priv'));
document.addEventListener('click', ev => {
  if (!document.body.classList.contains('priv')) return;
  const el = ev.target.closest('.pv'); if (!el || el.classList.contains('rv')) return;
  ev.preventDefault(); ev.stopPropagation();
  el.classList.add('rv'); setTimeout(() => el.classList.remove('rv'), 4000);
}, true);
function setFocus(on) {
  if (on) buildFocus(false);
  $('focus').hidden = !on;
  document.documentElement.classList.toggle('noscroll', on);
  if (on) $('fDeck').scrollLeft = 0;
}

/* ---------- modo foco: una tarjeta por pantalla ---------- */
const COTIDIANO = ['sup', 'com', 'jag', 'alc', 'gas', 'cas', 'dat', 'soc', 'gen', 'cp'];
function projClose(d) {
  const now = new Date(), day = now.getDate(), dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daily = (d.catb || []).filter(c => COTIDIANO.includes(c.code)).reduce((s, c) => s + (c.spent || 0), 0) / Math.max(1, day);
  return Math.round((d.spent || 0) + (d.future || 0) + daily * (dim - day));
}
function relTime(ms) {
  const m = Math.round((ms - Date.now()) / 60000);
  if (m < 60) return m <= 0 ? 'ahora' : 'en ' + m + ' min';
  const h = Math.round(m / 60); if (h < 24) return 'en ' + h + (h === 1 ? ' hora' : ' horas');
  const d = Math.round(h / 24); return 'en ' + d + (d === 1 ? ' día' : ' días');
}
function buildFocus(keep) {
  const d = D || {}, cards = [];
  const now = new Date(), day = now.getDate(), dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const budget = d.budget || 0, spent = d.spent || 0, fut = d.future || 0, left = budget - spent;
  const card = (lbl, val, sub, extra, cls) => '<section class="fcard' + (cls ? ' ' + cls : '') + '"><div class="f-lbl">' + lbl + '</div>' + val + (sub ? '<div class="f-sub">' + sub + '</div>' : '') + (extra || '') + '</section>';
  cards.push(card('Te queda del budget', '<div class="f-v pv"' + (left < 0 ? ' style="color:var(--out)"' : '') + '>' + moneyH(left) + '</div>',
    (fut ? 'con futuros ' + B(money(left - fut)) + ' · ' : '') + B(Math.round(budget ? spent / budget * 100 : 0) + '%') + ' usado · ' + B(dim - day) + ' días'));
  if (d.catb) {
    const pr = projClose(d), diff = budget - pr;
    cards.push(card('A este ritmo cierras en', '<div class="f-v pv" style="color:' + (diff < 0 ? 'var(--out)' : 'var(--in)') + '">' + moneyH(pr) + '</div>',
      diff >= 0 ? B(money(diff)) + ' por debajo del budget' : B(money(-diff)) + ' por encima del budget', '<div class="f-note">gastado + futuros agendados + ritmo de lo cotidiano</div>'));
  }
  const A = catAlerts(d).filter(c => c.over > 0);
  if (A.length) cards.push(card(A.length === 1 ? 'Categoría pasada de budget' : A.length + ' categorías pasadas de budget', '<div class="f-list">' + A.slice(0, 5).map(c => '<div><span>' + esc(c.name) + '</span><b class="pv">+' + money(c.over) + '</b></div>').join('') + '</div>', ''));
  if (SH) {
    const t = SH.today;
    cards.push(card('SHAAH hoy', '<div class="f-v f-grade" style="color:' + (t ? gradeColor(SH.grade) : 'var(--dim)') + '">' + esc(SH.grade || '–') + '</div>',
      (t ? B((t.pct || 0) + '%') + ' · ' + Math.round(t.score || 0) + ' pts' : 'Sin marcar todavía') + ' · ' + (SH.streak ? 'racha ' + B(SH.streak + (SH.streak === 1 ? ' día' : ' días')) : 'sin racha')));
  }
  const t0 = new Date(); t0.setHours(0, 0, 0, 0);
  const nxt = (AG || []).find(e => e.all ? e.e > Date.now() && e.s >= t0.getTime() - 864e5 : e.e > Date.now());
  cards.push(nxt ? card('Próximo', '<div class="f-t">' + esc(nxt.t) + '</div>',
    B(fmtDay(new Date(nxt.s))) + (nxt.all ? ' · todo el día' : ' · ' + fmtHM(new Date(nxt.s)) + ' · ' + relTime(nxt.s)))
    : card('Próximos días', '<div class="f-t">Libre</div>', 'nada en los próximos 5 días'));
  const M = (d.metas || []).filter(x => !hiddenMetas().includes(x.name)).map(x => Object.assign({ x }, metaInfo(x))).filter(m => m.total && !m.done).sort((a, b) => b.pc - a.pc);
  if (M.length) {
    const m = M[0];
    cards.push(card('Meta más cerca', '<div class="f-t">' + esc(m.x.name) + '</div>', B(money(m.saved)) + ' de ' + B(money(m.total)) + ' · faltan ' + B(money(m.falta)) + ' · ' + B(Math.round(m.pc) + '%'),
      '<div class="f-bar"><i style="width:' + m.pc + '%"></i></div>' + (m.hasMile && !m.mileHit ? '<div class="f-note">milestone ' + money(m.mile) + ' · poner ' + money(m.toMile) + '</div>' : '')));
  }
  const V = (VL || []).filter(x => x.cls !== ' gone');
  if (V.length) {
    const tot = V.reduce((s, x) => s + (x.amount || 0), 0);
    const soon = V.filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x.vence)).sort((a, b) => a.vence.localeCompare(b.vence))[0];
    const big = V.slice().sort((a, b) => b.amount - a.amount)[0];
    const pick = soon || big, nm = cap(([pick.name, pick.what].filter(Boolean).join(' · ')));
    cards.push(card('Vouchers', '<div class="f-v pv">' + moneyH(tot) + '</div>', (soon ? 'vence antes: ' : 'el mayor: ') + B(nm + ' ' + money(pick.amount)) + (soon ? ' · ' + esc(soon.txt) : '')));
  }
  const idx = keep ? fIdx() : 0;
  $('fDeck').innerHTML = cards.join('');
  $('fDots').innerHTML = cards.map((_, i) => '<i data-i="' + i + '"' + (i === idx ? ' class="on"' : '') + '></i>').join('');
  if (keep) $('fDeck').scrollLeft = idx * $('fDeck').clientWidth;
}
function fIdx() { const w = $('fDeck').clientWidth || 1; return Math.round($('fDeck').scrollLeft / w); }
function fGo(i) { const n = $('fDeck').children.length; i = Math.max(0, Math.min(n - 1, i)); $('fDeck').scrollTo({ left: i * $('fDeck').clientWidth, behavior: 'smooth' }); }
$('fDeck').addEventListener('scroll', () => { const i = fIdx(); [...$('fDots').children].forEach((d, k) => d.classList.toggle('on', k === i)); }, { passive: true });
$('fDots').addEventListener('click', ev => { const d = ev.target.closest('[data-i]'); if (d) { ev.stopPropagation(); fGo(+d.dataset.i); } });
// Salir: tocar (sin deslizar), deslizar en vertical, ✕ o Esc. Deslizar a los lados cambia de tarjeta.
let fT = null, fMoved = false;
$('focus').addEventListener('touchstart', ev => { fT = { x: ev.touches[0].clientX, y: ev.touches[0].clientY }; fMoved = false; }, { passive: true });
$('focus').addEventListener('touchmove', ev => {
  if (!fT) return;
  const dx = ev.touches[0].clientX - fT.x, dy = ev.touches[0].clientY - fT.y;
  if (Math.abs(dx) > 8 || Math.abs(dy) > 8) fMoved = true;
  if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx) * 1.5) { fT = null; setFocus(false); }
}, { passive: true });
$('focus').addEventListener('click', ev => {
  if (ev.target.closest('.pv.rv') || ev.target.closest('#fDots')) return;
  if (fMoved) { fMoved = false; return; }
  setFocus(false);
});
$('focusBtn').onclick = () => setFocus(true);
$('focusX').onclick = () => setFocus(false);

/* en el celular no hay atajo G: placeholder corto */
try { if (matchMedia('(hover: none)').matches) $('aCom').placeholder = 'Dónde / qué'; } catch (e) {}

/* ---------- apps ---------- */
// Una app propia (botón +) que repite una incluida (mismo nombre o mismo enlace) no se muestra; sigue guardada.
const normU = u => String(u || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '');
const normN = n => String(n || '').trim().toLowerCase();
const isDup = x => BUILTIN.some(b => normU(b.u) === normU(x.u) || normN(b.n) === normN(x.n));
function allApps() { return BUILTIN.concat(custom.map((x, k) => Object.assign({}, x, { k }, SECTIONS.includes(x.s) ? {} : { s: OLD_SEC[x.s] || SECTIONS[0] })).filter(x => !isDup(x))); }
const icon = a => a.img ? '<img src="' + esc(a.img) + '" alt="" onerror="this.replaceWith(document.createTextNode(this.dataset.f))" data-f="' + esc(a.i || a.n[0]) + '">' : esc(a.i || a.n[0]);
function shownApps() { const all = allApps(); return SECTIONS.flatMap(sec => all.filter(a => a.s === sec && !a.f)).concat(all.filter(a => a.f)); }
let dockN = 0;   // apps sueltas del dock; las de la carpeta van después (los atajos 1-9 solo cuentan las sueltas)
const appTile = (a, i, kb) => '<a class="app" data-i="' + i + '" href="' + esc(a.u) + '" target="_blank" rel="noopener"><span class="ic' + (a.img ? ' img' : '') + '" style="--c:' + esc(a.c || '#1a1e25') + '">' + icon(a) + '</span><span class="nm">' + esc(a.n) + '</span>' + (kb ? '<span class="kb">' + (i + 1) + '</span>' : '') + (a.k !== undefined ? '<button type="button" class="del" data-k="' + a.k + '" aria-label="Quitar ' + esc(a.n) + '">✕</button>' : '') + '</a>';
const foldTile = L => '<button type="button" class="app fold" id="foldBtn" aria-haspopup="dialog" aria-expanded="false" aria-label="Abrir la carpeta ' + esc(FOLDER) + '"><span class="ic fic"><span class="fmini">' +
  L.slice(0, 4).map(a => '<i style="--c:' + esc(a.c || '#1a1e25') + '">' + (a.img ? '<img src="' + esc(a.img) + '" alt="">' : esc(a.i || a.n[0])) + '</i>').join('') + '</span></span><span class="nm">' + esc(FOLDER) + '</span></button>';
function renderApps() {
  let n = 0;
  const all = shownApps(), fold = all.filter(a => a.f), last = SECTIONS[SECTIONS.length - 1];
  dockN = all.length - fold.length;
  $('apps').innerHTML = SECTIONS.map(sec => {
    const items = all.filter(a => a.s === sec && !a.f), withFold = fold.length && sec === last;
    if (!items.length && !withFold) return '';
    return '<div class="dsec">' + sec + '</div><div class="dgrid">' + items.map(a => { n++; return appTile(a, n - 1, n <= 9); }).join('') + (withFold ? foldTile(fold) : '') + '</div>';
  }).join('');
  $('foldGrid').innerHTML = fold.map((a, k) => appTile(a, dockN + k, false)).join('');
  $('foldGrid').style.setProperty('--fc', fold.length === 4 ? 2 : Math.min(3, fold.length));
  document.querySelectorAll('.app .del').forEach(b => b.onclick = e => { e.preventDefault(); custom.splice(+b.dataset.k, 1); set(LS.apps, custom); renderApps(); });
}

/* ---------- carpeta del dock (como en el celular) ---------- */
let foldFrom = null;
function foldOpen(btn) {
  foldFrom = btn || null;
  $('foldOv').hidden = false;
  if (btn) btn.setAttribute('aria-expanded', 'true');
  const box = $('foldBox');
  if (btn && box.animate && !reduceMotion()) {
    const a = btn.querySelector('.ic').getBoundingClientRect(), b = box.getBoundingClientRect();
    box.animate([{ transform: 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px) scale(' + (a.width / b.width) + ',' + (a.height / b.height) + ')', opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  const f = $('foldGrid').querySelector('.app'); if (f) f.focus({ preventScroll: true });
}
function foldClose() {
  if ($('foldOv').hidden) return;
  $('foldOv').hidden = true;
  const b = $('foldBtn'); if (b) b.setAttribute('aria-expanded', 'false');
  if (foldFrom && document.contains(foldFrom)) foldFrom.focus({ preventScroll: true });
  foldFrom = null;
}

/* ---------- documentos fijados (lista en fijados.js) ---------- */
const pins = () => (Array.isArray(window.FIJADOS) ? window.FIJADOS : []).filter(x => x && x.t && /^https:\/\//.test(x.u || ''));
const pinHost = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
function renderPins() {
  const L = pins();
  $('pinCard').hidden = !L.length;
  $('pins').innerHTML = L.map((x, k) => '<a class="pin' + (x.live ? ' live' : '') + '" data-k="' + k + '" href="' + esc(x.u) + '" target="_blank" rel="noopener"' + '><span class="av">' + esc(x.i || x.t[0]) + '</span><span class="pt"><span class="n">' + esc(x.t) + '</span><span class="v">' + (x.live ? '<i class="ldot"></i>' + esc(pjSummary() || 'Estado en vivo') : esc(x.d || pinHost(x.u))) + '</span></span><span class="go" aria-hidden="true">↗</span></a>').join('');
}
/* Un fijado con «live» abre su panel en vivo al tocarlo (⌘-clic sigue abriendo el documento). */
$('pins').addEventListener('click', e => {
  const el = e.target.closest('.pin.live'); if (!el || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
  e.preventDefault(); pjOpen(el, pins()[+el.dataset.k]);
});

/* ---------- estado de proyectos en vivo ----------
   Proyecto Supabase propio «escritorio»: la función de borde `proyectos` valida la sesión de Google de SHAAH
   (solo el dueño) y devuelve la tabla `proyectos`. Los estados nunca van en este repo (es público). */
const PJ_FN = 'https://lmqibcpbppaxbggpsdjh.supabase.co/functions/v1/proyectos';
let PJ = get(LS.proj, null);
const pjTodo = x => x.te_toca && !/^\s*(nada|—|-)?\s*\.?\s*$/i.test(x.te_toca);
const agoTxt = ms => { const m = Math.round((Date.now() - ms) / 60000); if (m < 1) return 'ahora'; if (m < 60) return 'hace ' + m + ' min'; const h = Math.round(m / 60); if (h < 24) return 'hace ' + h + (h === 1 ? ' hora' : ' horas'); const d = Math.round(h / 24); return 'hace ' + d + (d === 1 ? ' día' : ' días'); };
const pjLast = () => PJ && PJ.rows.length ? Math.max(...PJ.rows.map(x => Date.parse(x.updated_at) || 0)) : 0;
function pjSummary() {
  if (!PJ || !PJ.rows.length) return '';
  const n = PJ.rows.filter(pjTodo).length;
  return (n ? n + (n === 1 ? ' te toca' : ' te tocan') : 'Nada te toca') + ' · ' + agoTxt(pjLast());
}
async function loadProyectos() {
  const s = await session(); if (!s) return;
  try {
    const r = await fetch(PJ_FN, { headers: { Authorization: 'Bearer ' + s.access_token } });
    const j = await r.json();
    if (!r.ok || !j.ok) throw new Error(j.error || 'error');
    PJ = { rows: j.rows || [], at: Date.now() }; set(LS.proj, PJ);
    renderPins(); if (!$('pjx').hidden) pjRender();
  } catch (e) {}
}
// icono de cada proyecto por su id en la tabla; uno sin icono muestra su inicial
const PJ_ICON = { shaah: 'shaah.png', coach: 'coach.png', cocina: 'cocina.png', plata: 'caja.png', apagon: 'apagon.svg', cartucho: 'cartucho.png', netaudit: 'netaudit.png', torre: 'control.png', doctor: 'doctor.svg', dafhq: 'dafhq.png', motonoise: 'motonoise.png', radar: 'radar.svg', kosher: 'kosher.png' };
// grupos del panel por estado, igual que en Homecloud (el orden de cada lista es el orden en pantalla; un id nuevo cae en «Otros»)
const PJ_GROUPS = [['En uso', ['shaah', 'plata', 'escritorio', 'dafhq', 'cocina', 'radar']], ['En construcción', ['netaudit', 'coach', 'cartucho', 'doctor', 'kosher']], ['En pausa', ['motonoise', 'torre', 'apagon']]];
const pjIcon = x => {
  const src = x.id === 'escritorio' ? './icon-180.png' : Object.hasOwn(PJ_ICON, x.id) ? './icons/' + PJ_ICON[x.id] : '';
  return src ? '<img class="pji" src="' + src + '" alt="">' : '<i class="pji" aria-hidden="true" data-l="' + esc(String(x.nombre || '?').trim().charAt(0).toUpperCase()) + '"></i>';
};
// cuándo se trabajó por última vez en un proyecto (updated_at de su fila), contado en días de Israel
const ilDay = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(d);
function pjWhen(s) {
  const t = Date.parse(s); if (!t) return '';
  const n = Math.round((Date.parse(ilDay(new Date()) + 'T00:00Z') - Date.parse(ilDay(new Date(t)) + 'T00:00Z')) / 864e5);
  if (n <= 0) return 'hoy'; if (n === 1) return 'ayer'; if (n < 7) return 'hace ' + n + ' días';
  return new Intl.DateTimeFormat('es', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'short' }).format(new Date(t)).replace('.', '');
}
// cómo se ordena el panel: estado (grupos), reciente, viejo, alfa o aband (sin tocar hace más de 2 semanas); se recuerda en este navegador
const PJ_MODES = ['estado', 'reciente', 'viejo', 'alfa', 'aband'];
const pjMode = () => { const v = get(LS.pjsort, 'estado'); const m = { new: 'reciente', old: 'viejo' }[v] || v; return PJ_MODES.includes(m) ? m : 'estado'; };
function pjRender() {
  const R = (PJ && PJ.rows) || [];
  const n = R.filter(pjTodo).length;
  $('pjxN').hidden = !n; $('pjxN').textContent = n + (n === 1 ? ' te toca' : ' te tocan');
  $('pjxAt').innerHTML = R.length ? '<i class="ldot"></i>' + esc('actualizado ' + agoTxt(pjLast())) : '';
  const row = x => '<details class="pjr' + (pjTodo(x) ? '' : ' free') + '"><summary><b>' + pjIcon(x) + '<span class="pjt"><span>' + esc(x.nombre) + '</span>' + (pjWhen(x.updated_at) ? '<small class="pjw" title="Última vez que se trabajó en él">' + esc(pjWhen(x.updated_at)) + '</small>' : '') + '</span></b><span class="tt">' + esc(pjTodo(x) ? x.te_toca : 'Nada') + '</span><span class="hy">' + esc(x.hago_yo || '—') + '</span></summary>' + (x.estado ? '<p>' + esc(x.estado) + '</p>' : '') + '</details>';
  const known = new Set(PJ_GROUPS.flatMap(g => g[1]));
  const mode = pjMode(), ts = x => Date.parse(x.updated_at) || 0, nm = x => String(x.nombre || '');
  $('pjxSort').value = mode;
  const byState = () => PJ_GROUPS.map(([t, ids]) => [t, ids.map(id => R.find(x => x.id === id)).filter(Boolean)]).concat([['Otros', R.filter(x => !known.has(x.id))]]);
  const groups = (mode === 'estado' ? byState()
    : mode === 'alfa' ? [['A a Z', R.slice().sort((p, q) => nm(p).localeCompare(nm(q), 'es', { sensitivity: 'base' }))]]
    : mode === 'viejo' ? [['Más viejo primero', R.slice().sort((p, q) => ts(p) - ts(q))]]
    : mode === 'aband' ? [['Sin tocar hace más de 2 semanas', R.filter(x => Date.now() - ts(x) > 14 * 864e5).sort((p, q) => ts(p) - ts(q))]]
    : [['Más reciente primero', R.slice().sort((p, q) => ts(q) - ts(p))]]).filter(g => g[1].length);
  if (mode === 'aband' && R.length && !groups.length) { $('pjxList').innerHTML = '<p class="muted pjnone">Ninguno: trabajaste en todos en las últimas dos semanas.</p>'; return; }
  $('pjxList').innerHTML = R.length ? groups.map(([t, L]) => '<h3 class="pjg">' + esc(t) + '<small>' + L.length + '</small></h3>' + L.map(row).join('')).join('')
    : '<p class="muted">' + (sb ? 'Entra con Google en este dispositivo para ver el estado en vivo.' : 'No pude cargar el estado.') + '</p>';
}
let pjFrom = null;
function pjOpen(fromEl, x) {
  pjFrom = fromEl || null;
  $('pjxDoc').href = (x && x.u) || '#'; $('pjxDoc').hidden = !(x && x.u);
  pjRender(); $('pjx').hidden = false;
  const box = $('pjxBox');
  if (fromEl && box.animate && !reduceMotion()) {
    const a = fromEl.getBoundingClientRect(), b = box.getBoundingClientRect();
    box.animate([{ transform: 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px) scale(' + (a.width / b.width) + ',' + (a.height / b.height) + ')', opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
    $('pjx').animate([{ backgroundColor: 'rgba(5,6,8,0)' }, { backgroundColor: 'rgba(5,6,8,.6)' }], { duration: 320 });
  }
  $('pjxX').focus({ preventScroll: true });
  loadProyectos();
}
function pjClose() {
  if ($('pjx').hidden) return;
  $('pjx').hidden = true;
  if (pjFrom && document.contains(pjFrom)) pjFrom.focus({ preventScroll: true });
  pjFrom = null;
}
$('pjxX').onclick = pjClose;
$('pjxSort').onchange = () => { set(LS.pjsort, $('pjxSort').value); pjRender(); };
$('pjx').addEventListener('click', e => { if (e.target === $('pjx')) pjClose(); });
setInterval(() => { if (!document.hidden) loadProyectos(); }, 2 * 60 * 1000);

/* ---------- animación al abrir una app ---------- */
const reduceMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return true; } };
// Siempre en pestaña nueva; esta se queda en el Escritorio. (Con 'noopener' window.open devuelve null
// aunque haya abierto, por eso se corta el opener a mano.)
function openApp(a) {
  const w = window.open(a.u, '_blank');
  if (w) { try { w.opener = null; } catch (e) {} return; }
  const l = document.createElement('a'); l.href = a.u; l.target = '_blank'; l.rel = 'noopener'; document.body.appendChild(l); l.click(); l.remove();
}
function launch(i) {
  const a = shownApps()[i]; if (!a) return;
  const ic = document.querySelector('.app[data-i="' + i + '"] .ic');
  if (!ic || reduceMotion() || !ic.animate || document.querySelector('.launch')) { openApp(a); return; }
  const r = ic.getBoundingClientRect(), W = innerWidth, H = innerHeight;
  const fx = document.createElement('div');
  fx.className = 'launch' + (a.img ? ' img' : ''); fx.setAttribute('aria-hidden', 'true');
  fx.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;--c:' + (a.c || '#1a1e25');
  fx.innerHTML = '<span>' + icon(a) + '</span>';
  document.body.appendChild(fx);
  const dx = W / 2 - (r.left + r.width / 2), dy = H / 2 - (r.top + r.height / 2);
  const ease = 'cubic-bezier(.2,.8,.2,1)';
  ic.animate([{ transform: 'scale(1)' }, { transform: 'scale(.88)' }, { transform: 'scale(1)' }], { duration: 260, easing: ease });
  fx.firstChild.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.8)' }], { duration: 220, easing: ease, fill: 'forwards' });
  const grow = fx.animate([
    { transform: 'translate(0,0) scale(1)', borderRadius: '26px', opacity: 1 },
    { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + (W / r.width) + ',' + (H / r.height) + ')', borderRadius: '0px', opacity: 1 }
  ], { duration: 360, easing: ease, fill: 'forwards' });
  let done = false;
  const finish = () => {
    if (done) return; done = true; openApp(a);
    const out = fx.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, delay: 120, fill: 'forwards' });
    out.onfinish = () => fx.remove(); setTimeout(() => fx.remove(), 900);
  };
  grow.onfinish = finish; setTimeout(finish, 600);   // por si la pestaña queda en segundo plano
}
// En el móvil (Safari/iPhone) solo se puede abrir otra pestaña dentro del mismo toque: si se espera a que
// termine la animación, el navegador lo bloquea y no pasa nada. Ahí el enlace se abre solo, al instante,
// y el ícono solo hace el gesto de pulsar.
const touchUI = () => { try { return matchMedia('(hover: none) and (pointer: coarse)').matches; } catch (e) { return false; } };
function press(i) {
  const ic = document.querySelector('.app[data-i="' + i + '"] .ic');
  if (ic && ic.animate && !reduceMotion()) ic.animate([{ transform: 'scale(1)' }, { transform: 'scale(.88)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
function appClick(e) {
  const el = e.target.closest('a.app');
  if (!el || e.target.closest('.del') || document.body.classList.contains('editing')) return;
  const inFold = !!el.closest('#foldOv');
  if (inFold) setTimeout(foldClose, 0);   // la carpeta se cierra al abrir una de sus apps
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;   // ⌘-clic: abre en segundo plano, sin animación
  if (touchUI()) { press(+el.dataset.i); return; }
  e.preventDefault(); launch(+el.dataset.i);
}
$('apps').addEventListener('click', e => {
  const fb = e.target.closest('#foldBtn');
  if (fb) { e.preventDefault(); $('foldOv').hidden ? foldOpen(fb) : foldClose(); return; }
  appClick(e);
});
$('foldOv').addEventListener('click', e => { if (e.target === $('foldOv')) { foldClose(); return; } appClick(e); });
$('fSec').innerHTML = SECTIONS.map(s => '<option>' + s + '</option>').join('');
$('addApp').onclick = () => { $('appModal').hidden = false; $('fName').focus(); };
$('fCancel').onclick = () => { $('appModal').hidden = true; };
$('appForm').onsubmit = e => {
  e.preventDefault();
  let u = $('fUrl').value.trim(); if (!/^https?:\/\//.test(u)) u = 'https://' + u;
  custom.push({ s: $('fSec').value, n: $('fName').value.trim(), u, i: $('fIcon').value.trim(), c: '#1a1e25' });
  set(LS.apps, custom); renderApps(); e.target.reset(); $('appModal').hidden = true;
};
$('editApps').onclick = e => { const on = document.body.classList.toggle('editing'); e.target.textContent = on ? 'Listo' : 'Editar'; };

/* ---------- paleta de comandos (⌘K) ---------- */
function parseGasto(q) {
  const toks = q.trim().split(/\s+/).filter(Boolean);
  const ai = toks.findIndex(t => /^\d+([.,]\d+)?$/.test(t));
  if (ai < 0) return null;
  const monto = parseFloat(toks[ai].replace(',', '.'));
  const rest = toks.filter((_, i) => i !== ai);
  let cat = null, ci = -1;
  const cats = (D && D.cats) || [];
  rest.some((t, i) => {
    const n = norm(t); if (n.length < 2) return false;
    const c = cats.find(c => norm(c.code) === n) || (n.length >= 3 && cats.find(c => norm(c.name).startsWith(n)));
    if (c) { cat = c; ci = i; return true; } return false;
  });
  const com = rest.filter((_, i) => i !== ci).join(' ');
  return { monto, cat, com };
}
let palItems = [], palSel = 0;
function palBuild() {
  const q = $('palIn').value, nq = norm(q), items = [];
  const evPref = /^\s*(\+|ev |evento )/i.test(q);
  const evq = q.replace(/^\s*(\+|ev |evento )/i, '');
  const er = q.trim() ? EscEvento.parse(evq) : null;
  if (er && er.title && (er.hasDate || er.hasTime || evPref)) items.push({ t: 'Agendar: ' + er.title, s: evWhen(er), run: () => addEvento(evq) });
  const g = evPref ? null : parseGasto(q);
  if (g && g.monto) items.push({ t: 'Registrar ' + money(g.monto) + (g.com ? ' · ' + g.com : ''), s: g.cat ? g.cat.name : 'sin categoría', run: () => { if (!g.com) { toast('Falta dónde / qué'); return; } addGasto({ monto: g.monto, categoria: g.cat ? g.cat.code : '', comercio: g.com }); } });
  const cmds = [
    { t: 'Modo privado', s: 'P', run: () => setPriv(!document.body.classList.contains('priv')) },
    { t: 'Modo foco', s: 'F', run: () => setFocus(true) },
    { t: 'Recargar datos', s: 'R', run: () => load(true) },
    { t: 'Registrar gasto en el formulario', s: 'G', run: () => $('aMonto').focus() },
    { t: 'Detalle de lo gastado', s: '', run: () => openDrawer('spent') }
  ].concat(pins().map(x => ({ t: 'Abrir ' + x.t, s: x.live ? 'en vivo' : 'fijado', run: () => x.live ? pjOpen(null, x) : openApp({ u: x.u }) })), shownApps().map(a => ({ t: 'Abrir ' + a.n, s: 'app', run: () => openApp(a) })));
  cmds.forEach(c => { if (!nq || norm(c.t).includes(nq)) items.push(c); });
  palItems = items.slice(0, 9); palSel = 0;
  $('palList').innerHTML = palItems.map((x, i) => '<div class="pi' + (i ? '' : ' on') + '" data-i="' + i + '"><span>' + esc(x.t) + '</span><small>' + esc(x.s) + '</small></div>').join('') || '<div class="pi"><small>Escribe un monto y dónde: "45 super shufersal"</small></div>';
}
function palOpen() { $('pal').hidden = false; $('palIn').value = ''; palBuild(); $('palIn').focus(); }
function palClose() { $('pal').hidden = true; }
function palRun(i) { const x = palItems[i]; palClose(); if (x) x.run(); }
$('cmdBtn').onclick = palOpen;
$('palIn').addEventListener('input', palBuild);
$('palIn').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); palSel = (palSel + (e.key === 'ArrowDown' ? 1 : -1) + palItems.length) % Math.max(1, palItems.length);
    document.querySelectorAll('.pi').forEach((el, i) => el.classList.toggle('on', i === palSel));
  } else if (e.key === 'Enter') { e.preventDefault(); palRun(palSel); }
});
$('palList').addEventListener('click', e => { const el = e.target.closest('[data-i]'); if (el) palRun(+el.dataset.i); });
$('pal').addEventListener('click', e => { if (e.target === $('pal')) palClose(); });

/* ---------- atajos de teclado ---------- */
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('pal').hidden ? palOpen() : palClose(); return; }
  if (!$('focus').hidden && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); fGo(fIdx() + (e.key === 'ArrowRight' ? 1 : -1)); return; }
  if (e.key === 'Escape') { foldClose(); pjClose(); evClose(); palClose(); closeDrawer(); setFocus(false); $('appModal').hidden = true; return; }
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'select' || tag === 'textarea' || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'g') { e.preventDefault(); $('aMonto').focus(); }
  else if (k === 'p') setPriv(!document.body.classList.contains('priv'));
  else if (k === 'f') setFocus($('focus').hidden);
  else if (k === 'r') load(true);
  else if (k === 'e') { e.preventDefault(); evOpen(); }
  else if (/^[1-9]$/.test(k) && +k <= dockN) launch(+k - 1);
});

/* ---------- configuración inicial ---------- */
function showSetup(msg) { $('setup').hidden = false; $('setupMsg').textContent = msg || ''; }
$('googleBtn').onclick = async () => {
  if (!sb) { $('setupMsg').textContent = 'No pude cargar el login.'; return; }
  $('setupMsg').textContent = 'Abriendo Google…';
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
  if (error) $('setupMsg').textContent = 'Error: ' + error.message;
};
$('setupForm').onsubmit = async e => {
  e.preventDefault();
  KEY = $('setupKey').value.trim(); if (!KEY) return; set(LS.key, KEY);
  $('setupMsg').textContent = 'Conectando…';
  try { const j = await apiGet(false); set(LS.cache, { data: j.data, agenda: j.agenda || [], at: Date.now() }); render(j.data); renderAgenda(j.agenda || []); setStatus(true); $('setup').hidden = true; $('setupKey').value = ''; flushQueue(); }
  catch (err) { $('setupMsg').textContent = String(err.message) === 'clave' ? 'Clave incorrecta.' : 'No pude conectar.'; }
};

/* ---------- arranque ---------- */
renderApps(); renderPins();
const cached = get(LS.cache, null);
if (cached && cached.data) { render(cached.data); renderAgenda(cached.agenda); setStatus(false, cached.at); $('status').textContent = 'actualizando…'; }
load(false).then(flushQueue);
function hashAction() {
  if (location.hash === '#gasto') { setTimeout(() => { $('aMonto').scrollIntoView({ block: 'center' }); $('aMonto').focus(); }, 300); history.replaceState(null, '', location.pathname); }
}
hashAction(); window.addEventListener('hashchange', hashAction);
setInterval(() => load(false), 10 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(false); });
window.addEventListener('online', () => { flushQueue(); load(false); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
