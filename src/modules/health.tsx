import {
  Utensils, ScanBarcode, Scale as ScaleI, FlaskConical, Pill as PillI, FolderHeart, HeartPulse, Activity, Smile, Repeat, Baby, Siren, Beaker, Moon,
} from 'lucide-react';
import type { ColDef, Ctx } from './defs';
import type { AppState, Rec } from '../lib/types';
import { addDays, daysUntil, fmtDate, today } from '../lib/date';
import { money } from '../lib/format';
import { uid } from '../lib/db';

const N = (x: any) => (Number.isFinite(Number(x)) ? Number(x) : 0);
const O = (...v: string[]) => v.map((x) => ({ value: x, label: x || '—' }));
const J = (...p: (string | false | undefined | null | 0)[]) => p.filter(Boolean).join(' · ');
const D = (d?: string) => (d ? fmtDate(d, { year: true }) : '');
const PERSONS = O('Paul', 'Elena', 'Lucas');
const due = (d?: string) => { if (!d) return undefined; const x = daysUntil(d); return { t: x < 0 ? `${-x} z în urmă` : x === 0 ? 'azi' : `${x} z`, c: x < 0 ? '#8E8E93' : x <= 3 ? '#FF6B00' : '#64D2FF' }; };
const desc = (k: string) => (a: Rec, b: Rec) => String(b[k] || '').localeCompare(String(a[k] || ''));
const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const NUTR: [string, string, string][] = [['kcal', 'Energie', 'kcal'], ['protein', 'Proteine', 'g'], ['carbs', 'Carbohidrați', 'g'], ['sugar', 'Zaharuri', 'g'], ['addedSugar', 'Zahăr adăugat (dacă e declarat)', 'g'], ['fat', 'Grăsimi', 'g'], ['satFat', 'Grăsimi saturate', 'g'], ['fiber', 'Fibre', 'g'], ['salt', 'Sare', 'g']];

/** Totaluri nutriționale pe o zi (doar intrările cu valori). Sarea se ia din „sare” sau, dacă lipsește, din sodiu × 2,5 — niciodată ambele. */
export function dayNutrition(s: AppState, date: string, person = 'Paul') {
  const rows = ((s.col?.food || []) as Rec[]).filter((r) => r.date === date && (r.person || 'Paul') === person);
  const t: Record<string, number> = {}; const known: Record<string, number> = {};
  for (const r of rows) for (const [k] of NUTR) {
    let v = r[k]; if (k === 'salt' && (v === undefined || v === '') && r.sodium !== undefined && r.sodium !== '') v = N(r.sodium) * 2.5;
    if (v !== undefined && v !== '') { t[k] = (t[k] || 0) + N(v); known[k] = (known[k] || 0) + 1; }
  }
  const meals = new Set(rows.map((r) => r.meal));
  return { rows, t, known, meals, estimated: rows.filter((r) => r.source === 'estimat').length };
}
export const NUTR_FIELDS = NUTR;

const nutrFields = (suffix = '') => NUTR.map(([k, l, u]) => ({ k, label: `${l} (${u}${suffix})`, type: 'number' as const }));

