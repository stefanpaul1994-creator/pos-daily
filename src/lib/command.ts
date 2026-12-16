import type { AppState } from './types';
import { addDays, parse, today } from './date';
import { guessCategory } from './scan';

export type CmdKind = 'expense' | 'income' | 'task' | 'event' | 'shopping' | 'note';
export interface Cmd { kind: CmdKind; title: string; amount?: number; category?: string; date?: string; time?: string; items?: string[]; raw: string; why: string }

const ZI = ['duminic', 'luni', 'marț', 'miercuri', 'joi', 'vineri', 'sâmbăt'];
const strip = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Extrage data și ora dintr-o frază în română (azi, mâine, vineri, pe 20, 20.12, la 15:30). */
export function parseWhen(text: string, from = today()) {
  const t = text.toLowerCase(); let date: string | undefined; let time: string | undefined; let rest = text;
  const cut = (re: RegExp) => { rest = rest.replace(re, ' '); };
  if (/\bpoim[aâ]ine\b/.test(t)) { date = addDays(from, 2); cut(/\bpoim[aâ]ine\b/i); }
  else if (/\bm[aâ]ine\b/.test(t)) { date = addDays(from, 1); cut(/\bm[aâ]ine\b/i); }
  else if (/\bazi\b|\bast[aă]zi\b|\bdiseară\b|\bdiseara\b/.test(t)) { date = from; cut(/\b(azi|ast[aă]zi|disear[aă])\b/i); }
  const m = t.match(/\b(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2,4}))?\b/);
  if (!date && m) {
    const y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : parse(from).getFullYear();
    let d = `${y}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`; if (!m[3] && d < from) d = `${y + 1}${d.slice(4)}`;
    date = d; cut(new RegExp(m[0].replace(/[.]/g, '\\.')));
  }
  const pe = t.match(/\bpe (\d{1,2})\b(?![.:])/);
  if (!date && pe) { const f = parse(from); let d = new Date(f.getFullYear(), f.getMonth(), Number(pe[1])); if (d < f) d = new Date(f.getFullYear(), f.getMonth() + 1, Number(pe[1])); date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; cut(/\bpe \d{1,2}\b/i); }
  if (!date) {
    const st = strip(t); const i = ZI.findIndex((z) => new RegExp(`\\b${strip(z)}`).test(st));
    if (i >= 0) { let d = from; for (let k = 1; k <= 7; k++) { d = addDays(from, k); if (parse(d).getDay() === i) break; } date = d; cut(new RegExp(`\\b(${ZI[i]}|${strip(ZI[i])})\\w*`, 'i')); }
  }
  const h = t.match(/\b(?:la|ora|de la)\s*(\d{1,2})(?:[:.](\d{2}))?\b/);
  if (h && Number(h[1]) < 24) { time = `${h[1].padStart(2, '0')}:${h[2] || '00'}`; cut(/\b(?:la|ora|de la)\s*\d{1,2}(?:[:.]\d{2})?\b/i); }
  return { date, time, rest: rest.replace(/\s+/g, ' ').trim() };
}

const AMOUNT = /(\d+(?:[.,]\d{1,2})?)\s*(?:lei|ron|de lei)\b|\b(\d+(?:[.,]\d{1,2})?)\b/i;

/** Interpretează o comandă scrisă sau dictată. Nu salvează nimic — rezultatul se confirmă de utilizator. */
export function parseCommand(raw: string, s: AppState): Cmd | null {
  const text = raw.trim(); if (!text) return null;
  const t = strip(text);
  const clean = (x: string) => x.replace(/^\s*(pe|la|pentru|de)\s+/i, '').replace(/\s+/g, ' ').trim().replace(/^./, (c) => c.toUpperCase());
  // cumpărături
  if (/^(cumpar|cumpara|pe lista|lista|adauga pe lista|trebuie sa cumpar|cumparaturi)\b/.test(t)) {
    const body = text.replace(/^(cump[aă]r[aă]?|pe list[aă]|list[aă]|adaug[aă] pe list[aă]|trebuie s[aă] cump[aă]r|cump[aă]r[aă]turi)[:\s]*/i, '');
    const items = body.split(/,| și | si |\n/).map((x) => clean(x)).filter(Boolean);
    return { kind: 'shopping', title: items.join(', '), items, raw, why: 'începe cu „cumpăr” / „pe listă”' };
  }
  // notiță
  if (/^(nota|notita|noteaza|retine)\b/.test(t)) return { kind: 'note', title: clean(text.replace(/^(not[aă]|noti[tț][aă]|noteaz[aă]|re[tț]ine)[:\s]*/i, '')), raw, why: 'începe cu „notă”' };
  const a = text.match(AMOUNT);
  const amount = a ? Number((a[1] || a[2]).replace(',', '.')) : undefined;
  const moneyish = /\blei\b|\bron\b/i.test(text) || /^(cheltuial|am dat|am platit|platit|am cumparat|venit|am primit|am incasat|incasat)/.test(t);
  if (moneyish && amount) {
    const income = /^(venit|am primit|am incasat|incasat|salariu)/.test(t) || /\bvenit\b|\bsalariu\b/.test(t);
    const w = parseWhen(text);
    let title = w.rest.replace(AMOUNT, ' ').replace(/^(cheltuial[aă]|am dat|am pl[aă]tit|pl[aă]tit|am cump[aă]rat|venit|am primit|am [iî]ncasat|[iî]ncasat)\b/i, '').replace(/\b(lei|ron|de)\b/gi, ' ');
    title = clean(title) || (income ? 'Venit' : 'Cheltuială');
    const type = income ? 'income' : 'expense';
    return { kind: type, title, amount, category: guessCategory(title, s, type), date: w.date || today(), raw, why: income ? 'conține „venit/am primit” și o sumă' : 'conține o sumă în lei' };
  }
  const w = parseWhen(text);
  if (/^(eveniment|programare|intalnire|sedinta|consultatie|programeaza)\b/.test(t) || (w.time && /\b(la doctor|la dentist|cu |intalnire|programare|sedinta)\b/.test(t))) {
    const title = clean(w.rest.replace(/^(eveniment|programare|[iî]nt[aâ]lnire|[sș]edin[tț][aă]|consulta[tț]ie|programeaz[aă])[:\s]*/i, '')) || 'Eveniment';
    return { kind: 'event', title, date: w.date || today(), time: w.time, raw, why: 'începe cu „programare/eveniment” sau are oră și persoană' };
  }
  const title = clean(w.rest.replace(/^(sarcin[aă]|de f[aă]cut|aminte[sș]te-mi s[aă]|aminte[sș]te-mi|trebuie s[aă]|task)[:\s]*/i, '')) || text;
  return { kind: 'task', title, date: w.date, time: w.time, raw, why: w.date ? 'acțiune cu termen' : 'acțiune fără sumă sau oră' };
}
