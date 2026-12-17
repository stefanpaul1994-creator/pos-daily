# P•OS Daily — Personal Operating System

PWA personală pentru Paul: dashboard zilnic, vreme, trafic, calendar, sarcini, finanțe, garaj, familie, casă, Grădina cu Trandafiri, sănătate, obiective, countdown, note, asistent P•AI, Briefing, Vault, Memories, Projects.

Stack: React 19, TypeScript, Vite, Tailwind v4, Framer Motion, Lucide, Recharts, IndexedDB (`idb`), Firebase (opțional) și `vite-plugin-pwa` (Service Worker, offline).

## Instalare și rulare

Ai nevoie de Node.js 20+.

```bash
npm install
```

```bash
npm run dev
```

Se deschide la http://localhost:5173.

Build de producție (folderul `dist/`):

```bash
npm run build
```

Previzualizare build:

```bash
npm run preview
```

Verificare tipuri:

```bash
npm run typecheck
```

## Publicare (HTTPS obligatoriu pentru PWA)

Folderul `dist/` este static și merge pe Firebase Hosting, Netlify, Vercel, Cloudflare Pages etc. Exemplu cu Firebase Hosting:

```bash
npm i -g firebase-tools
```

```bash
firebase login
```

```bash
firebase init hosting
```

La inițializare alegi `dist` ca director public și răspunzi „Yes” la single-page app.

```bash
npm run build && firebase deploy --only hosting
```

### Instalare pe iPhone / iPad

1. Deschide adresa aplicației în Safari.
2. Apasă Partajează și apoi **Adaugă pe ecranul principal**.

Aplicația rulează pe tot ecranul, funcționează offline, iar notificările locale apar cât timp aplicația este deschisă. Pe iOS 16.4+ notificările funcționează doar pentru aplicația adăugată pe ecranul principal.

### Desktop

Chrome sau Edge: apasă iconița de instalare din bara de adrese.

## Primul start

Onboarding-ul cere nume, fotografie, locație, adresa de serviciu, program, ziua salariului, familie, mașină, obiective, widget-uri și temă. Toate câmpurile sensibile sunt opționale și pot fi modificate oricând din **Setări**.

Aplicația pornește **fără date inventate**: se precompletează doar București, Movilița, Paul, MatchIntel și Fumuri Fine. Numele membrilor familiei și datele de naștere se introduc la onboarding și nu sunt păstrate în cod. Coordonatele pentru Movilița, Ialomița se verifică automat la primul start prin geocodare.

**Mod Demo:** Setări → Date → Mod Demo. Folosește un spațiu de stocare separat, este marcat vizibil și nu atinge datele reale.

## Unde sunt datele

- Totul este stocat local, în IndexedDB, pe dispozitiv, cu salvare automată.
- **Backup:** Setări → Date → *Exportă backup JSON* (opțional cu fotografii). Restaurarea se face cu *Importă backup*.
- **CSV:** export din Finanțe, import în Sănătate.
- **Seiful (P•OS Vault)** este criptat local cu AES-256-GCM. Cheia derivă din parola ta (PBKDF2-SHA256, 310.000 iterații). Parola nu se salvează nicăieri, iar dacă o uiți, conținutul nu poate fi recuperat. Seiful se blochează automat după 5 minute.

## Integrări (toate opționale, marcate „Necesită configurare” până le activezi)

| Modul | Fără configurare | Cu configurare |
|---|---|---|
| Vreme | Open-Meteo, funcționează direct, fără cheie | — |
| Trafic | Distanță și durată estimată **fără trafic** (OSRM), butoane Waze, Google Maps, Apple Maps | Trafic live prin `server/traffic-proxy.mjs` (Google Routes sau TomTom) |
| Calendar | Calendar local + import `.ics` | Google Calendar (sincronizare viitoare) |
| P•AI | Răspunsuri locale din datele aplicației | Model extern prin `server/ai-proxy.mjs`, doar cu acord explicit și confirmare la fiecare trimitere |
| Sincronizare | Doar local | Firebase (Firestore + Google Sign-In) |
| Grădina cu Trandafiri | Modul business local + scurtătură către aplicație | Conexiune Firebase la aplicația existentă |
| Sănătate | Introducere manuală, import CSV | Apple Health: necesită aplicație nativă (`docs/NATIVE.md`) |
| Watch / Dynamic Island | Previzualizare + export snapshot | Necesită aplicație nativă (`docs/NATIVE.md`) |
| Casă inteligentă | Interfață de adaptor pregătită (`src/lib/smarthome.ts`) | Home Assistant, HomeKit, Tuya sau Shelly prin punte proprie |
| Fumuri Fine | — | Setări → Linkuri → URL |

### Regula cheilor API

