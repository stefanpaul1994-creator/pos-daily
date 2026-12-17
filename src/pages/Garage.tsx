import { useState } from 'react';
import { GarageTop } from '../components/Overviews';
import { LineChart, Line, XAxis, Tooltip, ResponsiveContainer, YAxis } from 'recharts';
import { Plus, Pencil, Fuel, Wrench, ShieldCheck, Bell, Car as CarIcon, Trash2, Gauge } from 'lucide-react';
import { useStore } from '../lib/store';
import { newCar } from '../lib/defaults';
import { A, avgConsumption } from '../lib/actions';
import { daysUntil, fmtDate, today, zile } from '../lib/date';
import { money, num, sum } from '../lib/format';
import { uid } from '../lib/db';
import { go } from '../lib/router';
import { PageHeader, Card, IconBtn, Btn, FormSheet, Section, Row, DaysBadge, Empty, Img, Pill, useToast } from '../components/ui';
import { useQuick } from '../components/QuickAdd';
import { ServiceRoad, KmCard, CostCard, Tyres, GarageActions } from '../components/GarageExtras';
import type { Car, CarExpense } from '../lib/types';

const carFields = [
  { k: 'photoId', label: 'Fotografie', type: 'image' as const },
  { k: 'name', label: 'Nume afișat', type: 'text' as const, placeholder: 'ex. Mașina mea' },
  { k: 'make', label: 'Marcă', type: 'text' as const, required: true },
  { k: 'model', label: 'Model', type: 'text' as const },
  { k: 'plate', label: 'Număr de înmatriculare', type: 'text' as const },
  { k: 'year', label: 'An fabricație', type: 'number' as const },
  { k: 'km', label: 'Kilometraj', type: 'number' as const },
  { k: 'fuel', label: 'Combustibil', type: 'select' as const, options: ['Benzină', 'Motorină', 'GPL', 'Hibrid', 'Electric'].map((x) => ({ value: x, label: x })) },
];

export default function Garage({ sub }: { sub: string[] }) {
  const { s, update } = useStore();
  const [adding, setAdding] = useState(false);
  const [alerts, setAlerts] = useState(false);
  const car = sub[0] ? s.cars.find((c) => c.id === sub[0]) : undefined;
  if (car) return <CarDetail car={car} />;
  return (
    <div>
      <PageHeader bare title="My Garage" subtitle={`${s.cars.length} ${s.cars.length === 1 ? 'mașină' : 'mașini'}`} backTo="more" actions={<>
        <IconBtn label="Avertizări" onClick={() => setAlerts(true)}><Bell size={17} /></IconBtn>
        <IconBtn label="Mașină nouă" active onClick={() => setAdding(true)}><Plus size={18} /></IconBtn>
      </>} />
      <GarageTop />
      <div className="grid md:grid-cols-2 gap-3">
        {s.cars.map((c) => {
          const next = [...c.docs.filter((d) => d.expires).map((d) => ({ l: d.label, d: d.expires! })), ...c.services.filter((x) => x.nextDate).map((x) => ({ l: x.label, d: x.nextDate! }))].sort((a, b) => a.d.localeCompare(b.d)).slice(0, 3);
          return (
            <Card key={c.id} onClick={() => go(`garage/${c.id}`)} className="!p-0">
              {c.photoId ? <Img id={c.photoId} className="w-full h-40" /> : <div className="h-28 grid place-items-center bg-card2 text-mute"><CarIcon size={36} /></div>}
              <div className="p-4">
                <div className="flex items-center gap-2"><div className="flex-1"><div className="font-semibold text-[17px]">{c.name || `${c.make} ${c.model}`}</div><div className="text-[12px] text-mute">{[c.plate, c.year, c.km != null ? `${num(c.km)} km` : ''].filter(Boolean).join(' · ')}</div></div>{c.plate && <span className="num text-[12px] border border-line rounded-lg px-2 py-1">{c.plate}</span>}</div>
                <div className="space-y-1.5 mt-3">{next.map((n) => <div key={n.l} className="flex justify-between items-center text-[13px]"><span>{n.l}</span><DaysBadge days={daysUntil(n.d)} /></div>)}</div>
                {!next.length && <div className="text-[12px] text-mute mt-2">Completează datele de expirare (RCA, ITP, rovinietă…)</div>}
              </div>
            </Card>
          );
        })}
      </div>
      {!s.cars.length && <Empty icon={<CarIcon size={20} />} title="Nicio mașină" text="Adaugă mașina pentru a urmări expirările și consumul." action={<Btn variant="primary" onClick={() => setAdding(true)}>Adaugă mașina</Btn>} />}
      <FormSheet open={adding} onClose={() => setAdding(false)} title="Mașină nouă" fields={carFields} initial={{ fuel: 'Benzină' }}
        onSave={(v: any) => update((d) => { d.cars.push(newCar(v)); })} />
      <FormSheet open={alerts} onClose={() => setAlerts(false)} title="Avertizări expirare"
        fields={[{ k: 'days', label: 'Zile înainte de expirare (separate prin virgulă)', type: 'text', hint: 'Implicit: 30, 15, 7, 1' }]}
        initial={{ days: s.settings.alertDays.join(', ') }}
        onSave={(v: any) => update((d) => { const a = String(v.days).split(/[,\s]+/).map(Number).filter((x) => x > 0).sort((x, y) => y - x); d.settings.alertDays = a.length ? a : [30, 15, 7, 1]; })} />
    </div>
  );
}

