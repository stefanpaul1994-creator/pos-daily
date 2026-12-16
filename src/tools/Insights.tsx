import { useMemo, useState } from 'react';
import { Check, Clock, ExternalLink, Play, Printer, Square, ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../lib/store';
import { computeAlerts, financeStats } from '../lib/insights';
import { dayScore, periodReport, weekRange, DEFAULT_W, W_LABEL } from '../lib/score';
import { addDays, addMonths, fmtDate, LUNI, monthKey, today, expandEvents, toMin, hm, nowTZ } from '../lib/date';
import { money } from '../lib/format';
import { go } from '../lib/router';
import { uid } from '../lib/db';
import { speak, stopSpeaking, speechSupported } from '../lib/briefing';
import { Btn, Card, Empty, Pill, Ring, cx, inputCls, useToast } from '../components/ui';

/* ---------- 37 · 44 · 45  Inbox inteligent ---------- */
export function Inbox() {
  const { s, update } = useStore();
  const toast = useToast();
  const alerts = computeAlerts(s);
  const t = today();
  const tasks = s.tasks.filter((x) => !x.done && !x.archived && x.due && x.due <= t);
  const intel = useMemo(() => intelligence(s), [s]);
  const snooze = (id: string, days: number) => { update((d) => { (d.col.snooze = (d.col.snooze || []).filter((x) => x.alert !== id)).push({ id: uid(), createdAt: new Date().toISOString(), alert: id, until: addDays(today(), days) }); }); toast(`Amânat ${days === 1 ? 'până mâine' : `${days} zile`}`); };
  const dismiss = (id: string) => { update((d) => { d.dismissed.push(id); }); toast('Marcat rezolvat'); };
  const C = { danger: '#FF453A', warn: '#FF6B00', info: '#64D2FF' };
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        <Card><div className="text-[24px] font-bold num">{alerts.filter((a) => a.level === 'danger').length}</div><div className="text-[12px] text-mute">urgente</div></Card>
        <Card><div className="text-[24px] font-bold num">{alerts.length}</div><div className="text-[12px] text-mute">mementouri</div></Card>
        <Card><div className="text-[24px] font-bold num">{tasks.length}</div><div className="text-[12px] text-mute">sarcini azi</div></Card>
      </div>
      {!alerts.length && !tasks.length && !intel.length && <Empty title="Inbox gol" text="Nimic nu cere atenție acum. Mementourile apar aici automat din toate modulele." />}
      {alerts.map((a) => (
        <div key={a.id} className="rounded-2xl bg-card2/60 border border-line p-3">
          <div className="flex items-start gap-2"><span className="size-2.5 rounded-full mt-1.5 shrink-0" style={{ background: C[a.level] }} />
            <div className="flex-1 min-w-0"><div className="text-[14.5px] font-semibold">{a.title}</div><div className="text-[12.5px] text-mute">{a.body}</div></div></div>
          <div className="flex flex-wrap gap-1.5 mt-2 pl-4">
            <Btn size="sm" icon={<ExternalLink size={13} />} onClick={() => go(a.route)}>Deschide</Btn>
            <Btn size="sm" icon={<Clock size={13} />} onClick={() => snooze(a.id, 1)}>Mâine</Btn>
            <Btn size="sm" onClick={() => snooze(a.id, 7)}>7 zile</Btn>
            <Btn size="sm" variant="primary" icon={<Check size={13} />} onClick={() => dismiss(a.id)}>Rezolvat</Btn>
          </div>
        </div>
      ))}
      {tasks.length > 0 && (
        <Card>
          <div className="text-[13px] font-semibold mb-1">Sarcini de azi și restante</div>
          {tasks.map((x) => (
            <label key={x.id} className="flex items-center gap-2.5 min-h-9 text-[14px]">
              <input type="checkbox" className="size-5 accent-[var(--accent)]" onChange={() => update((d) => { const y = d.tasks.find((z) => z.id === x.id); if (y) { y.done = true; y.completedAt = new Date().toISOString(); } })} />
              <span className="flex-1">{x.title}</span>{x.due! < t && <Pill color="#FF453A">restantă</Pill>}
            </label>
          ))}
        </Card>
      )}
      {intel.length > 0 && (
        <Card>
          <div className="text-[13px] font-semibold mb-1">P•OS Intelligence</div>
          <div className="text-[12px] text-mute mb-2">Observații calculate local din datele tale.</div>
          {intel.map((x, i) => <div key={i} className="text-[13.5px] py-1 border-t border-line first:border-0">{x}</div>)}
        </Card>
      )}
    </div>
  );
}

