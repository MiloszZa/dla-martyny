// Zrzuty każdego punktu filmu: node tests/zrzuty.mjs [url] [chromium|webkit] [katalog]
import { chromium, webkit } from 'playwright';
import { mkdirSync } from 'node:fs';

const url = process.argv[2] || 'http://127.0.0.1:4173/';
const engine = process.argv[3] === 'webkit' ? webkit : chromium;
const out = process.argv[4] || '.playwright-mcp/zrzuty';
mkdirSync(out, { recursive: true });

const SHOTS = [
  ['1-noc', 'noc', 0], ['2-rozkwit-pol', 'rozkwit', 0.5], ['3-rozkwit', 'rozkwit', 1],
  ['4-wnetrze', 'wnetrze', 0.55], ['5-laka-wzrost', 'laka', 0.35], ['6-laka', 'laka', 0.9], ['7-final', 'final', 1],
];
const VIEWS = [['komputer', { width: 1440, height: 900 }, false], ['telefon', { width: 390, height: 844 }, true]];

const browser = await engine.launch();
const errors = [];
for (const [name, viewport, mobile] of VIEWS) {
  const page = await browser.newPage({ viewport, isMobile: mobile && engine !== webkit ? true : undefined, hasTouch: mobile, deviceScaleFactor: mobile ? 3 : 1 });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${name}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('request', (r) => { if (!r.url().startsWith(url.replace(/\/$/, '')) && !r.url().startsWith('data:')) errors.push(`${name}: obce żądanie ${r.url()}`); });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => document.documentElement.classList.contains('scena-gotowa') || document.documentElement.classList.contains('bez-3d'), null, { timeout: 20000 });
  for (const [shot, sec, f] of SHOTS) {
    await page.evaluate(([sec, f]) => {
      const s = document.querySelector(`[data-cue="${sec}"]`);
      window.scrollTo(0, s.offsetTop + f * (s.offsetHeight - innerHeight));
    }, [sec, f]);
    await page.waitForTimeout(2600);
    await page.screenshot({ path: `${out}/${name}-${shot}.png` });
  }
  const info = await page.evaluate(() => ({ info: window.__stage?.info(), hscroll: document.documentElement.scrollWidth > innerWidth }));
  console.log(name, JSON.stringify(info));
  await page.close();
}
await browser.close();
console.log(errors.length ? `BŁĘDY:\n${errors.join('\n')}` : 'konsola czysta, brak obcych żądań');
