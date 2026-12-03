// Test end-to-end całej strony: node tests/e2e.mjs [url]
// Wymaga działającego serwera (np. vite preview) pod podanym adresem.
import { chromium, webkit } from 'playwright';

const url = process.argv[2] || 'http://localhost:4173/';
const origin = new URL(url).origin;

let fails = 0;
let total = 0;
function ok(cond, nazwa, szczegol = '') {
  total++;
  if (!cond) fails++;
  console.log(`${cond ? '✔' : '✖'} ${nazwa}${!cond && szczegol ? `  — ${szczegol}` : ''}`);
}

const IGNORUJ = ['GL Driver', 'KHR_parallel_shader_compile', 'GPU stall'];
const GOTOWE = () => document.documentElement.classList.contains('scena-gotowa');
const GOTOWE_LUB_BEZ3D = () => document.documentElement.classList.contains('scena-gotowa') || document.documentElement.classList.contains('bez-3d');

/* Strona z podpiętymi zbieraczami błędów, żądań i konsoli. */
async function otworz(browser, opcje, { czekaj = 'scena', init } = {}) {
  const ctx = await browser.newContext(opcje);
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const z = { bledy: [], konsola: [], obce: [] };
  page.on('pageerror', (e) => z.bledy.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !IGNORUJ.some((x) => m.text().includes(x))) z.konsola.push(m.text());
  });
  page.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('data:') && !u.startsWith('blob:') && new URL(u).origin !== origin) z.obce.push(u);
  });
  await page.goto(url, { waitUntil: 'load' });
  if (czekaj === 'scena') await page.waitForFunction(GOTOWE, null, { timeout: 20000 });
  else await page.waitForFunction(GOTOWE_LUB_BEZ3D, null, { timeout: 20000 });
  return { ctx, page, z };
}

/* Przewija do punktu f (0–1) w sekcji i czeka na wygaszenie sprężyny. */
async function idz(page, sec, f, czekajMs = 3000) {
  await page.evaluate(([sec, f]) => {
    const s = document.querySelector(`[data-cue="${sec}"]`);
    window.scrollTo(0, s.offsetTop + f * (s.offsetHeight - innerHeight));
  }, [sec, f]);
  await page.waitForTimeout(czekajMs);
}

/* Czeka, aż sprężyna scrolla się uspokoi (stan przestaje się zmieniać), maks. 12 s. */
async function uspokoj(page) {
  let poprzedni = JSON.stringify(await stan(page));
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(300);
    const teraz = JSON.stringify(await stan(page));
    if (teraz === poprzedni) return;
    poprzedni = teraz;
  }
}

const stan = (page) => page.evaluate(() => ({ ...window.__state }));
const posadzone = (page) => page.evaluate(() => window.__stage.planted);
const widoczny = (page, sec) => page.evaluate((s) => document.querySelector(`[data-cue="${s}"]`).classList.contains('widoczny'), sec);
const klasaHtml = (page, k) => page.evaluate((k) => document.documentElement.classList.contains(k), k);

const PROFILE = [
  ['Chromium komputer 1440×900', chromium, { viewport: { width: 1440, height: 900 } }, false],
  ['Chromium telefon 390×844', chromium, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }, true],
  ['WebKit telefon 390×844', webkit, { viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 3 }, true],
];

/* Dotknięcie / kliknięcie w punkt (ułamki okna) zależnie od rodzaju urządzenia. */
async function dotknij(page, dotyk, fx, fy) {
  const { w, h } = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
  if (dotyk) await page.touchscreen.tap(w * fx, h * fy);
  else await page.mouse.click(w * fx, h * fy);
  await page.waitForTimeout(400);
}

const cb = await chromium.launch();
const wb = await webkit.launch();

