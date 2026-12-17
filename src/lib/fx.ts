/** Efecte vizuale mici, fără React: o „explozie” de particule la ultima atingere (bifat, finalizat). */
let last = { x: innerWidth / 2, y: innerHeight / 2 };
if (typeof window !== 'undefined') window.addEventListener('pointerdown', (e) => { last = { x: e.clientX, y: e.clientY }; }, { capture: true, passive: true });

const reduced = () => document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;

export function celebrate(colors: string[] = ['var(--accent)', '#30D158', '#FFD60A', '#64D2FF']) {
  if (reduced()) return;
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:${last.x}px;top:${last.y}px;width:0;height:0;pointer-events:none;z-index:120`;
  document.body.appendChild(host);
  const n = 14;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.4;
    const d = 34 + Math.random() * 30;
    const sz = 4 + Math.random() * 4;
    p.style.cssText = `position:absolute;left:${-sz / 2}px;top:${-sz / 2}px;width:${sz}px;height:${sz}px;border-radius:${i % 3 ? '50%' : '2px'};background:${colors[i % colors.length]}`;
    host.appendChild(p);
    p.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d + 18}px) scale(.3) rotate(${Math.random() * 180}deg)`, opacity: 0 },
    ], { duration: 650 + Math.random() * 250, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' });
  }
  const ring = document.createElement('i');
  ring.style.cssText = 'position:absolute;left:-14px;top:-14px;width:28px;height:28px;border-radius:50%;border:2px solid #30D158';
  host.appendChild(ring);
  ring.animate([{ transform: 'scale(.4)', opacity: 1 }, { transform: 'scale(2.2)', opacity: 0 }], { duration: 520, easing: 'ease-out', fill: 'forwards' });
  setTimeout(() => host.remove(), 1000);
  navigator.vibrate?.(12);
}
