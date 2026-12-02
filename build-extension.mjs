import { build } from 'esbuild';

for (const entry of ['extension/background.js', 'extension/popup.js']) {
  const out = entry.replace('extension/', 'extension/dist/');
  await build({
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    target: 'es2022',
    outfile: out,
    logLevel: 'info',
  });
}
console.log('extension bundle built');
