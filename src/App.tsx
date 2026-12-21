import { lazy, Suspense, useEffect, useRef } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { LayoutDashboard, CalendarDays, Plus, Wallet, Grid2x2 } from 'lucide-react';
import { useStore } from './lib/store';
import { useRoute, go } from './lib/router';
import { ACCENTS, cx, Skeleton, useToast } from './components/ui';
import { useQuick } from './components/QuickAdd';
import { Splash } from './components/Logo';
import { Daily } from './pages/Daily';
import { expandEvents, today, addDays, toMin, hm, nowTZ } from './lib/date';
import { computeAlerts } from './lib/insights';
import { syncNow, validConfig } from './lib/sync';
import { useState } from 'react';
import { Sheet } from './components/ui';

const pages: Record<string, React.LazyExoticComponent<React.ComponentType<any>>> = {
  calendar: lazy(() => import('./pages/Calendar')),
  finance: lazy(() => import('./pages/Finance')),
  more: lazy(() => import('./pages/More')),
  weather: lazy(() => import('./pages/Weather')),
  traffic: lazy(() => import('./pages/Traffic')),
  tasks: lazy(() => import('./pages/Tasks')),
  garage: lazy(() => import('./pages/Garage')),
  family: lazy(() => import('./pages/Family')),
  home: lazy(() => import('./pages/Home')),
  business: lazy(() => import('./pages/Business')),
  health: lazy(() => import('./pages/Health')),
  goals: lazy(() => import('./pages/Goals')),
  countdown: lazy(() => import('./pages/Countdown')),
  notes: lazy(() => import('./pages/Notes')),
  assistant: lazy(() => import('./pages/Assistant')),
  settings: lazy(() => import('./pages/Settings')),
  briefing: lazy(() => import('./pages/Briefing')),
  projects: lazy(() => import('./pages/Projects')),
  memories: lazy(() => import('./pages/Memories')),
  vault: lazy(() => import('./pages/Vault')),
  native: lazy(() => import('./pages/Native')),
  m: lazy(() => import('./pages/Collection')),
  x: lazy(() => import('./pages/Tools')),
  h: lazy(() => import('./pages/HealthTools')),
  fam: lazy(() => import('./pages/FamilyHub')),
  futureos: lazy(() => import('./pages/FutureOS')),
};
import { FamilySync } from './components/FamilySync';
import { sandboxExpired, sandboxEndsAt, wipeSandbox } from './lib/sandbox';
import { Logo } from './components/Logo';

/** Secțiuni închise în demo-ul de prezentare (date, conturi, sincronizare). */
const SANDBOX_BLOCKED = ['settings', 'fam', 'vault', 'native'];
const Onboarding = lazy(() => import('./pages/Onboarding'));

