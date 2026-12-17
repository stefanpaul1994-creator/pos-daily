import { useMemo, useRef, useState } from 'react';
import { Download, Upload, Play, Trash2, Plus, Share2, Clock } from 'lucide-react';
import { useStore } from '../lib/store';
import { uid } from '../lib/db';
import { A, avgConsumption } from '../lib/actions';
import { addDays, addMonths, expandEvents, fmtDate, fromMin, hm, LUNI, monthKey, nowTZ, parse, today, toMin } from '../lib/date';
import { download, money, num, parseCSV } from '../lib/format';
import { go } from '../lib/router';
import { guessCategory } from '../lib/scan';
import { Btn, Card, Empty, Field, NeedsConfig, Pill, Segmented, Toggle, cx, inputCls, useToast } from '../components/ui';
import { RowI, DC } from '../components/ds';
import type { AppState, Rec } from '../lib/types';

const N = (x: any) => (Number.isFinite(Number(x)) ? Number(x) : 0);
const col = (s: AppState, k: string) => (s.col?.[k] || []) as Rec[];
const ext = (s: AppState) => s.settings.ext || {};

/* ---------- 26  Life Timeline ---------- */
export function Timeline() {
  const { s } = useStore(); const [y, setY] = useState(today().slice(0, 4));
  const items = useMemo(() => {
    const out: { d: string; t: string; k: string; c: string; go?: string }[] = [];
    s.memories.forEach((m) => out.push({ d: m.date, t: m.title, k: 'Amintire', c: '#FF375F', go: 'memories' }));
    s.projectsP.forEach((p) => { if (p.createdAt) out.push({ d: p.createdAt.slice(0, 10), t: `Proiect început: ${p.name}`, k: 'Proiect', c: '#BF5AF2', go: 'projects' }); });
    s.goals.forEach((g) => g.current >= g.target && out.push({ d: g.createdAt.slice(0, 10), t: `Obiectiv atins: ${g.title}`, k: 'Obiectiv', c: '#30D158', go: 'goals' }));
    s.tasks.filter((x) => x.done && x.priority === 1 && x.completedAt).forEach((x) => out.push({ d: x.completedAt!.slice(0, 10), t: x.title, k: 'Sarcină importantă', c: '#0A84FF', go: 'tasks' }));
    s.events.filter((e) => e.important).forEach((e) => out.push({ d: e.date, t: e.title, k: 'Eveniment', c: '#FF6B00', go: 'calendar' }));
    s.txs.filter((t) => t.amount >= 1000).forEach((t) => out.push({ d: t.date, t: `${t.title} · ${money(t.amount, s.settings.privacy)}`, k: t.type === 'income' ? 'Venit mare' : 'Cheltuială mare', c: '#FFD60A', go: 'finance' }));
    s.cars.forEach((c) => c.expenses.forEach((e) => out.push({ d: e.date, t: `${c.name || c.make}: ${e.title}`, k: 'Mașină', c: '#64D2FF', go: 'garage' })));
    col(s, 'medical').forEach((r) => out.push({ d: r.date, t: r.title, k: 'Medical', c: '#FF453A', go: 'm/medical' }));
    col(s, 'travel').forEach((r) => r.start && out.push({ d: r.start, t: `Călătorie: ${r.title}`, k: 'Călătorie', c: '#64D2FF', go: 'm/travel' }));
    return out.filter((x) => x.d).sort((a, b) => b.d.localeCompare(a.d));
  }, [s]);
  const years = [...new Set(items.map((x) => x.d.slice(0, 4)))].sort().reverse();
  const list = items.filter((x) => x.d.startsWith(y));
  return (
    <div className="space-y-3">
      {years.length > 1 && <Segmented value={y} onChange={setY} options={years.slice(0, 6).map((v) => ({ value: v, label: v }))} />}
      {!list.length ? <Empty title="Nimic în acest an" text="Cronologia se construiește din amintiri, proiecte, obiective atinse, sarcini prioritare, evenimente importante, cheltuieli mari, mașină, dosarul medical și călătorii." /> :
        <div className="relative pl-5 border-l border-line ml-2">
          {list.map((x, i) => (
            <button key={i} onClick={() => x.go && go(x.go)} className="block w-full text-left mb-3 relative">
              <span className="absolute -left-[27px] top-1.5 size-3 rounded-full" style={{ background: x.c }} />
              <div className="text-[12px] text-mute">{fmtDate(x.d, { year: true })} · {x.k}</div>
              <div className="text-[14.5px]">{x.t}</div>
            </button>
          ))}
        </div>}
    </div>
  );
}