function intelligence(s: ReturnType<typeof useStore>['s']) {
  const out: string[] = []; const P = s.settings.privacy;
  const m = monthKey(today()); const pm = monthKey(addMonths(today(), -1));
  const day = Number(today().slice(8, 10));
  const sumCat = (mk: string, upto?: number) => { const r: Record<string, number> = {}; for (const t of s.txs) if (t.type === 'expense' && t.date.startsWith(mk) && (!upto || Number(t.date.slice(8, 10)) <= upto)) r[t.category] = (r[t.category] || 0) + t.amount; return r; };
  const cur = sumCat(m), prev = sumCat(pm, day);
  for (const [c, v] of Object.entries(cur)) { const p = prev[c] || 0; if (p > 50 && v > p * 1.3) out.push(`${c}: ${money(v, P)} până azi, cu ${Math.round((v / p - 1) * 100)}% mai mult decât în aceeași perioadă a lunii trecute (${money(p, P)}).`); }
  const f = financeStats(s);
  if (f.hasBudget && !f.fromBalance && f.remaining < 0) out.push(`Bugetul lunii este depășit cu ${money(-f.remaining, P)}.`);
  const subs = s.subs.filter((x) => x.active); if (subs.length) out.push(`Ai ${subs.length} abonamente active.`);
  const overdue = s.tasks.filter((t) => !t.done && !t.archived && t.due && t.due < addDays(today(), -7)); if (overdue.length) out.push(`${overdue.length} sarcini sunt restante de peste o săptămână — merită replanificate sau șterse.`);
  const shop = s.shopping.filter((x) => !x.done); if (shop.length >= 5) out.push(`Lista de cumpărături are ${shop.length} produse nebifate.`);
  return out;
}

/* ---------- 42  Daily Score ---------- */
export function Score() {
  const { s, update } = useStore();
  const [date, setDate] = useState(today());
  const d = dayScore(s, date);
  const week = Array.from({ length: 7 }, (_, i) => addDays(date, i - 6)).map((x) => ({ x, v: dayScore(s, x).score }));
  const setW = (k: string, v: number) => update((st) => { st.settings.ext = { ...(st.settings.ext || {}), scoreW: { ...DEFAULT_W, ...(st.settings.ext?.scoreW || {}), [k]: v } }; });
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Btn icon={<ChevronLeft size={16} />} onClick={() => setDate(addDays(date, -1))}><span className="sr-only">Ziua anterioară</span></Btn>
        <div className="text-[15px] font-semibold">{fmtDate(date, { weekday: true })}</div>
        <Btn icon={<ChevronRight size={16} />} onClick={() => setDate(addDays(date, 1))} disabled={date >= today()}><span className="sr-only">Ziua următoare</span></Btn>
      </div>
      <Card className="flex items-center gap-4">
        <Ring value={d.score ?? 0} size={96} stroke={9}><span className="text-[26px] font-bold num">{d.score ?? '—'}</span></Ring>
        <div className="text-[13px] text-mute">{d.score == null ? 'Nu există încă date pentru această zi. Scorul se calculează doar din ce introduci (sarcini, sănătate, cheltuieli, focus).' : 'Componentele fără date nu sunt luate în calcul.'}</div>
      </Card>
      <Card>
        {d.parts.map((p) => (
          <div key={p.k} className="py-2 border-t border-line first:border-0">
            <div className="flex justify-between text-[14px]"><span>{p.label}</span><span className="num">{p.value == null ? '—' : `${Math.round(p.value * 100)}%`}</span></div>
            <div className="text-[12px] text-mute">{p.detail}</div>
            <div className="flex items-center gap-2 mt-1 text-[12px] text-mute">pondere
              <input type="range" min={0} max={50} value={d.W[p.k]} onChange={(e) => setW(p.k, Number(e.target.value))} className="flex-1 accent-[var(--accent)]" /><span className="num w-6 text-right">{d.W[p.k]}</span></div>
          </div>
        ))}
        <div className="flex items-center gap-2 text-[12.5px] text-mute pt-2">Obiectiv focus (min/zi)
          <input className={cx(inputCls, 'h-9 w-20 num')} inputMode="numeric" value={s.settings.ext?.focusGoal ?? 50} onChange={(e) => update((st) => { st.settings.ext = { ...(st.settings.ext || {}), focusGoal: Number(e.target.value) || 0 }; })} /></div>
      </Card>
      <Card>
        <div className="text-[13px] font-semibold mb-2">Ultimele 7 zile</div>
        <div className="flex items-end gap-1.5 h-24">
          {week.map((w) => <button key={w.x} onClick={() => setDate(w.x)} className="flex-1 flex flex-col items-center gap-1"><div className="w-full rounded-md bg-[var(--accent)]" style={{ height: `${(w.v ?? 0) * 0.8}px`, opacity: w.x === date ? 1 : 0.45 }} /><span className="text-[10px] text-mute num">{w.v ?? '–'}</span></button>)}
        </div>
      </Card>
      {Object.keys(W_LABEL).length === 0 && null}
    </div>
  );
}

