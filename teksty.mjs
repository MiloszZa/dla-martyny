/* Wtyczka Vite: czyta teksty.txt i wstawia napisy do index.html ({{klucz}}) oraz do kodu
   (import { teksty } from 'virtual:teksty'). Dzięki temu właściciel edytuje jeden zwykły plik tekstowy. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PLIK = resolve(process.cwd(), 'teksty.txt');
const WYMAGANE = [
  'tytul-karty', 'opis', 'noc', 'noc-podpowiedz', 'rozkwit', 'wnetrze', 'wnetrze-podpis', 'laka',
  'final-przycisk', 'final-podpowiedz', 'final-podpowiedz-2', 'reset-przycisk', 'reset-pytanie', 'sekret-prog', 'sekret-tytul', 'sekret-tekst', 'sekret-podpis',
];

export function wczytajTeksty(plik = PLIK) {
  const t = { wspomnienie: [] };
  readFileSync(plik, 'utf8').split(/\r?\n/).forEach((linia, i) => {
    const s = linia.trim();
    if (!s || s.startsWith('#')) return;
    const k = s.indexOf(':');
    if (k < 1) throw new Error(`teksty.txt, linia ${i + 1}: brak dwukropka („klucz: tekst”).`);
    const klucz = s.slice(0, k).trim();
    const tekst = s.slice(k + 1).trim();
    if (klucz === 'wspomnienie') { if (tekst) t.wspomnienie.push(tekst); } else t[klucz] = tekst;
  });
  const braki = WYMAGANE.filter((k) => !t[k]);
  if (braki.length) throw new Error(`teksty.txt: brakuje lub pusty: ${braki.join(', ')}`);
  if (!t.wspomnienie.length) throw new Error('teksty.txt: potrzebne jest przynajmniej jedno „wspomnienie:”.');
  const prog = Number(t['sekret-prog']);
  if (!Number.isInteger(prog) || prog < 1 || prog > 60) throw new Error('teksty.txt: sekret-prog musi być liczbą od 1 do 60.');
  return t;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// polska typografia: jednoliterowe słowa nie zostają na końcu linii
const sieroty = (s) => s.replace(/(^|\s)([aiouwzAIOUWZ])\s+/g, '$1$2 ');
const tekst = (s) => esc(sieroty(s));
// cytat słowo po słowie: każde słowo pojawia się osobno (animacja w CSS)
const slowa = (s) => sieroty(s).split(' ').map((w, i) => `<span style="--i:${i}">${esc(w)}</span>`).join(' ');

export default function teksty() {
  const VIRT = 'virtual:teksty';
  return {
    name: 'teksty-txt',
    resolveId(id) { return id === VIRT ? `\0${VIRT}` : null; },
    load(id) {
      if (id !== `\0${VIRT}`) return null;
      this.addWatchFile?.(PLIK);
      const t = wczytajTeksty();
      return `export const WSPOMNIENIA = ${JSON.stringify(t.wspomnienie.map(sieroty))};\nexport const SEKRET_PROG = ${Number(t['sekret-prog'])};`;
    },
    transformIndexHtml(html) {
      const t = wczytajTeksty();
      return html.replace(/\{\{([a-z0-9-]+)(\|slowa)?\}\}/g, (_, k, tryb) => {
        if (t[k] === undefined) throw new Error(`index.html: nieznany tekst {{${k}}}`);
        return tryb ? slowa(t[k]) : tekst(t[k]);
      });
    },
    configureServer(server) {
      server.watcher.add(PLIK);
      server.watcher.on('change', (f) => {
        if (resolve(f) !== PLIK) return;
        const m = server.moduleGraph.getModuleById(`\0${VIRT}`);
        if (m) server.moduleGraph.invalidateModule(m);
        server.ws.send({ type: 'full-reload' });
      });
    },
  };
}
