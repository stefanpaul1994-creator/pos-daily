import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useStore } from '../lib/store';
import { validConfig } from '../lib/sync';
import type { FamEngine } from '../lib/family';

/** Starea Family Hub, partajată între motorul de sincronizare și pagina Family Hub. */
interface FamStatus { on: boolean; uid?: string; members: string[]; names: Record<string, string>; invite?: { code: string; expires: number }; error?: string }
let status: FamStatus = { on: false, members: [], names: {} };
const subs = new Set<() => void>();
function setStatus(p: Partial<FamStatus>) { status = { ...status, ...p }; subs.forEach((f) => f()); }
export function famStatus() { return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => status); }

/** Pornește sincronizarea familiei cât timp aplicația e deschisă (doar dacă există o familie). */
export function FamilySync() {
  const { s, update, demo } = useStore();
  const cfg = s.settings.firebaseConfig;
  const fid = s.settings.ext?.fam?.fid as string | undefined;
  const name = s.settings.userName || 'Eu';
  const eng = useRef<FamEngine | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (demo || !fid || !validConfig(cfg)) { setStatus({ on: false }); return; }
    let stop = false;
    import('../lib/family').then(({ startFamily }) => startFamily(cfg!, fid, name, (fn) => update(fn), (m) => setStatus({ ...m, on: !m.error })))
      .then((e) => { if (stop) e.stop(); else { eng.current = e; setStatus({ uid: e.uid }); e.push(latest.current); } })
      .catch((e) => setStatus({ on: false, error: e?.message || 'Family Hub nu a pornit' }));
    return () => { stop = true; eng.current?.stop(); eng.current = null; };
  }, [fid, cfg, demo]);

  const latest = useRef(s); latest.current = s;
  useEffect(() => {
    if (!eng.current) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => eng.current?.push(latest.current), 1500);
  }, [s]);
  return null;
}
