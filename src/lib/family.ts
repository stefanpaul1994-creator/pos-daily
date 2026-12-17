import type { AppState } from './types';
import { fb } from './sync';

/**
 * Family Hub (P•OS ↔ E•OS): spațiu comun în Firestore, separat de datele personale.
 *  - families/{fid}: { name, members: [uid], names: {uid: nume}, createdBy, invite: {code, expires} }
 *  - families/{fid}/items/{cat_id}: un element partajat (listă de cumpărături, sarcină, eveniment …)
 * Datele personale rămân în posdaily/{uid}, citibile doar de proprietar — crearea familiei
 * nu dă acces la ele. Se partajează DOAR categoriile alese explicit în „Ce partajez”.
 */

export type FamVis = 'off' | 'partner' | 'family';
export interface FamShareCfg { vis: FamVis; edit: boolean; expires?: string; mode?: 'busy' | 'full' | 'sums' }
export interface FamMeta { owner: string; ownerName: string; edit: boolean; vis: FamVis; expires?: string }
export interface FamInfo { fid: string; name: string }

export interface FamCat { k: string; label: string; desc: string; busy?: boolean; derived?: boolean; sums?: boolean }
export const FAM_CATS: FamCat[] = [
  { k: 'shopping', label: 'Cumpărături', desc: 'Lista de cumpărături — bifat pe un telefon apare bifat pe ambele' },
  { k: 'tasks', label: 'Sarcini Familie & Casă', desc: 'Sarcinile din categoriile Familie și Casă' },
  { k: 'events', label: 'Agenda familiei', desc: 'Evenimentele din categoria Familie (ex. pediatru, vacanțe)' },
  { k: 'busy', label: 'Calendarul personal', desc: 'Evenimentele personale și de serviciu — complet sau doar „Ocupat”', busy: true },
  { k: 'handover', label: 'Mă ocup eu', desc: 'Sarcinile preluate / predate între voi' },
  { k: 'budget', label: 'Bugetul familiei', desc: 'Doar totalul lunar al cheltuielilor comune și cât a pus fiecare — fără ce s-a cumpărat', derived: true },
  { k: 'mortgage', label: 'Credit ipotecar', desc: 'Rata, soldul rămas, dobânda și scadența', derived: true },
  { k: 'shared', label: 'Lista cheltuielilor comune', desc: 'Opțional: fiecare cheltuială comună — doar sume sau și descrierea. Cheltuielile personale nu se partajează niciodată', sums: true },
  { k: 'growth', label: 'Profil Lucas', desc: 'Creștere, măsurători și notițe — pentru părinții autorizați' },
];
export const VIS_LABEL: Record<FamVis, string> = { off: 'Doar eu', partner: 'Partenerul', family: 'Familia' };

export interface LocalItem { cat: string; id: string; title: string; data: Record<string, any>; meta?: FamMeta }

const strip = (o: any) => { const { _fam, ...r } = o || {}; return r; };
export const docIdOf = (cat: string, id: string) => `${cat}_${id}`;
function hash(x: unknown) { const s = JSON.stringify(x); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h); }
export function nowMs() { return Date.now(); }
export function expiredAt(exp?: string) { return !!exp && new Date(exp + 'T23:59:59').getTime() < nowMs(); }

/** Elementele locale ale unei categorii (atât ale mele, cât și cele primite). */
function rawOf(s: AppState, cat: string): any[] {
  switch (cat) {
    case 'shopping': return s.shopping || [];
    case 'tasks': return (s.tasks || []).filter((t) => t.cat === 'family' || t.cat === 'home');
    case 'events': return (s.events || []).filter((e) => e.cat === 'family');
    case 'busy': return [
      ...(s.events || []).filter((e) => e.cat === 'personal' || e.cat === 'work'),
      ...(s.col.fambusy || []),
    ];
    case 'budget': return [...budgetItems(s), ...(s.col.fambudget || [])];
    case 'mortgage': return [...(s.mortgage ? [{ id: 'ipoteca', title: `Credit ipotecar${s.mortgage.bank ? ' · ' + s.mortgage.bank : ''}`, ...s.mortgage }] : []), ...(s.col.fammortgage || [])];
    default: return s.col[cat] || [];
  }
}

