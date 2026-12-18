#!/usr/bin/env node
// Build-step installer for the mandatory local Presidio scanner. It uses the
// checked-in requirement file and verifies the installed analyzer, the runtime
// executable, and both synthetic scanner decisions before succeeding.
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {join,resolve} from 'node:path';

const root=resolve(process.cwd());
const requirement=resolve(root,'engine/requirements-presidio.txt');
const script=resolve(root,'engine/presidio_scan.py');
const venv=resolve(root,process.env.BURSYAR_PRESIDIO_VENV??'.bursyar-presidio');
const python=join(venv,'bin','python');
const env={...process.env,LANG:'C.UTF-8',PIP_DISABLE_PIP_VERSION_CHECK:'1',PIP_NO_INPUT:'1'};
const run=(command,args,options={})=>{
 const result=spawnSync(command,args,{cwd:root,stdio:'inherit',env,...options});
 if(result.error)throw result.error;
 if(result.status!==0)process.exit(result.status??1);
 return result;
};
const capture=(command,args,options={})=>{
 const result=run(command,args,{encoding:'utf8',stdio:['pipe','pipe','inherit'],...options});
 return result.stdout.trim();
};
if(!existsSync(requirement))throw Error('Missing engine/requirements-presidio.txt');
if(!existsSync(script))throw Error('Missing engine/presidio_scan.py');
run(process.env.BURSYAR_PRESIDIO_BOOTSTRAP_PYTHON??'python3',['-m','venv','--clear',venv]);
const pythonVersion=capture(python,['-I','-B','-c','import sys; print(sys.version_info.major, sys.version_info.minor, sys.version_info.micro)']).split(' ').map(Number);
const [major,minor]=pythonVersion;
if(major!==3||minor<9||minor>=14){
 console.error(`Presidio 2.2.360 requires Python >=3.9,<3.14; found ${pythonVersion.join('.')}.`);
 process.exit(1);
}
run(python,['-m','pip','install','--disable-pip-version-check','--no-cache-dir','--only-binary=:all:','-r',requirement]);
const analyzer=capture(python,['-I','-B','-c','from importlib.metadata import version; print(version("presidio-analyzer"))']);
if(analyzer!=='2.2.360'){
 console.error(`Expected presidio-analyzer==2.2.360; installed ${analyzer}.`);
 process.exit(1);
}
const scan=text=>capture(python,['-I','-B',script],{input:text}).trim();
if(scan('Postal address: 12 Example Street, Kabul.')!=='blocked'||scan('Applicants must provide an academic transcript.')!=='clear'){
 console.error('Presidio synthetic self-test failed; scanner remains unavailable.');
 process.exit(1);
}
console.log(`Presidio analyzer ${analyzer} installed with Python ${pythonVersion.join('.')}.`);
console.log(`Set BURSYAR_PRESIDIO_PYTHON=${python} for this service.`);
