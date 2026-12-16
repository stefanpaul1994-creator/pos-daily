import { Wallet, Car, Users, Home, Flower2, HeartPulse, Target, Timer, EyeOff, Eye, Shuffle, FolderKanban, Images } from 'lucide-react';
import { useState } from 'react';
import { useStore } from '../lib/store';
import { carExpiries, countdownDate, financeStats, homeDue, garbageToday, allBiz } from '../lib/insights';
import { ageText, daysUntil, diffDays, fmtDate, today, zile, relDay } from '../lib/date';
import { pct, sum } from '../lib/format';
import { Head, type WP } from './core';
import { Ring, Money, Bar, DaysBadge, MultiRing, Img, AnimNum, cx } from '../components/ui';

const big = (s: string) => s === 'L' || s === 'XL';

export function FinanceW({ size, accent }: WP) {
  const { s, update } = useStore();
  const f = financeStats(s);
  return (
    <div>
      <Head icon={<Wallet size={15} />} title="Finanțe" accent={accent} right={
        <button onClick={(e) => { e.stopPropagation(); update((d) => { d.settings.privacy = !d.settings.privacy; }); }} className="text-mute" aria-label="Confidențialitate">{s.settings.privacy ? <EyeOff size={16} /> : <Eye size={16} />}</button>} />
      <div className="text-[11px] text-mute uppercase tracking-wider">Sold disponibil</div>
      <Money value={s.balance} className="text-[28px] font-semibold block leading-tight" />
      {size !== 'S' && (
        <div className="grid grid-cols-2 gap-3 mt-3">
          <div><div className="text-[11px] text-mute">Buget zilnic</div><Money value={f.daily} className="text-[16px] font-semibold" /></div>
          <div><div className="text-[11px] text-mute">Cheltuit luna asta</div><Money value={f.expense} className="text-[16px] font-semibold" /></div>
        </div>
      )}
      {f.hasBudget && <Bar value={pct(f.expense, f.budget)} color={f.expense > f.budget ? '#FF453A' : accent} className="mt-3" />}
      {big(size) && (
        <div className="mt-3 space-y-1.5">
          {f.salaryIn != null && <div className="text-[13px] flex justify-between"><span className="text-mute">Zile până la salariu</span><span className="num">{f.salaryIn}</span></div>}
          {f.billsDue.slice(0, 3).map((b) => <div key={b.id} className="text-[13px] flex justify-between items-center gap-2"><span className="truncate">{b.name}</span><DaysBadge days={daysUntil(b.due)} /></div>)}
        </div>
      )}
    </div>
  );
}