Cheile secrete **nu** se pun niciodată în aplicație. Rulezi proxy-urile din `server/` pe un server al tău, unde cheia stă într-o variabilă de mediu, iar în aplicație completezi doar adresa endpoint-ului.

Trafic live:

```bash
GOOGLE_ROUTES_KEY=cheia_ta ALLOW_ORIGIN=https://domeniul-tau TOKEN=un-secret node server/traffic-proxy.mjs
```

Apoi completezi în Setări → Integrări → Endpoint trafic: `https://serverul-tau:8787/?token=un-secret`.

AI extern:

```bash
ANTHROPIC_API_KEY=cheia_ta ALLOW_ORIGIN=https://domeniul-tau TOKEN=un-secret node server/ai-proxy.mjs
```

Apoi completezi Endpoint AI: `https://serverul-tau:8788/?token=un-secret` și bifezi acordul.

### Sincronizare Firebase

1. În Firebase Console creezi un proiect sau îl folosești pe cel existent, apoi adaugi o aplicație Web și copiezi `firebaseConfig`.
2. Activezi **Authentication → Google** și **Firestore**.
3. Publici regulile din `firestore.rules`:
   ```bash
   firebase deploy --only firestore:rules
   ```
4. Adaugi domeniul aplicației la Authentication → Settings → Authorized domains.
5. În aplicație: Setări → Sincronizare → lipești configurația JSON → *Conectează-te cu Google* → *Sincronizează*.

Se sincronizează un singur document, `posdaily/{uid}`, cu regula last-write-wins după data modificării. Data ultimei sincronizări apare în Setări. Fotografiile și seiful **rămân doar local**.

## Family Hub (P•OS ↔ E•OS)

Spațiu comun între telefoanele lui Paul și al Elenei, în același proiect Firebase (Mai mult → Family Hub).

1. Pe ambele dispozitive: Firebase configurat (Setări → Sincronizare Firebase).
2. **O singură dată**, în consola Firebase → Firestore → Rules: adaugă blocul `match /families/{fid} { … }` din `firestore.rules` lângă regulile existente (nu publica fișierul întreg peste regulile Grădinii).
3. Paul: Family Hub → Creează familia → Trimite invitația (link sau QR, valabilă 7 zile).
4. Elena deschide linkul, se conectează cu propriul cont Google, verifică numele și contul, apoi Acceptă.
5. Fiecare alege în „Ce partajez”: Doar eu / Partenerul / Familia, Doar vizualizare sau Vizualizare și editare, dată de expirare opțională, cu previzualizare înainte de salvare.

Ce rămâne mereu privat: documentul personal `posdaily/{uid}` (notițe, sănătate, finanțe personale etc.) e citibil doar de proprietar. Elementele partajate stau în `families/{fid}/items` și se sincronizează în ambele sensuri; cele „Doar vizualizare” sunt refăcute automat dacă sunt modificate. Expirarea e aplicată de aplicații (elementul dispare la celălalt și e retras de proprietar); revocarea nu șterge copiile exportate deja.

## Structura codului

```
src/
  lib/         logică: tipuri, store, IndexedDB, date, vreme, insights, asistent, sync, vault, briefing, native
  components/  UI comun (Card, Ring, Sheet, FormSheet, QuickAdd, Logo, WeatherIcon)
  widgets/     carduri pentru dashboard + registry
  pages/       câte o pagină per modul (încărcare lazy)
server/        proxy-uri exemplu (cheile stau doar aici)
docs/          NATIVE.md: plan Watch / Dynamic Island / HealthKit
firestore.rules
```

## Notificări

Mementourile pentru evenimente, sarcini, facturi și expirări la mașină (pragurile din Setări, implicit 30/15/7/1 zile) sunt **locale**. Le primești cât timp aplicația este deschisă sau în fundal recent. Pentru notificări cu aplicația închisă vezi „Notificări push” mai jos.

### Notificări push (aplicația închisă)

Codul serverului e în `server/functions` (Firebase Cloud Functions, regiunea europe-west1). Cheile VAPID se generează automat pe server și nu ajung niciodată în aplicație.

1. Proiectul Firebase trebuie să fie pe planul **Blaze** (volumul acesta intră în nivelul gratuit).
2. În Firebase Console → Firestore → Rules **adaugi** blocul `pushq` din `firestore.rules` la regulile existente. Nu rula `firebase deploy --only firestore:rules` dacă proiectul e folosit și de alte aplicații: ar înlocui regulile lor.
3. De pe PC, din folderul proiectului:
   ```bash
   npm i -g firebase-tools
   firebase login
   cd server/functions && npm install && cd ../..
   firebase deploy --only functions --project ID_PROIECT
   ```
4. În aplicație: Setări → Notificări → „Cu aplicația închisă” → Activează (pe fiecare dispozitiv), apoi „Trimite un test”. Pe iPhone, P•OS trebuie să fie instalat pe ecranul principal (iOS 16.4+).