/* ---------- 34  Credit Manager ---------- */
export function Credit() {
  const { s } = useStore(); const P = s.settings.privacy; const m = s.mortgage;
  const [extra, setExtra] = useState(0); const [mode, setMode] = useState<'term' | 'rate'>('term');
  if (!m || !m.remaining) return <Empty title="Creditul nu e configurat" text="Introdu soldul, rata și dobânda în Buget → Credit ipotecar." action={<Btn variant="primary" onClick={() => go('finance')}>Deschide Bugetul</Btn>} />;
  const r = m.rate / 100 / 12;
  const sched = (bal: number, pay: number) => { const rows: { i: number; int: number; princ: number; bal: number }[] = []; let b = bal; for (let i = 1; b > 0.5 && i < 600; i++) { const int = b * r; const pr = Math.min(b, pay - int); if (pr <= 0) break; b -= pr; rows.push({ i, int, princ: pr, bal: b }); } return rows; };
  const base = sched(m.remaining, m.payment);
  const after = m.remaining - extra;
  const newPay = mode === 'rate' && base.length ? (r ? (after * r) / (1 - Math.pow(1 + r, -base.length)) : after / base.length) : m.payment;
  const alt = extra > 0 ? sched(after, newPay) : null;
  const sumInt = (x: typeof base) => x.reduce((a, y) => a + y.int, 0);
  const prepays = s.txs.filter((t) => /anticipat/i.test(t.title)).sort((a, b) => b.date.localeCompare(a.date));
  const endOf = (n: number) => { const d = addMonths(today(), n); return `${LUNI[parse(d).getMonth()]} ${d.slice(0, 4)}`; };
  return (
    <div className="space-y-3">
      <Card>
        <div className="text-[13px] text-mute">Sold rămas</div><div className="text-[26px] font-bold">{money(m.remaining, P)}</div>
        <div className="text-[13px]">Rată {money(m.payment, P)} · dobândă {m.rate}%/an · {base.length} rate rămase (până în {endOf(base.length)})</div>
        <div className="text-[13px] text-mute">Dobândă totală rămasă estimată: {money(sumInt(base), P)}</div>
        {base[0] && <div className="text-[13px] mt-1">Rata următoare: <b>{money(base[0].princ, P)}</b> principal + <b>{money(base[0].int, P)}</b> dobândă</div>}
        <div className="text-[11.5px] text-mute mt-1">Calcul cu dobândă fixă, anuități egale. Graficul oficial al băncii are prioritate.</div>
      </Card>
      <Card className="space-y-2">
        <div className="text-[14px] font-semibold">Simulează o plată anticipată</div>
        <input type="range" min={0} max={Math.min(m.remaining, 200000)} step={1000} value={extra} onChange={(e) => setExtra(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
        <div className="flex items-center gap-2"><input className={cx(inputCls, 'num')} inputMode="numeric" value={extra} onChange={(e) => setExtra(N(e.target.value))} /><span className="text-[13px]">lei</span></div>
        <Segmented value={mode} onChange={setMode} options={[{ value: 'term', label: 'Reduc perioada' }, { value: 'rate', label: 'Reduc rata' }]} />
        {alt && <div className="text-[13.5px]">{mode === 'term' ? <>Termină în <b>{endOf(alt.length)}</b> ({base.length - alt.length} rate mai puțin)</> : <>Rata nouă: <b>{money(newPay, P)}</b> (−{money(m.payment - newPay, P)})</>} · dobândă economisită ≈ <b>{money(sumInt(base) - sumInt(alt), P)}</b></div>}
      </Card>
      <Card>
        <div className="text-[14px] font-semibold mb-1">Plăți anticipate înregistrate</div>
        {prepays.length ? prepays.map((t) => <div key={t.id} className="flex justify-between text-[13.5px] py-0.5"><span>{fmtDate(t.date, { year: true })} · {t.title}</span><span className="num">{money(t.amount, P)}</span></div>) : <div className="text-[13px] text-mute">Niciuna. Se înregistrează din Buget → Plată anticipată.</div>}
      </Card>
      <Card>
        <div className="text-[14px] font-semibold mb-1">Graficul estimat (12 luni)</div>
        {base.slice(0, 12).map((x) => <div key={x.i} className="grid grid-cols-4 text-[12.5px] num py-0.5"><span>{endOf(x.i - 1)}</span><span>P {money(x.princ, P)}</span><span>D {money(x.int, P)}</span><span className="text-right">{money(x.bal, P)}</span></div>)}
      </Card>
    </div>
  );
}

/* ---------- 50  Asistent e-mail (lipire text) ---------- */
export function Mail() {
  const { s, update } = useStore(); const toast = useToast(); const [txt, setTxt] = useState('');
  const found = useMemo(() => {
    const t = txt; const out: { kind: string; label: string; run: () => void }[] = [];
    const dates = [...t.matchAll(/\b(\d{1,2})[./-](\d{1,2})[./-](20\d{2})\b/g)].map((m) => `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`);
    const amt = t.match(/(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2})?|\d+(?:[.,]\d{2})?)\s*(?:lei|ron)\b/i);
    const amount = amt ? N(amt[1].replace(/[.\s](?=\d{3})/g, '').replace(',', '.')) : 0;
    const awb = t.match(/\b(?:AWB|colet|tracking)[^\d]{0,20}(\d{8,20})\b/i)?.[1];
    const subj = t.split('\n').find((l) => l.trim().length > 4)?.trim().slice(0, 80) || 'Din e-mail';
    const time = t.match(/\b(?:ora|la)\s*(\d{1,2})[:.](\d{2})\b/i);
    if (awb) out.push({ kind: 'Colet', label: `AWB ${awb}`, run: () => update((d) => { (d.col.parcels = d.col.parcels || []).push({ id: uid(), createdAt: new Date().toISOString(), title: subj, awb, status: 'în tranzit' }); }) });
    if (dates[0]) out.push({ kind: 'Eveniment', label: `${subj} · ${fmtDate(dates[0], { year: true })}${time ? ` ${time[1]}:${time[2]}` : ''}`, run: () => update((d) => { d.events.push({ id: uid(), title: subj, date: dates[0], start: time ? `${time[1].padStart(2, '0')}:${time[2]}` : undefined, allDay: !time, cat: 'personal', recurrence: 'none', reminder: 60, notes: 'Din e-mail' }); }) });
    if (amount && /factur|scaden|plat/i.test(t)) out.push({ kind: 'Sarcină de plată', label: `Plătește ${money(amount)}${dates[0] ? ` până pe ${fmtDate(dates[0])}` : ''}`, run: () => update((d) => { d.tasks.push({ id: uid(), title: `Plătește: ${subj} (${money(amount)})`, cat: 'personal', priority: 2, due: dates[0], recurrence: 'none', subtasks: [], done: false, order: d.tasks.length, createdAt: new Date().toISOString() }); }) });
    if (amount && /comand|bon|chitan|achitat|plătit/i.test(t)) out.push({ kind: 'Cheltuială', label: `${money(amount)} · ${guessCategory(subj, s, 'expense')}`, run: () => update((d) => { A.addTx(d, { type: 'expense', amount, category: guessCategory(subj, d, 'expense'), title: subj, date: dates[0] && dates[0] <= today() ? dates[0] : today() }); }) });
    if (/return|retur/i.test(t)) out.push({ kind: 'Retur', label: subj, run: () => update((d) => { (d.col.returns = d.col.returns || []).push({ id: uid(), createdAt: new Date().toISOString(), title: subj, deadline: dates[0] }); }) });
    return out;
  }, [txt, s]);
  return (
    <div className="space-y-3">
      <Card className="flex items-center justify-between gap-2"><span className="text-[13px]">Citire automată din Gmail / Outlook</span><NeedsConfig /></Card>
      <Field label="Lipește textul unui e-mail (rămâne pe dispozitiv)"><textarea className={cx(inputCls, 'h-40 py-2')} value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="ex. Comanda ta a fost expediată. AWB 1234567890…" /></Field>
      {txt && (found.length ? <Card>{found.map((f, i) => <div key={i} className="flex items-center justify-between gap-2 py-1.5 border-t border-line first:border-0"><div className="text-[13.5px]"><Pill>{f.kind}</Pill> {f.label}</div><Btn size="sm" variant="primary" onClick={() => { f.run(); toast(`${f.kind} adăugat`); }}>Adaugă</Btn></div>)}</Card>
        : <div className="text-[13px] text-mute">Nu am găsit date, sume sau AWB-uri în text.</div>)}
    </div>
  );
}

