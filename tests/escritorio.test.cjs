// Tests del escritorio: abre la página real con un servidor local y la API de Apps Script simulada.
// Uso:  npm install && CHROMIUM_PATH=/ruta/a/chrome npm test
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let server, browser, base;

// Datos de ejemplo con la misma forma que devuelve la API ({op:'all'}).
const DATA = {
  month: 'diciembre', sheet: 'Dec26', earned: 3546, week: 1368, spent: 4076, budget: 10800, future: 1443,
  pago: { from: '2026-12-01', to: '2026-12-07', amount: 1368 },
  futList: [{ m: '#', a: 800, c: 'cur', n: 'A1 moto' }, { m: '?', a: 107, c: 'fij', n: 'arnona' }, { m: '#', a: 536, c: 'neg', n: 'varios' }],
  cats: [{ code: 'fij', name: 'Fijos' }, { code: 'sup', name: 'Supermercado' }, { code: 'com', name: 'Comida fuera' }],
  catb: [{ code: 'fij', name: 'Fijos', spent: 2569, budget: 2900 }, { code: 'sup', name: 'Supermercado', spent: 35, budget: 700 }, { code: 'com', name: 'Comida fuera', spent: 20, budget: 400 }, { code: 'wil', name: 'Wilsones', spent: 720, budget: 900 }],
  cmp: [], prevMonth: 'noviembre', recent: [], quick: [],
  metas: [{ name: 'Moto', saved: 6980, target: 7400, miles: [7400, 7900], step: 0, final: 14000 }],
  vouchers: [{ group: 'comida', name: 'Nofesh', what: 'jufsha 2025', amount: 3500, vence: '2028' }]
};

before(async () => {
  server = http.createServer((q, s) => {
    let p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/escritorio/, '');
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
    s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(s);
  });
  await new Promise(r => server.listen(0, r));
  base = 'http://localhost:' + server.address().port + '/escritorio/';
  const exe = process.env.CHROMIUM_PATH;
  if (!exe) throw new Error('Define CHROMIUM_PATH con la ruta de Chrome/Chromium');
  browser = await chromium.launch({ executablePath: exe });
});
after(async () => { await browser?.close(); server?.close(); });

async function open(t, viewport = { width: 2560, height: 1300 }, opts = {}) {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', reducedMotion: opts.motion ? 'no-preference' : 'reduce' });
  t.after(() => ctx.close());
  await ctx.addInitScript(() => { localStorage.setItem('esc-key', JSON.stringify('k')); localStorage.setItem('esc-budget-abierto', 'true'); });
  const page = await ctx.newPage();
  const errors = [], posts = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('https://script.google.com/**', r => {
    const body = r.request().postData(); if (body) { try { posts.push(JSON.parse(body)); } catch (e) {} }
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, data: DATA, agenda: [] }) });
  });
  await page.route(/supabase\.co|fonts\./, r => r.fulfill({ contentType: 'application/json', body: '[]' }));
  if (opts.setup) await opts.setup(ctx, page);
  await page.goto(base);
  await page.waitForSelector('#moBar .bs');
  return { page, errors, posts };
}

for (const [w, h] of [[2560, 1300], [1440, 900], [390, 844]]) {
  test(`carga sin errores a ${w}px y muestra las cifras del budget`, async t => {
    const { page, errors } = await open(t, { width: w, height: h });
    const labels = await page.locator('#moBar .bs').allInnerTexts();
    for (const k of ['USADO', 'RITMO', 'FUTUROS', 'LIBRE', 'BUDGET']) assert.ok(labels.some(l => l.toUpperCase().includes(k)), k);
    assert.ok(!labels.some(l => /ganado|gastado|3,546|4,076|6,724/i.test(l)), 'el detalle no repite lo de arriba');
    assert.deepEqual(errors, []);
  });
}

