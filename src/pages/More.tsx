import { useState } from 'react';
import { motion } from 'framer-motion';
import { Star, Eye, EyeOff, ArrowUp, Check, Pencil, Search, ChevronDown } from 'lucide-react';
import { CloudSun, Car, ListChecks, Users, Home, Flower2, HeartPulse, Target, Timer, StickyNote, Bot, Settings, Navigation, AudioLines, Lock, Images, FolderKanban, Watch, Smartphone, Blocks, HeartHandshake, Orbit } from 'lucide-react';
import { COLS, COL_GROUPS } from '../modules/defs';
import { TOOLS } from './Tools';
import { HTOOLS } from './HealthTools';
import { rows as getRows } from '../lib/col';
import { go } from '../lib/router';
import { useStore } from '../lib/store';
import { PageHeader, Pill, IconBtn, cx, inputCls } from '../components/ui';
import { Logo } from '../components/Logo';
import { DTitle } from '../components/ds';

export const MODULES = [
  { k: 'tasks', label: 'Task Manager', icon: ListChecks, color: '#0A84FF' },
  { k: 'weather', label: 'Meteo', icon: CloudSun, color: '#FFD60A' },
  { k: 'traffic', label: 'Trafic & deplasări', icon: Navigation, color: '#64D2FF' },
  { k: 'garage', label: 'My Garage', icon: Car, color: '#8E8E93' },
  { k: 'family', label: 'Family', icon: Users, color: '#30D158' },
  { k: 'fam', label: 'Family Hub (E•OS)', icon: HeartHandshake, color: '#D9A38F' },
  { k: 'memories', label: 'P•OS Memories', icon: Images, color: '#FF375F' },
  { k: 'home', label: 'Home Manager', icon: Home, color: '#FFD60A' },
  { k: 'business', label: 'Grădina cu Trandafiri', icon: Flower2, color: '#FF6B00' },
  { k: 'health', label: 'Health', icon: HeartPulse, color: '#FF375F' },
  { k: 'goals', label: 'Obiective', icon: Target, color: '#30D158' },
  { k: 'projects', label: 'P•OS Projects', icon: FolderKanban, color: '#BF5AF2' },
  { k: 'futureos', label: 'FutureOS', icon: Orbit, color: '#AA8BFF' },
  { k: 'countdown', label: 'Countdown', icon: Timer, color: '#FF6B00' },
  { k: 'notes', label: 'Notițe', icon: StickyNote, color: '#FFD60A' },
  { k: 'briefing', label: 'P•OS Briefing', icon: AudioLines, color: '#FF6B00' },
  { k: 'vault', label: 'P•OS Vault', icon: Lock, color: '#30D158' },
  { k: 'assistant', label: 'Asistent P•AI', icon: Bot, color: '#BF5AF2' },
  { k: 'native/watch', label: 'P•OS Watch', icon: Watch, color: '#8E8E93', badge: 'nativ' },
  { k: 'native/island', label: 'P•OS Island', icon: Smartphone, color: '#8E8E93', badge: 'nativ' },
  { k: 'm', label: 'Extensii P•OS', icon: Blocks, color: '#FF6B00', badge: String(COLS.length) },
  { k: 'settings', label: 'Setări', icon: Settings, color: '#8E8E93' },
];

function modSub(s: ReturnType<typeof useStore>['s'], k: string): string {
  const t = new Date().toISOString().slice(0, 10);
  const open = s.tasks.filter((x) => !x.done && !x.archived).length;
  switch (k) {
    case 'tasks': return open ? `${open} rămase` : 'Nimic restant';
    case 'weather': return [s.settings.city.name, ...s.locations.filter((l) => l.name !== s.settings.city.name).map((l) => l.name)].slice(0, 2).join(' · ');
    case 'traffic': return `${s.places.length} locuri salvate`;
    case 'garage': return s.cars[0] ? [s.cars[0].name || s.cars[0].make, s.cars[0].km ? `${s.cars[0].km.toLocaleString('ro-RO')} km` : ''].filter(Boolean).join(' · ') : 'Adaugă o mașină';
    case 'family': return s.family.map((m) => m.name).join(', ');
    case 'fam': return s.settings.ext?.fam ? `Spațiu comun · ${s.settings.ext.fam.name}` : 'Invită-o pe Elena · liste și calendar comun';
    case 'home': { const u = s.bills.filter((b) => !b.paid).length; return u ? `${u} facturi neplătite` : 'Utilități la zi'; }
    case 'business': { const n = [...s.biz, ...(s.bizRemote || [])].filter((b) => b.date >= t && b.status !== 'anulat').length; return n ? `${n} evenimente viitoare` : 'Inventar și evenimente'; }
    case 'goals': return s.goals.length ? `${s.goals.length} obiective` : 'Progres anual';
    case 'projects': { const n = s.projectsP.filter((p) => p.status === 'activ').length; return n ? `${n} în lucru` : 'Niciun proiect activ'; }
    case 'notes': return `${s.notes.length} notițe`;
    case 'memories': return `${s.memories.length} amintiri`;
    case 'futureos': return s.settings.ext?.futureos ? `Universul ${s.settings.ext.futureos.universe?.name}` : 'Universuri paralele, plan pe 30 de ani';
    case 'countdown': return `${s.countdowns.length} numărători`;
    case 'health': return 'Pași, somn, apă, greutate';
    case 'vault': return 'Documente criptate';
    case 'settings': return 'Aspect și acces';
    case 'm': return 'Module suplimentare';
    default: return '';
  }
}

