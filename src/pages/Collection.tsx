import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Search, Download, QrCode, Pencil, Copy, Printer, Undo2, ChevronDown } from 'lucide-react';
import { useStore } from '../lib/store';
import { go } from '../lib/router';
import { Btn, Card, Empty, FormSheet, Img, PageHeader, Pill, Sheet, cx, inputCls, useToast, type FieldDef } from '../components/ui';
import { COLS, COL_GROUPS, COL_MAP, lines, type Ctx, type ColDef } from '../modules/defs';
import { rows as getRows } from '../lib/col';
import { uid } from '../lib/db';
import { download, toCSV } from '../lib/format';
import type { Rec } from '../lib/types';

export default function Collection({ sub = [] }: { sub?: string[] }) {
  const def = COL_MAP[sub[0]];
  if (!def) return <Hub />;
  return <List key={def.key} def={def} focus={sub[1]} />;
}

function Hub() {
  const { s } = useStore();
  return (
    <div>
      <PageHeader title="Extensii P•OS" subtitle="Module de organizare — toate datele rămân pe dispozitiv" backTo="more" />
      {COL_GROUPS.map((g) => (
        <div key={g} className="mb-6">
          <div className="text-[13px] uppercase tracking-wide text-mute mb-2 px-1">{g}</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 stagger">
            {COLS.filter((c) => c.group === g).map((c) => (
              <ColTile key={c.key} c={c} count={getRows(s, c.key).filter((r) => !c.done?.(r)).length} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ColTile({ c, count }: { c: ColDef; count?: number }) {
  return (
    <motion.button whileTap={{ scale: 0.98 }} onClick={() => go(`m/${c.key}`)} className="card rounded-[20px] p-3 flex items-center gap-3 text-left">
      <div className="size-11 shrink-0 rounded-[14px] grid place-items-center" style={{ background: c.color + '1F', color: c.color }}><c.icon size={20} /></div>
      <div className="min-w-0 flex-1">
        <div className="text-[14.5px] font-semibold truncate">{c.title}</div>
        <div className="text-[12px] text-mute line-clamp-2 leading-snug">{c.sub}</div>
      </div>
      {!!count && <Pill>{count}</Pill>}
    </motion.button>
  );
}

function List({ def, focus }: { def: ColDef; focus?: string }) {
  const { s, update } = useStore();
  const toast = useToast();
  const rows = getRows(s, def.key);
  const [q, setQ] = useState('');
  const [showDone, setShowDone] = useState(false);
  const [open, setOpen] = useState<string | undefined>(focus);
  const [edit, setEdit] = useState<Partial<Rec> | null>(null);
  const [qr, setQr] = useState<Rec | null>(null);
  const [undo, setUndo] = useState<{ row: Rec; idx: number } | null>(null);
  const undoT = useRef<number | undefined>(undefined);
  const P = s.settings.privacy;

  useEffect(() => { if (focus) setTimeout(() => document.getElementById(`r-${focus}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300); }, [focus]);

  const patch = (id: string, p: Partial<Rec>) => update((d) => { const x = (d.col[def.key] || []).find((y) => y.id === id); if (x) Object.assign(x, p, { updatedAt: new Date().toISOString() }); });
  const ctx: Ctx = { s, rows, update, patch, toast, edit: (r) => setEdit(r || {}), P };

  const fields: FieldDef[] = useMemo(() => [
    ...def.fields(s),
    ...(def.lists || []).map((l) => ({ k: l.k, label: l.label, type: 'textarea' as const, placeholder: l.placeholder, hint: l.hint || 'Un element pe rând — le bifezi din listă' })),
  ], [def, s]);

  const visible = useMemo(() => {
    const t = q.trim().toLowerCase();
    let r = rows.filter((x) => showDone || !def.done?.(x));
    if (t) r = r.filter((x) => Object.values(x).some((v) => typeof v === 'string' && v.toLowerCase().includes(t)));
    return def.sort ? [...r].sort(def.sort) : [...r].reverse();
  }, [rows, q, showDone, def]);
  const doneCount = rows.filter((x) => def.done?.(x)).length;

  const save = (v: Rec) => {
    const prev = rows.find((x) => x.id === v.id);
    let next: Rec = { ...v, id: v.id || uid(), createdAt: v.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString() };
    for (const l of def.lists || []) next[`${l.k}Done`] = (prev?.[`${l.k}Done`] || []).filter((x: string) => lines(next[l.k]).includes(x));
    if (def.beforeSave) next = def.beforeSave(next, prev, s);
    update((d) => {
      const arr = (d.col[def.key] = d.col[def.key] || []);
      const i = arr.findIndex((x) => x.id === next.id);
      if (i >= 0) arr[i] = next; else arr.push(next);
    });
  };
  const del = (id: string) => {
    const idx = rows.findIndex((x) => x.id === id); if (idx < 0) return;
    const row = rows[idx];
    update((d) => { d.col[def.key] = (d.col[def.key] || []).filter((x) => x.id !== id); });
    setUndo({ row, idx }); window.clearTimeout(undoT.current); undoT.current = window.setTimeout(() => setUndo(null), 7000);
  };
  const restore = () => {
    if (!undo) return;
    update((d) => { const arr = (d.col[def.key] = d.col[def.key] || []); if (!arr.some((x) => x.id === undo.row.id)) arr.splice(Math.min(undo.idx, arr.length), 0, undo.row); });
    setUndo(null); toast('Restaurat');
  };
  const exportCSV = () => {
    const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter((k) => !/Done$|^photo$|^hist$|^taskIds$/.test(k));
    download(`pos-${def.key}-${new Date().toISOString().slice(0, 10)}.csv`, toCSV([keys, ...rows.map((r) => keys.map((k) => (typeof r[k] === 'object' ? JSON.stringify(r[k]) : r[k])))]), 'text/csv');
  };
  const top = def.top?.(ctx);

  return (
    <div>
      <PageHeader title={def.title} subtitle={def.sub} backTo="m"
        actions={<Btn variant="primary" icon={<Plus size={18} />} onClick={() => setEdit(def.init?.(s) || {})}>Adaugă</Btn>} />

      {top && <Card className="mb-3">{top}</Card>}

      {rows.length > 0 && (
        <div className="flex gap-2 mb-3 items-center">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
            <input className={cx(inputCls, 'pl-9')} placeholder="Caută…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {doneCount > 0 && <Btn onClick={() => setShowDone(!showDone)}>{showDone ? 'Ascunde finalizate' : `Finalizate (${doneCount})`}</Btn>}
          <Btn onClick={exportCSV} icon={<Download size={16} />} title="Export CSV"><span className="hidden sm:inline">CSV</span></Btn>
        </div>
      )}

      {!rows.length ? (
        <Empty icon={<def.icon size={28} />} title="Nimic adăugat încă" text={def.empty || 'Apasă „Adaugă” pentru primul element. Toate câmpurile pot fi editate oricând.'}
          action={<Btn variant="primary" icon={<Plus size={18} />} onClick={() => setEdit(def.init?.(s) || {})}>Adaugă</Btn>} />
      ) : !visible.length ? (
        <div className="text-center text-mute text-[14px] py-8">Niciun rezultat{q ? ` pentru „${q}”` : ''}</div>
      ) : (
        <div className="space-y-2">
          {visible.map((r) => {
            const b = def.badge?.(r, ctx); const isOpen = open === r.id; const acts = def.acts?.(r, ctx) || [];
            return (
              <div key={r.id} id={`r-${r.id}`} className={cx('rounded-2xl bg-card2/60 border border-line overflow-hidden', def.done?.(r) && 'opacity-60', focus === r.id && 'ring-1 ring-[var(--accent)]')}>
                <button className="w-full flex items-center gap-3 px-3.5 py-3 text-left" onClick={() => setOpen(isOpen ? undefined : r.id)}>
                  {r.photo && <Img id={r.photo} className="size-11 rounded-xl object-cover shrink-0" />}
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-semibold truncate">{def.name(r)}</div>
                    {def.line && <div className="text-[12.5px] text-mute truncate">{def.line(r, ctx)}</div>}
                  </div>
                  {b && <Pill color={b.c}>{b.t}</Pill>}
                  <ChevronDown size={16} className={cx('text-mute transition-transform shrink-0', isOpen && 'rotate-180')} />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                      <div className="px-3.5 pb-3.5 space-y-3 border-t border-line pt-3">
                        <Details def={def} r={r} fields={fields} />
                        {(def.lists || []).map((l) => lines(r[l.k]).length > 0 && (
                          <div key={l.k}>
                            <div className="text-[12px] text-mute mb-1">{l.label}</div>
                            <div className="space-y-1">
                              {lines(r[l.k]).map((it) => {
                                const done: string[] = r[`${l.k}Done`] || []; const on = done.includes(it);
                                return (
                                  <label key={it} className="flex items-center gap-2.5 text-[14px] min-h-9">
                                    <input type="checkbox" className="size-5 accent-[var(--accent)]" checked={on} onChange={() => patch(r.id, { [`${l.k}Done`]: on ? done.filter((x) => x !== it) : [...done, it] })} />
                                    <span className={on ? 'line-through text-mute' : ''}>{it}</span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                        {r.loanNote && <div className="text-[13px] text-orange">{r.loanNote}</div>}
                        <div className="flex flex-wrap gap-2">
                          {acts.map((a) => <Btn key={a.label} size="sm" variant={a.tone === 'primary' ? 'primary' : a.tone === 'danger' ? 'danger' : 'subtle'} onClick={a.run}>{a.label}</Btn>)}
                          <Btn size="sm" icon={<Pencil size={14} />} onClick={() => setEdit(r)}>Editează</Btn>
                          <Btn size="sm" icon={<Copy size={14} />} onClick={() => { const { id, createdAt, ...rest } = r; void id; void createdAt; setEdit({ ...rest }); }}>Duplică</Btn>
                          {def.qr && <Btn size="sm" icon={<QrCode size={14} />} onClick={() => setQr(r)}>Cod QR</Btn>}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}

      <FormSheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editează' : `Adaugă · ${def.title}`} fields={fields} initial={edit || {}}
        onSave={(v) => save(v as Rec)} onDelete={edit?.id ? () => del(edit.id as string) : undefined} />

      <QrSheet def={def} r={qr} onClose={() => setQr(null)} />

      <AnimatePresence>
        {undo && (
          <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} className="fixed inset-x-0 z-50 flex justify-center pointer-events-none" style={{ bottom: 'calc(max(var(--sab), 12px) + 84px)' }}>
            <div className="pointer-events-auto glass border border-line rounded-full pl-4 pr-1.5 h-12 flex items-center gap-3 text-[14px] shadow-2xl">
              Șters „{def.name(undo.row)}”
              <Btn size="sm" variant="primary" icon={<Undo2 size={14} />} onClick={restore}>Anulează</Btn>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Details({ def, r, fields }: { def: ColDef; r: Rec; fields: FieldDef[] }) {
  const lst = new Set((def.lists || []).map((l) => l.k));
  const items = fields.filter((f) => !lst.has(f.k) && f.type !== 'image' && r[f.k] !== undefined && r[f.k] !== '' && r[f.k] !== null);
  return (
    <div className="space-y-2">
      {r.photo && <Img id={r.photo} className="w-full max-h-64 object-cover rounded-xl" />}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-[13.5px]">
        {items.map((f) => {
          const v = r[f.k];
          const txt = f.type === 'toggle' ? (v ? 'Da' : 'Nu') : f.type === 'select' ? (f.options.find((o) => String(o.value) === String(v))?.label ?? v) : String(v);
          return (
            <div key={f.k} className={cx(f.type === 'textarea' && 'sm:col-span-2')}>
              <span className="text-mute">{f.label}: </span>
              {f.type === 'url' ? <a className="text-[var(--accent)] underline break-all" href={v} target="_blank" rel="noopener">{v}</a> : <span className="whitespace-pre-wrap break-words">{txt}</span>}
            </div>
          );
        })}
      </div>
      {Array.isArray(r.hist) && r.hist.length > 1 && <div className="text-[12.5px] text-mute">Istoric preț: {r.hist.slice(-8).map((h: any) => `${h.d.slice(5)} ${h.p}`).join(' → ')}</div>}
    </div>
  );
}

function QrSheet({ def, r, onClose }: { def: ColDef; r: Rec | null; onClose: () => void }) {
  const [src, setSrc] = useState<string>();
  const url = r ? `${location.origin}${location.pathname}#m/${def.key}/${r.id}` : '';
  useEffect(() => { setSrc(undefined); if (r) import('qrcode').then((Q) => Q.toDataURL(url, { margin: 1, width: 480 })).then(setSrc).catch(() => setSrc(undefined)); }, [r?.id]);
  const print = () => {
    const w = window.open('', '_blank'); if (!w || !src || !r) return;
    w.document.write(`<!doctype html><meta charset="utf-8"><title>Etichetă ${def.name(r)}</title><style>body{font-family:system-ui;text-align:center;padding:24px}img{width:220px}</style><img src="${src}"><h2>${def.name(r).replace(/</g, '&lt;')}</h2><script>setTimeout(()=>print(),300)</script>`);
    w.document.close();
  };
  return (
    <Sheet open={!!r} onClose={onClose} title="Etichetă QR">
      {r && (
        <div className="flex flex-col items-center gap-3 text-center">
          {src ? <img src={src} alt="Cod QR" className="w-56 h-56 rounded-xl bg-white p-2" /> : <div className="w-56 h-56 rounded-xl bg-card2 grid place-items-center text-mute text-[13px]">Se generează…</div>}
          <div className="text-[15px] font-semibold">{def.name(r)}</div>
          <div className="text-[12.5px] text-mute max-w-xs">Codul conține doar identificatorul elementului. La scanare, P•OS deschide fișa; orice modificare se face doar după ce o confirmi tu.</div>
          <Btn variant="primary" icon={<Printer size={16} />} onClick={print} disabled={!src}>Printează eticheta</Btn>
        </div>
      )}
    </Sheet>
  );
}
