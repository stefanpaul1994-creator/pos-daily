import { fb } from './sync';
import { addDays, expandEvents, today } from './date';
import { computeAlerts } from './insights';
import type { AppState, Rec } from './types';

/**
 * Notificări push cu aplicația închisă. Aplicația calculează mementourile din următoarele
 * 14 zile și le pune în Firestore (pushq/{uid}); funcția `pushTick` de pe server le trimite la oră.
 * Cheile VAPID stau doar pe server (server/functions).
 */
export interface Reminder { id: string; at: number; title: string; body: string; url?: string }

export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && typeof Notification !== 'undefined';
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true;

/** Ora din București (data + HH:MM) → milisecunde UTC, corect și la schimbarea orei. */
export function bucharestMs(date: string, time: string) {
  const [y, m, d] = date.split('-').map(Number); const [h, mi] = time.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Bucharest', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(guess));
  const g = (t: string) => Number(p.find((x) => x.type === t)!.value);
  return guess - (Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute')) - guess);
}

export function upcomingReminders(s: AppState): Reminder[] {
  const t = today(); const end = addDays(t, 14); const now = Date.now();
  const hide = !!s.settings.ext?.pushPrivate;
  const out: Reminder[] = [];
  const add = (id: string, date: string, time: string, title: string, body: string, url?: string) => {
    const at = bucharestMs(date, time);
    if (at > now - 5 * 60000) out.push({ id, at, title: hide ? 'P•OS Daily' : title, body: hide ? 'Ai un memento. Deschide aplicația.' : body, url });
  };
  for (const e of expandEvents(s.events, t, end)) {
    if (e.reminder == null) continue;
    if (e.allDay || !e.start) { add(`ev:${e.id}:${e.occ}`, e.occ, '08:00', e.title, 'Astăzi, toată ziua', 'calendar'); continue; }
    const [h, m] = e.start.split(':').map(Number); const mins = h * 60 + m - e.reminder;
    const day = mins < 0 ? addDays(e.occ, -1) : e.occ; const mm = ((mins % 1440) + 1440) % 1440;
    add(`ev:${e.id}:${e.occ}`, day, `${String(Math.floor(mm / 60)).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}`, e.title, e.reminder === 0 ? `Acum, ${e.start}` : `La ${e.start}${e.location ? ` · ${e.location}` : ''}`, 'calendar');
  }
  for (const x of s.tasks) if (!x.done && !x.archived && x.due && x.due >= t && x.due <= end && x.time) add(`task:${x.id}:${x.due}`, x.due, x.time, 'Sarcină', x.title, 'tasks');
  for (const a of computeAlerts(s)) if (a.date) {
    for (const d of [...new Set([...s.settings.alertDays, 0])]) {
      const day = addDays(a.date, -d); if (day < t || day > end) continue;
      add(`al:${a.id}:${d}`, day, '09:00', a.title, a.body, a.route);
    }
  }
  for (const m of (s.col?.meds || []) as Rec[]) {
    if (m.until && m.until < t) continue;
    const times = String(m.times || '').match(/\d{1,2}[:.]\d{2}/g) || [];
    for (let i = 0; i < 14; i++) { const day = addDays(t, i); if (m.until && day > m.until) break; for (const tm of times) add(`med:${m.id}:${day}:${tm}`, day, tm.replace('.', ':').padStart(5, '0'), 'Medicament', `${m.title}${m.dose ? ` · ${m.dose}` : ''}`, 'm/meds'); }
  }
  return out.sort((a, b) => a.at - b.at).slice(0, 300);
}

async function fns(cfg: string) {
  const { app } = await fb(cfg);
  const { getFunctions, httpsCallable } = await import('firebase/functions');
  const f = getFunctions(app, 'europe-west1');
  return (name: string) => httpsCallable(f, name)();
}

async function userDoc(cfg: string) {
  const { fs, db, a } = await fb(cfg);
  await a.authStateReady?.();
  if (!a.currentUser) throw new Error('Autentifică-te întâi cu Google în Setări → Sincronizare.');
  return { fs, ref: fs.doc(db, 'pushq', a.currentUser.uid) };
}

const b64 = (s: string) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };

/** Activează push pe acest dispozitiv. Erori: „NOSERVER” dacă funcțiile nu sunt instalate. */
export async function enablePush(cfg: string, s: AppState) {
  if (!pushSupported()) throw new Error('Acest browser nu suportă notificări push. Pe iPhone: instalează P•OS pe ecranul principal (iOS 16.4+).');
  const { fs, ref } = await userDoc(cfg);
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Permisiunea pentru notificări a fost refuzată.');
  let key: string;
  try { key = ((await (await fns(cfg))('pushKey')).data as any).publicKey; } catch { throw new Error('NOSERVER'); }
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
  await fs.setDoc(ref, { subs: fs.arrayUnion(JSON.stringify(sub.toJSON())), reminders: upcomingReminders(s), updatedAt: Date.now() }, { merge: true });
}

export async function disablePush(cfg: string) {
  const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription();
  if (sub) {
    const { fs, ref } = await userDoc(cfg).catch(() => ({ fs: null as any, ref: null as any }));
    if (fs) await fs.setDoc(ref, { subs: fs.arrayRemove(JSON.stringify(sub.toJSON())) }, { merge: true }).catch(() => {});
    await sub.unsubscribe();
  }
}

export async function uploadReminders(cfg: string, s: AppState) {
  const { fs, ref } = await userDoc(cfg);
  await fs.setDoc(ref, { reminders: upcomingReminders(s), updatedAt: Date.now() }, { merge: true });
}

export async function sendTest(cfg: string) {
  const r = await (await fns(cfg))('pushTest');
  return (r.data as any).sent as number;
}