type Item = { id: string; title: string; sub: string; icon: any; color: string; route: string; group: string; count?: number; badge?: string };

function allItems(s: ReturnType<typeof useStore>['s']): Item[] {
  return [
    ...MODULES.map((m) => ({ id: 'mod:' + m.k, title: m.label, sub: modSub(s, m.k), icon: m.icon, color: m.color, route: m.k, group: 'Module principale', badge: (m as any).badge })),
    ...TOOLS.map((t) => ({ id: 'x:' + t.k, title: t.title, sub: t.sub, icon: t.icon, color: t.color, route: `x/${t.k}`, group: 'Asistent & organizare zilnică' })),
    ...HTOOLS.map((t) => ({ id: 'h:' + t.k, title: t.title, sub: t.sub, icon: t.icon, color: t.color, route: `h/${t.k}`, group: 'Sănătate & alimentație' })),
    ...COLS.map((c) => ({ id: 'm:' + c.key, title: c.title, sub: c.sub, icon: c.icon, color: c.color, route: `m/${c.key}`, group: c.group, count: getRows(s, c.key).filter((r) => !c.done?.(r)).length })),
  ];
}

function BigTile({ it, edit, fav, hidden, onFav, onHide, onUp }: { it: Item; edit?: boolean; fav?: boolean; hidden?: boolean; onFav?: () => void; onHide?: () => void; onUp?: () => void }) {
  return (
    <div className={cx('relative', hidden && 'opacity-40')}>
      <motion.button whileTap={{ scale: 0.96 }} onClick={() => !edit && go(it.route)} whileHover={{ y: -3 }} className="group card w-full rounded-[22px] p-4 min-h-[108px] flex flex-col items-start text-left">
        <span className="size-10 -m-1 rounded-[13px] grid place-items-center bg-[#FF8A3D]/10 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 group-active:scale-90"><it.icon size={21} className="text-[#FF8A3D]" /></span>
        <div className="text-[15px] font-semibold leading-tight mt-auto pt-4 line-clamp-2">{it.title}</div>
        <div className="text-[12.5px] text-mute leading-snug truncate w-full">{it.sub || '\u00a0'}</div>
        {!edit && (it.badge || !!it.count) && <Pill className="absolute top-3 right-3">{it.badge || it.count}</Pill>}
      </motion.button>
      {edit && <EditBtns fav={fav} hidden={hidden} onFav={onFav} onHide={onHide} onUp={onUp} className="absolute top-2 right-2" />}
    </div>
  );
}

function EditBtns({ fav, hidden, onFav, onHide, onUp, className }: { fav?: boolean; hidden?: boolean; onFav?: () => void; onHide?: () => void; onUp?: () => void; className?: string }) {
  const b = 'size-8 rounded-full bg-black/50 border border-line grid place-items-center';
  return (
    <div className={cx('flex gap-1', className)}>
      {onUp && <button aria-label="Mută mai sus" className={b} onClick={onUp}><ArrowUp size={14} /></button>}
      {onFav && <button aria-label={fav ? 'Scoate din favorite' : 'Adaugă la favorite'} className={b} onClick={onFav}><Star size={14} className={fav ? 'text-[#FF8A3D] fill-[#FF8A3D]' : 'text-mute'} /></button>}
      {onHide && <button aria-label={hidden ? 'Afișează' : 'Ascunde'} className={b} onClick={onHide}>{hidden ? <EyeOff size={14} className="text-mute" /> : <Eye size={14} />}</button>}
    </div>
  );
}

