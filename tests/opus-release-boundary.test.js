import assert from 'node:assert/strict';
import {access,mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {build} from 'vite';

test('the web build excludes the internal OPUS experiment and rejects legacy public weights', async () => {
 const root=await mkdtemp(join(tmpdir(),'bursyar-opus-release-'));
 const weights='Xenova/opus-mt-en-mul';
 const configFile=fileURLToPath(new URL('../vite.config.js',import.meta.url));
 const options={root,configFile,logLevel:'silent'};
 try{
  await writeFile(join(root,'index.html'),'<!doctype html><html><head></head><body>Fixture</body></html>');
  const experiment=join(root,'artifacts','opus-models',weights);
  const publicSearch=join(root,'public','models','Xenova','multilingual-e5-small');
  await mkdir(experiment,{recursive:true});
  await mkdir(publicSearch,{recursive:true});
  await writeFile(join(experiment,'model.onnx'),'synthetic');
  await writeFile(join(publicSearch,'model.onnx'),'synthetic');
  await build(options);
  await assert.rejects(access(join(root,'dist','models',weights)),{code:'ENOENT'});
  await access(join(root,'dist','models','Xenova','multilingual-e5-small','model.onnx'));
  await mkdir(join(root,'public','models',weights),{recursive:true});
  await assert.rejects(build(options),/OPUS-MT is experimental/);
 }finally{await rm(root,{recursive:true,force:true});}
});
