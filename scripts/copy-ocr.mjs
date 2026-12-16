// Copiază în public/ocr fișierele necesare pentru citirea locală (Tesseract), ca aplicația să nu depindă de CDN-uri.
import { cpSync, mkdirSync, existsSync } from 'node:fs';
const out = 'public/ocr';
mkdirSync(out, { recursive: true });
const files = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ...['tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js'].map((f) => [`node_modules/tesseract.js-core/${f}`, f]),
  ['node_modules/@tesseract.js-data/ron/4.0.0_best_int/ron.traineddata.gz', 'ron.traineddata.gz'],
  ['node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'eng.traineddata.gz'],
];
for (const [from, to] of files) { if (!existsSync(from)) throw new Error('Lipsește ' + from); cpSync(from, `${out}/${to}`); }
console.log('OCR: fișiere copiate în', out);
