import assert from 'node:assert/strict';
import test from 'node:test';
import {createPresidioGuard,describePresidioReadiness} from '../presidio.js';

test('configured scanner rejects an invalid executable or failed child process', async () => {
 assert.throws(()=>createPresidioGuard('python'));
 const guard=createPresidioGuard('/nonexistent/bursyar-python');
 await assert.rejects(guard('Synthetic scholarship requirements.'));
});

test('scanner readiness reports only fixed synthetic self-test results', async () => {
 const seen=[];
 const guard=async text=>{
  seen.push(text);
  return text.includes('synthetic.readiness@example.test');
 };
 assert.deepEqual(await describePresidioReadiness(guard),{state:'ready',configured:true,reason:'synthetic_self_test_passed'});
 assert.equal(seen.length,2);
 assert.match(seen[0],/synthetic\.readiness@example\.test/);
 assert.equal(seen[1],'Applicants must provide an academic transcript.');
 assert.deepEqual(await describePresidioReadiness(undefined),{state:'unavailable',configured:false,reason:'not_configured'});
 assert.deepEqual(await describePresidioReadiness(undefined,{configured:true,configurationInvalid:true}),{state:'unavailable',configured:true,reason:'configuration_invalid'});
 for(const [failing,reason] of [
  [async()=>{throw Error('/opt/private/venv/bin/python');},'scanner_unavailable'],
  [async()=>false,'self_test_failed'],
  [async()=>true,'self_test_failed'],
  [async()=>'clear','self_test_failed'],
 ]){
  const result=await describePresidioReadiness(failing);
  assert.equal(result.state,'unavailable');
  assert.equal(result.configured,true);
  assert.equal(result.reason,reason);
  assert.ok(!JSON.stringify(result).includes('/opt/private'));
 }
 assert.deepEqual(await describePresidioReadiness(async()=>{throw Error('spawn ENOENT');}),{state:'unavailable',configured:true,reason:'scanner_unavailable'});
});

test('real Presidio patterns detect synthetic English, Dari and Pashto details', {
 skip:!process.env.BURSYAR_TEST_PRESIDIO_PYTHON,
},async()=>{
 const guard=createPresidioGuard(process.env.BURSYAR_TEST_PRESIDIO_PYTHON);
 if(process.env.BURSYAR_PRESIDIO_PYTHON){
  const configured=createPresidioGuard(process.env.BURSYAR_PRESIDIO_PYTHON);
  assert.deepEqual(await describePresidioReadiness(configured),{state:'ready',configured:true,reason:'synthetic_self_test_passed'});
 }
 const blocked=[
  'Send the letter to sample@example.test. The scholarship deadline is January 10.',
  'شماره پاسپورت: AB۱۲۳۴۵۶. مهلت ارسال مدارک تا ۳۰ نوامبر است.',
  'د اړیکې شمېره: ۰۷۰۰ ۱۲۳ ۴۵۶. غوښتنلیک باید پر وخت وسپارل شي.',
  'Date of birth: 2004-05-12. The scholarship deadline is January 10.',
  'Full name: Zarmeena Synthetic. The deadline is 2027-01-15.',
  'Home address: 12 Example Street, Kabul, Afghanistan.',
  'Tazkira number: 1403123456789. The deadline is 2027-01-15.',
  'تاریخ تولد: ۱۳۸۳/۰۲/۲۲. مهلت ثبت درخواست ۳۰ نوامبر است.',
  'نام کامل: زرمینه نمونه. مهلت ثبت درخواست ۳۰ نوامبر است.',
  'نشانی منزل: سرک ۱۲، کابل، افغانستان.',
  'شماره تذکره: ۱۴۰۳۱۲۳۴۵۶۷۸۹. مهلت ثبت درخواست ۳۰ نوامبر است.',
  'د زیږون نېټه: ۱۳۸۳/۰۲/۲۲. غوښتنلیک باید پر وخت وسپارل شي.',
  'بشپړ نوم: زرمینه بېلګه. غوښتنلیک باید پر وخت وسپارل شي.',
  'کور پته: د ۱۲ سرک، کابل، افغانستان.',
  'د تذکرې شمېره: ۱۴۰۳۱۲۳۴۵۶۷۸۹. غوښتنلیک باید پر وخت وسپارل شي.',
 ];
 for(const text of blocked)assert.equal(await guard(text),true,text);
 for(const text of [
  'Applicants must provide a transcript. IELTS 6.5 and GPA 3.4/4. Deadline: 2027-01-15.',
  'Date of submission: 2027-01-15. The scholarship name is Synthetic Award.',
  'Institute address: 12 University Road, Kabul. Applications close January 10.',
  'Address the essay prompt in no more than 500 words. The deadline is January 10.',
  'A Tazkira may be requested later. The deadline is 2027-01-15.',
  'متقاضیان باید ریزنمرات داشته باشند. آخرین مهلت ثبت درخواست ۳۰ نوامبر است.',
  'غوښتونکي باید د زده کړو اسناد ولري. غوښتنلیک باید پر وخت وسپارل شي.',
  'نام بورسیه: نمونه. مهلت ثبت درخواست ۳۰ نوامبر است.',
  'د بورس نوم: بېلګه. غوښتنلیک باید پر وخت وسپارل شي.',
 ])assert.equal(await guard(text),false,text);
});
