import { useRef, useState } from 'react';
import { celebrate } from '../lib/fx';
import { FamilyTop } from '../components/Overviews';
import { motion } from 'framer-motion';
import { Plus, Shuffle, Heart, Plane, ShoppingCart, Check, Trash2, Cake, Baby, ImagePlus, Users } from 'lucide-react';
import { useStore } from '../lib/store';
import { ageText, daysUntil, diffDays, expandEvents, fmtDate, nextAnniversary, today, addDays, zile, exactAge } from '../lib/date';
import { saveImage, uid, media } from '../lib/db';
import { go } from '../lib/router';
import { PageHeader, Card, IconBtn, Btn, FormSheet, Section, Row, Empty, Img, AnimNum, Pill, cx, useToast } from '../components/ui';
import { useQuick, EVENT_COLORS } from '../components/QuickAdd';
import type { Member, Vacation } from '../lib/types';

export default function Family() {
  const { s, update } = useStore();
  const q = useQuick(); const toast = useToast();
  const [sheet, setSheet] = useState<null | { k: 'member' | 'vac' | 'anniv'; item?: any }>(null);
  const close = () => setSheet(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [rand, setRand] = useState<string | undefined>(() => s.photos[Math.floor(Math.random() * s.photos.length)]);
  const lucas = s.family.find((m) => m.birth && /fiu|fiic|copil/i.test(m.role)) || s.family.find((m) => m.birth && /lucas/i.test(m.name));
  const father = lucas?.birth ? diffDays(lucas.birth, today()) : null;
  const events = expandEvents(s.events.filter((e) => e.cat === 'family'), today(), addDays(today(), 30));
  const vacs = [...s.vacations].sort((a, b) => a.start.localeCompare(b.start));
  const birthdays = s.family.filter((m) => m.birth).map((m) => ({ m, next: nextAnniversary(m.birth!) })).sort((a, b) => a.next.localeCompare(b.next));
  const shop = s.shopping;

  return (
    <div>
      <PageHeader bare title="Family" subtitle={s.family.map((m) => m.name).join(' · ')} backTo="more" actions={<IconBtn label="Membru nou" active onClick={() => setSheet({ k: 'member' })}><Plus size={18} /></IconBtn>} />
      <FamilyTop />

      <div className="grid lg:grid-cols-3 gap-3 mb-6">
        {lucas?.birth && (
          <Card className="lg:col-span-2">
            <div className="flex items-center gap-4">
              <div className="size-20 rounded-full overflow-hidden bg-card2 grid place-items-center shrink-0 border-2 border-green">{lucas.photoId ? <Img id={lucas.photoId} className="size-full" /> : <Baby size={30} className="text-green" />}</div>
              <div className="flex-1">
                <div className="text-[12px] text-mute uppercase tracking-wider">{lucas.name}</div>
                <div className="text-[24px] font-semibold leading-tight">{ageText(lucas.birth)}</div>
                <div className="text-[13px] text-mute">Născut pe {fmtDate(lucas.birth, { year: true })} · <span className="num">{exactAge(lucas.birth).totalDays}</span> zile de viață</div>
              </div>
            </div>
            <div className="mt-4 rounded-2xl bg-green/10 border border-green/20 p-4 flex items-center gap-3">
              <Heart size={20} className="text-green" />
              <div><div className="num text-[26px] font-semibold text-green leading-none"><AnimNum value={father || 0} /></div><div className="text-[13px] text-mute">zile de când {s.settings.userName} este tată</div></div>
            </div>
          </Card>
        )}
        <Card className="!p-0 min-h-[200px] relative">
          {rand ? <Img id={rand} className="absolute inset-0 size-full" /> : <div className="absolute inset-0 grid place-items-center text-mute"><div className="text-center"><ImagePlus size={28} className="mx-auto mb-2" /><div className="text-[13px]">Încarcă fotografii de familie</div></div></div>}
          <div className="absolute inset-x-3 bottom-3 flex gap-2">
            <Btn size="sm" className="glass flex-1" icon={<Shuffle size={14} />} disabled={s.photos.length < 1} onClick={() => setRand(s.photos[Math.floor(Math.random() * s.photos.length)])}>Aleatoriu</Btn>
            <Btn size="sm" className="glass" icon={<Plus size={14} />} onClick={() => fileRef.current?.click()}>Foto</Btn>
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={async (e) => {
            const files = [...(e.target.files || [])]; const ids: string[] = [];
            for (const f of files) ids.push(await saveImage(f));
            update((d) => { d.photos.push(...ids); }); setRand(ids[0]); toast(`${ids.length} fotografii adăugate`); e.target.value = '';
          }} />
        </Card>
      </div>

      {s.photos.length > 0 && (
        <Section title={`Album · ${s.photos.length} fotografii`} action={<Btn size="sm" variant="ghost" onClick={() => go('memories')}>Memories →</Btn>}>
          <div className="grid grid-cols-4 md:grid-cols-8 gap-1.5">
            {s.photos.slice(-16).reverse().map((p) => (
              <button key={p} onClick={() => setRand(p)} onContextMenu={(e) => { e.preventDefault(); if (confirm('Ștergi fotografia?')) { update((d) => { d.photos = d.photos.filter((x) => x !== p); }); media.del(p); } }} className="aspect-square rounded-xl overflow-hidden"><Img id={p} className="size-full" /></button>
            ))}
          </div>
          <div className="text-[11px] text-mute mt-1.5 px-1">Apăsare lungă pe o fotografie pentru ștergere.</div>
        </Section>
      )}

      <div className="grid lg:grid-cols-2 gap-x-4">
        <Section title={<span className="flex items-center gap-1.5"><Users size={13} />Membri</span>}>
          <div className="space-y-2">{s.family.map((m) => (
            <Row key={m.id} onClick={() => setSheet({ k: 'member', item: m })}>
              <div className="size-10 rounded-full overflow-hidden bg-card2 grid place-items-center font-semibold">{m.photoId ? <Img id={m.photoId} className="size-full" /> : m.name[0]}</div>
              <div className="flex-1"><div className="font-medium">{m.name}</div><div className="text-[12px] text-mute">{m.role}{m.birth ? ` · ${fmtDate(m.birth, { year: true })}` : ''}</div></div>
            </Row>
          ))}</div>
        </Section>

        <Section title={<span className="flex items-center gap-1.5"><Cake size={13} />Zile de naștere & aniversări</span>} action={<Btn size="sm" variant="ghost" onClick={() => setSheet({ k: 'anniv' })}>Aniversare căsătorie</Btn>}>
          <div className="space-y-2">
            {s.settings.anniversary && <Row><Heart size={16} className="text-red" /><div className="flex-1"><div className="font-medium">Aniversarea căsătoriei</div><div className="text-[12px] text-mute">{fmtDate(nextAnniversary(s.settings.anniversary), { year: true })} · {new Date().getFullYear() - Number(s.settings.anniversary.slice(0, 4)) + (nextAnniversary(s.settings.anniversary).slice(0, 4) > today().slice(0, 4) ? 1 : 0)} ani</div></div><Pill className="num">{zile(daysUntil(nextAnniversary(s.settings.anniversary)))}</Pill></Row>}
            {birthdays.map(({ m, next }) => <Row key={m.id}><Cake size={16} className="text-orange" /><div className="flex-1"><div className="font-medium">{m.name}</div><div className="text-[12px] text-mute">{fmtDate(next, { year: true })} · împlinește {Number(next.slice(0, 4)) - Number(m.birth!.slice(0, 4))} {Number(next.slice(0, 4)) - Number(m.birth!.slice(0, 4)) === 1 ? 'an' : 'ani'}</div></div><Pill className="num">{daysUntil(next) === 0 ? 'azi!' : zile(daysUntil(next))}</Pill></Row>)}
            {!birthdays.length && !s.settings.anniversary && <div className="text-[13px] text-mute px-1">Adaugă datele de naștere ale membrilor.</div>}
          </div>
        </Section>

        <Section title={<span className="flex items-center gap-1.5"><Plane size={13} />Concedii planificate</span>} action={<Btn size="sm" icon={<Plus size={14} />} onClick={() => setSheet({ k: 'vac' })}>Concediu</Btn>}>
          <div className="space-y-2">{vacs.map((v) => {
            const d = daysUntil(v.start); const past = v.end < today();
            return (
              <Row key={v.id} onClick={() => setSheet({ k: 'vac', item: v })} className={cx(past && 'opacity-50')}>
                <div className="flex-1"><div className="font-medium">{v.title}</div><div className="text-[12px] text-mute">{fmtDate(v.start)} – {fmtDate(v.end, { year: true })}{v.place ? ` · ${v.place}` : ''}</div></div>
                {!past && <div className="text-right"><div className="num text-[20px] font-semibold text-[var(--accent)]">{d > 0 ? d : '✓'}</div><div className="text-[10px] text-mute">{d > 0 ? 'zile' : 'acum'}</div></div>}
              </Row>
            );
          })}{!vacs.length && <div className="text-[13px] text-mute px-1">Niciun concediu planificat.</div>}</div>
        </Section>

        <Section title="Activități în familie (30 de zile)" action={<Btn size="sm" icon={<Plus size={14} />} onClick={() => q('event', { cat: 'family' })}>Eveniment</Btn>}>
          <div className="space-y-2">{events.map((e) => <Row key={e.id + e.occ} onClick={() => go('calendar')}><div className="w-1 self-stretch rounded-full" style={{ background: EVENT_COLORS.family }} /><div className="flex-1"><div className="font-medium">{e.title}</div><div className="text-[12px] text-mute">{fmtDate(e.occ, { weekday: true })}{e.start ? ` · ${e.start}` : ''}</div></div>{e.important && <Pill color="#FF6B00">important</Pill>}</Row>)}
            {!events.length && <div className="text-[13px] text-mute px-1">Nicio activitate de familie programată.</div>}</div>
        </Section>
      </div>

      <Section title={<span className="flex items-center gap-1.5"><ShoppingCart size={13} />Listă comună de cumpărături · {shop.filter((x) => !x.done).length}</span>} action={<div className="flex gap-2">
        {shop.some((x) => x.done) && <Btn size="sm" variant="ghost" onClick={() => update((d) => { d.shopping = d.shopping.filter((x) => !x.done); })}>Șterge bifate</Btn>}
        <Btn size="sm" icon={<Plus size={14} />} onClick={() => q('shopping')}>Produs</Btn></div>}>
        <div className="grid md:grid-cols-2 gap-1.5">
          {[...shop].sort((a, b) => Number(a.done) - Number(b.done)).map((x) => (
            <motion.div layout key={x.id} className="flex items-center gap-3 rounded-2xl bg-card2/60 border border-line px-3.5 py-2.5">
              <motion.button whileTap={{ scale: 0.8 }} onClick={() => { if (!x.done) celebrate(); update((d) => { const y = d.shopping.find((z) => z.id === x.id)!; y.done = !y.done; }); }} className={cx('size-6 rounded-full border-2 grid place-items-center', x.done ? 'bg-green border-green text-black' : 'border-white/25')}>{x.done && <Check size={13} />}</motion.button>
              <div className={cx('flex-1', x.done && 'line-through text-mute')}>{x.title}{x.qty && <span className="text-mute text-[13px]"> · {x.qty}</span>}{x.store && <span className="text-mute text-[12px]"> · {x.store}</span>}</div>
              <button onClick={() => update((d) => { d.shopping = d.shopping.filter((z) => z.id !== x.id); })} className="text-mute"><Trash2 size={15} /></button>
            </motion.div>
          ))}
        </div>
        {!shop.length && <Empty title="Lista este goală" />}
      </Section>

      <FormSheet open={sheet?.k === 'member'} onClose={close} title={sheet?.item ? `Editează ${sheet.item.name}` : 'Membru nou'}
        fields={[{ k: 'photoId', label: 'Fotografie', type: 'image' }, { k: 'name', label: 'Nume', type: 'text', required: true }, { k: 'role', label: 'Rol', type: 'text', placeholder: 'ex. Fiu, Mamă' }, { k: 'birth', label: 'Data nașterii', type: 'date' }]}
        initial={sheet?.item || {}}
        onDelete={sheet?.item ? () => update((d) => { d.family = d.family.filter((x) => x.id !== sheet.item.id); }) : undefined}
        onSave={(v: any) => update((d) => { if (sheet?.item) Object.assign(d.family.find((x) => x.id === sheet.item.id)!, v); else d.family.push({ ...(v as Member), id: uid(), role: v.role || '' }); })} />
      <FormSheet open={sheet?.k === 'vac'} onClose={close} title={sheet?.item ? 'Editează concediul' : 'Concediu nou'}
        fields={[{ k: 'title', label: 'Denumire', type: 'text', required: true }, { k: 'place', label: 'Destinație', type: 'text' }, { k: 'start', label: 'Început', type: 'date', required: true }, { k: 'end', label: 'Sfârșit', type: 'date', required: true }, { k: 'budget', label: 'Buget (lei)', type: 'number' }]}
        initial={sheet?.item || {}}
        onDelete={sheet?.item ? () => update((d) => { d.vacations = d.vacations.filter((x) => x.id !== sheet.item.id); }) : undefined}
        onSave={(v: any) => update((d) => { if (sheet?.item) Object.assign(d.vacations.find((x) => x.id === sheet.item.id)!, v); else d.vacations.push({ ...(v as Vacation), id: uid() }); })} />
      <FormSheet open={sheet?.k === 'anniv'} onClose={close} title="Aniversarea căsătoriei" fields={[{ k: 'anniversary', label: 'Data căsătoriei', type: 'date' }]} initial={{ anniversary: s.settings.anniversary }}
        onSave={(v: any) => update((d) => { d.settings.anniversary = v.anniversary || undefined; })} />
    </div>
  );
}
