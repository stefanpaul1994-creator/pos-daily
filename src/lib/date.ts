import type { CalEvent, Recurrence } from './types';

export const TZ = 'Europe/Bucharest';
export const ZILE = ['Duminică', 'Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă'];
export const ZILE_SCURT = ['Du', 'Lu', 'Ma', 'Mi', 'Jo', 'Vi', 'Sâ'];
export const LUNI = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
export const LUNI_SCURT = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Ora curentă în fusul orar Europe/Bucharest, ca obiect Date „local” echivalent. */
export function nowTZ(): Date {
  const s = new Date().toLocaleString('en-US', { timeZone: TZ });
  return new Date(s);
}

const pad = (n: number) => String(n).padStart(2, '0');
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => iso(nowTZ());
export const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const addMonths = (s: string, n: number) => {
  const d = parse(s); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return iso(d);
};
export const diffDays = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);
export const daysUntil = (s: string) => diffDays(today(), s);
export const monthKey = (s: string) => s.slice(0, 7);
export const hm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const toMin = (t?: string) => { if (!t) return 0; const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };
export const fromMin = (m: number) => { m = ((m % 1440) + 1440) % 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };

export function fmtDate(s?: string, opts: { weekday?: boolean; year?: boolean } = {}) {
  if (!s) return '—';
  const d = parse(s);
  let r = `${d.getDate()} ${LUNI_SCURT[d.getMonth()]}`;
  if (opts.year) r += ` ${d.getFullYear()}`;
  if (opts.weekday) r = `${ZILE[d.getDay()]}, ${r}`;
  return r;
}
export function fmtLong(d: Date) { return `${ZILE[d.getDay()]}, ${d.getDate()} ${LUNI[d.getMonth()]} ${d.getFullYear()}`; }

export function relDay(s: string) {
  const n = daysUntil(s);
  if (n === 0) return 'Astăzi';
  if (n === 1) return 'Mâine';
  if (n === -1) return 'Ieri';
  if (n > 1 && n < 7) return ZILE[parse(s).getDay()];
  return fmtDate(s);
}

export function plural(n: number, one: string, many: string) {
  const a = Math.abs(n);
  if (a === 1) return `${n} ${one}`;
  // Regula românească: 20+ și terminații 00-19 → „de”
  const r = a % 100;
  const de = a >= 20 && (r === 0 || r >= 20) ? 'de ' : '';
  return `${n} ${de}${many}`;
}
export const zile = (n: number) => plural(n, 'zi', 'zile');

export function fmtDuration(min: number) {
  if (min < 1) return 'acum';
  if (min < 60) return `${Math.round(min)} min`;
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  if (h < 24) return m ? `${h} h ${m} min` : `${h} h`;
  const d = Math.floor(h / 24);
  return `${zile(d)}${h % 24 ? ` ${h % 24} h` : ''}`;
}

/** Vârsta exactă: ani, luni, zile. */
export function exactAge(birth: string, at = today()) {
  const b = parse(birth), a = parse(at);
  let y = a.getFullYear() - b.getFullYear(), m = a.getMonth() - b.getMonth(), d = a.getDate() - b.getDate();
  if (d < 0) { m--; d += new Date(a.getFullYear(), a.getMonth(), 0).getDate(); }
  if (m < 0) { y--; m += 12; }
  return { y, m, d, totalDays: diffDays(birth, at) };
}
export function ageText(birth: string) {
  const { y, m, d } = exactAge(birth);
  const parts: string[] = [];
  if (y) parts.push(plural(y, 'an', 'ani'));
  if (m) parts.push(plural(m, 'lună', 'luni'));
  parts.push(zile(d));
  return parts.join(', ');
}

/** Următoarea aniversare (zi de naștere / căsătorie) după o dată ISO. */
export function nextAnniversary(s: string, from = today()) {
  const d = parse(s), f = parse(from);
  let n = new Date(f.getFullYear(), d.getMonth(), d.getDate());
  if (n < f) n = new Date(f.getFullYear() + 1, d.getMonth(), d.getDate());
  return iso(n);
}

export function stepRecurrence(s: string, r: Recurrence) {
  switch (r) {
    case 'daily': return addDays(s, 1);
    case 'weekly': return addDays(s, 7);
    case 'monthly': return addMonths(s, 1);
    case 'yearly': return addMonths(s, 12);
    default: return s;
  }
}

export interface Occurrence extends CalEvent { occ: string }
/** Expandează evenimentele (inclusiv recurente) în intervalul [from, to]. */
export function expandEvents(events: CalEvent[], from: string, to: string): Occurrence[] {
  const out: Occurrence[] = [];
  for (const e of events) {
    if (e.recurrence === 'none') {
      if (e.date >= from && e.date <= to) out.push({ ...e, occ: e.date });
      continue;
    }
    let d = e.date, guard = 0;
    // sărim rapid înainte pentru evenimente vechi
    if (d < from && (e.recurrence === 'daily' || e.recurrence === 'weekly')) {
      const step = e.recurrence === 'daily' ? 1 : 7;
      const k = Math.floor(diffDays(d, from) / step);
      d = addDays(d, k * step);
    }
    while (d <= to && guard++ < 2000) {
      if (e.until && d > e.until) break;
      if (d >= from) out.push({ ...e, occ: d });
      d = stepRecurrence(d, e.recurrence);
    }
  }
  return out.sort((a, b) => (a.occ + (a.allDay ? '00:00' : a.start || '23:59')).localeCompare(b.occ + (b.allDay ? '00:00' : b.start || '23:59')));
}

export function isWeekend(s = today()) { const g = parse(s).getDay(); return g === 0 || g === 6; }

/** Următoarea zi de salariu (dacă ziua cade în weekend, se ia vinerea anterioară). */
export function nextSalary(day: number, from = today()) {
  const f = parse(from);
  const make = (y: number, m: number) => {
    const last = new Date(y, m + 1, 0).getDate();
    const d = new Date(y, m, Math.min(day, last));
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
    return d;
  };
  let d = make(f.getFullYear(), f.getMonth());
  if (iso(d) < from) d = make(f.getFullYear(), f.getMonth() + 1);
  return iso(d);
}
export function nextWeekend(from = today()) {
  const d = parse(from); const g = d.getDay();
  if (g === 6 || g === 0) return from;
  d.setDate(d.getDate() + (6 - g)); return iso(d);
}
export function nextChristmas(from = today()) { return nextAnniversary(`${parse(from).getFullYear()}-12-25`, from); }
export const daysInMonth = (s: string) => { const d = parse(s); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); };
