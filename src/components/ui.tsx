import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, animate, useMotionValue, useTransform } from 'framer-motion';
import { ChevronLeft, X, Check, AlertTriangle, Settings2, ImagePlus, Trash2 } from 'lucide-react';
import { media, saveImage } from '../lib/db';
import { useStore } from '../lib/store';
import { money } from '../lib/format';
import { back, go } from '../lib/router';
import type { Accent } from '../lib/types';

export const ACCENTS: Record<Accent, string> = { orange: '#FF6B00', green: '#30D158', blue: '#0A84FF', white: '#F5F5F7', violet: '#BF5AF2', rose: '#D9A38F', sage: '#9CAF88' };
export const cx = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(' ');

/* ---------- Card ---------- */
export function Card({ children, className, onClick, accent, style }: { children: ReactNode; className?: string; onClick?: () => void; accent?: string; style?: React.CSSProperties }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.985 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, margin: '0px 0px -24px 0px' }}
      transition={{ type: 'spring', stiffness: 260, damping: 26 }}
      whileTap={onClick ? { scale: 0.975 } : undefined}
      whileHover={onClick ? { y: -2 } : undefined}
      onClick={onClick}
      onPointerMove={onClick ? (e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`); e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`); } : undefined}
      className={cx('card relative rounded-[26px] p-4 overflow-hidden', onClick && 'cursor-pointer card-spot', className)}
      style={{ ...(accent ? { ['--card-accent' as any]: accent } : {}), ...style }}
    >
      {children}
    </motion.div>
  );
}

