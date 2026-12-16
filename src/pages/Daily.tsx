import { useRef, useState } from 'react';
import { AnimatePresence, motion, Reorder, useDragControls } from 'framer-motion';
import { Bell, Settings, MapPin, Pencil, Check, LayoutGrid, ChevronLeft, ChevronRight, Maximize2, Palette, EyeOff, Eye, X, GripVertical, Plus, RefreshCw, BellRing, Trash2, ArrowDownUp, Play } from 'lucide-react';
import { useStore, useNow, currentMode } from '../lib/store';
import { WIDGETS } from '../widgets/registry';
import { WIDGET_META, MODE_META } from '../lib/defaults';
import { computeAlerts } from '../lib/insights';
import { fmtLong, hm } from '../lib/date';
import { uid } from '../lib/db';
import { go } from '../lib/router';
import { Card, IconBtn, Sheet, Btn, Img, cx, ACCENTS, useToast, Empty, Segmented } from '../components/ui';
import { Logo } from '../components/Logo';
import type { Accent, Mode, WidgetCfg, WidgetSize, WidgetType } from '../lib/types';

const SPAN: Record<WidgetSize, string> = { S: 'col-span-1 row-span-1', M: 'col-span-2 row-span-1', L: 'col-span-2 row-span-2', XL: 'col-span-2 row-span-3' };
const ACC_ORDER: Accent[] = ['orange', 'green', 'blue', 'white', 'violet'];

function greeting(h: number) { return h >= 5 && h < 12 ? 'Bună dimineața' : h >= 12 && h < 18 ? 'Bună ziua' : 'Bună seara'; }

