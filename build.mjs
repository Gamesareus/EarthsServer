import * as esbuild from 'esbuild';
await esbuild.build({ entryPoints: ['src/planet.js'], bundle: true, format: 'iife', minify: true, outfile: 'site/planet.bundle.js', legalComments: 'eof' });
console.log('built site/planet.bundle.js');
