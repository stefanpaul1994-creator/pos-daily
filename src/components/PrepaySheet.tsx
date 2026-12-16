import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { Sheet, Field, inputCls, Segmented, Btn, useToast } from './ui';
import { useStore } from '../lib/store';
import { A } from '../lib/actions';
import { addMonths, fmtDate, today } from '../lib/date';
import { money } from '../lib/format';
import type { Mortgage } from '../lib/types';

const num = (x: string) => { const n = Number(String(x).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };

/** Numărul de rate rămase la dobânda și rata date (anuitate). null dacă rata nu acoperă dobânda. */
function monthsLeft(B: number, ratePct: number, pay: number) {
  const r = ratePct / 100 / 12;
  if (B <= 0) return 0;
  if (r <= 0) return B / pay;
  if (pay <= B * r) return null;
  return -Math.log(1 - (r * B) / pay) / Math.log(1 + r);
}

/** Calculul plății anticipate. „rate” = scade rata (aceeași durată); „term” = scade durata (aceeași rată). */
export function prepayCalc(m: Mortgage, amount: number, mode: 'rate' | 'term') {
  const X = Math.max(0, Math.min(amount, m.remaining));
  const B = m.remaining - X;
  const r = (m.rate || 0) / 100 / 12;
  if (mode === 'rate') {
    // La aceeași dobândă și durată, rata e proporțională cu soldul.
    const payment = m.remaining > 0 ? (m.payment * B) / m.remaining : 0;
    const n0 = monthsLeft(m.remaining, m.rate, m.payment);
    const saved = n0 != null ? (m.payment - payment) * n0 - X : null;
    return { X, B, payment, monthsSaved: 0, endDate: m.endDate, interestSaved: saved };
  }
  const n0 = monthsLeft(m.remaining, m.rate, m.payment);
  const n1 = monthsLeft(B, m.rate, m.payment);
  const monthsSaved = n0 != null && n1 != null ? Math.max(0, Math.round(n0 - n1)) : 0;
  const endDate = m.endDate && monthsSaved ? addMonths(m.endDate, -monthsSaved) : m.endDate;
  const interestSaved = n0 != null && n1 != null && r > 0 ? m.payment * (n0 - n1) - X : null;
  return { X, B, payment: m.payment, monthsSaved, endDate, interestSaved };
}

const durata = (n: number) => { const y = Math.floor(n / 12), mo = n % 12; return [y ? `${y} ${y === 1 ? 'an' : 'ani'}` : '', mo ? `${mo} ${mo === 1 ? 'lună' : 'luni'}` : ''].filter(Boolean).join(' și ') || '0 luni'; };

export function PrepaySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { s, update } = useStore();
  const toast = useToast();
  const m = s.mortgage;
  const [amount, setAmount] = useState('');
  const [mine, setMine] = useState('');
  const [mode, setMode] = useState<'term' | 'rate'>('term');
  const [date, setDate] = useState(today());
  useEffect(() => { if (open) { setAmount(''); setMine(''); setMode('term'); setDate(today()); } }, [open]);
  if (!m) return null;
  const X = num(amount);
  const c = X > 0 ? prepayCalc(m, X, mode) : null;
  const myPart = mine.trim() === '' ? X : Math.min(num(mine), X);

  const save = () => {
    if (!c || c.X <= 0) { toast('Scrie suma plătită anticipat', 'error'); return; }
    update((d) => {
      const mm = d.mortgage!;
      const ratio = mm.payment > 0 ? c.payment / mm.payment : 1;
      mm.remaining = Math.round(c.B * 100) / 100;
      if (mode === 'rate') {
        mm.payment = Math.round(c.payment * 100) / 100;
        if (mm.myShare != null) mm.myShare = Math.round(mm.myShare * ratio * 100) / 100;
      } else if (c.endDate) mm.endDate = c.endDate;
      if (myPart > 0) A.addTx(d, { type: 'expense', amount: myPart, category: 'Credit', title: 'Plată anticipată credit ipotecar', date, note: mode === 'rate' ? 'Scade rata' : 'Scade durata' });
    });
    toast('Plată anticipată înregistrată');
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Plată anticipată"
      footer={<Btn variant="primary" className="flex-1" icon={<Check size={18} />} onClick={save}>Înregistrează plata</Btn>}>
      <div className="space-y-3">
        <Field label="Suma plătită anticipat (lei)"><input className={inputCls} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="ex. 10000" /></Field>
        <Field label="Din contul tău (lei)" hint="Cât pleacă din contul tău (se scade din sold). Gol = toată suma"><input className={inputCls} inputMode="decimal" value={mine} onChange={(e) => setMine(e.target.value)} placeholder={X ? String(X) : ''} /></Field>
        <Field label="Data plății"><input className={inputCls} type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Ce alegi la bancă"><Segmented value={mode} onChange={setMode} options={[{ value: 'term', label: 'Scade durata' }, { value: 'rate', label: 'Scade rata' }]} /></Field>
        {c && (
          <div className="rounded-2xl bg-card2 border border-line p-3.5 text-[14px] space-y-1">
            <div>Credit rămas: <b>{money(m.remaining)}</b> → <b>{money(c.B)}</b></div>
            {mode === 'rate'
              ? <div>Rata lunară: <b>{money(m.payment)}</b> → <b>{money(c.payment)}</b> <span className="text-green">(−{money(m.payment - c.payment)})</span>{m.myShare != null && <> · partea ta → <b>{money(m.myShare * (c.payment / m.payment))}</b></>}</div>
              : <div>Durata: cu <b>{durata(c.monthsSaved)}</b> mai scurtă{c.endDate && m.endDate ? <> · se termină <b>{fmtDate(c.endDate, { year: true })}</b></> : null}</div>}
            {c.interestSaved != null && c.interestSaved > 0 && <div>Economie la dobândă: ≈ <b className="text-green">{money(c.interestSaved)}</b></div>}
            <div>Din soldul tău: <b>{money(myPart)}</b></div>
            <div className="text-[12px] text-mute pt-1">Estimare cu dobânda de {m.rate}%. Valorile exacte (și eventualul comision) le dă banca — le poți corecta oricând din cardul creditului.</div>
          </div>
        )}
      </div>
    </Sheet>
  );
}
