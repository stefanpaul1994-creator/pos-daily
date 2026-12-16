import type { AppState } from './types';
import type { Weather } from './weather';
import { wmo } from './weather';
import { dailySummary, carExpiries, countdownDate } from './insights';
import { expandEvents, fmtLong, nowTZ, today, daysUntil } from './date';

/** Textul briefingului audio — compus exclusiv din datele aplicației. */
export function briefingText(s: AppState, w: Weather | null) {
  const h = nowTZ().getHours();
  const salut = h < 12 ? 'Bună dimineața' : h < 18 ? 'Bună ziua' : 'Bună seara';
  const parts = [`${salut}, ${s.settings.userName}. Astăzi este ${fmtLong(nowTZ())}.`];
  if (w) parts.push(`În ${s.settings.city.name} sunt ${Math.round(w.current.temp)} grade, ${wmo(w.current.code).label.toLowerCase()}. Maxima zilei: ${Math.round(w.today.max)} grade, minima ${Math.round(w.today.min)}.`);
  parts.push(dailySummary(s, w).join(' '));
  const ev = expandEvents(s.events, today(), today());
  if (ev.length) parts.push('Agenda: ' + ev.map((e) => `${e.allDay ? '' : `la ${e.start}, `}${e.title}`).join('; ') + '.');
  const ex = carExpiries(s.cars).filter((e) => e.days >= 0 && e.days <= 7);
  if (ex.length) parts.push(ex.map((e) => `${e.title} pentru ${e.sub} expiră în ${e.days} zile`).join('. ') + '.');
  const cd = s.countdowns.map((c) => ({ c, d: countdownDate(c, s) })).filter((x) => x.d && x.c.kind !== 'weekend').sort((a, b) => a.d!.localeCompare(b.d!))[0];
  if (cd) parts.push(`Mai sunt ${daysUntil(cd.d!)} zile până la ${cd.c.title}.`);
  parts.push('O zi bună!');
  return parts.join(' ').replace(/•/g, '').replace(/\s+/g, ' ');
}

export const speechSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

export function voicesRo(): SpeechSynthesisVoice[] {
  if (!speechSupported()) return [];
  return speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('ro'));
}

export function speak(text: string, opts: { voice?: string; rate?: number; onEnd?: () => void; onBoundary?: (i: number) => void } = {}) {
  if (!speechSupported()) throw new Error('Sinteza vocală nu este disponibilă pe acest dispozitiv');
  speechSynthesis.cancel();
  // iOS citește mai bine fragmente scurte
  const chunks = text.match(/[^.!?]+[.!?]+/g) || [text];
  const ro = voicesRo();
  const voice = speechSynthesis.getVoices().find((v) => v.voiceURI === opts.voice) || ro[0];
  chunks.forEach((c, i) => {
    const u = new SpeechSynthesisUtterance(c.trim());
    u.lang = 'ro-RO'; if (voice) u.voice = voice; u.rate = opts.rate ?? 1;
    u.onstart = () => opts.onBoundary?.(i);
    if (i === chunks.length - 1) u.onend = () => opts.onEnd?.();
    speechSynthesis.speak(u);
  });
  return chunks.length;
}
export function stopSpeaking() { if (speechSupported()) speechSynthesis.cancel(); }