/** Bugetul familiei: totaluri lunare din cheltuielile comune (ultimele 12 luni), fără titluri. */
function budgetItems(s: AppState): any[] {
  const by: Record<string, { total: number; paid: Record<string, number>; n: number }> = {};
  for (const r of s.col.shared || []) {
    if (r._fam) continue;
    const m = String(r.date || '').slice(0, 7); if (!m) continue;
    const b = (by[m] ||= { total: 0, paid: {}, n: 0 });
    const a = Number(r.amount) || 0; b.total += a; b.n++;
    const w = r.paidBy || '—'; b.paid[w] = (b.paid[w] || 0) + a;
  }
  return Object.keys(by).sort().slice(-12).map((m) => ({ id: m, title: `Buget familie ${m}`, month: m, total: Math.round(by[m].total * 100) / 100, paid: by[m].paid, count: by[m].n }));
}
/** Categoria se trimite transformată (rezumat / „Ocupat” / doar sume) → la celălalt e mereu doar vizualizare. */
export function isDerived(cat: string, cfg?: FamShareCfg) {
  const c = FAM_CATS.find((x) => x.k === cat);
  return !!(c?.busy || c?.derived || (c?.sums && (cfg?.mode || 'sums') !== 'full'));
}
const titleOf = (x: any) => String(x.title || x.name || x.date || 'Element');

/** Ce ar vedea partenerul din categoria mea — folosit și pentru previzualizare. */
export function myItems(s: AppState, me: string, cat: string, cfg?: FamShareCfg): LocalItem[] {
  if (!cfg || cfg.vis === 'off' || expiredAt(cfg.expires)) return [];
  const ex = new Set<string>(s.settings.ext?.famExclude || []);
  return rawOf(s, cat)
    .filter((x) => (!x._fam || x._fam.owner === me) && !ex.has(docIdOf(cat, x.id)))
    .map((x) => {
      let data = strip(x);
      if (cat === 'busy') data = cfg.mode === 'full'
        ? { id: x.id, title: x.title, date: x.date, start: x.start, end: x.end, allDay: x.allDay, location: x.location }
        : { id: x.id, title: 'Ocupat', date: x.date, start: x.start, end: x.end, allDay: x.allDay };
      if (cat === 'shared' && (cfg.mode || 'sums') !== 'full') data = { id: x.id, title: 'Cheltuială comună', date: x.date, amount: x.amount, paidBy: x.paidBy, share: x.share, settled: x.settled };
      return { cat, id: x.id, title: titleOf(data), data };
    });
}
export function receivedItems(s: AppState, me: string): LocalItem[] {
  const out: LocalItem[] = [];
  for (const c of FAM_CATS) for (const x of rawOf(s, c.k)) if (x._fam && x._fam.owner !== me) out.push({ cat: c.k, id: x.id, title: titleOf(x), data: strip(x), meta: x._fam });
  return out;
}

/** Aplică local un element primit (sau îl șterge, dacă data = null). */
export function applyLocal(d: AppState, cat: string, id: string, data: Record<string, any> | null, meta?: FamMeta): Record<string, any> | null {
  const arr: any[] = cat === 'shopping' ? d.shopping : cat === 'tasks' ? d.tasks : cat === 'events' ? d.events
    : cat === 'busy' ? (d.col.fambusy ||= []) : cat === 'budget' ? (d.col.fambudget ||= []) : cat === 'mortgage' ? (d.col.fammortgage ||= []) : (d.col[cat] ||= []);
  const i = arr.findIndex((x) => x.id === id);
  if (!data) { if (i >= 0) arr.splice(i, 1); return null; }
  const base = cat === 'tasks' ? { subtasks: [], recurrence: 'none', priority: 2, order: arr.length, done: false, cat: 'family' }
    : cat === 'events' ? { recurrence: 'none', cat: 'family' } : cat === 'shopping' ? { done: false, addedAt: new Date().toISOString() } : {};
  const next = { ...base, ...data, id, createdAt: data.createdAt || new Date().toISOString(), ...(meta ? { _fam: meta } : {}) };
  if (i >= 0) arr[i] = next; else arr.push(next);
  return strip(next);
}

// ───────────────────────── Firestore ─────────────────────────

const randCode = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join('');
async function ctx(cfg: string) {
  const f = await fb(cfg); await f.a.authStateReady?.();
  const u = f.a.currentUser; if (!u) throw new Error('Conectează-te întâi cu Google');
  return { ...f, u };
}