export function Daily() {
  const { s, update, demo } = useStore();
  const now = useNow(1000);
  const mode = currentMode(now, s.settings);
  const layout = s.layouts[mode] || [];
  const [edit, setEdit] = useState(false);
  const [gallery, setGallery] = useState(false);
  const [order, setOrder] = useState(false);
  const [notif, setNotif] = useState(false);
  const [modeSheet, setModeSheet] = useState(false);
  const alerts = computeAlerts(s);
  const toast = useToast();
  const night = mode === 'night';

  const setLayout = (fn: (l: WidgetCfg[]) => WidgetCfg[]) => update((d) => { d.layouts[mode] = fn(d.layouts[mode] || []); });
  const move = (id: string, dir: -1 | 1) => setLayout((l) => { const i = l.findIndex((x) => x.id === id); const j = i + dir; if (j < 0 || j >= l.length) return l; const n = [...l]; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const patch = (id: string, p: Partial<WidgetCfg>) => setLayout((l) => l.map((x) => (x.id === id ? { ...x, ...p } : x)));

  // Pull to refresh
  const [pull, setPull] = useState(0); const startY = useRef<number | null>(null);
  const onTouchStart = (e: React.TouchEvent) => { if (window.scrollY <= 0) startY.current = e.touches[0].clientY; };
  const onTouchMove = (e: React.TouchEvent) => { if (startY.current == null) return; const d = e.touches[0].clientY - startY.current; setPull(Math.max(0, Math.min(90, d * 0.5))); };
  const onTouchEnd = () => { if (pull > 60) { window.dispatchEvent(new Event('pos:refresh')); toast('Date actualizate'); } setPull(0); startY.current = null; };

  return (
    <div onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} className={cx(night && 'saturate-[0.6]')}>
      <motion.div style={{ height: pull }} className="flex items-end justify-center overflow-hidden text-mute">
        <RefreshCw size={18} style={{ transform: `rotate(${pull * 4}deg)`, opacity: pull / 60 }} />
      </motion.div>

      {/* Antet */}
      <header className="flex items-center gap-3 mb-4">
        <Logo size={30} />
        <div className="flex-1" />
        <IconBtn label="Notificări" onClick={() => setNotif(true)} className="relative">
          <Bell size={18} />
          {alerts.length > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-orange text-black text-[10px] font-bold grid place-items-center num">{alerts.length}</span>}
        </IconBtn>
        <IconBtn label="Setări" onClick={() => go('settings')}><Settings size={18} /></IconBtn>
      </header>

      <div className="flex items-center gap-4 mb-5">
        <button onClick={() => go('settings')} className="size-14 rounded-full overflow-hidden border-2 shrink-0 grid place-items-center bg-card2 text-xl font-semibold" style={{ borderColor: 'var(--accent)' }}>
          {s.settings.photoId ? <Img id={s.settings.photoId} className="size-full" /> : s.settings.userName.slice(0, 1)}
        </button>
        <div className="flex-1 min-w-0">
          <motion.h1 key={greeting(now.getHours())} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="text-[24px] md:text-[30px] font-bold tracking-tight leading-tight">
            {greeting(now.getHours())}, {s.settings.userName}.
          </motion.h1>
          <div className="text-[13px] text-mute">{fmtLong(now)}</div>
        </div>
        <div className="text-right shrink-0">
          <div className="num text-[28px] md:text-[34px] font-semibold leading-none">{hm(now)}<span className="text-[14px] text-mute">:{String(now.getSeconds()).padStart(2, '0')}</span></div>
          <div className="text-[12px] text-mute flex items-center justify-end gap-1 mt-1"><MapPin size={11} />{s.settings.city.name}</div>
        </div>
      </div>

      {/* Mod + editare */}
      <div className="flex items-center gap-2 mb-4">
        <button onClick={() => setModeSheet(true)} className="h-9 px-3.5 rounded-full glass border border-line text-[13px] font-semibold flex items-center gap-2">
          <span className="size-2 rounded-full bg-[var(--accent)] animate-pulse" />{MODE_META[mode].label} Mode
          <span className="text-mute font-normal">{s.settings.autoMode ? 'auto' : 'manual'}</span>
        </button>
        {demo && <span className="h-9 px-3 rounded-full bg-yellow/15 text-yellow text-[12px] font-bold grid place-items-center">MOD DEMO</span>}
        <div className="flex-1" />
        {edit && <>
          <IconBtn label="Ordonează" onClick={() => setOrder(true)}><ArrowDownUp size={16} /></IconBtn>
          <IconBtn label="Galerie widgeturi" onClick={() => setGallery(true)}><LayoutGrid size={16} /></IconBtn>
        </>}
        <IconBtn label={edit ? 'Gata' : 'Personalizează'} active={edit} onClick={() => { setEdit(!edit); if (edit) toast('Configurație salvată'); }}>{edit ? <Check size={17} /> : <Pencil size={16} />}</IconBtn>
      </div>

      {s.settings.briefingAuto && now.getHours() >= 5 && now.getHours() < 11 && (s.settings.lastBriefing || '').slice(0, 10) !== new Date().toISOString().slice(0, 10) && (
        <motion.button initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} onClick={() => go('briefing')} className="w-full mb-3 h-14 rounded-[22px] glass border border-line flex items-center gap-3 px-4 text-left">
          <span className="size-9 rounded-full bg-[var(--accent)] text-black grid place-items-center"><Play size={16} fill="black" /></span>
          <span className="flex-1"><span className="font-semibold">Briefingul de dimineață</span><span className="block text-[12px] text-mute">Atinge pentru a asculta rezumatul zilei</span></span>
        </motion.button>
      )}

      {/* Grila */}
      <motion.div layout className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3 auto-rows-[minmax(150px,auto)] grid-flow-row-dense">
        <AnimatePresence>
          {layout.filter((w) => edit || !w.hidden).map((w, idx) => {
            const def = WIDGETS[w.type]; if (!def) return null;
            const accent = ACCENTS[w.accent || s.settings.accent];
            const sizes = WIDGET_META[w.type].sizes;
            return (
              <motion.div key={w.id} layout initial={{ opacity: 0, scale: 0.96, y: 10 }} animate={{ opacity: w.hidden ? 0.4 : 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 320, damping: 30, delay: Math.min(idx * 0.03, 0.25) }} className={cx(SPAN[w.size], edit && 'jiggle')}>
                <Card className="h-full" accent={accent} onClick={!edit && def.route ? () => go(def.route) : undefined}>
                  <def.C size={w.size} accent={accent} />
                  {edit && (
                    <div className="absolute inset-x-2 bottom-2 flex flex-wrap justify-center gap-1 glass rounded-2xl p-1 border border-line" onClick={(e) => e.stopPropagation()}>
                      <Mini label="Mută înapoi" onClick={() => move(w.id, -1)}><ChevronLeft size={15} /></Mini>
                      <Mini label="Mută înainte" onClick={() => move(w.id, 1)}><ChevronRight size={15} /></Mini>
                      <Mini label={`Dimensiune (${w.size})`} onClick={() => patch(w.id, { size: sizes[(sizes.indexOf(w.size) + 1) % sizes.length] })}><Maximize2 size={13} /><span className="text-[10px] num">{w.size}</span></Mini>
                      <Mini label="Culoare" onClick={() => patch(w.id, { accent: ACC_ORDER[(ACC_ORDER.indexOf(w.accent || s.settings.accent) + 1) % ACC_ORDER.length] })}><Palette size={14} style={{ color: accent }} /></Mini>
                      <Mini label={w.hidden ? 'Afișează' : 'Ascunde'} onClick={() => patch(w.id, { hidden: !w.hidden })}>{w.hidden ? <Eye size={14} /> : <EyeOff size={14} />}</Mini>
                      <Mini label="Elimină" onClick={() => setLayout((l) => l.filter((x) => x.id !== w.id))}><X size={14} className="text-red" /></Mini>
                    </div>
                  )}
                </Card>
              </motion.div>
            );
          })}
        </AnimatePresence>
        {edit && (
          <motion.button layout onClick={() => setGallery(true)} className="col-span-1 rounded-[26px] border-2 border-dashed border-line text-mute grid place-items-center min-h-[150px]">
            <div className="flex flex-col items-center gap-1"><Plus size={22} /><span className="text-[13px]">Adaugă widget</span></div>
          </motion.button>
        )}
      </motion.div>
      {!layout.length && !edit && <Empty title="Dashboard gol" text="Adaugă widgeturi din galerie." action={<Btn variant="primary" onClick={() => { setEdit(true); setGallery(true); }}>Deschide galeria</Btn>} />}

      <Gallery open={gallery} onClose={() => setGallery(false)} onAdd={(type) => { setLayout((l) => [...l, { id: uid(), type, size: WIDGET_META[type].sizes.includes('M') ? 'M' : WIDGET_META[type].sizes[0] }]); toast(`${WIDGET_META[type].title} adăugat`); }} present={layout.map((x) => x.type)} />
      <OrderSheet open={order} onClose={() => setOrder(false)} items={layout} onChange={(l) => setLayout(() => l)} />
      <NotificationsSheet open={notif} onClose={() => setNotif(false)} />
      <Sheet open={modeSheet} onClose={() => setModeSheet(false)} title="Modul dashboardului">
        <p className="text-sm text-mute mb-3">Dashboardul se adaptează automat în funcție de oră și zi. Fiecare mod are propria configurație de widgeturi.</p>
        <div className="space-y-2 mb-4">
          {(Object.keys(MODE_META) as Mode[]).map((m) => (
            <button key={m} onClick={() => { update((d) => { d.settings.autoMode = false; d.settings.manualMode = m; }); setModeSheet(false); }} className={cx('w-full flex items-center justify-between rounded-2xl px-4 h-14 border', mode === m ? 'border-[var(--accent)] bg-[var(--accent)]/10' : 'border-line bg-card2')}>
              <span className="font-semibold">{MODE_META[m].label} Mode</span><span className="text-[13px] text-mute">{MODE_META[m].range}</span>
            </button>
          ))}
        </div>
        <Btn variant={s.settings.autoMode ? 'subtle' : 'primary'} className="w-full" onClick={() => { update((d) => { d.settings.autoMode = true; }); setModeSheet(false); }}>{s.settings.autoMode ? 'Adaptarea automată este activă' : 'Revino la adaptarea automată'}</Btn>
      </Sheet>
    </div>
  );
}

function Mini({ children, onClick, label }: { children: React.ReactNode; onClick: () => void; label: string }) {
  return <motion.button whileTap={{ scale: 0.85 }} aria-label={label} title={label} onClick={onClick} className="h-8 min-w-8 px-1.5 rounded-xl bg-white/[0.07] grid grid-flow-col place-items-center gap-0.5">{children}</motion.button>;
}

function Gallery({ open, onClose, onAdd, present }: { open: boolean; onClose: () => void; onAdd: (t: WidgetType) => void; present: WidgetType[] }) {
  const { s } = useStore();
  return (
    <Sheet open={open} onClose={onClose} title="Galerie widgeturi" wide>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {(Object.keys(WIDGET_META) as WidgetType[]).map((t) => {
          const W = WIDGETS[t].C; const m = WIDGET_META[t];
          return (
            <div key={t} className="rounded-[24px] border border-line bg-card2/50 p-3">
              <div className="pointer-events-none h-[150px] overflow-hidden rounded-[20px] card p-3 mb-3 relative">
                <div className="origin-top-left scale-[0.85] w-[117%]"><W size="M" accent={ACCENTS[s.settings.accent]} /></div>
                <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-card to-transparent" />
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0"><div className="font-semibold text-[15px]">{m.title}</div><div className="text-[12px] text-mute truncate">{m.desc} · {m.sizes.join('/')}</div></div>
                <Btn size="sm" variant={present.includes(t) ? 'subtle' : 'primary'} onClick={() => onAdd(t)} icon={<Plus size={14} />}>{present.includes(t) ? 'Încă unul' : 'Adaugă'}</Btn>
              </div>
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}

function OrderItem({ w, onRemove }: { w: WidgetCfg; onRemove: () => void }) {
  const c = useDragControls();
  return (
    <Reorder.Item value={w} dragListener={false} dragControls={c} className="flex items-center gap-3 rounded-2xl bg-card2 border border-line px-3 h-14 select-none">
      <div onPointerDown={(e) => c.start(e)} className="touch-none cursor-grab text-mute p-1"><GripVertical size={18} /></div>
      <div className="flex-1"><div className="text-[15px] font-medium">{WIDGET_META[w.type].title}</div><div className="text-[11px] text-mute">{w.size}{w.hidden ? ' · ascuns' : ''}</div></div>
      <button onClick={onRemove} className="text-mute p-2" aria-label="Elimină"><Trash2 size={16} /></button>
    </Reorder.Item>
  );
}
function OrderSheet({ open, onClose, items, onChange }: { open: boolean; onClose: () => void; items: WidgetCfg[]; onChange: (l: WidgetCfg[]) => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Ordinea widgeturilor">
      <p className="text-sm text-mute mb-3">Trage de mâner pentru a reordona.</p>
      <Reorder.Group axis="y" values={items} onReorder={onChange} className="space-y-2">
        {items.map((w) => <OrderItem key={w.id} w={w} onRemove={() => onChange(items.filter((x) => x.id !== w.id))} />)}
      </Reorder.Group>
    </Sheet>
  );
}

export function NotificationsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { s, update } = useStore();
  const alerts = computeAlerts(s);
  const perm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
  const [tab, setTab] = useState<'all' | 'danger'>('all');
  const list = tab === 'all' ? alerts : alerts.filter((a) => a.level !== 'info');
  const color = { danger: '#FF453A', warn: '#FF6B00', info: '#0A84FF' };
  return (
    <Sheet open={open} onClose={onClose} title="Notificări">
      {perm !== 'granted' && perm !== 'unsupported' && (
        <Card className="mb-3 !p-3">
          <div className="flex items-center gap-3"><BellRing size={18} className="text-orange" /><div className="flex-1 text-[13px]">Activează notificările sistemului pentru reminder-uri cât timp aplicația este deschisă.</div>
            <Btn size="sm" variant="primary" onClick={async () => { const r = await Notification.requestPermission(); update((d) => { d.settings.notifications = r === 'granted'; }); }}>Activează</Btn></div>
        </Card>
      )}
      <Segmented className="mb-3" value={tab} onChange={setTab} options={[{ value: 'all', label: `Toate (${alerts.length})` }, { value: 'danger', label: 'Importante' }]} />
      {!list.length && <Empty icon={<Bell size={20} />} title="Totul este în regulă" text="Nu ai notificări active." />}
      <div className="space-y-2">
        {list.map((a) => (
          <div key={a.id} className="flex items-start gap-3 rounded-2xl bg-card2 border border-line p-3">
            <span className="mt-1.5 size-2 rounded-full shrink-0" style={{ background: color[a.level] }} />
            <button className="flex-1 text-left" onClick={() => { onClose(); go(a.route); }}><div className="text-[14.5px] font-medium">{a.title}</div><div className="text-[12.5px] text-mute">{a.body}</div></button>
            <button className="text-mute p-1" aria-label="Ignoră" onClick={() => update((d) => { d.dismissed.push(a.id); })}><X size={15} /></button>
          </div>
        ))}
      </div>
      {s.dismissed.length > 0 && <Btn variant="ghost" size="sm" className="mt-3" onClick={() => update((d) => { d.dismissed = []; })}>Restaurează notificările ignorate ({s.dismissed.length})</Btn>}
    </Sheet>
  );
}