test('budget resumido: dos cifras; al tocar se abre el detalle y se recuerda; el gasto queda debajo', async t => {
  for (const [w, h] of [[2560, 1300], [390, 844]]) {
    const { page, errors } = await open(t, { width: w, height: h });
    await page.click('#moMain');
    assert.equal(await page.locator('#moBar').isVisible(), false);
    assert.equal(await page.locator('#left').isVisible(), true);
    assert.equal(await page.locator('#perDay').isVisible(), true);
    const y = await page.evaluate(() => ['money', 'addForm', 'agCard'].map(i => document.getElementById(i).getBoundingClientRect()).map(r => [r.top, r.bottom]));
    assert.ok(y[1][0] - y[0][1] < 40, 'gasto pegado al budget');
    if (w < 1000) assert.ok(y[1][1] < h && y[2][0] > y[1][1], 'gasto en la primera pantalla y antes de la agenda');
    await page.click('.mo-main');
    assert.equal(await page.locator('#drawer').isHidden(), true);
    assert.equal(await page.locator('#moBar').isVisible(), true);
    assert.equal(await page.evaluate(() => localStorage.getItem('esc-budget-abierto')), 'true');
    assert.deepEqual(errors, []);
  }
});

test('resumen: Ganado y Gastado se ven sin abrir el detalle y cada uno abre el suyo', async t => {
  for (const [w, h] of [[2560, 1300], [390, 844]]) {
    const { page, errors } = await open(t, { width: w, height: h });
    const top = () => page.evaluate(() => ['left', 'perDay', 'ioEarn', 'ioSpent', 'ioBar', 'moMain'].map(i => { const b = document.getElementById(i).getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round); }));
    await page.waitForTimeout(1200);
    const abierto = await top();
    await page.click('#moMain');
    assert.deepEqual(await top(), abierto, 'lo de arriba no se mueve al abrir o cerrar el detalle');
    for (const [id, n, k] of [['ioEarn', 3546, 'earn'], ['ioSpent', 4076, 'spent']]) {
      await page.waitForFunction(([i, v]) => Number(document.getElementById(i).textContent.replace(/\D/g, '')) === v, [id, n]);
      await page.click('#' + id);
      await page.waitForSelector('#drawer:not([hidden])');
      assert.equal(await page.evaluate(() => document.getElementById('drawer').dataset.kind), k);
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.getElementById('drawer').hidden);
    }
    const [io, more] = await page.evaluate(() => ['moIO', 'addForm'].map(i => document.getElementById(i).getBoundingClientRect().top));
    assert.ok(io < more, 'va dentro del resumen, antes del formulario');
    const r = await page.evaluate(() => Object.fromEntries(['left', 'perDay', 'ioEarn', 'ioSpent'].map(i => { const b = document.getElementById(i).getBoundingClientRect(); return [i, [b.left, b.right, b.top, b.bottom]]; })));
    assert.ok(r.perDay[2] >= r.left[3] - 1, '«por día» debajo de «Te quedan»');
    assert.ok(r.ioSpent[2] >= r.ioEarn[3], 'Ganado encima de Gastado');
    const bar = await page.evaluate(() => ['ioSpentBar', 'ioEarnBar', 'ioOverBar'].map(i => parseFloat(document.getElementById(i).style.width)));
    assert.deepEqual(bar.map(Math.round), [87, 0, 13], 'gastado 4076 de 3546 ganados: el exceso va rayado');
    assert.ok(r.ioEarn[0] > r.left[1], 'a la derecha, sin pisarse');
    assert.deepEqual(errors, []);
  }
});

test('las cifras del detalle van en una fila, sin cortarse ni pisarse', async t => {
  for (const [w, h] of [[2560, 1300], [1440, 900], [390, 844], [320, 700]]) {
    const { page } = await open(t, { width: w, height: h });
    await page.waitForTimeout(900);
    const c = await page.$$eval('#moBar .bs', els => els.map(e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, cut: e.scrollWidth > e.clientWidth + 1 }; }));
    assert.equal(c.length, 5);
    c.forEach((x, i) => { assert.equal(x.cut, false, w + 'px: cifra ' + i + ' cortada'); if (i) assert.ok(Math.abs(x.t - c[0].t) < 1 && x.l >= c[i - 1].r - 1, 'en fila'); });
  }
});

test('cada cifra del detalle se abre con el teclado', async t => {
  const { page } = await open(t);
  const kinds = await page.$$eval('#moBar .bs', els => els.map(e => e.dataset.detail));
  assert.equal(new Set(kinds).size, kinds.length, 'cada etiqueta tiene su detalle');
  for (const k of kinds) {
    await page.locator(`.bs[data-detail="${k}"]`).focus();
    await page.keyboard.press('Enter');
    await page.waitForSelector('#drawer:not([hidden])');
    assert.equal(await page.evaluate(() => document.getElementById('drawer').contains(document.activeElement)), true, k + ': foco dentro del panel');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.getElementById('drawer').hidden);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.detail), k, k + ': Esc devuelve el foco');
  }
});

