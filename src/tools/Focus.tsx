import { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, MapPin, Camera, Navigation, Timer, Trash2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { uid } from '../lib/db';
import { today, fmtDate } from '../lib/date';
import { money } from '../lib/format';
import { A } from '../lib/actions';
import { Btn, Card, Field, ImagePicker, Img, Segmented, cx, inputCls, useToast } from '../components/ui';

const notify = (title: string, body: string) => {
  try { if (typeof Notification !== 'undefined' && Notification.permission === 'granted') navigator.serviceWorker?.ready.then((r) => r.showNotification(title, { body, tag: title })); } catch { /* fără notificări */ }
  try { navigator.vibrate?.([200, 100, 200]); } catch { /* */ }
};
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/* ---------- 59  P•OS Focus  ·  88  Timpul real ---------- */
export function Focus() {
  const { s, update } = useStore();
  const toast = useToast();
  const [work, setWork] = useState<number>(s.settings.ext?.focusWork || 25);
  const [brk, setBrk] = useState<number>(s.settings.ext?.focusBreak || 5);
  const [phase, setPhase] = useState<'work' | 'break'>('work');
  const [end, setEnd] = useState<number | null>(null);
  const [left, setLeft] = useState(work * 60);
  const [taskId, setTaskId] = useState('');
  const [label, setLabel] = useState('');
  const started = useRef<number>(0);
  const tasks = s.tasks.filter((t) => !t.done && !t.archived);
  const title = tasks.find((t) => t.id === taskId)?.title || label.trim();

  useEffect(() => { if (!end) setLeft((phase === 'work' ? work : brk) * 60); }, [work, brk, phase]);
  useEffect(() => {
    if (!end) return;
    const iv = window.setInterval(() => {
      const l = Math.max(0, Math.round((end - Date.now()) / 1000)); setLeft(l);
      if (l === 0) {
        window.clearInterval(iv); setEnd(null);
        if (phase === 'work') { save(work); notify('Sesiune de focus încheiată', `Pauză ${brk} minute`); setPhase('break'); }
        else { notify('Pauza s-a terminat', 'Gata pentru o nouă sesiune'); setPhase('work'); }
      }
    }, 500);
    return () => window.clearInterval(iv);
  }, [end]);

  const save = (minutes: number) => {
    if (minutes < 1) return;
    update((d) => { (d.col.focus = d.col.focus || []).push({ id: uid(), createdAt: new Date().toISOString(), date: today(), minutes, title: title || 'Focus', taskId: taskId || undefined }); });
    toast(`${minutes} min de focus salvate`);
  };
  const start = () => { if (typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission(); started.current = Date.now(); setEnd(Date.now() + left * 1000); };
  const pause = () => { setEnd(null); };
  const stopEarly = () => { if (phase === 'work') { const m = Math.round(((phase === 'work' ? work : brk) * 60 - left) / 60); if (m > 0 && confirm(`Salvezi ${m} minute lucrate?`)) save(m); } setEnd(null); setPhase('work'); setLeft(work * 60); };
  const total = (phase === 'work' ? work : brk) * 60;
  const mm = String(Math.floor(left / 60)).padStart(2, '0'), ss = String(left % 60).padStart(2, '0');
  const sessions = (s.col.focus || []) as any[];
  const todayMin = sessions.filter((x) => x.date === today()).reduce((a, x) => a + (Number(x.minutes) || 0), 0);
  const byTitle: Record<string, number[]> = {}; for (const x of sessions) if (x.title && x.title !== 'Focus') (byTitle[x.title] = byTitle[x.title] || []).push(Number(x.minutes) || 0);
  const stats = Object.entries(byTitle).filter(([, v]) => v.length >= 2).map(([k, v]) => ({ k, n: v.length, med: Math.round(median(v)) })).sort((a, b) => b.n - a.n);

  return (
    <div className="space-y-3">
      <Card className="text-center">
        <div className="text-[13px] text-mute">{phase === 'work' ? 'Focus' : 'Pauză'}{title ? ` · ${title}` : ''}</div>
        <div className="text-[64px] font-bold num leading-none my-3">{mm}:{ss}</div>
        <div className="h-1.5 rounded-full bg-card2 overflow-hidden mb-4"><div className="h-full bg-[var(--accent)] transition-all" style={{ width: `${100 - (left / total) * 100}%` }} /></div>
        <div className="flex justify-center gap-2">
          {end ? <Btn icon={<Pause size={18} />} onClick={pause}>Pauză</Btn> : <Btn variant="primary" icon={<Play size={18} />} onClick={start}>Start</Btn>}
          <Btn icon={<RotateCcw size={16} />} onClick={stopEarly}>Oprește</Btn>
        </div>
        <div className="text-[12px] text-mute mt-3">Azi: {todayMin} minute de focus</div>
      </Card>
      <Card className="space-y-2">
        <Field label="Lucrez la"><select className={inputCls} value={taskId} onChange={(e) => setTaskId(e.target.value)} disabled={!!end}><option value="">— altceva —</option>{tasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select></Field>
        {!taskId && <Field label="Descriere (opțional)"><input className={inputCls} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="ex. Pregătire foișor" disabled={!!end} /></Field>}
        <div className="grid grid-cols-2 gap-2">
          <Field label="Focus (min)"><input className={cx(inputCls, 'num')} inputMode="numeric" value={work} disabled={!!end} onChange={(e) => { const v = Math.max(1, Number(e.target.value) || 1); setWork(v); update((d) => { d.settings.ext = { ...(d.settings.ext || {}), focusWork: v }; }, { silent: true } as any); }} /></Field>
          <Field label="Pauză (min)"><input className={cx(inputCls, 'num')} inputMode="numeric" value={brk} disabled={!!end} onChange={(e) => { const v = Math.max(1, Number(e.target.value) || 1); setBrk(v); update((d) => { d.settings.ext = { ...(d.settings.ext || {}), focusBreak: v }; }, { silent: true } as any); }} /></Field>
        </div>
        <Btn onClick={() => { const v = prompt('Câte minute ai lucrat efectiv?' + (title ? ` (${title})` : '')); if (v) save(Math.round(Number(v.replace(',', '.')) || 0)); }}>Adaugă manual durata reală</Btn>
      </Card>
      <Card>
        <div className="text-[13px] font-semibold mb-1">Timpul real pentru activitățile repetate</div>
        {stats.length ? stats.map((x) => <div key={x.k} className="flex justify-between text-[13.5px] py-0.5"><span>{x.k}</span><span className="num">mediană {x.med} min · {x.n} observații</span></div>)
          : <div className="text-[12.5px] text-mute">După cel puțin două sesiuni cu același nume, apare aici durata mediană propusă ca estimare.</div>}
      </Card>
    </div>
  );
}

/* ---------- 61  Smart Parking ---------- */
export function Parking() {
  const { s, update } = useStore();
  const toast = useToast();
  const list = ((s.col.parking || []) as any[]).slice().reverse();
  const active = list.find((p) => !p.left);
  const [f, setF] = useState<any>({ note: '', minutes: 60, cost: '' });
  const [, tick] = useState(0);
  useEffect(() => { const iv = window.setInterval(() => tick((x) => x + 1), 15000); return () => window.clearInterval(iv); }, []);
  useEffect(() => {
    if (!active?.until) return; const ms = new Date(active.until).getTime() - Date.now() - 10 * 60000;
    if (ms <= 0) return; const t = window.setTimeout(() => notify('Parcarea expiră în 10 minute', active.note || ''), ms); return () => window.clearTimeout(t);
  }, [active?.until]);
  const park = (withLoc: boolean) => {
    const save = (lat?: number, lon?: number) => {
      const cost = Number(String(f.cost).replace(',', '.')) || 0;
      update((d) => {
        (d.col.parking = d.col.parking || []).push({ id: uid(), createdAt: new Date().toISOString(), lat, lon, note: f.note, photo: f.photo, until: f.minutes ? new Date(Date.now() + Number(f.minutes) * 60000).toISOString() : undefined, cost });
        if (cost > 0 && f.addTx) A.addTx(d, { type: 'expense', amount: cost, category: d.categories.includes('Transport') ? 'Transport' : 'Altele', title: 'Parcare', date: today() });
      });
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission();
      toast('Parcare salvată'); setF({ note: '', minutes: 60, cost: '' });
    };
    if (withLoc && navigator.geolocation) navigator.geolocation.getCurrentPosition((p) => save(p.coords.latitude, p.coords.longitude), () => { toast('Locația nu e disponibilă — salvez fără', 'error'); save(); }, { enableHighAccuracy: true, timeout: 10000 });
    else save();
  };
  const leave = (id: string) => update((d) => { const p = (d.col.parking || []).find((x) => x.id === id); if (p) p.left = new Date().toISOString(); });
  const minsLeft = active?.until ? Math.round((new Date(active.until).getTime() - Date.now()) / 60000) : null;
  return (
    <div className="space-y-3">
      {active ? (
        <Card accent="var(--accent)">
          <div className="text-[15px] font-semibold flex items-center gap-2"><MapPin size={18} /> Mașina e parcată</div>
          <div className="text-[13px] text-mute">din {new Date(active.createdAt).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}{active.note ? ` · ${active.note}` : ''}</div>
          {minsLeft != null && <div className={cx('text-[28px] font-bold num my-2', minsLeft < 10 && 'text-red')}>{minsLeft >= 0 ? `${minsLeft} min rămase` : `expirat de ${-minsLeft} min`}</div>}
          {active.photo && <Img id={active.photo} className="w-full max-h-56 object-cover rounded-xl mb-2" />}
          <div className="flex flex-wrap gap-2">
            {active.lat && <Btn variant="primary" icon={<Navigation size={16} />} onClick={() => window.open(`https://www.google.com/maps/search/?api=1&query=${active.lat},${active.lon}`, '_blank', 'noopener')}>Du-mă la mașină</Btn>}
            <Btn icon={<Timer size={16} />} onClick={() => { const v = prompt('Prelungește cu câte minute?', '30'); if (v) update((d) => { const p = (d.col.parking || []).find((x) => x.id === active.id); if (p) p.until = new Date(Math.max(Date.now(), new Date(p.until || Date.now()).getTime()) + Number(v) * 60000).toISOString(); }); }}>Prelungește</Btn>
            <Btn onClick={() => leave(active.id)}>Am plecat</Btn>
          </div>
        </Card>
      ) : (
        <Card className="space-y-2">
          <div className="text-[15px] font-semibold">Parchează acum</div>
          <Field label="Notă (nivel, loc, stradă)"><input className={inputCls} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="ex. Nivel -2, loc 45" /></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Expiră în (minute)"><input className={cx(inputCls, 'num')} inputMode="numeric" value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} /></Field>
            <Field label="Cost (lei)"><input className={cx(inputCls, 'num')} inputMode="decimal" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} /></Field>
          </div>
          {Number(String(f.cost).replace(',', '.')) > 0 && <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" className="size-5 accent-[var(--accent)]" checked={!!f.addTx} onChange={(e) => setF({ ...f, addTx: e.target.checked })} /> Adaugă costul în Finance</label>}
          <Field label="Fotografie (opțional)"><ImagePicker value={f.photo} onChange={(id) => setF({ ...f, photo: id })} /></Field>
          <div className="flex gap-2">
            <Btn variant="primary" className="flex-1" icon={<MapPin size={16} />} onClick={() => park(true)}>Salvează cu locația</Btn>
            <Btn icon={<Camera size={16} />} onClick={() => park(false)}>Fără locație</Btn>
          </div>
          <div className="text-[12px] text-mute">Locația se citește doar când apeși butonul și rămâne pe dispozitiv.</div>
        </Card>
      )}
      {list.filter((p) => p.left).length > 0 && (
        <Card>
          <div className="text-[13px] font-semibold mb-1">Istoric · cost total {money(list.reduce((a, p) => a + (Number(p.cost) || 0), 0), s.settings.privacy)}</div>
          {list.filter((p) => p.left).slice(0, 10).map((p) => (
            <div key={p.id} className="flex items-center justify-between text-[13px] py-1">
              <span>{fmtDate(p.createdAt.slice(0, 10))} · {p.note || 'fără notă'}{p.cost ? ` · ${money(p.cost, s.settings.privacy)}` : ''}</span>
              <button aria-label="Șterge" className="text-mute" onClick={() => update((d) => { d.col.parking = (d.col.parking || []).filter((x) => x.id !== p.id); })}><Trash2 size={14} /></button>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

export { Segmented };
