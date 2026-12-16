import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ArrowLeft, Check, MapPin, Search } from 'lucide-react';
import { useStore } from '../lib/store';
import { geocode } from '../lib/weather';
import { newCar, WIDGET_META, defaultLayouts } from '../lib/defaults';
import { uid } from '../lib/db';
import { today, ZILE } from '../lib/date';
import { Btn, Field, ImagePicker, inputCls, cx, ACCENTS, Toggle } from '../components/ui';
import { Logo } from '../components/Logo';
import type { Accent, GeoLoc, Member, Mode, WidgetType } from '../lib/types';

const STEPS = ['Bun venit', 'Profil', 'Locație', 'Program', 'Familie', 'Mașină', 'Obiective', 'Widgeturi', 'Temă'];

export default function Onboarding() {
  const { s, update } = useStore();
  const [i, setI] = useState(0);
  const [d, setD] = useState({
    userName: s.settings.userName, photoId: s.settings.photoId, city: s.settings.city, workAddress: s.places.find((p) => p.kind === 'work')?.address || '',
    homeAddress: s.places.find((p) => p.kind === 'home')?.address || '',
    workStart: s.settings.workStart, workEnd: s.settings.workEnd, workDays: s.settings.workDays, salaryDay: s.settings.salaryDay as number | undefined,
    family: s.family as Member[], anniversary: s.settings.anniversary || '',
    car: { make: '', model: '', plate: '', year: undefined as number | undefined, km: undefined as number | undefined },
    goals: [] as string[], goalText: '',
    widgets: Array.from(new Set(Object.values(s.layouts).flat().map((w) => w.type))) as WidgetType[],
    accent: s.settings.accent as Accent,
  });
  const [q, setQ] = useState(''); const [res, setRes] = useState<GeoLoc[]>([]);
  const P = (p: Partial<typeof d>) => setD({ ...d, ...p });

  const finish = () => update((st) => {
    Object.assign(st.settings, { userName: d.userName || 'Paul', photoId: d.photoId, city: d.city, workStart: d.workStart, workEnd: d.workEnd, workDays: d.workDays, salaryDay: d.salaryDay, anniversary: d.anniversary || undefined, accent: d.accent, onboarded: true });
    if (!st.locations.some((l) => l.id === d.city.id)) st.locations.unshift(d.city);
    const setPlace = (kind: 'home' | 'work', addr: string) => { const p = st.places.find((x) => x.kind === kind); if (p && addr !== p.address) { p.address = addr; p.lat = undefined; p.lon = undefined; } };
    setPlace('home', d.homeAddress); setPlace('work', d.workAddress);
    st.family = d.family.filter((m) => m.name.trim());
    if (d.car.make.trim()) st.cars.push(newCar({ ...d.car, name: `${d.car.make} ${d.car.model}`.trim() }));
    d.goals.forEach((g) => st.goals.push({ id: uid(), title: g, target: 100, current: 0, unit: '%', priority: 2, milestones: [], category: 'Personal', createdAt: today() }));
    const dl = defaultLayouts();
    (Object.keys(dl) as Mode[]).forEach((m) => { st.layouts[m] = dl[m].filter((w) => d.widgets.includes(w.type) || w.type === 'summary'); });
  });

  const steps = [
    <div key={0} className="text-center py-6">
      <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex justify-center mb-6"><Logo size={44} sub /></motion.div>
      <p className="text-[17px] text-ink/90 max-w-sm mx-auto">Sistemul tău personal de operare. Configurăm în câțiva pași — toate câmpurile sensibile sunt opționale, iar datele rămân pe dispozitiv.</p>
    </div>,
    <div key={1}>
      <Field label="Cum te numești?"><input className={inputCls} value={d.userName} onChange={(e) => P({ userName: e.target.value })} /></Field>
      <Field label="Fotografie (opțional)"><ImagePicker round value={d.photoId} onChange={(id) => P({ photoId: id })} /></Field>
    </div>,
    <div key={2}>
      <div className="rounded-2xl bg-card2 border border-line p-4 mb-3 flex items-center gap-3"><MapPin size={18} className="text-[var(--accent)]" /><div className="flex-1"><div className="font-medium">{d.city.name}</div><div className="text-[12px] text-mute">{d.city.admin}</div></div><Check size={18} className="text-green" /></div>
      <form onSubmit={async (e) => { e.preventDefault(); try { setRes(await geocode(q)); } catch { setRes([]); } }} className="flex gap-2 mb-2">
        <input className={inputCls} placeholder="Schimbă orașul…" value={q} onChange={(e) => setQ(e.target.value)} /><Btn type="submit" icon={<Search size={16} />} />
      </form>
      {res.map((r) => <button key={r.id} onClick={() => { P({ city: r }); setRes([]); }} className="w-full text-left rounded-2xl bg-card2/60 px-4 py-2.5 mb-1.5"><div>{r.name}</div><div className="text-[12px] text-mute">{r.admin}</div></button>)}
      <Field label="Adresa de acasă (opțional)"><input className={inputCls} value={d.homeAddress} onChange={(e) => P({ homeAddress: e.target.value })} /></Field>
      <Field label="Adresa serviciului (opțional)"><input className={inputCls} value={d.workAddress} onChange={(e) => P({ workAddress: e.target.value })} /></Field>
    </div>,
    <div key={3}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Început program"><input type="time" className={inputCls} value={d.workStart} onChange={(e) => P({ workStart: e.target.value })} /></Field>
        <Field label="Sfârșit program"><input type="time" className={inputCls} value={d.workEnd} onChange={(e) => P({ workEnd: e.target.value })} /></Field>
      </div>
      <Field label="Zile lucrătoare"><div className="flex gap-1.5">{[1, 2, 3, 4, 5, 6, 0].map((x) => <button key={x} onClick={() => P({ workDays: d.workDays.includes(x) ? d.workDays.filter((y) => y !== x) : [...d.workDays, x] })} className={cx('flex-1 h-10 rounded-xl text-[13px]', d.workDays.includes(x) ? 'bg-ink text-black' : 'bg-card2 text-mute')}>{ZILE[x].slice(0, 2)}</button>)}</div></Field>
      <Field label="Ziua salariului (opțional)"><input type="number" inputMode="numeric" min={1} max={31} className={inputCls} value={d.salaryDay ?? ''} onChange={(e) => P({ salaryDay: e.target.value ? Number(e.target.value) : undefined })} /></Field>
    </div>,
    <div key={4}>
      {d.family.map((m, k) => (
        <div key={m.id} className="grid grid-cols-[1fr_1fr] gap-2 mb-2">
          <input className={inputCls} value={m.name} placeholder={m.role ? `Nume (${m.role})` : "Nume"} onChange={(e) => P({ family: d.family.map((x, j) => (j === k ? { ...x, name: e.target.value } : x)) })} />
          <input type="date" className={inputCls} value={m.birth || ''} onChange={(e) => P({ family: d.family.map((x, j) => (j === k ? { ...x, birth: e.target.value || undefined } : x)) })} />
        </div>
      ))}
      <Btn size="sm" variant="ghost" onClick={() => P({ family: [...d.family, { id: uid(), name: '', role: '' }] })}>+ Adaugă membru</Btn>
      <Field label="Aniversarea căsătoriei (opțional)"><input type="date" className={inputCls} value={d.anniversary} onChange={(e) => P({ anniversary: e.target.value })} /></Field>
    </div>,
    <div key={5}>
      <p className="text-[13px] text-mute mb-3">Opțional — poți adăuga mașina și mai târziu în My Garage.</p>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Marcă"><input className={inputCls} value={d.car.make} onChange={(e) => P({ car: { ...d.car, make: e.target.value } })} /></Field>
        <Field label="Model"><input className={inputCls} value={d.car.model} onChange={(e) => P({ car: { ...d.car, model: e.target.value } })} /></Field>
        <Field label="Nr. înmatriculare"><input className={inputCls} value={d.car.plate} onChange={(e) => P({ car: { ...d.car, plate: e.target.value } })} /></Field>
        <Field label="An"><input type="number" className={inputCls} value={d.car.year ?? ''} onChange={(e) => P({ car: { ...d.car, year: e.target.value ? Number(e.target.value) : undefined } })} /></Field>
      </div>
      <Field label="Kilometraj"><input type="number" className={inputCls} value={d.car.km ?? ''} onChange={(e) => P({ car: { ...d.car, km: e.target.value ? Number(e.target.value) : undefined } })} /></Field>
    </div>,
    <div key={6}>
      <p className="text-[13px] text-mute mb-3">Alege sau scrie obiectivele personale (opțional).</p>
      <div className="flex flex-wrap gap-2 mb-3">{['Amenajarea curții', 'Finalizarea foișorului', 'Economii pentru vacanță', 'Rambursare anticipată credit', 'Dezvoltarea proiectelor personale', 'Achiziții tehnologice'].map((g) => (
        <button key={g} onClick={() => P({ goals: d.goals.includes(g) ? d.goals.filter((x) => x !== g) : [...d.goals, g] })} className={cx('h-9 px-3.5 rounded-full text-[13px] border', d.goals.includes(g) ? 'bg-[var(--accent)] text-black border-transparent' : 'border-line text-mute')}>{g}</button>
      ))}</div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (d.goalText.trim()) P({ goals: [...d.goals, d.goalText.trim()], goalText: '' }); }}><input className={inputCls} placeholder="Alt obiectiv" value={d.goalText} onChange={(e) => P({ goalText: e.target.value })} /><Btn type="submit">Adaugă</Btn></form>
      {d.goals.filter((g) => !['Amenajarea curții', 'Finalizarea foișorului', 'Economii pentru vacanță', 'Rambursare anticipată credit', 'Dezvoltarea proiectelor personale', 'Achiziții tehnologice'].includes(g)).map((g) => <div key={g} className="text-[13px] mt-1">• {g}</div>)}
    </div>,
    <div key={7} className="space-y-0.5 max-h-[50dvh] overflow-y-auto">
      {(Object.keys(WIDGET_META) as WidgetType[]).filter((t) => t !== 'summary').map((t) => <Toggle key={t} checked={d.widgets.includes(t)} onChange={(v) => P({ widgets: v ? [...d.widgets, t] : d.widgets.filter((x) => x !== t) })} label={WIDGET_META[t].title} hint={WIDGET_META[t].desc} />)}
    </div>,
    <div key={8}>
      <p className="text-[13px] text-mute mb-4">Culoarea de accent a interfeței. O poți schimba oricând.</p>
      <div className="flex gap-4 justify-center">{(Object.keys(ACCENTS) as Accent[]).map((a) => <button key={a} onClick={() => { P({ accent: a }); document.documentElement.style.setProperty('--accent', ACCENTS[a]); }} className={cx('size-14 rounded-full border-[3px] transition-transform', d.accent === a ? 'border-ink scale-110' : 'border-transparent')} style={{ background: ACCENTS[a] }} />)}</div>
    </div>,
  ];

  return (
    <div className="min-h-[100dvh] flex flex-col max-w-lg mx-auto px-5 pt-safe pb-safe relative z-[1]">
      <div className="flex gap-1 mt-4 mb-6">{STEPS.map((_, k) => <div key={k} className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden"><motion.div className="h-full bg-[var(--accent)]" animate={{ width: k <= i ? '100%' : '0%' }} /></div>)}</div>
      <div className="text-[12px] text-mute uppercase tracking-[0.2em]">Pasul {i + 1} din {STEPS.length}</div>
      <h1 className="text-[30px] font-bold tracking-tight mb-5">{STEPS[i]}</h1>
      <div className="flex-1">
        <AnimatePresence mode="wait"><motion.div key={i} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.22 }}>{steps[i]}</motion.div></AnimatePresence>
      </div>
      <div className="flex gap-2 py-4">
        {i > 0 && <Btn icon={<ArrowLeft size={16} />} onClick={() => setI(i - 1)}>Înapoi</Btn>}
        {i > 0 && i < STEPS.length - 1 && <Btn variant="ghost" onClick={() => setI(i + 1)}>Omite</Btn>}
        <Btn variant="primary" className="flex-1" onClick={() => (i === STEPS.length - 1 ? finish() : setI(i + 1))} icon={i === STEPS.length - 1 ? <Check size={18} /> : <ArrowRight size={18} />}>{i === 0 ? 'Începe' : i === STEPS.length - 1 ? 'Gata' : 'Continuă'}</Btn>
      </div>
    </div>
  );
}
