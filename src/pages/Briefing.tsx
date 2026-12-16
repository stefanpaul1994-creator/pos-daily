import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Play, Square, AudioLines } from 'lucide-react';
import { useStore } from '../lib/store';
import { useWeather } from '../lib/weather';
import { briefingText, speak, stopSpeaking, speechSupported, voicesRo } from '../lib/briefing';
import { PageHeader, Card, Btn, Field, Toggle, inputCls, cx, Empty } from '../components/ui';

export default function Briefing() {
  const { s, update } = useStore();
  const w = useWeather(s.settings.city);
  const text = briefingText(s, w.data);
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  const [playing, setPlaying] = useState(false); const [idx, setIdx] = useState(-1);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!speechSupported()) return;
    const load = () => setVoices(voicesRo().length ? voicesRo() : speechSynthesis.getVoices());
    load(); speechSynthesis.addEventListener('voiceschanged', load);
    return () => { speechSynthesis.removeEventListener('voiceschanged', load); stopSpeaking(); };
  }, []);
  const play = () => {
    if (playing) { stopSpeaking(); setPlaying(false); setIdx(-1); return; }
    speak(text, { voice: s.settings.briefingVoice, rate: s.settings.briefingRate, onBoundary: setIdx, onEnd: () => { setPlaying(false); setIdx(-1); } });
    setPlaying(true); update((d) => { d.settings.lastBriefing = new Date().toISOString(); }, { silent: true });
  };
  if (!speechSupported()) return <div><PageHeader title="P•OS Briefing" backTo="more" /><Empty title="Sinteza vocală nu este disponibilă" text="Browserul nu suportă Web Speech API. Pe iPhone, folosește Safari." /></div>;

  return (
    <div>
      <PageHeader title="P•OS Briefing" subtitle="Rezumat audio personalizat — generat local" backTo="more" />
      <Card className="mb-4">
        <div className="flex flex-col items-center py-4">
          <motion.button whileTap={{ scale: 0.92 }} onClick={play} className="relative size-28 rounded-full grid place-items-center text-black" style={{ background: 'var(--accent)' }} aria-label={playing ? 'Oprește' : 'Redă'}>
            {playing && <motion.span className="absolute inset-0 rounded-full border-2 border-[var(--accent)]" animate={{ scale: [1, 1.35], opacity: [0.7, 0] }} transition={{ repeat: Infinity, duration: 1.4 }} />}
            {playing ? <Square size={34} fill="black" /> : <Play size={40} fill="black" className="ml-1" />}
          </motion.button>
          <div className="mt-4 text-[14px] text-mute flex items-center gap-1.5"><AudioLines size={15} />{playing ? 'Se redă…' : `Durată estimată ~${Math.max(20, Math.round(text.split(' ').length / 2.6))} s`}</div>
        </div>
        <div className="space-y-1.5 text-[15.5px] leading-relaxed mt-2">
          {sentences.map((x, k) => <motion.span key={k} animate={{ opacity: idx === -1 || idx === k ? 1 : 0.35 }} className={cx('inline', idx === k && 'text-[var(--accent)]')}>{x.trim()} </motion.span>)}
        </div>
      </Card>
      <Card>
        <Field label="Voce">
          <select className={inputCls} value={s.settings.briefingVoice || ''} onChange={(e) => update((d) => { d.settings.briefingVoice = e.target.value || undefined; })}>
            <option value="">Implicită (română)</option>
            {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} · {v.lang}</option>)}
          </select>
        </Field>
        <Field label={`Viteză: ${(s.settings.briefingRate ?? 1).toFixed(2)}×`}><input type="range" min={0.7} max={1.4} step={0.05} value={s.settings.briefingRate ?? 1} onChange={(e) => update((d) => { d.settings.briefingRate = Number(e.target.value); })} className="w-full accent-[var(--accent)]" /></Field>
        <Toggle checked={!!s.settings.briefingAuto} onChange={(v) => update((d) => { d.settings.briefingAuto = v; })} label="Propune briefingul la prima deschidere din dimineață" hint="Browserele nu permit redarea audio fără o atingere, așa că apare un buton dedicat." />
        <div className="text-[12px] text-mute mt-2">Ultima redare: {s.settings.lastBriefing ? new Date(s.settings.lastBriefing).toLocaleString('ro-RO', { timeZone: 'Europe/Bucharest' }) : 'niciodată'}. Textul este construit exclusiv din datele aplicației; sinteza vocală rulează pe dispozitiv.</div>
        <Btn className="mt-3" size="sm" onClick={() => { speak('Aceasta este vocea briefingului P OS.', { voice: s.settings.briefingVoice, rate: s.settings.briefingRate }); }}>Testează vocea</Btn>
      </Card>
    </div>
  );
}