/* ---------- 55 · 98  Conexiuni și permisiuni ---------- */
export function Connections() {
  const { s, update } = useStore(); const st = s.settings; const e = ext(s);
  const setExt = (k: string, v: any) => update((d) => { d.settings.ext = { ...(d.settings.ext || {}), [k]: v }; });
  const rows: { name: string; what: string; on: boolean; toggle?: () => void; cfg?: string; note?: string }[] = [
    { name: 'Sincronizare Firebase (Grădina)', what: 'Toate datele P•OS, criptate în tranzit, în contul tău', on: !!st.syncEnabled, cfg: 'settings', note: st.lastSync ? `Ultima: ${new Date(st.lastSync).toLocaleString('ro-RO')}` : 'Nicio sincronizare' },
    { name: 'Gemini (citire bonuri, etichete, mese)', what: 'Imaginea trimisă la Google doar la apăsare', on: !!st.scanAiConsent, toggle: () => update((d) => { d.settings.scanAiConsent = !d.settings.scanAiConsent; }) },
    { name: 'Asistent P•AI extern', what: 'Întrebările și contextul ales', on: !!st.aiConsent, toggle: () => update((d) => { d.settings.aiConsent = !d.settings.aiConsent; }) },
    { name: 'Open Food Facts', what: 'Doar codul de bare', on: !!e.offConsent, toggle: () => setExt('offConsent', !e.offConsent) },
    { name: 'Open-Meteo (vreme, aer)', what: 'Coordonatele orașelor salvate', on: true, note: 'Fără cont, fără date personale' },
    { name: 'Rutare (OSRM / server propriu)', what: 'Coordonatele locurilor salvate', on: true, note: st.trafficEndpoint ? 'Server propriu configurat' : 'OSRM public, fără trafic live' },
    { name: 'Notificări', what: 'Mementouri pe acest dispozitiv', on: !!st.notifications, toggle: () => update((d) => { d.settings.notifications = !d.settings.notifications; }) },
    { name: 'Google Calendar', what: 'Evenimente', on: !!st.gcalConnected, cfg: 'settings', note: 'Necesită configurare' },
    { name: 'Apple Health / Apple Watch', what: 'Pași, somn, puls', on: false, cfg: 'native/watch', note: 'Necesită aplicația nativă' },
    { name: 'Gmail / Outlook', what: 'E-mailuri cu facturi și colete', on: false, cfg: 'x/mail', note: 'Necesită configurare' },
    { name: 'Family Hub / E•OS (Elena)', what: 'Doar categoriile alese în „Ce partajez”', on: !!e.fam, cfg: 'fam', note: e.fam ? `Familia „${e.fam.name}”` : 'Necesită configurare (Firebase + invitație)' },
    { name: 'Bănci (Open Banking)', what: 'Tranzacții', on: false, cfg: 'x/csv', note: 'Necesită configurare — până atunci, import CSV' },
  ];
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <Card key={r.name} className="flex items-center gap-3">
          <div className="flex-1 min-w-0"><div className="text-[14.5px] font-semibold">{r.name}</div><div className="text-[12.5px] text-mute">{r.what}{r.note ? ` · ${r.note}` : ''}</div></div>
          {r.toggle ? <div className="w-[54px] shrink-0"><Toggle label="" checked={r.on} onChange={() => r.toggle!()} /></div> : r.cfg ? (r.on ? <Pill color="#30D158">activ</Pill> : <NeedsConfig onClick={() => go(r.cfg!)} />) : <Pill color="#30D158">activ</Pill>}
        </Card>
      ))}
      <div className="text-[12px] text-mute px-1">Oprirea unui acord împiedică trimiterile viitoare; cheile secrete rămân doar pe server.</div>
    </div>
  );
}

