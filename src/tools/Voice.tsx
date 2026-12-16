import { useEffect, useRef, useState } from 'react';
import { Mic, Square, ListChecks, StickyNote, Trash2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { media, uid } from '../lib/db';
import { useListen } from '../lib/listen';
import { parseWhen } from '../lib/command';
import { Btn, Card, Empty, cx, inputCls, useMedia, useToast } from '../components/ui';
import type { Task } from '../lib/types';

/* ---------- 54  Voice Notes ---------- */
export default function VoiceNotes() {
  const { s, update } = useStore();
  const toast = useToast();
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [secs, setSecs] = useState(0);
  const [live, setLive] = useState('');
  const chunks = useRef<Blob[]>([]);
  const liveRef = useRef(''); liveRef.current = live;
  const L = useListen((t) => setLive(t));
  const notes = ((s.col.voice || []) as any[]).slice().reverse();
  useEffect(() => { if (!rec) return; const iv = window.setInterval(() => setSecs((x) => x + 1), 1000); return () => window.clearInterval(iv); }, [rec]);

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { toast('Înregistrarea audio nu e disponibilă aici', 'error'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream); chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks.current, { type: r.mimeType || 'audio/mp4' });
        const data = await new Promise<string>((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.readAsDataURL(blob); });
        const id = uid(); await media.set(id, data);
        update((d) => { (d.col.voice = d.col.voice || []).push({ id: uid(), createdAt: new Date().toISOString(), audio: id, secs: secsRef.current, text: liveRef.current }); });
        setRec(null); setSecs(0); setLive(''); toast('Notiță vocală salvată');
      };
      r.start(); setRec(r); setSecs(0); setLive('');
      if (L.supported) L.start();
    } catch { toast('Permite accesul la microfon', 'error'); }
  };
  const secsRef = useRef(0); secsRef.current = secs;
  const stop = () => { L.stop(); rec?.stop(); };
  const patch = (id: string, p: any) => update((d) => { const x = (d.col.voice || []).find((y) => y.id === id); if (x) Object.assign(x, p); });
  const del = (n: any) => { if (!confirm('Ștergi notița vocală?')) return; media.del(n.audio).catch(() => {}); update((d) => { d.col.voice = (d.col.voice || []).filter((x) => x.id !== n.id); }); };
  const toTask = (n: any) => { const w = parseWhen(n.text || ''); update((d) => { d.tasks.push({ id: uid(), title: (w.rest || 'Notiță vocală').slice(0, 120), description: n.text, cat: 'personal', priority: 2, due: w.date, time: w.time, recurrence: 'none', subtasks: [], done: false, order: Date.now(), createdAt: new Date().toISOString() } as Task); }); toast('Sarcină creată'); };
  const toNote = (n: any) => { update((d) => { d.notes.push({ id: uid(), title: (n.text || 'Notiță vocală').slice(0, 60), body: n.text || '', updatedAt: new Date().toISOString() }); }); toast('Copiată în Notițe'); };

  return (
    <div className="space-y-3">
      <Card className="text-center">
        <button onClick={rec ? stop : start} className={cx('size-24 rounded-full grid place-items-center mx-auto', rec ? 'bg-red text-white animate-pulse' : 'bg-[var(--accent)] text-black')} aria-label={rec ? 'Oprește' : 'Înregistrează'}>
          {rec ? <Square size={32} /> : <Mic size={36} />}
        </button>
        <div className="text-[14px] mt-3 num">{rec ? `Înregistrez… ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : 'Apasă pentru a înregistra'}</div>
        {live && <div className="text-[13px] text-mute mt-2">{live}</div>}
        <div className="text-[12px] text-mute mt-2">{L.supported ? 'Transcrierea folosește recunoașterea vocală a browserului.' : 'Transcrierea automată nu e disponibilă aici — poți scrie textul după înregistrare.'} Audio-ul rămâne pe dispozitiv.</div>
      </Card>
      {!notes.length ? <Empty title="Nicio notiță vocală" text="Înregistrează o idee, o listă sau un memento." /> : notes.map((n) => <VoiceRow key={n.id} n={n} onText={(t) => patch(n.id, { text: t })} onTask={() => toTask(n)} onNote={() => toNote(n)} onDel={() => del(n)} />)}
    </div>
  );
}

function VoiceRow({ n, onText, onTask, onNote, onDel }: { n: any; onText: (t: string) => void; onTask: () => void; onNote: () => void; onDel: () => void }) {
  const src = useMedia(n.audio);
  return (
    <Card className="space-y-2">
      <div className="text-[12px] text-mute">{new Date(n.createdAt).toLocaleString('ro-RO', { dateStyle: 'medium', timeStyle: 'short' })} · {n.secs || 0} s</div>
      {src && <audio controls src={src} className="w-full" />}
      <textarea className={cx(inputCls, 'h-20 py-2 resize-none')} placeholder="Transcriere / text" defaultValue={n.text || ''} onBlur={(e) => e.target.value !== (n.text || '') && onText(e.target.value)} />
      <div className="flex flex-wrap gap-1.5">
        <Btn size="sm" icon={<ListChecks size={14} />} onClick={onTask}>În sarcină</Btn>
        <Btn size="sm" icon={<StickyNote size={14} />} onClick={onNote}>În notițe</Btn>
        <Btn size="sm" variant="danger" icon={<Trash2 size={14} />} onClick={onDel}>Șterge</Btn>
      </div>
    </Card>
  );
}