export default function More() {
  const { s, update } = useStore();
  const ext = s.settings.ext || {};
  const fav: string[] = ext.moreFav || [];
  const hid: string[] = ext.moreHidden || [];
  const [edit, setEdit] = useState(false);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>(() => ({ 'Module principale': !(s.settings.ext?.moreFav || []).length }));
  const items = allItems(s);
  const byId = Object.fromEntries(items.map((i) => [i.id, i]));
  const setExt = (k: string, v: any) => update((d) => { d.settings.ext = { ...(d.settings.ext || {}), [k]: v }; });
  const toggleFav = (id: string) => setExt('moreFav', fav.includes(id) ? fav.filter((x) => x !== id) : [...fav, id]);
  const toggleHide = (id: string) => { setExt('moreHidden', hid.includes(id) ? hid.filter((x) => x !== id) : [...hid, id]); if (!hid.includes(id) && fav.includes(id)) setExt('moreFav', fav.filter((x) => x !== id)); };
  const up = (id: string) => { const i = fav.indexOf(id); if (i > 0) { const n = [...fav]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setExt('moreFav', n); } };
  const groups = [...new Set(items.map((i) => i.group))];
  const ql = q.trim().toLowerCase();
  const found = ql ? items.filter((i) => (i.title + ' ' + i.sub).toLowerCase().includes(ql)) : [];
  const favItems = fav.map((id) => byId[id]).filter(Boolean);

  return (
    <div>
      <PageHeader bare title="Toate modulele" backTo="daily" actions={
        <IconBtn label={edit ? 'Gata' : 'Personalizează'} active={edit} onClick={() => setEdit(!edit)}>{edit ? <Check size={17} /> : <Pencil size={16} />}</IconBtn>} />
      <DTitle eyebrow="P•OS / Bibliotecă" title="Toate modulele" />
      <div className="relative mb-4">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-mute" />
        <input className={cx(inputCls, 'pl-10')} placeholder={`Caută în ${items.length} module…`} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {ql ? (
        <div className="space-y-2">
          {found.length ? found.map((it) => <SmallRow key={it.id} it={it} hidden={hid.includes(it.id)} />) : <div className="text-[13.5px] text-mute px-1">Niciun modul găsit.</div>}
        </div>
      ) : <>
        {edit && <div className="text-[12.5px] text-mute mb-3 px-1">★ pune modulul la Favorite (sus). Ochiul îl ascunde din listă — rămâne găsibil prin căutare. Săgeata schimbă ordinea favoritelor.</div>}
        {favItems.length > 0 ? <>
          <div className="text-[13px] uppercase tracking-wide text-mute mb-2 px-1">Favorite</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 mb-5 stagger">
            {favItems.map((it, i) => <BigTile key={it.id} it={it} edit={edit} fav onFav={() => toggleFav(it.id)} onUp={i > 0 ? () => up(it.id) : undefined} />)}
          </div>
        </> : !edit && <button onClick={() => setEdit(true)} className="w-full card rounded-[20px] p-3.5 mb-5 text-left text-[13.5px] flex items-center gap-2"><Star size={16} className="text-[#FF8A3D]" />Alege-ți favoritele: atinge creionul din dreapta sus.</button>}

        {groups.map((g) => {
          const list = items.filter((i) => i.group === g && (edit || !hid.includes(i.id)) && (edit || !fav.includes(i.id)));
          if (!list.length) return null;
          const isOpen = !!open[g] || edit;
          const main = g === 'Module principale';
          return (
            <div key={g} className="mb-3">
              <button onClick={() => setOpen({ ...open, [g]: !open[g] })} className="w-full flex items-center justify-between py-2 px-1">
                <span className="text-[13px] uppercase tracking-wide text-mute">{g}</span>
                <span className="flex items-center gap-1.5 text-[12px] text-mute">{list.length}<ChevronDown size={16} className={cx('transition-transform', isOpen && 'rotate-180')} /></span>
              </button>
              {isOpen && (main
                ? <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 stagger">{list.map((it) => <BigTile key={it.id} it={it} edit={edit} fav={fav.includes(it.id)} hidden={hid.includes(it.id)} onFav={() => toggleFav(it.id)} onHide={() => toggleHide(it.id)} />)}</div>
                : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 stagger">{list.map((it) => <SmallRow key={it.id} it={it} edit={edit} fav={fav.includes(it.id)} hidden={hid.includes(it.id)} onFav={() => toggleFav(it.id)} onHide={() => toggleHide(it.id)} />)}</div>)}
            </div>
          );
        })}
        {!edit && hid.length > 0 && <button className="text-[12.5px] text-mute px-1 mt-1" onClick={() => setEdit(true)}>{hid.length} {hid.length === 1 ? 'modul ascuns' : 'module ascunse'} — atinge pentru a le vedea</button>}
      </>}

      <div className="mt-10 flex flex-col items-center gap-2 text-center opacity-80">
        <Logo size={22} sub />
        <div className="text-[11px] text-mute">v1.0 · date stocate local{s.settings.lastSync ? ` · ultima sincronizare ${new Date(s.settings.lastSync).toLocaleString('ro-RO', { timeZone: 'Europe/Bucharest' })}` : ' · sincronizare neconfigurată'}</div>
      </div>
    </div>
  );
}

function SmallRow({ it, edit, fav, hidden, onFav, onHide }: { it: Item; edit?: boolean; fav?: boolean; hidden?: boolean; onFav?: () => void; onHide?: () => void }) {
  return (
    <div className={cx('card rounded-[20px] p-3 flex items-center gap-3', hidden && 'opacity-40')}>
      <button onClick={() => !edit && go(it.route)} className="group flex items-center gap-3 min-w-0 flex-1 text-left active:scale-[0.98] transition-transform">
        <div className="size-11 shrink-0 rounded-[14px] grid place-items-center transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 group-active:scale-90" style={{ background: it.color + '1F', color: it.color }}><it.icon size={20} /></div>
        <div className="min-w-0"><div className="text-[14.5px] font-semibold truncate">{it.title}</div><div className="text-[12px] text-mute line-clamp-1 leading-snug">{it.sub}</div></div>
      </button>
      {edit ? <EditBtns fav={fav} hidden={hidden} onFav={onFav} onHide={onHide} /> : !!it.count && <Pill>{it.count}</Pill>}
    </div>
  );
}
