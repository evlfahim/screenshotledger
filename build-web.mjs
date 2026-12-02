import { build } from 'esbuild';
import { cp } from 'node:fs/promises';

await build({
  entryPoints: ['web/app.js'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  outfile: 'web/bundle.js',
  logLevel: 'info',
});
console.log('web bundle built');
