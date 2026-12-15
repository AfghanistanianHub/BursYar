// Records are provisioned by a trusted verification/administration process, never
// by a browser endpoint. Read on every request so revocation takes effect at once.
// UA is conservatively denied until a trusted subnational geolocation decision
// can distinguish the restricted Crimea/Donetsk/Luhansk territories.
const metaRestricted=new Set(['AF','BY','KH','CN','HK','MO','CU','ER','ET','HT','IR','IQ','LY','MM','NI','KP','PK','RU','SO','SY','VE','EH','UA']);
// A refusal names the first check that failed, and whether the record came from
// an administrator or from the student's own consent, so an operator can see why
// a request was refused. It never carries the uid, the record or the country.
class PolicyNotCleared extends Error{
 constructor(reason,record){super('Policy not cleared');this.reason=reason;this.source=record?(record.selfDeclared===true?'self_declared':'admin'):null;this.provider=typeof record?.provider==='string'?record.provider:null;}
}
function firstFailure({record,p,uid,subjectId,current}){
 if(!record)return 'record_missing';
 if(record.uid!==uid||record.subjectId!==(subjectId??uid))return 'record_subject_mismatch';
 if(record.revoked===true)return 'record_revoked';
 if(!Number.isSafeInteger(record.verifiedAt)||record.verifiedAt>current)return 'record_verified_at_invalid';
 if(!Number.isSafeInteger(record.expiresAt)||record.expiresAt<=current)return 'record_expired';
 if(record.expiresAt-record.verifiedAt>86400000)return 'record_longer_than_24h';
 if(!p)return 'provider_not_configured';
 if(p.enabled!==true)return 'provider_disabled';
 if(p.termsReviewed!==true||p.privacyReviewed!==true)return 'provider_terms_not_reviewed';
 if(!Number.isSafeInteger(p.termsValidUntil)||p.termsValidUntil<=current)return 'provider_terms_expired';
 if(p.audience!=='adult_only'&&p.provider!=='self_hosted')return 'provider_audience';
 if(!Array.isArray(p.regions)||!p.regions.includes(record.country)||!/^[A-Z]{2}$/.test(record.country??''))return 'region_not_allowed';
 if(p.provider==='meta'&&metaRestricted.has(record.country))return 'region_restricted_for_provider';
 if(record.jurisdictionDecision!=='allowed'||record.locationVerified!==true)return 'location_not_cleared';
 if(record.ageVerified!==true||record.subjectAgeVerified!==true)return 'age_not_verified';
 if(record.consent?.active!==true||record.consent.version!==p.consentVersion||record.consent.provider!==p.provider||record.consent.subjectId!==record.subjectId)return 'consent_not_current';
 if(!Array.isArray(p.models)||!p.models.includes(p.model))return 'provider_model_not_listed';
 if(p.provider!==record.provider)return 'provider_mismatch';
 if(!Number.isSafeInteger(p.maxReservationUnits)||p.maxReservationUnits<1)return 'provider_reservation_limit';
 if(!Array.isArray(p.dataClasses)||!p.dataClasses.includes('user_content'))return 'provider_data_class';
 return null;
}
export function createTrustedPolicyResolver({loadRecord,providers,now=Date.now}) {
 if(typeof loadRecord!=='function'||!providers)throw Error('Trusted policy configuration required');
 return async({uid,subjectId=null})=>{
  let record;
  try{record=await loadRecord(uid,subjectId);}catch{throw new PolicyNotCleared('records_unavailable',null);}
  const p=providers[record?.provider];
  const reason=firstFailure({record,p,uid,subjectId,current:now()});
  if(reason)throw new PolicyNotCleared(reason,record);
  return Object.freeze({provider:p.provider,model:p.model,userAgeBand:record.userAgeBand,subjectAgeBand:record.subjectAgeBand,
   audience:p.audience,locationDecision:'allowed',consentVerified:true,dataClass:'user_content',
   noTrainingContract:p.noTrainingContract===true,selfHostedLegalReview:p.legalReviewed===true,
   selfHostedSecurityReview:p.securityReviewed===true,maxReservationUnits:p.maxReservationUnits});
 };
}
