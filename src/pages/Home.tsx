import { useState } from 'react';
import { HomeTop } from '../components/Overviews';
import { BarChart, Bar as RBar, XAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Plus, Zap, Flame, Droplet, Wifi, Trash, Wrench, ShieldCheck, Hammer, Cpu, Check, Receipt } from 'lucide-react';
import { useStore } from '../lib/store';
import { A } from '../lib/actions';
import { homeDue, garbageToday } from '../lib/insights';
import { addDays, addMonths, daysUntil, fmtDate, today, ZILE, LUNI_SCURT, parse } from '../lib/date';
import { money, sum } from '../lib/format';
import { uid } from '../lib/db';
import { PageHeader, Card, Btn, FormSheet, Section, Row, DaysBadge, NeedsConfig, Pill, Empty, Bar, cx, useToast } from '../components/ui';
import { billFields } from './Finance';
import type { HomeItem, HomeProject, Warranty, Bill } from '../lib/types';
import { SMART_HOME_ADAPTERS } from '../lib/smarthome';

const KIND_ICON: Record<string, any> = { electricitate: Zap, gaze: Flame, apa: Droplet, internet: Wifi, salubritate: Trash };
const HOME_KINDS = ['electricitate', 'gaze', 'apa', 'internet', 'salubritate', 'intretinere'];

