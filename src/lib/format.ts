const nf = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 2, minimumFractionDigits: 0 });
const nf0 = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 0 });

export const num = (n: number, dec = 0) => (dec ? new Intl.NumberFormat('ro-RO', { maximumFractionDigits: dec }).format(n) : nf0.format(n));
export const money = (n: number, hidden = false, cur = 'lei') => (hidden ? '•••• ' + cur : `${nf.format(Math.round(n * 100) / 100)} ${cur}`);
export const pct = (a: number, b: number) => (b > 0 ? Math.max(0, Math.min(100, (a / b) * 100)) : 0);
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export const sum = <T,>(arr: T[], f: (x: T) => number) => arr.reduce((a, x) => a + (f(x) || 0), 0);

export function download(name: string, content: string, type = 'text/plain') {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function toCSV(rows: (string | number | undefined)[][]) {
  return '﻿' + rows.map((r) => r.map((c) => {
    const v = c === undefined ? '' : String(c);
    return /[",;\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  }).join(';')).join('\n');
}

export function parseCSV(text: string): string[][] {
  const sep = text.split('\n')[0].includes(';') ? ';' : ',';
  return text.replace(/^﻿/, '').split(/\r?\n/).filter(Boolean).map((l) => {
    const out: string[] = []; let cur = '', q = false;
    for (let i = 0; i < l.length; i++) {
      const ch = l[i];
      if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true; else if (ch === sep) { out.push(cur); cur = ''; } else cur += ch;
    }
    out.push(cur); return out;
  });
}

export const navLinks = (p: { lat?: number; lon?: number; address?: string }) => {
  const q = p.lat != null && p.lon != null ? `${p.lat},${p.lon}` : encodeURIComponent(p.address || '');
  const hasCoord = p.lat != null && p.lon != null;
  return {
    waze: hasCoord ? `https://waze.com/ul?ll=${q}&navigate=yes` : `https://waze.com/ul?q=${q}&navigate=yes`,
    google: `https://www.google.com/maps/dir/?api=1&destination=${q}&travelmode=driving`,
    apple: hasCoord ? `https://maps.apple.com/?daddr=${q}&dirflg=d` : `https://maps.apple.com/?daddr=${q}&dirflg=d`,
  };
};
