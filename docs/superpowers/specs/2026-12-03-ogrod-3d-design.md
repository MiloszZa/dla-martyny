# Ogród dla Martyny 3D: „Rozkwit jednej róży” (projekt)

Data: 2026-12-03 · Właściciel: Miłosz · Skill: `kinowe-strony-3d`

## Po co

Prezent dla Martyny. Obecna strona (`index.html` + `garden.js`, płaska łąka na Canvas 2D) jest ładna,
ale mieści się na jednym ekranie i nie ma efektu „wow”. Nowa wersja ma być krótkim filmem 3D,
który Martyna przewija sama: zamknięty pąk w nocy rozkwita, kamera wlatuje do środka kwiatu
i pokazuje życzenie, a potem wokół róży wyrasta cała łąka, na której można sadzić kolejne kwiaty.
Przyjmujemy też zasadę właściciela: „od teraz tak budujemy strony”, więc ta strona to także
pierwsza praca do portfolio zrobiona tym skillem.

## Cele, czego nie robimy, czego nie wolno

- **Cele:** efekt wow już w pierwszych sekundach; płynność na przeciętnym telefonie (to na nim
  Martyna najpewniej to otworzy); przewinięcie w górę cofa film co do klatki; zachowana interakcja
  „posadź kwiat”.
- **Nie robimy:** dźwięku, zbierania danych, kont, liczników, zewnętrznych serwisów (CDN, analityka, fonty z Google).
- **Porażka mimo działania:** zacinanie na telefonie, biały ekran przy braku WebGL, tekst nieczytelny
  na tle sceny, strona ważąca dziesiątki MB, kwiat wyglądający jak tani clip-art z gry z 2005 r.

## Ograniczenia

- Hosting: GitHub Pages (statyczne pliki). Publikacja tylko za zgodą właściciela.
- Zero kosztów. Fonty Bodoni już są lokalnie w `fonts/` (zostają).
- Treść w HTML bez JS (SEO, czytniki ekranu); `lang="pl"`.

## Podejścia (wybór techniki: decyzja Claude, właściciel oddał „jak”)

| Opcja | Plusy | Minusy | Decyzja |
|---|---|---|---|
| **Vite + czysty JS + three.js 0.187 bezpośrednio, własna tabela cue i sprężyna** | standard z playbooka (70/70 Vite, 64/68 three bez nakładki); odchudzanie paczki; silnik ładowany osobno po pierwszym malowaniu | potrzebny krok budowania (GitHub Actions albo commit `dist/`) | **wybrane** |
| three.js z pliku przez importmap, bez budowania | najprostsze wdrożenie | cały three (~170 KB gzip) bez odchudzania, brak testów modułów w Node | odrzucone |
| React Three Fiber / GSAP ScrollTrigger / Lenis | wygoda przy wielu scenach; standard agencji | jedna scena nie potrzebuje Reacta; GSAP i Lenis to druga pętla i zależność, a skill wymaga jednej pętli — sprężyna 240 Hz z playbooka wystarcza | odrzucone |

Kierunek artystyczny wybrał właściciel: **„Rozkwit jednej róży”** (spośród: róża / spacer przez ogród / ogród na planecie).
Teksty: właściciel poprosił o propozycję (poniżej, do jego poprawek przed publikacją).

## Idea w jednym zdaniu

Róża-bohaterka w nocnym świetle księżyca; scroll ją otwiera, okrąża, wlatuje kamerą w jej środek
po życzenie i wycofuje się, gdy wokół wyrasta łąka.

## Kontrakt sceny

### 1. Rozdziały (całość ≈ 14 wysokości ekranu)

