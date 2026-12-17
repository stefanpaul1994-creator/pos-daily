import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { AppState, Mode } from './types';
import { kv, uid } from './db';
import { initialState, defaultSettings, defaultLayouts, ADDED_CATEGORIES, BET_RE } from './defaults';
import { addMonths, iso, nowTZ, parse, today } from './date';
import { isSandbox, sandboxExpired, lockDevice, loadSandboxState, saveSandboxState } from './sandbox';

type Updater = (draft: AppState) => void;
interface Ctx {
  s: AppState;
  update: (fn: Updater, opts?: { silent?: boolean }) => void;
  replace: (next: AppState) => void;
  demo: boolean;
  /** Demo de prezentare (link #demo): doar în memorie, fără salvare/sincronizare. */
  sandbox: boolean;
  setDemo: (on: boolean) => Promise<void>;
  saving: 'idle' | 'saving' | 'saved' | 'error';
  ready: boolean;
}
const StoreCtx = createContext<Ctx>(null as unknown as Ctx);

const KEY = 'state';
const DEMO_KEY = 'state-demo';

/** Completează câmpurile lipsă (migrare între versiuni / import de backup). */
export function normalize(raw: Partial<AppState>): AppState {
  const base = initialState();
  const s = { ...base, ...raw } as AppState;
  s.settings = { ...defaultSettings(), ...(raw.settings || {}) };
  s.settings.healthGoals = { ...defaultSettings().healthGoals, ...(raw.settings?.healthGoals || {}) };
  const dl = defaultLayouts();
  s.layouts = { ...dl, ...(raw.layouts || {}) } as Record<Mode, any>;
  for (const k of Object.keys(base) as (keyof AppState)[]) if (s[k] === undefined) (s as any)[k] = base[k];
  const seen = s.settings.addedCats || [];
  for (const c of ADDED_CATEGORIES) {
    if (seen.includes(c)) continue;
    if (!s.categories.includes(c)) { const i = s.categories.indexOf('Altele'); s.categories = i >= 0 ? [...s.categories.slice(0, i), c, ...s.categories.slice(i)] : [...s.categories, c]; }
    // Tranzacțiile de pariuri scanate înainte (puse la „Divertisment”) trec o singură dată la „Pariuri sportive”.
    // Ratele (ex. „Rata eMAG”) puse înainte la alte categorii trec la „Rate”.
    if (c === 'Rate') s.txs = s.txs.map((t) => (t.type === 'expense' && /^rat[aă] (emag|altex|flanco|dedeman|ikea|cel\.ro)/i.test(t.title) ? { ...t, category: c } : t));
    if (c === 'Pariuri sportive') s.txs = s.txs.map((t) => (t.category === 'Divertisment' && BET_RE.test(t.title) ? { ...t, category: c } : t));
    s.settings.addedCats = [...(s.settings.addedCats || []), c];
  }
  return s;
}

