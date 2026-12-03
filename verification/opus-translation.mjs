import {fileURLToPath} from 'node:url';
import {AutoModelForSeq2SeqLM, AutoTokenizer, Tensor, env} from '@huggingface/transformers';

env.allowLocalModels=true;
env.allowRemoteModels=false;
env.localModelPath=fileURLToPath(new URL('../artifacts/opus-models/',import.meta.url));
const model='Xenova/opus-mt-en-mul';
const tokenizer=await AutoTokenizer.from_pretrained(model);
const translator=await AutoModelForSeq2SeqLM.from_pretrained(model,{device:'cpu',dtype:'q8'});
const fixtures=[
 {id:'deadline',text:'Applicants must submit their transcripts by 15 January 2027.'},
 {id:'fee',text:'The university does not charge an application fee.'},
];
const languageChecks={
 pes:{month:/ژانویه|جنوری/u,fee:/هزینه|فیس|کارمزد/u,negative:/ندارد|نمی|بدون|نیست/u},
 pus:{month:/جنوري|جنورۍ/u,fee:/فیس|فيس|لګښت/u,negative:/نه|نشته|پرته/u},
};
const normalize=text=>text.replace(/[۰-۹٠-٩]/gu,c=>String(c.codePointAt(0)&15));

try{
 let passed=true;
 for(const [language,checks] of Object.entries(languageChecks)){
  const code=tokenizer._tokenizer.token_to_id('>>'+language+'<<');
  if(!Number.isInteger(code))throw Error('Missing OPUS-MT language token');
  for(const fixture of fixtures){
   const ids=BigInt64Array.from([BigInt(code),...tokenizer(fixture.text).input_ids.data]);
   const mask=BigInt64Array.from(ids,()=>1n);
   const output=await translator.generate({
    input_ids:new Tensor('int64',ids,[1,ids.length]),
    attention_mask:new Tensor('int64',mask,[1,ids.length]),
    max_new_tokens:100,
    num_beams:1,
   });
   const [translation]=tokenizer.batch_decode(output,{skip_special_tokens:true});
   const rendered=normalize(translation);
   const valid=fixture.id==='deadline'
    ? /\b15\b/u.test(rendered)&&/\b2027\b/u.test(rendered)&&checks.month.test(rendered)
    : checks.fee.test(rendered)&&checks.negative.test(rendered);
   console.log(JSON.stringify({language,fixture:fixture.id,valid,translation}));
   passed&&=valid;
  }
 }
 if(!passed)process.exitCode=1;
}finally{
 await translator.dispose();
}