| # | id | Co się dzieje | Długość | Tekst (propozycja) |
|---|---|---|---|---|
| 1 | `noc` | Granatowo-fioletowe niebo, gwiazdy, księżyc. Zamknięty pąk na łodydze w centrum, lekko podświetlony księżycem, kołysze się. Z ziemi unoszą się pojedyncze świetliki. | 250 vh | „Wszystko, co piękne, zaczyna się po cichu.” + mała podpowiedź „przewiń powoli” |
| 2 | `rozkwit` | Płatki rozchylają się od zewnętrznych do wewnętrznych (open 0→1), kamera robi ~¾ okrążenia wokół kwiatu i powoli schodzi na wysokość korony. | 400 vh | „Z każdym dniem przy Tobie rozkwita coś więcej.” |
| 3 | `wnetrze` | Kamera wlatuje w środek otwartej róży, kadr wypełniają płatki i ciepłe światło z wnętrza; tło przechodzi w ciepły róż. | 300 vh | „Martyno, ten ogród zakwitł dla Ciebie i nigdy nie zwiędnie.” — *Miłosz* (napis „Martyno,” wjeżdża literami jak dziś) |
| 4 | `laka` | Odjazd kamery wysoko i daleko: wokół róży wyrastają kolejne kwiaty (wzrost falą od środka), trawa, świetliki gęstnieją. | 350 vh | „Każdy kwiat to jeden powód, dla którego się uśmiecham.” |
| 5 | `final` | Kamera zatrzymana w szerokim kadrze; scena żyje (kołysanie, świetliki). Przycisk „Posadź kolejny kwiat” i dotyk w ziemię sadzą kwiat, który rośnie w punkcie dotknięcia. | 150 vh | przycisk + „albo dotknij dowolnego miejsca” |

Teksty są w `<section data-cue="…">` z treścią `sticky`, w DOM od początku.

### 2. Kadry kamery (start do strojenia; jednostki: 1 = ok. średnica otwartej róży)

Róża w (0, 1.2, 0), ziemia y = 0. `pos` = pozycja kamery, `look` = punkt, na który patrzy.

| cue | komputer pos / look / fov | telefon (pion) pos / look / fov |
|---|---|---|
| noc | (0, 1.4, 5.5) / (0, 1.1, 0) / 35 | (0, 1.9, 8.0) / (0, 1.4, 0) / 40 — pąk wyżej, tekst pod nim |
| rozkwit-a | (3.6, 1.8, 3.6) / (0, 1.25, 0) / 35 | (5.0, 2.3, 5.0) / (0, 1.5, 0) / 40 |
| rozkwit-b | (-3.0, 2.4, 1.2) / (0, 1.25, 0) / 35 | (-4.4, 2.9, 1.8) / (0, 1.5, 0) / 40 |
| wnetrze | (0, 2.05, 0.35) / (0, 1.2, 0) / 50 | (0, 2.2, 0.4) / (0, 1.2, 0) / 55 |
| laka | (0, 5.5, 10) / (0, 1.0, 0) / 40 | (0, 7.0, 14) / (0, 1.4, 0) / 45 |
| final | jak laka | jak laka |

Telefon = `(max-width: 767px) and (orientation: portrait)` albo `pointer: coarse` w pionie.
Okrążenie w `rozkwit` liczone jako kąt wokół osi Y (interpolacja kąta i promienia), nie liniowo po pozycjach, żeby kamera nie przecinała kwiatu.

### 3. Pętla i scroll

- Jedna pętla `requestAnimationFrame` w `main.js`. Scroll natywny przeglądarki; wartość odczytana
  co klatkę przepuszczona przez sprężynę krytycznie tłumioną o stałym kroku 240 Hz (szkic z playbooka §8).
- Tabela cue: znaczniki `[data-cue]` mierzone po `resize`; stan sceny (kamera, `open`, `grow`, kolor
  nieba, gęstość świetlików, `inside`) = czysta funkcja przefiltrowanej pozycji, interpolacja monotoniczna (PCHIP).
- Rzeczy „żywe” (kołysanie, świetliki, migotanie gwiazd) idą z czasem i nie zależą od scrolla.
- Klasy stanu na `<html>` (`akt-noc`, `akt-rozkwit`…) sterują stylami tekstu.

### 4. Budżet (cele, mierzone sondą `sonda-webgl.js`)

| | komputer | telefon |
|---|---|---|
| trójkąty | ≤ 250 tys. | ≤ 100 tys. |
| rysowania | ≤ 20 | ≤ 15 |
| programy shaderów | ≤ 12 | ≤ 12 |
| tekstury | tylko generowane w kodzie (gradienty, sprite świetlika), łącznie ≤ 8 MB | ≤ 4 MB |
| skrypt startowy (gzip) | ≤ 15 KB (strona, obraz zastępczy, tekst) | to samo |
| silnik + scena (gzip) | ≤ 180 KB, ładowany po pierwszym malowaniu | to samo |
| waga całej strony | ≤ 1 MB bez fontów | to samo |

### 5. Rozdzielczość i regulator

Limit DPR 1,5 komputer / 1,25 telefon. Regulator ciągły przez całą wizytę: pomiar co 1 s, dwa
pomiary < 45 kl./s → kolejny szczebel: (1) bloom/poświata wyłączona, (2) DPR −0,25, (3) gęstość trawy i łąki ×0,5,
(4) DPR −0,25 (dolna granica 0,75), (5) świetliki ×0,5.