function CarDetail({ car }: { car: Car }) {
  const { s, update } = useStore();
  const q = useQuick(); const toast = useToast();
  const [sheet, setSheet] = useState<null | { k: 'edit' | 'doc' | 'svc' | 'exp' | 'fuel'; item?: any }>(null);
  const close = () => setSheet(null);
  const P = s.settings.privacy;
  const cons = avgConsumption(car);
  const fuelCost = sum(car.fuelLogs, (l) => l.liters * l.price);
  const expCost = sum(car.expenses, (e) => e.amount);
  const yr = today().slice(0, 4);
  const yearCost = sum(car.fuelLogs.filter((l) => l.date.startsWith(yr)), (l) => l.liters * l.price) + sum(car.expenses.filter((e) => e.date.startsWith(yr)), (e) => e.amount);
  const series = [...car.fuelLogs].sort((a, b) => a.date.localeCompare(b.date)).map((l) => ({ d: fmtDate(l.date), price: l.price }));
  const patchCar = (fn: (c: Car) => void) => update((d) => { const c = d.cars.find((x) => x.id === car.id); if (c) fn(c); });

  return (
    <div>
      <PageHeader title={car.name || `${car.make} ${car.model}`} subtitle={[car.plate, car.fuel].filter(Boolean).join(' · ')} backTo="garage" actions={<IconBtn label="Editează" onClick={() => setSheet({ k: 'edit' })}><Pencil size={16} /></IconBtn>} />
      {car.photoId && <Img id={car.photoId} className="w-full h-52 md:h-72 rounded-[26px] mb-4" />}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <Card><div className="text-[11px] text-mute flex items-center gap-1"><Gauge size={12} />Kilometraj</div><div className="num text-[20px] font-semibold">{car.km != null ? num(car.km) : '—'}</div></Card>
        <Card><div className="text-[11px] text-mute flex items-center gap-1"><Fuel size={12} />Consum mediu</div><div className="num text-[20px] font-semibold">{cons ? `${cons.toFixed(1)}` : '—'}<span className="text-[12px] text-mute"> l/100</span></div></Card>
        <Card><div className="text-[11px] text-mute">Costuri {yr}</div><div className="num text-[20px] font-semibold">{money(yearCost, P)}</div></Card>
        <Card><div className="text-[11px] text-mute">Total înregistrat</div><div className="num text-[20px] font-semibold">{money(fuelCost + expCost, P)}</div></Card>
      </div>
      <GarageActions car={car} />
      <ServiceRoad car={car} />

      <div className="grid lg:grid-cols-2 gap-x-4">
        <Section title={<span className="flex items-center gap-1.5"><ShieldCheck size={13} />Documente</span>}>
          <div className="space-y-2">{car.docs.map((d) => (
            <Row key={d.key} onClick={() => setSheet({ k: 'doc', item: d })}><div className="flex-1"><div className="font-medium">{d.label}</div><div className="text-[12px] text-mute">{d.expires ? `Expiră ${fmtDate(d.expires, { year: true })}${daysUntil(d.expires) >= 0 ? ` · peste ${zile(daysUntil(d.expires))}` : ' · EXPIRAT'}` : 'Dată necompletată'}</div></div>{d.expires && <DaysBadge days={daysUntil(d.expires)} />}</Row>
          ))}</div>
        </Section>
        <Section title={<span className="flex items-center gap-1.5"><Wrench size={13} />Întreținere</span>}>
          <div className="space-y-2">{car.services.map((x) => (
            <Row key={x.key} onClick={() => setSheet({ k: 'svc', item: x })}><div className="flex-1"><div className="font-medium">{x.label}</div><div className="text-[12px] text-mute">{x.lastDate ? `Ultima: ${fmtDate(x.lastDate, { year: true })}${x.lastKm ? ` la ${num(x.lastKm)} km` : ''}` : 'Fără istoric'}{x.nextKm ? ` · următoarea la ${num(x.nextKm)} km` : ''}</div></div>{x.nextDate && <DaysBadge days={daysUntil(x.nextDate)} />}{x.nextKm && car.km != null && <Pill color={x.nextKm - car.km < 1000 ? '#FF6B00' : '#8E8E93'} className="num">{num(x.nextKm - car.km)} km</Pill>}</Row>
          ))}</div>
        </Section>

        <Section title={<span className="flex items-center gap-1.5"><Fuel size={13} />Istoric alimentări</span>} action={<Btn size="sm" icon={<Plus size={14} />} onClick={() => q('fuel', { carId: car.id, km: car.km })}>Alimentare</Btn>}>
          {series.length > 1 && <Card className="mb-2 !p-3"><div className="text-[11px] text-mute mb-1">Preț / litru</div><div className="h-24"><ResponsiveContainer><LineChart data={series}><XAxis dataKey="d" hide /><YAxis hide domain={['dataMin - 0.2', 'dataMax + 0.2']} /><Tooltip contentStyle={{ background: '#1D2025', border: 0, borderRadius: 12 }} /><Line type="monotone" dataKey="price" stroke="#64D2FF" strokeWidth={2} dot={false} /></LineChart></ResponsiveContainer></div></Card>}
          <div className="space-y-1.5">{[...car.fuelLogs].reverse().map((l) => (
            <Row key={l.id} className="!py-2.5" onClick={() => setSheet({ k: 'fuel', item: l })}><div className="flex-1"><div className="text-[14px] num">{l.liters} l × {l.price} lei{l.full ? ' · plin' : ''}</div><div className="text-[11.5px] text-mute">{fmtDate(l.date, { year: true })} · {num(l.km)} km{l.station ? ` · ${l.station}` : ''}</div></div><span className="num text-[14px]">{money(l.liters * l.price, P)}</span></Row>
          ))}</div>
          {!car.fuelLogs.length && <div className="text-[13px] text-mute px-1">Nicio alimentare înregistrată.</div>}
        </Section>

        <KmCard car={car} />
        <CostCard car={car} />
        <Tyres car={car} />
        <Section title="Cheltuieli & reparații" action={<Btn size="sm" icon={<Plus size={14} />} onClick={() => setSheet({ k: 'exp' })}>Adaugă</Btn>}>
          <div className="space-y-1.5">{[...car.expenses].sort((a, b) => b.date.localeCompare(a.date)).map((e) => (
            <Row key={e.id} className="!py-2.5" onClick={() => setSheet({ k: 'exp', item: e })}><div className="flex-1"><div className="text-[14px]">{e.title}</div><div className="text-[11.5px] text-mute">{fmtDate(e.date, { year: true })} · {e.kind}{e.km ? ` · ${num(e.km)} km` : ''}</div></div><span className="num">{money(e.amount, P)}</span></Row>
          ))}</div>
          {!car.expenses.length && <div className="text-[13px] text-mute px-1">Istoricul reparațiilor și al cheltuielilor apare aici.</div>}
        </Section>
      </div>

      <Btn variant="danger" className="mt-4" icon={<Trash2 size={15} />} onClick={() => { if (confirm('Ștergi mașina și tot istoricul ei?')) { update((d) => { d.cars = d.cars.filter((c) => c.id !== car.id); }); go('garage'); } }}>Șterge mașina</Btn>

      <FormSheet open={sheet?.k === 'edit'} onClose={close} title="Editează mașina" fields={carFields} initial={car} onSave={(v: any) => patchCar((c) => Object.assign(c, v))} />
      <FormSheet open={sheet?.k === 'doc'} onClose={close} title={sheet?.item?.label || ''} fields={[{ k: 'expires', label: 'Data expirării', type: 'date' }]} initial={sheet?.item || {}}
        onSave={(v: any) => patchCar((c) => { c.docs.find((d) => d.key === sheet!.item.key)!.expires = v.expires || undefined; })} />
      <FormSheet open={sheet?.k === 'svc'} onClose={close} title={sheet?.item?.label || ''}
        fields={[{ k: 'lastDate', label: 'Data ultimei intervenții', type: 'date' }, { k: 'lastKm', label: 'Kilometraj la intervenție', type: 'number' }, { k: 'nextDate', label: 'Următoarea (dată)', type: 'date' }, { k: 'nextKm', label: 'Următoarea (km)', type: 'number' }]}
        initial={sheet?.item || {}}
        onSave={(v: any) => patchCar((c) => { Object.assign(c.services.find((d) => d.key === sheet!.item.key)!, { lastDate: v.lastDate || undefined, lastKm: v.lastKm, nextDate: v.nextDate || undefined, nextKm: v.nextKm }); })} />
      <FormSheet open={sheet?.k === 'exp'} onClose={close} title={sheet?.item ? 'Editează cheltuiala' : 'Cheltuială / reparație'}
        fields={[{ k: 'title', label: 'Descriere', type: 'text', required: true }, { k: 'kind', label: 'Tip', type: 'select', options: [{ value: 'reparatie', label: 'Reparație' }, { value: 'service', label: 'Service' }, { value: 'piese', label: 'Piese' }, { value: 'altele', label: 'Altele' }] }, { k: 'amount', label: 'Sumă (lei)', type: 'number', required: true }, { k: 'date', label: 'Data', type: 'date', required: true }, { k: 'km', label: 'Kilometraj', type: 'number' }, { k: 'notes', label: 'Notițe', type: 'textarea' }, ...(sheet?.item ? [] : [{ k: 'toFinance', label: 'Adaugă și la cheltuieli personale', type: 'toggle' as const }])]}
        initial={sheet?.item || { kind: 'reparatie', date: today(), toFinance: true }}
        onDelete={sheet?.item ? () => patchCar((c) => { c.expenses = c.expenses.filter((e) => e.id !== sheet.item.id); }) : undefined}
        onSave={(v: any) => update((d) => {
          const c = d.cars.find((x) => x.id === car.id)!;
          const { toFinance, ...rest } = v;
          if (sheet?.item) Object.assign(c.expenses.find((e) => e.id === sheet.item.id)!, rest);
          else { c.expenses.push({ ...(rest as CarExpense), id: uid() }); if (toFinance) A.addTx(d, { type: 'expense', amount: v.amount, category: 'Transport', title: `${v.title} (${c.name || c.make})`, date: v.date }); }
          if (v.km && (!c.km || v.km > c.km)) c.km = v.km;
        })} />
      <FormSheet open={sheet?.k === 'fuel'} onClose={close} title="Editează alimentarea"
        fields={[{ k: 'date', label: 'Data', type: 'date' }, { k: 'liters', label: 'Litri', type: 'number' }, { k: 'price', label: 'Preț / litru', type: 'number' }, { k: 'km', label: 'Kilometraj', type: 'number' }, { k: 'full', label: 'Plin', type: 'toggle' }, { k: 'station', label: 'Benzinărie', type: 'text' }]}
        initial={sheet?.item || {}}
        onDelete={() => { patchCar((c) => { c.fuelLogs = c.fuelLogs.filter((l) => l.id !== sheet!.item.id); }); toast('Alimentarea a fost ștearsă (cheltuiala din Finanțe rămâne)'); }}
        onSave={(v: any) => patchCar((c) => { Object.assign(c.fuelLogs.find((l) => l.id === sheet!.item.id)!, v); })} />
    </div>
  );
}