/* ---------- 58 · 99  Automatizări ---------- */
const TRIG: Record<string, string> = { day: 'În ziua X a lunii', balance: 'Soldul scade sub X lei', bill: 'O factură e scadentă în X zile', pantry: 'Un produs din cămară scade sub X', weekday: 'În fiecare zi a săptămânii X (1=luni)' };
const ACT: Record<string, string> = { task: 'Creează sarcina', shop: 'Adaugă pe lista de cumpărături', note: 'Notiță în Inbox' };
export function evalRule(s: AppState, r: Rec): string[] {
  const t = today(); const p = N(r.param);
  switch (r.trigger) {
    case 'day': return Number(t.slice(8)) === p ? [r.text] : [];
    case 'weekday': return ((parse(t).getDay() + 6) % 7) + 1 === p ? [r.text] : [];
    case 'balance': return s.balance < p ? [`${r.text} (sold ${money(s.balance)})`] : [];
    case 'bill': return s.bills.filter((b) => !b.paid && b.due <= addDays(t, p) && b.due >= t).map((b) => `${r.text || 'Plătește'}: ${b.name} (${fmtDate(b.due)})`);
    case 'pantry': return col(s, 'pantry').filter((x) => N(x.qty) < p).map((x) => (r.action === 'shop' ? String(x.title) : `${r.text || 'Cumpără'}: ${x.title}`));
  }
  return [];
}
export function runRules(d: AppState, force = false, onlyId?: string) {
  const t = today(); let n = 0;
  for (const r of col(d, 'auto')) {
    if (onlyId ? r.id !== onlyId : !r.active || (!force && r.lastRun === t)) continue;
    const hits = evalRule(d, r); if (!hits.length) continue;
    for (const h of hits) {
      if (r.action === 'task' && !d.tasks.some((x) => !x.done && x.title === h)) d.tasks.push({ id: uid(), title: h, cat: 'personal', priority: 2, due: t, recurrence: 'none', subtasks: [], done: false, order: d.tasks.length, createdAt: new Date().toISOString() });
      if (r.action === 'shop' && !d.shopping.some((x) => !x.done && x.title.toLowerCase() === h.toLowerCase())) d.shopping.push({ id: uid(), title: h, done: false, addedAt: new Date().toISOString() });
      if (r.action === 'note') d.notes.unshift({ id: uid(), title: `Automatizare: ${r.title}`, body: h, updatedAt: new Date().toISOString() });
      n++;
    }
    r.lastRun = t; (d.col.autolog = d.col.autolog || []).unshift({ id: uid(), createdAt: new Date().toISOString(), title: r.title, hits: hits.length });
    d.col.autolog = d.col.autolog.slice(0, 50);
  }
  return n;
}
export function Automations() {
  const { s, update } = useStore(); const toast = useToast();
  const rules = col(s, 'auto'); const [f, setF] = useState({ title: '', trigger: 'day', param: '1', action: 'task', text: '' });
  return (
    <div className="space-y-3">
      <Card className="space-y-1">
        <Field label="Nume"><input className={inputCls} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="ex. Citire index apă" /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Când"><select className={inputCls} value={f.trigger} onChange={(e) => setF({ ...f, trigger: e.target.value })}>{Object.entries(TRIG).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="X"><input className={cx(inputCls, 'num')} inputMode="numeric" value={f.param} onChange={(e) => setF({ ...f, param: e.target.value })} /></Field>
          <Field label="Atunci"><select className={inputCls} value={f.action} onChange={(e) => setF({ ...f, action: e.target.value })}>{Object.entries(ACT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Text"><input className={inputCls} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} placeholder="ex. Transmite indexul" /></Field>
        </div>
        <Btn variant="primary" icon={<Plus size={16} />} onClick={() => { if (!f.title) { toast('Dă un nume regulii', 'error'); return; } update((d) => { (d.col.auto = d.col.auto || []).push({ id: uid(), createdAt: new Date().toISOString(), ...f, active: true }); }); setF({ ...f, title: '', text: '' }); toast('Regulă salvată'); }}>Adaugă regula</Btn>
      </Card>
      {!rules.length ? <Empty title="Nicio automatizare" text="Regulile rulează o dată pe zi, când deschizi aplicația. Folosește „Simulează” ca să vezi ce ar face azi." /> : rules.map((r) => { const hits = evalRule(s, r); return (
        <Card key={r.id}>
          <div className="flex items-center gap-2"><div className="flex-1"><div className="text-[14.5px] font-semibold">{r.title}</div><div className="text-[12.5px] text-mute">{TRIG[r.trigger]?.replace('X', r.param)} → {ACT[r.action]}{r.text ? `: ${r.text}` : ''}{r.lastRun ? ` · ultima rulare ${fmtDate(r.lastRun)}` : ''}</div></div>
            <div className="w-[54px] shrink-0"><Toggle label="" checked={!!r.active} onChange={() => update((d) => { const x = (d.col.auto || []).find((y) => y.id === r.id); if (x) x.active = !x.active; })} /></div></div>
          <div className="text-[12.5px] mt-1.5">{hits.length ? <>Simulare azi: <b>{hits.length}</b> — {hits.slice(0, 3).join('; ')}</> : <span className="text-mute">Simulare azi: nu se declanșează.</span>}</div>
          <div className="flex gap-2 mt-2"><Btn size="sm" icon={<Play size={14} />} onClick={() => { let n = 0; update((d) => { n = runRules(d, true, r.id); }); toast(n ? `${n} acțiuni executate` : 'Nimic de făcut azi'); }}>Rulează acum</Btn>
            <Btn size="sm" icon={<Trash2 size={14} />} onClick={() => confirm('Ștergi regula?') && update((d) => { d.col.auto = (d.col.auto || []).filter((y) => y.id !== r.id); })}>Șterge</Btn></div>
        </Card>
      ); })}
    </div>
  );
}

/* ---------- 68 · 69  Ziua: goluri și întârzieri ---------- */
export function DayPlan() {
  const { s, update } = useStore(); const toast = useToast(); const t = today(); const nowM = toMin(hm(nowTZ()));
  const evs = expandEvents(s.events, t, t).filter((e) => !e.allDay && e.start).sort((a, b) => a.start!.localeCompare(b.start!));
  const ws = toMin(s.settings.workStart || '08:00'), we = 22 * 60;
  const gaps: { from: number; to: number }[] = []; let cur = Math.max(ws, nowM);
  for (const e of evs) { const a = toMin(e.start!), b = toMin(e.end || e.start!) || a + 30; if (a - cur >= 30) gaps.push({ from: cur, to: a }); cur = Math.max(cur, b); }
  if (we - cur >= 30) gaps.push({ from: cur, to: we });
  const upcoming = evs.filter((e) => toMin(e.start!) >= nowM && e.occ === e.date && (e.recurrence === 'none'));
  const late = (m: number) => {
    if (!upcoming.length) { toast('Nu există evenimente de mutat azi', 'error'); return; }
    if (!confirm(`Muți ${upcoming.length} ${upcoming.length === 1 ? 'eveniment' : 'evenimente'} rămase azi cu ${m} minute?`)) return;
    update((d) => { for (const u of upcoming) { const e = d.events.find((x) => x.id === u.id); if (!e?.start) continue; e.start = fromMin(toMin(e.start) + m); if (e.end) e.end = fromMin(toMin(e.end) + m); } });
    toast(`Program decalat cu ${m} minute`);
  };
  const tasks = s.tasks.filter((x) => !x.done && !x.archived && (!x.due || x.due <= t)).sort((a, b) => a.priority - b.priority);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2"><Btn icon={<Clock size={16} />} onClick={() => late(15)}>Întârzii 15 min</Btn><Btn icon={<Clock size={16} />} onClick={() => late(30)}>Întârzii 30 min</Btn></div>
      <div className="text-[12px] text-mute">Se mută doar evenimentele simple (nerecurente) rămase azi. Anunță manual participanții.</div>
      <div className="text-[15px] font-semibold mt-2">Timp liber azi</div>
      {gaps.length ? gaps.map((g, i) => <RowI key={i} icon={<Clock size={19} />} color={DC.green} title={`${fromMin(g.from)} – ${fromMin(g.to)}`} sub={tasks[i] ? `Potrivit pentru: ${tasks[i].title}` : 'Fără sarcini restante'} right={`${g.to - g.from} min`} onClick={() => tasks[i] && update((d) => { const x = d.tasks.find((y) => y.id === tasks[i].id); if (x) { x.due = t; x.time = fromMin(g.from); } })} />) : <div className="text-[13px] text-mute">Nu ai intervale libere de cel puțin 30 de minute până la 22:00.</div>}
      {gaps.length > 0 && tasks.length > 0 && <div className="text-[12px] text-mute">Atinge un interval ca să programezi sarcina sugerată la acea oră.</div>}
    </div>
  );
}

/* ---------- 80  Backup și starea sincronizării ---------- */
export function Backup() {
  const { s } = useStore(); const toast = useToast();
  const counts: [string, number][] = [['Tranzacții', s.txs.length], ['Evenimente', s.events.length], ['Sarcini', s.tasks.length], ['Notițe', s.notes.length], ['Amintiri', s.memories.length], ['Facturi', s.bills.length], ['Mașini', s.cars.length], ['Obiective', s.goals.length], ['Proiecte', s.projectsP.length], ...Object.entries(s.col || {}).filter(([, v]) => v.length).map(([k, v]) => [`Extensie ${k}`, v.length] as [string, number])];
  const size = new Blob([JSON.stringify(s)]).size;
  return (
    <div className="space-y-3">
      <Card>
        <div className="text-[14px] font-semibold">Sincronizare</div>
        <div className="text-[13px] mt-1">{s.settings.syncEnabled ? `Activă · ultima: ${s.settings.lastSync ? new Date(s.settings.lastSync).toLocaleString('ro-RO') : 'niciodată'}` : 'Oprită — datele stau doar pe acest dispozitiv.'}</div>
        <div className="text-[13px] text-mute">Ultima modificare locală: {new Date(s.updatedAt).toLocaleString('ro-RO')} · {(size / 1024).toFixed(0)} KB</div>
        {!s.settings.syncEnabled && <div className="mt-2"><NeedsConfig onClick={() => go('settings')} /></div>}
      </Card>
      <Card><div className="text-[14px] font-semibold mb-1">Ce conține un backup</div>{counts.map(([k, v]) => <div key={k} className="flex justify-between text-[13px] py-0.5"><span>{k}</span><span className="num">{v}</span></div>)}</Card>
      <Btn variant="primary" icon={<Download size={16} />} onClick={() => { download(`pos-daily-backup-${today()}.json`, JSON.stringify({ app: 'pos-daily', version: 1, exportedAt: new Date().toISOString(), state: { ...s, settings: { ...s.settings, firebaseConfig: undefined } } }), 'application/json'); toast('Backup exportat (fără poze)'); }}>Exportă backup</Btn>
      <div className="text-[12px] text-mute">Backupul cu poze și restaurarea sunt în Setări → Date.</div>
    </div>
  );
}

/* ---------- 92  Import extras bancar CSV ---------- */
export function CsvImport() {
  const { s, update } = useStore(); const toast = useToast(); const P = s.settings.privacy;
  const [rows, setRows] = useState<string[][]>([]); const [map, setMap] = useState({ date: 0, desc: 1, amount: 2, skip: 1 });
  const file = useRef<HTMLInputElement>(null);
  const toISO = (v: string) => { const m = v.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4})/) || v.match(/(\d{4})-(\d{2})-(\d{2})/); if (!m) return ''; return m[1].length === 4 ? `${m[1]}-${m[2]}-${m[3]}` : `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; };
  const toNum = (v: string) => { const x = v.replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, ''); return Number(x.replace(',', '.')); };
  const parsed = rows.slice(map.skip).map((r) => { const date = toISO(r[map.date] || ''); const a = toNum(r[map.amount] || ''); const title = (r[map.desc] || '').trim(); const dup = s.txs.some((t) => t.date === date && Math.abs(t.amount - Math.abs(a)) < 0.01); return { date, a, title, dup }; }).filter((x) => x.date && Number.isFinite(x.a) && x.a !== 0);
  const [skipDup, setSkipDup] = useState(true);
  const go_ = parsed.filter((x) => !(skipDup && x.dup));
  return (
    <div className="space-y-3">
      <Btn icon={<Upload size={16} />} onClick={() => file.current?.click()}>Alege fișierul CSV de la bancă</Btn>
      <input ref={file} type="file" accept=".csv,text/csv" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const txt = await f.text(); const sep = (txt.split('\n')[0].match(/;/g) || []).length > (txt.split('\n')[0].match(/,/g) || []).length ? ';' : ','; setRows(sep === ';' ? txt.split(/\r?\n/).filter(Boolean).map((l) => l.split(';').map((c) => c.replace(/^"|"$/g, ''))) : parseCSV(txt)); } e.target.value = ''; }} />
      {rows.length > 0 && <>
        <Card className="space-y-1">
          <div className="text-[12.5px] text-mute">Prima linie: {rows[0].join(' | ').slice(0, 140)}</div>
          <div className="grid grid-cols-4 gap-2">{(['date', 'desc', 'amount', 'skip'] as const).map((k) => <Field key={k} label={{ date: 'Col. dată', desc: 'Col. descriere', amount: 'Col. sumă', skip: 'Linii antet' }[k]}><input className={cx(inputCls, 'num')} inputMode="numeric" value={map[k] + (k === 'skip' ? 0 : 1)} onChange={(e) => setMap({ ...map, [k]: Math.max(0, N(e.target.value) - (k === 'skip' ? 0 : 1)) })} /></Field>)}</div>
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" className="size-4 accent-[var(--accent)]" checked={skipDup} onChange={(e) => setSkipDup(e.target.checked)} />Sări peste posibilele duplicate ({parsed.filter((x) => x.dup).length})</label>
        </Card>
        <Card>{parsed.slice(0, 30).map((x, i) => <div key={i} className={cx('flex justify-between text-[13px] py-0.5', skipDup && x.dup && 'opacity-40 line-through')}><span className="truncate">{fmtDate(x.date)} · {x.title}</span><span className={cx('num', x.a > 0 ? 'text-green' : '')}>{money(x.a, P)}</span></div>)}{parsed.length > 30 && <div className="text-[12px] text-mute">… și încă {parsed.length - 30}</div>}</Card>
        <Btn variant="primary" onClick={() => { if (!confirm(`Importi ${go_.length} tranzacții? Soldul se actualizează.`)) return; update((d) => { for (const x of go_) A.addTx(d, { type: x.a > 0 ? 'income' : 'expense', amount: Math.abs(x.a), title: x.title || 'Tranzacție bancă', category: guessCategory(x.title, d, x.a > 0 ? 'income' : 'expense'), date: x.date, note: 'Import CSV' }); }); toast(`${go_.length} tranzacții importate`); setRows([]); }}>Importă {go_.length} tranzacții</Btn>
        <div className="text-[12px] text-mute">Sumele negative devin cheltuieli, cele pozitive venituri. Fișierul nu părăsește dispozitivul.</div>
      </>}
    </div>
  );
}

/* ---------- 93  Împarte o plată pe categorii ---------- */
export function Split() {
  const { s, update } = useStore(); const toast = useToast(); const P = s.settings.privacy;
  const recent = [...s.txs].filter((t) => t.type === 'expense').sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40);
  const [id, setId] = useState(''); const tx = s.txs.find((t) => t.id === id);
  const [parts, setParts] = useState<{ cat: string; amount: number }[]>([]);
  const rest = tx ? tx.amount - parts.reduce((a, p) => a + p.amount, 0) : 0;
  return (
    <div className="space-y-3">
      <Field label="Plata de împărțit"><select className={inputCls} value={id} onChange={(e) => { setId(e.target.value); setParts([]); }}><option value="">Alege…</option>{recent.map((t) => <option key={t.id} value={t.id}>{fmtDate(t.date)} · {t.title} · {money(t.amount)}</option>)}</select></Field>
      {tx && <Card className="space-y-2">
        {parts.map((p, i) => <div key={i} className="flex gap-2"><select className={inputCls} value={p.cat} onChange={(e) => setParts(parts.map((x, j) => (j === i ? { ...x, cat: e.target.value } : x)))}>{s.categories.map((c) => <option key={c}>{c}</option>)}</select><input className={cx(inputCls, 'num w-28')} inputMode="decimal" value={p.amount || ''} onChange={(e) => setParts(parts.map((x, j) => (j === i ? { ...x, amount: N(e.target.value.replace(',', '.')) } : x)))} /></div>)}
        <Btn size="sm" icon={<Plus size={14} />} onClick={() => setParts([...parts, { cat: s.categories[0], amount: 0 }])}>Adaugă o parte</Btn>
        <div className={cx('text-[13.5px]', rest < -0.005 ? 'text-red' : '')}>Rămâne în „{tx.category}”: {money(rest, P)}</div>
        <Btn variant="primary" onClick={() => { if (rest < -0.005 || !parts.length) { toast('Părțile depășesc suma', 'error'); return; } update((d) => { const o = d.txs.find((t) => t.id === tx.id)!; for (const p of parts.filter((x) => x.amount > 0)) d.txs.push({ id: uid(), type: 'expense', amount: p.amount, category: p.cat, title: `${o.title} (parte)`, date: o.date, note: 'Împărțită' }); o.amount = Math.round(rest * 100) / 100; if (o.amount <= 0) d.txs = d.txs.filter((t) => t.id !== o.id); }); toast('Plată împărțită — soldul nu se schimbă'); setParts([]); setId(''); }}>Salvează împărțirea</Btn>
      </Card>}
    </div>
  );
}

/* ---------- 95  Închiderea lunii ---------- */
export function MonthClose() {
  const { s, update } = useStore(); const toast = useToast(); const P = s.settings.privacy;
  const [m, setM] = useState(monthKey(addMonths(today().slice(0, 8) + '01', -1)));
  const txs = s.txs.filter((t) => monthKey(t.date) === m);
  const inc = txs.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0); const exp = txs.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0);
  const unpaid = s.bills.filter((b) => !b.paid && monthKey(b.due) <= m);
  const other = txs.filter((t) => /alt/i.test(t.category));
  const closed: string[] = ext(s).closedMonths || [];
  const byCat: Record<string, number> = {}; txs.filter((t) => t.type === 'expense').forEach((t) => (byCat[t.category] = (byCat[t.category] || 0) + t.amount));
  const checks = [[`Facturi neplătite până în ${m}`, unpaid.length, 'finance'], ['Tranzacții la „Altele”', other.length, 'finance'], ['Rambursări în așteptare', col(s, 'reimb').filter((r) => !r.done).length, 'm/reimb'], ['Cheltuieli comune nedecontate', col(s, 'shared').filter((r) => !r.settled).length, 'm/shared']] as const;
  return (
    <div className="space-y-3">
      <input type="month" className={inputCls} value={m} onChange={(e) => setM(e.target.value)} />
      <Card>
        <div className="text-[14px] font-semibold">{LUNI[parse(m + '-01').getMonth()]} {m.slice(0, 4)} {closed.includes(m) && <Pill color="#30D158">închisă</Pill>}</div>
        <div className="text-[13.5px] mt-1">Venituri {money(inc, P)} · Cheltuieli {money(exp, P)} · Rezultat <b className={inc - exp >= 0 ? 'text-green' : 'text-red'}>{money(inc - exp, P)}</b></div>
        {Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([c, v]) => <div key={c} className="flex justify-between text-[13px] py-0.5"><span>{c}</span><span className="num">{money(v, P)}</span></div>)}
      </Card>
      <Card>{checks.map(([l, n, r]) => <button key={l} onClick={() => go(r)} className="w-full flex justify-between text-[13.5px] py-1"><span>{l}</span><span className={n ? 'text-orange font-semibold' : 'text-green'}>{n ? n : '✓'}</span></button>)}</Card>
      <Btn variant="primary" onClick={() => { const sav = prompt('Cât muți la economii din rezultatul lunii? (0 = nimic)', String(Math.max(0, Math.round(inc - exp)))); if (sav == null) return; update((d) => { const v = N(sav); if (v > 0) { d.savings += v; d.balance -= v; } d.settings.ext = { ...(d.settings.ext || {}), closedMonths: [...new Set([...closed, m])] }; }); toast('Luna a fost închisă'); }}>{closed.includes(m) ? 'Închide din nou' : 'Închide luna'}</Btn>
    </div>
  );
}

/* ---------- 31  Garaj Pro ---------- */
export function GaragePro() {
  const { s } = useStore(); const P = s.settings.privacy;
  if (!s.cars.length) return <Empty title="Nicio mașină" action={<Btn variant="primary" onClick={() => go('garage')}>Adaugă mașina</Btn>} />;
  return <div className="space-y-3">{s.cars.map((c) => {
    const logs = [...c.fuelLogs].sort((a, b) => a.km - b.km); const km = logs.length > 1 ? logs[logs.length - 1].km - logs[0].km : 0;
    const fuel = logs.reduce((a, l) => a + l.liters * l.price, 0); const exp = c.expenses.reduce((a, e) => a + e.amount, 0);
    const y = today().slice(0, 4); const yFuel = c.fuelLogs.filter((l) => l.date.startsWith(y)).reduce((a, l) => a + l.liters * l.price, 0); const yExp = c.expenses.filter((e) => e.date.startsWith(y)).reduce((a, e) => a + e.amount, 0);
    const park = col(s, 'parking').filter((p) => String(p.date || p.createdAt).startsWith(y)).reduce((a, p) => a + N(p.cost), 0);
    const cons = avgConsumption(c);
    const months = Array.from({ length: 6 }, (_, i) => monthKey(addMonths(today().slice(0, 8) + '01', i - 5))).map((mk) => ({ mk, v: c.fuelLogs.filter((l) => monthKey(l.date) === mk).reduce((a, l) => a + l.liters, 0) }));
    const max = Math.max(1, ...months.map((x) => x.v));
    const tires = c.services.find((x) => x.key === 'anvelope');
    return (
      <Card key={c.id} className="space-y-1.5">
        <div className="text-[15px] font-semibold">{c.name || `${c.make} ${c.model}`}</div>
        <div className="text-[13.5px]">Cost/km: <b>{km ? `${((fuel + exp) / km).toFixed(2)} lei` : '—'}</b> {km ? <span className="text-mute">(pe {num(km)} km între alimentări)</span> : <span className="text-mute">(minim două alimentări cu km)</span>}</div>
        <div className="text-[13.5px]">Consum mediu: <b>{cons ? `${cons.toFixed(1)} l/100 km` : '—'}</b> <span className="text-mute">(doar plinuri complete)</span></div>
        <div className="text-[13.5px]">Anul {y}: carburant {money(yFuel, P)} · service {money(yExp, P)} · parcări {money(park, P)} · total <b>{money(yFuel + yExp + park, P)}</b></div>
        <div className="text-[13.5px]">Anvelope: {tires?.lastDate ? `schimbate ${fmtDate(tires.lastDate, { year: true })}` : 'fără înregistrare'}{tires?.nextDate ? ` · următorul ${fmtDate(tires.nextDate)}` : ''}</div>
        <div className="flex items-end gap-1.5 h-16 pt-1">{months.map((x) => <div key={x.mk} className="flex-1 flex flex-col items-center gap-1"><div className="w-full rounded bg-[var(--accent)]/70" style={{ height: `${(x.v / max) * 44 + 2}px` }} /><span className="text-[10px] text-mute">{LUNI[parse(x.mk + '-01').getMonth()].slice(0, 3)}</span></div>)}</div>
        <div className="text-[11.5px] text-mute">Litri alimentați pe lună</div>
      </Card>
    );
  })}</div>;
}

/* ---------- 97  Partajare temporară a listei ---------- */
export function ShareList() {
  const { s } = useStore(); const toast = useToast();
  const list = s.shopping.filter((x) => !x.done);
  const text = `Lista de cumpărături (${fmtDate(today())})\n` + list.map((x) => `• ${x.title}${x.qty ? ` — ${x.qty}` : ''}`).join('\n');
  return (
    <div className="space-y-3">
      <Card className="flex items-center justify-between gap-2"><span className="text-[13px]">Link live, cu expirare, pentru Elena</span><NeedsConfig text="Necesită sincronizare" onClick={() => go('settings')} /></Card>
      <Card><pre className="whitespace-pre-wrap text-[13px] font-sans">{list.length ? text : 'Lista e goală.'}</pre></Card>
      <div className="flex gap-2">
        <Btn variant="primary" icon={<Share2 size={16} />} onClick={async () => { if (!list.length) return; if (navigator.share) { try { await navigator.share({ text }); } catch { /* anulat */ } } else { await navigator.clipboard.writeText(text); toast('Copiat'); } }}>Trimite copia (doar citire)</Btn>
        <Btn onClick={async () => { await navigator.clipboard.writeText(text); toast('Copiat'); }}>Copiază</Btn>
      </div>
      <div className="text-[12px] text-mute">Se trimite doar textul listei, prin aplicația aleasă de tine. Nu se creează nimic online.</div>
    </div>
  );
}
