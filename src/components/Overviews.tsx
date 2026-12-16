/* Panourile de sus în stilul din „POS_Daily_Design.pdf” — doar cu date reale; lipsurile se arată ca atare. */
import { useEffect, useState } from 'react';
import { CalendarDays, CloudRain, Check, ShoppingBasket, Heart, Home as HomeI, Car, FileText, BarChart3, Clock, TrendingUp, Cloud, Fuel, Package, Wallet, Zap, Flame, Droplets, Trash2, Target } from 'lucide-react';
import { useStore, useNow } from '../lib/store';
import { addDays, daysUntil, expandEvents, fmtDate, fmtDuration, fromMin, hm, LUNI, monthKey, nowTZ, parse, today, toMin, ZILE, ZILE_SCURT } from '../lib/date';
import { money, num } from '../lib/format';
import { go } from '../lib/router';
import { useWeather, wmo, rainFrom } from '../lib/weather';
import { allBiz, financeStats, todayTasks } from '../lib/insights';
import { useQuick } from './QuickAdd';
import { cx } from './ui';
import { CTA, DC, DTitle, Hero, ProgressCard, RowI, SecTitle, Tile, catColor } from './ds';
import type { AppState, Rec } from '../lib/types';

const N = (x: any) => (Number.isFinite(Number(x)) ? Number(x) : 0);
const col = (s: AppState, k: string) => (s.col?.[k] || []) as Rec[];
const catIcon = (c?: string, size = 19) => c === 'family' ? <Heart size={size} /> : c === 'gradina' ? <HomeI size={size} /> : c === 'shopping' ? <ShoppingBasket size={size} /> : c === 'car' ? <Car size={size} /> : c === 'work' ? <CalendarDays size={size} /> : <FileText size={size} />;
const greeting = (h: number) => (h >= 5 && h < 12 ? 'Bună dimineața' : h >= 12 && h < 18 ? 'Bună ziua' : 'Bună seara');
const dayHead = (d: string) => { const x = parse(d); return `${ZILE[x.getDay()]} ${x.getDate()} ${LUNI[x.getMonth()]}`; };

/* ---------- plecarea spre serviciu (casă → serviciu, ora dorită de sosire) ---------- */
function useDeparture(s: AppState) {
  const home = s.places.find((p) => p.kind === 'home'); const work = s.places.find((p) => p.kind === 'work');
  const [min, setMin] = useState<{ v: number; live: boolean } | null>(null);
  const ok = !!(home?.lat != null && work?.lat != null && work?.arriveBy);
  useEffect(() => {
    if (!ok) return;
    import('../pages/Traffic').then((m) => m.getRoute(home!, work!, s.settings.trafficEndpoint)).then((r) => setMin({ v: Math.ceil(r.durationMin + (r.delayMin || 0)), live: r.live })).catch(() => setMin(null));
  }, [ok, home?.lat, work?.lat]);
  if (!work?.arriveBy) return null;
  const workday = s.settings.workDays.includes(nowTZ().getDay());
  if (!workday) return null;
  const leave = min ? fromMin(toMin(work.arriveBy) - min.v - 5) : null;
  return { leave, arrive: work.arriveBy, min: min?.v, live: min?.live, name: work.name };
}

