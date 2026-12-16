import {defineConfig} from 'vite';
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {join} from 'node:path';

// Stamp every build with the commit it came from. Vercel and GitHub Actions
// export the commit being deployed; a local build falls back to the checkout.
// Writing it into the HTML lets release-smoke compare the deployed frontend with
// the backend's /health commit instead of trusting a dashboard, which is what
// BY-04 requires. An unknown commit stamps "unknown" and fails the smoke check
// rather than being silently reported as a match.
function buildCommit(){
 const published=(process.env.VERCEL_GIT_COMMIT_SHA??process.env.GITHUB_SHA??'').trim().toLowerCase();
 if(/^[0-9a-f]{7,40}$/.test(published))return published;
 try{
  const local=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim().toLowerCase();
  return /^[0-9a-f]{7,40}$/.test(local)?local:'unknown';
 }catch{
  return 'unknown';
 }
}
const commit=buildCommit();

export default defineConfig({
 // Prebundle lazy visual dependencies in development so the first scroll or
 // map open does not trigger a page reload while a student is working.
 optimizeDeps:{include:['motion','motion/react','@xyflow/react','react-dom/client']},
 worker:{format:'es'},
 server:{proxy:{'/api':{target:'http://127.0.0.1:8080',changeOrigin:false},'/health':{target:'http://127.0.0.1:8080',changeOrigin:false}}},
 plugins:[{
  name:'bursyar-exclude-opus-experiment',
  apply:'build',
  configResolved(config){
   if(config.publicDir&&existsSync(join(config.publicDir,'models','Xenova','opus-mt-en-mul'))){
    throw Error('OPUS-MT is experimental. Move public/models/Xenova/opus-mt-en-mul outside public/ before building.');
   }
  }
 },{
  name:'bursyar-build-stamp',
  transformIndexHtml(html){return html.replace('</head>',`<meta name="bursyar-build" content="${commit}"/></head>`);}
 }]
});
