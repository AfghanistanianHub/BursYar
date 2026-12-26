import test from 'node:test';
import assert from 'node:assert/strict';
import {createPilotEnrollmentPolicy, REVIEW_EXTERNAL_URL} from '../engine/pilot-enrollment.js';
const review={RENDER_EXTERNAL_URL:REVIEW_EXTERNAL_URL,BURSYAR_STORAGE_SCOPE:'review'};
const verified={uid:'synthetic-A',email_verified:true};
test('review-only UID cannot enrol in production and production claim does not enrol in review',()=>{
 const production=createPilotEnrollmentPolicy({});
 const pilot=createPilotEnrollmentPolicy({...review,BURSYAR_REVIEW_PILOT_UIDS_JSON:'["synthetic-A"]'});
 assert.equal(pilot(verified),true);
 assert.equal(production(verified),false);
 assert.equal(production({...verified,bursyarDemo:true}),true);
 assert.equal(pilot({uid:'synthetic-B',email_verified:true,bursyarDemo:true}),false);
 assert.equal(pilot({...verified,email_verified:false}),false);
 assert.equal(pilot({...verified,email_verified:'true'}),false);
 assert.equal(pilot({uid:'synthetic-A'}),false);
 assert.equal(pilot({uid:'synthetic-B',email_verified:true,bursyarReviewDemo:true}),false);
});
test('review default and removal deny by default even with production claim',()=>{
 for(const policy of [createPilotEnrollmentPolicy(review),createPilotEnrollmentPolicy({...review,BURSYAR_REVIEW_PILOT_UIDS_JSON:'[]'})]){
  assert.equal(policy({...verified,bursyarDemo:true}),false);
 }
});
test('review-only configuration cannot be used outside exact service and scope',()=>{
 for(const env of [{BURSYAR_STORAGE_SCOPE:'review'},{RENDER_EXTERNAL_URL:'https://bursyar-api.onrender.com',BURSYAR_STORAGE_SCOPE:'review'},{RENDER_EXTERNAL_URL:REVIEW_EXTERNAL_URL,BURSYAR_STORAGE_SCOPE:'production'}, {RENDER_EXTERNAL_URL:REVIEW_EXTERNAL_URL}]){
  assert.throws(()=>createPilotEnrollmentPolicy({...env,BURSYAR_REVIEW_PILOT_UIDS_JSON:'["synthetic-A"]'}));
 }
 for(const raw of ['', 'null','{}','[""]','["synthetic-A","synthetic-A"]','[1]','["*"]','["synthetic A"]',JSON.stringify(Array.from({length:101},(_,i)=>'uid'+i))]){
  assert.throws(()=>createPilotEnrollmentPolicy({...review,BURSYAR_REVIEW_PILOT_UIDS_JSON:raw}));
 }
});