/* 1. Zdrowie strony na trzech profilach + 3. sadzenie na urządzeniach dotykowych/komputerze */
for (const [nazwa, silnik, opcje, dotyk] of PROFILE) {
  console.log(`\n== ${nazwa} ==`);
  const przegladarka = silnik === webkit ? wb : cb;
  let sesja;
  try {
    sesja = await otworz(przegladarka, opcje);
  } catch (e) {
    ok(false, `${nazwa}: scena gotowa w 20 s`, e.message.split('\n')[0]);
    continue;
  }
  const { ctx, page, z } = sesja;
  ok(true, `${nazwa}: scena gotowa w 20 s`);

  // chwila ruchu po filmie, żeby wyłapać błędy z późniejszych aktów
  for (const [s, f] of [['rozkwit', 0.5], ['wnetrze', 0.55], ['laka', 0.9], ['final', 1]]) await idz(page, s, f, 700);
  await page.waitForTimeout(800);

  ok(z.bledy.length === 0, `${nazwa}: brak błędów strony (pageerror)`, z.bledy.join(' | '));
  ok(z.konsola.length === 0, `${nazwa}: brak błędów w konsoli`, z.konsola.join(' | '));
  ok(z.obce.length === 0, `${nazwa}: brak obcych żądań`, z.obce.join(' | '));
  const poziomo = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  ok(poziomo, `${nazwa}: brak przewijania poziomego`);

  // 3. sadzenie tylko w finale (komputer + Chromium dotykowy)
  if (silnik === chromium) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(2500);
    const p0 = await posadzone(page);
    await dotknij(page, dotyk, 0.5, 0.5);
    ok((await posadzone(page)) === p0, `${nazwa}: dotyk poza finałem nic nie sadzi`);

    await idz(page, 'final', 1, 3000);
    await uspokoj(page);
    const p1 = await posadzone(page);
    await dotknij(page, dotyk, 0.5, 0.75);
    const p2 = await posadzone(page);
    ok(p2 === p1 + 1, `${nazwa}: dotyk w finale sadzi kwiat (+1)`, `było ${p1}, jest ${p2}`);

    let przed = await posadzone(page);
    let przyrost = false;
    for (let i = 0; i < 3 && !przyrost; i++) {
      await page.click('#posadz');
      await page.waitForTimeout(300);
      przyrost = (await posadzone(page)) > przed;
    }
    ok(przyrost, `${nazwa}: przycisk „Posadź kolejny kwiat” sadzi (do 3 prób)`);
  }

  // 5. przycisk pauzy
  {
    const b = page.locator('#pauza');
    await b.click();
    const a1 = await b.getAttribute('aria-pressed');
    const t1 = (await b.textContent()).trim();
    await b.click();
    const a2 = await b.getAttribute('aria-pressed');
    const t2 = (await b.textContent()).trim();
    ok(a1 === 'true' && t1 === 'Wznów ruch' && a2 === 'false' && t2 === 'Wstrzymaj ruch', `${nazwa}: przycisk pauzy przełącza stan i napis`, `${a1}/${t1} -> ${a2}/${t2}`);
  }

  await ctx.close();
}

/* 2, 4, 6 — na Chromium komputerowym */
console.log('\n== Chromium komputer: film ==');
{
  const { ctx, page, z } = await otworz(cb, { viewport: { width: 1440, height: 900 } });

  // 4. widoczność tekstów
  await idz(page, 'noc', 0, 1500);
  ok(await widoczny(page, 'noc'), 'tekst nocy widoczny na starcie');
  await idz(page, 'wnetrze', 0.55, 1500);
  ok(await widoczny(page, 'wnetrze'), 'tekst wnętrza widoczny (0.55)');
  await idz(page, 'final', 1, 1500);
  ok(await widoczny(page, 'final'), 'tekst finału widoczny');
  ok(await klasaHtml(page, 'akt-final'), 'html ma klasę akt-final w finale');

  // 2. odwracalność
  // (sprężyna ma długi „ogon”, więc po 3 s czekamy jeszcze, aż stan przestanie się zmieniać)
  await idz(page, 'rozkwit', 0.5, 3000);
  await uspokoj(page);
  const a = await stan(page);
  await idz(page, 'laka', 0.8, 3000);
  await uspokoj(page);
  await idz(page, 'rozkwit', 0.5, 3000);
  await uspokoj(page);
  const b = await stan(page);
  const roznice = Object.keys(a).filter((k) => typeof a[k] === 'number' && !(Math.abs(a[k] - b[k]) <= 1e-3));
  ok(roznice.length === 0 && Object.keys(a).length > 0, 'odwracalność: ten sam punkt filmu daje ten sam stan',
    roznice.map((k) => `${k}: ${a[k]} vs ${b[k]}`).join('; '));

  // 6. zmiana rozmiaru w trakcie filmu
  await idz(page, 'wnetrze', 0.55, 3000);
  await page.setViewportSize({ width: 800, height: 1000 });
  await page.waitForTimeout(2000);
  const s6 = await stan(page);
  ok(await widoczny(page, 'wnetrze'), 'po zmianie rozmiaru tekst wnętrza nadal widoczny');
  ok(s6.inside > 0.9, 'po zmianie rozmiaru kamera nadal we wnętrzu róży', `inside=${s6.inside}`);
  ok(z.bledy.length === 0 && z.konsola.length === 0, 'po zmianie rozmiaru brak błędów', [...z.bledy, ...z.konsola].join(' | '));
  await ctx.close();
}