export const HEALTH_COLS: ColDef[] = [
  {
    key: 'food', title: 'Jurnal alimentar', sub: 'Mese, gustări, băuturi — porții confirmate, estimări marcate', icon: Utensils, color: '#30D158', group: 'Sănătate & alimentație', sec: '105 · 106 · 113 · 124',
    fields: () => [
      { k: 'date', label: 'Data', type: 'date', required: true },
      { k: 'time', label: 'Ora', type: 'time' },
      { k: 'person', label: 'Jurnalul lui', type: 'select', options: PERSONS },
      { k: 'meal', label: 'Masa', type: 'select', options: O('mic dejun', 'prânz', 'cină', 'gustare', 'băutură', 'altele') },
      { k: 'title', label: 'Aliment / preparat', type: 'text', required: true, placeholder: 'ex. 2 ouă fierte' },
      { k: 'grams', label: 'Cantitate (g sau ml)', type: 'number' },
      { k: 'source', label: 'Sursa valorilor', type: 'select', options: O('cântărit', 'etichetă', 'rețetă', 'estimat', 'restaurant', 'introdus') },
      { k: 'cat', label: 'Grupă', type: 'select', options: O('', 'legume', 'fructe', 'cereale', 'lactate', 'carne/pește', 'ouă', 'dulciuri', 'băutură îndulcită', 'altele') },
      ...nutrFields(),
      { k: 'sodium', label: 'Sodiu (g) — doar dacă sarea lipsește', type: 'number' },
      { k: 'cost', label: 'Cost (lei)', type: 'number' },
      { k: 'place', label: 'Unde', type: 'select', options: O('acasă', 'restaurant', 'comandă', 'la birou') },
      { k: 'photo', label: 'Fotografie', type: 'image' },
      { k: 'notes', label: 'Note', type: 'textarea' },
    ],
    init: () => ({ date: today(), person: 'Paul', meal: 'prânz', source: 'introdus', place: 'acasă' }),
    name: (r) => r.title,
    line: (r) => J(D(r.date), r.time, r.meal, r.person !== 'Paul' && r.person, r.grams && `${r.grams} g`, r.kcal !== undefined && r.kcal !== '' && `${Math.round(N(r.kcal))} kcal`, r.protein && `P ${r.protein} g`),
    badge: (r) => (r.source === 'estimat' ? { t: 'estimat', c: '#FFD60A' } : r.source === 'restaurant' ? { t: 'restaurant', c: '#BF5AF2' } : undefined),
    sort: (a, b) => String(b.date + (b.time || '')).localeCompare(String(a.date + (a.time || ''))),
    top: (c) => {
      const d = dayNutrition(c.s, today());
      const miss = ['mic dejun', 'prânz', 'cină'].filter((m) => !d.meals.has(m));
      return (
        <div className="text-[13px] space-y-1">
          <div className="font-semibold">Azi (Paul): {d.rows.length} intrări{d.estimated ? ` · ${d.estimated} estimate` : ''}</div>
          <div className="flex flex-wrap gap-x-4 gap-y-0.5">{NUTR.filter(([k]) => d.known[k]).map(([k, l, u]) => <span key={k}>{l}: <b className="num">{Math.round(d.t[k] * 10) / 10}</b> {u}</span>)}</div>
          {miss.length > 0 && d.rows.length > 0 && <div className="text-mute">Nu ai notat: {miss.join(', ')} — vrei să le adaugi?</div>}
          <div className="flex gap-2 pt-1">
            <button className="h-8 px-3 rounded-xl bg-card2 border border-line" onClick={() => c.edit({ date: today(), person: 'Paul', meal: 'prânz', source: 'introdus', place: 'acasă' })}>+ Masă</button>
            <button className="h-8 px-3 rounded-xl bg-card2 border border-line" onClick={() => { location.hash = '#h/meal'; }}>Constructor de mese</button>
            <button className="h-8 px-3 rounded-xl bg-card2 border border-line" onClick={() => { location.hash = '#h/scanner'; }}>Scanează</button>
          </div>
        </div>
      );
    },
    acts: (r, c) => [{ label: 'Repetă azi', run: () => { c.update((d) => { const { id, createdAt, ...rest } = r; void id; void createdAt; (d.col.food = d.col.food || []).push({ ...rest, id: uid(), createdAt: new Date().toISOString(), date: today() }); }); c.toast('Adăugat în jurnalul de azi'); } }],
  },
  {
    key: 'products', title: 'Produse scanate', sub: 'Valori la 100 g, ingrediente, alergeni, preț — comparare', icon: ScanBarcode, color: '#FF9F0A', group: 'Sănătate & alimentație', sec: '102 · 103 · 104 · 122',
    fields: () => [
      { k: 'title', label: 'Produs', type: 'text', required: true },
      { k: 'brand', label: 'Marcă', type: 'text' },
      { k: 'barcode', label: 'Cod de bare', type: 'text' },
      { k: 'category', label: 'Categorie', type: 'text', placeholder: 'ex. biscuiți, iaurt' },
      { k: 'unit', label: 'Valorile sunt pentru', type: 'select', options: O('100 g', '100 ml') },
      { k: 'pack', label: 'Ambalaj (g sau ml)', type: 'number' },
      { k: 'portion', label: 'Porția obișnuită (g sau ml)', type: 'number' },
      ...nutrFields(' / 100'),
      { k: 'price', label: 'Preț ambalaj (lei)', type: 'number' },
      { k: 'priceDate', label: 'Data prețului', type: 'date' },
      { k: 'store', label: 'Magazin', type: 'text' },
      { k: 'ingredients', label: 'Ingrediente (text de pe etichetă)', type: 'textarea' },
      { k: 'allergens', label: 'Alergeni declarați / urme', type: 'textarea' },
      { k: 'source', label: 'Sursa datelor', type: 'select', options: O('etichetă', 'Open Food Facts', 'AI (de verificat)', 'introdus') },
      { k: 'favorite', label: 'Favorit', type: 'toggle' },
      { k: 'photo', label: 'Fotografie etichetă', type: 'image' },
    ],
    init: () => ({ unit: '100 g', source: 'etichetă', priceDate: today() }),
    name: (r) => `${r.title}${r.brand ? ` · ${r.brand}` : ''}`,
    line: (r, c) => J(r.category, r.kcal !== undefined && r.kcal !== '' && `${r.kcal} kcal/${r.unit || '100 g'}`, r.protein && `P ${r.protein}`, r.sugar && `Z ${r.sugar}`, r.price && r.pack && `${money(N(r.price) / N(r.pack) * 100, c.P)}/100`),
    badge: (r) => (r.favorite ? { t: '★ favorit', c: '#FFD60A' } : r.source === 'AI (de verificat)' ? { t: 'de verificat', c: '#FF6B00' } : undefined),
    sort: (a, b) => String(a.category || '').localeCompare(String(b.category || '')) || String(a.title).localeCompare(String(b.title)),
    acts: (r, c) => [
      { label: 'Calculează porția', tone: 'primary', run: () => { location.hash = `#h/scanner/${r.id}`; } },
      { label: 'Pe lista de cumpărături', run: () => { c.update((d) => { d.shopping.push({ id: uid(), title: r.title, done: false, addedAt: new Date().toISOString(), store: r.store }); }); c.toast('Adăugat pe listă'); } },
    ],
  },
  {
    key: 'weight', title: 'Greutate & măsurători', sub: 'Medii pe 7/30 zile, circumferințe, fotografii private', icon: ScaleI, color: '#64D2FF', group: 'Sănătate & alimentație', sec: '107 · 135',
    fields: () => [
      { k: 'date', label: 'Data', type: 'date', required: true },
      { k: 'person', label: 'Persoana', type: 'select', options: O('Paul', 'Elena') },
      { k: 'weight', label: 'Greutate (kg)', type: 'number' },
      { k: 'waist', label: 'Abdomen (cm)', type: 'number' },
      { k: 'chest', label: 'Piept (cm)', type: 'number' },
      { k: 'arm', label: 'Braț (cm)', type: 'number' },
      { k: 'thigh', label: 'Coapsă (cm)', type: 'number' },
      { k: 'bodyFat', label: 'Grăsime corporală estimată (%)', type: 'number', hint: 'Doar dacă cântarul o oferă — este o estimare' },
      { k: 'photo', label: 'Fotografie (privată, nu apare în albume)', type: 'image' },
      { k: 'source', label: 'Sursa', type: 'select', options: O('cântar', 'manual', 'Apple Health') },
    ],
    init: () => ({ date: today(), person: 'Paul', source: 'cântar' }),
    name: (r) => `${r.weight ? `${r.weight} kg` : 'Măsurători'}${r.person && r.person !== 'Paul' ? ` · ${r.person}` : ''}`,
    line: (r) => J(D(r.date), r.waist && `abdomen ${r.waist} cm`, r.chest && `piept ${r.chest}`, r.bodyFat && `~${r.bodyFat}% grăsime (estimare)`),
    sort: desc('date'),
    top: (c) => {
      const rs = c.rows.filter((r) => (r.person || 'Paul') === 'Paul' && N(r.weight) > 0);
      if (!rs.length) return null;
      const w = (from: number, to = 0) => avg(rs.filter((r) => r.date > addDays(today(), -from) && r.date <= addDays(today(), -to)).map((r) => N(r.weight)));
      const a7 = w(7), a30 = w(30), now4 = w(7), prev4 = w(35, 28);
      const n30 = new Set(rs.filter((r) => r.date > addDays(today(), -30)).map((r) => r.date)).size;
      return (
        <div className="text-[13.5px] space-y-1">
          <div>Media 7 zile: <b className="num">{a7 ? a7.toFixed(1) : '—'} kg</b> · media 30 zile: <b className="num">{a30 ? a30.toFixed(1) : '—'} kg</b> <span className="text-mute">({n30} zile măsurate)</span></div>
          {now4 && prev4 && Math.abs(now4 - prev4) >= 1 && <div className="text-mute">Media greutății s-a {now4 > prev4 ? 'mărit' : 'redus'} cu {Math.abs(now4 - prev4).toFixed(1)} kg în patru săptămâni.</div>}
          <TrendSpark vals={rs.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(-60).map((r) => N(r.weight))} />
        </div>
      );
    },
  },
  {
    key: 'sleep', title: 'Somn', sub: 'Culcare, trezire, treziri nocturne, regularitate', icon: Moon, color: '#BF5AF2', group: 'Sănătate & alimentație', sec: '115',
    fields: () => [
      { k: 'date', label: 'Noaptea spre ziua de', type: 'date', required: true },
      { k: 'bed', label: 'Ora de culcare', type: 'time', required: true },
      { k: 'wake', label: 'Ora de trezire', type: 'time', required: true },
      { k: 'wakeups', label: 'Treziri nocturne', type: 'number' },
      { k: 'quality', label: 'Cum ai dormit', type: 'select', options: O('', 'foarte bine', 'bine', 'mediu', 'prost') },
      { k: 'incomplete', label: 'Date incomplete (n-ai purtat ceasul)', type: 'toggle' },
      { k: 'source', label: 'Sursa', type: 'select', options: O('manual', 'Apple Watch', 'Apple Health') },
    ],
    init: () => ({ date: today(), bed: '23:00', wake: '07:00', source: 'manual' }),
    name: (r) => `${sleepH(r).toFixed(1)} h · ${r.bed}–${r.wake}`,
    line: (r) => J(D(r.date), r.quality, r.wakeups && `${r.wakeups} treziri`, r.source),
    badge: (r) => (r.incomplete ? { t: 'incomplet', c: '#FFD60A' } : undefined),
    sort: desc('date'),
    beforeSave: (r) => r,
    top: (c) => {
      const wk = (o: number) => c.rows.filter((r) => !r.incomplete && r.date > addDays(today(), -7 - o) && r.date <= addDays(today(), -o));
      const a = avg(wk(0).map(sleepH)), b = avg(wk(7).map(sleepH));
      const beds = wk(0).map((r) => { const [h, m] = String(r.bed).split(':').map(Number); return ((h < 12 ? h + 24 : h) * 60 + m); });
      const spread = beds.length > 1 ? Math.max(...beds) - Math.min(...beds) : null;
      return a ? <div className="text-[13.5px]">Săptămâna asta: <b className="num">{a.toFixed(1)} h</b>/noapte{b ? ` (precedenta ${b.toFixed(1)} h)` : ''}{spread != null ? ` · ora de culcare variază cu ${Math.round(spread)} min` : ''}</div> : null;
    },
  },
  {
    key: 'drinks', title: 'Hidratare & cofeină', sub: 'Apă, cafea, ceai — volume rapide, cofeină în mg', icon: Activity, color: '#0A84FF', group: 'Sănătate & alimentație', sec: '114 · 128',
    fields: () => [
      { k: 'date', label: 'Data', type: 'date', required: true },
      { k: 'time', label: 'Ora', type: 'time' },
      { k: 'kind', label: 'Băutura', type: 'select', options: O('apă', 'espresso', 'cappuccino', 'cafea la filtru', 'ceai', 'energizant', 'suc', 'altele') },
      { k: 'ml', label: 'Volum (ml)', type: 'number', required: true },
      { k: 'caffeine', label: 'Cofeină (mg, aproximativ)', type: 'number' },
    ],
    init: () => ({ date: today(), kind: 'apă', ml: 250 }),
    name: (r) => `${r.kind} · ${r.ml} ml`,
    line: (r) => J(D(r.date), r.time, N(r.caffeine) > 0 && `~${r.caffeine} mg cofeină`),
    sort: (a, b) => String(b.date + (b.time || '')).localeCompare(String(a.date + (a.time || ''))),
    top: (c) => <div className="text-[13px]">Pentru butoane rapide (200 / 250 / 330 / 500 / 750 ml) deschide <button className="underline text-[var(--accent)]" onClick={() => { location.hash = '#h/water'; }}>Hidratare rapidă</button>.</div>,
  },
  {
    key: 'labs', title: 'Evoluția analizelor', sub: 'Valori, unități, intervale de referință, export pentru medic', icon: FlaskConical, color: '#FF375F', group: 'Sănătate & alimentație', sec: '118',
    fields: () => [
      { k: 'title', label: 'Analiza', type: 'text', required: true, placeholder: 'ex. Colesterol total' },
      { k: 'date', label: 'Data', type: 'date', required: true },
      { k: 'value', label: 'Valoare', type: 'number', required: true },
      { k: 'unit', label: 'Unitate', type: 'text', placeholder: 'mg/dl' },
      { k: 'low', label: 'Interval laborator — minim', type: 'number' },
      { k: 'high', label: 'Interval laborator — maxim', type: 'number' },
      { k: 'lab', label: 'Laborator / metodă', type: 'text' },
      { k: 'person', label: 'Persoana', type: 'select', options: PERSONS },
      { k: 'verified', label: 'Verificat cu buletinul original', type: 'toggle' },
      { k: 'photo', label: 'Buletin (fotografie)', type: 'image' },
    ],
    init: () => ({ date: today(), person: 'Paul' }),
    name: (r) => `${r.title}: ${r.value} ${r.unit || ''}`,
    line: (r, c) => {
      const prev = c.rows.filter((x) => x.title?.toLowerCase() === r.title?.toLowerCase() && (x.person || 'Paul') === (r.person || 'Paul') && x.date < r.date).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
      const unitChange = prev && String(prev.unit || '') !== String(r.unit || '');
      return J(D(r.date), prev && (unitChange ? `unitate schimbată (${prev.unit} → ${r.unit}) — nu se compară` : `${prev.value} → ${r.value} ${N(r.value) > N(prev.value) ? '↑' : N(r.value) < N(prev.value) ? '↓' : '='}`), (r.low !== undefined && r.low !== '') || (r.high !== undefined && r.high !== '') ? `interval ${r.low ?? ''}–${r.high ?? ''}` : '', r.person !== 'Paul' && r.person);
    },
    badge: (r) => (!r.verified ? { t: 'de verificat', c: '#FFD60A' } : (r.high !== undefined && r.high !== '' && N(r.value) > N(r.high)) || (r.low !== undefined && r.low !== '' && N(r.value) < N(r.low)) ? { t: 'în afara intervalului', c: '#FF6B00' } : undefined),
    sort: (a, b) => String(a.title).localeCompare(String(b.title)) || String(b.date).localeCompare(String(a.date)),
  },
  {
    key: 'meds', title: 'Medicamente & suplimente', sub: 'Programul medicului, confirmări, stoc, rețete', icon: PillI, color: '#30D158', group: 'Sănătate & alimentație', sec: '119',
    fields: () => [
      { k: 'title', label: 'Medicament / supliment', type: 'text', required: true },
      { k: 'person', label: 'Pentru', type: 'select', options: PERSONS },
      { k: 'dose', label: 'Doza indicată de medic (text exact)', type: 'text' },
      { k: 'times', label: 'Ore de administrare', type: 'text', placeholder: '08:00, 20:00' },
      { k: 'stock', label: 'Stoc (doze)', type: 'number' },
      { k: 'expiry', label: 'Expiră la', type: 'date' },
      { k: 'renew', label: 'Reînnoire rețetă', type: 'date' },
      { k: 'until', label: 'Tratament până la', type: 'date' },
      { k: 'notes', label: 'Note', type: 'textarea' },
    ],
    init: () => ({ person: 'Paul' }),
    name: (r) => `${r.title}${r.person && r.person !== 'Paul' ? ` · ${r.person}` : ''}`,
    line: (r) => { const t = ((r.log || []) as string[]).filter((x) => x.startsWith(today())); return J(r.dose, r.times, r.stock !== undefined && r.stock !== '' && `stoc ${r.stock}`, t.length ? `confirmat azi ${t.map((x) => x.slice(11, 16)).join(', ')}` : 'neconfirmat azi'); },
    badge: (r) => (r.renew && daysUntil(r.renew) <= 7 ? { t: 'reînnoire rețetă', c: '#FF6B00' } : r.stock !== undefined && r.stock !== '' && N(r.stock) <= 5 ? { t: 'stoc mic', c: '#FF6B00' } : r.expiry ? due(r.expiry) : undefined),
    done: (r) => !!r.until && r.until < today(),
    acts: (r, c) => [{ label: 'Administrat acum', tone: 'primary', run: () => { const ts = new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Bucharest' }).replace(' ', 'T'); c.patch(r.id, { log: [...(r.log || []), ts].slice(-200), stock: r.stock !== undefined && r.stock !== '' ? Math.max(0, N(r.stock) - 1) : r.stock }); c.toast('Confirmare salvată'); } }],
  },
  {
    key: 'medical', title: 'Dosar & calendar medical', sub: 'Consultații, analize, scrisori, rețete, vaccinuri, programări', icon: FolderHeart, color: '#FF375F', group: 'Sănătate & alimentație', sec: '117 · 140',
    fields: () => [
      { k: 'title', label: 'Titlu', type: 'text', required: true },
      { k: 'kind', label: 'Tip', type: 'select', options: O('programare', 'consultație', 'analiză', 'investigație', 'stomatologie', 'oftalmologie', 'vaccin', 'rețetă', 'scrisoare medicală', 'alergie', 'altele') },
      { k: 'person', label: 'Persoana', type: 'select', options: PERSONS },
      { k: 'date', label: 'Data', type: 'date', required: true },
      { k: 'time', label: 'Ora', type: 'time' },
      { k: 'doctor', label: 'Medic / clinică', type: 'text' },
      { k: 'shareFamily', label: 'Vizibil în calendarul familiei (altfel apare doar „Ocupat”)', type: 'toggle' },
      { k: 'photo', label: 'Document (fotografie)', type: 'image' },
      { k: 'notes', label: 'Note', type: 'textarea' },
    ],
    init: () => ({ date: today(), kind: 'programare', person: 'Paul' }),
    name: (r) => r.title,
    line: (r) => J(D(r.date), r.time, r.kind, r.doctor, r.person !== 'Paul' && r.person, r.eventId && 'în calendar'),
    badge: (r) => (r.date >= today() ? due(r.date) : undefined),
    sort: desc('date'),
    acts: (r, c) => r.eventId || r.date < today() ? [] : [{ label: 'Adaugă în calendar', tone: 'primary', run: () => {
      const id = uid();
      c.update((d) => { d.events.push({ id, title: r.shareFamily ? r.title : 'Ocupat', date: r.date, start: r.time, allDay: !r.time, cat: 'personal', recurrence: 'none', reminder: r.time ? 60 : null, source: 'local', notes: r.shareFamily ? r.doctor : 'Programare privată' } as any); const x = (d.col.medical || []).find((y) => y.id === r.id); if (x) x.eventId = id; });
      c.toast('Adăugat în calendar');
    } }],
  },
  {
    key: 'bp', title: 'Tensiune arterială', sub: 'Sistolică, diastolică, puls — medii și export', icon: HeartPulse, color: '#FF453A', group: 'Sănătate & alimentație', sec: '132',
    fields: () => [
      { k: 'date', label: 'Data', type: 'date', required: true },
      { k: 'time', label: 'Ora', type: 'time' },
      { k: 'sys', label: 'Sistolică (mmHg)', type: 'number', required: true },
      { k: 'dia', label: 'Diastolică (mmHg)', type: 'number', required: true },
      { k: 'pulse', label: 'Puls (bpm)', type: 'number' },
      { k: 'notes', label: 'Observații', type: 'text' },
    ],
    init: () => ({ date: today(), time: new Date().toTimeString().slice(0, 5) }),
    name: (r) => `${r.sys}/${r.dia} mmHg${r.pulse ? ` · ${r.pulse} bpm` : ''}`,
    line: (r) => J(D(r.date), r.time, r.notes),
    sort: (a, b) => String(b.date + (b.time || '')).localeCompare(String(a.date + (a.time || ''))),
    top: (c) => {
      const per = (days: number) => c.rows.filter((r) => r.date > addDays(today(), -days));
      const A = (rs: Rec[]) => (rs.length ? `${Math.round(avg(rs.map((r) => N(r.sys)))!)}/${Math.round(avg(rs.map((r) => N(r.dia)))!)} (${rs.length} măsurători)` : '—');
      return <div className="text-[13.5px]">Media 7 zile: <b className="num">{A(per(7))}</b> · 30 zile: <b className="num">{A(per(30))}</b></div>;
    },
  },
  {
    key: 'symptoms', title: 'Jurnal de simptome', sub: 'Dureri, amețeli, digestiv — debut, durată, intensitate', icon: Siren, color: '#FF9F0A', group: 'Sănătate & alimentație', sec: '133 · 134',
    fields: () => [
      { k: 'title', label: 'Simptom', type: 'text', required: true, placeholder: 'ex. durere de cap, vertij, balonare' },
      { k: 'digestive', label: 'Simptom digestiv (modul privat)', type: 'toggle' },
      { k: 'date', label: 'Data debutului', type: 'date', required: true },
      { k: 'time', label: 'Ora', type: 'time' },
      { k: 'minutes', label: 'Durată (minute)', type: 'number' },
      { k: 'intensity', label: 'Intensitate (1–10)', type: 'number' },
      { k: 'activity', label: 'Ce făceai', type: 'text' },
      { k: 'foods', label: 'Alimente anterioare', type: 'text' },
      { k: 'meds', label: 'Medicamente luate', type: 'text' },
      { k: 'notes', label: 'Observații', type: 'textarea' },
    ],
    init: () => ({ date: today(), time: new Date().toTimeString().slice(0, 5) }),
    name: (r) => r.title,
    line: (r) => J(D(r.date), r.time, r.minutes && `${r.minutes} min`, r.intensity && `intensitate ${r.intensity}/10`, r.activity),
    badge: (r) => (r.digestive ? { t: 'digestiv', c: '#8E8E93' } : undefined),
    sort: (a, b) => String(b.date + (b.time || '')).localeCompare(String(a.date + (a.time || ''))),
  },
  {
    key: 'mood', title: 'Stare & energie', sub: 'Selecție rapidă, alături de somn și activitate', icon: Smile, color: '#FFD60A', group: 'Sănătate & alimentație', sec: '130 · 131',
    fields: () => [
      { k: 'date', label: 'Data', type: 'date', required: true },
      { k: 'mood', label: 'Starea', type: 'select', options: O('energie', 'relaxare', 'bucurie', 'oboseală', 'stres', 'iritabilitate', 'anxietate', 'lipsă de energie') },
      { k: 'energy', label: 'Energie (1–5)', type: 'number' },
      { k: 'note', label: 'Explicație scurtă', type: 'text' },
    ],
    init: () => ({ date: today(), mood: 'energie', energy: 3 }),
    name: (r) => `${r.mood}${r.energy ? ` · energie ${r.energy}/5` : ''}`,
    line: (r, c) => { const sl = ((c.s.col.sleep || []) as Rec[]).find((x) => x.date === r.date); const h = c.s.health.find((x) => x.date === r.date); return J(D(r.date), r.note, sl && `somn ${sleepH(sl).toFixed(1)} h`, h?.steps && `${h.steps} pași`); },
    sort: desc('date'),
  },
  {
    key: 'habits', title: 'Obiceiuri personale', sub: 'Cafea, alcool, narghilea, ecrane, comenzi — frecvență și cost', icon: Repeat, color: '#BF5AF2', group: 'Sănătate & alimentație', sec: '129',
    fields: () => [
      { k: 'habit', label: 'Obicei', type: 'select', options: O('cafea', 'alcool', 'fumat', 'narghilea', 'băuturi răcoritoare', 'comenzi mâncare', 'restaurant', 'timp ecrane', 'activitate fizică') },
      { k: 'date', label: 'Data', type: 'date', required: true },
      { k: 'qty', label: 'Cantitate / minute', type: 'number' },
      { k: 'cost', label: 'Cost (lei)', type: 'number' },
      { k: 'note', label: 'Notă', type: 'text' },
    ],
    init: () => ({ date: today(), habit: 'cafea', qty: 1 }),
    name: (r) => `${r.habit}${r.qty ? ` · ${r.qty}` : ''}`,
    line: (r, c) => J(D(r.date), r.cost && money(N(r.cost), c.P), r.note),
    sort: desc('date'),
    top: (c) => {
      const goals = (c.s.settings.ext?.habitGoals || {}) as Record<string, number>;
      const hs = [...new Set(c.rows.map((r) => r.habit))];
      if (!hs.length) return null;
      return (
        <div className="text-[13px] space-y-1">
          {hs.map((h) => {
            const w = c.rows.filter((r) => r.habit === h && r.date > addDays(today(), -7));
            const m = c.rows.filter((r) => r.habit === h && r.date.slice(0, 7) === today().slice(0, 7));
            const q = w.reduce((a, r) => a + (N(r.qty) || 1), 0);
            return (
              <div key={h} className="flex justify-between gap-2">
                <span>{h}: <b className="num">{q}</b>/săpt.{goals[h] ? ` (obiectiv ${goals[h]})` : ''} · luna {money(m.reduce((a, r) => a + N(r.cost), 0), c.P)}</span>
                <button className="text-[var(--accent)] text-[12px]" onClick={() => { const v = prompt(`Obiectiv săptămânal pentru ${h} (gol = fără)`, String(goals[h] ?? '')); if (v == null) return; c.update((d) => { d.settings.ext = { ...(d.settings.ext || {}), habitGoals: { ...goals, [h]: Number(v) || undefined } }; }); }}>obiectiv</button>
              </div>
            );
          })}
        </div>
      );
    },
  },
  {
    key: 'growth', title: 'Lucas · creștere și sănătate', sub: 'Înălțime, greutate, vaccinuri, alergii, consultații pediatrice', icon: Baby, color: '#64D2FF', group: 'Sănătate & alimentație', sec: '143 · 144',
    fields: () => [
      { k: 'date', label: 'Data', type: 'date', required: true },
      { k: 'kind', label: 'Tip', type: 'select', options: O('măsurare', 'vaccin', 'consultație pediatrică', 'episod de boală', 'alergie', 'etapă de dezvoltare', 'somn', 'masă') },
      { k: 'title', label: 'Descriere', type: 'text', required: true },
      { k: 'height', label: 'Înălțime (cm)', type: 'number' },
      { k: 'weight', label: 'Greutate (kg)', type: 'number' },
      { k: 'notes', label: 'Note', type: 'textarea' },
      { k: 'photo', label: 'Document', type: 'image' },
    ],
    init: () => ({ date: today(), kind: 'măsurare', title: 'Măsurare' }),
    name: (r) => r.title,
    line: (r) => J(D(r.date), r.kind, r.height && `${r.height} cm`, r.weight && `${r.weight} kg`),
    sort: desc('date'),
    empty: 'Pentru Lucas se urmăresc creșterea, vaccinurile, alergiile și consultațiile — fără obiective de slăbire sau scoruri alimentare.',
    top: (c) => {
      const al = (c.s.settings.ext?.lucasAllergens || []) as string[];
      return (
        <div className="text-[13px] flex items-center justify-between gap-2">
          <span>Alergeni configurați pentru scanner: <b>{al.length ? al.join(', ') : 'niciunul'}</b></span>
          <button className="h-8 px-3 rounded-xl bg-card2 border border-line shrink-0" onClick={() => { const v = prompt('Alergenii lui Lucas, conform indicațiilor medicale (separați prin virgulă)', al.join(', ')); if (v == null) return; c.update((d) => { d.settings.ext = { ...(d.settings.ext || {}), lucasAllergens: v.split(',').map((x) => x.trim()).filter(Boolean) }; }); }}>Editează</button>
        </div>
      );
    },
  },
  {
    key: 'emergency', title: 'Fișă de urgență', sub: 'Contacte, alergii, afecțiuni, medicamente, grupa sanguină', icon: Siren, color: '#FF453A', group: 'Sănătate & alimentație', sec: '142',
    fields: () => [
      { k: 'title', label: 'Nume', type: 'text', required: true },
      { k: 'birth', label: 'Data nașterii', type: 'date' },
      { k: 'contacts', label: 'Contacte de urgență', type: 'textarea' },
      { k: 'allergies', label: 'Alergii', type: 'textarea' },
      { k: 'conditions', label: 'Afecțiuni diagnosticate', type: 'textarea' },
      { k: 'meds', label: 'Medicamente', type: 'textarea' },
      { k: 'blood', label: 'Grupa sanguină (confirmată)', type: 'text' },
      { k: 'other', label: 'Alte informații importante', type: 'textarea' },
      { k: 'checked', label: 'Ultima verificare', type: 'date' },
    ],
    init: () => ({ checked: today() }),
    name: (r) => r.title,
    line: (r) => J(r.blood && `grupa ${r.blood}`, r.checked && `verificat ${D(r.checked)}`),
    acts: (r) => [{ label: 'Previzualizare / printează', run: () => {
      const w = window.open('', '_blank'); if (!w) return; const e = (t: string) => String(t || '—').replace(/</g, '&lt;').replace(/\n/g, '<br>');
      w.document.write(`<!doctype html><meta charset="utf-8"><title>Fișă de urgență</title><style>body{font-family:system-ui;max-width:600px;margin:24px auto}h1{color:#c00}dt{font-weight:700;margin-top:10px}</style><h1>Fișă de urgență</h1><dl><dt>Nume</dt><dd>${e(r.title)}</dd><dt>Data nașterii</dt><dd>${e(r.birth)}</dd><dt>Contacte</dt><dd>${e(r.contacts)}</dd><dt>Alergii</dt><dd>${e(r.allergies)}</dd><dt>Afecțiuni</dt><dd>${e(r.conditions)}</dd><dt>Medicamente</dt><dd>${e(r.meds)}</dd><dt>Grupa sanguină</dt><dd>${e(r.blood)}</dd><dt>Altele</dt><dd>${e(r.other)}</dd></dl><p><small>Verificat: ${e(r.checked)}</small></p><script>setTimeout(()=>print(),300)</script>`); w.document.close();
    } }],
  },
  {
    key: 'experiments', title: 'Experimente personale', sub: 'Compară două perioade pentru o întrebare aleasă', icon: Beaker, color: '#0A84FF', group: 'Sănătate & alimentație', sec: '147',
    fields: () => [
      { k: 'title', label: 'Întrebarea', type: 'text', required: true, placeholder: 'ex. Dorm mai bine fără cafea seara?' },
      { k: 'metric', label: 'Ce compar', type: 'select', options: [{ value: 'sleep', label: 'Somn (ore)' }, { value: 'steps', label: 'Pași' }, { value: 'weight', label: 'Greutate' }, { value: 'energy', label: 'Energie (1–5)' }, { value: 'food', label: 'Cost mâncare (lei/zi)' }] },
      { k: 'aFrom', label: 'Perioada A — de la', type: 'date', required: true },
      { k: 'aTo', label: 'Perioada A — până la', type: 'date', required: true },
      { k: 'bFrom', label: 'Perioada B — de la', type: 'date', required: true },
      { k: 'bTo', label: 'Perioada B — până la', type: 'date', required: true },
      { k: 'notes', label: 'Alte schimbări de rutină în perioade', type: 'textarea' },
    ],
    init: () => ({ metric: 'sleep' }),
    name: (r) => r.title,
    line: (r, c) => { const a = metricAvg(c.s, r.metric, r.aFrom, r.aTo), b = metricAvg(c.s, r.metric, r.bFrom, r.bTo); return J(`A: ${a.v == null ? '—' : a.v.toFixed(1)} (${a.n} zile cu date)`, `B: ${b.v == null ? '—' : b.v.toFixed(1)} (${b.n} zile)`, 'diferența nu demonstrează o cauză'); },
  },
];

export function sleepH(r: Rec) {
  const m = (t: string) => { const [h, mm] = String(t || '0:0').split(':').map(Number); return h * 60 + (mm || 0); };
  let d = m(r.wake) - m(r.bed); if (d <= 0) d += 1440; return d / 60;
}
export function metricAvg(s: AppState, metric: string, from?: string, to?: string) {
  if (!from || !to) return { v: null as number | null, n: 0 };
  const inR = (d: string) => d >= from && d <= to;
  let vals: number[] = [];
  if (metric === 'sleep') { vals = ((s.col.sleep || []) as Rec[]).filter((r) => inR(r.date) && !r.incomplete).map(sleepH); if (!vals.length) vals = s.health.filter((h) => inR(h.date) && h.sleep).map((h) => h.sleep!); }
  if (metric === 'steps') vals = s.health.filter((h) => inR(h.date) && h.steps).map((h) => h.steps!);
  if (metric === 'weight') vals = ((s.col.weight || []) as Rec[]).filter((r) => inR(r.date) && N(r.weight)).map((r) => N(r.weight));
  if (metric === 'energy') vals = ((s.col.mood || []) as Rec[]).filter((r) => inR(r.date) && N(r.energy)).map((r) => N(r.energy));
  if (metric === 'food') { const by: Record<string, number> = {}; for (const r of (s.col.food || []) as Rec[]) if (inR(r.date) && N(r.cost)) by[r.date] = (by[r.date] || 0) + N(r.cost); vals = Object.values(by); }
  return { v: avg(vals), n: vals.length };
}

function TrendSpark({ vals }: { vals: number[] }) {
  if (vals.length < 2) return null;
  const mn = Math.min(...vals), mx = Math.max(...vals), w = 300, h = 44;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * w},${h - ((v - mn) / (mx - mn || 1)) * (h - 4) - 2}`).join(' ');
  return <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-11"><polyline points={pts} fill="none" stroke="var(--accent)" strokeWidth="2" /></svg>;
}

export type { Ctx };
