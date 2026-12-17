import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Car as CarIcon, Gauge, Route, Calculator, FileDown, MapPin, CircleDot, Warehouse, Flag } from 'lucide-react';
import { useStore } from '../lib/store';
import { avgConsumption } from '../lib/actions';
import { daysUntil, fmtDate, today, addMonths, monthKey, LUNI_SCURT, parse } from '../lib/date';
import { money, num } from '../lib/format';
import { openUrl } from '../lib/router';
import { Card, Btn, Section, FormSheet, Pill, Toggle, inputCls, cx, useToast } from './ui';
import type { Car, Tyre, TyreSets } from '../lib/types';

const N = (v: unknown) => { const n = Number(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };

function usePatch(car: Car) {
  const { update } = useStore();
  return (fn: (c: Car) => void) => update((d) => { const c = d.cars.find((x) => x.id === car.id); if (c) fn(c); });
}

/** Toate punctele de kilometraj cunoscute (alimentări, reparații, service, citiri manuale). */
function kmPoints(car: Car) {
  const p: { date: string; km: number }[] = [
    ...car.fuelLogs.map((l) => ({ date: l.date, km: l.km })),
    ...car.expenses.filter((e) => e.km).map((e) => ({ date: e.date, km: e.km! })),
    ...car.services.filter((x) => x.lastDate && x.lastKm).map((x) => ({ date: x.lastDate!, km: x.lastKm! })),
    ...(car.kmLog || []),
  ].filter((x) => x.km > 0 && x.date);
  return p.sort((a, b) => a.date.localeCompare(b.date) || a.km - b.km);
}

// ───────────────────────── Traseul de service (animat) ─────────────────────────

interface Sign { id: string; label: string; date: string; sub: string; done: boolean; color: string }
const season = (m: number) => (m <= 1 || m === 11 ? 'iarna' : m <= 4 ? 'primavara' : m <= 7 ? 'vara' : 'toamna');
const SKY: Record<string, [string, string, string]> = {
  iarna: ['#1B2A3D', '#2E4460', '#DCE7F2'],
  primavara: ['#1A2B22', '#29452F', '#7BC47F'],
  vara: ['#2B2416', '#4A3A1C', '#E3B04B'],
  toamna: ['#2D1E14', '#4B2C18', '#D9822B'],
};

export function ServiceRoad({ car }: { car: Car }) {
  const [sel, setSel] = useState<Sign | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const t = today();
  const signs = useMemo<Sign[]>(() => {
    const up: Sign[] = [
      ...car.docs.filter((d) => d.expires).map((d) => ({ id: 'd' + d.key, label: d.label, date: d.expires!, sub: `expiră ${fmtDate(d.expires!, { year: true })}`, done: false, color: '' })),
      ...car.services.filter((x) => x.nextDate).map((x) => ({ id: 's' + x.key, label: x.label, date: x.nextDate!, sub: `programat ${fmtDate(x.nextDate!, { year: true })}${x.nextKm ? ` sau la ${num(x.nextKm)} km` : ''}`, done: false, color: '' })),
    ].map((x) => { const dd = daysUntil(x.date); return { ...x, color: dd < 0 ? '#FF453A' : dd <= 7 ? '#FF453A' : dd <= 30 ? '#FF9F0A' : '#30D158' }; });
    const kmOnly = car.services.filter((x) => !x.nextDate && x.nextKm && car.km != null).map((x) => ({ id: 'k' + x.key, label: x.label, date: '9999', sub: `peste ${num(x.nextKm! - (car.km || 0))} km`, done: false, color: x.nextKm! - (car.km || 0) < 1000 ? '#FF9F0A' : '#64D2FF' }));
    const past: Sign[] = [
      ...car.services.filter((x) => x.lastDate).map((x) => ({ id: 'p' + x.key, label: x.label, date: x.lastDate!, sub: `făcut ${fmtDate(x.lastDate!, { year: true })}${x.lastKm ? ` la ${num(x.lastKm)} km` : ''}`, done: true, color: '#8E8E93' })),
      ...car.expenses.map((e) => ({ id: 'e' + e.id, label: e.title, date: e.date, sub: `${fmtDate(e.date, { year: true })}${e.km ? ` · ${num(e.km)} km` : ''}`, done: true, color: '#8E8E93' })),
    ].filter((x) => x.date <= t).sort((a, b) => a.date.localeCompare(b.date)).slice(-8);
    return [...past, ...[...up, ...kmOnly].sort((a, b) => a.date.localeCompare(b.date))];
  }, [car, t]);
  const pastN = signs.filter((x) => x.done).length;
  const STEP = 118, PAD = 70;
  const carX = PAD + pastN * STEP + (pastN ? 10 : 0);
  const width = Math.max(PAD * 2 + signs.length * STEP + 60, 360);
  const [c1, c2, accent] = SKY[season(parse(t).getMonth())];

  useEffect(() => { const el = box.current; if (el) el.scrollTo({ left: Math.max(0, carX - el.clientWidth / 2), behavior: 'smooth' }); }, [carX]);

  if (!signs.length) return null;
  return (
    <Section title={<span className="flex items-center gap-1.5"><Route size={13} />Traseul de service</span>}>
      <Card className="!p-0 overflow-hidden">
        <div ref={box} className="overflow-x-auto no-scrollbar" style={{ background: `linear-gradient(180deg, ${c1}, ${c2})` }}>
          <div className="relative h-[190px]" style={{ width }}>
            {/* dealuri în fundal */}
            <svg className="absolute inset-x-0 top-[34px]" width={width} height="70" preserveAspectRatio="none" viewBox={`0 0 ${width} 70`}>
              <path d={`M0 70 ${Array.from({ length: Math.ceil(width / 160) + 1 }, (_, i) => `Q ${i * 160 + 80} ${i % 2 ? 18 : 34} ${i * 160 + 160} 52`).join(' ')} L ${width} 70 Z`} fill={accent} opacity="0.16" />
            </svg>
            {/* drumul */}
            <div className="absolute inset-x-0 top-[118px] h-[46px] bg-[#1C1E22] border-y border-white/10" />
            <div className="absolute inset-x-0 top-[139px] h-[3px] road-dash" />
            {/* indicatoarele */}
            {signs.map((x, i) => {
              const left = PAD + i * STEP + (x.done ? 0 : 20);
              return (
                <motion.button key={x.id} onClick={() => setSel(sel?.id === x.id ? null : x)} initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 + i * 0.05, type: 'spring', stiffness: 260, damping: 18 }}
                  className="absolute top-[12px] w-[104px] flex flex-col items-center" style={{ left: left - 52 }}>
                  <div className={cx('rounded-xl px-2 py-1.5 text-center w-full border', sel?.id === x.id ? 'border-white' : 'border-white/10', x.done ? 'bg-[#2A2D33]/90' : 'bg-[#15171A]/95')} style={{ boxShadow: x.done ? undefined : `0 0 0 1px ${x.color}55, 0 6px 18px -8px ${x.color}` }}>
                    <div className="text-[11px] font-semibold leading-tight line-clamp-2" style={{ color: x.done ? '#C7C7CC' : x.color }}>{x.label}</div>
                    <div className="text-[10px] text-mute mt-0.5 tabular-nums">{x.date === '9999' ? x.sub : fmtDate(x.date)}</div>
                  </div>
                  <div className="w-[3px] h-[70px] rounded-b" style={{ background: x.done ? '#55585E' : x.color, opacity: 0.8 }} />
                </motion.button>
              );
            })}
            {/* mașina */}
            <motion.div className="absolute top-[116px] flex flex-col items-center" initial={{ left: -60 }} animate={{ left: carX - 22 }} transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}>
              <motion.div animate={{ y: [0, -1.5, 0] }} transition={{ repeat: Infinity, duration: 0.6 }} className="size-11 rounded-2xl bg-[var(--accent)] text-black grid place-items-center shadow-[0_8px_24px_-6px_var(--accent)]"><CarIcon size={22} /></motion.div>
              <div className="text-[10px] font-semibold mt-1 text-white/80">Azi</div>
            </motion.div>
          </div>
        </div>
        <div className="px-4 py-3 text-[12.5px] min-h-[44px]">
          {sel ? <><b>{sel.label}</b> <span className="text-mute">· {sel.sub}</span></> : <span className="text-mute">În stânga: ce s-a făcut. În dreapta: ce urmează. Atinge un indicator pentru detalii.</span>}
        </div>
      </Card>
    </Section>
  );
}