test('el detalle de Futuros lista cada futuro y separa los "quizá"', async t => {
  const { page } = await open(t);
  await page.click('.bs[data-detail="fut"]');
  const text = await page.locator('#drawer').innerText();
  for (const n of ['A1 moto', 'arnona', 'quizá']) assert.match(text, new RegExp(n));
});

test('⌘K entiende "45 super shufersal" y apunta el gasto', async t => {
  const { page, posts } = await open(t, { width: 1440, height: 900 });
  await page.keyboard.press('Control+k');
  await page.keyboard.type('45 super shufersal');
  const first = await page.locator('.pi').first().innerText();
  assert.match(first, /45/);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => true);
  await page.waitForTimeout(300);
  const g = posts.find(p => p.op === 'gasto');
  assert.ok(g, 'se envió el gasto');
  assert.equal(Number(g.monto), 45);
});

test('panel de apps: secciones por uso, Coach incluida y apps propias viejas en Diario', async t => {
  const ctx = await browser.newContext({ viewport: { width: 2560, height: 1300 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  t.after(() => ctx.close());
  await ctx.addInitScript(() => { localStorage.setItem('esc-key', JSON.stringify('k'));
    localStorage.setItem('hub-custom-v1', JSON.stringify([{ s: 'Apps', n: 'Prueba', u: 'https://example.com/', i: 'M' }, { s: 'Dinero', n: 'radar', u: 'https://radar.dafhq.com', i: 'R' }])); });
  const page = await ctx.newPage();
  await page.route('https://script.google.com/**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, data: DATA, agenda: [] }) }));
  await page.route(/supabase\.co|fonts\./, r => r.fulfill({ contentType: 'application/json', body: '[]' }));
  await page.goto(base);
  await page.waitForSelector('#apps .app');
  assert.deepEqual(await page.locator('#apps .dsec').allInnerTexts().then(a => a.map(x => x.toUpperCase())), ['DIARIO', 'DINERO', 'SISTEMA', 'FORMS', 'OTROS']);
  const names = await page.locator('#apps .app .nm').allInnerTexts();
  assert.deepEqual(names.slice(0, 3), ['Cocina', 'Coach', 'Prueba']);
  assert.equal(names.filter(n => n.toLowerCase() === 'radar').length, 1, 'una app propia que repite una incluida no se muestra');
  assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('hub-custom-v1'))).length, 2, 'y sigue guardada');
  assert.deepEqual(names.slice(-1), ['Más'], 'la carpeta va al final del dock');
  assert.ok(names.includes('Event Scorecard') && !names.includes('netaudit') && !names.includes('WiFi Doctor'));
  assert.deepEqual(await page.locator('#foldGrid .app .nm').allInnerTexts(), ['netaudit', 'Torre de Control', 'Libro Mayor']);
  assert.equal(await page.locator('#apps a.app .ic img').count() + await page.locator('#foldGrid .app .ic img').count(), 10, 'diez apps con ícono propio');
  assert.equal(await page.locator('#foldBtn .fmini img').count(), 3, 'la carpeta muestra sus tres íconos');
  await page.waitForFunction(() => [...document.querySelectorAll('#apps .ic img')].every(e => e.complete && e.naturalWidth > 0));
  if (process.env.SHOT) await page.locator('#apps').screenshot({ path: process.env.SHOT });
});

test('abrir una app: anima el ícono y después abre la URL; con «reducir movimiento» abre directo', async t => {
  for (const motion of [true, false]) {
    const { page, errors } = await open(t, { width: 1440, height: 900 }, { motion });
    await page.evaluate(() => { window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; }; });
    await page.locator('#apps .app', { hasText: 'Coach' }).click();
    if (motion) {
      assert.equal(await page.locator('.launch').count(), 1, 'aparece la animación');
      assert.deepEqual(await page.evaluate(() => window.__opened), [], 'no abre antes de animar');
      if (process.env.SHOT) { await page.waitForTimeout(170); await page.screenshot({ path: process.env.SHOT.replace('.png', '-anim.png') }); }
      await page.waitForFunction(() => window.__opened.length === 1);
      await page.waitForFunction(() => !document.querySelector('.launch'), null, { timeout: 2000 });
    }
    assert.deepEqual(await page.evaluate(() => window.__opened), ['https://trypartylol-max.github.io/coach/']);
    await page.keyboard.press('1');
    await page.waitForFunction(() => window.__opened.length === 2);
    assert.equal(await page.evaluate(() => window.__opened[1]), 'https://trypartylol-max.github.io/cocina/', 'el atajo 1 abre la primera del panel');
    assert.ok(page.url().includes('/escritorio/'), 'esta pestaña se queda en el Escritorio');
    assert.deepEqual(errors, []);
  }
});

