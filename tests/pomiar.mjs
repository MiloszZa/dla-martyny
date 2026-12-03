// Pomiar sondą WebGL (skill kinowe-strony-3d) w kluczowych aktach: node tests/pomiar.mjs [url]
import { chromium } from 'playwright';
import { homedir } from 'node:os';
import { join } from 'node:path';

const url = process.argv[2] || 'http://localhost:4173/';
const sonda = join(homedir(), '.claude/skills/kinowe-strony-3d/scripts/sonda-webgl.js');
const browser = await chromium.launch({ args: ['--enable-gpu', '--use-angle=default', '--ignore-gpu-blocklist'] });

for (const [name, opts] of [
  ['komputer', { viewport: { width: 1440, height: 900 } }],
  ['telefon', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 }],
]) {
  const page = await browser.newPage(opts);
  await page.addInitScript({ path: sonda });
  const cdp = await page.context().newCDPSession(page);
  await page.goto(url);
  await page.waitForFunction(() => document.documentElement.classList.contains('scena-gotowa'), null, { timeout: 30000 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  for (const [sec, f] of [['noc', 0], ['rozkwit', 0.6], ['wnetrze', 0.55], ['laka', 0.9]]) {
    await page.evaluate(([sec, f]) => {
      const s = document.querySelector(`[data-cue="${sec}"]`);
      scrollTo(0, s.offsetTop + f * (s.offsetHeight - innerHeight));
    }, [sec, f]);
    await page.waitForTimeout(4000);
    const r = await page.evaluate(() => {
      const s = window.__probe.summary();
      return { draws: s.avgDraws, tris: s.maxTris, programs: s.programsLinked, texMB: s.approxTextureMB, ms: s.frameMsMedian, p95: s.frameMsP95 };
    });
    console.log(name, sec, JSON.stringify(r));
  }
  await page.close();
}
await browser.close();
