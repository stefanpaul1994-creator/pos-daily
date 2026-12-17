import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useStore } from '../lib/store';

export function Logo({ size = 28, sub = false }: { size?: number; sub?: boolean }) {
  const b = useStore()?.s?.settings.ext?.brand === 'E' ? 'E' : 'P';
  return (
    <div className="flex flex-col leading-none">
      <div className="font-extrabold tracking-[-0.04em]" style={{ fontSize: size }}>{b}<span className="text-[var(--accent)]">•</span>OS <span className="font-medium text-mute" style={{ fontSize: size * 0.62 }}>Daily</span></div>
      {sub && <div className="text-[11px] uppercase tracking-[0.3em] text-mute mt-2">Personal Operating System</div>}
    </div>
  );
}

/** Animația logo-ului la prima deschidere din sesiune. */
export function Splash() {
  const [show, setShow] = useState(() => !sessionStorage.getItem('pos-splash'));
  useEffect(() => { if (!show) return; sessionStorage.setItem('pos-splash', '1'); const t = setTimeout(() => setShow(false), 1500); return () => clearTimeout(t); }, [show]);
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="fixed inset-0 z-[100] bg-bg grid place-items-center" exit={{ opacity: 0, transition: { duration: 0.45 } }}>
          <div className="flex flex-col items-center">
            <svg width="120" height="120" viewBox="0 0 120 120" className="-rotate-90 mb-6">
              <circle cx="60" cy="60" r="50" fill="none" stroke="#1D2025" strokeWidth="8" />
              <motion.circle cx="60" cy="60" r="50" fill="none" stroke="#FF6B00" strokeWidth="8" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 0.75 }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }} />
            </svg>
            <motion.div initial={{ opacity: 0, y: 10, letterSpacing: '0.2em' }} animate={{ opacity: 1, y: 0, letterSpacing: '-0.04em' }} transition={{ delay: 0.25, duration: 0.8 }}>
              <Logo size={40} sub />
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
