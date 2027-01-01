const MAX_BODY=65536;
const denied=()=>new Error('Unauthorized');
// Called only AFTER the Admin SDK has cryptographically verified the ID token.
// Read the caller's own account through Firebase's documented public REST API;
// no service-account key or administrative account-list access is required.
export function createFirebaseAccountCheck({projectId,webApiKey,fetchImpl=fetch,timeoutMs=5000,onFailure}) {
 if(typeof projectId!=='string'||!/^[a-z][a-z0-9-]{4,62}$/.test(projectId)||typeof webApiKey!=='string'||!/^[A-Za-z0-9_-]{10,200}$/.test(webApiKey)||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>10000)throw Error('Invalid Firebase account-check configuration');
 const endpoint='https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(webApiKey);
 const reject=(stage)=>{onFailure?.(stage);throw denied();};
 return async(token,claims)=>{
  if(typeof token!=='string'||!token||token.length>8192||!claims||claims.aud!==projectId||claims.iss!==`https://securetoken.google.com/${projectId}`||typeof claims.uid!=='string'||!claims.uid||claims.uid.length>128||claims.sub!==claims.uid||!Number.isSafeInteger(claims.auth_time)||claims.auth_time<0||claims.firebase?.tenant)reject('lookup_input');
  const controller=new AbortController();let reader,timer;
  const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(denied());},timeoutMs);});
  const lookup=async()=>{
   const response=await fetchImpl(endpoint,{method:'POST',redirect:'error',cache:'no-store',credentials:'omit',headers:{'content-type':'application/json'},body:JSON.stringify({idToken:token}),signal:controller.signal});
   const httpStage='lookup_http_'+response.status;
   if(!response.ok&&!onFailure)reject(httpStage);
   if(!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')??'')||!response.body)reject('lookup_response');
   reader=response.body.getReader();const chunks=[];let size=0;
   try{
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BODY)throw denied();chunks.push(value);}
   }finally{reader.releaseLock();reader=null;}
   const result=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(!response.ok){
    const message=typeof result?.error?.message==='string'?result.error.message:'';
    const category=message.match(/^(API_KEY_INVALID|API key not valid|PROJECT_NUMBER_MISMATCH|INVALID_ID_TOKEN|TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_API_KEY|OPERATION_NOT_ALLOWED|CONFIGURATION_NOT_FOUND|MISSING_ID_TOKEN)(?:$|[:. ])/i)?.[1];
    reject(category?httpStage+'_'+category.toUpperCase().replaceAll(' ','_'):httpStage);
   }
   if(!Array.isArray(result?.users)||result.users.length!==1)reject('lookup_account_count');
   const account=result.users[0];
   if(!account||account.localId!==claims.uid||(account.disabled!==undefined&&account.disabled!==false)||account.tenantId)reject('lookup_account_state');
   // Active-provider validation (A49-09). A refresh token can outlive the
   // provider that issued it: when an unverified password account is merged
   // into Google, Firebase accepts the old password session and even reports
   // email_verified:true, while the account's active providers list only
   // google.com. Require the token's sign-in provider to still be an active
   // provider of this exact account.
   const signInProvider=claims.firebase?.sign_in_provider;
   if(typeof signInProvider!=='string'||!signInProvider)reject('lookup_provider_claim');
   const activeProviders=Array.isArray(account.providerUserInfo)?account.providerUserInfo.map(entry=>entry?.providerId).filter(provider=>typeof provider==='string'):[];
   if(!activeProviders.includes(signInProvider))reject('lookup_provider_mismatch');
   if(typeof account.validSince!=='string'||!/^\d+$/.test(account.validSince))reject('lookup_revocation_metadata');
   const validSince=Number(account.validSince);
   if(!Number.isSafeInteger(validSince)||validSince<0||claims.auth_time<validSince)reject('lookup_revoked');
  };
  try{await Promise.race([lookup(),deadline]);}catch{throw denied();}
  finally{clearTimeout(timer);controller.abort();if(reader){reader.cancel().catch(()=>{});}}
 };
}