/* 8. Interakcje: motyle, dmuchawiec, zapis ogrodu, sekret, dźwięk */
for (const [nazwa, silnik, opcje, dotyk] of [PROFILE[0], PROFILE[2]]) {
  console.log(`
== ${nazwa}: interakcje ==`);
  const { ctx, page, z } = await otworz(silnik === chromium ? cb : wb, opcje);

  await idz(page, 'noc', 0, 1500);
  await dotknij(page, dotyk, 0.5, 0.4);
  ok(true, `${nazwa}: dotknięcie pąka nocą działa bez błędów`);

  await idz(page, 'final', 1, 3500);
  // motyl: dotknięcie pokazuje dymek ze wspomnieniem
  let dymek = false;
  for (let i = 0; i < 12 && !dymek; i++) {
    const m = await page.evaluate(() => window.__stage.motylNaEkranie());
    if (m) {
      const box = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
      await dotknij(page, dotyk, m.x / box.w, m.y / box.h);
      dymek = await page.evaluate(() => !!document.querySelector('.dymek'));
    } else await page.waitForTimeout(400);
  }
  ok(dymek, `${nazwa}: złapany motyl pokazuje wspomnienie`);
  // dymek przy samej krawędzi ekranu (motyl złapany z boku) mieści się cały
  const brzegi = await page.evaluate(async () => {
    const wyniki = [];
    for (const [x, y] of [[4, 300], [innerWidth - 4, 300], [innerWidth / 2, 20]]) {
      document.querySelectorAll('.dymek').forEach((d) => d.remove());
      window.__dymek(x, y);
      await new Promise((r) => setTimeout(r, 700));
      const r = document.querySelector('.dymek').getBoundingClientRect();
      wyniki.push(r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight ? 'ok' : `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)}`);
    }
    return wyniki;
  });
  ok(brzegi.every((x) => x === 'ok'), `${nazwa}: dymek przy krawędzi ekranu nie jest ucinany`, brzegi.join(' '));
  const tekstDymka = await page.evaluate(() => document.getElementById('ogloszenie').textContent);
  ok(tekstDymka.length > 5, `${nazwa}: wspomnienie ogłoszone dla czytnika ekranu`, tekstDymka);

  // dmuchawiec: przytrzymanie sadzi kwiaty
  const p0 = await posadzone(page);
  const { w, h } = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
  if (dotyk) {
    const cdp = silnik === chromium ? await ctx.newCDPSession(page) : null;
    if (cdp) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: w * 0.3, y: h * 0.7 }] });
      await page.waitForTimeout(700);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      // WebKit w Playwright nie ma długiego dotyku: zdarzenia wskaźnika wprost
      await page.evaluate(([x, y]) => {
        const o = { clientX: x, clientY: y, isPrimary: true, pointerId: 1, bubbles: true, pointerType: 'touch' };
        document.body.dispatchEvent(new PointerEvent('pointerdown', o));
        return new Promise((r) => setTimeout(() => { document.body.dispatchEvent(new PointerEvent('pointerup', o)); r(); }, 700));
      }, [w * 0.3, h * 0.7]);
    }
  } else {
    await page.mouse.move(w * 0.3, h * 0.7);
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.up();
  }
  await page.waitForTimeout(2600);
  const p1 = await posadzone(page);
  ok(p1 > p0, `${nazwa}: przytrzymanie zdmuchuje dmuchawiec i sadzi kwiaty`, `było ${p0}, jest ${p1}`);

  // sekret po 10 kwiatach
  for (let i = 0; i < 20 && (await posadzone(page)) < 10; i++) { await page.click('#posadz'); await page.waitForTimeout(120); }
  await page.waitForTimeout(1500);
  ok(await page.evaluate(() => document.getElementById('sekret').open), `${nazwa}: po 10 kwiatach otwiera się sekret`);
  await page.click('#sekret button');
  await page.waitForTimeout(300);
  ok(!(await page.evaluate(() => document.getElementById('sekret').open)), `${nazwa}: sekret zamyka się przyciskiem`);

  // zapis: po odświeżeniu ogród jest taki sam, a sekret się nie powtarza
  const przed = await posadzone(page);
  await page.waitForTimeout(500);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(GOTOWE, null, { timeout: 20000 });
  const po = await posadzone(page);
  ok(po === przed && po >= 10, `${nazwa}: po odświeżeniu posadzone kwiaty zostają`, `przed ${przed}, po ${po}`);
  await idz(page, 'final', 1, 2500);
  await page.click('#posadz');
  await page.waitForTimeout(1500);
  ok(!(await page.evaluate(() => document.getElementById('sekret').open)), `${nazwa}: sekret nie wyskakuje drugi raz`);

  // dźwięk
  const d = page.locator('#dzwiek');
  if (await d.isHidden()) {
    ok(true, `${nazwa}: brak Web Audio w tej przeglądarce — przycisk dźwięku ukryty`);
  } else {
  const d0 = await d.getAttribute('aria-pressed');
  ok(d0 === 'true', `${nazwa}: muzyka gra sama po pierwszym dotknięciu strony`, d0);
  await d.click();
  await page.waitForTimeout(800);
  const d1 = await d.getAttribute('aria-pressed');
  await d.click();
  await page.waitForTimeout(300);
  const d2 = await d.getAttribute('aria-pressed');
  ok(d1 === 'false' && d2 === 'true', `${nazwa}: przycisk dźwięku wycisza i włącza`, `${d0} -> ${d1} -> ${d2}`);
  }

  // ogród od nowa: dwa dotknięcia usuwają posadzone kwiaty i zapis
  const r = page.locator('#od-nowa');
  ok(await r.isVisible(), `${nazwa}: widać przycisk „od nowa”, gdy są posadzone kwiaty`);
  await r.click();
  await page.waitForTimeout(200);
  const poJednym = await posadzone(page);
  await r.click();
  await page.waitForTimeout(400);
  const poDwoch = await posadzone(page);
  ok(poJednym > 0 && poDwoch === 0 && (await r.isHidden()), `${nazwa}: „od nowa” pyta raz, potem czyści ogród`, `${poJednym} -> ${poDwoch}`);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(GOTOWE, null, { timeout: 20000 });
  ok((await posadzone(page)) === 0, `${nazwa}: po odświeżeniu ogród dalej pusty`);

  ok(z.bledy.length === 0 && z.konsola.length === 0, `${nazwa}: interakcje bez błędów`, [...z.bledy, ...z.konsola].join(' | '));
  await ctx.close();
}

