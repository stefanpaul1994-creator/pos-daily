/**
 * Demo de prezentare (link „#demo”): date de exemplu ținute doar în memoria tab-ului.
 * - nimic nu se salvează în baza locală; la închiderea tab-ului/aplicației totul dispare
 * - expiră la 24 h de la prima deschidere pe acel dispozitiv
 * - pe un dispozitiv fără date reale, și adresa normală a aplicației rămâne în demo
 */
export const DEMO_HOURS = 24;
const SS = 'pos-sandbox';
const START = 'pos-demo-start';
const LOCK = 'pos-demo-lock';
const STATE = 'pos-sandbox-state';

function safe<T>(fn: () => T, fb: T): T { try { return fn(); } catch { return fb; } }

// Detectare la încărcare: linkul „#demo” activează demo-ul pentru acest tab.
if (typeof location !== 'undefined' && /^#\/?demo$/.test(location.hash)) {
  safe(() => {
    sessionStorage.setItem(SS, '1');
    const st = Number(localStorage.getItem(START) || 0);
    // Pe dispozitivul prietenului (blocat), cele 24 h nu se resetează la redeschiderea linkului.
    const expired = st && Date.now() > st + DEMO_HOURS * 3600e3;
    if (!st || (expired && localStorage.getItem(LOCK) !== '1')) localStorage.setItem(START, String(Date.now()));
    history.replaceState(null, '', location.pathname + location.search);
  }, undefined);
}

export const isSandbox = (): boolean => safe(() => sessionStorage.getItem(SS) === '1' || localStorage.getItem(LOCK) === '1', false);
export const sandboxEndsAt = (): number => safe(() => Number(localStorage.getItem(START) || Date.now()) + DEMO_HOURS * 3600e3, Date.now());
export const sandboxExpired = (): boolean => isSandbox() && Date.now() > sandboxEndsAt();
/** Dispozitivul nu are date reale: blocăm și adresa normală în demo. */
export const lockDevice = () => safe(() => localStorage.setItem(LOCK, '1'), undefined);
export const loadSandboxState = <T,>(): T | null => safe(() => JSON.parse(sessionStorage.getItem(STATE) || 'null'), null);
export const saveSandboxState = (s: unknown) => safe(() => sessionStorage.setItem(STATE, JSON.stringify(s)), undefined);
/** La expirare: ștergem tot ce a rămas de la demo pe acest dispozitiv. */
export function wipeSandbox() {
  safe(() => { sessionStorage.removeItem(STATE); sessionStorage.removeItem(SS); }, undefined);
  if (safe(() => localStorage.getItem(LOCK) === '1', false)) safe(() => indexedDB.deleteDatabase('pos-daily'), undefined);
}