/* ---------- Azi ---------- */
export function TodayTop() {
  const { s } = useStore(); const now = useNow(30000); const t = today(); const nowM = toMin(hm(now));
  const tt = todayTasks(s); const dep = useDeparture(s);
  const { data: w } = useWeather(s.settings.city);
  const evs = expandEvents(s.events, t, t).filter((e) => !e.allDay && e.start && toMin(e.end || e.start) >= nowM).sort((a, b) => a.start!.localeCompare(b.start!));
  const timed = s.tasks.filter((x) => !x.done && !x.archived && x.due === t && x.time && toMin(x.time) >= nowM);
  const biz = allBiz(s).filter((b) => b.date === t && b.status !== 'anulat');
  const items = [
    ...evs.map((e) => ({ k: 'e' + e.id, time: e.start!, title: e.title, sub: [e.location, e.end && `${fmtDuration(toMin(e.end) - toMin(e.start!))}`].filter(Boolean).join(' · ') || 'Calendar', cat: e.cat, go: 'calendar' })),
    ...timed.map((x) => ({ k: 't' + x.id, time: x.time!, title: x.title, sub: 'Sarcină', cat: x.cat, go: 'tasks' })),
    ...biz.map((b) => ({ k: 'b' + b.id, time: b.time || '', title: b.title, sub: `Grădina${b.guests ? ` · ${b.guests} invitați` : ''}`, cat: 'gradina', go: 'business' })),
  ].sort((a, b) => a.time.localeCompare(b.time)).slice(0, 5);
  const shop = s.shopping.filter((x) => !x.done).length;
  const rain = w ? rainFrom(w) : null;
  const heroPast = dep?.leave && toMin(dep.leave) < nowM - 60;
  return (
    <div>
      <DTitle eyebrow={<>{dayHead(t)} / {s.settings.city.name}</>} title={<>{greeting(now.getHours())}, {s.settings.userName}</>} />
      {dep && !heroPast ? (
        <Hero label="Pleacă la" value={dep.leave || '—'} sub={dep.min ? `Spre ${dep.name.toLowerCase()} · ${dep.min} min${dep.live ? '' : ' (fără trafic)'}` : `Sosire dorită ${dep.arrive} · se calculează ruta`} pct={tt.total ? tt.pct : null} ringLabel="sarcini" onClick={() => go('traffic')} />
      ) : items[0] ? (
        <Hero label="Urmează" value={items[0].time || 'azi'} sub={items[0].title} pct={tt.total ? tt.pct : null} ringLabel="sarcini" onClick={() => go(items[0].go)} />
      ) : (
        <Hero label="Azi" value={tt.total ? `${tt.done} din ${tt.total}` : 'Zi liberă'} sub={tt.total ? 'sarcini rezolvate' : 'Nimic programat în calendar'} pct={tt.total ? tt.pct : null} ringLabel="sarcini" onClick={() => go('tasks')} />
      )}
      <div className="grid grid-cols-2 gap-2.5 mt-2.5">
        <Tile label="Vreme" icon={<Cloud size={18} />} color={DC.blue} value={w ? `${Math.round(w.current.temp)}°C` : '—'} sub={w ? (rain ? `Ploaie după ${rain.time.slice(11, 16)}` : wmo(w.current.code).label) : 'Se încarcă'} onClick={() => go('weather')} />
        <Tile label="Sarcini" icon={<Check size={18} />} color={DC.green} value={tt.total ? `${tt.done} din ${tt.total}` : '0'} sub={tt.total - tt.done ? `${tt.total - tt.done} de rezolvat` : shop ? `${shop} pe lista de cumpărături` : 'Nimic restant'} onClick={() => go('tasks')} />
      </div>
      {items.length > 0 && <>
        <SecTitle>Urmează astăzi</SecTitle>
        {items.map((x) => <RowI key={x.k} icon={catIcon(x.cat)} color={catColor(x.cat)} title={x.title} sub={x.sub} right={x.time} onClick={() => go(x.go)} />)}
      </>}
      <CTA onClick={() => go('x/sixty')}>Rezumat în 60 de secunde</CTA>
      <SecTitle>Widgeturile mele</SecTitle>
    </div>
  );
}

