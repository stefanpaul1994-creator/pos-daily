import { useState } from 'react';
import { BudgetTop } from '../components/Overviews';
import { BarChart, Bar as RBar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, CartesianGrid } from 'recharts';
import { Eye, EyeOff, Download, Plus, Pencil, Check, Repeat, Landmark, Receipt, CreditCard, Tags, TrendingUp, TrendingDown, Target , ScanLine } from 'lucide-react';
import { useStore } from '../lib/store';
import { financeStats, monthlySeries } from '../lib/insights';
import { A } from '../lib/actions';
import { addMonths, daysUntil, fmtDate, LUNI, monthKey, parse, today } from '../lib/date';
import { download, money, pct, sum, toCSV } from '../lib/format';
import { go } from '../lib/router';
import { uid } from '../lib/db';
import { PageHeader, Card, IconBtn, Btn, Money, Ring, Section, FormSheet, Row, DaysBadge, Empty, Pill, Bar, cx, useToast, type FieldDef } from '../components/ui';
import { txFields, useQuick } from '../components/QuickAdd';
import { PrepaySheet } from '../components/PrepaySheet';
import type { Bill, RecurringTx, Subscription, Tx } from '../lib/types';

const PALETTE = ['#FF6B00', '#0A84FF', '#30D158', '#BF5AF2', '#FFD60A', '#64D2FF', '#FF375F', '#8E8E93'];
const BILL_KINDS = [['electricitate', 'Electricitate'], ['gaze', 'Gaze'], ['apa', 'Apă'], ['internet', 'Internet'], ['salubritate', 'Salubritate'], ['telefon', 'Telefon'], ['intretinere', 'Întreținere'], ['altele', 'Altele']].map(([value, label]) => ({ value, label }));
export const billFields: FieldDef[] = [
  { k: 'name', label: 'Furnizor / denumire', type: 'text', required: true },
  { k: 'kind', label: 'Tip', type: 'select', options: BILL_KINDS },
  { k: 'amount', label: 'Sumă (lei)', type: 'number', required: true },
  { k: 'due', label: 'Scadență', type: 'date', required: true },
  { k: 'recurring', label: 'Lunară (se reînnoiește la plată)', type: 'toggle' },
  { k: 'consumption', label: 'Consum (opțional)', type: 'number' },
  { k: 'unit', label: 'Unitate consum', type: 'text', placeholder: 'kWh, m³…' },
];

const BET = 'Pariuri sportive';
const AROME = 'Arome narghilea';
/** Data scadenței în luna lui `monthStart` (ziua limitată la ultima zi a lunii). */
const nextDue = (it: { day: number; lastPaid?: string }) => {
  const t = today(), m0 = t.slice(0, 8) + '01';
  const cur = dueIn(m0, it.day);
  return (it.lastPaid && monthKey(it.lastPaid) === monthKey(t)) || cur < t ? dueIn(addMonths(m0, 1), it.day) : cur;
};
/** Plățile rămase grupate pe luni (pentru grafic). */
const instSchedule = (list: { day: number; amount: number; count: number; paid: number; lastPaid?: string }[]) => {
  const map: Record<string, number> = {};
  for (const it of list) {
    const left = Math.max(0, it.count - it.paid); if (!left) continue;
    const first = it.day ? nextDue(it) : today();
    for (let i = 0; i < left; i++) { const k = monthKey(addMonths(first.slice(0, 8) + '01', i)); map[k] = (map[k] || 0) + it.amount; }
  }
  return Object.keys(map).sort().map((k) => ({ key: k, label: LUNI[parse(k + '-01').getMonth()].slice(0, 3), value: Math.round(map[k] * 100) / 100 }));
};
const dueIn = (monthStart: string, day: number) => { const d = parse(monthStart); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return monthStart.slice(0, 8) + String(Math.min(day, last)).padStart(2, '0'); };