export async function createFamily(cfg: string, name: string, myName: string): Promise<FamInfo> {
  const { fs, db, u } = await ctx(cfg);
  const ref = fs.doc(fs.collection(db, 'families'));
  await fs.setDoc(ref, { name, members: [u.uid], names: { [u.uid]: myName }, createdBy: u.uid, createdAt: nowMs(), invite: { code: randCode(), expires: nowMs() + 7 * 864e5 } });
  return { fid: ref.id, name };
}

export async function renewInvite(cfg: string, fid: string) {
  const { fs, db } = await ctx(cfg);
  const invite = { code: randCode(), expires: nowMs() + 7 * 864e5 };
  await fs.updateDoc(fs.doc(db, 'families', fid), { invite });
  return invite;
}

export async function joinFamily(cfg: string, fid: string, code: string, myName: string) {
  const { fs, db, u } = await ctx(cfg);
  await fs.updateDoc(fs.doc(db, 'families', fid), { members: fs.arrayUnion(u.uid), [`names.${u.uid}`]: myName, joinWith: code });
}

export async function leaveFamily(cfg: string, fid: string) {
  const { fs, db, u } = await ctx(cfg);
  await fs.updateDoc(fs.doc(db, 'families', fid), { members: fs.arrayRemove(u.uid) });
}

/** Linkul de invitație: conține doar configurația publică Firebase, numele familiei și al celui care invită. */
export function inviteLink(cfg: string, fid: string, code: string, famName: string, inviter: string) {
  const payload = btoa(unescape(encodeURIComponent(JSON.stringify({ c: JSON.parse(cfg), f: famName, n: inviter })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${location.origin}${location.pathname}#/fam/join/${fid}/${code}/${payload}`;
}
export function parsePayload(p: string): { c: any; f: string; n: string } | null {
  try { const b = p.replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(decodeURIComponent(escape(atob(b + '='.repeat((4 - (b.length % 4)) % 4))))); } catch { return null; }
}

// ───────────────────────── Motorul de sincronizare ─────────────────────────

const HKEY = 'pos-fam-h';
const loadH = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(HKEY) || '{}'); } catch { return {}; } };
const saveH = (h: Record<string, string>) => localStorage.setItem(HKEY, JSON.stringify(h));

interface RemoteDoc { derived?: boolean; cat: string; id: string; data: Record<string, any>; owner: string; ownerName: string; vis: FamVis; edit: boolean; expires?: string; updatedBy: string; deleted?: boolean }

export interface FamEngine { stop: () => void; push: (s: AppState) => void; uid: string }

/**
 * Pornește sincronizarea în ambele sensuri:
 *  - la distanță → local: onSnapshot pe items, aplicat prin `apply`;
 *  - local → la distanță: `push(state)` scrie ce s-a schimbat (hash per element).
 * Elementele primite „Doar vizualizare” modificate local sunt readuse la versiunea proprietarului.
 */
