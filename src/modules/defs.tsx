import type { ReactNode } from 'react';
import {
  Package, Truck, Undo2, Tag, BookOpen, Gift, Plane, Sprout, Contact, Users2, Zap, Building2, Tent, Refrigerator, ChefHat, Baby,
  PartyPopper, Container, Scale, FileSearch, Lightbulb, RotateCcw, CalendarRange, Receipt, Route, MapPinned, Palmtree, Clock3,
} from 'lucide-react';
import type { FieldDef } from '../components/ui';
import type { AppState, Rec, Task, CalEvent } from '../lib/types';
import { addDays, addMonths, daysUntil, diffDays, fmtDate, nextAnniversary, parse, today, exactAge, plural } from '../lib/date';
import { money } from '../lib/format';
import { uid } from '../lib/db';
import { HEALTH_COLS } from './health';

export const n = (x: any) => (Number.isFinite(Number(x)) ? Number(x) : 0);
export const lines = (t?: string) => String(t || '').split('\n').map((x) => x.trim()).filter(Boolean);
const opts = (...v: string[]) => v.map((x) => ({ value: x, label: x || '—' }));

export interface Ctx {
  s: AppState;
  rows: Rec[];
  update: (fn: (d: AppState) => void) => void;
  /** actualizează un rând al colecției curente */
  patch: (id: string, p: Partial<Rec>) => void;
  toast: (t: string, k?: 'ok' | 'error') => void;
  edit: (r?: Partial<Rec>) => void;
  P: boolean;
}
export interface Act { label: string; run: () => void; tone?: 'primary' | 'danger' }
export interface Badge { t: string; c?: string }

export interface ColDef {
  key: string; title: string; sub: string; icon: any; color: string; group: string; sec: string;
  fields: (s: AppState) => FieldDef[];
  /** câmpuri de tip listă bifabilă (un element pe rând) */
  lists?: { k: string; label: string; hint?: string; placeholder?: string }[];
  init?: (s: AppState) => Partial<Rec>;
  name: (r: Rec) => string;
  line?: (r: Rec, c: Ctx) => string;
  badge?: (r: Rec, c: Ctx) => Badge | undefined;
  done?: (r: Rec) => boolean;
  sort?: (a: Rec, b: Rec) => number;
  top?: (c: Ctx) => ReactNode;
  acts?: (r: Rec, c: Ctx) => Act[];
  beforeSave?: (next: Rec, prev: Rec | undefined, s: AppState) => Rec;
  qr?: boolean;
  empty?: string;
}

const due = (d?: string): Badge | undefined => {
  if (!d) return undefined; const x = daysUntil(d);
  return { t: x < 0 ? `întârziat ${-x} z` : x === 0 ? 'azi' : `${x} z`, c: x < 0 ? '#FF453A' : x <= 3 ? '#FF6B00' : x <= 14 ? '#FFD60A' : '#30D158' };
};
const byDate = (k: string) => (a: Rec, b: Rec) => String(a[k] || '9999').localeCompare(String(b[k] || '9999'));
const fd = (d?: string) => (d ? fmtDate(d, { year: true }) : '');
const join = (...p: (string | false | undefined | null)[]) => p.filter(Boolean).join(' · ');
const pctText = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '');

/* ---------- utilitare folosite și în alte pagini ---------- */
export function lucasBirth(s: AppState) { return s.family.find((m) => /lucas/i.test(m.name))?.birth; }
export function ageAt(birth: string | undefined, at: string) {
  if (!birth || !at || at < birth) return '';
  const a = exactAge(birth, at);
  return a.y ? `${plural(a.y, 'an', 'ani')}${a.m ? ` ${plural(a.m, 'lună', 'luni')}` : ''}` : a.m ? `${plural(a.m, 'lună', 'luni')}${a.d ? ` ${plural(a.d, 'zi', 'zile')}` : ''}` : plural(a.d, 'zi', 'zile');
}
/** zile lucrătoare între două date (luni–vineri), inclusiv capetele */
export function workDays(a?: string, b?: string) {
  if (!a || !b || b < a) return 0; let c = 0;
  for (let d = a; d <= b; d = addDays(d, 1)) { const g = parse(d).getDay(); if (g !== 0 && g !== 6) c++; }
  return c;
}
const PANTRY_HIT = (pantry: Rec[], ing: string) => {
  const w = ing.toLowerCase().replace(/[\d.,]+\s*(g|kg|ml|l|buc|linguri?|lingurițe?)?/g, '').trim();
  return pantry.find((p) => n(p.qty) > 0 && w && (w.includes(String(p.title).toLowerCase()) || String(p.title).toLowerCase().includes(w)));
};
export function cookable(s: AppState, r: Rec) {
  const pantry = (s.col?.pantry || []) as Rec[];
  const ings = lines(r.ingredients);
  const have = ings.filter((i) => PANTRY_HIT(pantry, i));
  return { ings, have, missing: ings.filter((i) => !PANTRY_HIT(pantry, i)) };
}
const COURIER: Record<string, string> = {
  'Fan Courier': 'https://www.fancourier.ro/awb-tracking/?tracking=',
  Sameday: 'https://sameday.ro/#awb=',
  Cargus: 'https://www.cargus.ro/personal/urmareste-coletul/?tracking_number=',
  DPD: 'https://tracking.dpd.ro/?shipmentNumber=',
  GLS: 'https://gls-group.com/RO/ro/urmarire-colet?match=',
  'Poșta Română': 'https://www.posta-romana.ro/track-trace.html?awb=',
};
const openUrl = (u: string) => window.open(u, '_blank', 'noopener');

