// Mission 17 independent auth probe: exercises engine/auth.js identify/authenticate with synthetic tokens.
const R=process.argv[2];
const {identify,authenticate}=await import(`${R}/engine/auth.js`);
const P='demo-bursyar';
const base={aud:P,iss:`https://securetoken.google.com/${P}`};
const cases=[
 ['password, unverified, claim',{uid:'u1',...base,bursyarDemo:true,email_verified:false,firebase:{sign_in_provider:'password'}}],
 ['password, verified, claim',{uid:'u2',...base,bursyarDemo:true,email_verified:true,firebase:{sign_in_provider:'password'}}],
 ['password, verified, no claim',{uid:'u3',...base,email_verified:true,firebase:{sign_in_provider:'password'}}],
 ['google.com, verified, claim',{uid:'u4',...base,bursyarDemo:true,email_verified:true,firebase:{sign_in_provider:'google.com'}}],
 ['google.com, UNVERIFIED, claim',{uid:'u5',...base,bursyarDemo:true,email_verified:false,firebase:{sign_in_provider:'google.com'}}],
 ['github.com, unverified, claim',{uid:'u6',...base,bursyarDemo:true,email_verified:false,firebase:{sign_in_provider:'github.com'}}],
 ['custom token (no provider), claim',{uid:'u7',...base,bursyarDemo:true,firebase:{sign_in_provider:'custom'}}],
 ['anonymous, claim',{uid:'u8',...base,bursyarDemo:true,firebase:{sign_in_provider:'anonymous'}}],
 ['phone, claim',{uid:'u9',...base,bursyarDemo:true,firebase:{sign_in_provider:'phone'}}],
 ['wrong audience',{uid:'u10',aud:'other',iss:base.iss,bursyarDemo:true,email_verified:true,firebase:{sign_in_provider:'google.com'}}],
];
for(const [name,tok] of cases){
 const verify=async()=>tok;
 let id,auth;
 try{const r=await identify('Bearer x',verify,P);id=`enrolled=${r.enrolled} emailUnverified=${r.emailUnverified}`;}catch(e){id=`${e.status} ${e.code}`}
 try{await authenticate('Bearer x',verify,P);auth='ALLOW';}catch(e){auth=`${e.status} ${e.code}`}
 console.log(name.padEnd(36),'identify:',id.padEnd(36),'authenticate:',auth);
}
