import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Send, Bot, Cloud, ShieldCheck, ArrowRight, Mic } from 'lucide-react';
import { useStore } from '../lib/store';
import { askLocal, askExternal, EXAMPLES } from '../lib/assistant';
import { go } from '../lib/router';
import { PageHeader, Btn, NeedsConfig, cx, Pill } from '../components/ui';

interface Msg { role: 'user' | 'ai'; text: string; route?: string; local?: boolean; q?: string }

export default function Assistant() {
  const { s } = useStore();
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'ai', text: `Salut, ${s.settings.userName}. Sunt ${s.settings.ext?.brand === 'E' ? 'E•AI' : 'P•AI'}. Răspund local, pe baza datelor din aplicație — nimic nu părăsește dispozitivul.`, local: true }]);
  const [q, setQ] = useState(''); const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs]);
  const extReady = !!s.settings.aiEndpoint && s.settings.aiConsent;

  const send = async (text = q) => {
    if (!text.trim() || busy) return;
    setQ(''); setMsgs((m) => [...m, { role: 'user', text }]); setBusy(true);
    try {
      const r = await askLocal(s, text);
      setMsgs((m) => [...m, r ? { role: 'ai', text: r.text, route: r.route, local: true } : { role: 'ai', text: 'Nu am găsit un răspuns în datele locale. Încearcă una dintre întrebările sugerate' + (extReady ? ' sau trimite întrebarea către modelul AI extern.' : '.'), local: true, q: text }]);
    } finally { setBusy(false); }
  };
  const external = async (text: string) => {
    if (!confirm('Întrebarea și un rezumat text al zilei (fără sume și fără documente) vor fi trimise serverului AI configurat. Continui?')) return;
    setBusy(true);
    try { const r = await askExternal(s, text, true); setMsgs((m) => [...m, { role: 'ai', text: r.text, local: false }]); }
    catch (e: any) { setMsgs((m) => [...m, { role: 'ai', text: `Eroare: ${e.message}`, local: true }]); }
    finally { setBusy(false); }
  };
  const dictate = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition; if (!SR) return alert('Dictarea nu este disponibilă în acest browser.');
    const r = new SR(); r.lang = 'ro-RO'; r.onresult = (e: any) => send(e.results[0][0].transcript); r.start();
  };

  return (
    <div className="flex flex-col min-h-[calc(100dvh-160px)]">
      <PageHeader title="P•AI" subtitle="Asistent personal" backTo="daily" actions={<Pill color={extReady ? '#30D158' : '#8E8E93'}>{extReady ? 'AI extern disponibil' : 'Doar local'}</Pill>} />
      <div className="flex-1 space-y-3 mb-4">
        {msgs.map((m, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cx('flex gap-2', m.role === 'user' && 'justify-end')}>
            {m.role === 'ai' && <div className="size-8 rounded-full bg-[var(--accent)]/15 text-[var(--accent)] grid place-items-center shrink-0"><Bot size={16} /></div>}
            <div className={cx('max-w-[82%] rounded-[22px] px-4 py-3 text-[15px] whitespace-pre-line', m.role === 'user' ? 'bg-[var(--accent)] text-black rounded-br-md' : 'card rounded-bl-md')}>
              {m.text}
              {m.role === 'ai' && (m.route || m.q) && (
                <div className="flex gap-2 mt-2 flex-wrap">
                  {m.route && <button onClick={() => go(m.route!)} className="text-[12.5px] text-[var(--accent)] flex items-center gap-1">Deschide modulul <ArrowRight size={13} /></button>}
                  {m.q && extReady && <button onClick={() => external(m.q!)} className="text-[12.5px] text-blue flex items-center gap-1"><Cloud size={13} />Întreabă AI extern</button>}
                </div>
              )}
              {m.role === 'ai' && <div className="text-[10px] text-mute mt-1.5 flex items-center gap-1">{m.local !== false ? <><ShieldCheck size={10} />răspuns local</> : <><Cloud size={10} />model extern</>}</div>}
            </div>
          </motion.div>
        ))}
        {busy && <div className="text-mute text-sm pl-10">P•AI se gândește…</div>}
        <div ref={end} />
      </div>
      {msgs.length < 3 && (
        <div className="flex gap-2 overflow-x-auto no-scrollbar mb-3">{EXAMPLES.map((e) => <button key={e} onClick={() => send(e)} className="h-9 px-3.5 rounded-full border border-line bg-card2 text-[13px] whitespace-nowrap">{e}</button>)}</div>
      )}
      {!s.settings.aiEndpoint && <div className="mb-3 flex items-center gap-2 text-[12px] text-mute"><NeedsConfig text="AI extern: necesită configurare" onClick={() => go('settings#integrations')} /> opțional</div>}
      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="sticky flex gap-2 glass border border-line rounded-[24px] p-2" style={{ bottom: 'calc(max(var(--sab), 12px) + 84px)' }}>
        <button type="button" onClick={dictate} className="size-11 rounded-2xl grid place-items-center text-mute hover:text-ink" aria-label="Dictează"><Mic size={18} /></button>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Întreabă P•AI…" className="flex-1 bg-transparent outline-none text-[16px] px-1" />
        <Btn type="submit" variant="primary" disabled={!q.trim()} className="!h-11 !w-11 !px-0"><Send size={17} /></Btn>
      </form>
    </div>
  );
}
