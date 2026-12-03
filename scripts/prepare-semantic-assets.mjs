import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {copyFile, mkdir, rename, rm, stat} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const opus=process.argv.includes('--opus');
const output=join(root,opus?'artifacts/opus-models':'public/models');
const model=opus?'Xenova/opus-mt-en-mul':'Xenova/multilingual-e5-small';
const revision=opus?'e57f9759f8e1e9ed97067bfc11e53e1eab63e57e':'761b726dd34fb83930e26aab4e9ac3899aa1fa78';
const files=opus?{
 'config.json':'fc12f9f431b4fb8dae1f7776c7ad3f9a5cf0fd6321231e11b45e35a2b11730f3',
 'generation_config.json':'af75f05c2e4c9fc38166d3061f435b3aeb2abf288576090676ce8e3ee4595e46',
 'tokenizer.json':'988af0af5cab7758c7548320a8b76c6a264d1ddfeac61e3f08d38d04d7202d6e',
 'tokenizer_config.json':'2f651940d4cd828071a9c099392b49d31de6608aa328e885821f65b745d7ceb8',
 'onnx/encoder_model_quantized.onnx':'f10f49c2691043ba7cfd2a85d86f84dddda428d4209cf9b495f6e114b313737a',
 'onnx/decoder_model_merged_quantized.onnx':'35c4c88823c8fbe44aa57bbe8543abc0c0269f321cbf8075965fd697c9569caa',
}:{
 'config.json':'cb99455288675345e1a4f411438d5d0adbba5fbd3a67ea4fb03c015433b996c1',
 'tokenizer.json':'0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39',
 'tokenizer_config.json':'a1d6bc8734a6f635dc158508bef000f8e2e5a759c7d92f984b2c86e5ff53425b',
 'onnx/model_quantized.onnx':'f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193',
};
async function digest(path){
 const hash=createHash('sha256');
 for await(const chunk of createReadStream(path))hash.update(chunk);
 return hash.digest('hex');
}
let bytes=0;
for(const [file,expected] of Object.entries(files)){
 const target=join(output,model,file);
 await mkdir(dirname(target),{recursive:true});
 if(await digest(target).catch(()=>null)!==expected){
  const tmp=target+'.download';
  try{
   execFileSync('curl',['--fail','--location','--silent','--show-error','--max-time','180','--max-filesize',String(145*1024*1024),'-o',tmp,`https://huggingface.co/${model}/resolve/${revision}/${file}`],{stdio:'inherit'});
   if(await digest(tmp)!==expected)throw Error('Model asset integrity mismatch: '+file);
   await rename(tmp,target);
  }finally{await rm(tmp,{force:true});}
 }
 bytes+=(await stat(target)).size;
}

if(!opus){
 const require=createRequire(import.meta.url);
 const transformersRequire=createRequire(require.resolve('@huggingface/transformers'));
 const ortDist=dirname(transformersRequire.resolve('onnxruntime-web'));
 const ortOutput=join(output,'ort');
 await mkdir(ortOutput,{recursive:true});
 for(const file of ['ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm']){
  const source=join(ortDist,file);
  await copyFile(source,join(ortOutput,file));
  bytes+=(await stat(source)).size;
 }
}
console.log(`Prepared ${model} assets: ${(bytes/1048576).toFixed(1)} MiB.`);