/* ---------- 43  Raport săptămânal  ·  62  Replay ---------- */
function reportText(r: ReturnType<typeof periodReport>, P: boolean, title: string) {
  const L: string[] = [title + '.'];
  L.push(r.txCount ? `Cheltuieli ${money(r.expense, P)}, venituri ${money(r.income, P)}.` : 'Nu au fost înregistrate tranzacții.');
  if (r.cats.length) L.push(`Cele mai mari categorii: ${r.cats.slice(0, 3).map(([c, v]) => `${c} ${money(v, P)}`).join(', ')}.`);
  L.push(`${r.tasksDone} sarcini finalizate, ${r.events} evenimente în calendar.`);
  if (r.steps != null) L.push(`Media pașilor: ${Math.round(r.steps)}.`);
  if (r.sleep != null) L.push(`Somn mediu: ${r.sleep.toFixed(1)} ore.`);
  if (r.focus) L.push(`Timp de focus: ${r.focus} minute.`);
  if (r.fuel) L.push(`Combustibil: ${money(r.fuel, P)}.`);
  if (r.biz) L.push(`${r.biz} evenimente la Grădina cu Trandafiri.`);
  if (r.memories || r.lucas) L.push(`${r.memories} amintiri și ${r.lucas} însemnări în jurnalul lui Lucas.`);
  return L;
}
function printText(title: string, L: string[]) {
  const w = window.open('', '_blank'); if (!w) return;
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${title}</title><style>body{font-family:-apple-system,system-ui;max-width:640px;margin:32px auto;line-height:1.6}h1{font-size:24px}</style><h1>${title}</h1>${L.slice(1).map((l) => `<p>${l.replace(/</g, '&lt;')}</p>`).join('')}<script>setTimeout(()=>print(),300)</script>`); w.document.close();
}
function ReportView({ from, to, title }: { from: string; to: string; title: string }) {
  const { s } = useStore(); const P = s.settings.privacy;
  const r = periodReport(s, from, to); const L = reportText(r, P, title);
  const [playing, setPlaying] = useState(false);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[['Cheltuieli', money(r.expense, P)], ['Venituri', money(r.income, P)], ['Sarcini făcute', r.tasksDone], ['Evenimente', r.events], ['Focus', `${r.focus} min`], ['Combustibil', money(r.fuel, P)], ['Amintiri', r.memories + r.lucas], ['Grădină', r.biz]].map(([l, v]) => (
          <Card key={String(l)}><div className="text-[12px] text-mute">{l}</div><div className="text-[18px] font-bold num">{v}</div></Card>
        ))}
      </div>
      <Card>{L.slice(1).map((l, i) => <p key={i} className="text-[14px] py-0.5">{l}</p>)}</Card>
      <div className="flex gap-2">
        {speechSupported() && <Btn variant="primary" icon={playing ? <Square size={16} /> : <Play size={16} />} onClick={() => { if (playing) { stopSpeaking(); setPlaying(false); } else { setPlaying(true); speak(L.join(' '), { voice: s.settings.briefingVoice, rate: s.settings.briefingRate, onEnd: () => setPlaying(false) }); } }}>{playing ? 'Oprește' : 'Ascultă'}</Btn>}
        <Btn icon={<Printer size={16} />} onClick={() => printText(title, L)}>PDF / printează</Btn>
      </div>
    </div>
  );
}
export function Weekly() {
  const [end, setEnd] = useState(today()); const { from, to } = weekRange(end);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Btn icon={<ChevronLeft size={16} />} onClick={() => setEnd(addDays(end, -7))}><span className="sr-only">Săptămâna anterioară</span></Btn>
        <div className="text-[14px] font-semibold">{fmtDate(from)} – {fmtDate(to)}</div>
        <Btn icon={<ChevronRight size={16} />} onClick={() => setEnd(addDays(end, 7))} disabled={end >= today()}><span className="sr-only">Săptămâna următoare</span></Btn>
      </div>
      <ReportView from={from} to={to} title={`Raportul săptămânii ${fmtDate(from)} – ${fmtDate(to)}`} />
    </div>
  );
}
export function Replay() {
  const [mode, setMode] = useState<'luna' | 'anul'>('luna');
  const [ref, setRef] = useState(today());
  const y = ref.slice(0, 4); const m = Number(ref.slice(5, 7));
  const from = mode === 'luna' ? `${ref.slice(0, 7)}-01` : `${y}-01-01`;
  const to = mode === 'luna' ? addDays(addMonths(from, 1), -1) : `${y}-12-31`;
  const title = mode === 'luna' ? `Replay ${LUNI[m - 1]} ${y}` : `Replay ${y}`;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <Btn icon={<ChevronLeft size={16} />} onClick={() => setRef(addMonths(ref, mode === 'luna' ? -1 : -12))}><span className="sr-only">Înapoi</span></Btn>
        <div className="flex gap-1">{(['luna', 'anul'] as const).map((k) => <button key={k} onClick={() => setMode(k)} className={cx('h-9 px-3 rounded-xl text-[13px]', mode === k ? 'bg-[var(--accent)] text-black font-semibold' : 'bg-card2')}>{k === 'luna' ? 'Lună' : 'An'}</button>)}</div>
        <Btn icon={<ChevronRight size={16} />} onClick={() => setRef(addMonths(ref, mode === 'luna' ? 1 : 12))}><span className="sr-only">Înainte</span></Btn>
      </div>
      <div className="text-center text-[18px] font-bold">{title}</div>
      <ReportView from={from} to={to > today() ? today() : to} title={title} />
    </div>
  );
}

/* ---------- 100  P•OS Daily în 60 de secunde ---------- */
export function Sixty() {
  const { s, update } = useStore();
  const toast = useToast();
  const [log, setLog] = useState<string[]>([]);
  const t = today(); const nowM = toMin(hm(nowTZ()));
  const items: { k: string; title: string; why: string; open: string; resolve?: () => void; later?: () => void }[] = [];
  const ev = expandEvents(s.events, t, addDays(t, 1)).find((e) => !e.allDay && e.start && (e.occ > t || toMin(e.start) >= nowM));
  if (ev) items.push({ k: 'ev', title: `Următoarea plecare: ${ev.title} · ${ev.occ === t ? 'azi' : 'mâine'} la ${ev.start}`, why: ev.location ? `are locație (${ev.location}) — verifică traficul` : 'e următorul eveniment cu oră din calendar', open: 'traffic' });
  const task = s.tasks.filter((x) => !x.done && !x.archived && x.due && x.due <= t).sort((a, b) => a.priority - b.priority || String(a.due).localeCompare(String(b.due)))[0];
  if (task) items.push({ k: 'task', title: `Sarcină: ${task.title}`, why: task.due! < t ? `restantă din ${fmtDate(task.due!)}` : 'programată azi, prioritate maximă dintre cele rămase', open: 'tasks',
    resolve: () => update((d) => { const x = d.tasks.find((y) => y.id === task.id); if (x) { x.done = true; x.completedAt = new Date().toISOString(); } }),
    later: () => update((d) => { const x = d.tasks.find((y) => y.id === task.id); if (x) x.due = addDays(t, 1); }) });
  const dec = ((s.col.decisions || []) as any[]).filter((r) => !r.outcome && r.review && r.review <= addDays(t, 3))[0]
    || ((s.col.cases || []) as any[]).filter((r) => r.status !== 'rezolvat' && r.nextCheck && r.nextCheck <= t)[0];
  if (dec) items.push({ k: 'dec', title: `Decizie / verificare: ${dec.title}`, why: dec.review ? `ai programat reevaluarea pe ${fmtDate(dec.review)}` : `termenul promis a fost ${fmtDate(dec.nextCheck)}`, open: dec.review ? 'm/decisions' : 'm/cases' });
  const al = computeAlerts(s).find((a) => /^bday:|^gift:|^gev:|^biz:/.test(a.id));
  if (al) items.push({ k: 'fam', title: al.title, why: al.body, open: al.route, later: () => update((d) => { (d.col.snooze = d.col.snooze || []).push({ id: uid(), createdAt: new Date().toISOString(), alert: al.id, until: addDays(t, 1) }); }) });
  const doIt = (it: (typeof items)[number], f?: () => void, what = 'rezolvat') => { f?.(); setLog((l) => [...l, `${it.title} — ${what}`]); toast(what[0].toUpperCase() + what.slice(1)); };
  return (
    <div className="space-y-3">
      {!items.length ? <div className="min-h-[50vh] grid place-items-center text-center text-mute text-[15px]">Nimic urgent acum.</div> : items.map((it) => (
        <Card key={it.k}>
          <div className="text-[15px] font-semibold">{it.title}</div>
          <div className="text-[12.5px] text-mute mt-0.5">De ce: {it.why}</div>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {it.resolve && <Btn size="sm" variant="primary" onClick={() => doIt(it, it.resolve)}>Rezolvă</Btn>}
            {it.later && <Btn size="sm" onClick={() => doIt(it, it.later, 'amânat pe mâine')}>Amână</Btn>}
            <Btn size="sm" onClick={() => go(it.open)}>Detalii</Btn>
          </div>
        </Card>
      ))}
      {log.length > 0 && <Card><div className="text-[13px] font-semibold mb-1">Ce s-a schimbat</div>{log.map((l, i) => <div key={i} className="text-[13px]">✓ {l}</div>)}<div className="text-[12px] text-mute mt-1">Rămase în așteptare: {Math.max(0, items.length)}</div></Card>}
    </div>
  );
}
