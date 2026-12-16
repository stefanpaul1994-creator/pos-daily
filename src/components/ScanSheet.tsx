import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Sparkles, Smartphone, Check, AlertTriangle } from 'lucide-react';
import { Sheet, Btn, Segmented, inputCls, useToast, cx } from './ui';
import { useStore } from '../lib/store';
import { A } from '../lib/actions';
import { today, fmtDate } from '../lib/date';
import { money } from '../lib/format';
import { EMAG_RE, aiScan, fileToJpeg, findBalance, ocrLocal, parseText, type ScanItem } from '../lib/scan';
import { GRADINA_AI_READY } from '../lib/gradina';

type Row = ScanItem & { on: boolean; dup: boolean; inst?: string };

export function ScanSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { s, update } = useStore();
  const toast = useToast();
  const mode = GRADINA_AI_READY ? s.settings.scanMode || 'local' : 'local';
  const [busy, setBusy] = useState<null | { label: string; p?: number }>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [raw, setRaw] = useState('');
  const [err, setErr] = useState('');
  const [bal, setBal] = useState<number | null>(null);
  const cam = useRef<HTMLInputElement>(null); const lib = useRef<HTMLInputElement>(null);

  useEffect(() => { if (!open) { setBal(null); setRows(null); setPreview(null); setRaw(''); setErr(''); setBusy(null); } }, [open]);

  const setMode = (m: 'local' | 'ai') => {
    if (m === 'ai' && !GRADINA_AI_READY) { toast('Citirea cu AI necesită configurare: serviciul Gemini (Firebase AI Logic) nu este activat încă în proiectul Grădinii.', 'error'); return; }
    if (m === 'ai' && !s.settings.scanAiConsent) {
      if (!confirm('Citirea cu AI trimite imaginea (sume, comercianți, eventual numele tău) către Google Gemini, prin proiectul Firebase al Grădinii, doar când alegi o poză. Este nevoie de conectarea cu contul Google al Grădinii. Ești de acord?')) return;
      update((d) => { d.settings.scanAiConsent = true; d.settings.scanMode = 'ai'; });
      return;
    }
    update((d) => { d.settings.scanMode = m; });
  };

  async function handle(file?: File | null) {
    if (!file) return;
    setErr(''); setRows(null); setRaw(''); setBal(null);
    try {
      setBusy({ label: 'Pregătesc imaginea…' });
      const { blob, base64 } = await fileToJpeg(file);
      setPreview(URL.createObjectURL(blob));
      let items: ScanItem[]; let b: number | null = null;
      if (mode === 'ai') {
        setBusy({ label: 'Citesc cu AI…' });
        const res = await aiScan(base64, s, today()); items = res.items; b = res.balance;
      } else {
        setBusy({ label: 'Citesc textul pe telefon…', p: 0 });
        const text = await ocrLocal(blob, (p) => setBusy({ label: 'Citesc textul pe telefon…', p }));
        setRaw(text);
        items = parseText(text, s, today()); b = findBalance(text);
      }
      const r = items.map((x) => {
        const dup = s.txs.some((t) => t.date === x.date && Math.abs(t.amount - x.amount) < 0.01 && t.type === x.type);
        // Plată eMAG: preselectează comanda în rate cu aceeași sumă (rămâne la alegerea ta).
        let inst: string | undefined; let category = x.category;
        if (x.type === 'expense' && (EMAG_RE.test(x.title) || x.category === 'Rate')) {
          const m = (s.installments || []).find((it) => it.paid < it.count && Math.abs(it.amount - x.amount) < 0.05 && !(it.lastPaid && it.lastPaid.slice(0, 7) === x.date.slice(0, 7)));
          if (m) { inst = m.id; if (s.categories.includes('Rate')) category = 'Rate'; }
          else if (category === 'Rate') category = s.categories.includes('Altele') ? 'Altele' : category;
        }
        return { ...x, category, inst, on: !dup, dup };
      });
      setRows(r);
      setBal(b);
      if (!r.length && b == null) setErr(mode === 'local' ? 'Nu am găsit nicio sumă. Încearcă o poză mai clară sau citirea cu AI.' : 'Nu am găsit nicio tranzacție în imagine.');
    } catch (e: any) {
      const msg = String(e?.message || e);
      setErr(mode === 'ai'
        ? (/Conectează-te/.test(msg) ? msg : /popup-closed|cancelled-popup/.test(msg) ? 'Conectarea a fost anulată.' : /401|unauth/i.test(msg) ? 'Gemini cere conectarea cu contul Grădinii. Conectează-te din More → Grădina cu Trandafiri.' : 'Citirea cu AI a eșuat: ' + msg)
        : 'Citirea a eșuat: ' + msg);
    } finally { setBusy(null); }
  }

  const set = (i: number, p: Partial<Row>) => setRows((r) => r!.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const chosen = (rows || []).filter((r) => r.on && r.amount > 0);
  const save = () => {
    const marked: string[] = [];
    update((d) => {
      chosen.forEach((r) => {
        let note = 'Scanat';
        // Rata aleasă pentru rând se bifează ca plătită (ca să nu mai fie apăsat și „Plătește”).
        const it = r.inst ? (d.installments || []).find((x) => x.id === r.inst && x.paid < x.count) : undefined;
        if (it) { it.paid += 1; it.lastPaid = r.date; note = `Scanat · rata ${it.paid}/${it.count}`; marked.push(it.name); }
        A.addTx(d, { type: r.type, amount: r.amount, title: r.title || r.category, category: it && d.categories.includes('Rate') ? 'Rate' : r.category, date: r.date, note });
      });
    });
    toast((chosen.length === 1 ? 'Tranzacție adăugată' : `${chosen.length} tranzacții adăugate`) + (marked.length ? ` · ${marked.length === 1 ? `rată bifată: ${marked[0]}` : `${marked.length} rate bifate`}` : ''));
    if (bal != null) setRows([]); else onClose(); // rămâne deschis ca să poți actualiza soldul
  };

  return (
    <Sheet open={open} onClose={onClose} title="Scanează bon, factură sau captură"
      footer={rows && rows.length ? <Btn variant="primary" className="w-full" disabled={!chosen.length} icon={<Check size={16} />} onClick={save}>{chosen.length ? `Adaugă ${chosen.length === 1 ? 'tranzacția' : `${chosen.length} tranzacții`}` : 'Bifează ce adaugi'}</Btn> : undefined}>
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { handle(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={lib} type="file" accept="image/*" hidden onChange={(e) => { handle(e.target.files?.[0]); e.target.value = ''; }} />

      <Segmented className="mb-2" value={mode} onChange={setMode} options={[
        { value: 'local', label: <span className="flex items-center gap-1.5 justify-center"><Smartphone size={14} />Pe telefon</span> },
        { value: 'ai', label: <span className="flex items-center gap-1.5 justify-center"><Sparkles size={14} />Cu AI{!GRADINA_AI_READY && <span className="text-[10px] text-yellow">· config.</span>}</span> },
      ]} />
      <div className="text-[12px] text-mute mb-4">{mode === 'local' ? 'Imaginea e citită direct pe dispozitiv și nu pleacă nicăieri. Merge cel mai bine pe capturi din mobile banking.' : 'Mai precis la bonuri și facturi. Imaginea este trimisă la Google Gemini (prin proiectul Firebase al Grădinii).'}</div>

      {!busy && !rows && (
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => cam.current?.click()} className="h-24 rounded-2xl bg-card2 border border-line flex flex-col items-center justify-center gap-2"><Camera size={22} className="text-[var(--accent)]" /><span className="text-[14px] font-medium">Fă o poză</span></button>
          <button onClick={() => lib.current?.click()} className="h-24 rounded-2xl bg-card2 border border-line flex flex-col items-center justify-center gap-2"><ImagePlus size={22} className="text-[var(--accent)]" /><span className="text-[14px] font-medium">Captură / galerie</span></button>
        </div>
      )}

      {busy && (
        <div className="py-8 text-center">
          <div className="text-[14px] mb-3">{busy.label}</div>
          <div className="h-1.5 rounded-full bg-card2 overflow-hidden mx-6"><div className={cx('h-full bg-[var(--accent)] transition-all', busy.p == null && 'w-1/3 animate-pulse')} style={busy.p != null ? { width: `${Math.round(busy.p * 100)}%` } : undefined} /></div>
          {mode === 'local' && <div className="text-[11.5px] text-mute mt-3">Prima scanare descarcă o singură dată modulul de citire (~5 MB).</div>}
        </div>
      )}

      {err && <div className="flex gap-2 items-start text-[13px] text-orange bg-orange/10 rounded-2xl p-3 mb-3"><AlertTriangle size={16} className="shrink-0 mt-0.5" />{err}</div>}

      {bal != null && Math.abs(bal - s.balance) >= 0.01 && (
        <div className="rounded-2xl border border-[var(--accent)]/50 bg-card2 p-3 mb-3">
          <div className="text-[13px] text-mute">Soldul din captură</div>
          <div className="flex items-center gap-2 mt-0.5">
            <div className="flex-1"><span className="num text-[20px] font-semibold">{money(bal)}</span><span className="text-[12px] text-mute"> · în P•OS: {money(s.balance)}</span></div>
            <Btn size="sm" variant="primary" onClick={() => { update((d) => { d.balance = bal; }); toast('Sold actualizat'); setBal(null); if (!rows?.length) onClose(); }}>Actualizează</Btn>
          </div>
          {rows?.some((r) => r.on) && <div className="text-[11.5px] text-mute mt-1.5">Dacă soldul din captură include deja tranzacțiile de mai jos, adaugă-le întâi, apoi actualizează soldul.</div>}
        </div>
      )}

      {rows && (
        <div className="space-y-2.5">
          {preview && <img src={preview} alt="" className="w-full max-h-40 object-contain rounded-2xl bg-card2" />}
          {rows.map((r, i) => (
            <div key={i} className={cx('rounded-2xl border p-3 space-y-2 transition-opacity', r.on ? 'border-[var(--accent)]/50 bg-card2' : 'border-line opacity-60')}>
              <div className="flex items-center gap-2">
                <button onClick={() => set(i, { on: !r.on })} className={cx('size-6 rounded-full border-2 grid place-items-center shrink-0', r.on ? 'bg-[var(--accent)] border-[var(--accent)]' : 'border-line')}>{r.on && <Check size={14} className="text-black" />}</button>
                <input className={cx(inputCls, '!h-9 flex-1')} value={r.title} onChange={(e) => set(i, { title: e.target.value })} />
                <button onClick={() => set(i, { type: r.type === 'expense' ? 'income' : 'expense' })} className={cx('num text-[13px] px-2 h-9 rounded-xl border border-line', r.type === 'income' ? 'text-green' : 'text-ink')}>{r.type === 'income' ? '+' : '−'}</button>
                <input type="number" inputMode="decimal" step="0.01" className={cx(inputCls, '!h-9 !w-24 num text-right')} value={r.amount} onChange={(e) => set(i, { amount: Math.abs(+e.target.value) })} />
              </div>
              <div className="flex gap-2">
                <select className={cx(inputCls, '!h-9 flex-1 !text-[14px]')} value={r.category} onChange={(e) => set(i, { category: e.target.value })}>{s.categories.map((c) => <option key={c}>{c}</option>)}</select>
                <input type="date" className={cx(inputCls, '!h-9 !w-40 !text-[14px]')} value={r.date} onChange={(e) => set(i, { date: e.target.value })} />
              </div>
              {r.type === 'expense' && (s.installments || []).some((x) => x.paid < x.count) && (r.inst || r.category === 'Rate' || EMAG_RE.test(r.title)) && (
                <select className={cx(inputCls, '!h-9 !text-[14px]')} value={r.inst || ''} onChange={(e) => { const v = e.target.value || undefined; set(i, { inst: v, category: v ? (s.categories.includes('Rate') ? 'Rate' : r.category) : r.category === 'Rate' ? (s.categories.includes('Altele') ? 'Altele' : r.category) : r.category }); }}>
                  <option value="">Nu e rată (plată integrală)</option>
                  {s.installments.filter((x) => x.paid < x.count).map((x) => <option key={x.id} value={x.id}>Rată: {x.name} · {money(x.amount)} ({x.paid + 1}/{x.count})</option>)}
                </select>
              )}
              {r.dup && <div className="text-[11.5px] text-yellow">Există deja o tranzacție de {money(r.amount)} pe {fmtDate(r.date)} — posibil duplicat.</div>}
            </div>
          ))}
          <div className="flex gap-2 pt-1">
            <Btn size="sm" icon={<Camera size={14} />} onClick={() => cam.current?.click()}>Altă poză</Btn>
            <Btn size="sm" icon={<ImagePlus size={14} />} onClick={() => lib.current?.click()}>Altă captură</Btn>
          </div>
          {raw && <details className="text-[12px] text-mute"><summary>Textul citit</summary><pre className="whitespace-pre-wrap mt-2 font-mono text-[11px]">{raw}</pre></details>}
        </div>
      )}
    </Sheet>
  );
}