export function Section({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('mb-6', className)}>
      {(title || action) && (
        <div className="flex items-center justify-between mb-2.5 px-1">
          <motion.h2 initial={{ opacity: 0, x: -8 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.35 }} className="relative text-[13px] uppercase tracking-[0.12em] text-mute font-semibold pl-2.5">
            <motion.span className="absolute left-0 top-[3px] bottom-[3px] w-[3px] rounded-full bg-[var(--accent)]" initial={{ scaleY: 0 }} whileInView={{ scaleY: 1 }} viewport={{ once: true }} transition={{ delay: 0.1, duration: 0.4 }} />
            {title}
          </motion.h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/* ---------- Butoane ---------- */
type BtnProps = { children?: ReactNode; onClick?: (e: React.MouseEvent) => void; variant?: 'primary' | 'ghost' | 'subtle' | 'danger'; className?: string; type?: 'button' | 'submit'; disabled?: boolean; icon?: ReactNode; size?: 'sm' | 'md'; title?: string };
export function Btn({ children, onClick, variant = 'subtle', className, type = 'button', disabled, icon, size = 'md', title }: BtnProps) {
  const v = {
    primary: 'bg-[var(--accent)] text-black font-semibold',
    ghost: 'bg-transparent text-ink hover:bg-white/5',
    subtle: 'bg-card2 text-ink border border-line hover:bg-white/[0.07]',
    danger: 'bg-red/15 text-red border border-red/20',
  }[variant];
  return (
    <motion.button whileTap={{ scale: 0.96 }} type={type} disabled={disabled} onClick={onClick} title={title}
      className={cx('inline-flex items-center justify-center gap-2 rounded-2xl transition-colors disabled:opacity-40 select-none', size === 'sm' ? 'h-9 px-3 text-[13px]' : 'h-11 px-4 text-[15px]', v, className)}>
      {icon}{children}
    </motion.button>
  );
}
export function IconBtn({ children, onClick, label, className, active }: { children: ReactNode; onClick?: (e: React.MouseEvent) => void; label: string; className?: string; active?: boolean }) {
  return (
    <motion.button whileTap={{ scale: 0.9 }} aria-label={label} title={label} onClick={onClick}
      className={cx('grid place-items-center size-10 rounded-full border border-line transition-colors', active ? 'bg-[var(--accent)] text-black' : 'bg-card2/80 text-ink hover:bg-white/10', className)}>
      {children}
    </motion.button>
  );
}

/* ---------- Grafice circulare ---------- */
export function Ring({ value, size = 64, stroke = 7, color = 'var(--accent)', track = 'rgba(255,255,255,0.08)', children }: { value: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2; const c = 2 * Math.PI * r; const v = Math.max(0, Math.min(100, value || 0));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c - (v / 100) * c }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }} />
      </svg>
      {children && <div className="absolute inset-0 grid place-items-center">{children}</div>}
    </div>
  );
}
export function MultiRing({ rings, size = 120, stroke = 11 }: { rings: { value: number; color: string }[]; size?: number; stroke?: number }) {
  return (
    <div className="relative" style={{ width: size, height: size }}>
      {rings.map((r, i) => {
        const s = size - i * (stroke + 3) * 2;
        return (
          <div key={i} className="absolute" style={{ left: (size - s) / 2, top: (size - s) / 2 }}>
            <Ring value={r.value} size={s} stroke={stroke} color={r.color} track={r.color + '26'} />
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Numere animate ---------- */
export function AnimNum({ value, decimals = 0, className, format }: { value: number; decimals?: number; className?: string; format?: (n: number) => string }) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => (format ? format(v) : new Intl.NumberFormat('ro-RO', { maximumFractionDigits: decimals, minimumFractionDigits: decimals }).format(v)));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; mv.set(0); }
    const c = animate(mv, value, { duration: 0.9, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [value]);
  return <motion.span className={cx('num', className)}>{text}</motion.span>;
}
export function Money({ value, className, animated = true }: { value: number; className?: string; animated?: boolean }) {
  const { s } = useStore();
  if (s.settings.privacy) return <span className={cx('num', className)}>•••• lei</span>;
  if (!animated) return <span className={cx('num', className)}>{money(value)}</span>;
  return <span className={className}><AnimNum value={value} decimals={0} /> <span className="text-[0.7em] text-mute">lei</span></span>;
}

export function Bar({ value, color = 'var(--accent)', className }: { value: number; color?: string; className?: string }) {
  return (
    <div className={cx('h-1.5 rounded-full bg-white/[0.07] overflow-hidden', className)}>
      <motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${Math.max(0, Math.min(100, value))}%` }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) { return <div className={cx('skeleton rounded-xl', className)} />; }

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center text-center py-8 px-4 gap-2">
      {icon && <motion.div animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut' }} className="size-12 rounded-2xl bg-card2 grid place-items-center text-mute mb-1 shadow-[0_10px_30px_-12px_var(--accent)]">{icon}</motion.div>}
      <div className="font-semibold">{title}</div>
      {text && <div className="text-sm text-mute max-w-xs">{text}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function NeedsConfig({ text = 'Necesită configurare', onClick }: { text?: string; onClick?: () => void }) {
  return (
    <button onClick={onClick ?? (() => go('settings'))} className="inline-flex items-center gap-1.5 rounded-full border border-yellow/25 bg-yellow/10 px-2.5 py-1 text-[12px] font-medium text-yellow">
      <Settings2 size={13} /> {text}
    </button>
  );
}

export function Pill({ children, color, className }: { children: ReactNode; color?: string; className?: string }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold', className)} style={{ color: color || 'var(--color-mute)', background: (color || '#8E8E93') + '1F' }}>{children}</span>;
}

/* ---------- Pagină ---------- */
export function PageHeader({ title, subtitle, actions, backTo, bare }: { title: string; subtitle?: string; actions?: ReactNode; backTo?: string | false; bare?: boolean }) {
  if (bare) return (
    <div className="flex items-center gap-3 mb-3 pt-1" aria-label={title}>
      {backTo !== false && <IconBtn label="Înapoi" onClick={() => (backTo ? go(backTo) : back())}><ChevronLeft size={20} /></IconBtn>}
      <div className="flex-1" />
      <div className="flex gap-2 shrink-0">{actions}</div>
    </div>
  );
  return (
    <div className="flex items-center gap-3 mb-5 pt-1">
      {backTo !== false && (
        <IconBtn label="Înapoi" onClick={() => (backTo ? go(backTo) : back())}><ChevronLeft size={20} /></IconBtn>
      )}
      <div className="flex-1 min-w-0">
        <motion.h1 key={title} initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} className="text-[26px] font-bold tracking-tight leading-tight truncate">{title}</motion.h1>
        {subtitle && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15, duration: 0.4 }} className="text-[13px] text-mute truncate">{subtitle}</motion.div>}
      </div>
      <div className="flex gap-2 shrink-0">{actions}</div>
    </div>
  );
}

/* ---------- Sheet (modal) ---------- */
export function Sheet({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k); document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
          <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div role="dialog" aria-modal
            className={cx('relative w-full glass border border-line rounded-t-[28px] md:rounded-[28px] max-h-[92dvh] flex flex-col', wide ? 'md:max-w-2xl' : 'md:max-w-lg')}
            initial={{ y: 80, opacity: 0, scale: 0.98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 80, opacity: 0, scale: 0.98 }} transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.4 }} dragListener={false}>
            <div className="flex items-center gap-3 px-5 pt-4 pb-2">
              <div className="absolute left-1/2 -translate-x-1/2 top-2 h-1 w-10 rounded-full bg-white/15 md:hidden" />
              <div className="flex-1 text-[19px] font-semibold mt-1">{title}</div>
              <IconBtn label="Închide" onClick={onClose} className="size-9"><X size={18} /></IconBtn>
            </div>
            <div className="overflow-y-auto px-5 pb-4 flex-1 overscroll-contain stagger">{children}</div>
            {footer && <div className="px-5 pt-3 border-t border-line pb-safe flex gap-2">{footer}</div>}
            {!footer && <div className="pb-safe" />}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ---------- Câmpuri ---------- */
export const inputCls = 'w-full h-11 rounded-2xl bg-card2 border border-line px-3.5 text-[16px] text-ink placeholder:text-mute/70 outline-none focus:border-[var(--accent)] transition-colors';
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block mb-3.5">
      <div className="text-[12px] font-medium text-mute mb-1.5 px-1">{label}</div>
      {children}
      {hint && <div className="text-[11px] text-mute mt-1 px-1">{hint}</div>}
    </label>
  );
}
export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: string }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex w-full items-center gap-3 py-2.5 text-left">
      <div className="flex-1"><div className="text-[15px]">{label}</div>{hint && <div className="text-[12px] text-mute">{hint}</div>}</div>
      <div className={cx('relative h-[30px] w-[50px] rounded-full transition-colors shrink-0', checked ? 'bg-green' : 'bg-white/15')}>
        <motion.div layout whileTap={{ width: 30 }} className="absolute top-[3px] h-6 w-6 rounded-full bg-white shadow" style={{ left: checked ? 23 : 3 }} transition={{ type: 'spring', stiffness: 500, damping: 30 }} />
      </div>
    </button>
  );
}
export function Segmented<T extends string | number>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; className?: string }) {
  const pid = useId();
  return (
    <div className={cx('flex rounded-2xl bg-card2 p-1 border border-line overflow-x-auto no-scrollbar', className)}>
      {options.map((o) => (
        <button type="button" key={String(o.value)} onClick={() => onChange(o.value)} className={cx('relative flex-1 whitespace-nowrap px-3 h-9 text-[13px] font-medium rounded-xl transition-colors', value === o.value ? 'text-black' : 'text-mute')}>
          {value === o.value && <motion.div layoutId={'seg' + pid} transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-xl bg-ink" />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

/* ---------- Formular generic ---------- */
export type FieldDef =
  | { k: string; label: string; type: 'text' | 'textarea' | 'date' | 'time' | 'url'; placeholder?: string; required?: boolean; hint?: string }
  | { k: string; label: string; type: 'number'; placeholder?: string; required?: boolean; step?: string; hint?: string }
  | { k: string; label: string; type: 'select'; options: { value: string | number; label: string }[]; hint?: string }
  | { k: string; label: string; type: 'toggle'; hint?: string }
  | { k: string; label: string; type: 'image'; hint?: string };

export function FormFields({ fields, value, onChange }: { fields: FieldDef[]; value: Record<string, any>; onChange: (v: Record<string, any>) => void }) {
  const set = (k: string, v: any) => onChange({ ...value, [k]: v });
  return (
    <>
      {fields.map((f) => {
        const v = value[f.k];
        if (f.type === 'toggle') return <Toggle key={f.k} checked={!!v} onChange={(x) => set(f.k, x)} label={f.label} hint={f.hint} />;
        if (f.type === 'image') return <Field key={f.k} label={f.label} hint={f.hint}><ImagePicker value={v} onChange={(x) => set(f.k, x)} /></Field>;
        if (f.type === 'select') return (
          <Field key={f.k} label={f.label} hint={f.hint}>
            <select className={inputCls} value={v ?? ''} onChange={(e) => set(f.k, typeof f.options[0]?.value === 'number' ? Number(e.target.value) : e.target.value)}>
              {f.options.map((o) => <option key={String(o.value)} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
        );
        if (f.type === 'textarea') return <Field key={f.k} label={f.label} hint={f.hint}><textarea className={cx(inputCls, 'h-28 py-2.5 resize-none')} placeholder={f.placeholder} value={v ?? ''} onChange={(e) => set(f.k, e.target.value)} /></Field>;
        return (
          <Field key={f.k} label={f.label} hint={f.hint}>
            <input className={cx(inputCls, f.type === 'number' && 'num')} type={f.type} inputMode={f.type === 'number' ? 'decimal' : undefined} step={(f as any).step ?? (f.type === 'number' ? 'any' : undefined)}
              placeholder={(f as any).placeholder} required={(f as any).required} value={v ?? ''}
              onChange={(e) => set(f.k, f.type === 'number' ? (e.target.value === '' ? undefined : Number(e.target.value.replace(',', '.'))) : e.target.value)} />
          </Field>
        );
      })}
    </>
  );
}

/** Sheet cu formular generic — folosit pentru adăugare/editare în toate modulele. */
export function FormSheet<T extends Record<string, any>>({ open, onClose, title, fields, initial, onSave, onDelete, children, derive }: {
  open: boolean; onClose: () => void; title: string; fields: FieldDef[]; initial: Partial<T>; onSave: (v: T) => void; onDelete?: () => void; children?: ReactNode;
  /** Recalculează câmpuri dependente la fiecare modificare (prev = valorile anterioare). */
  derive?: (next: Record<string, any>, prev: Record<string, any>) => Record<string, any>;
}) {
  const [v, setV] = useState<Record<string, any>>(initial);
  const toast = useToast();
  useEffect(() => { if (open) setV(initial); }, [open]);
  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const missing = fields.find((f) => (f as any).required && (v[f.k] === undefined || v[f.k] === ''));
    if (missing) { toast(`Completează „${missing.label}”`, 'error'); return; }
    onSave(v as T); toast('Salvat'); onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={title}
      footer={<>
        {onDelete && <Btn variant="danger" icon={<Trash2 size={16} />} onClick={() => { if (confirm('Ștergi definitiv acest element?')) { onDelete(); toast('Șters'); onClose(); } }}>Șterge</Btn>}
        <Btn variant="primary" className="flex-1" onClick={() => submit()} icon={<Check size={18} />}>Salvează</Btn>
      </>}>
      <form onSubmit={submit}>
        <FormFields fields={fields} value={v} onChange={(n) => setV(derive ? derive(n, v) : n)} />
        {children}
        <button type="submit" className="hidden" />
      </form>
    </Sheet>
  );
}

/* ---------- Imagini ---------- */
export function useMedia(id?: string) {
  const [src, setSrc] = useState<string | undefined>();
  useEffect(() => { let on = true; if (id) media.get(id).then((d) => on && setSrc(d)); else setSrc(undefined); return () => { on = false; }; }, [id]);
  return src;
}
export function Img({ id, className, alt = '' }: { id?: string; className?: string; alt?: string }) {
  const src = useMedia(id);
  if (!src) return <div className={cx('bg-card2', className)} />;
  return <motion.img initial={{ opacity: 0 }} animate={{ opacity: 1 }} src={src} alt={alt} className={cx('object-cover', className)} />;
}
export function ImagePicker({ value, onChange, round }: { value?: string; onChange: (id?: string) => void; round?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={() => ref.current?.click()} className={cx('relative size-20 overflow-hidden border border-line bg-card2 grid place-items-center text-mute', round ? 'rounded-full' : 'rounded-2xl')}>
        {value ? <Img id={value} className="absolute inset-0 size-full" /> : <ImagePlus size={22} />}
        {busy && <div className="absolute inset-0 skeleton" />}
      </button>
      <div className="flex gap-2">
        <Btn size="sm" onClick={() => ref.current?.click()}>{value ? 'Schimbă' : 'Alege imagine'}</Btn>
        {value && <Btn size="sm" variant="ghost" onClick={() => onChange(undefined)}>Elimină</Btn>}
      </div>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={async (e) => {
        const f = e.target.files?.[0]; if (!f) return; setBusy(true);
        try { onChange(await saveImage(f)); } finally { setBusy(false); e.target.value = ''; }
      }} />
    </div>
  );
}

/* ---------- Toast ---------- */
type ToastT = { id: number; text: string; kind: 'ok' | 'error' };
const ToastCtx = createContext<(t: string, k?: 'ok' | 'error') => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastT[]>([]);
  const push = (text: string, kind: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x.slice(-2), { id, text, kind }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 2200);
  };
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed left-0 right-0 z-[70] flex flex-col items-center gap-2 pointer-events-none" style={{ top: 'calc(var(--sat) + 10px)' }}>
        <AnimatePresence>
          {items.map((t) => (
            <motion.div key={t.id} layout initial={{ y: -30, opacity: 0, scale: 0.8 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -20, opacity: 0, scale: 0.9, filter: 'blur(4px)' }} transition={{ type: 'spring', stiffness: 420, damping: 26 }}
              className="glass border border-line rounded-full px-4 h-10 flex items-center gap-2 text-[14px] font-medium shadow-2xl">
              <motion.span initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 14, delay: 0.08 }} className="grid place-items-center">{t.kind === 'ok' ? <Check size={16} className="text-green" /> : <AlertTriangle size={16} className="text-red" />}</motion.span>{t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

export function Row({ children, onClick, className }: { children: ReactNode; onClick?: () => void; className?: string }) {
  return (
    <motion.div initial={{ opacity: 0, x: -10 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, margin: '0px 0px -16px 0px' }} transition={{ type: 'spring', stiffness: 300, damping: 28 }}
      whileTap={onClick ? { scale: 0.985 } : undefined} onClick={onClick} className={cx('flex items-center gap-3 rounded-2xl bg-card2/60 border border-line px-3.5 py-3 transition-colors', onClick && 'cursor-pointer hover:bg-card2', className)}>
      {children}
    </motion.div>
  );
}

export function DaysBadge({ days }: { days: number }) {
  const color = days < 0 ? '#FF453A' : days <= 1 ? '#FF453A' : days <= 7 ? '#FF6B00' : days <= 30 ? '#FFD60A' : '#30D158';
  return <Pill color={color} className={cx('num', days <= 1 && 'pulse-ring')}>{days < 0 ? `−${-days} z` : days === 0 ? 'azi' : `${days} z`}</Pill>;
}