### 6. Pierwsza klatka

HTML + CSS + obraz zastępczy (`poster.webp` / `poster-telefon.webp`, kadr z naszej sceny w cue `noc`,
zrzut z własnego silnika) widoczne od razu. Silnik (`import()` dynamiczny) startuje po `load`/
`requestIdleCallback`; `renderer.compileAsync` przed pokazaniem; płótno wjeżdża przenikaniem nad obraz zastępczy.

### 7. Tryby awaryjne

- Brak WebGL2 albo błąd budowy sceny → zostaje obraz zastępczy, tekst i przewijanie działają; przycisk
  sadzenia chowamy (bez sceny nie ma czego sadzić). Błąd łapany, bez białego ekranu.
- `prefers-reduced-motion` → bez sprężyny (scroll 1:1), bez kołysania, świetliki prawie nieruchome;
  film nadal sterowany scrollem (to ruch wywołany przez użytkownika).
- `document.hidden` → pętla stoi.
- Przycisk „Wstrzymaj ruch” w rogu (zatrzymuje ruch żywy; scroll dalej przewija film).

### 8. Geometria (całość z kodu, zero modeli)

- **Róża:** ok. 30 płatków w 5 okółkach; jeden płatek = siatka ~16×12 segmentów wygięta w shaderze
  wierzchołków (miseczka, podwinięty brzeg, skręt); `InstancedMesh` z atrybutami okółek/kąt/losowość,
  otwarcie przez uniform `open` z opóźnieniem na okółek → 1–2 rysowania. Kolor: gradient od nasady
  (głęboki karmin) do brzegu (jasny róż), lekkie prześwitywanie (sztuczny subsurface w shaderze), krawędź podświetlona księżycem.
- **Łodyga:** `TubeGeometry` po krzywej + 2–3 liście (wygięte płaszczyzny) + kielich.
- **Łąka:** 3–4 proste gatunki kwiatów (np. kosmos, tulipan, lawenda, mała różyczka) jako `InstancedMesh`
  z uniformem `grow` i opóźnieniem per instancja (fala od środka); komputer ~250 kwiatów, telefon ~120.
- **Trawa:** `InstancedMesh` źdźbeł z wiatrem w shaderze; komputer ~6000, telefon ~2500.
- **Niebo:** sfera z gradientem w shaderze + gwiazdy (`Points`) + księżyc (sprite z poświatą).
- **Świetliki:** `Points` z addytywną poświatą, ~150 / ~80.
- **Posadzony kwiat:** dotyk → raycast w płaszczyznę ziemi → nowa instancja w puli łąki z animacją wzrostu (limit 60 jak dziś).

### 9. Treść

Wszystkie teksty, podpis i przycisk w HTML. Canvas `aria-hidden`, `pointer-events: none`;
dotyk sadzenia łapany na dokumencie (poza linkami/przyciskami). Meta opis, tytuł, ikona zostają; dochodzi `og:image` (obraz zastępczy).

### 10. Testy

- `node --test`: sprężyna (ten sam ruch przy 30/60/144 kl./s), tabela cue (kumulacja, nadpisania telefonu,
  brak przestrzelenia), regulator (kolejność drabiny).
- Playwright: 1440×900 i 390×844 — zrzut każdego cue; zero błędów konsoli; zero żądań do obcych serwerów;
  zero poziomego scrolla; przewinięcie w dół i w górę daje ten sam kadr; WebGL wyłączony; ograniczony ruch;
  procesor 4× wolniej; pomiar sondą w każdym rozdziale vs budżet z pola 4.
- Prawdziwy telefon i Safari: **po stronie właściciela** (otwarcie podglądu na swoim telefonie) — Claude tego nie zrobi sam.

## Pliki (plan)

```
index.html            treść + sekcje cue + obraz zastępczy
src/main.js           pętla, scroll, sprężyna, cue, klasy stanu, ładowanie silnika
src/cue.js, spring.js, governor.js   czyste moduły (testowane w Node)
src/scena/*.js        three.js: róża, łąka, trawa, niebo, świetliki, sadzenie
style.css             typografia (Bodoni), sekcje sticky, tryby
public/fonts, public/poster*.webp
tests/*.test.js
```

Stara wersja 2D (`garden.js`) zostaje w historii gita; z drzewa plików usuwamy ją dopiero po akceptacji nowej.