/* ---------- Agenda ---------- */
export function AgendaTop({ sel, setSel }: { sel: string; setSel: (d: string) => void }) {
  const { s } = useStore(); const t = today();
  const mon = addDays(t, -((parse(t).getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const evs = expandEvents(s.events, sel, sel).sort((a, b) => (a.start || '').localeCompare(b.start || ''));
  const biz = allBiz(s).filter((b) => b.date === sel && b.status !== 'anulat');
  const sat = addDays(mon, 5), sun = addDays(mon, 6);
  const wk = sel < sat ? [...expandEvents(s.events, sat, sun), ...allBiz(s).filter((b) => (b.date === sat || b.date === sun) && b.status !== 'anulat').map((b) => ({ id: b.id, title: b.title, occ: b.date, start: b.time, cat: 'gradina', location: 'Movilița' }) as any)] : [];
  return (
    <div className="mb-4">
      <DTitle eyebrow={`${LUNI[parse(sel).getMonth()]} ${parse(sel).getFullYear()}`} title="Agenda săptămânii" />
      <div className="grid grid-cols-7 gap-1.5 mb-1">
        {days.map((d) => { const n = expandEvents(s.events, d, d).length + allBiz(s).filter((b) => b.date === d && b.status !== 'anulat').length; return (
          <button key={d} onClick={() => setSel(d)} className={cx('rounded-[16px] h-[68px] flex flex-col items-center justify-center relative', d === sel ? 'bg-[#FF8A3D] text-black' : 'card')}>
            <span className={cx('text-[11px] font-bold', d === sel ? 'text-black/70' : 'text-mute')}>{ZILE_SCURT[parse(d).getDay()].slice(0, 1)}</span>
            <span className="text-[20px] font-bold num">{parse(d).getDate()}</span>
            {n > 0 && <span className={cx('absolute bottom-1.5 size-1 rounded-full', d === sel ? 'bg-black' : 'bg-[#FF8A3D]')} />}
          </button>
        ); })}
      </div>
      <SecTitle>{dayHead(sel)}</SecTitle>
      {evs.length + biz.length === 0 && <div className="text-[13.5px] text-mute mb-2">Nimic programat.</div>}
      {evs.map((e) => <RowI key={e.id + e.occ} icon={catIcon(e.cat)} color={catColor(e.cat)} title={e.title} sub={[e.location, e.notes].filter(Boolean).join(' · ') || (e.allDay ? 'Toată ziua' : e.end ? `până la ${e.end}` : '')} right={e.allDay ? 'zi' : e.start} />)}
      {biz.map((b) => <RowI key={b.id} icon={<HomeI size={19} />} color={DC.orange} title={b.title} sub={`Grădina · ${b.status}`} right={b.time || ''} onClick={() => go('business')} />)}
      {wk.length > 0 && <><SecTitle>În weekend</SecTitle>{wk.map((e: any) => <RowI key={e.id + e.occ} icon={catIcon(e.cat)} color={catColor(e.cat)} title={e.title} sub={[ZILE[parse(e.occ).getDay()], e.location].filter(Boolean).join(' · ')} right={e.start || ''} onClick={() => setSel(e.occ)} />)}</>}
      <CTA onClick={() => go('x/quick')}>Acțiuni rapide</CTA>
    </div>
  );
}

/* ---------- Acțiuni rapide (ecranul 03) ---------- */
export function QuickActions() {
  const q = useQuick();
  const rows: [string, string, any, () => void][] = [
    ['Sarcină', 'Adaugi o sarcină pentru azi', <Check size={19} />, () => q('task')],
    ['Cheltuială', 'Sumă, categorie, notă — intră în bugetul lunii', <BarChart3 size={19} />, () => q('expense')],
    ['Programare', 'Eveniment nou în agendă', <CalendarDays size={19} />, () => q('event')],
    ['Cumpărături', 'Pe lista comună', <ShoppingBasket size={19} />, () => q('shopping')],
    ['Alimentare', 'Litri, preț, kilometri', <Car size={19} />, () => q('fuel')],
    ['Notiță', 'Text liber, fixabil', <FileText size={19} />, () => q('note')],
    ['Scanează bon sau captură', 'Citire pe dispozitiv sau cu AI (cu acordul tău)', <Wallet size={19} />, () => q('scan')],
    ['Comandă rapidă', 'Scrii sau dictezi o propoziție', <Zap size={19} />, () => go('x/command')],
  ];
  return <div>{rows.map(([t, sub, ic, run]) => <RowI key={t} icon={ic} title={t} sub={sub} chevron onClick={run} />)}</div>;
}

/* ---------- Buget ---------- */
export function BudgetTop() {
  const { s } = useStore(); const P = s.settings.privacy; const f = financeStats(s); const t = today();
  const mon = addDays(t, -((parse(t).getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => { const d = addDays(mon, i); return { d, v: s.txs.filter((x) => x.type === 'expense' && x.date === d).reduce((a, x) => a + x.amount, 0) }; });
  const max = Math.max(1, ...week.map((x) => x.v)); const wsum = week.reduce((a, x) => a + x.v, 0);
  const cats = Object.entries(f.byCat).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const spentPct = f.hasBudget && f.budget > 0 ? Math.min(100, (f.expense / f.budget) * 100) : null;
  const colors = [DC.blue, DC.green, DC.orange, DC.violet, DC.mute];
  const m = parse(t);
  return (
    <div className="mb-5">
      <DTitle eyebrow={`${LUNI[m.getMonth()]} ${m.getFullYear()} / personal`} title="Bugetul lunii" />
      <Hero label="Disponibil" value={money(f.remaining, P)} sub={f.fromBalance ? 'Soldul de pe card' : `Din ${money(f.budget, P)} alocați`} pct={spentPct} ringLabel="cheltuit" />
      <div className="card rounded-[22px] p-4 mt-2.5">
        <div className="flex justify-between items-center"><span className="text-[15px] font-semibold">Cheltuieli săptămânale</span><span className="text-[14px] font-semibold text-[#FF8A3D] num">{money(wsum, P)}</span></div>
        <div className="flex items-end gap-2 h-[96px] mt-3">
          {week.map((x) => <div key={x.d} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5">
            <div className="w-full rounded-[8px]" style={{ height: `${Math.max(4, (x.v / max) * 72)}px`, background: x.d === t ? DC.orange : 'rgba(255,255,255,0.18)' }} title={money(x.v)} />
            <span className="text-[10.5px] font-bold text-mute">{ZILE_SCURT[parse(x.d).getDay()].slice(0, 1)}</span>
          </div>)}
        </div>
      </div>
      {cats.length > 0 && <>
        <SecTitle>Cheltuieli pe categorii</SecTitle>
        {cats.map(([c, v], i) => <RowI key={c} icon={<BarChart3 size={19} />} color={colors[i]} title={c} sub={`${s.txs.filter((x) => x.type === 'expense' && x.category === c && monthKey(x.date) === monthKey(t)).length} tranzacții luna aceasta`} right={money(v, P)} />)}
      </>}
    </div>
  );
}

/* ---------- Sarcini ---------- */
export function TasksTop() {
  const { s } = useStore(); const tt = todayTasks(s); const t = today();
  const left = tt.total - tt.done;
  return (
    <div className="mb-4">
      <DTitle eyebrow={dayHead(t)} title="Sarcinile mele" />
      <Hero label="Progres" value={tt.total ? `${tt.done} din ${tt.total}` : 'Nicio sarcină azi'} sub={tt.total ? (left ? `${left === 1 ? 'O sarcină rămasă' : `${left} sarcini rămase`}` : 'Toate rezolvate') : 'Adaugă cu butonul +'} pct={tt.total ? tt.pct : null} ringLabel="rezolvat" color={DC.green} />
    </div>
  );
}

/* ---------- Family Hub ---------- */
export function FamilyTop() {
  const { s } = useStore(); const t = today(); const nowM = toMin(hm(nowTZ()));
  const fam = expandEvents(s.events.filter((e) => e.cat === 'family'), t, addDays(t, 14)).filter((e) => e.occ > t || e.allDay || toMin(e.end || e.start || '23:59') >= nowM).sort((a, b) => (a.occ + (a.start || '')).localeCompare(b.occ + (b.start || '')));
  const next = fam[0];
  const shop = s.shopping.filter((x) => !x.done);
  const priceOf = (title: string) => N([...col(s, 'products'), ...col(s, 'prices')].find((p) => String(p.title).toLowerCase() === title.toLowerCase() && p.price)?.price);
  const est = shop.reduce((a, x) => a + priceOf(x.title), 0);
  const names = s.family.filter((m) => !/copil|fiu|fiic/i.test(m.role)).map((m) => m.name);
  return (
    <div className="mb-4">
      <DTitle eyebrow={`Spațiu comun / ${names.join(' și ') || 'familie'}`} title="Family Hub" />
      {next ? <Hero label={`${next.occ === t ? 'Astăzi' : fmtDate(next.occ, { weekday: true })}${next.start ? ` / ${next.start}` : ''}`} value={<span className="text-[28px]">{next.title}</span>} sub={[next.location, next.end && next.start && `${toMin(next.end) - toMin(next.start)} de minute`].filter(Boolean).join(' · ') || 'rezervat în calendar'} onClick={() => go('calendar')} />
        : <Hero label="Familie" value={<span className="text-[26px]">Nimic programat</span>} sub="Adaugă în calendar cu categoria Familie" onClick={() => go('calendar')} />}
      <div className="grid grid-cols-2 gap-2.5 mt-2.5">
        <Tile label="Cumpărături" icon={<ShoppingBasket size={18} />} color={DC.green} value={`${shop.length} ${shop.length === 1 ? 'produs' : 'produse'}`} sub="pe lista comună" onClick={() => go('h/cart')} />
        <Tile label="Estimare" icon={<BarChart3 size={18} />} color={DC.violet} value={est ? money(est, s.settings.privacy) : '—'} sub={est ? 'din prețurile salvate' : 'fără prețuri salvate'} onClick={() => go('h/cart')} />
      </div>
      {fam.length > 1 && <><SecTitle>Calendarul familiei</SecTitle>{fam.slice(1, 5).map((e) => <RowI key={e.id + e.occ} icon={<Heart size={19} />} color={DC.violet} title={e.title} sub={[e.occ === t ? 'Astăzi' : ZILE[parse(e.occ).getDay()], e.location].filter(Boolean).join(' · ')} right={e.start || ''} onClick={() => go('calendar')} />)}</>}
      <CTA onClick={() => go('h/cart')}>Vezi lista comună</CTA>
    </div>
  );
}

/* ---------- Grădina cu Trandafiri ---------- */
export function GardenTop() {
  const { s } = useStore(); const t = today();
  const next = allBiz(s).filter((b) => b.date >= t && b.status !== 'anulat').sort((a, b) => a.date.localeCompare(b.date))[0];
  const nextEv = expandEvents(s.events.filter((e) => e.cat === 'gradina'), t, addDays(t, 30))[0];
  const mov = s.locations.find((l) => /movili/i.test(l.name));
  const { data: w } = useWeather(mov);
  const load = col(s, 'loading').filter((r) => !r.done); const loadAll = col(s, 'loading');
  const loadDone = loadAll.filter((r) => r.done).length;
  const cons = s.shopping.filter((x) => !x.done && /gr[aă]din|metro/i.test(x.store || ''));
  const offers = col(s, 'offers').filter((r) => !r.done && !r.chosen);
  const target = nextEv && (!next || nextEv.occ <= next.date) ? { title: nextEv.title, date: nextEv.occ, time: nextEv.start, where: nextEv.location } : next ? { title: next.title, date: next.date, time: next.time, where: next.client } : null;
  const checks = [loadAll.length ? loadDone / loadAll.length : null, cons.length ? 0 : null].filter((x) => x != null) as number[];
  const ready = checks.length ? (checks.reduce((a, b) => a + b, 0) / checks.length) * 100 : null;
  return (
    <div className="mb-5">
      <DTitle eyebrow={`Movilița${target ? ` / ${fmtDate(target.date, { weekday: true })}` : ''}`} title="Grădina cu Trandafiri" />
      {target ? <Hero label={target.title} value={target.time || fmtDate(target.date)} sub={[target.date === t ? 'Astăzi' : `în ${daysUntil(target.date)} zile`, target.where].filter(Boolean).join(' · ')} pct={ready} ringLabel="pregătit" color={DC.green} />
        : <Hero label="Grădina" value={<span className="text-[26px]">Nimic programat</span>} sub="Niciun eveniment sau drum în calendar" />}
      <SecTitle>Înainte de plecare</SecTitle>
      <RowI icon={<ShoppingBasket size={19} />} title="Consumabile" sub={cons.length ? cons.slice(0, 3).map((x) => x.title).join(', ') : 'Nimic pe listă pentru Grădină / Metro'} right={cons.length ? `${cons.length} poz.` : '—'} onClick={() => go('h/cart')} />
      <RowI icon={<Car size={19} />} color={DC.blue} title="Încărcare mașină" sub={load.length ? load.slice(0, 2).map((r) => r.title).join(', ') : loadAll.length ? 'Totul încărcat' : 'Listă goală'} right={loadAll.length ? `${loadDone} / ${loadAll.length}` : '—'} onClick={() => go('m/loading')} />
      <RowI icon={<CloudRain size={19} />} color={DC.blue} title="Vreme la destinație" sub={w ? wmo(w.current.code).label : mov ? 'Se încarcă' : 'Movilița nu e în locații'} right={w ? `${Math.round(w.current.temp)}°C` : '—'} onClick={() => go('weather')} />
      <RowI icon={<FileText size={19} />} color={DC.green} title="Lucrări și oferte" sub={offers[0] ? `Verifică: ${offers[0].title}` : 'Nicio ofertă deschisă'} right={`${offers.length} ${offers.length === 1 ? 'ofertă' : 'oferte'}`} onClick={() => go('m/offers')} />
      <CTA onClick={() => go('projects')}>Deschide proiectele</CTA>
    </div>
  );
}

/* ---------- Garaj ---------- */
export function GarageTop() {
  const { s } = useStore(); const P = s.settings.privacy; const t = today(); const car = s.cars[0];
  if (!car) return <DTitle eyebrow="Mașinile mele" title="Garaj" />;
  const rev = car.services.find((x) => x.key === 'revizie' && x.nextKm) || car.services.find((x) => x.nextKm);
  const km = car.km || Math.max(0, ...car.fuelLogs.map((f) => f.km));
  const pct = rev?.nextKm && km ? Math.min(100, ((km - (rev.lastKm || 0)) / Math.max(1, rev.nextKm - (rev.lastKm || 0))) * 100) : null;
  const mk = monthKey(t);
  const cost = car.fuelLogs.filter((f) => monthKey(f.date) === mk).reduce((a, f) => a + f.price, 0) + car.expenses.filter((e) => monthKey(e.date) === mk).reduce((a, e) => a + e.amount, 0)
    + col(s, 'parking').filter((p) => monthKey(String(p.date || p.createdAt)) === mk).reduce((a, p) => a + N(p.cost), 0);
  const rov = car.docs.find((d) => d.key === 'rovinieta');
  const last = [...car.fuelLogs].sort((a, b) => b.date.localeCompare(a.date))[0];
  const load = col(s, 'loading').filter((r) => !r.done);
  return (
    <div className="mb-5">
      <DTitle eyebrow={`${car.name || car.make} / ${LUNI[parse(t).getMonth()]}`} title="Garaj" />
      <Hero label="Kilometraj" value={km ? `${num(km)} km` : '—'} sub={rev?.nextKm ? `${rev.label} la ${num(rev.nextKm)} km` : 'Setează kilometrajul următoarei revizii'} pct={pct} ringLabel="interval" />
      <SecTitle>Mașina mea</SecTitle>
      <RowI icon={<BarChart3 size={19} />} title={`Costuri în ${LUNI[parse(t).getMonth()].toLowerCase()}`} sub="Carburant, service și parcări" right={money(cost, P)} />
      <RowI icon={<Clock size={19} />} color={DC.blue} title="Rovinietă" sub={rov?.expires ? `Expiră la ${fmtDate(rov.expires, { year: true })}` : 'Data expirării nu e setată'} right={rov?.expires ? `${daysUntil(rov.expires)} zile` : '—'} />
      <RowI icon={<Fuel size={19} />} color={DC.green} title="Ultima alimentare" sub={last ? `${fmtDate(last.date)} · ${num(last.liters)} litri` : 'Nicio alimentare înregistrată'} right={last ? money(last.price, P) : '—'} />
      <RowI icon={<Package size={19} />} title="De încărcat" sub={load[0]?.title || 'Nimic de încărcat'} right={load.length ? `${load.length} rămase` : '—'} onClick={() => go('m/loading')} />
      <CTA onClick={() => go('traffic')}>Vezi deplasările</CTA>
    </div>
  );
}

/* ---------- Proiecte ---------- */
export function ProjectsTop({ onOpen }: { onOpen: (p: AppState['projectsP'][number]) => void }) {
  const { s } = useStore();
  const act = s.projectsP.filter((p) => p.status === 'activ');
  if (!act.length) return <DTitle eyebrow="Proiecte personale și digitale" title="Proiectele mele" />;
  const prog = (p: typeof act[0]) => p.progress ?? (p.milestones.length ? (p.milestones.filter((m) => m.done).length / p.milestones.length) * 100 : 0);
  const colors = [DC.orange, DC.blue, DC.green, DC.violet];
  return (
    <div className="mb-5">
      <DTitle eyebrow={`${act.length} ${act.length === 1 ? 'activ' : 'active'} / ${LUNI[parse(today()).getMonth()]}`} title="Proiectele mele" />
      {act.slice(0, 4).map((p, i) => <ProgressCard key={p.id} hero={i === 0} eyebrow={p.description?.split(/[.\n]/)[0].slice(0, 30) || 'Proiect'} title={p.name} pct={prog(p)} color={p.color || colors[i % 4]} next={p.milestones.find((m) => !m.done)?.title} onClick={() => onOpen(p)} />)}
      <CTA onClick={() => go('tasks')}>Vezi sarcinile de azi</CTA>
    </div>
  );
}

/* ---------- Locuință ---------- */
export function HomeTop() {
  const { s, update } = useStore(); const P = s.settings.privacy; const t = today(); const mk = monthKey(t);
  const bills = s.bills.filter((b) => monthKey(b.due) === mk || (!b.paid && b.due <= addDays(t, 31)));
  const total = bills.reduce((a, b) => a + b.amount, 0);
  const budget = N(s.settings.ext?.utilBudget);
  const gb = s.settings.garbage.find((g) => g.weekday === parse(t).getDay());
  const icon = (k: string) => /gaz/i.test(k) ? <Flame size={19} /> : /ap[aă]/i.test(k) ? <Droplets size={19} /> : /curent|electr/i.test(k) ? <Zap size={19} /> : <TrendingUp size={19} />;
  return (
    <div className="mb-5">
      <DTitle eyebrow={`${s.settings.city.name} / ${LUNI[parse(t).getMonth()]}`} title="Locuința" />
      <Hero label="Utilități" value={money(total, P)} sub={budget ? `Buget lunar de ${money(budget, P)}` : 'Atinge pentru a seta bugetul lunar'} pct={budget ? Math.min(100, (total / budget) * 100) : null} ringLabel="utilizat" color={DC.blue}
        onClick={() => { const v = prompt('Bugetul lunar pentru utilități (lei)', budget ? String(budget) : ''); if (v != null) update((d) => { d.settings.ext = { ...(d.settings.ext || {}), utilBudget: N(v.replace(',', '.')) }; }); }} />
      <SecTitle>Costuri și activități</SecTitle>
      {bills.map((b) => <RowI key={b.id} icon={icon(b.name + b.kind)} color={b.paid ? DC.green : DC.orange} title={b.name} sub={b.paid ? `Plătită${b.paidAt ? ` pe ${fmtDate(b.paidAt)}` : ''}` : `Scadentă pe ${fmtDate(b.due)}`} right={money(b.amount, P)} />)}
      {gb && <RowI icon={<Trash2 size={19} />} color={DC.green} title={gb.type || 'Deșeuri menajere'} sub={`În fiecare ${ZILE[gb.weekday].toLowerCase()}`} right="Astăzi" />}
      {!bills.length && !gb && <div className="text-[13.5px] text-mute">Nicio factură luna aceasta.</div>}
      <CTA onClick={() => go('finance')}>Deschide bugetul</CTA>
    </div>
  );
}

/* ---------- Obiective ---------- */
export function GoalsTop({ onOpen }: { onOpen: (id: string) => void }) {
  const { s } = useStore(); const P = s.settings.privacy;
  const goals = [...s.goals].sort((a, b) => a.priority - b.priority);
  if (!goals.length) return <DTitle eyebrow="Plan personal" title="Obiective" />;
  const g = goals[0]; const pc = (x: typeof g) => (x.target ? Math.min(100, (x.current / x.target) * 100) : 0);
  const val = (x: typeof g, v: number) => (/lei|ron/i.test(x.unit) ? money(v, P) : `${num(v)} ${x.unit}`);
  const colors = [DC.orange, DC.blue, DC.violet, DC.green];
  return (
    <div className="mb-5">
      <DTitle eyebrow={`Plan personal / ${parse(today()).getFullYear()}`} title="Obiective" />
      <Hero label={g.title} value={val(g, g.current)} sub={`Țintă de ${val(g, g.target)}${g.deadline ? ` · ${fmtDate(g.deadline, { year: true })}` : ''}`} pct={pc(g)} ringLabel="atins" color={DC.green} onClick={() => onOpen(g.id)} />
      {goals.length > 1 && <><SecTitle>Pe lista lui {s.settings.userName}</SecTitle>
        {goals.slice(1, 6).map((x, i) => <RowI key={x.id} icon={<Target size={19} />} color={colors[i % 4]} title={x.title} sub={x.milestones.find((m) => !m.done)?.title || x.category} right={`${Math.round(pc(x))}%`} onClick={() => onOpen(x.id)} />)}</>}
      <CTA onClick={() => go('projects')}>Compară proiectele</CTA>
    </div>
  );
}