/** Generează tranzacțiile recurente scadente (venituri/cheltuieli lunare). */
function runRecurring(s: AppState): boolean {
  let changed = false;
  const t = today();
  for (const r of s.recurring) {
    if (!r.active) continue;
    // începe din luna următoare ultimei generări sau din luna curentă
    let cursor = r.lastGen ? addMonths(r.lastGen.slice(0, 7) + '-01', 1) : t.slice(0, 7) + '-01';
    let guard = 0;
    while (cursor.slice(0, 7) <= t.slice(0, 7) && guard++ < 24) {
      const d = parse(cursor);
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      const date = iso(new Date(d.getFullYear(), d.getMonth(), Math.min(r.day, last)));
      if (date > t) break;
      s.txs.push({ id: uid(), type: r.type, amount: r.amount, category: r.category, title: r.title, date, recurringId: r.id });
      s.balance += r.type === 'income' ? r.amount : -r.amount;
      r.lastGen = date;
      changed = true;
      cursor = addMonths(cursor, 1);
    }
  }
  return changed;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<AppState>(initialState);
  const [ready, setReady] = useState(false);
  const [demo, setDemoState] = useState(false);
  const [saving, setSaving] = useState<Ctx['saving']>('idle');
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef(s);
  const demoRef = useRef(false);
  const sandboxRef = useRef(isSandbox());

  useEffect(() => {
    (async () => {
      try {
        if (sandboxRef.current) {
          if (sandboxExpired()) return;
          // Dacă dispozitivul nu are date reale, îl blocăm în demo (și adresa normală).
          const real = await kv.get<AppState>(KEY).catch(() => undefined);
          if (!real?.settings?.onboarded) lockDevice();
          let st = loadSandboxState<AppState>();
          if (!st) {
            const { demoState } = await import('./demo');
            st = demoState({ ...defaultSettings(), userName: 'Invitat', onboarded: true });
          }
          st = normalize(st); setDemoState(true);
          latest.current = st; setS(st);
          return;
        }
        const isDemo = (await kv.get<boolean>('demo')) || false;
        demoRef.current = isDemo; setDemoState(isDemo);
        const raw = await kv.get<AppState>(isDemo ? DEMO_KEY : KEY);
        const st = raw ? normalize(raw) : initialState();
        if (runRecurring(st)) await kv.set(isDemo ? DEMO_KEY : KEY, st);
        latest.current = st; setS(st);
      } catch (e) {
        console.error('Eroare la încărcarea datelor', e);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const persist = useCallback((next: AppState) => {
    window.clearTimeout(timer.current);
    setSaving('saving');
    timer.current = window.setTimeout(async () => {
      if (sandboxRef.current) { saveSandboxState(next); setSaving('idle'); return; }
      try {
        await kv.set(demoRef.current ? DEMO_KEY : KEY, next);
        setSaving('saved');
        window.dispatchEvent(new CustomEvent('pos:saved'));
        window.setTimeout(() => setSaving('idle'), 1400);
      } catch (e) {
        console.error(e); setSaving('error');
      }
    }, 350);
  }, []);

  const update = useCallback((fn: Updater, opts?: { silent?: boolean }) => {
    const draft = structuredClone(latest.current);
    fn(draft);
    if (!opts?.silent) draft.updatedAt = new Date().toISOString();
    latest.current = draft;
    setS(draft);
    persist(draft);
  }, [persist]);

  const replace = useCallback((next: AppState) => {
    const n = normalize(next);
    latest.current = n; setS(n); persist(n);
  }, [persist]);

  const setDemo = useCallback(async (on: boolean) => {
    if (sandboxRef.current) return;
    // salvăm imediat starea curentă înainte de comutare
    window.clearTimeout(timer.current);
    await kv.set(demoRef.current ? DEMO_KEY : KEY, latest.current);
    await kv.set('demo', on);
    demoRef.current = on; setDemoState(on);
    let next: AppState;
    if (on) {
      const { demoState } = await import('./demo');
      next = demoState(latest.current.settings);
      await kv.set(DEMO_KEY, next);
    } else {
      const raw = await kv.get<AppState>(KEY);
      next = raw ? normalize(raw) : initialState();
    }
    latest.current = next; setS(next);
  }, []);

  return <StoreCtx.Provider value={{ s, update, replace, demo, sandbox: sandboxRef.current, setDemo, saving, ready }}>{children}</StoreCtx.Provider>;
}

export const useStore = () => useContext(StoreCtx);

/** Ora curentă, actualizată la fiecare `ms` milisecunde. */
export function useNow(ms = 15000) {
  const [n, setN] = useState(nowTZ);
  useEffect(() => { const t = window.setInterval(() => setN(nowTZ()), ms); return () => window.clearInterval(t); }, [ms]);
  return n;
}

export function currentMode(d: Date, s: AppState['settings']): Mode {
  if (!s.autoMode) return s.manualMode;
  const g = d.getDay();
  if (g === 0 || g === 6) return 'weekend';
  const h = d.getHours();
  if (h >= 5 && h < 9) return 'morning';
  if (h >= 9 && h < 17) return 'work';
  if (h >= 17 && h < 22) return 'evening';
  return 'night';
}