export default function HomePage() {
  const { s, update } = useStore();
  const toast = useToast(); const P = s.settings.privacy;
  const [sheet, setSheet] = useState<null | { k: 'bill' | 'item' | 'war' | 'proj' | 'garbage'; item?: any }>(null);
  const close = () => setSheet(null);
  const bills = s.bills.filter((b) => HOME_KINDS.includes(b.kind));
  const monthly = sum(bills, (b) => b.amount);
  const g = garbageToday(s); const gt = garbageToday(s, addDays(today(), 1));
  // costuri lunare din istoricul facturilor achitate
  const hist: Record<string, number> = {};
  bills.forEach((b) => b.history.forEach((h) => (hist[h.month] = (hist[h.month] || 0) + h.amount)));
  const chart = Object.entries(hist).sort().slice(-8).map(([m, v]) => ({ m: LUNI_SCURT[parse(m + '-01').getMonth()], v }));
  const due = homeDue(s);

  return (
    <div>
      <PageHeader bare title="Home Manager" subtitle="Facturi, întreținere, garanții" backTo="more" />
      <HomeTop />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Card className="col-span-2" onClick={() => setSheet({ k: 'garbage' })}>
          <div className="text-[12px] text-mute uppercase tracking-wider flex items-center gap-1"><Trash size={13} />Colectare gunoi</div>
          <div className="text-[20px] font-semibold mt-1">{g.length ? `Azi: ${g.map((x) => x.type).join(', ')}` : gt.length ? `Mâine: ${gt.map((x) => x.type).join(', ')}` : 'Nicio colectare azi sau mâine'}</div>
          <div className="flex gap-2 mt-2 flex-wrap">{s.settings.garbage.map((x, i) => <Pill key={i}>{ZILE[x.weekday]} · {x.type}</Pill>)}</div>
        </Card>
        <Card><div className="text-[12px] text-mute">Facturi casă / lună</div><div className="num text-[22px] font-semibold">{money(monthly, P)}</div></Card>
        <Card><div className="text-[12px] text-mute">Întrețineri în 30 zile</div><div className="num text-[22px] font-semibold">{due.filter((d) => d.days <= 30).length}</div></Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-x-4">
        <Section title={<span className="flex items-center gap-1.5"><Receipt size={13} />Facturi utilități</span>} action={<Btn size="sm" icon={<Plus size={14} />} onClick={() => setSheet({ k: 'bill' })}>Factură</Btn>}>
          <div className="space-y-2">{bills.map((b) => {
            const I = KIND_ICON[b.kind] || Receipt; const last = b.history[b.history.length - 1];
            return (
              <Row key={b.id} onClick={() => setSheet({ k: 'bill', item: b })}>
                <div className="size-9 rounded-xl bg-card2 grid place-items-center text-[var(--accent)]"><I size={16} /></div>
                <div className="flex-1 min-w-0"><div className="font-medium">{b.name}</div><div className="text-[12px] text-mute">{money(b.amount, P)} · scadent {fmtDate(b.due)}{b.consumption ? ` · ${b.consumption} ${b.unit || ''}` : ''}{last ? ` · luna trecută ${money(last.amount, P)}` : ''}</div></div>
                {!b.paid && <DaysBadge days={daysUntil(b.due)} />}
                {!b.paid && <Btn size="sm" variant="primary" icon={<Check size={14} />} onClick={(e) => { e.stopPropagation(); update((d) => A.payBill(d, b.id)); toast('Achitată'); }}>Plătit</Btn>}
              </Row>
            );
          })}{!bills.length && <div className="text-[13px] text-mute px-1">Adaugă facturile de electricitate, gaze, apă, internet, salubritate.</div>}</div>
          {chart.length > 1 && <Card className="mt-3 !p-3"><div className="text-[11px] text-mute mb-1">Costuri lunare utilități</div><div className="h-32"><ResponsiveContainer><BarChart data={chart}><XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fill: '#8E8E93', fontSize: 11 }} /><Tooltip contentStyle={{ background: '#1D2025', border: 0, borderRadius: 12 }} formatter={(v: any) => money(Number(v), P)} /><RBar dataKey="v" fill="#FFD60A" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>}
        </Section>

        <Section title={<span className="flex items-center gap-1.5"><Wrench size={13} />Întreținere</span>} action={<Btn size="sm" icon={<Plus size={14} />} onClick={() => setSheet({ k: 'item' })}>Element</Btn>}>
          <div className="space-y-2">{s.homeItems.map((h) => {
            const next = h.lastDone ? addMonths(h.lastDone, h.intervalMonths) : undefined;
            return (
              <Row key={h.id} onClick={() => setSheet({ k: 'item', item: h })}>
                <div className="flex-1"><div className="font-medium">{h.title}</div><div className="text-[12px] text-mute">La fiecare {h.intervalMonths} luni · {h.lastDone ? `ultima ${fmtDate(h.lastDone, { year: true })}` : 'fără istoric'}</div></div>
                {next && <DaysBadge days={daysUntil(next)} />}
                <Btn size="sm" onClick={(e) => { e.stopPropagation(); update((d) => { d.homeItems.find((x) => x.id === h.id)!.lastDone = today(); }); toast('Marcată ca efectuată azi'); }}>Efectuat</Btn>
              </Row>
            );
          })}{!s.homeItems.length && <div className="text-[13px] text-mute px-1">Ex.: revizia centralei (12 luni), filtre (6 luni), gazon, electrocasnice.</div>}</div>
        </Section>

        <Section title={<span className="flex items-center gap-1.5"><ShieldCheck size={13} />Garanții</span>} action={<Btn size="sm" icon={<Plus size={14} />} onClick={() => setSheet({ k: 'war' })}>Garanție</Btn>}>
          <div className="space-y-2">{s.warranties.map((w) => { const end = addMonths(w.purchased, w.months); return (
            <Row key={w.id} onClick={() => setSheet({ k: 'war', item: w })}><div className="flex-1"><div className="font-medium">{w.product}</div><div className="text-[12px] text-mute">Cumpărat {fmtDate(w.purchased, { year: true })}{w.store ? ` · ${w.store}` : ''} · expiră {fmtDate(end, { year: true })}</div></div><DaysBadge days={daysUntil(end)} /></Row>
          ); })}{!s.warranties.length && <div className="text-[13px] text-mute px-1">Poți păstra și documentele garanțiilor criptate în P•OS Vault.</div>}</div>
        </Section>

        <Section title={<span className="flex items-center gap-1.5"><Hammer size={13} />Lucrări și îmbunătățiri</span>} action={<Btn size="sm" icon={<Plus size={14} />} onClick={() => setSheet({ k: 'proj' })}>Lucrare</Btn>}>
          <div className="space-y-2">{s.projects.map((p) => (
            <Row key={p.id} onClick={() => setSheet({ k: 'proj', item: p })} className={cx(p.status === 'finalizat' && 'opacity-60')}>
              <div className="flex-1"><div className="font-medium">{p.title}</div><div className="text-[12px] text-mute">{p.due ? `Termen ${fmtDate(p.due)} · ` : ''}{p.budget ? `Buget ${money(p.budget, P)}` : ''}{p.spent ? ` · cheltuit ${money(p.spent, P)}` : ''}</div>{p.budget ? <Bar className="mt-1.5" value={((p.spent || 0) / p.budget) * 100} /> : null}</div>
              <Pill color={p.status === 'finalizat' ? '#30D158' : p.status === 'in-lucru' ? '#FF6B00' : '#8E8E93'}>{p.status}</Pill>
            </Row>
          ))}{!s.projects.length && <div className="text-[13px] text-mute px-1">Ex.: amenajarea curții, foișorul.</div>}</div>
        </Section>
      </div>

      <Section title={<span className="flex items-center gap-1.5"><Cpu size={13} />Smart home</span>}>
        <Card>
          <div className="text-[13px] text-mute mb-3">Arhitectura este pregătită pentru adaptoare (vezi <span className="num">src/lib/smarthome.ts</span>). Fiecare integrare necesită un server propriu sau o punte locală care păstrează cheile.</div>
          <div className="grid sm:grid-cols-2 gap-2">{SMART_HOME_ADAPTERS.map((a) => <div key={a.id} className="flex items-center gap-2 rounded-2xl bg-card2/60 border border-line px-3 py-2.5"><div className="flex-1"><div className="font-medium text-[14px]">{a.name}</div><div className="text-[11px] text-mute">{a.desc}</div></div><NeedsConfig text="Necesită configurare" /></div>)}</div>
        </Card>
      </Section>

      <FormSheet open={sheet?.k === 'bill'} onClose={close} title={sheet?.item ? 'Editează factura' : 'Factură nouă'} fields={billFields}
        initial={sheet?.item || { kind: 'electricitate', due: today(), recurring: true }}
        onDelete={sheet?.item ? () => update((d) => { d.bills = d.bills.filter((x) => x.id !== sheet.item.id); }) : undefined}
        onSave={(v: any) => update((d) => { if (sheet?.item) Object.assign(d.bills.find((x) => x.id === sheet.item.id)!, v); else d.bills.push(A.newBill(v as Partial<Bill>)); })} />
      <FormSheet open={sheet?.k === 'item'} onClose={close} title={sheet?.item ? 'Editează' : 'Element de întreținere'}
        fields={[{ k: 'title', label: 'Denumire', type: 'text', required: true }, { k: 'kind', label: 'Tip', type: 'select', options: [{ value: 'centrala', label: 'Centrală termică' }, { value: 'filtre', label: 'Filtre' }, { value: 'electrocasnice', label: 'Electrocasnice' }, { value: 'gazon', label: 'Gazon / grădină' }, { value: 'altele', label: 'Altele' }] }, { k: 'intervalMonths', label: 'Interval (luni)', type: 'number', required: true }, { k: 'lastDone', label: 'Ultima efectuare', type: 'date' }, { k: 'notes', label: 'Notițe', type: 'textarea' }]}
        initial={sheet?.item || { kind: 'centrala', intervalMonths: 12 }}
        onDelete={sheet?.item ? () => update((d) => { d.homeItems = d.homeItems.filter((x) => x.id !== sheet.item.id); }) : undefined}
        onSave={(v: any) => update((d) => { if (sheet?.item) Object.assign(d.homeItems.find((x) => x.id === sheet.item.id)!, v); else d.homeItems.push({ ...(v as HomeItem), id: uid() }); })} />
      <FormSheet open={sheet?.k === 'war'} onClose={close} title={sheet?.item ? 'Editează garanția' : 'Garanție nouă'}
        fields={[{ k: 'product', label: 'Produs', type: 'text', required: true }, { k: 'purchased', label: 'Data cumpărării', type: 'date', required: true }, { k: 'months', label: 'Durata garanției (luni)', type: 'number', required: true }, { k: 'store', label: 'Magazin', type: 'text' }, { k: 'photoId', label: 'Bon / certificat (foto)', type: 'image' }]}
        initial={sheet?.item || { months: 24, purchased: today() }}
        onDelete={sheet?.item ? () => update((d) => { d.warranties = d.warranties.filter((x) => x.id !== sheet.item.id); }) : undefined}
        onSave={(v: any) => update((d) => { if (sheet?.item) Object.assign(d.warranties.find((x) => x.id === sheet.item.id)!, v); else d.warranties.push({ ...(v as Warranty), id: uid() }); })} />
      <FormSheet open={sheet?.k === 'proj'} onClose={close} title={sheet?.item ? 'Editează lucrarea' : 'Lucrare nouă'}
        fields={[{ k: 'title', label: 'Denumire', type: 'text', required: true }, { k: 'status', label: 'Status', type: 'select', options: [{ value: 'planificat', label: 'Planificat' }, { value: 'in-lucru', label: 'În lucru' }, { value: 'finalizat', label: 'Finalizat' }] }, { k: 'budget', label: 'Buget (lei)', type: 'number' }, { k: 'spent', label: 'Cheltuit (lei)', type: 'number' }, { k: 'due', label: 'Termen', type: 'date' }, { k: 'notes', label: 'Notițe', type: 'textarea' }]}
        initial={sheet?.item || { status: 'planificat' }}
        onDelete={sheet?.item ? () => update((d) => { d.projects = d.projects.filter((x) => x.id !== sheet.item.id); }) : undefined}
        onSave={(v: any) => update((d) => { if (sheet?.item) Object.assign(d.projects.find((x) => x.id === sheet.item.id)!, v); else d.projects.push({ ...(v as HomeProject), id: uid() }); })} />
      <FormSheet open={sheet?.k === 'garbage'} onClose={close} title="Program colectare gunoi"
        fields={[0, 1, 2, 3, 4, 5, 6].map((i) => ({ k: `d${i}`, label: ZILE[(i + 1) % 7], type: 'text' as const, placeholder: 'ex. Deșeuri reciclabile' }))}
        initial={Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((i) => [`d${i}`, s.settings.garbage.filter((x) => x.weekday === (i + 1) % 7).map((x) => x.type).join(', ')]))}
        onSave={(v: any) => update((d) => { d.settings.garbage = [0, 1, 2, 3, 4, 5, 6].flatMap((i) => String(v[`d${i}`] || '').split(',').map((t) => t.trim()).filter(Boolean).map((type) => ({ weekday: (i + 1) % 7, type }))); })} />
      {!s.bills.length && !s.homeItems.length && <Empty title="Începe configurarea casei" text="Adaugă facturile și elementele de întreținere." />}
    </div>
  );
}