/* ================================================================== */
export const COLS: ColDef[] = [
  /* ---------- Casă & obiecte ---------- */
  {
    key: 'inventory', title: 'P•OS Inventory', sub: 'Obiecte, unde le-ai pus, împrumuturi, garanții, QR', icon: Package, color: '#FFD60A', group: 'Casă & obiecte', sec: '49 · 74 · 76 · 96',
    fields: () => [
      { k: 'title', label: 'Obiect', type: 'text', required: true, placeholder: 'ex. Încărcător aparat foto' },
      { k: 'aliases', label: 'Alte denumiri (pentru căutare)', type: 'text', placeholder: 'ex. încărcător foto, baterie Canon' },
      { k: 'room', label: 'Încăpere', type: 'text', placeholder: 'ex. Dormitor / Magazie / Grădină' },
      { k: 'furniture', label: 'Dulap / mobilier', type: 'text' },
      { k: 'shelf', label: 'Raft', type: 'text' },
      { k: 'box', label: 'Cutie', type: 'text', hint: 'Toate obiectele din aceeași cutie se mută împreună' },
      { k: 'photo', label: 'Fotografie', type: 'image' },
      { k: 'confirmed', label: 'Ultima confirmare a locului', type: 'date' },
      { k: 'purchased', label: 'Data cumpărării', type: 'date' },
      { k: 'price', label: 'Preț (lei)', type: 'number' },
      { k: 'store', label: 'Magazin', type: 'text' },
      { k: 'warrantyMonths', label: 'Garanție (luni)', type: 'number' },
      { k: 'serial', label: 'Serie / model', type: 'text' },
      { k: 'loan', label: 'Împrumut', type: 'select', options: [{ value: '', label: 'Nu e împrumutat' }, { value: 'dat', label: 'Am dat cu împrumut' }, { value: 'luat', label: 'Am luat cu împrumut' }] },
      { k: 'loanPerson', label: 'Persoana', type: 'text' },
      { k: 'loanDate', label: 'Data împrumutului', type: 'date' },
      { k: 'loanDue', label: 'Termen de returnare', type: 'date' },
      { k: 'notes', label: 'Note', type: 'textarea' },
    ],
    lists: [{ k: 'accessories', label: 'Accesorii (se verifică la returnare)', placeholder: 'cablu\nhusă\nîncărcător' }],
    init: () => ({ confirmed: today() }),
    name: (r) => r.title,
    line: (r) => join([r.room, r.furniture, r.shelf, r.box && `cutia ${r.box}`].filter(Boolean).join(' › ') || 'loc necunoscut', r.confirmed && `confirmat ${fd(r.confirmed)}`),
    badge: (r) => r.loan ? { t: r.loan === 'dat' ? `dat: ${r.loanPerson || '?'}` : `luat: ${r.loanPerson || '?'}`, c: r.loanDue && daysUntil(r.loanDue) < 0 ? '#FF453A' : '#64D2FF' } : undefined,
    acts: (r, c) => [
      { label: 'Confirm locul azi', run: () => { c.patch(r.id, { confirmed: today() }); c.toast('Loc confirmat'); } },
      ...(r.box ? [{ label: `Mută cutia ${r.box}`, run: () => {
        const room = prompt(`Unde ai mutat cutia „${r.box}”? (încăpere)`, r.room || ''); if (room == null) return;
        const furniture = prompt('Dulap / mobilier (opțional)', r.furniture || '') ?? r.furniture;
        const shelf = prompt('Raft (opțional)', r.shelf || '') ?? r.shelf;
        const same = c.rows.filter((x) => x.box && String(x.box).toLowerCase() === String(r.box).toLowerCase());
        c.update((d) => { for (const x of d.col.inventory || []) if (same.some((y) => y.id === x.id)) Object.assign(x, { room, furniture, shelf, confirmed: today() }); });
        c.toast(`${same.length} obiecte mutate`);
      } }] : []),
      ...(r.loan ? [{ label: 'Returnat', tone: 'primary' as const, run: () => {
        const miss = lines(r.accessories).filter((a) => !(r.accessoriesDone || []).includes(a));
        if (miss.length) { c.patch(r.id, { loanNote: `Lipsește: ${miss.join(', ')}` }); c.toast(`Rămâne deschis: lipsește ${miss.join(', ')}`, 'error'); return; }
        c.patch(r.id, { loan: '', loanPerson: '', loanDue: '', loanDate: '', loanNote: '', accessoriesDone: [] }); c.toast('Împrumut închis');
      } }] : []),
    ],
    qr: true,
  },
  {
    key: 'pantry', title: 'Cămară & stocuri', sub: 'Stocuri minime, termene de expirare, reaprovizionare', icon: Refrigerator, color: '#30D158', group: 'Casă & obiecte', sec: '73 · 83',
    fields: () => [
      { k: 'title', label: 'Produs', type: 'text', required: true, placeholder: 'ex. Lapte' },
      { k: 'location', label: 'Stoc pentru', type: 'select', options: opts('Casă', 'Grădină') },
      { k: 'qty', label: 'Cantitate actuală', type: 'number' },
      { k: 'unit', label: 'Unitate', type: 'text', placeholder: 'buc / kg / l' },
      { k: 'min', label: 'Prag minim', type: 'number' },
      { k: 'target', label: 'Cantitate dorită', type: 'number' },
      { k: 'expiry', label: 'Expiră la (de pe ambalaj)', type: 'date', hint: 'Pentru loturi diferite, adaugă câte un rând pentru fiecare dată' },
      { k: 'place', label: 'Locul de păstrare', type: 'text', placeholder: 'frigider / cămară / magazie' },
      { k: 'store', label: 'Magazin preferat', type: 'text' },
      { k: 'counted', label: 'Ultima numărătoare', type: 'date' },
    ],
    init: () => ({ location: 'Casă', counted: today() }),
    name: (r) => r.title,
    line: (r) => join(`${n(r.qty)} ${r.unit || ''}`.trim(), r.min != null && r.min !== '' && `min ${r.min}`, r.place, r.location, r.counted && `numărat ${fd(r.counted)}`, r.wasted && `aruncat ${r.wasted}`),
    badge: (r) => (r.expiry ? due(r.expiry) : undefined) || (r.min !== undefined && r.min !== '' && n(r.qty) < n(r.min) ? { t: 'sub prag', c: '#FF6B00' } : undefined),
    sort: (a, b) => String(a.expiry || '9999').localeCompare(String(b.expiry || '9999')) || String(a.title).localeCompare(String(b.title)),
    top: (c) => {
      const low = c.rows.filter((r) => r.min !== undefined && r.min !== '' && n(r.qty) < n(r.min));
      if (!low.length) return null;
      return (
        <div className="text-[13px] space-y-2">
          <div className="font-semibold">Sub prag: {low.length}</div>
          <div className="text-mute">{low.map((r) => r.title).join(', ')}</div>
          <button className="h-9 px-3 rounded-xl bg-[var(--accent)] text-black font-semibold" onClick={() => {
            let added = 0;
            c.update((d) => {
              for (const r of low) {
                const need = Math.max(0, n(r.target || r.min) - n(r.qty));
                const on = d.shopping.find((x) => !x.done && x.title.toLowerCase() === String(r.title).toLowerCase());
                const already = on ? n(String(on.qty || '').replace(',', '.')) : 0;
                const rest = need - already; if (rest <= 0) continue;
                if (on) on.qty = String(already + rest); else d.shopping.push({ id: uid(), title: r.title, qty: String(rest) + (r.unit ? ` ${r.unit}` : ''), done: false, addedAt: new Date().toISOString(), store: r.store });
                added++;
              }
            });
            c.toast(added ? `${added} produse adăugate pe lista de cumpărături` : 'Sunt deja pe listă');
          }}>Adaugă diferența pe listă</button>
        </div>
      );
    },
    acts: (r, c) => [
      { label: '− Consumat', run: () => c.patch(r.id, { qty: Math.max(0, n(r.qty) - 1) }) },
      { label: '− Aruncat', run: () => c.patch(r.id, { qty: Math.max(0, n(r.qty) - 1), wasted: n(r.wasted) + 1 }) },
      { label: '+1', run: () => c.patch(r.id, { qty: n(r.qty) + 1 }) },
      { label: 'Numărat azi', run: () => { const q = prompt('Cantitatea numărată', String(n(r.qty))); if (q == null) return; c.patch(r.id, { qty: n(q.replace(',', '.')), counted: today() }); } },
    ],
  },
  {
    key: 'property', title: 'Property Manager', sub: 'Impozite, asigurări, întreținere pentru casă și Grădină', icon: Building2, color: '#64D2FF', group: 'Casă & obiecte', sec: '33',
    fields: () => [
      { k: 'title', label: 'Ce', type: 'text', required: true, placeholder: 'ex. Impozit casă' },
      { k: 'property', label: 'Proprietate', type: 'text', placeholder: 'Casă / Grădina cu Trandafiri' },
      { k: 'kind', label: 'Tip', type: 'select', options: opts('impozit', 'asigurare', 'întreținere', 'revizie', 'reparație', 'utilitate', 'document', 'altele') },
      { k: 'due', label: 'Scadență', type: 'date' },
      { k: 'amount', label: 'Sumă (lei)', type: 'number' },
      { k: 'every', label: 'Se repetă la (luni)', type: 'number', hint: 'Gol = o singură dată' },
      { k: 'paid', label: 'Plătit / rezolvat', type: 'toggle' },
      { k: 'notes', label: 'Note', type: 'textarea' },
    ],
    init: () => ({ kind: 'impozit' }),
    name: (r) => r.title,
    line: (r, c) => join(r.property, r.kind, r.amount && money(n(r.amount), c.P), r.due && fd(r.due)),
    badge: (r) => (r.paid ? { t: 'plătit', c: '#30D158' } : due(r.due)),
    done: (r) => !!r.paid,
    sort: byDate('due'),
    acts: (r, c) => r.paid ? [] : [{ label: 'Marchează plătit', tone: 'primary', run: () => {
      const addTx = n(r.amount) > 0 && confirm(`Adaug și cheltuiala de ${money(n(r.amount))} în Finance (scade din sold)?`);
      c.update((d) => {
        const x = (d.col.property || []).find((y) => y.id === r.id); if (!x) return;
        if (addTx) { d.txs.push({ id: uid(), type: 'expense', amount: n(r.amount), category: 'Casă', title: r.title, date: today() }); d.balance -= n(r.amount); }
        if (n(x.every) > 0 && x.due) { x.due = addMonths(x.due, n(x.every)); x.lastPaid = today(); } else x.paid = true;
      });
      c.toast(n(r.every) > 0 ? 'Plătit — scadența a trecut la următoarea perioadă' : 'Plătit');
    } }],
  },
  {
    key: 'energy', title: 'Smart Home Energy', sub: 'Indexuri curent, gaz, apă — consum și cost', icon: Zap, color: '#FFD60A', group: 'Casă & obiecte', sec: '32',
    fields: () => [
      { k: 'meter', label: 'Contor', type: 'select', options: opts('Curent (kWh)', 'Gaz (m³)', 'Apă (m³)') },
      { k: 'date', label: 'Data citirii', type: 'date', required: true },
      { k: 'index', label: 'Index', type: 'number', required: true },
      { k: 'price', label: 'Preț pe unitate (lei)', type: 'number', hint: 'Opțional — pentru estimarea costului' },
      { k: 'notes', label: 'Note', type: 'text' },
    ],
    init: (s) => ({ meter: 'Curent (kWh)', date: today(), price: ((s.col?.energy || []) as Rec[]).filter((x) => x.meter === 'Curent (kWh)').slice(-1)[0]?.price }),
    name: (r) => `${r.meter} · ${n(r.index)}`,
    line: (r, c) => {
      const prev = c.rows.filter((x) => x.meter === r.meter && x.date < r.date).sort(byDate('date')).slice(-1)[0];
      if (!prev) return join(fd(r.date), 'prima citire');
      const used = n(r.index) - n(prev.index); const days = Math.max(1, diffDays(prev.date, r.date));
      return join(fd(r.date), `+${used.toLocaleString('ro-RO')} în ${days} zile`, `${(used / days * 30).toFixed(0)}/lună`, n(r.price) ? money(used * n(r.price), c.P) : '');
    },
    sort: (a, b) => String(b.date).localeCompare(String(a.date)),
    top: (c) => {
      const meters = [...new Set(c.rows.map((r) => r.meter))];
      if (!meters.length) return null;
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {meters.map((m) => {
            const rs = c.rows.filter((r) => r.meter === m).sort(byDate('date'));
            if (rs.length < 2) return <div key={m} className="rounded-2xl bg-card2 p-3 text-[13px]"><div className="font-semibold">{m}</div><div className="text-mute">Mai e nevoie de o citire pentru consum</div></div>;
            const a = rs[rs.length - 2], b = rs[rs.length - 1]; const used = n(b.index) - n(a.index); const days = Math.max(1, diffDays(a.date, b.date));
            const first = rs[0]; const all = n(b.index) - n(first.index); const allDays = Math.max(1, diffDays(first.date, b.date));
            return (
              <div key={m} className="rounded-2xl bg-card2 p-3 text-[13px]">
                <div className="font-semibold">{m}</div>
                <div className="text-[20px] font-bold num">{(used / days * 30).toFixed(0)}<span className="text-[12px] text-mute font-normal"> /lună (ultima perioadă)</span></div>
                <div className="text-mute">media totală {(all / allDays * 30).toFixed(0)}/lună{n(b.price) ? ` · ≈ ${money(used / days * 30 * n(b.price), c.P)}/lună` : ''}</div>
              </div>
            );
          })}
        </div>
      );
    },
  },
  {
    key: 'offers', title: 'Comparație oferte lucrări', sub: 'Materiale, manoperă, transport, TVA, termen, garanție', icon: Scale, color: '#BF5AF2', group: 'Casă & obiecte', sec: '75',
    fields: () => [
      { k: 'work', label: 'Lucrarea', type: 'text', required: true, placeholder: 'ex. Pavaj curte' },
      { k: 'title', label: 'Furnizor', type: 'text', required: true },
      { k: 'area', label: 'Suprafață (m²)', type: 'number' },
      { k: 'materials', label: 'Materiale (lei)', type: 'number' },
      { k: 'labor', label: 'Manoperă (lei)', type: 'number' },
      { k: 'transport', label: 'Transport (lei)', type: 'number' },
      { k: 'vat', label: 'TVA declarat (%)', type: 'number', hint: '0 dacă prețurile includ deja TVA' },
      { k: 'term', label: 'Termen (zile)', type: 'number' },
      { k: 'warranty', label: 'Garanție (luni)', type: 'number' },
      { k: 'excludes', label: 'Ce NU include oferta', type: 'textarea', placeholder: 'ex. pregătirea terenului' },
      { k: 'photo', label: 'Oferta originală (poză)', type: 'image' },
    ],
    name: (r) => `${r.title} — ${r.work}`,
    line: (r, c) => { const t = offerTotal(r); return join(money(t, c.P), n(r.area) ? `${money(t / n(r.area), c.P)}/m²` : '', r.term && `${r.term} zile`, r.warranty && `garanție ${r.warranty} luni`); },
    badge: (r) => (String(r.excludes || '').trim() ? { t: 'exclude ceva', c: '#FF6B00' } : undefined),
    sort: (a, b) => String(a.work).localeCompare(String(b.work)) || offerTotal(a) - offerTotal(b),
    top: (c) => {
      const works = [...new Set(c.rows.map((r) => r.work))];
      return works.length ? (
        <div className="space-y-3">
          {works.map((w) => {
            const rs = c.rows.filter((r) => r.work === w).sort((a, b) => offerTotal(a) - offerTotal(b));
            const areas = new Set(rs.map((r) => n(r.area)).filter(Boolean));
            return (
              <div key={w} className="text-[13px]">
                <div className="font-semibold">{w} · {rs.length} oferte</div>
                {areas.size > 1 && <div className="text-orange">Atenție: suprafețe diferite — compară costul pe m²</div>}
                {rs.map((r, i) => (
                  <div key={r.id} className="flex justify-between gap-2 py-0.5">
                    <span>{i === 0 ? '★ ' : ''}{r.title}{String(r.excludes || '').trim() ? <span className="text-orange"> · lipsește: {String(r.excludes).split('\n')[0]}</span> : ''}</span>
                    <span className="num font-semibold">{money(offerTotal(r), c.P)}{n(r.area) ? <span className="text-mute font-normal"> · {money(offerTotal(r) / n(r.area), c.P)}/m²</span> : ''}</span>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      ) : null;
    },
  },

  /* ---------- Cumpărături & colete ---------- */
  {
    key: 'prices', title: 'Price Tracker', sub: 'Prețuri urmărite, istoric și alertă la prețul dorit', icon: Tag, color: '#FF375F', group: 'Cumpărături & colete', sec: '36',
    fields: () => [
      { k: 'title', label: 'Produs', type: 'text', required: true },
      { k: 'store', label: 'Magazin', type: 'text' },
      { k: 'url', label: 'Link', type: 'url' },
      { k: 'price', label: 'Preț actual (lei)', type: 'number', hint: 'La fiecare modificare se păstrează istoricul' },
      { k: 'target', label: 'Prețul dorit (lei)', type: 'number' },
    ],
    name: (r) => r.title,
    line: (r, c) => { const h = (r.hist || []) as { d: string; p: number }[]; const ps = h.map((x) => x.p); return join(r.store, r.price != null && money(n(r.price), c.P), ps.length > 1 && `min ${money(Math.min(...ps), c.P)} · max ${money(Math.max(...ps), c.P)}`, r.target && `dorit ${money(n(r.target), c.P)}`); },
    badge: (r) => (r.target && r.price != null && n(r.price) <= n(r.target) ? { t: 'la preț!', c: '#30D158' } : undefined),
    beforeSave: (r, prev) => {
      const h = [...(prev?.hist || [])];
      if (r.price != null && r.price !== '' && (!prev || n(prev.price) !== n(r.price))) h.push({ d: today(), p: n(r.price) });
      return { ...r, hist: h };
    },
    acts: (r) => (r.url ? [{ label: 'Deschide linkul', run: () => openUrl(r.url) }] : []),
  },
  {
    key: 'parcels', title: 'Parcel Tracker', sub: 'Colete, AWB, termene de ridicare și retur', icon: Truck, color: '#FF6B00', group: 'Cumpărături & colete', sec: '51',
    fields: () => [
      { k: 'store', label: 'Magazin / expeditor', type: 'text', required: true },
      { k: 'awb', label: 'AWB', type: 'text' },
      { k: 'courier', label: 'Curier', type: 'select', options: opts('', 'Fan Courier', 'Sameday', 'Cargus', 'DPD', 'GLS', 'Poșta Română', 'eMAG', 'Altul') },
      { k: 'status', label: 'Status', type: 'select', options: opts('comandat', 'în tranzit', 'în livrare', 'la easybox / punct de ridicare', 'livrată', 'returnată') },
      { k: 'eta', label: 'Livrare estimată', type: 'date' },
      { k: 'pickupBy', label: 'De ridicat până la', type: 'date' },
      { k: 'returnBy', label: 'Retur posibil până la', type: 'date' },
      { k: 'amount', label: 'Valoare (lei)', type: 'number' },
      { k: 'refunded', label: 'Rambursat', type: 'toggle' },
      { k: 'notes', label: 'Note', type: 'textarea' },
    ],
    init: () => ({ status: 'comandat' }),
    name: (r) => `${r.store}${r.awb ? ` · ${r.awb}` : ''}`,
    line: (r) => join(r.courier, r.status, r.eta && `ETA ${fd(r.eta)}`, r.pickupBy && `ridicare până ${fd(r.pickupBy)}`),
    badge: (r) => (r.status === 'livrată' || r.status === 'returnată' ? { t: r.status, c: '#30D158' } : due(r.pickupBy || r.eta)),
    done: (r) => r.status === 'livrată' || r.status === 'returnată',
    sort: byDate('eta'),
    acts: (r, c) => [
      ...(r.awb ? [{ label: 'Urmărește la curier', run: () => openUrl(COURIER[r.courier] ? COURIER[r.courier] + encodeURIComponent(r.awb) : `https://www.google.com/search?q=${encodeURIComponent(`${r.courier || ''} AWB ${r.awb}`)}`) }] : []),
      ...(r.status !== 'livrată' ? [{ label: 'Livrată', tone: 'primary' as const, run: () => c.patch(r.id, { status: 'livrată', delivered: today() }) }] : []),
    ],
  },
  {
    key: 'returns', title: 'Retururi și garanții', sub: 'Termene de retur, service, garanții', icon: Undo2, color: '#FF453A', group: 'Cumpărături & colete', sec: '52',
    fields: () => [
      { k: 'product', label: 'Produs', type: 'text', required: true },
      { k: 'store', label: 'Magazin', type: 'text' },
      { k: 'purchased', label: 'Cumpărat la', type: 'date' },
      { k: 'price', label: 'Preț (lei)', type: 'number' },
      { k: 'returnBy', label: 'Retur până la', type: 'date' },
      { k: 'warrantyUntil', label: 'Garanție până la', type: 'date' },
      { k: 'status', label: 'Status', type: 'select', options: opts('de trimis', 'trimis', 'în analiză', 'rambursat', 'respins', 'rezolvat') },
      { k: 'caseNo', label: 'Număr dosar / RMA', type: 'text' },
      { k: 'photo', label: 'Bon / factură', type: 'image' },
      { k: 'notes', label: 'Note', type: 'textarea' },
    ],
    init: () => ({ status: 'de trimis', purchased: today() }),
    name: (r) => r.product,
    line: (r, c) => join(r.store, r.price && money(n(r.price), c.P), r.status, r.caseNo && `dosar ${r.caseNo}`),
    badge: (r) => (['rezolvat', 'rambursat'].includes(r.status) ? { t: r.status, c: '#30D158' } : due(r.returnBy || r.warrantyUntil)),
    done: (r) => ['rezolvat', 'rambursat', 'respins'].includes(r.status),
    sort: byDate('returnBy'),
  },

  /* ---------- Familie ---------- */
  {
    key: 'gifts', title: 'Gift Manager', sub: 'Idei de cadouri, buget, memento la 30/14/7 zile (privat)', icon: Gift, color: '#FF375F', group: 'Familie', sec: '48',
    fields: () => [
      { k: 'person', label: 'Pentru', type: 'text', required: true },
      { k: 'occasion', label: 'Ocazie', type: 'text', placeholder: 'zi de naștere, onomastică, Crăciun' },
      { k: 'date', label: 'Data', type: 'date' },
      { k: 'yearly', label: 'Se repetă anual', type: 'toggle' },
      { k: 'idea', label: 'Idei', type: 'textarea' },
      { k: 'budget', label: 'Buget (lei)', type: 'number' },
      { k: 'bought', label: 'Cumpărat', type: 'toggle' },
      { k: 'url', label: 'Link', type: 'url' },
    ],
    init: () => ({ yearly: true }),
    name: (r) => `${r.person}${r.occasion ? ` · ${r.occasion}` : ''}`,
    line: (r, c) => join(r.date && fd(r.yearly === false ? r.date : nextAnniversary(r.date)), r.budget && money(n(r.budget), c.P), String(r.idea || '').split('\n')[0]),
    badge: (r) => (r.bought ? { t: 'cumpărat', c: '#30D158' } : r.date ? due(r.yearly === false ? r.date : nextAnniversary(r.date)) : undefined),
    sort: (a, b) => String(a.date ? (a.yearly === false ? a.date : nextAnniversary(a.date)) : '9999').localeCompare(String(b.date ? (b.yearly === false ? b.date : nextAnniversary(b.date)) : '9999')),
    acts: (r, c) => r.bought ? [{ label: 'Resetează pentru anul viitor', run: () => c.patch(r.id, { bought: false }) }] : [{ label: 'Cumpărat', tone: 'primary', run: () => c.patch(r.id, { bought: true }) }],
  },
  {
    key: 'lucas', title: 'Jurnalul lui Lucas', sub: 'Expresii, desene, prime experiențe — cu vârsta la data respectivă', icon: Baby, color: '#64D2FF', group: 'Familie', sec: '85',
    fields: () => [
      { k: 'title', label: 'Titlu', type: 'text', required: true, placeholder: 'ex. Primul cuvânt' },
      { k: 'date', label: 'Data întâmplării', type: 'date', required: true },
      { k: 'kind', label: 'Tip', type: 'select', options: opts('expresie amuzantă', 'desen', 'primă experiență', 'înregistrare', 'altele') },
      { k: 'text', label: 'Ce s-a întâmplat (textul original)', type: 'textarea' },
      { k: 'photo', label: 'Fotografie / desen', type: 'image' },
      { k: 'album', label: 'Include în albumul anual', type: 'toggle' },
    ],
    init: () => ({ date: today(), kind: 'expresie amuzantă', album: true }),
    name: (r) => r.title,
    line: (r, c) => { const a = ageAt(lucasBirth(c.s), r.date); return join(fd(r.date), a ? `Lucas avea ${a}` : 'adaugă data nașterii lui Lucas în Family pentru vârstă', r.kind); },
    sort: (a, b) => String(b.date).localeCompare(String(a.date)),
    top: (c) => (
      <div className="flex flex-wrap gap-2 items-center text-[13px]">
        <span className="text-mute">Album anual (PDF):</span>
        {[...new Set(c.rows.map((r) => String(r.date).slice(0, 4)))].sort().reverse().map((y) => (
          <button key={y} className="h-9 px-3 rounded-xl bg-card2 border border-line" onClick={() => printAlbum(c, y)}>{y}</button>
        ))}
        {!c.rows.length && <span className="text-mute">apare după prima însemnare</span>}
      </div>
    ),
  },
  {
    key: 'shared', title: 'Cheltuieli comune', sub: 'Cine a plătit, cine cui datorează (Paul / Elena)', icon: Users2, color: '#30D158', group: 'Familie', sec: '60',
    fields: () => [
      { k: 'title', label: 'Cheltuială', type: 'text', required: true },
      { k: 'date', label: 'Data', type: 'date' },
      { k: 'amount', label: 'Sumă (lei)', type: 'number', required: true },
      { k: 'paidBy', label: 'A plătit', type: 'select', options: opts('Paul', 'Elena') },
      { k: 'share', label: 'Partea lui Paul (%)', type: 'number', hint: '50 = împărțit egal' },
      { k: 'settled', label: 'Decontat între voi', type: 'toggle' },
    ],
    init: () => ({ date: today(), paidBy: 'Paul', share: 50 }),
    name: (r) => r.title,
    line: (r, c) => join(fd(r.date), `${money(n(r.amount), c.P)} plătit de ${r.paidBy}`, `Paul ${n(r.share ?? 50)}%`),
    badge: (r) => (r.settled ? { t: 'decontat', c: '#30D158' } : undefined),
    done: (r) => !!r.settled,
    sort: (a, b) => String(b.date).localeCompare(String(a.date)),
    top: (c) => {
      let bal = 0; // pozitiv = Elena îi datorează lui Paul
      for (const r of c.rows) if (!r.settled) { const a = n(r.amount); const p = n(r.share ?? 50) / 100; bal += r.paidBy === 'Paul' ? a * (1 - p) : -a * p; }
      return (
        <div className="flex items-center justify-between gap-3 text-[14px]">
          <div>{Math.abs(bal) < 0.01 ? 'Sunteți la zi' : bal > 0 ? <>Elena îi datorează lui Paul <b className="num">{money(bal, c.P)}</b></> : <>Paul îi datorează Elenei <b className="num">{money(-bal, c.P)}</b></>}</div>
          {Math.abs(bal) >= 0.01 && <button className="h-9 px-3 rounded-xl bg-card2 border border-line" onClick={() => { if (confirm('Marchezi toate cheltuielile ca decontate?')) c.update((d) => { for (const r of d.col.shared || []) r.settled = true; }); }}>Decontează tot</button>}
        </div>
      );
    },
  },
  {
    key: 'weekend', title: 'Weekend Planner & vot', sub: 'Idei de ieșiri, buget, durată — Paul și Elena votează', icon: Tent, color: '#FF9F0A', group: 'Familie', sec: '39 · 84',
    fields: () => [
      { k: 'title', label: 'Ieșire / activitate', type: 'text', required: true },
      { k: 'place', label: 'Loc', type: 'text' },
      { k: 'when', label: 'Data propusă', type: 'date' },
      { k: 'budget', label: 'Buget (lei)', type: 'number' },
      { k: 'hours', label: 'Durată (ore)', type: 'number' },
      { k: 'photo', label: 'Fotografie', type: 'image' },
      { k: 'paul', label: 'Votul lui Paul', type: 'select', options: opts('', 'da', 'poate', 'nu') },
      { k: 'elena', label: 'Votul Elenei', type: 'select', options: opts('', 'da', 'poate', 'nu') },
      { k: 'slots', label: 'Intervale disponibile', type: 'text', placeholder: 'ex. sâmbătă după 14:00' },
      { k: 'notes', label: 'Note', type: 'textarea' },
    ],
    name: (r) => r.title,
    line: (r, c) => join(r.place, r.when && fd(r.when), r.budget && money(n(r.budget), c.P), r.hours && `${r.hours} h`, `Paul: ${r.paul || '?'} · Elena: ${r.elena || '?'}`),
    badge: (r) => (r.paul === 'da' && r.elena === 'da' ? { t: 'acceptat de amândoi', c: '#30D158' } : r.paul === 'nu' || r.elena === 'nu' ? { t: 'respins', c: '#8E8E93' } : { t: 'în discuție', c: '#FFD60A' }),
    sort: (a, b) => score(b) - score(a),
    acts: (r, c) => [{ label: 'Adaugă în calendar', tone: 'primary', run: () => {
      if (!(r.paul === 'da' && r.elena === 'da') && !confirm('Nu e acceptat de amândoi. Adaugi totuși în calendar?')) return;
      const date = r.when || prompt('Data (AAAA-LL-ZZ)', today()); if (!date) return;
      c.update((d) => { d.events.push({ id: uid(), title: r.title, date, allDay: true, cat: 'family', location: r.place, notes: r.notes, recurrence: 'none', source: 'local' } as CalEvent); });
      c.toast('Adăugat în calendar');
    } }],
  },
  {
    key: 'reserved', title: 'Timp rezervat pentru familie', sub: 'Intervale recurente pentru Lucas sau seară în doi', icon: Clock3, color: '#30D158', group: 'Familie', sec: '70',
    fields: () => [
      { k: 'title', label: 'Ce', type: 'text', required: true, placeholder: 'ex. Seară în doi' },
      { k: 'who', label: 'Pentru', type: 'select', options: opts('Lucas', 'în doi', 'familie') },
      { k: 'weekday', label: 'Ziua', type: 'select', options: ['Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă', 'Duminică'].map((l, i) => ({ value: String((i + 1) % 7), label: l })) },
      { k: 'start', label: 'De la', type: 'time' },
      { k: 'end', label: 'Până la', type: 'time' },
      { k: 'private', label: 'Privat (în calendarul comun apare doar „Ocupat”)', type: 'toggle' },
    ],
    init: () => ({ who: 'familie', weekday: '6', start: '18:00', end: '21:00' }),
    name: (r) => r.title,
    line: (r) => join(['Duminică', 'Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă'][n(r.weekday)], r.start && r.end && `${r.start}–${r.end}`, r.who, r.private && 'privat'),
    badge: (r) => (r.eventId ? { t: 'în calendar', c: '#30D158' } : undefined),
    acts: (r, c) => r.eventId ? [{ label: 'Scoate din calendar', run: () => { c.update((d) => { d.events = d.events.filter((e) => e.id !== r.eventId); const x = (d.col.reserved || []).find((y) => y.id === r.id); if (x) x.eventId = undefined; }); c.toast('Scos din calendar'); } }] : [{ label: 'Adaugă săptămânal în calendar', tone: 'primary', run: () => {
      let d0 = today(); while (parse(d0).getDay() !== n(r.weekday)) d0 = addDays(d0, 1);
      const id = uid();
      c.update((d) => {
        d.events.push({ id, title: r.private ? `Ocupat · ${r.title}` : r.title, date: d0, start: r.start, end: r.end, cat: 'family', recurrence: 'weekly', reminder: 30, source: 'local', notes: r.private ? 'Interval privat' : undefined } as CalEvent);
        const x = (d.col.reserved || []).find((y) => y.id === r.id); if (x) x.eventId = id;
      });
      c.toast('Adăugat săptămânal în calendar');
    } }],
  },

  /* ---------- Bucătărie ---------- */
  {
    key: 'recipes', title: 'Meniu & rețete', sub: 'Meniul săptămânii, ce putem găti cu ce avem', icon: ChefHat, color: '#FF9F0A', group: 'Familie', sec: '81 · 82',
    fields: () => [
      { k: 'title', label: 'Rețetă / masă', type: 'text', required: true },
      { k: 'minutes', label: 'Timp de gătit (minute)', type: 'number' },
      { k: 'portions', label: 'Porții', type: 'number' },
      { k: 'day', label: 'Planificată în ziua', type: 'date', hint: 'Gol = nu e în meniul săptămânii' },
      { k: 'meal', label: 'Masa', type: 'select', options: opts('', 'mic dejun', 'prânz', 'cină') },
      { k: 'where', label: 'Unde', type: 'text', placeholder: 'acasă / Movilița' },
      { k: 'totalKcal', label: 'Energie totală preparat (kcal)', type: 'number', hint: 'Suma ingredientelor' },
      { k: 'totalProtein', label: 'Proteine totale (g)', type: 'number' },
      { k: 'finalWeight', label: 'Greutatea finală după gătire (g)', type: 'number', hint: 'Pentru valorile la 100 g și pe porție' },
      { k: 'cost', label: 'Cost ingrediente (lei)', type: 'number' },
      { k: 'notes', label: 'Mod de preparare', type: 'textarea' },
    ],
    lists: [{ k: 'ingredients', label: 'Ingrediente (unul pe rând)', placeholder: 'ouă\nlapte\nfăină' }],
    init: () => ({ portions: 3 }),
    name: (r) => r.title,
    line: (r, c) => { const k = cookable(c.s, r); return join(n(r.totalKcal) && n(r.finalWeight) ? `${Math.round(n(r.totalKcal) / n(r.finalWeight) * 100)} kcal/100 g` : '', r.day && `${fd(r.day)}${r.meal ? ` · ${r.meal}` : ''}`, r.minutes && `${r.minutes} min`, r.portions && `${r.portions} porții`, k.ings.length ? (k.missing.length ? `lipsesc ${k.missing.length}/${k.ings.length}` : 'ai tot ce trebuie') : '', r.where); },
    badge: (r, c) => { const k = cookable(c.s, r); return k.ings.length && !k.missing.length ? { t: 'se poate găti', c: '#30D158' } : undefined; },
    sort: (a, b) => String(a.day || '9999').localeCompare(String(b.day || '9999')),
    top: (c) => <RecipesTop c={c} />,
    acts: (r, c) => [
      ...(n(r.totalKcal) && n(r.finalWeight) ? [{ label: 'Porția mea în jurnal', tone: 'primary' as const, run: () => {
        const who = prompt('Jurnalul cui? (Paul / Elena)', 'Paul'); if (!who) return;
        const g = n(String(prompt(`Câte grame ai mâncat? (${Math.round(n(r.totalKcal) / n(r.finalWeight) * 100)} kcal / 100 g)`, '350') || '').replace(',', '.')); if (!g) return;
        const f = g / n(r.finalWeight);
        c.update((d) => { (d.col.food = d.col.food || []).push({ id: uid(), createdAt: new Date().toISOString(), date: today(), person: who, meal: 'prânz', title: r.title, grams: g, kcal: Math.round(n(r.totalKcal) * f), protein: r.totalProtein ? Math.round(n(r.totalProtein) * f * 10) / 10 : undefined, cost: r.cost ? Math.round(n(r.cost) * f * 100) / 100 : undefined, source: 'rețetă', place: 'acasă' }); });
        c.toast(`${Math.round(n(r.totalKcal) * f)} kcal adăugate în jurnalul lui ${who}`);
      } }] : []),
      { label: 'Mută pe altă zi', run: () => { const d = prompt('Noua zi (AAAA-LL-ZZ), gol = scoate din meniu', r.day || today()); if (d == null) return; c.patch(r.id, { day: d || '' }); } },
      { label: 'Lipsurile pe listă', run: () => { const m = cookable(c.s, r).missing; if (!m.length) { c.toast('Nu lipsește nimic'); return; } c.update((d) => { for (const t of m) if (!d.shopping.some((x) => !x.done && x.title.toLowerCase() === t.toLowerCase())) d.shopping.push({ id: uid(), title: t, done: false, addedAt: new Date().toISOString() }); }); c.toast(`${m.length} ingrediente pe listă`); } },
    ],
  },

  /* ---------- Drumuri & plecări ---------- */
  {
    key: 'travel', title: 'P•OS Travel', sub: 'Călătorii, rezervări, dosar offline, bagaj', icon: Plane, color: '#0A84FF', group: 'Drumuri & plecări', sec: '47 · 77',
    fields: () => [
      { k: 'title', label: 'Călătorie', type: 'text', required: true },
      { k: 'destination', label: 'Destinație', type: 'text' },
      { k: 'start', label: 'Plecare', type: 'date' },
      { k: 'end', label: 'Întoarcere', type: 'date' },
      { k: 'budget', label: 'Buget (lei)', type: 'number' },
      { k: 'bookings', label: 'Rezervări, adrese, numere de confirmare', type: 'textarea', hint: 'Se păstrează pe dispozitiv, disponibile fără internet' },
    ],
    lists: [
      { k: 'docs', label: 'Dosar de plecare offline (bilete, rezervări, acte)', placeholder: 'bilet avion\nrezervare hotel\nCI / pașaport\nasigurare' },
      { k: 'pack', label: 'Bagaj / de făcut înainte', placeholder: 'încărcătoare\nmedicamente\nadaptor priză' },
    ],
    name: (r) => r.title,
    line: (r, c) => join(r.destination, r.start && `${fd(r.start)}${r.end ? ` – ${fd(r.end)}` : ''}`, r.budget && money(n(r.budget), c.P), r.offlineChecked && `verificat offline ${new Date(r.offlineChecked).toLocaleString('ro-RO')}`),
    badge: (r) => (r.end && daysUntil(r.end) < 0 ? { t: 'încheiată', c: '#8E8E93' } : due(r.start)),
    done: (r) => !!r.end && daysUntil(r.end) < 0,
    sort: byDate('start'),
    acts: (r, c) => [
      { label: 'Verifică offline', run: () => {
        const docs = lines(r.docs); const ok = (r.docsDone || []).length;
        c.patch(r.id, { offlineChecked: new Date().toISOString() });
        c.toast(`Datele sunt salvate pe dispozitiv (${navigator.onLine ? 'online acum' : 'offline acum'}) · ${ok}/${docs.length} documente bifate`);
      } },
      { label: 'Golește dosarul la întoarcere', tone: 'danger', run: () => { if (confirm('Ștergi rezervările și dosarul local pentru această călătorie?')) c.patch(r.id, { bookings: '', docs: '', docsDone: [] }); } },
    ],
  },
  {
    key: 'routes', title: 'Traseu cu mai multe opriri', sub: 'Itinerar: opriri, ore fixe, timp petrecut, ordine', icon: Route, color: '#64D2FF', group: 'Drumuri & plecări', sec: '86',
    fields: () => [
      { k: 'title', label: 'Traseu', type: 'text', required: true, placeholder: 'ex. Sâmbătă: colet + Metro + Grădină' },
      { k: 'date', label: 'Data', type: 'date' },
      { k: 'start', label: 'Plecare la', type: 'time' },
      { k: 'from', label: 'Plecare din', type: 'text', placeholder: 'Acasă' },
      { k: 'stops', label: 'Opriri (una pe rând)', type: 'textarea', hint: 'Format: Loc | minute pe drum | minute acolo | ora fixă (opțional)\nex. Easybox Mega | 10 | 5\nMetro | 15 | 40\nGrădina, Movilița | 50 | 0 | 13:00' },
    ],
    init: () => ({ date: today(), start: '09:00', from: 'Acasă' }),
    name: (r) => r.title,
    line: (r) => { const p = planRoute(r); return join(r.date && fd(r.date), `${p.stops.length} opriri`, p.stops.length ? `sosire ${p.stops[p.stops.length - 1].arrive}` : '', p.late.length ? `${p.late.length} întârzieri` : ''); },
    top: undefined,
    acts: (r, c) => [
      { label: 'Vezi itinerarul', run: () => { const p = planRoute(r); alert(p.stops.length ? p.stops.map((x) => `${x.arrive}  ${x.name}${x.fixed ? ` (fix ${x.fixed}${x.wait ? `, aștepți ${x.wait} min` : ''})` : ''}${x.stay ? ` · ${x.stay} min` : ''}${x.late ? ` ⚠ întârziere ${x.late} min` : ''}`).join('\n') : 'Adaugă opriri'); } },
      { label: 'Deschide în Google Maps', run: () => { const p = planRoute(r); if (!p.stops.length) return c.toast('Adaugă opriri', 'error'); const dest = p.stops[p.stops.length - 1].name; const way = p.stops.slice(0, -1).map((x) => x.name).join('|'); openUrl(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}${way ? `&waypoints=${encodeURIComponent(way)}` : ''}`); } },
    ],
  },
  {
    key: 'stops', title: 'Mesaje la destinație', sub: 'Notițe și lucruri de luat, legate de un loc', icon: MapPinned, color: '#FF6B00', group: 'Drumuri & plecări', sec: '67',
    fields: (s) => [
      { k: 'place', label: 'Destinația', type: 'select', options: [{ value: '', label: '— alege —' }, ...s.places.map((p) => ({ value: p.name, label: p.name })), { value: 'Altă destinație', label: 'Altă destinație' }] },
      { k: 'title', label: 'Mesaj', type: 'text', required: true, placeholder: 'ex. la prelungitorul din magazie și cutia cu decorațiuni' },
    ],
    lists: [{ k: 'items', label: 'De luat (bifezi pe rând)', placeholder: 'prelungitor\ncutia cu decorațiuni' }],
    name: (r) => r.title,
    line: (r) => join(r.place, lines(r.items).length ? `${(r.itemsDone || []).length}/${lines(r.items).length} luate` : ''),
    done: (r) => lines(r.items).length > 0 && (r.itemsDone || []).length >= lines(r.items).length,
  },
  {
    key: 'loading', title: 'Ce încarc în mașină', sub: 'Necesar, încărcat, descărcat, adus înapoi', icon: Container, color: '#8E8E93', group: 'Drumuri & plecări', sec: '72',
    fields: () => [
      { k: 'event', label: 'Pentru (eveniment / drum)', type: 'text', placeholder: 'ex. Botez sâmbătă' },
      { k: 'title', label: 'Obiect', type: 'text', required: true, placeholder: 'ex. Huse mese cocktail' },
      { k: 'pickup', label: 'Se ridică de la', type: 'text' },
      { k: 'destination', label: 'Destinație', type: 'text' },
      { k: 'needed', label: 'Necesar', type: 'number' },
      { k: 'loaded', label: 'Încărcat', type: 'number' },
      { k: 'unloaded', label: 'Descărcat', type: 'number' },
      { k: 'returned', label: 'Adus înapoi', type: 'number' },
    ],
    init: () => ({ needed: 1, loaded: 0, unloaded: 0, returned: 0 }),
    name: (r) => r.title,
    line: (r) => join(r.event, r.pickup && `din ${r.pickup}`, r.destination && `spre ${r.destination}`, `încărcat ${n(r.loaded)}/${n(r.needed)} · descărcat ${n(r.unloaded)} · adus ${n(r.returned)}`),
    badge: (r) => (n(r.loaded) < n(r.needed) ? { t: `lipsește ${n(r.needed) - n(r.loaded)}`, c: '#FF6B00' } : n(r.returned) >= n(r.unloaded) && n(r.unloaded) > 0 ? { t: 'complet', c: '#30D158' } : { t: 'încărcat', c: '#64D2FF' }),
    sort: (a, b) => String(a.event || '').localeCompare(String(b.event || '')) || String(a.pickup || '').localeCompare(String(b.pickup || '')),
    acts: (r, c) => [
      { label: '+1 încărcat', tone: 'primary', run: () => c.patch(r.id, { loaded: n(r.loaded) + 1 }) },
      { label: '+1 descărcat', run: () => c.patch(r.id, { unloaded: n(r.unloaded) + 1 }) },
      { label: '+1 adus înapoi', run: () => c.patch(r.id, { returned: n(r.returned) + 1 }) },
    ],
  },
  {
    key: 'leave', title: 'Zile de concediu', sub: 'Sold, intervale propuse vs. aprobate', icon: Palmtree, color: '#30D158', group: 'Drumuri & plecări', sec: '87',
    fields: () => [
      { k: 'title', label: 'Interval', type: 'text', required: true, placeholder: 'ex. Vară la mare' },
      { k: 'start', label: 'De la', type: 'date', required: true },
      { k: 'end', label: 'Până la', type: 'date', required: true },
      { k: 'holidays', label: 'Zile libere legale în interval', type: 'number', hint: 'Se scad din zilele lucrătoare' },
      { k: 'status', label: 'Status', type: 'select', options: opts('propus', 'aprobat') },
      { k: 'notes', label: 'Disponibilitate Elena / evenimente Grădină', type: 'textarea' },
    ],
    init: () => ({ status: 'propus' }),
    name: (r) => r.title,
    line: (r) => join(r.start && `${fd(r.start)} – ${fd(r.end)}`, `${leaveDays(r)} zile lucrătoare`, r.status),
    badge: (r) => ({ t: r.status, c: r.status === 'aprobat' ? '#30D158' : '#FFD60A' }),
    sort: byDate('start'),
    top: (c) => {
      const total = n(c.s.settings.ext?.leaveDays);
      const appr = c.rows.filter((r) => r.status === 'aprobat').reduce((a, r) => a + leaveDays(r), 0);
      const prop = c.rows.filter((r) => r.status !== 'aprobat').reduce((a, r) => a + leaveDays(r), 0);
      const busy = c.s.biz.filter((e) => e.status !== 'anulat' && e.date >= today()).map((e) => e.date);
      const clash = c.rows.filter((r) => busy.some((d) => d >= r.start && d <= r.end));
      return (
        <div className="text-[13px] space-y-1.5">
          <div className="flex items-center justify-between gap-2"><span>Sold de zile introdus: <b className="num">{total || '—'}</b></span>
            <button className="h-8 px-3 rounded-xl bg-card2 border border-line" onClick={() => { const v = prompt('Câte zile de concediu ai în total anul acesta?', String(total || '')); if (v == null) return; c.update((d) => { d.settings.ext = { ...(d.settings.ext || {}), leaveDays: n(v) }; }); }}>Editează soldul</button></div>
          {total > 0 && <div>Rămân <b className="num">{total - appr}</b> după cele aprobate · <b className="num">{total - appr - prop}</b> dacă se aprobă și cele propuse</div>}
          {clash.length > 0 && <div className="text-orange">Se suprapun cu evenimente la Grădină: {clash.map((r) => r.title).join(', ')}</div>}
        </div>
      );
    },
  },

  /* ---------- Grădina cu Trandafiri ---------- */
  {
    key: 'events', title: 'Pregătire eveniment la Grădină', sub: 'Șablon → sarcini cu termene față de data evenimentului', icon: PartyPopper, color: '#FF6B00', group: 'Grădina cu Trandafiri', sec: '71',
    fields: (s) => [
      { k: 'title', label: 'Eveniment', type: 'text', required: true, placeholder: 'ex. Botez Popescu' },
      { k: 'kind', label: 'Tip', type: 'select', options: opts('botez', 'nuntă', 'aniversare', 'corporate', 'altele') },
      { k: 'date', label: 'Data evenimentului', type: 'date', required: true },
      { k: 'bizId', label: 'Legat de evenimentul din Grădină', type: 'select', options: [{ value: '', label: '—' }, ...s.biz.filter((b) => b.date >= addDays(today(), -30)).map((b) => ({ value: b.id, label: `${fmtDate(b.date)} · ${b.title}` }))] },
      { k: 'template', label: 'Șablon (zile față de eveniment | sarcină)', type: 'textarea', hint: 'Număr negativ = înainte, 0 = în ziua evenimentului, 1 = după' },
    ],
    init: () => ({ kind: 'botez', template: EVENT_TPL }),
    name: (r) => r.title,
    line: (r, c) => { const ids = (r.taskIds || []) as string[]; const ts = c.s.tasks.filter((t) => ids.includes(t.id)); return join(r.date && fd(r.date), r.kind, ts.length ? `${ts.filter((t) => t.done).length}/${ts.length} sarcini făcute` : 'sarcinile nu sunt generate'); },
    badge: (r) => due(r.date),
    sort: byDate('date'),
    acts: (r, c) => {
      const ids = (r.taskIds || []) as string[];
      const gen = () => {
        const tpl = lines(r.template).map((l) => { const [o, ...t] = l.split('|'); return { off: n(o), title: t.join('|').trim() }; }).filter((x) => x.title);
        const newIds: string[] = [];
        c.update((d) => {
          for (const x of tpl) { const id = uid(); newIds.push(id); d.tasks.push({ id, title: `${x.title} · ${r.title}`, cat: 'gradina', priority: 2, due: addDays(r.date, x.off), recurrence: 'none', subtasks: [], done: false, order: Date.now(), createdAt: new Date().toISOString() } as Task); }
          const e = (d.col.events || []).find((y) => y.id === r.id); if (e) { e.taskIds = newIds; e.genDate = r.date; }
        });
        c.toast(`${tpl.length} sarcini create în Task Manager`);
      };
      return ids.length ? [
        ...(r.genDate && r.genDate !== r.date ? [{ label: 'Recalculează termenele deschise', tone: 'primary' as const, run: () => {
          const shift = diffDays(r.genDate, r.date);
          c.update((d) => { for (const t of d.tasks) if (ids.includes(t.id) && !t.done && t.due) t.due = addDays(t.due, shift); const e = (d.col.events || []).find((y) => y.id === r.id); if (e) e.genDate = r.date; });
          c.toast(`Termene mutate cu ${shift} zile`);
        } }] : []),
        { label: 'Vezi sarcinile', run: () => { location.hash = '#tasks'; } },
      ] : [{ label: 'Generează sarcinile', tone: 'primary', run: gen }];
    },
  },
  {
    key: 'garden', title: 'Smart Garden', sub: 'Udare, tuns, tratamente — cu programare automată', icon: Sprout, color: '#30D158', group: 'Grădina cu Trandafiri', sec: '56',
    fields: () => [
      { k: 'zone', label: 'Plantă / zonă', type: 'text', required: true, placeholder: 'ex. Trandafiri intrare' },
      { k: 'kind', label: 'Lucrare', type: 'select', options: opts('udare', 'tuns', 'fertilizare', 'tratament', 'semănat', 'plantat', 'recoltare', 'altele') },
      { k: 'last', label: 'Ultima dată', type: 'date' },
      { k: 'every', label: 'La fiecare (zile)', type: 'number' },
      { k: 'next', label: 'Următoarea', type: 'date', hint: 'Se calculează din ultima dată + interval dacă e goală' },
      { k: 'photo', label: 'Fotografie', type: 'image' },
      { k: 'notes', label: 'Note (produs, doză)', type: 'textarea' },
    ],
    init: () => ({ kind: 'udare', last: today() }),
    name: (r) => `${r.kind ? r.kind[0].toUpperCase() + r.kind.slice(1) : 'Lucrare'} · ${r.zone}`,
    line: (r) => join(r.last && `ultima ${fd(r.last)}`, r.every && `la ${r.every} zile`, r.next && `următoarea ${fd(r.next)}`),
    badge: (r) => due(r.next),
    sort: byDate('next'),
    beforeSave: (r) => (!r.next && r.last && n(r.every) ? { ...r, next: addDays(r.last, n(r.every)) } : r),
    acts: (r, c) => [{ label: 'Făcut azi', tone: 'primary', run: () => { c.patch(r.id, { last: today(), next: n(r.every) ? addDays(today(), n(r.every)) : '' }); c.toast('Bifat'); } }],
  },

  /* ---------- Bani ---------- */
  {
    key: 'annual', title: 'Cheltuieli anuale repartizate', sub: 'RCA, revizii, abonamente anuale — cât pui deoparte lunar', icon: CalendarRange, color: '#FF9F0A', group: 'Bani', sec: '91',
    fields: () => [
      { k: 'title', label: 'Plată', type: 'text', required: true, placeholder: 'ex. RCA' },
      { k: 'amount', label: 'Sumă totală (lei)', type: 'number', required: true },
      { k: 'due', label: 'Scadență', type: 'date', required: true },
      { k: 'reserved', label: 'Deja rezervat (lei)', type: 'number' },
      { k: 'paid', label: 'Plătit efectiv', type: 'toggle' },
    ],
    init: () => ({ reserved: 0 }),
    name: (r) => r.title,
    line: (r, c) => { const m = annualMonthly(r); return join(money(n(r.amount), c.P), `rezervat ${money(n(r.reserved), c.P)}`, r.paid ? 'plătit' : `${money(m.perMonth, c.P)}/lună × ${m.months}`, fd(r.due)); },
    badge: (r) => (r.paid ? { t: 'plătit', c: '#30D158' } : due(r.due)),
    done: (r) => !!r.paid,
    sort: byDate('due'),
    top: (c) => {
      const open = c.rows.filter((r) => !r.paid);
      const per = open.reduce((a, r) => a + annualMonthly(r).perMonth, 0);
      const res = open.reduce((a, r) => a + n(r.reserved), 0);
      return open.length ? <div className="text-[14px]">De pus deoparte luna aceasta: <b className="num">{money(per, c.P)}</b> <span className="text-mute">· rezervat până acum {money(res, c.P)}</span></div> : null;
    },
    acts: (r, c) => r.paid ? [{ label: 'Următorul an', run: () => c.patch(r.id, { paid: false, reserved: 0, due: addMonths(r.due, 12) }) }] : [
      { label: 'Am rezervat contribuția lunii', tone: 'primary', run: () => c.patch(r.id, { reserved: Math.round((n(r.reserved) + annualMonthly(r).perMonth) * 100) / 100 }) },
      { label: 'Plătit', run: () => c.patch(r.id, { paid: true, paidAt: today() }) },
    ],
  },
  {
    key: 'reimb', title: 'Deconturi de recuperat', sub: 'Cheltuieli avansate pentru proiecte sau deplasări', icon: Receipt, color: '#64D2FF', group: 'Bani', sec: '94',
    fields: () => [
      { k: 'title', label: 'Descriere', type: 'text', required: true },
      { k: 'project', label: 'Proiect / deplasare', type: 'text' },
      { k: 'date', label: 'Data', type: 'date' },
      { k: 'amount', label: 'Sumă avansată (lei)', type: 'number', required: true },
      { k: 'recovered', label: 'Recuperat (lei)', type: 'number' },
      { k: 'status', label: 'Status', type: 'select', options: opts('De pregătit', 'Trimis', 'Decontat parțial', 'Închis') },
      { k: 'photo', label: 'Document', type: 'image' },
    ],
    init: () => ({ date: today(), status: 'De pregătit', recovered: 0 }),
    name: (r) => r.title,
    line: (r, c) => join(r.project, fd(r.date), `${money(n(r.recovered), c.P)} din ${money(n(r.amount), c.P)}`, r.status),
    badge: (r) => ({ t: r.status, c: r.status === 'Închis' ? '#30D158' : r.status === 'Decontat parțial' ? '#FFD60A' : '#64D2FF' }),
    done: (r) => r.status === 'Închis',
    sort: (a, b) => String(b.date).localeCompare(String(a.date)),
    top: (c) => {
      const rest = c.rows.reduce((a, r) => a + Math.max(0, n(r.amount) - n(r.recovered)), 0);
      return <div className="text-[14px]">De recuperat: <b className="num">{money(rest, c.P)}</b></div>;
    },
    acts: (r, c) => r.status === 'Închis' ? [] : [{ label: 'Înregistrează rambursare', tone: 'primary', run: () => {
      const v = prompt('Suma primită (lei)', String(Math.max(0, n(r.amount) - n(r.recovered)))); if (v == null) return;
      const rec = n(r.recovered) + n(v.replace(',', '.'));
      c.patch(r.id, { recovered: rec, status: rec >= n(r.amount) ? 'Închis' : 'Decontat parțial' });
    } }],
  },

  /* ---------- Organizare ---------- */
  {
    key: 'cases', title: 'Registrul lucrurilor de rezolvat', sub: 'Cereri, sesizări, comenzi întârziate — nr. dosar, termen', icon: FileSearch, color: '#FF453A', group: 'Organizare', sec: '78',
    fields: () => [
      { k: 'title', label: 'Ce trebuie rezolvat', type: 'text', required: true },
      { k: 'number', label: 'Număr înregistrare / dosar', type: 'text' },
      { k: 'contact', label: 'Interlocutor', type: 'text' },
      { k: 'phone', label: 'Telefon / e-mail', type: 'text' },
      { k: 'lastTalk', label: 'Ultima discuție', type: 'date' },
      { k: 'lastNote', label: 'Ce s-a discutat', type: 'textarea' },
      { k: 'nextCheck', label: 'Următoarea verificare / data promisă', type: 'date' },
      { k: 'status', label: 'Status', type: 'select', options: opts('deschis', 'în așteptare', 'rezolvat') },
      { k: 'photo', label: 'Document', type: 'image' },
    ],
    init: () => ({ status: 'deschis', lastTalk: today() }),
    name: (r) => r.title,
    line: (r) => join(r.number && `nr. ${r.number}`, r.contact, r.lastTalk && `discutat ${fd(r.lastTalk)}`, r.status),
    badge: (r) => (r.status === 'rezolvat' ? { t: 'rezolvat', c: '#30D158' } : due(r.nextCheck)),
    done: (r) => r.status === 'rezolvat',
    sort: byDate('nextCheck'),
    acts: (r, c) => r.status === 'rezolvat' ? [] : [
      { label: 'Copiază mesaj de revenire', run: () => {
        const t = `Bună ziua${r.contact ? `, ${r.contact}` : ''}. Revin cu privire la ${r.title}${r.number ? `, nr. ${r.number}` : ''}${r.lastTalk ? `, discutată pe ${fd(r.lastTalk)}` : ''}. Vă rog să-mi comunicați stadiul. Mulțumesc!`;
        navigator.clipboard?.writeText(t).then(() => c.toast('Mesaj copiat'), () => alert(t));
      } },
      { label: 'Am vorbit azi', run: () => { const nx = prompt('Următoarea verificare (AAAA-LL-ZZ)', addDays(today(), 7)); c.patch(r.id, { lastTalk: today(), ...(nx ? { nextCheck: nx } : {}) }); } },
      { label: 'Rezolvat', tone: 'primary', run: () => c.patch(r.id, { status: 'rezolvat', closed: today() }) },
    ],
  },
  {
    key: 'decisions', title: 'Jurnal de decizii', sub: 'Variante, criterii, motivul alegerii, reevaluare', icon: Lightbulb, color: '#FFD60A', group: 'Organizare', sec: '90',
    fields: () => [
      { k: 'title', label: 'Decizia', type: 'text', required: true, placeholder: 'ex. Alegerea furnizorului de sonorizare' },
      { k: 'date', label: 'Data', type: 'date' },
      { k: 'options', label: 'Variante analizate', type: 'textarea' },
      { k: 'criteria', label: 'Criterii', type: 'textarea' },
      { k: 'choice', label: 'Ce am ales', type: 'text' },
      { k: 'reason', label: 'De ce', type: 'textarea' },
      { k: 'promised', label: 'Cost / termen promis', type: 'text' },
      { k: 'review', label: 'Reevaluez la', type: 'date' },
      { k: 'actual', label: 'Cost / termen efectiv (după)', type: 'text' },
      { k: 'outcome', label: 'Observație ulterioară', type: 'textarea', hint: 'Evaluarea inițială rămâne neschimbată mai sus' },
      { k: 'photo', label: 'Document atașat', type: 'image' },
    ],
    init: () => ({ date: today() }),
    name: (r) => r.title,
    line: (r) => join(fd(r.date), r.choice && `ales: ${r.choice}`, r.actual && `efectiv: ${r.actual}`),
    badge: (r) => (r.outcome ? { t: 'reevaluat', c: '#30D158' } : due(r.review)),
    sort: (a, b) => String(b.date).localeCompare(String(a.date)),
  },
  {
    key: 'handover', title: 'Mă ocup eu', sub: 'Cine preia ce, între Paul și Elena — fără sarcini dublate', icon: Users2, color: '#BF5AF2', group: 'Familie', sec: '66',
    fields: () => [
      { k: 'title', label: 'Ce trebuie făcut', type: 'text', required: true, placeholder: 'ex. Ridic coletul de la easybox' },
      { k: 'who', label: 'Se ocupă', type: 'select', options: [{ value: '', label: '— nimeni încă —' }, { value: 'Paul', label: 'Paul' }, { value: 'Elena', label: 'Elena' }] },
      { k: 'due', label: 'Până la', type: 'date' },
      { k: 'notes', label: 'Detalii', type: 'textarea' },
    ],
    name: (r) => r.title,
    line: (r) => join(r.who ? `se ocupă ${r.who}` : 'nepreluat', r.due && `până ${fd(r.due)}`),
    badge: (r) => (r.done ? { t: 'făcut', c: '#30D158' } : !r.who ? { t: 'liber', c: '#FF9F0A' } : due(r.due)),
    done: (r) => !!r.done,
    acts: (r, c) => r.done ? [] : [
      ...(!r.who || r.who !== 'Paul' ? [{ label: 'Mă ocup eu', tone: 'primary' as const, run: () => { c.patch(r.id, { who: 'Paul', takenAt: today() }); c.toast('Preluat de tine'); } }] : []),
      ...(r.who === 'Paul' ? [{ label: 'Predau Elenei', run: () => c.patch(r.id, { who: 'Elena' }) }, { label: 'Pune în sarcinile mele', run: () => { c.update((d) => { d.tasks.push({ id: uid(), title: r.title, cat: 'family', priority: 2, due: r.due, recurrence: 'none', subtasks: [], done: false, order: d.tasks.length, createdAt: new Date().toISOString() }); }); c.toast('Adăugat în sarcini'); } }] : []),
      { label: 'Făcut', run: () => c.patch(r.id, { done: true, doneAt: today() }) },
    ],
  },
  {
    key: 'resume', title: 'Reluarea unui proiect', sub: 'Ultima decizie, ce e blocat, prima acțiune data viitoare', icon: RotateCcw, color: '#BF5AF2', group: 'Organizare', sec: '89',
    fields: (s) => [
      { k: 'project', label: 'Proiect', type: 'select', options: [{ value: '', label: '— alege —' }, ...(s.projectsP || []).map((p) => ({ value: p.name, label: p.name })), { value: 'Amenajări', label: 'Amenajări' }, { value: 'Altul', label: 'Altul' }] },
      { k: 'title', label: 'Unde am rămas', type: 'text', required: true },
      { k: 'decision', label: 'Ultima decizie', type: 'textarea' },
      { k: 'blocked', label: 'Ce a rămas blocat', type: 'textarea' },
      { k: 'url', label: 'Link relevant', type: 'url' },
      { k: 'next', label: 'Prima acțiune data viitoare', type: 'text' },
      { k: 'date', label: 'Data sesiunii', type: 'date' },
    ],
    init: () => ({ date: today() }),
    name: (r) => `${r.project ? `${r.project}: ` : ''}${r.title}`,
    line: (r) => join(fd(r.date), r.next && `următorul pas: ${r.next}`, r.blocked && `blocat: ${String(r.blocked).split('\n')[0]}`),
    sort: (a, b) => String(b.date).localeCompare(String(a.date)),
    acts: (r) => (r.url ? [{ label: 'Deschide linkul', run: () => openUrl(r.url) }] : []),
  },
  {
    key: 'library', title: 'Biblioteca personală', sub: 'Cărți, filme, cursuri — status și note', icon: BookOpen, color: '#BF5AF2', group: 'Organizare', sec: '53',
    fields: () => [
      { k: 'title', label: 'Titlu', type: 'text', required: true },
      { k: 'author', label: 'Autor / regizor', type: 'text' },
      { k: 'kind', label: 'Tip', type: 'select', options: opts('carte', 'audiobook', 'film', 'serial', 'curs', 'podcast', 'joc') },
      { k: 'status', label: 'Status', type: 'select', options: opts('de început', 'în curs', 'terminat', 'abandonat') },
      { k: 'rating', label: 'Notă (1–5)', type: 'number' },
      { k: 'lentTo', label: 'Împrumutat lui', type: 'text' },
      { k: 'photo', label: 'Copertă', type: 'image' },
      { k: 'notes', label: 'Note / citate', type: 'textarea' },
    ],
    init: () => ({ kind: 'carte', status: 'de început' }),
    name: (r) => r.title,
    line: (r) => join(r.author, r.kind, r.status, r.rating && '★'.repeat(Math.max(0, Math.min(5, n(r.rating))))),
    badge: (r) => (r.lentTo ? { t: `la ${r.lentTo}`, c: '#64D2FF' } : undefined),
    done: (r) => r.status === 'terminat' || r.status === 'abandonat',
  },
  {
    key: 'crm', title: 'Personal CRM', sub: 'Oameni importanți, ultima discuție, cât de des să vă auziți', icon: Contact, color: '#0A84FF', group: 'Organizare', sec: '57',
    fields: () => [
      { k: 'name', label: 'Nume', type: 'text', required: true },
      { k: 'relation', label: 'Relație', type: 'text', placeholder: 'prieten, furnizor, client Grădină' },
      { k: 'phone', label: 'Telefon', type: 'text' },
      { k: 'email', label: 'E-mail', type: 'text' },
      { k: 'birthday', label: 'Zi de naștere', type: 'date' },
      { k: 'lastContact', label: 'Ultima discuție', type: 'date' },
      { k: 'every', label: 'Vreau să vorbim o dată la (zile)', type: 'number' },
      { k: 'notes', label: 'Note (preferințe, copii, ce ați discutat)', type: 'textarea' },
    ],
    name: (r) => r.name,
    line: (r) => join(r.relation, r.lastContact && `ultima discuție ${fd(r.lastContact)}`, r.birthday && `ziua ${fmtDate(nextAnniversary(r.birthday))}`),
    badge: (r) => (r.lastContact && n(r.every) ? due(addDays(r.lastContact, n(r.every))) : r.birthday && daysUntil(nextAnniversary(r.birthday)) <= 14 ? due(nextAnniversary(r.birthday)) : undefined),
    acts: (r, c) => [
      ...(r.phone ? [
        { label: 'Sună', run: () => { location.href = `tel:${String(r.phone).replace(/\s/g, '')}`; } },
        { label: 'WhatsApp', run: () => openUrl(`https://wa.me/${String(r.phone).replace(/\D/g, '').replace(/^0/, '40')}`) },
      ] : []),
      ...(r.email ? [{ label: 'E-mail', run: () => { location.href = `mailto:${r.email}`; } }] : []),
      { label: 'Am vorbit azi', tone: 'primary' as const, run: () => c.patch(r.id, { lastContact: today() }) },
    ],
  },
];

/* ---------- utilitare pentru definiții ---------- */
COLS.push(...HEALTH_COLS);
export const COL_MAP: Record<string, ColDef> = Object.fromEntries(COLS.map((c) => [c.key, c]));
export const COL_GROUPS = [...new Set(COLS.map((c) => c.group))];

function offerTotal(r: Rec) { const base = n(r.materials) + n(r.labor) + n(r.transport); return base * (1 + n(r.vat) / 100); }
function score(r: Rec) { const v = (x: string) => (x === 'da' ? 2 : x === 'poate' ? 1 : x === 'nu' ? -3 : 0); return v(r.paul) + v(r.elena); }
function leaveDays(r: Rec) { return Math.max(0, workDays(r.start, r.end) - n(r.holidays)); }
export function annualMonthly(r: Rec) {
  const months = Math.max(1, (() => { if (!r.due) return 1; const a = parse(today()), b = parse(r.due); return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()); })());
  const left = Math.max(0, n(r.amount) - n(r.reserved));
  return { months, perMonth: Math.round((left / months) * 100) / 100 };
}
export function planRoute(r: Rec) {
  let t = (() => { const [h, m] = String(r.start || '09:00').split(':').map(Number); return h * 60 + (m || 0); })();
  const f = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const toM = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + (m || 0); };
  const stops: { name: string; arrive: string; stay: number; fixed?: string; wait?: number; late?: number }[] = []; const late: string[] = [];
  for (const l of lines(r.stops)) {
    const [name, drive, stay, fixed] = l.split('|').map((x) => x.trim());
    t += n(drive);
    const s: (typeof stops)[number] = { name, arrive: f(t), stay: n(stay) };
    if (fixed && /^\d{1,2}:\d{2}$/.test(fixed)) { const fx = toM(fixed); s.fixed = fixed; if (t < fx) { s.wait = fx - t; t = fx; } else if (t > fx) { s.late = t - fx; late.push(name); } }
    t += n(stay); stops.push(s);
  }
  return { stops, late, end: f(t) };
}
const EVENT_TPL = `-30 | Confirmare contract și avans
-14 | Confirmarea invitaților (număr final)
-10 | Personal: ospătari, bucătărie, curățenie
-7 | Meniul final și comanda de produse
-3 | Verificarea sistemului audio și a luminilor
-1 | Decor, mese, huse, inventar înainte
0 | Dimineața evenimentului: recepție marfă, verificare sală
1 | Închidere: inventar final, curățenie, încasare rest`;

function printAlbum(c: Ctx, year: string) {
  const rs = c.rows.filter((r) => String(r.date).startsWith(year) && r.album !== false).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const w = window.open('', '_blank'); if (!w) { c.toast('Permite ferestrele pop-up pentru PDF', 'error'); return; }
  const esc = (t: string) => String(t || '').replace(/[&<>]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m]!));
  Promise.all(rs.map((r) => (r.photo ? import('../lib/db').then((m) => (m as any).media.get(r.photo)).catch(() => undefined) : Promise.resolve(undefined)))).then((imgs) => {
    w.document.write(`<!doctype html><meta charset="utf-8"><title>Jurnalul lui Lucas ${year}</title><style>body{font-family:-apple-system,system-ui,sans-serif;max-width:720px;margin:24px auto;color:#111}h1{font-size:28px}article{page-break-inside:avoid;border-top:1px solid #ddd;padding:16px 0}img{max-width:100%;border-radius:12px;margin-top:8px}small{color:#666}p{white-space:pre-wrap}</style><h1>Jurnalul lui Lucas · ${year}</h1>${rs.map((r, i) => `<article><h2>${esc(r.title)}</h2><small>${fd(r.date)}${ageAt(lucasBirth(c.s), r.date) ? ` · Lucas avea ${ageAt(lucasBirth(c.s), r.date)}` : ''} · ${esc(r.kind || '')}</small><p>${esc(r.text || '')}</p>${imgs[i] ? `<img src="${imgs[i]}">` : ''}</article>`).join('')}<script>setTimeout(()=>print(),400)</script>`);
    w.document.close();
  });
}

function RecipesTop({ c }: { c: Ctx }) {
  const t = today(); const week = c.rows.filter((r) => r.day && r.day >= t && r.day <= addDays(t, 6)).sort((a, b) => String(a.day).localeCompare(String(b.day)));
  const missing = [...new Set(week.flatMap((r) => cookable(c.s, r).missing))];
  const now = c.rows.map((r) => ({ r, k: cookable(c.s, r) })).filter((x) => x.k.ings.length).sort((a, b) => a.k.missing.length - b.k.missing.length || n(a.r.minutes) - n(b.r.minutes));
  const quick = now.filter((x) => n(x.r.minutes) > 0 && n(x.r.minutes) <= 20 && !x.k.missing.length);
  const pantry = (c.s.col?.pantry || []) as Rec[];
  const lastCount = pantry.map((p) => p.counted).filter(Boolean).sort().slice(-1)[0];
  return (
    <div className="text-[13px] space-y-2">
      <div className="font-semibold">Meniul următoarelor 7 zile</div>
      {week.length ? week.map((r) => <div key={r.id} className="flex justify-between"><span>{fmtDate(r.day, { weekday: true })}{r.meal ? ` · ${r.meal}` : ''}</span><span>{r.title}{r.where ? ` · ${r.where}` : ''}</span></div>) : <div className="text-mute">Nicio masă planificată — setează „Planificată în ziua” la o rețetă</div>}
      {missing.length > 0 && (
        <div className="flex flex-wrap items-center gap-2"><span className="text-orange">Ingrediente lipsă: {missing.join(', ')}</span>
          <button className="h-8 px-3 rounded-xl bg-[var(--accent)] text-black font-semibold" onClick={() => { c.update((d) => { for (const t of missing) if (!d.shopping.some((x) => !x.done && x.title.toLowerCase() === t.toLowerCase())) d.shopping.push({ id: uid(), title: t, done: false, addedAt: new Date().toISOString() }); }); c.toast('Adăugate pe lista de cumpărături'); }}>Pe listă</button>
        </div>
      )}
      <div className="font-semibold pt-1">Ce putem găti cu ce avem</div>
      {now.length ? now.slice(0, 5).map(({ r, k }) => <div key={r.id} className="flex justify-between gap-2"><span>{r.title}{r.minutes ? ` · ${r.minutes} min` : ''}</span><span className={k.missing.length ? 'text-mute' : 'text-green'}>{k.missing.length ? `lipsesc: ${k.missing.join(', ')}` : 'ai tot'}</span></div>) : <div className="text-mute">Adaugă rețete cu ingrediente și produse în Cămară</div>}
      {quick.length > 0 && <div className="text-green">„Am 20 de minute”: {quick.map((x) => x.r.title).join(', ')}</div>}
      <div className="text-mute text-[12px]">{lastCount ? `Cămara actualizată ultima dată pe ${fmtDate(lastCount, { year: true })}` : 'Cămara nu are încă numărători'}</div>
    </div>
  );
}

export { pctText };
