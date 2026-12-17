/* Elementele vizuale din „POS_Daily_Design.pdf”: titlu cu supratitlu portocaliu, card hero cu inel,
   mini-carduri, rânduri cu iconiță și valoare colorată, butoane portocalii pe toată lățimea. */
import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { cx, Ring } from './ui';

export const DC = { orange: '#FF8A3D', green: '#5FD3A5', blue: '#7FB2FF', violet: '#C9A2FF', mute: '#8E8E93', red: '#FF6B6B' };

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('text-[11.5px] font-bold uppercase tracking-[0.14em] text-[#FF8A3D]', className)}>{children}</div>;
}

export function DTitle({ eyebrow, title, right }: { eyebrow?: ReactNode; title: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end gap-3">
      <div className="flex-1 min-w-0">
        {eyebrow && <Eyebrow className="mb-1.5">{eyebrow}</Eyebrow>}
        <motion.h1 initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} className="text-[28px] md:text-[34px] font-bold tracking-tight leading-[1.1]">{title}</motion.h1>
      </div>
      {right}
    </div>
  );
}

export function SecTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return <motion.div initial={{ opacity: 0, x: -10 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.35 }} className="flex items-center justify-between mt-5 mb-2.5"><h2 className="text-[17px] font-semibold">{children}</h2>{right}</motion.div>;
}

export function Hero({ label, value, sub, pct, ringLabel, color = DC.orange, onClick, children }: {
  label: ReactNode; value: ReactNode; sub?: ReactNode; pct?: number | null; ringLabel?: string; color?: string; onClick?: () => void; children?: ReactNode;
}) {
  const C = onClick ? motion.button : motion.div;
  return (
    <C whileTap={onClick ? { scale: 0.985 } : undefined} onClick={onClick}
      initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 24 }}
      className="hero-sheen relative overflow-hidden w-full text-left rounded-[24px] p-5 flex items-center gap-4 border border-[#FF8A3D]/25"
      style={{ background: 'linear-gradient(135deg, rgba(255,138,61,0.22) 0%, rgba(80,45,25,0.35) 38%, rgba(24,24,27,0.95) 100%)' }}>
      <div className="flex-1 min-w-0">
        <Eyebrow>{label}</Eyebrow>
        <div className="text-[34px] md:text-[40px] font-bold tracking-tight leading-tight mt-1 tabular-nums truncate">{value}</div>
        {sub && <div className="text-[13.5px] text-ink/70 mt-0.5">{sub}</div>}
        {children}
      </div>
      {pct != null && (
        <Ring value={pct} size={104} stroke={11} color={color}>
          <div className="text-center"><div className="text-[22px] font-bold tabular-nums leading-none">{Math.round(pct)}%</div>{ringLabel && <div className="text-[8.5px] font-bold tracking-[0.12em] text-mute mt-1 uppercase">{ringLabel}</div>}</div>
        </Ring>
      )}
    </C>
  );
}

export function Tile({ label, icon, value, sub, onClick, color = DC.orange }: { label: string; icon?: ReactNode; value: ReactNode; sub?: ReactNode; onClick?: () => void; color?: string }) {
  return (
    <motion.button initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '0px 0px -20px 0px' }} transition={{ type: 'spring', stiffness: 260, damping: 26 }} whileTap={{ scale: 0.97 }} whileHover={{ y: -2 }} onClick={onClick} className="card rounded-[22px] p-4 text-left min-h-[104px] flex flex-col">
      <div className="flex items-center justify-between"><span className="text-[11px] font-bold uppercase tracking-[0.12em] text-mute">{label}</span><motion.span style={{ color }} initial={{ rotate: -20, scale: 0.6 }} whileInView={{ rotate: 0, scale: 1 }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 300, damping: 12, delay: 0.1 }}>{icon}</motion.span></div>
      <div className="text-[24px] font-bold tracking-tight mt-2 tabular-nums">{value}</div>
      {sub && <div className="text-[12.5px] text-mute">{sub}</div>}
    </motion.button>
  );
}

export function RowI({ icon, color = DC.orange, title, sub, right, rightColor, onClick, chevron }: {
  icon: ReactNode; color?: string; title: ReactNode; sub?: ReactNode; right?: ReactNode; rightColor?: string; onClick?: () => void; chevron?: boolean;
}) {
  return (
    <motion.button initial={{ opacity: 0, x: -12 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, margin: '0px 0px -16px 0px' }} transition={{ type: 'spring', stiffness: 300, damping: 28 }} whileTap={onClick ? { scale: 0.985 } : undefined} onClick={onClick} className="card w-full rounded-[20px] px-3.5 py-3 flex items-center gap-3 text-left mb-2">
      <span className="size-11 shrink-0 rounded-[14px] bg-white/[0.06] grid place-items-center" style={{ color }}>{icon}</span>
      <span className="flex-1 min-w-0"><span className="block text-[15px] font-semibold truncate">{title}</span>{sub && <span className="block text-[12.5px] text-mute truncate">{sub}</span>}</span>
      {right != null && <span className="text-[13.5px] font-bold tabular-nums shrink-0" style={{ color: rightColor || color }}>{right}</span>}
      {chevron && <motion.span className="shrink-0" whileHover={{ x: 3 }}><ChevronRight size={16} className="text-[#FF8A3D]" /></motion.span>}
    </motion.button>
  );
}

export function CTA({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <motion.button whileTap={{ scale: 0.98 }} onClick={onClick} className="hero-sheen relative overflow-hidden w-full h-[52px] rounded-[18px] bg-[#FF8A3D] text-black font-semibold px-4 flex items-center justify-between mt-3">
      <span className="relative">{children}</span><motion.span className="relative" animate={{ x: [0, 4, 0] }} transition={{ repeat: Infinity, duration: 1.6, ease: 'easeInOut' }}><ArrowRight size={20} /></motion.span>
    </motion.button>
  );
}

export function ProgressCard({ eyebrow, title, pct, next, color = DC.orange, onClick, hero }: { eyebrow: string; title: string; pct: number; next?: string; color?: string; onClick?: () => void; hero?: boolean }) {
  return (
    <motion.button initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '0px 0px -20px 0px' }} transition={{ type: 'spring', stiffness: 260, damping: 26 }} whileTap={{ scale: 0.985 }} onClick={onClick} className={cx('w-full text-left rounded-[22px] p-4 mb-2.5', hero ? 'border border-[#FF8A3D]/25' : 'card')}
      style={hero ? { background: 'linear-gradient(135deg, rgba(255,138,61,0.18), rgba(24,24,27,0.95) 60%)' } : undefined}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <div className="text-[17px] font-semibold mt-2">{title}</div>
      <div className="flex justify-between text-[14px] font-semibold mt-2"><span>Progres</span><span className="num">{Math.round(pct)}%</span></div>
      <div className="h-2 rounded-full bg-white/10 mt-1.5 overflow-hidden"><motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }} whileInView={{ width: `${Math.max(0, Math.min(100, pct))}%` }} viewport={{ once: true }} transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }} /></div>
      {next && <div className="text-[12.5px] text-mute mt-2">Următorul pas · {next}</div>}
    </motion.button>
  );
}

export const catColor = (c?: string) => ({ work: DC.blue, family: DC.violet, gradina: DC.orange, personal: DC.green, home: DC.blue, car: DC.orange, shopping: DC.green, digital: DC.blue } as Record<string, string>)[c || ''] || DC.mute;