## Ustalenia po przeglądzie (decyzje Claude, do korekty przez właściciela)

- **Tier jakości na starcie, nie tylko regulator:** przy starcie wybieramy poziom (telefon / komputer,
  plus `navigator.hardwareConcurrency ≤ 4` albo brak `KHR_parallel_shader_compile` → poziom niski).
  Regulator schodzi dalej w trakcie wizyty. Domyślne liczby dla telefonu ustawiamy ostrożnie (dolne wartości z tabeli).
- **Urządzenie docelowe (właściciel): iPhone (~90%), czyli Safari na iOS.** Testy obowiązkowo także w silniku
  WebKit (Playwright `webkit`, 390×844); kontrola: WebGL2, `svh`, dotyk, `pointer: coarse`, limit DPR 1,25 mimo ekranu 3×.
  Ostateczny test na jej/jego prawdziwym iPhonie robi właściciel przed wysłaniem.
- **Wysokości sekcji w `svh`** (stała wysokość na telefonie, pasek Safari nie przesuwa filmu); WebGL2 wymagany (Safari 15+), bez niego obraz zastępczy.
- **Sadzenie działa tylko w akcie `final`** (klasa `akt-final`). Posadzone kwiaty należą do łąki: przy przewijaniu
  w górę chowają się razem z nią (`grow`) i wracają przy powrocie; nie znikają do przeładowania strony. Limit 60.
- **Czytelność w `wnetrze`:** miękka ciemna poświata (radialny gradient w CSS) za blokiem tekstu + cień liter; scena w tym akcie przyciemniona przy środku kadru.
- **Postęp:** cienka linia postępu filmu u góry ekranu; bez przycisku „pomiń” (film jest prezentem), ale klawiatura (Spacja/PageDown) przewija normalnie.
- **Adresy:** Vite `base: './'` (działa pod dowolną ścieżką repozytorium); `og:image` z pełnym adresem dopisujemy przy publikacji, gdy będzie znany adres strony.
- **Obraz zastępczy** generowany na końcu z gotowej sceny (po akceptacji tekstów), zrzutem z Playwrighta; do tego czasu gradient CSS.
- **Sonda** `sonda-webgl.js` istnieje w skillu: `C:\Users\zawad\.claude\skills\kinowe-strony-3d\scripts\`.

## Zmiany właściciela (2026-12-03, po pierwszym podglądzie)

- Kwiaty mają być **super realistyczne** (nie kanciaste), z **kroplami rosy**. Wybrana droga: grafika z kodu (0 zł), nie nagranie AI.
- W tle **piękne, wyraźne góry** i **wschód słońca**: film idzie od nocy (pąk) do złotego świtu (łąka).
- Miejsce akcji: **skarpa/półka górska z najpiękniejszym widokiem** — róża i polana na płaskowyżu, przed nią krawędź
  i spadek w dolinę z mgłą, za doliną pasma gór (najdalsze z czapami śniegu), słońce wschodzi nad nimi.
- **Polana realistyczna**: gęsta, zróżnicowana trawa (odcienie, suche końcówki), kwiaty tylko na płaskowyżu.
- **Zwierzęta**: motyle nad polaną, ptaki szybujące nad doliną.

## Interakcje i teksty (2026-12-03, decyzja właściciela: „dawaj wszystko”)

- Martyna to przyjaciółka („Blondi”): ton przyjacielski; róża zostaje czerwona (wybór właściciela).
- Wszystkie napisy w `teksty.txt` (wtyczka `teksty.mjs` wstawia je do HTML przy budowaniu; treść zostaje w HTML bez JS).
- Interakcje: dotknięcie pąka (noc/rozkwit) — drgnięcie i błysk; motyle (łąka/finał) — dymek ze wspomnieniem + ogłoszenie
  dla czytnika ekranu; przytrzymanie palca (≥450 ms) — dmuchawiec, nasiona sieją 5 kwiatów; ogród zapisany w localStorage;
  sekret (`<dialog closedby="any">` + obejście dla Safari) po N kwiatach, raz; dźwięk z Web Audio (muzyka, świerszcze, ptaki,
  efekty), wyłączony domyślnie, ukryty bez Web Audio. Krótkie dotknięcie działa na puszczenie palca, przesunięcie = przewijanie.

## Zostawione budowniczemu

Dokładny kształt płatka i paleta (strojone na zrzutach), liczby z kolumn „start”, sposób wdrożenia
na GitHub Pages (Actions vs `dist/` — decyzja przy publikacji, za zgodą właściciela).
