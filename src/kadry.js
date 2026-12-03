/* Tabela cue: kadry kamery i stan sceny w punktach filmu.
   sec + f = sekcja i ułamek jej przewinięcia (0 = początek, 1 = koniec).
   Kamera krąży wokół róży: camAng (rad), camR (odległość w poziomie), camY (wysokość), lookY, fov.
   phone = nadpisania dla telefonu w pionie (dalej i wyżej, róża nad tekstem). */
export const CUES = [
  { sec: 'noc', f: 0,
    s: { camAng: 0.35, camR: 4.2, camY: 1.55, lookY: 1.2, fov: 32, open: 0, inside: 0, grow: 0, flies: 0.25, sun: 0 },
    phone: { camR: 5.6, camY: 1.9, lookY: 0.95, fov: 38 } },
  { sec: 'noc', f: 1,
    s: { camAng: 0.6, camR: 3.5, camY: 1.6, open: 0.05, flies: 0.35, sun: 0.05 },
    phone: { camR: 4.8, camY: 1.95 } },
  { sec: 'rozkwit', f: 0.5,
    s: { camAng: 3.0, camR: 3.0, camY: 2.05, lookY: 1.2, open: 0.6, flies: 0.5, sun: 0.4 },
    phone: { camR: 4.3, camY: 2.6, lookY: 0.95 } },
  { sec: 'rozkwit', f: 1,
    s: { camAng: 5.7, camR: 2.8, camY: 1.5, lookY: 1.32, open: 1, sun: 0.62 },
    phone: { camR: 5.0, camY: 1.6, lookY: 1.65 } },
  { sec: 'wnetrze', f: 0.32,
    s: { camAng: 6.0, camR: 0.14, camY: 2.05, lookY: 1.17, fov: 52, inside: 1, flies: 0.4, sun: 0.7 },
    phone: { camR: 0.14, camY: 2.15, lookY: 1.17, fov: 60 } },
  { sec: 'wnetrze', f: 0.85,
    s: { camAng: 6.4 },
    phone: {} },
  { sec: 'laka', f: 0.12,
    s: { camAng: 6.5, camR: 1.8, camY: 3.0, lookY: 1.1, fov: 40, inside: 0.15, grow: 0.08 },
    phone: { camR: 2.4, camY: 3.6, lookY: 1.2, fov: 46 } },
  { sec: 'laka', f: 0.7,
    s: { camAng: 6.15, camR: 8.0, camY: 3.0, lookY: 1.5, inside: 0, grow: 1, flies: 1, sun: 1 },
    phone: { camR: 8.6, camY: 3.6, lookY: 1.9 } },
  { sec: 'final', f: 1,
    s: { camAng: 6.0, camR: 9.0, camY: 3.3, lookY: 1.2 },
    phone: { camR: 9.4, camY: 3.9, lookY: 1.5 } },
];