export function GarageW({ size, accent }: WP) {
  const { s } = useStore();
  const ex = carExpiries(s.cars).slice(0, size === 'S' ? 1 : big(size) ? 6 : 3);
  return (
    <div>
      <Head icon={<Car size={15} />} title="My Garage" accent={accent} />
      {!s.cars.length ? <div className="text-sm text-mute">Nicio mașină înregistrată.</div> : !ex.length ? <div className="text-sm text-mute">Completează datele de expirare.</div> : (
        <div className="space-y-2">
          {ex.map((e) => (
            <div key={e.id} className="flex items-center gap-2">
              <div className="flex-1 min-w-0"><div className="text-[14px] font-medium truncate">{e.title}</div>{size !== 'S' && <div className="text-[11px] text-mute truncate">{e.sub}</div>}</div>
              <DaysBadge days={e.days} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function FamilyW({ size, accent }: WP) {
  const { s } = useStore();
  const lucas = s.family.find((m) => m.birth && /fiu|fiic|copil/i.test(m.role)) || s.family.find((m) => m.birth && /lucas/i.test(m.name));
  const vac = s.vacations.filter((v) => v.end >= today()).sort((a, b) => a.start.localeCompare(b.start))[0];
  const [photo, setPhoto] = useState(() => s.photos[Math.floor(Math.random() * Math.max(1, s.photos.length))]);
  return (
    <div className="h-full flex flex-col">
      <Head icon={<Users size={15} />} title="Familie" accent={accent} right={s.photos.length > 1 && big(size) ? <button onClick={(e) => { e.stopPropagation(); setPhoto(s.photos[Math.floor(Math.random() * s.photos.length)]); }} className="text-mute"><Shuffle size={15} /></button> : undefined} />
      {big(size) && photo && <Img id={photo} className="w-full h-36 rounded-2xl mb-3" />}
      {lucas?.birth && (
        <div>
          <div className="text-[11px] text-mute uppercase tracking-wider">{lucas.name}</div>
          <div className={cx('font-semibold', size === 'S' ? 'text-[15px]' : 'text-[18px]')}>{ageText(lucas.birth)}</div>
          {size !== 'S' && <div className="text-[12px] mt-1" style={{ color: accent }}><AnimNum value={diffDays(lucas.birth, today())} /> zile de când ești tată</div>}
        </div>
      )}
      {size !== 'S' && vac && <div className="mt-2 text-[13px] text-mute">{vac.title}: {daysUntil(vac.start) > 0 ? `în ${zile(daysUntil(vac.start))}` : 'în desfășurare'}</div>}
      {big(size) && s.shopping.filter((x) => !x.done).length > 0 && <div className="mt-1 text-[13px] text-mute">Cumpărături: {s.shopping.filter((x) => !x.done).length} produse</div>}
    </div>
  );
}

export function HomeW({ size, accent }: WP) {
  const { s } = useStore();
  const g = garbageToday(s); const gt = garbageToday(s, new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const bills = s.bills.filter((b) => !b.paid).slice(0, 3);
  const due = homeDue(s).filter((x) => x.days <= 30).slice(0, 2);
  return (
    <div>
      <Head icon={<Home size={15} />} title="Casă" accent={accent} />
      <div className="text-[11px] text-mute uppercase tracking-wider">Gunoi</div>
      <div className="text-[15px] font-medium">{g.length ? `Azi: ${g.map((x) => x.type).join(', ')}` : gt.length ? `Mâine: ${gt.map((x) => x.type).join(', ')}` : 'Nicio colectare azi/mâine'}</div>
      {size !== 'S' && (
        <div className="mt-2 space-y-1.5">
          {bills.map((b) => <div key={b.id} className="flex justify-between items-center text-[13px]"><span>{b.name}</span><DaysBadge days={daysUntil(b.due)} /></div>)}
          {due.map((d) => <div key={d.id} className="flex justify-between items-center text-[13px]"><span className="truncate">{d.title}</span><DaysBadge days={d.days} /></div>)}
        </div>
      )}
    </div>
  );
}

export function BusinessW({ size, accent }: WP) {
  const { s } = useStore();
  const up = allBiz(s).filter((b) => b.status !== 'anulat' && b.date >= today()).sort((a, b) => a.date.localeCompare(b.date));
  const n = up[0]; const y = today().slice(0, 4);
  const yearInc = sum(s.biz.filter((b) => b.date.startsWith(y) && b.status !== 'anulat'), (b) => (b.paid || 0) + (b.advancePaid || 0)) + sum(s.bizTx.filter((t) => t.type === 'income' && t.date.startsWith(y)), (t) => t.amount);
  return (
    <div>
      <Head icon={<Flower2 size={15} />} title="Grădina" accent={accent} />
      {n ? (
        <>
          <div className="text-[11px] text-mute uppercase tracking-wider">Următorul eveniment</div>
          <div className="text-[16px] font-semibold truncate">{n.title}</div>
          <div className="text-[13px] num" style={{ color: accent }}>{relDay(n.date)} · {daysUntil(n.date)} zile{n.guests ? ` · ${n.guests} inv.` : ''}</div>
        </>
      ) : <div className="text-sm text-mute">Niciun eveniment viitor.</div>}
      {size !== 'S' && s.settings.bizTarget ? (
        <div className="mt-3"><div className="flex justify-between text-[12px] text-mute mb-1"><span>Obiectiv {y}</span><span className="num">{Math.round(pct(yearInc, s.settings.bizTarget))}%</span></div><Bar value={pct(yearInc, s.settings.bizTarget)} color={accent} /></div>
      ) : null}
      {big(size) && up.slice(1, 4).map((b) => <div key={b.id} className="text-[13px] flex justify-between mt-1.5"><span className="truncate">{b.title}</span><span className="num text-mute">{fmtDate(b.date)}</span></div>)}
    </div>
  );
}

export function HealthW({ size, accent }: WP) {
  const { s } = useStore();
  const h = s.health.find((x) => x.date === today()) || { date: today() };
  const g = s.settings.healthGoals;
  const rings = [
    { value: pct(h.steps || 0, g.steps), color: '#FF375F', label: 'Pași', v: h.steps || 0 },
    { value: pct(h.activity || 0, g.activity), color: '#30D158', label: 'Activitate', v: `${h.activity || 0} min` },
    { value: pct(h.water || 0, g.water), color: '#0A84FF', label: 'Apă', v: `${((h.water || 0) / 1000).toFixed(1)} l` },
  ];
  return (
    <div>
      <Head icon={<HeartPulse size={15} />} title="Sănătate" accent={accent} />
      <div className="flex items-center gap-4">
        <MultiRing rings={rings} size={size === 'S' ? 76 : 96} stroke={size === 'S' ? 8 : 10} />
        {size !== 'S' && (
          <div className="space-y-1 text-[13px]">
            {rings.map((r) => <div key={r.label} className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: r.color }} /><span className="text-mute w-16">{r.label}</span><span className="num">{r.v}</span></div>)}
            <div className="flex items-center gap-2"><span className="size-2 rounded-full bg-violet" /><span className="text-mute w-16">Somn</span><span className="num">{h.sleep ? `${h.sleep} h` : '—'}</span></div>
          </div>
        )}
      </div>
    </div>
  );
}

export function GoalsW({ size, accent }: WP) {
  const { s } = useStore();
  const goals = [...s.goals].sort((a, b) => a.priority - b.priority).slice(0, size === 'S' ? 1 : big(size) ? 5 : 2);
  return (
    <div>
      <Head icon={<Target size={15} />} title="Obiective" accent={accent} />
      {!goals.length && <div className="text-sm text-mute">Niciun obiectiv.</div>}
      <div className={cx(size === 'S' ? '' : 'space-y-2.5')}>
        {goals.map((g) => {
          const p = pct(g.current, g.target);
          return size === 'S' ? (
            <div key={g.id} className="flex items-center gap-3"><Ring value={p} size={60} color={accent}><span className="num text-[13px]">{Math.round(p)}%</span></Ring><div className="text-[13px] font-medium line-clamp-2">{g.title}</div></div>
          ) : (
            <div key={g.id}><div className="flex justify-between text-[13.5px] mb-1"><span className="truncate">{g.title}</span><span className="num text-mute">{Math.round(p)}%</span></div><Bar value={p} color={accent} /></div>
          );
        })}
      </div>
    </div>
  );
}

export function CountdownW({ size, accent }: WP) {
  const { s } = useStore();
  const items = s.countdowns.map((c) => ({ c, date: countdownDate(c, s) })).filter((x) => x.date).sort((a, b) => a.date!.localeCompare(b.date!));
  const first = items[0];
  return (
    <div className="h-full relative">
      {first?.c.imageId && <Img id={first.c.imageId} className="absolute -inset-4 opacity-30" />}
      <div className="relative">
        <Head icon={<Timer size={15} />} title="Countdown" accent={accent} />
        {!first && <div className="text-sm text-mute">Nicio numărătoare.</div>}
        {first && (
          <div>
            <div className="num text-[34px] font-semibold leading-none" style={{ color: accent }}><AnimNum value={daysUntil(first.date!)} /><span className="text-[14px] text-mute ml-1">zile</span></div>
            <div className="text-[14px] mt-1 truncate">{first.c.title}</div>
          </div>
        )}
        {size !== 'S' && items.slice(1, big(size) ? 7 : 3).map((x) => (
          <div key={x.c.id} className="flex justify-between text-[13px] mt-1.5"><span className="truncate">{x.c.title}</span><span className="num text-mute">{daysUntil(x.date!)} z</span></div>
        ))}
      </div>
    </div>
  );
}

export function ProjectsW({ size, accent }: WP) {
  const { s } = useStore();
  const ps = s.projectsP.filter((p) => p.status !== 'arhivat').slice(0, size === 'S' ? 2 : big(size) ? 6 : 3);
  return (
    <div>
      <Head icon={<FolderKanban size={15} />} title="Projects" accent={accent} />
      {!ps.length && <div className="text-sm text-mute">Niciun proiect.</div>}
      <div className="space-y-2">
        {ps.map((p) => {
          const done = p.milestones.filter((m) => m.done).length; const v = p.milestones.length ? pct(done, p.milestones.length) : p.progress || 0;
          return <div key={p.id}><div className="flex justify-between text-[13.5px] mb-1"><span className="truncate font-medium">{p.name}</span><span className="num text-mute">{Math.round(v)}%</span></div>{size !== 'S' && <Bar value={v} color={p.color || accent} />}</div>;
        })}
      </div>
    </div>
  );
}

export function MemoriesW({ size, accent }: WP) {
  const { s } = useStore();
  const t = today().slice(5);
  const onThisDay = s.memories.filter((m) => m.date.slice(5) === t && m.date < today());
  const pool = onThisDay.length ? onThisDay : s.memories;
  const [i, setI] = useState(() => Math.floor(Math.random() * Math.max(1, pool.length)));
  const m = pool[i % Math.max(1, pool.length)];
  return (
    <div className="h-full flex flex-col">
      <Head icon={<Images size={15} />} title={onThisDay.length ? 'În această zi' : 'Memories'} accent={accent}
        right={pool.length > 1 ? <button onClick={(e) => { e.stopPropagation(); setI((x) => x + 1 + Math.floor(Math.random() * (pool.length - 1))); }} className="text-mute"><Shuffle size={15} /></button> : undefined} />
      {!m ? <div className="text-sm text-mute">Adaugă primele amintiri.</div> : (
        <div className="flex-1 flex flex-col">
          {m.photoId && <Img id={m.photoId} className={cx('w-full rounded-2xl', size === 'S' ? 'h-16' : big(size) ? 'h-48' : 'h-24')} />}
          <div className="text-[13.5px] font-medium mt-2 truncate">{m.title}</div>
          <div className="text-[11.5px] text-mute">{fmtDate(m.date, { year: true })}{onThisDay.length ? (() => { const y = Number(today().slice(0, 4)) - Number(m.date.slice(0, 4)); return ` · acum ${y} ${y === 1 ? 'an' : 'ani'}`; })() : ''}</div>
        </div>
      )}
    </div>
  );
}

