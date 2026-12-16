import { useState } from 'react';
import { Mic, MicOff, Send, Check, X } from 'lucide-react';
import { useStore } from '../lib/store';
import { parseCommand, type Cmd } from '../lib/command';
import { useListen } from '../lib/listen';
import { A } from '../lib/actions';
import { uid } from '../lib/db';
import { fmtDate, today } from '../lib/date';
import { money } from '../lib/format';
import { Btn, Card, Field, Pill, cx, inputCls, useToast } from '../components/ui';
import type { CalEvent, Task } from '../lib/types';

const LABEL: Record<Cmd['kind'], string> = { expense: 'Cheltuială', income: 'Venit', task: 'Sarcină', event: 'Eveniment', shopping: 'Cumpărături', note: 'Notiță' };
const EX = ['45 lei benzină Mol', 'mâine la 10 programare dentist', 'cumpăr lapte, pâine și ouă', 'sună la bancă vineri', 'am primit 300 lei avans botez', 'notă codul porții e în seif'];

export default function CommandCenter() {
  const { s, update } = useStore();
  const toast = useToast();
  const [text, setText] = useState('');
  const [cmd, setCmd] = useState<Cmd | null>(null);
  const L = useListen((t, fin) => { setText(t); if (fin) setCmd(parseCommand(t, s)); });
  const log = (s.col.cmdlog || []).slice(-8).reverse();

  const run = () => setCmd(parseCommand(text, s));
  const set = (p: Partial<Cmd>) => setCmd((c) => (c ? { ...c, ...p } : c));
  const confirm = () => {
    if (!cmd) return; const c = cmd;
    update((d) => {
      if (c.kind === 'expense' || c.kind === 'income') A.addTx(d, { type: c.kind, amount: Number(c.amount) || 0, category: c.category || 'Altele', title: c.title, date: c.date || today(), note: 'Comandă rapidă' });
      else if (c.kind === 'task') d.tasks.push({ id: uid(), title: c.title, cat: 'personal', priority: 2, due: c.date, time: c.time, recurrence: 'none', subtasks: [], done: false, order: Date.now(), createdAt: new Date().toISOString() } as Task);
      else if (c.kind === 'event') d.events.push({ id: uid(), title: c.title, date: c.date || today(), start: c.time, end: c.time ? `${String(Math.min(23, Number(c.time.slice(0, 2)) + 1)).padStart(2, '0')}:${c.time.slice(3)}` : undefined, allDay: !c.time, cat: 'personal', recurrence: 'none', reminder: c.time ? 30 : null, source: 'local' } as CalEvent);
      else if (c.kind === 'shopping') for (const it of c.items || [c.title]) d.shopping.push({ id: uid(), title: it, done: false, addedAt: new Date().toISOString() });
      else d.notes.push({ id: uid(), title: c.title.slice(0, 60), body: c.title, updatedAt: new Date().toISOString() });
      (d.col.cmdlog = d.col.cmdlog || []).push({ id: uid(), createdAt: new Date().toISOString(), kind: c.kind, title: c.title, raw: c.raw });
      d.col.cmdlog = d.col.cmdlog.slice(-50);
    });
    toast(`${LABEL[c.kind]} salvată`); setCmd(null); setText('');
  };

  return (
    <div className="space-y-3">
      <Card>
        <div className="flex gap-2">
          <input className={inputCls} placeholder="Scrie sau dictează: „45 lei benzină”" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()} />
          {L.supported && <Btn variant={L.on ? 'danger' : 'subtle'} onClick={() => (L.on ? L.stop() : L.start())} icon={L.on ? <MicOff size={18} /> : <Mic size={18} />}><span className="sr-only">Dictează</span></Btn>}
          <Btn variant="primary" onClick={run} icon={<Send size={18} />}><span className="sr-only">Interpretează</span></Btn>
        </div>
        {!L.supported && <div className="text-[12px] text-mute mt-2">Dictarea nu e disponibilă în acest browser — folosește microfonul tastaturii iPhone.</div>}
        <div className="flex flex-wrap gap-1.5 mt-3">
          {EX.map((e) => <button key={e} className="text-[12px] px-2.5 h-7 rounded-full bg-card2 border border-line" onClick={() => { setText(e); setCmd(parseCommand(e, s)); }}>{e}</button>)}
        </div>
      </Card>

      {cmd && (
        <Card accent="var(--accent)">
          <div className="flex items-center justify-between mb-2"><div className="text-[15px] font-semibold">Verifică înainte de salvare</div><Pill>{LABEL[cmd.kind]}</Pill></div>
          <div className="text-[12px] text-mute mb-3">Am înțeles „{LABEL[cmd.kind].toLowerCase()}” pentru că {cmd.why}. Nimic nu se salvează până nu confirmi.</div>
          <div className="space-y-2">
            <Field label="Tip">
              <select className={inputCls} value={cmd.kind} onChange={(e) => set({ kind: e.target.value as Cmd['kind'] })}>
                {Object.entries(LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </Field>
            <Field label="Text"><input className={inputCls} value={cmd.title} onChange={(e) => set({ title: e.target.value, items: cmd.kind === 'shopping' ? e.target.value.split(',').map((x) => x.trim()).filter(Boolean) : cmd.items })} /></Field>
            {(cmd.kind === 'expense' || cmd.kind === 'income') && <>
              <Field label="Sumă (lei)"><input className={cx(inputCls, 'num')} inputMode="decimal" value={cmd.amount ?? ''} onChange={(e) => set({ amount: Number(e.target.value.replace(',', '.')) || undefined })} /></Field>
              <Field label="Categorie"><select className={inputCls} value={cmd.category} onChange={(e) => set({ category: e.target.value })}>{s.categories.map((c) => <option key={c}>{c}</option>)}</select></Field>
            </>}
            {cmd.kind !== 'shopping' && cmd.kind !== 'note' && <div className="grid grid-cols-2 gap-2">
              <Field label="Data"><input type="date" className={inputCls} value={cmd.date || ''} onChange={(e) => set({ date: e.target.value })} /></Field>
              {cmd.kind !== 'expense' && cmd.kind !== 'income' && <Field label="Ora"><input type="time" className={inputCls} value={cmd.time || ''} onChange={(e) => set({ time: e.target.value })} /></Field>}
            </div>}
          </div>
          <div className="flex gap-2 mt-3">
            <Btn onClick={() => setCmd(null)} icon={<X size={16} />}>Renunță</Btn>
            <Btn variant="primary" className="flex-1" onClick={confirm} icon={<Check size={18} />} disabled={(cmd.kind === 'expense' || cmd.kind === 'income') && !cmd.amount}>
              Confirmă{cmd.amount ? ` · ${money(cmd.amount)}` : ''}{cmd.date ? ` · ${fmtDate(cmd.date)}` : ''}
            </Btn>
          </div>
        </Card>
      )}

      {log.length > 0 && (
        <Card>
          <div className="text-[13px] font-semibold mb-1">Ultimele comenzi</div>
          {log.map((l: any) => <div key={l.id} className="text-[13px] flex justify-between gap-2 py-0.5"><span className="truncate">{l.raw}</span><span className="text-mute shrink-0">{LABEL[l.kind as Cmd['kind']]}</span></div>)}
        </Card>
      )}
    </div>
  );
}
