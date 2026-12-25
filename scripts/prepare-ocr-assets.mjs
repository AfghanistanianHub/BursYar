// Copies the pinned OCR runtime into public/ocr so the browser loads the worker,
// the WebAssembly core and the language data from BursYar's own origin.
// Nothing is fetched from a third-party CDN at runtime.
//
// Runs automatically before `npm run dev` and `npm run build` (npm pre-scripts).
// The generated directory is not committed; package-lock.json pins the bytes.
// Run manually with: npm run prepare:ocr
import {createHash,randomUUID} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {OCR_MODEL_SET as modelSet} from '../src/ocr-model.js';

const root=dirname(dirname(fileURLToPath(import.meta.url)));
const outDir=join(root,'public','ocr');
const languages=['eng','fas','pus'];
// tesseract.js 5.x defaults to OEM.LSTM_ONLY, so the LSTM core is the one it
// loads. The SIMD build is preferred and the plain build is its fallback for
// browsers without WebAssembly SIMD.
const coreFiles=[
 'tesseract-core-simd-lstm.wasm.js',
 'tesseract-core-simd-lstm.wasm',
 'tesseract-core-lstm.wasm.js',
 'tesseract-core-lstm.wasm'
];
// The compact best_int models scored the same as the full 4.0.0 set on every
// Mission 38 benchmark field, at half the download. The larger set made a first
// photo time out on slow connections (audit/mission39, D-04).
// The set is named in src/ocr-model.js, which also names the browser's copy.
const assets=[
 {from:'node_modules/tesseract.js/dist/tesseract.esm.min.js',to:'tesseract.esm.min.js'},
 {from:'node_modules/tesseract.js/dist/worker.min.js',to:'worker.min.js'},
 ...coreFiles.map(file=>({from:`node_modules/tesseract.js-core/${file}`,to:file})),
 ...languages.map(language=>({from:`node_modules/@tesseract.js-data/${language}/${modelSet}/${language}.traineddata.gz`,to:`lang/${language}.traineddata.gz`}))
];

const missing=assets.filter(asset=>!existsSync(join(root,asset.from)));
if(missing.length){
 console.error('OCR assets missing. Run `npm ci` first.\n'+missing.map(asset=>`  - ${asset.from}`).join('\n'));
 process.exit(1);
}

// Validate the exact models before replacing any previously prepared assets.
for(const asset of assets.filter(asset=>asset.to.endsWith('.traineddata.gz'))){
 const model=gunzipSync(readFileSync(join(root,asset.from)),{maxOutputLength:64*1024*1024});
 if(model.length===0)throw new Error(`Empty OCR model: ${asset.from}`);
}

// Prebuild and pretest can run concurrently against the same output directory.
function publish(target,contents){
 const temporary=`${target}.${randomUUID()}.tmp`;
 try{
  writeFileSync(temporary,contents);
  renameSync(temporary,target);
 }finally{
  rmSync(temporary,{force:true});
 }
}

mkdirSync(join(outDir,'lang'),{recursive:true});
const manifest={generatedBy:'scripts/prepare-ocr-assets.mjs',servedFrom:'/ocr/',modelSet,packages:{},files:[]};
for(const asset of assets){
 const contents=readFileSync(join(root,asset.from));
 publish(join(outDir,asset.to),contents);
 manifest.files.push({
  path:asset.to,
  bytes:contents.length,
  sha256:createHash('sha256').update(contents).digest('hex')
 });
 const pkg=asset.from.startsWith('node_modules/@')?asset.from.split('/').slice(1,3).join('/'):asset.from.split('/')[1];
 manifest.packages[pkg]=JSON.parse(readFileSync(join(root,'node_modules',pkg,'package.json'),'utf8')).version;
}
publish(join(outDir,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
const total=manifest.files.reduce((sum,file)=>sum+file.bytes,0);
console.log(`OCR assets prepared in public/ocr: ${manifest.files.length} files, ${(total/1048576).toFixed(1)} MiB`);
for(const [pkg,version] of Object.entries(manifest.packages))console.log(`  ${pkg}@${version}`);
