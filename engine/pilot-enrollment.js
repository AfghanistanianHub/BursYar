// Production enrolment is a signed Firebase custom claim. The isolated review
// service instead uses a server-owned UID allowlist; no review enrolment can
// become a Firebase claim or be inherited from the production pilot.
export const REVIEW_EXTERNAL_URL='https://bursyar-release-review.onrender.com';
export const productionPilotEnrollment=user=>user?.bursyarDemo===true;

export function createPilotEnrollmentPolicy(env={}){
 const raw=env.BURSYAR_REVIEW_PILOT_UIDS_JSON;
 if(env.RENDER_EXTERNAL_URL!==REVIEW_EXTERNAL_URL){
  if(raw!==undefined)throw Error('Review pilot configuration forbidden outside isolated review');
  return productionPilotEnrollment;
 }
 if(env.BURSYAR_STORAGE_SCOPE!=='review')throw Error('Review pilot requires isolated review storage');
 let list=[];
 if(raw!==undefined){
  try{list=JSON.parse(raw);}catch{throw Error('Invalid review pilot UID list');}
 }
 if(!Array.isArray(list)||list.length>100||list.some(uid=>typeof uid!=='string'||!(/^[A-Za-z0-9_-]{1,128}$/).test(uid))||new Set(list).size!==list.length)throw Error('Invalid review pilot UID list');
 const allowed=new Set(list);
 return user=>user?.email_verified===true&&allowed.has(user.uid);
}
