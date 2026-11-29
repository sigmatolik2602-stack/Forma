import {build} from 'esbuild';
import {copyFile,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';

const require=createRequire(import.meta.url);
const pdfBase=dirname(require.resolve('pdfjs-dist/package.json'));
const destination='frontend/vendor';
await mkdir(destination,{recursive:true});
await Promise.all([
  build({entryPoints:['client/flow.js'],bundle:true,minify:true,format:'iife',outfile:join(destination,'flow.js')}),
  ...['pdf.min.mjs','pdf.worker.min.mjs'].map(name=>copyFile(join(pdfBase,'build',name),join(destination,name)))
]);