export default function Finance() {
  const { s, update } = useStore();
  const q = useQuick(); const toast = useToast();
  const P = s.settings.privacy;
  const [month, setMonth] = useState(monthKey(today()));
  const f = financeStats(s, month);
  const prev = financeStats(s, monthKey(addMonths(month + '-01', -1)));
  const series = monthlySeries(s, 6);
  const pie = Object.entries(f.byCat).sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value }));
  const [sheet, setSheet] = useState<null | { kind: 'bill' | 'sub' | 'rec' | 'tx' | 'mortgage' | 'prepay' | 'inst' | 'instImport' | 'base' | 'cats'; item?: any }>(null);
  const close = () => setSheet(null);
  const txs = s.txs.filter((t) => monthKey(t.date) === month).sort((a, b) => b.date.localeCompare(a.date));
  const delta = prev.expense ? ((f.expense - prev.expense) / prev.expense) * 100 : null;
  const mo = parse(month + '-01');
  const exportCSV = () => {
    const rows = [['Data', 'Tip', 'Categorie', 'Descriere', 'Sumă (lei)', 'Notă'], ...[...s.txs].sort((a, b) => a.date.localeCompare(b.date)).map((t) => [t.date, t.type === 'income' ? 'Venit' : 'Cheltuială', t.category, t.title, (t.type === 'income' ? '' : '-') + t.amount.toFixed(2).replace('.', ','), t.note])];
    download(`pos-finante-${today()}.csv`, toCSV(rows), 'text/csv;charset=utf-8'); toast('CSV exportat');
  };
  const m = s.mortgage;
  const finGoals = s.goals.filter((g) => /financ|econom|credit/i.test(g.category + g.title));

  return (
    <div>
      <PageHeader bare title="Finance" subtitle={`${LUNI[mo.getMonth()]} ${mo.getFullYear()}`} backTo="daily" actions={<>
        <IconBtn label="Confidențialitate" active={P} onClick={() => update((d) => { d.settings.privacy = !d.settings.privacy; })}>{P ? <EyeOff size={17} /> : <Eye size={17} />}</IconBtn>
        <IconBtn label="Export CSV" onClick={exportCSV}><Download size={17} /></IconBtn>
      </>} />
      <BudgetTop />

      <div className="flex gap-2 mb-4">
        <Btn variant="primary" className="flex-1" icon={<Plus size={16} />} onClick={() => q('expense')}>Cheltuială</Btn>
        <Btn className="flex-1" icon={<Plus size={16} />} onClick={() => q('income')}>Venit</Btn>
        <Btn className="!px-3.5" icon={<ScanLine size={17} />} title="Scanează bon sau captură" onClick={() => q('scan')}>{null}</Btn>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Card className="col-span-2" onClick={() => setSheet({ kind: 'base' })}>
          <div className="flex items-center justify-between"><div className="text-[12px] text-mute uppercase tracking-wider">Sold disponibil</div><Pencil size={14} className="text-mute" /></div>
          <Money value={s.balance} className="text-[36px] font-semibold block leading-tight mt-1" />
          <div className="flex gap-4 mt-2 text-[13px]"><span className="text-mute">Economii: <Money value={s.savings} animated={false} className="text-ink" /></span>{f.salaryIn != null && <span className="text-mute">Salariu în <span className="num text-ink">{f.salaryIn}</span> zile</span>}</div>
        </Card>
        <Card><div className="text-[12px] text-mute flex items-center gap-1"><TrendingUp size={13} className="text-green" />Venituri</div><Money value={f.income} className="text-[22px] font-semibold" /></Card>
        <Card><div className="text-[12px] text-mute flex items-center gap-1"><TrendingDown size={13} className="text-orange" />Cheltuieli</div><Money value={f.expense} className="text-[22px] font-semibold" />
          {delta != null && <div className={cx('text-[11px] num', delta > 0 ? 'text-red' : 'text-green')}>{delta > 0 ? '▲' : '▼'} {Math.abs(delta).toFixed(0)}% vs. luna trecută</div>}</Card>
        <Card className="col-span-2 lg:col-span-2">
          <div className="flex items-center gap-4">
            <Ring value={f.hasBudget ? 100 - pct(f.expense, f.budget) : 0} size={84} stroke={9} color={f.remaining < 0 ? '#FF453A' : '#30D158'}><span className="num text-[14px]">{f.hasBudget ? `${Math.round(100 - pct(f.expense, f.budget))}%` : '—'}</span></Ring>
            <div className="flex-1">
              <div className="text-[12px] text-mute">{f.fromBalance ? 'Disponibil până la final de lună' : 'Buget rămas'}</div>
              {f.hasBudget ? <Money value={f.remaining} className="text-[22px] font-semibold" /> : <button className="text-[14px] text-[var(--accent)]" onClick={() => setSheet({ kind: 'base' })}>Setează bugetul lunar</button>}
              {f.hasBudget && month === monthKey(today()) && <div className="text-[13px] text-mute">≈ <Money value={f.daily} animated={false} className="text-ink" /> / zi · {f.daysLeft} zile</div>}
              {f.fromBalance && <button className="text-[12px] text-[var(--accent)] mt-0.5" onClick={() => setSheet({ kind: 'base' })}>Setează un buget lunar fix</button>}
            </div>
          </div>
        </Card>
        <Card className="col-span-2 lg:col-span-2" onClick={() => setSheet({ kind: 'mortgage' })}>
          <div className="flex items-center gap-4">
            <Ring value={m ? f.mortgageProgress! * 100 : 0} size={84} stroke={9} color="#0A84FF"><Landmark size={20} className="text-blue" /></Ring>
            <div className="flex-1">
              <div className="text-[12px] text-mute">Credit ipotecar</div>
              {m ? <>
                <div className="text-[15px]">Rată: <Money value={m.payment} animated={false} className="font-semibold" /> <span className="text-mute text-[12px]">pe {m.paymentDay}</span></div>
                {m.myShare != null && m.myShare !== m.payment && <div className="text-[13px] text-mute">Partea ta: <Money value={m.myShare} animated={false} className="text-ink" /></div>}
                <div className="text-[13px] text-mute">Rămas: <Money value={m.remaining} animated={false} className="text-ink" /> · {Math.round(f.mortgageProgress! * 100)}% rambursat</div>
              </> : <div className="text-[14px] text-[var(--accent)]">Configurează creditul</div>}
            </div>
          </div>
            {m && <div className="flex gap-2 mt-3">
            <Btn size="sm" className="flex-1" onClick={(e) => { e.stopPropagation(); let share = m.myShare; if (share == null) { const v = prompt(`Cât pleacă din contul tău din rata de ${money(m.payment)}?\n(se salvează pentru lunile următoare; poți schimba din creionul cardului)`, String(m.payment)); if (v == null) return; const n = Number(v.replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); if (!Number.isFinite(n) || n < 0) return toast('Sumă invalidă', 'error'); share = n; update((d) => { d.mortgage!.myShare = n; }); } const mine = share >= 0 ? Math.min(share, m.payment) : m.payment; if (!confirm(mine !== m.payment ? `Înregistrezi rata de ${money(m.payment)}?\nDin contul tău: ${money(mine)} (se trece la cheltuieli). Creditul scade cu rata întreagă.` : `Înregistrezi plata ratei de ${money(m.payment)}?`)) return; update((d) => { const mm = d.mortgage!; const interest = (mm.remaining * mm.rate) / 100 / 12; mm.remaining = Math.max(0, mm.remaining - Math.max(0, mm.payment - interest)); mm.lastPaid = today(); if (mine > 0) A.addTx(d, { type: 'expense', amount: mine, category: 'Credit', title: mine !== mm.payment ? 'Rată credit ipotecar (partea mea)' : 'Rată credit ipotecar', date: today() }); }); toast('Rată înregistrată'); }}>Plătește rata</Btn>
            <Btn size="sm" variant="subtle" className="flex-1" onClick={(e) => { e.stopPropagation(); setSheet({ kind: 'prepay' }); }}>Plată anticipată</Btn>
            </div>}
        </Card>
        <Card className="col-span-2 lg:col-span-4">
          <div className="flex items-center justify-between mb-1">
            <div className="text-[13px] font-semibold text-mute uppercase tracking-wider flex items-center gap-1.5"><CreditCard size={13} />Rate</div>
            <div className="flex gap-2"><Btn size="sm" variant="ghost" onClick={() => setSheet({ kind: 'instImport' })}>Importă</Btn><Btn size="sm" icon={<Plus size={14} />} onClick={() => setSheet({ kind: 'inst' })}>Adaugă</Btn></div>
          </div>
          {!s.installments.length && <div className="text-[13px] text-mute">Cumpărături în rate (ex. eMAG). Adaugă una ca să vezi câte rate mai ai și cât mai ai de plătit.</div>}
          {s.installments.length > 0 && (() => {
            const total = sum(s.installments, (x) => x.count * x.amount), paid = sum(s.installments, (x) => Math.min(x.paid, x.count) * x.amount), left = total - paid;
            const sched = instSchedule(s.installments);
            return (
              <div className="mb-2">
                <div className="flex items-center gap-4">
                  <Ring value={total ? (paid / total) * 100 : 0} size={96} stroke={10} color="#30D158"><span className="num text-[14px]">{total ? Math.round((paid / total) * 100) : 0}%</span></Ring>
                  <div className="flex-1 text-[13px] space-y-0.5">
                    <div className="text-mute">Mai ai de plătit</div>
                    <Money value={left} className="text-[22px] font-semibold block" />
                    <div className="text-mute">Plătit: <Money value={paid} animated={false} className="text-green" /> din <Money value={total} animated={false} className="text-ink" /></div>
                  </div>
                </div>
                {sched.length > 0 && (
                  <div className="h-36 mt-3">
                    <ResponsiveContainer>
                      <BarChart data={sched}>
                        <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.05)" />
                        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#8E8E93', fontSize: 12 }} />
                        <YAxis hide={P} tickLine={false} axisLine={false} tick={{ fill: '#8E8E93', fontSize: 11 }} width={40} />
                        <Tooltip cursor={{ fill: 'rgba(255,255,255,0.04)' }} contentStyle={{ background: '#1D2025', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14 }} formatter={(v: any) => money(Number(v), P)} />
                        <RBar dataKey="value" name="De plătit" fill="#0A84FF" radius={[6, 6, 0, 0]} label={P ? undefined : { position: 'top', fill: '#8E8E93', fontSize: 11, formatter: (v: any) => Math.round(Number(v)) }} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            );
          })()}
          <div className="divide-y divide-line">
            {s.installments.map((it) => {
              const done = it.paid >= it.count;
              const next = it.day ? nextDue(it) : '';
              return (
                <div key={it.id} className="py-2.5 flex items-center gap-3" onClick={() => setSheet({ kind: 'inst', item: it })}>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-2"><span className="font-medium truncate">{it.name}</span><Money value={it.amount} animated={false} className="text-[14px]" /></div>
                    {it.total ? <div className="text-[12px] text-mute">Preț {money(it.total)} · avans {money(it.advance ?? it.total - it.amount * it.count)} · {it.count} rate</div> : null}
                    <div className="text-[12px] text-mute">{done ? 'Achitat ✓' : `${it.paid}/${it.count} rate plătite · mai ai ${money(Math.max(0, it.count - it.paid) * it.amount)}${next ? ` · următoarea ${fmtDate(next)}` : ''}`}</div>
                    <Bar className="mt-1.5" value={(it.paid / Math.max(1, it.count)) * 100} color={done ? '#30D158' : '#0A84FF'} />
                  </div>
                  {!done && <Btn size="sm" onClick={(e) => { e.stopPropagation(); if (!confirm(`Înregistrezi rata ${it.paid + 1}/${it.count} de ${money(it.amount)} pentru ${it.name}?`)) return; update((d) => { const x = d.installments.find((y) => y.id === it.id)!; x.paid = Math.min(x.count, x.paid + 1); x.lastPaid = today(); A.addTx(d, { type: 'expense', amount: x.amount, category: d.categories.includes('Rate') ? 'Rate' : 'Credit', title: `Rata ${x.name}`, date: today(), note: `Rata ${x.paid}/${x.count}` }); }); toast('Rată înregistrată'); }}>Plătește</Btn>}
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mb-6">
        <Card>
          <div className="text-[13px] font-semibold text-mute uppercase tracking-wider mb-3">Ultimele 6 luni</div>
          <div className="h-52">
            <ResponsiveContainer>
              <BarChart data={series} barGap={4}>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#8E8E93', fontSize: 12 }} />
                <YAxis hide={P} tickLine={false} axisLine={false} tick={{ fill: '#8E8E93', fontSize: 11 }} width={44} />
                <Tooltip cursor={{ fill: 'rgba(255,255,255,0.04)' }} contentStyle={{ background: '#1D2025', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14 }} formatter={(v: any) => money(Number(v), P)} />
                <RBar dataKey="income" name="Venituri" fill="#30D158" radius={[6, 6, 0, 0]} />
                <RBar dataKey="expense" name="Cheltuieli" fill="#FF6B00" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="lg:col-span-2">
          <div className="flex items-baseline justify-between mb-1">
            <div className="text-[13px] font-semibold text-mute uppercase tracking-wider">Economii lunare</div>
            <div className="text-[12px] text-mute">luna asta: <Money value={series[series.length - 1].saved} animated={false} className={series[series.length - 1].saved < 0 ? 'text-red' : 'text-green'} /></div>
          </div>
          <div className="flex gap-4 text-[12px] text-mute mb-2">
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[#30D158]" />Din salariu</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[#0A84FF]" />Din alte venituri</span>
          </div>
          <div className="h-48">
            <ResponsiveContainer>
              <BarChart data={series} stackOffset="sign">
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#8E8E93', fontSize: 12 }} />
                <YAxis hide={P} tickLine={false} axisLine={false} tick={{ fill: '#8E8E93', fontSize: 11 }} width={44} />
                <Tooltip cursor={{ fill: 'rgba(255,255,255,0.04)' }} contentStyle={{ background: '#1D2025', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14 }} formatter={(v: any) => money(Number(v), P)} />
                <RBar dataKey="savedSalary" name="Din salariu" stackId="s" fill="#30D158" />
                <RBar dataKey="savedOther" name="Din alte venituri" stackId="s" fill="#0A84FF" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 divide-y divide-line text-[13px]">
            {series.filter((x) => x.income || x.expense).slice().reverse().map((x) => (
              <div key={x.key} className="flex items-center gap-2 py-1.5">
                <span className="w-9 text-mute">{x.label}</span>
                <span className="flex-1 text-mute">salariu <Money value={x.savedSalary} animated={false} className="text-ink" /> · alte <Money value={x.savedOther} animated={false} className={x.savedOther < 0 ? 'text-red' : 'text-ink'} /></span>
                <Money value={x.saved} animated={false} className={cx('font-semibold', x.saved < 0 ? 'text-red' : 'text-green')} />
              </div>
            ))}
          </div>
          <div className="text-[11.5px] text-mute mt-2">Cheltuielile se scad întâi din salariu (categoria „Salariu”); ce rămâne e economia din salariu. Restul economiei vine din celelalte venituri.</div>
        </Card>
        {s.categories.includes(BET) && (() => {
          const y = month.slice(0, 4);
          const calc = (pred: (d: string) => boolean) => {
            const t = s.txs.filter((x) => x.category === BET && pred(x.date));
            const dep = sum(t.filter((x) => x.type === 'expense'), (x) => x.amount), win = sum(t.filter((x) => x.type === 'income'), (x) => x.amount);
            return { dep, win, net: win - dep };
          };
          const rows = [{ label: `${LUNI[parse(month + '-01').getMonth()]}`, ...calc((d) => monthKey(d) === month) }, { label: `Anul ${y}`, ...calc((d) => d.startsWith(y)) }];
          return (
            <Card className="lg:col-span-2">
              <div className="flex items-center justify-between mb-2">
                <div className="text-[13px] font-semibold text-mute uppercase tracking-wider">Pariuri sportive</div>
                <Btn size="sm" icon={<Plus size={14} />} onClick={() => q('income', { category: BET, title: 'Câștig pariuri' })}>Câștig</Btn>
              </div>
              <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-4 gap-y-1.5 text-[13.5px] items-baseline">
                <span /><span className="text-[11.5px] text-mute text-right">Depus</span><span className="text-[11.5px] text-mute text-right">Scos</span><span className="text-[11.5px] text-mute text-right">Rezultat</span>
                {rows.map((r) => [
                  <span key={r.label + 'l'} className="text-mute capitalize">{r.label}</span>,
                  <Money key={r.label + 'd'} value={r.dep} animated={false} className="text-right" />,
                  <Money key={r.label + 'w'} value={r.win} animated={false} className="text-right" />,
                  <span key={r.label + 'n'} className={cx('text-right font-semibold', r.net < 0 ? 'text-red' : 'text-green')}>{r.net > 0 ? '+' : ''}<Money value={r.net} animated={false} /></span>,
                ])}
              </div>
              <div className="text-[11.5px] text-mute mt-2">Depunerile sunt cheltuielile din categoria „{BET}”, câștigurile retrase sunt veniturile din aceeași categorie.</div>
            </Card>
          );
        })()}
        {s.categories.includes(AROME) && (() => {
          const y = Number(month.slice(0, 4));
          const ex = s.txs.filter((x) => x.category === AROME && x.type === 'expense');
          const data = LUNI.map((l, i) => ({ label: l.slice(0, 3), value: Math.round(sum(ex.filter((x) => x.date.startsWith(`${y}-${String(i + 1).padStart(2, '0')}`)), (x) => x.amount) * 100) / 100 }));
          const total = sum(data, (x) => x.value), prev = sum(ex.filter((x) => x.date.startsWith(`${y - 1}-`)), (x) => x.amount);
          const months = data.filter((x) => x.value > 0).length;
          return (
            <Card className="lg:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <div className="text-[13px] font-semibold text-mute uppercase tracking-wider">Arome narghilea · {y}</div>
                <Btn size="sm" icon={<Plus size={14} />} onClick={() => q('expense', { category: AROME, title: 'Arome narghilea' })}>Adaugă</Btn>
              </div>
              <div className="flex items-baseline gap-3 flex-wrap">
                <Money value={total} animated={false} className="text-[22px] font-semibold" />
                <span className="text-[12.5px] text-mute">{months ? `≈ ${money(total / months, P)} / lună` : 'nicio cumpărătură încă'}{prev > 0 ? ` · ${y - 1}: ${money(prev, P)}` : ''}</span>
              </div>
              <div className="h-40 mt-2">
                <ResponsiveContainer>
                  <BarChart data={data}>
                    <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} tick={{ fill: '#8E8E93', fontSize: 10 }} />
                    <YAxis hide={P} tickLine={false} axisLine={false} tick={{ fill: '#8E8E93', fontSize: 11 }} width={40} />
                    <Tooltip cursor={{ fill: 'rgba(255,255,255,0.04)' }} contentStyle={{ background: '#1D2025', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14 }} formatter={(v: any) => money(Number(v), P)} />
                    <RBar dataKey="value" name="Arome" fill="#BF5AF2" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="text-[11.5px] text-mute mt-1">Cheltuielile din categoria „{AROME}”. Anul se schimbă din selectorul de lună de la „Tranzacții”.</div>
            </Card>
          );
        })()}
        <Card>
          <div className="text-[13px] font-semibold text-mute uppercase tracking-wider mb-3">Cheltuieli pe categorii</div>
          {pie.length ? (
            <div className="flex items-center gap-4">
              <div className="h-48 w-48 shrink-0">
                <ResponsiveContainer><PieChart><Pie data={pie} dataKey="value" innerRadius="62%" outerRadius="100%" paddingAngle={2} stroke="none">{pie.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}</Pie></PieChart></ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-1.5 text-[13px]">{pie.slice(0, 7).map((p, i) => <div key={p.name} className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} /><span className="flex-1 truncate">{p.name}</span><span className="num text-mute">{money(p.value, P)}</span></div>)}</div>
            </div>
          ) : <Empty title="Nicio cheltuială" text="Cheltuielile lunii apar aici." />}
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-x-4">
        <Section title={<span className="flex items-center gap-1.5"><Receipt size={13} />Facturi scadente</span>} action={<Btn size="sm" icon={<Plus size={14} />} onClick={() => setSheet({ kind: 'bill' })}>Factură</Btn>}>
          <div className="space-y-2">
            {f.billsDue.map((b) => (
              <Row key={b.id} onClick={() => setSheet({ kind: 'bill', item: b })}>
                <div className="flex-1 min-w-0"><div className="font-medium truncate">{b.name}</div><div className="text-[12px] text-mute">{fmtDate(b.due)} · {money(b.amount, P)}</div></div>
                <DaysBadge days={daysUntil(b.due)} />
                <Btn size="sm" variant="primary" icon={<Check size={14} />} onClick={(e) => { e.stopPropagation(); update((d) => A.payBill(d, b.id)); toast(`${b.name} achitată`); }}>Plătit</Btn>
              </Row>
            ))}
            {!f.billsDue.length && <Empty title="Nicio factură de plată" />}
          </div>
        </Section>

        <Section title={<span className="flex items-center gap-1.5"><CreditCard size={13} />Abonamente active · {money(f.subsMonthly, P)}/lună</span>} action={<Btn size="sm" icon={<Plus size={14} />} onClick={() => setSheet({ kind: 'sub' })}>Abonament</Btn>}>
          <div className="space-y-2">
            {s.subs.map((x) => (
              <Row key={x.id} onClick={() => setSheet({ kind: 'sub', item: x })} className={cx(!x.active && 'opacity-50')}>
                <div className="flex-1"><div className="font-medium">{x.name}</div><div className="text-[12px] text-mute">{money(x.amount, P)} / {x.cycle === 'monthly' ? 'lună' : 'an'} · următoarea: {fmtDate(x.nextDate)}</div></div>
                {x.active && <DaysBadge days={daysUntil(x.nextDate)} />}
              </Row>
            ))}
            {!s.subs.length && <Empty title="Niciun abonament" />}
          </div>
        </Section>

        <Section title={<span className="flex items-center gap-1.5"><Repeat size={13} />Tranzacții recurente</span>} action={<Btn size="sm" icon={<Plus size={14} />} onClick={() => setSheet({ kind: 'rec' })}>Recurentă</Btn>}>
          <div className="space-y-2">
            {s.recurring.map((r) => (
              <Row key={r.id} onClick={() => setSheet({ kind: 'rec', item: r })} className={cx(!r.active && 'opacity-50')}>
                <div className="flex-1"><div className="font-medium">{r.title}</div><div className="text-[12px] text-mute">În fiecare lună pe {r.day} · {r.category}</div></div>
                <span className={cx('num text-[14px]', r.type === 'income' ? 'text-green' : '')}>{r.type === 'income' ? '+' : '−'}{money(r.amount, P)}</span>
              </Row>
            ))}
            {!s.recurring.length && <div className="text-[13px] text-mute px-1">Ex.: salariul, chiria, rata — generate automat în fiecare lună.</div>}
          </div>
        </Section>

        <Section title={<span className="flex items-center gap-1.5"><Target size={13} />Obiective financiare</span>} action={<Btn size="sm" onClick={() => go('goals')}>Toate</Btn>}>
          <div className="space-y-2">
            {finGoals.map((g) => <Row key={g.id} onClick={() => go('goals')}><div className="flex-1"><div className="flex justify-between text-[14px] mb-1"><span>{g.title}</span><span className="num text-mute">{Math.round(pct(g.current, g.target))}%</span></div><Bar value={pct(g.current, g.target)} /></div></Row>)}
            {!finGoals.length && <div className="text-[13px] text-mute px-1">Adaugă obiective cu categoria „Financiar” în modulul Obiective.</div>}
          </div>
        </Section>
      </div>

      <Section title="Tranzacții" action={<div className="flex items-center gap-2">
        <Btn size="sm" variant="ghost" onClick={() => setSheet({ kind: 'cats' })} icon={<Tags size={14} />}>Categorii</Btn>
        <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="h-9 rounded-xl bg-card2 border border-line px-2 text-[13px]" />
      </div>}>
        <div className="space-y-1.5">
          {txs.map((t) => (
            <Row key={t.id} onClick={() => setSheet({ kind: 'tx', item: t })} className="!py-2.5">
              <div className="flex-1 min-w-0"><div className="text-[14.5px] truncate">{t.title}</div><div className="text-[11.5px] text-mute">{fmtDate(t.date)} · {t.category}{t.recurringId ? ' · recurentă' : ''}</div></div>
              <span className={cx('num text-[15px] font-medium', t.type === 'income' ? 'text-green' : '')}>{t.type === 'income' ? '+' : '−'}{money(t.amount, P)}</span>
            </Row>
          ))}
          {!txs.length && <Empty title="Nicio tranzacție în această lună" action={<Btn variant="primary" size="sm" onClick={() => q('expense')}>Adaugă cheltuială</Btn>} />}
        </div>
      </Section>

      {/* ---- Formulare ---- */}
      <FormSheet open={sheet?.kind === 'base'} onClose={close} title="Sold, economii și buget"
        fields={[{ k: 'balance', label: 'Sold disponibil (lei)', type: 'number' }, { k: 'savings', label: 'Economii (lei)', type: 'number' }, { k: 'monthlyBudget', label: 'Buget lunar de cheltuieli (lei)', type: 'number', hint: 'Lasă gol pentru a folosi veniturile lunii' }, { k: 'salaryDay', label: 'Ziua salariului (1–31)', type: 'number' }]}
        initial={{ balance: s.balance, savings: s.savings, monthlyBudget: s.settings.monthlyBudget, salaryDay: s.settings.salaryDay }}
        onSave={(v: any) => update((d) => { d.balance = Number(v.balance) || 0; d.savings = Number(v.savings) || 0; d.settings.monthlyBudget = v.monthlyBudget || undefined; d.settings.salaryDay = v.salaryDay ? Math.min(31, Math.max(1, Math.round(v.salaryDay))) : undefined; })} />
      <FormSheet open={sheet?.kind === 'instImport'} onClose={close} title="Importă rate"
        fields={[{ k: 'text', label: 'Lipește lista', type: 'textarea', required: true, hint: 'Câte un rând: denumire; rata lunară; număr de rate; rate plătite; ziua plății' }]}
        initial={{ text: '' }}
        onSave={(v: any) => {
          const rows = String(v.text).split(/\n+/).map((l) => l.split(';').map((x) => x.trim())).filter((c) => c.length >= 3 && c[0]);
          const items = rows.map((c) => ({ name: c[0], amount: Number(c[1].replace(',', '.')) || 0, count: Math.max(1, Math.round(Number(c[2]) || 4)), paid: Math.max(0, Math.round(Number(c[3]) || 0)), day: c[4] ? Math.min(31, Math.max(1, Math.round(Number(c[4])))) : 0 })).filter((x) => x.amount > 0);
          if (!items.length) { toast('Nu am găsit nicio rată în text', 'error'); return; }
          update((d) => { for (const x of items) { x.paid = Math.min(x.paid, x.count); const ex = d.installments.find((y) => y.name.toLowerCase() === x.name.toLowerCase()); if (ex) Object.assign(ex, x); else d.installments.push({ id: uid(), ...x }); } });
          toast(`${items.length} ${items.length === 1 ? 'rată importată' : 'rate importate'}`);
        }} />
      <FormSheet open={sheet?.kind === 'inst'} onClose={close} title={sheet?.item ? 'Editează rata' : 'Cumpărare în rate'}
        fields={[
          { k: 'name', label: 'Denumire', type: 'text', required: true, placeholder: 'eMAG - produsul' },
          { k: 'total', label: 'Preț total produs (lei)', type: 'number', hint: 'Se împarte la 5: avans + 4 rate egale, fără dobândă' },
          { k: 'amount', label: 'Rata lunară (lei)', type: 'number', required: true, hint: 'Se calculează din preț; o poți corecta' },
          { k: 'count', label: 'Număr de rate (fără avans)', type: 'number', required: true },
          { k: 'paid', label: 'Rate deja plătite (fără avans)', type: 'number' },
          { k: 'day', label: 'Ziua plății (1–31)', type: 'number' },
          ...(sheet?.item ? [] : [{ k: 'payAdvance', label: 'Am plătit avansul azi', type: 'toggle', hint: 'Avansul (1/5 din preț) se adaugă la cheltuieli' } as FieldDef]),
        ]}
        initial={sheet?.item || { name: 'eMAG - ', count: 4, paid: 0, payAdvance: true }}
        derive={(n, p) => {
          const t = Number(n.total);
          if (n.total !== p.total && t > 0) { const parts = 5; return { ...n, amount: Math.round((t / parts) * 100) / 100, count: parts - 1 }; }
          return n;
        }}
        onDelete={sheet?.item ? () => update((d) => { d.installments = d.installments.filter((x) => x.id !== sheet.item.id); }) : undefined}
        onSave={(v: any) => update((d) => {
          const total = Number(v.total) > 0 ? Math.round(Number(v.total) * 100) / 100 : undefined;
          const x = { name: String(v.name).trim(), amount: Number(v.amount) || 0, count: Math.max(1, Math.round(Number(v.count) || 1)), paid: Math.max(0, Math.round(Number(v.paid) || 0)), day: v.day ? Math.min(31, Math.max(1, Math.round(Number(v.day)))) : 0, total };
          x.paid = Math.min(x.paid, x.count);
          // avansul = ce rămâne din preț după cele N rate (preluate diferențele de bani)
          const advance = total ? Math.round((total - x.amount * x.count) * 100) / 100 : undefined;
          if (sheet?.item) Object.assign(d.installments.find((y) => y.id === sheet.item.id)!, x, { advance });
          else {
            d.installments.push({ id: uid(), ...x, advance });
            if (v.payAdvance && advance && advance > 0) A.addTx(d, { type: 'expense', amount: advance, category: d.categories.includes('Rate') ? 'Rate' : 'Credit', title: `Avans ${x.name}`, date: today(), note: 'Avans rate' });
          }
        })} />
      <FormSheet open={sheet?.kind === 'bill'} onClose={close} title={sheet?.item ? 'Editează factura' : 'Factură nouă'} fields={billFields}
        initial={sheet?.item || { kind: 'electricitate', due: today(), recurring: true }}
        onDelete={sheet?.item ? () => update((d) => { d.bills = d.bills.filter((x) => x.id !== sheet.item.id); }) : undefined}
        onSave={(v: any) => update((d) => { if (sheet?.item) Object.assign(d.bills.find((x) => x.id === sheet.item.id)!, v); else d.bills.push(A.newBill(v as Partial<Bill>)); })} />
      <FormSheet open={sheet?.kind === 'sub'} onClose={close} title={sheet?.item ? 'Editează abonamentul' : 'Abonament nou'}
        fields={[{ k: 'name', label: 'Denumire', type: 'text', required: true }, { k: 'amount', label: 'Sumă (lei)', type: 'number', required: true }, { k: 'cycle', label: 'Ciclu', type: 'select', options: [{ value: 'monthly', label: 'Lunar' }, { value: 'yearly', label: 'Anual' }] }, { k: 'nextDate', label: 'Următoarea plată', type: 'date', required: true }, { k: 'active', label: 'Activ', type: 'toggle' }]}
        initial={sheet?.item || { cycle: 'monthly', nextDate: today(), active: true }}
        onDelete={sheet?.item ? () => update((d) => { d.subs = d.subs.filter((x) => x.id !== sheet.item.id); }) : undefined}
        onSave={(v: any) => update((d) => { if (sheet?.item) Object.assign(d.subs.find((x) => x.id === sheet.item.id)!, v); else d.subs.push({ ...(v as Subscription), id: uid() }); })} />
      <FormSheet open={sheet?.kind === 'rec'} onClose={close} title={sheet?.item ? 'Editează tranzacția recurentă' : 'Tranzacție recurentă'}
        fields={[{ k: 'type', label: 'Tip', type: 'select', options: [{ value: 'expense', label: 'Cheltuială' }, { value: 'income', label: 'Venit' }] }, { k: 'title', label: 'Descriere', type: 'text', required: true }, { k: 'amount', label: 'Sumă (lei)', type: 'number', required: true }, { k: 'category', label: 'Categorie', type: 'select', options: s.categories.map((c) => ({ value: c, label: c })) }, { k: 'day', label: 'Ziua din lună', type: 'number', required: true }, { k: 'active', label: 'Activă', type: 'toggle' }]}
        initial={sheet?.item || { type: 'expense', category: s.categories[0], day: 1, active: true }}
        onDelete={sheet?.item ? () => update((d) => { d.recurring = d.recurring.filter((x) => x.id !== sheet.item.id); }) : undefined}
        onSave={(v: any) => update((d) => { if (sheet?.item) Object.assign(d.recurring.find((x) => x.id === sheet.item.id)!, v); else d.recurring.push({ ...(v as RecurringTx), id: uid(), lastGen: today().slice(0, 7) + '-00' }); })} />
      <FormSheet open={sheet?.kind === 'tx'} onClose={close} title="Editează tranzacția" fields={[{ k: 'type', label: 'Tip', type: 'select', options: [{ value: 'expense', label: 'Cheltuială' }, { value: 'income', label: 'Venit' }] }, ...txFields(s.categories, sheet?.item?.type)]}
        initial={sheet?.item || {}}
        onDelete={sheet?.item ? () => update((d) => A.delTx(d, sheet.item.id)) : undefined}
        onSave={(v: any) => update((d) => A.editTx(d, v as Tx))} />
      <PrepaySheet open={sheet?.kind === 'prepay'} onClose={close} />
      <FormSheet open={sheet?.kind === 'mortgage'} onClose={close} title="Credit ipotecar"
        fields={[{ k: 'bank', label: 'Banca', type: 'text' }, { k: 'principal', label: 'Valoare inițială (lei)', type: 'number', required: true }, { k: 'remaining', label: 'Sold rămas (lei)', type: 'number', required: true }, { k: 'payment', label: 'Rata lunară (lei)', type: 'number', required: true }, { k: 'rate', label: 'Dobândă anuală (%)', type: 'number' }, { k: 'myShare', label: 'Partea ta din rată (lei)', type: 'number', hint: 'Cât pleacă din contul tău. Gol = toată rata' }, { k: 'paymentDay', label: 'Ziua plății', type: 'number' }, { k: 'endDate', label: 'Data finală', type: 'date' }]}
        initial={m || { paymentDay: 15 }}
        onDelete={m ? () => update((d) => { d.mortgage = undefined; }) : undefined}
        onSave={(v: any) => update((d) => { d.mortgage = { ...v, rate: Number(v.rate) || 0, paymentDay: Number(v.paymentDay) || 1, myShare: Number.isFinite(Number(v.myShare)) && v.myShare !== '' && v.myShare != null ? Number(v.myShare) : undefined }; })} />
      <FormSheet open={sheet?.kind === 'cats'} onClose={close} title="Categorii personalizate"
        fields={[{ k: 'list', label: 'Categorii (câte una pe rând)', type: 'textarea' }]}
        initial={{ list: s.categories.join('\n') }}
        onSave={(v: any) => update((d) => { d.categories = String(v.list).split('\n').map((x: string) => x.trim()).filter(Boolean); })} />
    </div>
  );
}
export { sum, Pill };
