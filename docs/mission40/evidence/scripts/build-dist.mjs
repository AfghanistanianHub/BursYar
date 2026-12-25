import {pathToFileURL} from 'node:url';import {join} from 'node:path';import {auth} from './ui-harness.mjs';
const [,,root,out]=process.argv;process.chdir(root);const {build}=await import(pathToFileURL(join(root,'node_modules/vite/dist/node/index.js')).href);
await build({root,logLevel:'warn',build:{outDir:out,emptyOutDir:true},plugins:[{name:'stub-auth',enforce:'pre',load(id){if(id.split('?')[0]===join(root,'src/auth.js'))return auth;}}]});