export async function startFamily(cfg: string, fid: string, myName: string, apply: (fn: (d: AppState) => void) => void, onStatus: (m: { members: string[]; names: Record<string, string>; invite?: { code: string; expires: number }; error?: string }) => void): Promise<FamEngine> {
  const { fs, db, u } = await ctx(cfg);
  const me = u.uid;
  const col = fs.collection(db, 'families', fid, 'items');
  const cache = new Map<string, RemoteDoc>();
  let h = loadH();
  let ready = false;
  let pending: AppState | null = null;

  const unFam = fs.onSnapshot(fs.doc(db, 'families', fid), (snap: any) => {
    const v = snap.data(); if (!v) return onStatus({ members: [], names: {}, error: 'Familia nu mai există' });
    onStatus({ members: v.members || [], names: v.names || {}, invite: v.invite });
  }, (e: any) => onStatus({ members: [], names: {}, error: e?.code === 'permission-denied' ? 'Nu mai ai acces la această familie' : (e?.message || 'Eroare') }));

  const unItems = fs.onSnapshot(col, (snap: any) => {
    const changes: [string, RemoteDoc][] = [];
    snap.docChanges().forEach((ch: any) => {
      const v = ch.doc.data();
      const r: RemoteDoc = { ...v, data: JSON.parse(v.data || '{}') };
      if (ch.type === 'removed') r.deleted = true;
      changes.push([ch.doc.id, r]);
    });
    apply((d) => {
      for (const [docId, r] of changes) {
        if (r.deleted || (r.owner !== me && expiredAt(r.expires))) {
          cache.delete(docId); delete h[docId];
          // retragerea propriei partajări nu șterge originalul meu; ștergerea făcută de altcineva, da
          if (!(r.owner === me && r.updatedBy === me) && !(r.owner === me && r.derived)) applyLocal(d, r.cat, r.id, null);
          continue;
        }
        cache.set(docId, r);
        const own = r.owner === me;
        const rh = own ? hash([r.data, r.vis, r.edit, r.expires || '']) : hash(r.data);
        if (h[docId] === rh) continue;
        if (own && r.derived) { h[docId] = rh; continue; } // originalul meu rămâne sursa
        const st = applyLocal(d, r.cat, r.id, r.data, own ? undefined : { owner: r.owner, ownerName: r.ownerName, edit: !!r.edit, vis: r.vis, expires: r.expires });
        h[docId] = own ? hash([st, r.vis, r.edit, r.expires || '']) : hash(st);
      }
    });
    saveH(h);
    localStorage.setItem('pos-fam-sync', new Date().toISOString());
    if (!ready) { ready = true; if (pending) run(pending); }
  }, (e: any) => onStatus({ members: [], names: {}, error: e?.message || 'Eroare la sincronizare' }));

  let busy = false;
  async function run(s: AppState) {
    if (!ready || busy) { pending = s; return; }
    busy = true; pending = null;
    try {
      const share: Record<string, FamShareCfg> = s.settings.ext?.famShare || {};
      const seen = new Set<string>();
      const writes: Promise<unknown>[] = [];
      const restore: [string, RemoteDoc | null][] = [];
      for (const c of FAM_CATS) {
        const cfgC = share[c.k];
        for (const it of myItems(s, me, c.k, cfgC)) {
          const docId = docIdOf(c.k, it.id); seen.add(docId);
          const dv = isDerived(c.k, cfgC); const ed = dv ? false : !!cfgC!.edit;
          const lh = hash([it.data, cfgC!.vis, ed, cfgC!.expires || '']);
          if (h[docId] === lh) continue;
          h[docId] = lh;
          writes.push(fs.setDoc(fs.doc(col, docId), { cat: c.k, id: it.id, data: JSON.stringify(it.data), owner: me, ownerName: myName, vis: cfgC!.vis, edit: ed, expires: cfgC!.expires || null, derived: dv, updatedAt: nowMs(), updatedBy: me, deleted: false }));
        }
      }
      for (const it of receivedItems(s, me)) {
        const docId = docIdOf(it.cat, it.id); seen.add(docId);
        const r = cache.get(docId); if (!r) continue;
        const lh = hash(it.data);
        if (h[docId] === lh) continue;
        if (r.edit) { h[docId] = lh; writes.push(fs.updateDoc(fs.doc(col, docId), { data: JSON.stringify(it.data), updatedAt: nowMs(), updatedBy: me })); }
        else restore.push([docId, r]);
      }
      // dispărute local: proprietarul (sau un editor) le marchează șterse; cele „doar vizualizare” se refac
      for (const docId of Object.keys(h)) {
        if (seen.has(docId)) continue;
        const r = cache.get(docId);
        if (!r) { delete h[docId]; continue; }
        if (r.owner === me || r.edit) { delete h[docId]; writes.push(fs.updateDoc(fs.doc(col, docId), { deleted: true, updatedAt: nowMs(), updatedBy: me })); }
        else restore.push([docId, r]);
      }
      if (restore.length) apply((d) => { for (const [docId, r] of restore) { if (!r) continue; h[docId] = hash(applyLocal(d, r.cat, r.id, r.data, { owner: r.owner, ownerName: r.ownerName, edit: false, vis: r.vis, expires: r.expires })); } });
      saveH(h);
      await Promise.all(writes);
      if (writes.length) localStorage.setItem('pos-fam-sync', new Date().toISOString());
    } catch (e: any) {
      onStatus({ members: [], names: {}, error: e?.code === 'permission-denied' ? 'Fără drept de modificare pentru un element' : (e?.message || 'Eroare la trimitere') });
      h = {}; saveH(h); // la următoarea trecere se recompară tot
    } finally {
      busy = false;
      if (pending) { const p = pending; setTimeout(() => run(p), 500); }
    }
  }

  return { uid: me, push: run, stop: () => { unFam(); unItems(); } };
}

/** Șterge urmele locale ale familiei (la părăsire): elementele primite dispar, ale mele rămân. */
export function forgetFamily(d: AppState, me: string) {
  for (const it of receivedItems(d, me)) applyLocal(d, it.cat, it.id, null);
  localStorage.removeItem(HKEY); localStorage.removeItem('pos-fam-sync');
}