test('carpeta del dock: se abre, abre una app de adentro y se cierra con Esc o tocando afuera', async t => {
  const { page, errors } = await open(t, { width: 1440, height: 900 }, { motion: false });
  await page.evaluate(() => { window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; }; });
  assert.equal(await page.locator('#foldOv').isVisible(), false);
  await page.locator('#foldBtn').click();
  await page.waitForSelector('#foldOv:not([hidden])');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#foldOv', { state: 'hidden' });
  await page.locator('#foldBtn').click();
  await page.mouse.click(5, 5);
  await page.waitForSelector('#foldOv', { state: 'hidden' });
  await page.locator('#foldBtn').click();
  await page.locator('#foldGrid .app', { hasText: 'Torre de Control' }).click();
  await page.waitForFunction(() => window.__opened.length === 1);
  assert.deepEqual(await page.evaluate(() => window.__opened), ['https://trypartylol-max.github.io/shaah/control/']);
  await page.waitForSelector('#foldOv', { state: 'hidden' });
  assert.deepEqual(errors, []);
});

test('móvil: tocar una app la abre en el mismo toque (el enlace no se frena esperando la animación)', async t => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block', reducedMotion: 'no-preference' });
  t.after(() => ctx.close());
  await ctx.addInitScript(() => localStorage.setItem('esc-key', JSON.stringify('k')));
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.route('https://script.google.com/**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, data: DATA, agenda: [] }) }));
  await page.route(/supabase\.co|fonts\./, r => r.fulfill({ contentType: 'application/json', body: '[]' }));
  await ctx.route(/trypartylol-max\.github\.io/, r => r.fulfill({ contentType: 'text/html', body: '<p>app</p>' }));
  await page.goto(base);
  await page.waitForSelector('#apps .app');
  await page.evaluate(() => { window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; };
    window.addEventListener('click', e => { window.__prevented = e.defaultPrevented; }); });
  const popup = ctx.waitForEvent('page');
  await page.locator('#apps .app', { hasText: 'Coach' }).tap();
  const p = await popup;
  assert.equal(await page.evaluate(() => window.__prevented), false, 'el toque sigue el enlace nativo');
  assert.deepEqual(await page.evaluate(() => window.__opened), [], 'no depende de window.open diferido');
  assert.equal(await page.locator('.launch').count(), 0, 'sin la animación que retrasa la apertura');
  await p.waitForLoadState();
  assert.equal(p.url(), 'https://trypartylol-max.github.io/coach/');
  assert.ok(page.url().includes('/escritorio/'), 'esta pestaña se queda en el Escritorio');
  assert.deepEqual(errors, []);
});

test('los cajones enlazan a Caja con el filtro que corresponde', async t => {
  const { page, errors } = await open(t, { width: 1440, height: 900 });
  await page.click('.bs[data-detail="spent"]');
  await page.waitForSelector('#drawer:not([hidden]) a.cjfoot');
  const foot = new URL(await page.getAttribute('#drawer a.cjfoot', 'href'));
  assert.equal(foot.searchParams.get('p'), 'caja');
  assert.equal(foot.searchParams.get('t'), 'real');
  assert.equal(+foot.searchParams.get('m'), new Date().getMonth() + 1);
  const cat = await page.locator('#drawer a.cj').first();
  if (await cat.count()) {
    const u = new URL(await cat.getAttribute('href'));
    assert.equal(u.searchParams.get('cat'), (await cat.innerText()).trim());
    assert.equal(await cat.getAttribute('target'), '_blank');
  }
  await page.keyboard.press('Escape');
  await page.click('.bs[data-detail="fut"]');
  await page.waitForSelector('#drawer:not([hidden]) a.cjfoot');
  assert.equal(new URL(await page.getAttribute('#drawer a.cjfoot', 'href')).searchParams.get('t'), 'fut');
  assert.deepEqual(errors, []);
});

