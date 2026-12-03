/* Tabela cue: kadry kamery i stan sceny w punktach filmu.
   sec + f = sekcja i ułamek jej przewinięcia (0 = początek, 1 = koniec).
   Kamera krąży wokół róży: camAng (rad), camR (odległość w poziomie), camY (wysokość), lookY, fov.
   phone = nadpisania dla telefonu w pionie (dalej i wyżej, róża nad tekstem). */
export const CUES = [
  { sec: 'noc', f: 0,
    s: { camAng: 0.35, camR: 4.2, camY: 1.55, lookY: 1.2, fov: 32, open: 0, inside: 0, grow: 0, flies: 0.25 },
    phone: { camR: 5.6, camY: 1.9, lookY: 0.95, fov: 38 } },
  { sec: 'noc', f: 1,
    s: { camAng: 0.6, camR: 3.5, camY: 1.6, open: 0.05, flies: 0.35 },
    phone: { camR: 4.8, camY: 1.95 } },
  { sec: 'rozkwit', f: 0.5,
    s: { camAng: 1.9, camR: 3.0, camY: 2.05, lookY: 1.2, open: 0.6, flies: 0.5 },
    phone: { camR: 4.3, camY: 2.6, lookY: 0.95 } },
  { sec: 'rozkwit', f: 1,
    s: { camAng: 3.2, camR: 3.1, camY: 2.35, open: 1 },
    phone: { camR: 4.4, camY: 3.0 } },
  { sec: 'wnetrze', f: 0.32,
    s: { camAng: 4.1, camR: 0.14, camY: 2.05, lookY: 1.17, fov: 52, inside: 1, flies: 0.4 },
    phone: { camR: 0.14, camY: 2.15, lookY: 1.17, fov: 60 } },
  { sec: 'wnetrze', f: 0.85,
    s: { camAng: 4.7 },
    phone: {} },
  { sec: 'laka', f: 0.12,
    s: { camAng: 5.1, camR: 1.8, camY: 3.0, lookY: 1.1, fov: 40, inside: 0.15, grow: 0.08 },
    phone: { camR: 2.4, camY: 3.6, lookY: 1.2, fov: 46 } },
  { sec: 'laka', f: 0.7,
    s: { camAng: 5.9, camR: 8.5, camY: 4.4, lookY: 0.9, inside: 0, grow: 1, flies: 1 },
    phone: { camR: 8.6, camY: 4.9, lookY: 1.5 } },
  { sec: 'final', f: 1,
    s: { camAng: 6.5, camR: 9.6, camY: 4.7, lookY: 0.95 },
    phone: { camR: 9.4, camY: 5.2, lookY: 1.0 } },
];
