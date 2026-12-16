/** Utilitare pentru alimentație: parsarea etichetei, porții, alergeni. Fără verdicte medicale. */

const num = (s: string) => Number(s.replace(',', '.'));

/** Extrage valorile la 100 g din textul OCR al unui tabel nutrițional (română / engleză). */
export function parseLabel(text: string) {
  const t = text.toLowerCase().replace(/\s+/g, ' ');
  const get = (re: RegExp) => { const m = t.match(re); return m ? num(m[1]) : undefined; };
  const kcal = get(/(\d+(?:[.,]\d+)?)\s*kcal/);
  return {
    kcal,
    protein: get(/prote[ie]n\w*[^0-9]{0,12}(\d+(?:[.,]\d+)?)/),
    carbs: get(/(?:glucide|carbohidra\w*|carbohydrate\w*)[^0-9]{0,12}(\d+(?:[.,]\d+)?)/),
    sugar: get(/(?:din care )?(?:zaharuri|sugars?)[^0-9]{0,12}(\d+(?:[.,]\d+)?)/),
    fat: get(/(?:gr[aă]simi|lipide|fat)[^0-9a-z]{0,6}(\d+(?:[.,]\d+)?)/),
    satFat: get(/(?:satura\w*)[^0-9]{0,12}(\d+(?:[.,]\d+)?)/),
    fiber: get(/(?:fibre|fibers?|fibre alimentare)[^0-9]{0,12}(\d+(?:[.,]\d+)?)/),
    salt: get(/(?:sare|salt)[^0-9]{0,8}(\d+(?:[.,]\d+)?)/),
    sodium: get(/(?:sodiu|sodium)[^0-9]{0,8}(\d+(?:[.,]\d+)?)/),
  };
}

export const NUTR_KEYS = ['kcal', 'protein', 'carbs', 'sugar', 'fat', 'satFat', 'fiber', 'salt'] as const;
export const NUTR_LABEL: Record<string, [string, string]> = { kcal: ['Energie', 'kcal'], protein: ['Proteine', 'g'], carbs: ['Carbohidrați', 'g'], sugar: ['Zaharuri', 'g'], fat: ['Grăsimi', 'g'], satFat: ['Gr. saturate', 'g'], fiber: ['Fibre', 'g'], salt: ['Sare', 'g'] };

/** Valoarea pentru o porție: valoare_100 × grame / 100. */
export const forPortion = (per100: number | undefined, grams: number) => (per100 == null || isNaN(per100) ? undefined : Math.round(per100 * grams) / 100);

/** Sinonime pentru căutarea alergenilor în textul ingredientelor. */
export const ALLERGEN_SYN: Record<string, string[]> = {
  lapte: ['lapte', 'zer', 'cazeină', 'cazeina', 'cazeinat', 'cazeinați', 'lapte praf', 'proteine din lapte', 'lactoză', 'unt', 'smântână', 'brânză', 'iaurt', 'milk', 'whey', 'casein'],
  ouă: ['ou', 'ouă', 'oua', 'albuș', 'albus', 'gălbenuș', 'ovalbumină', 'egg'],
  gluten: ['gluten', 'grâu', 'grau', 'orz', 'secară', 'secara', 'ovăz', 'ovaz', 'spelt', 'wheat'],
  arahide: ['arahide', 'alune de pământ', 'peanut'],
  'fructe cu coajă': ['nuci', 'alune', 'migdale', 'caju', 'fistic', 'pecan', 'nuts', 'hazelnut', 'almond'],
  soia: ['soia', 'soy'],
  susan: ['susan', 'sesame'],
  pește: ['pește', 'peste', 'fish'],
  crustacee: ['crustacee', 'creveți', 'crab'],
  muștar: ['muștar', 'mustar', 'mustard'],
  țelină: ['țelină', 'telina', 'celery'],
};
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export type AllergenResult = { level: 'found' | 'traces' | 'none'; allergen: string; hits: string[]; context: string[] };
/** Trei mesaje distincte: alergen identificat / posibile urme / neidentificat în textul citit. */
export function checkAllergens(ingredients: string, declared: string, allergens: string[]): AllergenResult[] {
  const full = `${ingredients || ''}\n${declared || ''}`; const nf = norm(full);
  return allergens.map((a) => {
    const syn = ALLERGEN_SYN[a.toLowerCase()] || [a];
    const hits: string[] = []; const context: string[] = []; let traces = false; let found = false;
    for (const w of syn) {
      const re = new RegExp(`(^|[^a-z])${norm(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`, 'g');
      let m: RegExpExecArray | null;
      while ((m = re.exec(nf))) {
        const i = m.index; const around = nf.slice(Math.max(0, i - 40), i + w.length + 20);
        hits.push(w); context.push(full.slice(Math.max(0, i - 40), i + w.length + 20).trim());
        if (/poate contine|urme|traces|may contain/.test(around)) traces = true; else found = true;
      }
    }
    return { level: found ? 'found' : traces ? 'traces' : 'none', allergen: a, hits: [...new Set(hits)], context: [...new Set(context)].slice(0, 3) };
  });
}
export const ALLERGEN_MSG = {
  found: 'Alergen identificat pe etichetă.',
  traces: 'Posibile urme declarate. Verifică ambalajul.',
  none: 'Nu am identificat alergenul în textul citit. Verifică manual eticheta completă.',
};
