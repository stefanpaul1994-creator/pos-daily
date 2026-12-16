import { useEffect, useState } from 'react';

/** Router minimalist pe hash: #/finance, #/garage/123 … */
export function useRoute() {
  const get = () => window.location.hash.replace(/^#\/?/, '') || 'daily';
  const [r, setR] = useState(get);
  useEffect(() => {
    const f = () => setR(get());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return r;
}

export function go(path: string) {
  const p = path.replace(/^\//, '');
  if (window.location.hash.replace(/^#\/?/, '') !== p) window.location.hash = '/' + p;
  window.scrollTo({ top: 0 });
}
export function back(fallback = 'more') {
  if (window.history.length > 1) window.history.back();
  else go(fallback);
}

export function openUrl(url: string) {
  window.open(url, '_blank', 'noopener');
}
