import { useRef, useState } from 'react';

const SR = () => (typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : undefined);
export const canListen = () => !!SR();

/** Dictare în română prin recunoașterea vocală a browserului (pe iPhone: Safari, procesată de Apple). */
export function useListen(onText: (t: string, final: boolean) => void) {
  const [on, setOn] = useState(false);
  const rec = useRef<any>(null);
  const start = () => {
    const C = SR(); if (!C) return false;
    const r = new C(); r.lang = 'ro-RO'; r.interimResults = true; r.continuous = false;
    r.onresult = (e: any) => { let t = ''; let fin = false; for (const x of e.results) { t += x[0].transcript; fin = x.isFinal; } onText(t, fin); };
    r.onend = () => setOn(false); r.onerror = () => setOn(false);
    rec.current = r; r.start(); setOn(true); return true;
  };
  const stop = () => { rec.current?.stop(); setOn(false); };
  return { on, start, stop, supported: canListen() };
}
