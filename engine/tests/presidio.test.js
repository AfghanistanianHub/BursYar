import assert from 'node:assert/strict';
import test from 'node:test';
import {createPresidioGuard} from '../presidio.js';

test('configured scanner rejects an invalid executable or failed child process', async () => {
 assert.throws(()=>createPresidioGuard('python'));
 const guard=createPresidioGuard('/nonexistent/bursyar-python');
 await assert.rejects(guard('Synthetic scholarship requirements.'));
});

test('real Presidio patterns detect synthetic English, Dari and Pashto details', {
 skip:!process.env.BURSYAR_TEST_PRESIDIO_PYTHON,
},async()=>{
 const guard=createPresidioGuard(process.env.BURSYAR_TEST_PRESIDIO_PYTHON);
 for(const text of [
  'Send the letter to sample@example.test. The scholarship deadline is January 10.',
  'شماره پاسپورت: AB۱۲۳۴۵۶. مهلت ارسال مدارک تا ۳۰ نوامبر است.',
  'د اړیکې شمېره: ۰۷۰۰ ۱۲۳ ۴۵۶. غوښتنلیک باید پر وخت وسپارل شي.',
 ])assert.equal(await guard(text),true);
 assert.equal(await guard('Applicants must provide a transcript. IELTS 6.5 and GPA 3.4/4. Deadline: 2027-01-15.'),false);
});