// ───────────────────────── Kilometraj ─────────────────────────

export function KmCard({ car }: { car: Car }) {
  const patch = usePatch(car); const toast = useToast();
  const pts = kmPoints(car);
  const months = Array.from({ length: 12 }, (_, i) => monthKey(addMonths(today().slice(0, 8) + '01', i - 11)));
  const maxIn = (mk: string) => { const xs = pts.filter((p) => monthKey(p.date) <= mk); return xs.length ? Math.max(...xs.map((p) => p.km)) : null; };
  const data = months.map((mk, i) => { const a = maxIn(mk), b = i ? maxIn(months[i - 1]) : pts.filter((p) => monthKey(p.date) < months[0]).reduce<number | null>((m, p) => Math.max(m ?? 0, p.km), null); return { mk, v: a != null && b != null ? Math.max(0, a - b) : 0 }; });
  const max = Math.max(1, ...data.map((d) => d.v));
  const year = data.filter((d) => d.mk.startsWith(today().slice(0, 4))).reduce((a, d) => a + d.v, 0);
  const avg = data.filter((d) => d.v > 0);
  const log = () => {
    const v = prompt('Kilometrajul de la bord acum:', car.km ? String(car.km) : '');
    if (v == null) return; const n = Math.round(N(v));
    if (!n) return toast('Valoare invalidă', 'error');
    if (car.km && n < car.km && !confirm(`Valoarea e mai mică decât ultima (${num(car.km)} km). O salvezi oricum?`)) return;
    patch((c) => { c.km = n; c.kmLog = [...(c.kmLog || []), { date: today(), km: n }]; });
    toast('Kilometraj actualizat');
  };
  return (
    <Section title={<span className="flex items-center gap-1.5"><Gauge size={13} />Kilometri parcurși</span>} action={<Btn size="sm" onClick={log}>Actualizează km</Btn>}>
      <Card>
        <div className="flex gap-6">
          <div><div className="text-[11px] text-mute">Anul acesta</div><div className="text-[20px] font-semibold tabular-nums">{num(year)} km</div></div>
          <div><div className="text-[11px] text-mute">Medie / lună activă</div><div className="text-[20px] font-semibold tabular-nums">{avg.length ? num(Math.round(avg.reduce((a, d) => a + d.v, 0) / avg.length)) : '—'} km</div></div>
        </div>
        {pts.length > 1 ? (
          <div className="flex items-end gap-1 h-24 mt-3">{data.map((d, i) => (
            <div key={d.mk} className="flex-1 flex flex-col items-center gap-1" title={`${num(d.v)} km`}>
              <motion.div className="w-full rounded-md bg-[#64D2FF]" initial={{ height: 2 }} animate={{ height: (d.v / max) * 70 + 2 }} transition={{ delay: i * 0.03, duration: 0.5 }} />
              <span className="text-[9.5px] text-mute">{LUNI_SCURT[parse(d.mk + '-01').getMonth()]}</span>
            </div>
          ))}</div>
        ) : <div className="text-[12.5px] text-mute mt-2">Graficul apare după cel puțin două citiri de kilometraj (alimentări, reparații sau „Actualizează km”).</div>}
      </Card>
    </Section>
  );
}