test('documentos fijados: la tarjeta lista los de fijados.js y ⌘K los abre', async t => {
  const { page, errors } = await open(t);
  await page.waitForSelector('#pinCard:not([hidden]) .pin');
  const pins = await page.$$eval('#pins .pin', els => els.map(e => ({ t: e.querySelector('.n').textContent, u: e.getAttribute('href'), target: e.target })));
  assert.ok(pins.length >= 1);
  assert.equal(pins[0].t, 'Tus proyectos en Claude Duet');
  assert.match(pins[0].u, /^https:\/\/claude\.ai\/code\/artifact\//);
  assert.equal(pins[0].target, '_blank');
  await page.keyboard.press('Control+k');
  await page.fill('#palIn', 'proyectos');
  assert.match(await page.locator('.pi.on').innerText(), /Abrir Tus proyectos en Claude Duet/);
  assert.deepEqual(errors, []);
});

// Sesión de Google simulada (la misma que deja SHAAH) y la tabla de proyectos simulada.
const PROYECTOS = [
  { id: 'shaah', orden: 1, nombre: 'SHAAH', estado: 'Solo falta el dominio.', te_toca: 'Comprar el dominio', hago_yo: 'Conectarlo y publicar', updated_at: new Date(Date.now() - 5 * 60000).toISOString() },
  { id: 'escritorio', orden: 2, nombre: 'Escritorio', estado: 'Al día.', te_toca: 'Nada', hago_yo: 'Cambios cuando los pidas', updated_at: new Date(Date.now() - 60 * 60000).toISOString() },
  { id: 'nuevo', orden: 3, nombre: 'Nuevo', estado: '', te_toca: 'Nada', hago_yo: '', updated_at: new Date(Date.now() - 60 * 60000).toISOString() }
];
async function withSession(ctx, page) {
  await ctx.addInitScript(() => localStorage.setItem('sb-llpyxktcfubhmthqujpa-auth-token', JSON.stringify({ access_token: 'x.y.z', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'u', aud: 'authenticated', role: 'authenticated' } })));
  await page.route(/lmqibcpbppaxbggpsdjh\.supabase\.co\/functions\/v1\/proyectos/, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, rows: PROYECTOS }) }));
}

test('Tus proyectos en Claude Duet: el fijado resume y al tocarlo abre el panel en vivo', async t => {
  for (const vp of [{ width: 2560, height: 1300 }, { width: 390, height: 844 }]) {
    const { page, errors } = await open(t, vp, { setup: withSession });
    await page.waitForFunction(() => /1 te toca/.test(document.querySelector('.pin.live .v')?.textContent || ''));
    await page.click('.pin.live');
    await page.waitForSelector('#pjx:not([hidden]) .pjr');
    const rows = await page.$$eval('.pjr .pjt > span', els => els.map(e => e.textContent));
    assert.equal(await page.locator('.pjr .pjw').first().innerText(), 'hoy', 'muestra cuándo se trabajó por última vez');
    assert.deepEqual(rows, ['SHAAH', 'Escritorio', 'Nuevo']);
    await page.selectOption('#pjxSort', 'viejo');
    assert.deepEqual(await page.$$eval('.pjr .pjt > span', els => els.map(e => e.textContent)), ['Escritorio', 'Nuevo', 'SHAAH'], 'el más viejo primero');
    await page.selectOption('#pjxSort', 'alfa');
    assert.deepEqual(await page.$$eval('.pjr .pjt > span', els => els.map(e => e.textContent)), ['Escritorio', 'Nuevo', 'SHAAH'], 'alfabético');
    await page.selectOption('#pjxSort', 'aband');
    assert.match(await page.locator('#pjxList').innerText(), /Ninguno/);
    await page.selectOption('#pjxSort', 'estado');
    assert.deepEqual(await page.$$eval('.pjg', els => els.map(e => e.firstChild.textContent)), ['En uso', 'Otros'], 'agrupado por estado');
    await page.waitForFunction(() => [...document.querySelectorAll('img.pji')].every(i => i.complete));
    assert.deepEqual(await page.$$eval('img.pji', els => els.map(e => [e.getAttribute('src'), e.naturalWidth > 0])), [['./icons/shaah.png', true], ['./icon-180.png', true]]);
    assert.equal(await page.getAttribute('i.pji', 'data-l'), 'N', 'sin icono: la inicial');
    assert.match(await page.locator('#pjxN').innerText(), /1 te toca/);
    assert.match(await page.getAttribute('#pjxDoc', 'href'), /^https:\/\/claude\.ai\//);
    const box = await page.locator('#pjxBox').boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= vp.width + 1, 'el panel cabe en la pantalla');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#pjx').isHidden(), true);
    assert.deepEqual(errors, []);
  }
});

