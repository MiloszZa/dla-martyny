import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { wczytajTeksty } from '../teksty.mjs';

test('teksty.txt projektu jest kompletny', () => {
  const t = wczytajTeksty();
  assert.ok(t.wnetrze.includes('Dom to nie miejsce'));
  assert.ok(t.wspomnienie.length >= 1);
  assert.equal(Number(t['sekret-prog']), 10);
});

test('brak klucza daje czytelny błąd po polsku', () => {
  const d = mkdtempSync(join(tmpdir(), 'teksty-'));
  const f = join(d, 'teksty.txt');
  writeFileSync(f, 'noc: coś\nwspomnienie: a\n');
  assert.throws(() => wczytajTeksty(f), /brakuje lub pusty/);
});