// ───────────────────────── Cost real + calculator drum ─────────────────────────

export function CostCard({ car }: { car: Car }) {
  const P = useStore().s.settings.privacy;
  const logs = [...car.fuelLogs].sort((a, b) => a.km - b.km);
  const span = logs.length > 1 ? logs[logs.length - 1].km - logs[0].km : 0;
  const fuelCost = logs.slice(1).reduce((a, l) => a + l.liters * l.price, 0);
  const svc = span ? car.expenses.filter((e) => e.date >= logs[0].date).reduce((a, e) => a + e.amount, 0) : 0;
  const per100 = span ? (fuelCost / span) * 100 : null;
  const per100s = span ? ((fuelCost + svc) / span) * 100 : null;
  const cons = avgConsumption(car);
  const lastPrice = [...car.fuelLogs].sort((a, b) => b.date.localeCompare(a.date))[0]?.price;
  const [dist, setDist] = useState('');
  const [c, setC] = useState(''); const [pr, setPr] = useState('');
  const [rt, setRt] = useState(false); const [withSvc, setWithSvc] = useState(false);
  const L = N(c) || cons || 0; const price = N(pr) || lastPrice || 0;
  const km = N(dist) * (rt ? 2 : 1);
  const trip = km && L && price ? (km * L / 100) * price + (withSvc && span ? (svc / span) * km : 0) : null;
  return (
    <Section title={<span className="flex items-center gap-1.5"><Calculator size={13} />Cost real și calculator de drum</span>}>
      <Card>
        <div className="grid grid-cols-2 gap-3">
          <div><div className="text-[11px] text-mute">Carburant / 100 km</div><div className="text-[18px] font-semibold tabular-nums">{per100 != null ? money(per100, P) : '—'}</div></div>
          <div><div className="text-[11px] text-mute">Cu service inclus / 100 km</div><div className="text-[18px] font-semibold tabular-nums">{per100s != null ? money(per100s, P) : '—'}</div></div>
        </div>
        {!span && <div className="text-[11.5px] text-mute mt-1">Apare după cel puțin două alimentări cu kilometraj.</div>}
        <div className="border-t border-line mt-3 pt-3 space-y-2">
          <div className="text-[13px] font-medium">Cât costă un drum?</div>
          <div className="grid grid-cols-3 gap-2">
            <input className={inputCls} inputMode="decimal" placeholder="Distanța km" value={dist} onChange={(e) => setDist(e.target.value)} />
            <input className={inputCls} inputMode="decimal" placeholder={cons ? `${cons.toFixed(1)} l/100` : 'l/100 km'} value={c} onChange={(e) => setC(e.target.value)} />
            <input className={inputCls} inputMode="decimal" placeholder={lastPrice ? `${lastPrice} lei/l` : 'lei/l'} value={pr} onChange={(e) => setPr(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-x-4"><Toggle label="Dus-întors" checked={rt} onChange={setRt} /><Toggle label="Cu service inclus" checked={withSvc} onChange={setWithSvc} /></div>
          {trip != null ? (
            <motion.div key={Math.round(trip)} initial={{ scale: 0.96, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} className="rounded-2xl bg-card2 p-3">
              <div className="text-[24px] font-semibold tabular-nums">{money(trip, P)}</div>
              <div className="text-[12px] text-mute">{num(km)} km · {L.toFixed(1)} l/100 km · {price} lei/l · ≈ {(km * L / 100).toFixed(1)} l</div>
            </motion.div>
          ) : <div className="text-[12px] text-mute">Scrie distanța. Consumul și prețul se completează din alimentările tale (le poți modifica).</div>}
        </div>
      </Card>
    </Section>
  );
}

// ───────────────────────── Anvelope roată cu roată ─────────────────────────

const POS = ['Față stânga', 'Față dreapta', 'Spate stânga', 'Spate dreapta'];
const SET_L = { vara: 'Vară', iarna: 'Iarnă' } as const;
const emptySets = (km?: number): TyreSets => ({ mounted: 'vara', mountKm: km, mountDate: today(), vara: [{}, {}, {}, {}], iarna: [{}, {}, {}, {}] });

export function Tyres({ car }: { car: Car }) {
  const patch = usePatch(car); const toast = useToast();
  const ty = car.tyres;
  const [tab, setTab] = useState<'vara' | 'iarna'>(ty?.mounted || 'vara');
  const [edit, setEdit] = useState<number | null>(null);
  const m = parse(today()).getMonth();
  const run = ty && ty.mounted === tab && car.km != null && ty.mountKm != null ? Math.max(0, car.km - ty.mountKm) : 0;
  const hint = ty ? (ty.mounted === 'vara' && (m >= 9 && m <= 11) ? 'Se apropie iarna — e momentul pentru anvelopele de iarnă.' : ty.mounted === 'iarna' && (m >= 2 && m <= 4) ? 'Primăvara — poți monta anvelopele de vară.' : '') : '';
  const swap = () => {
    if (!ty) return;
    const next = ty.mounted === 'vara' ? 'iarna' : 'vara';
    const place = prompt(`Unde depozitezi setul de ${SET_L[ty.mounted].toLowerCase()}?`, ty.storage?.place || 'Garaj');
    if (place == null) return;
    patch((c) => {
      const t = c.tyres!; const add = c.km != null && t.mountKm != null ? Math.max(0, c.km - t.mountKm) : 0;
      t[t.mounted] = t[t.mounted].map((w) => ({ ...w, km: (w.km || 0) + add }));
      t.storage = { place, since: today() }; t.mounted = next; t.mountKm = c.km; t.mountDate = today();
      const sv = c.services.find((x) => x.key === 'anvelope'); if (sv) { sv.lastDate = today(); sv.lastKm = c.km; }
    });
    setTab(next); toast(`Setul de ${SET_L[next].toLowerCase()} e montat`);
  };
  if (!ty) return (
    <Section title={<span className="flex items-center gap-1.5"><CircleDot size={13} />Anvelope</span>}>
      <Card><div className="text-[13px] text-mute">Ține evidența seturilor de vară și iarnă, roată cu roată: marcă, an, uzură, kilometri și unde e depozitat setul demontat.</div>
        <Btn variant="primary" className="mt-2" onClick={() => patch((c) => { c.tyres = emptySets(c.km); })}>Pornește evidența anvelopelor</Btn></Card>
    </Section>
  );
  const set = ty[tab];
  return (
    <Section title={<span className="flex items-center gap-1.5"><CircleDot size={13} />Anvelope</span>} action={<Btn size="sm" onClick={swap}>Montează setul de {ty.mounted === 'vara' ? 'iarnă' : 'vară'}</Btn>}>
      <Card>
        <div className="flex gap-1.5">{(['vara', 'iarna'] as const).map((k) => <button key={k} onClick={() => setTab(k)} className={cx('flex-1 h-9 rounded-xl text-[13px] font-medium', tab === k ? 'bg-ink text-black' : 'bg-card2 text-mute')}>{SET_L[k]}{ty.mounted === k ? ' · montat' : ''}</button>)}</div>
        {hint && <div className="text-[12px] text-orange mt-2">{hint}</div>}
        <div className="grid grid-cols-2 gap-2 mt-3">
          {set.map((w, i) => {
            const km = (w.km || 0) + run; const wear = w.wear ?? null;
            const col = wear == null ? '#8E8E93' : wear < 30 ? '#FF453A' : wear < 55 ? '#FF9F0A' : '#30D158';
            const old = w.year && parse(today()).getFullYear() - w.year >= 6;
            return (
              <button key={i} onClick={() => setEdit(i)} className="rounded-2xl bg-card2 border border-line p-3 text-left">
                <div className="text-[11px] text-mute">{POS[i]}</div>
                <div className="text-[14px] font-medium truncate">{w.brand || 'Necompletat'}</div>
                <div className="text-[11.5px] text-mute tabular-nums">{w.year ? `${w.year}${old ? ' · peste 6 ani' : ''}` : '—'} · {num(km)} km</div>
                <div className="h-1.5 rounded-full bg-black/40 mt-2 overflow-hidden"><motion.div className="h-full rounded-full" style={{ background: col }} initial={{ width: 0 }} animate={{ width: `${wear ?? 0}%` }} transition={{ duration: 0.7, delay: i * 0.06 }} /></div>
                <div className="text-[10.5px] text-mute mt-1">{wear == null ? 'Stare necompletată' : `Stare ${wear}%`}</div>
              </button>
            );
          })}
        </div>
        {ty.mounted !== tab && ty.storage?.place && <div className="text-[12.5px] mt-3 flex items-center gap-1.5"><Warehouse size={14} className="text-mute" />Depozitat: <b>{ty.storage.place}</b>{ty.storage.since ? <span className="text-mute"> din {fmtDate(ty.storage.since, { year: true })}</span> : null}</div>}
        {ty.mounted === tab && <div className="text-[12px] text-mute mt-3">Montat din {ty.mountDate ? fmtDate(ty.mountDate, { year: true }) : '—'}{run ? ` · ${num(run)} km de atunci` : ''}. Kilometrii se adaugă automat la setul montat.</div>}
      </Card>
      <FormSheet open={edit != null} onClose={() => setEdit(null)} title={`${SET_L[tab]} · ${edit != null ? POS[edit] : ''}`}
        fields={[{ k: 'brand', label: 'Marcă / model', type: 'text' }, { k: 'year', label: 'An fabricație (DOT)', type: 'number' }, { k: 'wear', label: 'Stare (% rămas, 100 = nouă)', type: 'number' }, { k: 'km', label: 'Kilometri parcurși până la montarea actuală', type: 'number' }, { k: 'all', label: 'Aplică marca și anul la toate cele 4', type: 'toggle' }]}
        initial={edit != null ? { ...set[edit] } : {}}
        onSave={(v: any) => patch((c) => {
          const t = c.tyres!; const w: Tyre = { brand: v.brand || undefined, year: v.year ? N(v.year) : undefined, wear: v.wear !== '' && v.wear != null ? Math.max(0, Math.min(100, N(v.wear))) : undefined, km: v.km ? N(v.km) : undefined };
          t[tab][edit!] = w;
          if (v.all) t[tab] = t[tab].map((x) => ({ ...x, brand: w.brand, year: w.year }));
        })} />
    </Section>
  );
}

// ───────────────────────── PDF + benzinării ─────────────────────────

export function exportServicePdf(car: Car, privacy: boolean) {
  const esc = (x: unknown) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
  const m = (n: number) => (privacy ? '•••' : `${n.toLocaleString('ro-RO', { maximumFractionDigits: 2 })} lei`);
  const rows = [
    ...car.services.filter((x) => x.lastDate).map((x) => ({ d: x.lastDate!, t: x.label, k: 'Service', km: x.lastKm, a: null as number | null })),
    ...car.expenses.map((e) => ({ d: e.date, t: e.title + (e.notes ? ` — ${e.notes}` : ''), k: e.kind, km: e.km, a: e.amount })),
  ].sort((a, b) => b.d.localeCompare(a.d));
  const fuel = car.fuelLogs.reduce((a, l) => a + l.liters * l.price, 0);
  const cons = avgConsumption(car);
  const html = `<!doctype html><html lang="ro"><head><meta charset="utf-8"><title>Istoric service ${esc(car.plate || car.make)}</title>
<style>body{font:13px -apple-system,Segoe UI,Roboto,sans-serif;color:#111;margin:28px}h1{font-size:20px;margin:0}small{color:#666}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #ddd;vertical-align:top}th{font-size:11px;text-transform:uppercase;color:#666}td.n{text-align:right;white-space:nowrap}.g{display:flex;gap:24px;margin-top:12px}</style></head><body>
<h1>Istoric service — ${esc(car.name || `${car.make} ${car.model}`)}</h1>
<small>${esc([car.make, car.model, car.plate, car.year, car.fuel].filter(Boolean).join(' · '))} · generat ${new Date().toLocaleDateString('ro-RO')}</small>
<div class="g"><div>Kilometraj: <b>${car.km != null ? num(car.km) + ' km' : '—'}</b></div><div>Consum mediu: <b>${cons ? cons.toFixed(1) + ' l/100 km' : '—'}</b></div><div>Carburant total: <b>${m(fuel)}</b></div></div>
<h3>Documente</h3><table><tr><th>Document</th><th>Expiră</th></tr>${car.docs.map((d) => `<tr><td>${esc(d.label)}</td><td>${d.expires ? fmtDate(d.expires, { year: true }) : '—'}</td></tr>`).join('')}</table>
<h3>Lucrări și reparații</h3><table><tr><th>Data</th><th>Lucrare</th><th>Tip</th><th>Km</th><th>Cost</th></tr>${rows.map((r) => `<tr><td>${fmtDate(r.d, { year: true })}</td><td>${esc(r.t)}</td><td>${esc(r.k)}</td><td class="n">${r.km ? num(r.km) : ''}</td><td class="n">${r.a != null ? m(r.a) : ''}</td></tr>`).join('') || '<tr><td colspan="5">Nicio lucrare înregistrată.</td></tr>'}</table>
<h3>Următoarele</h3><table>${car.services.filter((x) => x.nextDate || x.nextKm).map((x) => `<tr><td>${esc(x.label)}</td><td>${x.nextDate ? fmtDate(x.nextDate, { year: true }) : ''}${x.nextKm ? ` · la ${num(x.nextKm)} km` : ''}</td></tr>`).join('') || '<tr><td>—</td></tr>'}</table>
</body></html>`;
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  const doc = f.contentDocument!; doc.open(); doc.write(html); doc.close();
  setTimeout(() => { f.contentWindow?.focus(); f.contentWindow?.print(); setTimeout(() => f.remove(), 2000); }, 300);
}

export function GarageActions({ car }: { car: Car }) {
  const P = useStore().s.settings.privacy;
  return (
    <div className="flex flex-wrap gap-2 mb-5">
      <Btn size="sm" icon={<MapPin size={14} />} onClick={() => openUrl('https://www.google.com/maps/search/benzin%C4%83rie/')}>Benzinării în apropiere</Btn>
      <Btn size="sm" icon={<FileDown size={14} />} onClick={() => exportServicePdf(car, P)}>Istoric service PDF</Btn>
      {car.docs.some((d) => d.expires && daysUntil(d.expires) <= 30) && <Pill color="#FF9F0A"><Flag size={11} className="inline mr-1" />documente de reînnoit</Pill>}
    </div>
  );
}