test('sin sesión de Google el panel lo dice en vez de quedar vacío', async t => {
  const { page } = await open(t);
  await page.click('.pin.live');
  assert.match(await page.locator('#pjxList').innerText(), /Entra con Google/);
});

test('SHAAH: dos anillos, diario y promedio de los últimos 7 días', async t => {
  const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const row = (n, pct) => ({ date: day(n), score: pct, max: 100, pct, grade: 'B' });
  for (const [rows, want, names] of [
    [[row(0, 40), row(1, 80), row(3, 90), row(7, 0)], ['C', 'B'], ['Diario · 40%', 'Semanal · 70%']], // el día 7 queda fuera; los días sin registro no cuentan
    [[row(1, 80)], ['—', 'A'], ['Diario', 'Semanal · 80%']],
    [[], ['—', '—'], ['Diario', 'Semanal']]
  ]) for (const vp of [{ width: 2560, height: 1300 }, { width: 390, height: 844 }]) {
    const { page, errors } = await open(t, vp, { setup: async (ctx, page) => {
      await withSession(ctx, page);
      await page.route(/\/rest\/v1\/day_logs/, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(rows) }));
    } });
    await page.waitForSelector('#shaahCard:not([hidden]) .srg');
    assert.deepEqual(await page.$$eval('.srg b', e => e.map(x => x.textContent)), want);
    assert.deepEqual(await page.$$eval('.sr1 > span', e => e.map(x => x.textContent)), names);
    assert.equal(await page.locator('.srg circle.on').count(), want.filter(x => x !== '—').length);
    assert.ok(await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check("58px 'Bebas Neue'") && [...document.fonts].some(f => /Bebas/.test(f.family) && f.status === 'loaded'); }), 'carga la letra de SHAAH');
    if (process.env.SHOT_SHAAH && rows.length === 4) { await page.locator('#shaahCard').scrollIntoViewIfNeeded(); await page.screenshot({ path: process.env.SHOT_SHAAH + vp.width + '.png' }); }
    assert.deepEqual(errors, []);
  }
});

// Ganado = cobrado + estimado, con la API anterior (Plata27) y con la nueva; antes de 2027 no cambia.
test('ganado: suma cobrado y estimado, y el detalle los separa', async t => {
  const casos = [
    [{ sheet: 'Jan27', month: 'enero', earned: 0, week: 3206, spent: 2993 }, /3,206/, /0 cobrado/, /3,206 estimado/],
    [{ sheet: 'Jan27', month: 'enero', earned: 1000, week: 500 }, /1,450/, /950 cobrado/, /500 estimado/],
    [{ sheet: 'Jan27', month: 'enero', earned: 1450, week: 500, cobrado: 950, estimado: 500 }, /1,450/, /950 cobrado/, /500 estimado/],
    [{}, /3,546/, null, null]
  ];
  for (const [w, h] of [[2560, 1300], [390, 844]]) for (const [d, tot, cob, est] of casos) {
    const { page, errors } = await open(t, { width: w, height: h }, { setup: (c, p) => p.route('https://script.google.com/**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, data: { ...DATA, ...d }, agenda: [] }) })) });
    assert.match(await page.locator('#ioEarn').innerText(), tot);
    assert.equal(await page.locator('#ioSplit').isVisible(), !!cob);
    if (cob) {
      const s = await page.locator('#ioSplit').innerText(); assert.match(s, cob); assert.match(s, est);
      assert.ok(await page.evaluate(() => { const e = document.getElementById('moIO'); return e.scrollWidth <= e.clientWidth; }), 'no se corta');
      await page.click('[data-detail="earn"]');
      const x = await page.locator('body').innerText(); assert.match(x, /recibos de Wolt/); assert.match(x, /aún no tienen recibo/);
    }
    assert.deepEqual(errors, []);
  }
});
