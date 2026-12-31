// Server-controlled enrollment (M30-PUB-01).
//
//   closed_pilot  the default. Production accepts only the signed bursyarDemo
//                 claim; the isolated review service accepts only its UID list.
//   public_beta   any account that proves a verified email address through an
//                 approved sign-in provider. No custom claim is read or granted.
//
// Public beta needs three independent things: the mode, a confirmation naming
// the exact approved policy version, and that approval recorded in the build
// (legal-status.js). Anything missing, misspelled or contradictory falls back to
// the closed pilot. It deliberately does not stop the process: on a host that
// keeps the previous release running when a new one fails to start, a typing
// mistake made while closing the beta would otherwise leave it open.
import {createPilotEnrollmentPolicy,REVIEW_EXTERNAL_URL} from './pilot-enrollment.js';
import {isLegalTextApproved,legalStatus} from './legal-status.js';
export const ENROLLMENT_MODES=Object.freeze(['closed_pilot','public_beta']);
// Exact Firebase sign_in_provider values. Google and email/password are the only
// approved providers; a provider enabled by accident in the Firebase console
// does not become a way in.
export const APPROVED_PROVIDERS=Object.freeze(['google.com','password']);

export const isVerifiedApprovedAccount=user=>user?.email_verified===true
 &&typeof user.email==='string'&&user.email.length>2
 &&APPROVED_PROVIDERS.includes(user.firebase?.sign_in_provider);

const policy=(decide,details)=>Object.freeze(Object.assign(user=>decide(user)===true,details));

export function createEnrollmentPolicy(env={},{legal=legalStatus}={}){
 // Always constructed first, so its own review/production checks still run and
 // a review allowlist outside the review service still stops startup.
 const closed=createPilotEnrollmentPolicy(env);
 const stayClosed=reason=>policy(closed,{mode:'closed_pilot',reason,configurationValid:reason==='default'||reason==='configured'});
 const requested=env.BURSYAR_ENROLLMENT_MODE;
 if(requested===undefined)return stayClosed('default');
 if(requested==='closed_pilot')return stayClosed('configured');
 if(requested!=='public_beta')return stayClosed('invalid_mode');
 // The review allowlist can never widen into public access.
 if(env.RENDER_EXTERNAL_URL===REVIEW_EXTERNAL_URL||env.BURSYAR_STORAGE_SCOPE==='review')return stayClosed('review_environment');
 if(!isLegalTextApproved(legal))return stayClosed('policy_text_not_approved');
 if(env.BURSYAR_PUBLIC_BETA_POLICY_VERSION!==legal.version)return stayClosed('policy_version_not_confirmed');
 return policy(isVerifiedApprovedAccount,{mode:'public_beta',reason:'configured',configurationValid:true});
}
// Safe for /health: names the mode and why, never an account or an identifier.
export const describeEnrollment=value=>Object.freeze({mode:value?.mode==='public_beta'?'public_beta':'closed_pilot',reason:value?.reason??'default',configurationValid:value?.configurationValid!==false});
