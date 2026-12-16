import type { AppState, Rec } from './types';
import { daysUntil, fmtDate, nextAnniversary, today, zile } from './date';
import { money } from './format';

/** Rândurile unei colecții (sigur și pe date vechi). */
export const rows = (s: AppState, key: string): Rec[] => (s.col && s.col[key]) || [];

export interface ColAlert { id: string; title: string; body: string; level: 'info' | 'warn' | 'danger'; route: string; date?: string }

const lvl = (d: number): ColAlert['level'] => (d <= 1 ? 'danger' : d <= 7 ? 'warn' : 'info');
const when = (d: number, verb = 'expiră') => (d < 0 ? `depășit de ${zile(-d)}` : d === 0 ? `${verb} astăzi` : `${verb} în ${zile(d)}`);

/** Data următoarei apariții pentru date anuale (zile de naștere, aniversări). */
export const nextYearly = (date: string) => nextAnniversary(date);

/** Termene din modulele generice (garanții, colete, retururi, cadouri, grădină, călătorii, prețuri). */
export function colAlerts(s: AppState): ColAlert[] {
  const out: ColAlert[] = [];
  const P = s.settings.privacy;
  const add = (id: string, title: string, date: string | undefined, max: number, route: string, verb?: string, extra = '') => {
    if (!date) return; const d = daysUntil(date);
    if (d > max || d < -30) return;
    out.push({ id: `${id}:${date}`, title, body: `${when(d, verb)} (${fmtDate(date, { year: true })})${extra}`, level: lvl(d), route, date });
  };
  for (const r of rows(s, 'inventory')) if (r.purchased && r.warrantyMonths) {
    const d = new Date(r.purchased); d.setMonth(d.getMonth() + Number(r.warrantyMonths));
    const iso = d.toISOString().slice(0, 10);
    add(`inv:${r.id}`, `Garanție ${r.title}`, iso, 30, 'm/inventory');
  }
  for (const r of rows(s, 'parcels')) if (!['livrată', 'returnată'].includes(r.status)) {
    add(`par:${r.id}:pick`, `Colet ${r.store || r.awb} — de ridicat`, r.pickupBy, 3, 'm/parcels', 'termen');
    if (r.eta === today()) out.push({ id: `par:${r.id}:eta:${r.eta}`, title: `Colet ${r.store || r.awb}`, body: 'Livrare estimată astăzi', level: 'info', route: 'm/parcels', date: r.eta });
  }
  for (const r of rows(s, 'parcels')) if (r.returnBy && !r.refunded) add(`par:${r.id}:ret`, `Retur ${r.store || r.awb}`, r.returnBy, 5, 'm/parcels', 'termen');
  for (const r of rows(s, 'returns')) if (!['rezolvat', 'rambursat'].includes(r.status)) add(`ret:${r.id}`, `Retur ${r.product}`, r.returnBy, 7, 'm/returns', 'termen');
  for (const r of rows(s, 'returns')) add(`retw:${r.id}`, `Garanție ${r.product}`, r.warrantyUntil, 30, 'm/returns');
  for (const r of rows(s, 'gifts')) if (r.date && !r.bought) {
    const n = r.yearly === false ? r.date : nextYearly(r.date); const d = daysUntil(n);
    if ([30, 14, 7].some((x) => d <= x) && d >= 0) out.push({ id: `gift:${r.id}:${n}:${d <= 7 ? 7 : d <= 14 ? 14 : 30}`, title: `Cadou pentru ${r.person}`, body: `${r.occasion || 'Ocazie'} ${d === 0 ? 'astăzi' : `în ${zile(d)}`}${r.idea ? ` · idee: ${r.idea}` : ''}`, level: d <= 7 ? 'warn' : 'info', route: 'm/gifts', date: n });
  }
  for (const r of rows(s, 'garden')) add(`gar:${r.id}`, `${r.kind ? r.kind[0].toUpperCase() + r.kind.slice(1) : 'Lucrare'} · ${r.zone || 'grădină'}`, r.next, 3, 'm/garden', 'programat');
  for (const r of rows(s, 'travel')) if (r.start) {
    const d = daysUntil(r.start);
    if (d >= 0 && d <= 7) out.push({ id: `trv:${r.id}:${r.start}`, title: `Plecare ${r.title}`, body: `${d === 0 ? 'Astăzi' : `în ${zile(d)}`} — verifică documentele și bagajele`, level: 'info', route: 'm/travel', date: r.start });
  }
  for (const r of rows(s, 'prices')) if (r.target && r.price && Number(r.price) <= Number(r.target))
    out.push({ id: `price:${r.id}:${r.price}`, title: `${r.title} la prețul dorit`, body: `${money(Number(r.price), P)} (dorit ${money(Number(r.target), P)})${r.store ? ` · ${r.store}` : ''}`, level: 'info', route: 'm/prices' });
  for (const r of rows(s, 'inventory')) if (r.loan && r.loanDue) add(`loan:${r.id}`, `${r.loan === 'dat' ? 'De primit înapoi' : 'De returnat'}: ${r.title}`, r.loanDue, 3, 'm/inventory', 'termen', r.loanPerson ? ` · ${r.loanPerson}` : '');
  for (const r of rows(s, 'pantry')) if (r.expiry && Number(r.qty) > 0) add(`pan:${r.id}`, `${r.title} expiră`, r.expiry, 3, 'm/pantry', 'expiră');
  for (const r of rows(s, 'property')) if (!r.paid) add(`prop:${r.id}`, r.title, r.due, 14, 'm/property', 'scadent');
  for (const r of rows(s, 'annual')) if (!r.paid) add(`ann:${r.id}`, r.title, r.due, 14, 'm/annual', 'scadent');
  for (const r of rows(s, 'cases')) if (r.status !== 'rezolvat') add(`case:${r.id}`, `Verifică: ${r.title}`, r.nextCheck, 1, 'm/cases', 'termen', r.number ? ` · nr. ${r.number}` : '');
  for (const r of rows(s, 'decisions')) if (!r.outcome) add(`dec:${r.id}`, `Reevaluează: ${r.title}`, r.review, 3, 'm/decisions', 'programat');
  for (const r of rows(s, 'crm')) if (r.birthday) add(`crmb:${r.id}`, `Ziua lui ${r.name}`, nextYearly(r.birthday), 3, 'm/crm', 'este');
  for (const r of rows(s, 'events')) add(`gev:${r.id}`, r.title, r.date, 3, 'm/events', 'are loc');
  return out;
}