/* 7. Brak WebGL */
console.log('\n== Bez WebGL ==');
{
  const init = () => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (typ, ...r) {
      if (typ === 'webgl2' || typ === 'webgl' || typ === 'experimental-webgl') return null;
      return orig.call(this, typ, ...r);
    };
  };
  const { ctx, page, z } = await otworz(cb, { viewport: { width: 1440, height: 900 } }, { czekaj: 'dowolne', init });
  await page.waitForTimeout(1500);
  ok(await klasaHtml(page, 'bez-3d'), 'bez WebGL: html ma klasę bez-3d');
  ok(!(await klasaHtml(page, 'scena-gotowa')), 'bez WebGL: brak klasy scena-gotowa');
  const op = await page.evaluate(() => getComputedStyle(document.querySelector('.plakat')).opacity);
  ok(op === '1', 'bez WebGL: plakat widoczny (opacity 1)', `opacity=${op}`);
  const teksty = await page.evaluate(() => [...document.querySelectorAll('[data-cue]')].map((s) => (s.textContent || '').trim().length));
  ok(teksty.length === 5 && teksty.slice(0, 4).every((n) => n > 0), 'bez WebGL: teksty wszystkich pięciu sekcji istnieją', teksty.join(','));
  const przycisk = await page.evaluate(() => { const r = document.getElementById('posadz').getBoundingClientRect(); return r.width > 0 && r.height > 0; });
  ok(!przycisk, 'bez WebGL: przycisk sadzenia ukryty');
  ok(z.bledy.length === 0, 'bez WebGL: brak błędów strony', z.bledy.join(' | '));
  await ctx.close();
}

/* 8. Ograniczony ruch */
console.log('\n== Ograniczony ruch ==');
{
  const { ctx, page } = await otworz(cb, { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  ok(true, 'reduced motion: scena gotowa');
  await idz(page, 'rozkwit', 1.0, 1000);
  const s = await stan(page);
  ok(s.open > 0.99, 'reduced motion: róża otwarta po 1 s bez wygładzania', `open=${s.open}`);
  await ctx.close();
}

await cb.close();
await wb.close();
console.log(`\n${fails ? `✖ Niezaliczone: ${fails} z ${total}` : `✔ Wszystko zaliczone: ${total} z ${total}`}`);
process.exit(fails ? 1 : 0);
