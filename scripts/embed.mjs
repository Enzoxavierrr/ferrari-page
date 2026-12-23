// Gera assets/model/embed.js: os mesmos arquivos em texto, para a página abrir com dois cliques.
// Em file:// o navegador não deixa o fetch ler arquivos; um <script> ele deixa.
// A fonte vai junto porque o Safari não a carrega em file://. Trocou algum destes arquivos? Rode `npm run embed`.
import { readFileSync, writeFileSync } from 'node:fs';

const dir = new URL('../assets/model/', import.meta.url);
const b64 = (file) => readFileSync(new URL(file, dir)).toString('base64');

writeFileSync(
  new URL('embed.js', dir),
  `window.__EMBED__={glb:"${b64('458.glb')}",wind:"${b64('wind.bin')}",shadow:"data:image/webp;base64,${b64('shadow.webp')}",font:"${b64('../fonts/anybody-latin.woff2')}"};`,
);