export default function App() {
  const { s, ready, update, replace, saving, sandbox } = useStore();
  const route = useRoute();
  const [root, ...rest] = route.split('#')[0].split('/');
  const Page = pages[root];
  const toast = useToast();

  useEffect(() => { document.documentElement.style.setProperty('--accent', ACCENTS[s.settings.accent]); }, [s.settings.accent]);
  useEffect(() => { document.documentElement.classList.toggle('reduce-motion', !!s.settings.reduceMotion); }, [s.settings.reduceMotion]);
  useReminders();

  // Coordonatele exacte pentru Movilița, Ialomița — verificate o singură dată prin geocodare Open-Meteo
  useEffect(() => {
    if (!ready || localStorage.getItem('pos-geo-mov')) return;
    import('./lib/weather').then(({ geocode }) => geocode('Movilița')).then((r) => {
      const m = r.find((x) => /ialomi/i.test(x.admin || ''));
      if (!m) return;
      update((d) => {
        const l = d.locations.find((x) => x.id === 'mov'); if (l) { l.lat = m.lat; l.lon = m.lon; }
        const p = d.places.find((x) => x.kind === 'gradina' && x.address === 'Movilița, Ialomița'); if (p) { p.lat = m.lat; p.lon = m.lon; }
      }, { silent: true });
      localStorage.setItem('pos-geo-mov', '1');
    }).catch(() => {});
  }, [ready]);

  // Automatizări create de utilizator: o rulare pe zi, la deschidere
  useEffect(() => {
    if (!ready || !(s.col?.auto || []).some((r) => r.active && r.lastRun !== today())) return;
    import('./tools/Extra').then(({ runRules }) => { let n = 0; update((d) => { n = runRules(d); }, { silent: true }); if (n) toast(`Automatizări: ${n} acțiuni`); });
  }, [ready]);

  // Push cu aplicația închisă: lista de mementouri se urcă în Firestore după modificări (max. o dată la 20 s)
  useEffect(() => {
    if (!ready || !s.settings.ext?.pushOn || !s.settings.syncEnabled || !validConfig(s.settings.firebaseConfig)) return;
    const t = window.setTimeout(() => {
      import('./lib/push').then(({ uploadReminders }) => uploadReminders(s.settings.firebaseConfig!, s))
        .then(() => localStorage.setItem('pos-push-sync', new Date().toISOString()))
        .catch((e) => console.warn('Push: actualizare eșuată', e));
    }, 20000);
    return () => window.clearTimeout(t);
  }, [ready, s.updatedAt, s.settings.ext?.pushOn]);

  // Sincronizare automată (dacă este configurată)
  const syncing = useRef(false);
  useEffect(() => {
    if (!ready || !s.settings.syncEnabled || !validConfig(s.settings.firebaseConfig) || syncing.current) return;
    const t = window.setTimeout(async () => {
      syncing.current = true;
      try {
        const r = await syncNow(s.settings.firebaseConfig!, s);
        if (r.direction === 'pull' && r.state) { replace({ ...r.state, settings: { ...r.state.settings, lastSync: new Date().toISOString() } }); toast('Date actualizate din cloud'); }
        else update((d) => { d.settings.lastSync = new Date().toISOString(); }, { silent: true });
      } catch (e) { console.warn('Sincronizare eșuată', e); }
      finally { syncing.current = false; }
    }, 5000);
    return () => window.clearTimeout(t);
  }, [ready, s.updatedAt, s.settings.syncEnabled]);

  if (sandbox && sandboxExpired()) return <DemoExpired />;
  if (!ready) return <div className="p-6 space-y-3 pt-safe"><Skeleton className="h-10 w-40" /><Skeleton className="h-36" /><Skeleton className="h-36" /></div>;

  return (
    <MotionConfig reducedMotion={s.settings.reduceMotion ? 'always' : 'never'}>
      <Splash />
      {!sandbox && <FamilySync />}
      {sandbox && <DemoBar />}
      {!s.settings.onboarded && !(root === 'fam' && rest[0] === 'join') ? (
        <Suspense fallback={null}><Onboarding /></Suspense>
      ) : (
        <div className="relative z-[1] min-h-full">
          <main className="mx-auto max-w-[1400px] px-4 md:px-8 pt-safe pb-[120px]">
            <AnimatePresence mode="wait">
              <motion.div key={root} initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.995 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
                {sandbox && SANDBOX_BLOCKED.includes(root) ? <DemoBlocked /> : root === 'daily' || !Page ? <Daily /> : (
                  <Suspense fallback={<div className="space-y-3 pt-4"><Skeleton className="h-10 w-48" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div>}>
                    <Page sub={rest} />
                  </Suspense>
                )}
              </motion.div>
            </AnimatePresence>
          </main>
          <BottomNav root={root} />
          <AnimatePresence>{saving === 'saved' && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed right-4 z-40 text-[11px] text-green flex items-center gap-1" style={{ bottom: 'calc(max(var(--sab), 12px) + 86px)' }}>● salvat</motion.div>}</AnimatePresence>
        </div>
      )}
    </MotionConfig>
  );
}

function BottomNav({ root }: { root: string }) {
  const { s } = useStore();
  const [plus, setPlus] = useState(false);
  const q = useQuick();
  const items = [
    { k: 'daily', label: 'Azi', icon: LayoutDashboard },
    { k: 'calendar', label: 'Agenda', icon: CalendarDays },
    { k: '+', label: '', icon: Plus },
    { k: 'finance', label: 'Buget', icon: Wallet },
    { k: 'more', label: 'Mai mult', icon: Grid2x2 },
  ];
  const mainRoots = ['daily', 'calendar', 'finance'];
  const active = mainRoots.includes(root) ? root : root === '' ? 'daily' : 'more';
  return (
    <>
      <nav className="fixed inset-x-0 z-40 flex justify-center pointer-events-none" style={{ bottom: 'max(var(--sab), 12px)' }}>
        <div className="pointer-events-auto glass border border-line rounded-[28px] h-[68px] px-2 flex items-center gap-1 shadow-[0_20px_50px_-10px_rgba(0,0,0,0.8)]">
          {items.map((it) => it.k === '+' ? (
            <motion.button key="+" whileTap={{ scale: 0.88 }} onClick={() => setPlus(true)} aria-label="Adaugă" className="size-[52px] mx-1 rounded-[20px] bg-[var(--accent)] text-black grid place-items-center fab-glow">
              <motion.span animate={{ rotate: plus ? 45 : 0 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }} className="grid place-items-center"><Plus size={26} strokeWidth={2.4} /></motion.span>
            </motion.button>
          ) : (
            <button key={it.k} onClick={() => go(it.k)} className={cx('relative w-[64px] h-[56px] flex flex-col items-center justify-center gap-0.5 rounded-[20px] transition-colors', active === it.k ? 'text-[#FF8A3D]' : 'text-mute')}>
              {active === it.k && <motion.div layoutId="navpill" className="absolute inset-0 rounded-[20px] bg-white/[0.07]" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
              <motion.span key={active === it.k ? 'on' : 'off'} initial={active === it.k ? { y: -4, scale: 0.8 } : false} animate={{ y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }} className="relative grid place-items-center"><it.icon size={21} /></motion.span>
              <span className="relative text-[10.5px] font-medium">{it.label}</span>
            </button>
          ))}
        </div>
      </nav>
      <Sheet open={plus} onClose={() => setPlus(false)} title="Adaugă rapid">
        <div className="grid grid-cols-3 gap-2">
          {([['expense', 'Cheltuială', '#FF6B00'], ['scan', 'Scanează bon', '#FF6B00'], ['income', 'Venit', '#30D158'], ['task', 'Sarcină', '#0A84FF'], ['event', 'Eveniment', '#30D158'], ['note', 'Notiță', '#FFD60A'], ['shopping', 'Cumpărături', '#FF375F'], ['fuel', 'Alimentare', '#64D2FF']] as const).map(([k, l, c]) => (
            <motion.button key={k} whileTap={{ scale: 0.94 }} onClick={() => { setPlus(false); setTimeout(() => q(k), 180); }} className="h-20 rounded-2xl bg-card2 border border-line flex flex-col items-center justify-center gap-1.5">
              <span className="size-2.5 rounded-full" style={{ background: c }} /><span className="text-[13px] font-medium">{l}</span>
            </motion.button>
          ))}
          <motion.button whileTap={{ scale: 0.94 }} onClick={() => { setPlus(false); go('memories'); }} className="h-20 rounded-2xl bg-card2 border border-line flex flex-col items-center justify-center gap-1.5"><span className="size-2.5 rounded-full bg-violet" /><span className="text-[13px] font-medium">Amintire</span></motion.button>
          <motion.button whileTap={{ scale: 0.94 }} onClick={() => { setPlus(false); go('assistant'); }} className="h-20 rounded-2xl bg-card2 border border-line flex flex-col items-center justify-center gap-1.5"><span className="size-2.5 rounded-full bg-orange" /><span className="text-[13px] font-medium">Întreabă {s.settings.ext?.brand === 'E' ? 'E•AI' : 'P•AI'}</span></motion.button>
        </div>
      </Sheet>
    </>
  );
}

/** Reminder-uri locale: notificări de sistem (dacă sunt permise) + toast în aplicație, cât timp aplicația este deschisă. */
function useReminders() {
  const { s } = useStore();
  const toast = useToast();
  const sRef = useRef(s); sRef.current = s;
  useEffect(() => {
    const fired = new Set<string>(JSON.parse(localStorage.getItem('pos-fired') || '[]'));
    const fire = (id: string, title: string, body: string) => {
      if (fired.has(id)) return;
      fired.add(id); localStorage.setItem('pos-fired', JSON.stringify([...fired].slice(-300)));
      toast(`${title} — ${body}`);
      if (sRef.current.settings.notifications && !sRef.current.settings.ext?.pushOn && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        navigator.serviceWorker?.ready.then((r) => r.showNotification(title, { body, icon: import.meta.env.BASE_URL + 'icon-192.png', tag: id })).catch(() => new Notification(title, { body }));
      }
    };
    const check = () => {
      const st = sRef.current; const t = today(); const nowM = toMin(hm(nowTZ()));
      for (const e of expandEvents(st.events, t, addDays(t, 1))) {
        if (e.reminder == null || e.allDay || !e.start) continue;
        const at = toMin(e.start) + (e.occ === t ? 0 : 1440) - e.reminder;
        if (nowM >= at && nowM <= at + 10) fire(`ev:${e.id}:${e.occ}`, e.title, e.reminder === 0 ? `Acum, ${e.start}` : `La ${e.start} (${e.occ === t ? 'azi' : 'mâine'})`);
      }
      for (const x of st.tasks) if (!x.done && x.due === t && x.time && nowM >= toMin(x.time) && nowM <= toMin(x.time) + 10) fire(`task:${x.id}:${t}`, 'Sarcină', x.title);
      // avertizări de expirare la pragurile configurate (30/15/7/1 zile)
      for (const a of computeAlerts(st)) if (a.date) {
        const d = Math.round((new Date(a.date).getTime() - new Date(t).getTime()) / 86400000);
        if (st.settings.alertDays.includes(d) || d === 0) fire(`al:${a.id}:${d}`, a.title, a.body);
      }
    };
    check();
    const iv = window.setInterval(check, 60000);
    return () => window.clearInterval(iv);
  }, []);
}

function hoursLeft() { return Math.max(0, Math.ceil((sandboxEndsAt() - Date.now()) / 3600e3)); }

function DemoBar() {
  const [, tick] = useState(0);
  useEffect(() => {
    const i = window.setInterval(() => { if (sandboxExpired()) location.reload(); else tick((n) => n + 1); }, 60000);
    return () => window.clearInterval(i);
  }, []);
  return (
    <motion.div initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="sticky top-0 z-50 pt-safe bg-[var(--accent)] text-black text-center text-[12px] font-semibold px-3 py-1.5">
      DEMO · datele dispar la închidere · expiră în {hoursLeft()} h
    </motion.div>
  );
}

function DemoBlocked() {
  return (
    <div className="pt-16 text-center space-y-3 max-w-sm mx-auto">
      <div className="text-[44px]">🔒</div>
      <h1 className="text-[22px] font-semibold">Indisponibil în demo</h1>
      <p className="text-mute text-[14px]">Setările, conturile și sincronizarea nu sunt disponibile în versiunea de prezentare.</p>
      <button onClick={() => go('daily')} className="mt-2 rounded-2xl bg-[var(--accent)] text-black font-semibold px-5 py-2.5">Înapoi la demo</button>
    </div>
  );
}

function DemoExpired() {
  useEffect(() => { wipeSandbox(); }, []);
  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center text-center gap-4 px-8">
      <Logo />
      <h1 className="text-[24px] font-semibold">Demo-ul a expirat</h1>
      <p className="text-mute text-[14px] max-w-xs">Perioada de prezentare de {24} de ore s-a încheiat, iar datele demo au fost șterse de pe acest dispozitiv.</p>
    </div>
  );
}
