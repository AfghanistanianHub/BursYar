import {awaitAccount} from './account-scope.js';
import {getInferenceToken} from './auth.js';
import {documentRequest} from './document-request.js';

const fields = ['givenName', 'familyName', 'nationality', 'residenceCountry'];
const copy = {
 en: {
  heading: 'Personal details', intro: 'All fields are optional. Your details are private to your account.',
  labels: ['Given name', 'Family name', 'Nationality', 'Country of residence'],
  consent: 'Save these details to my account', save: 'Save details', retry: 'Reload details',
  loading: 'Loading your details…', saving: 'Saving…', saved: 'Details saved.',
  loadError: 'Could not load your details. Try again.',
  saveError: 'Could not confirm the save. You can retry or reopen Account to check.',
 },
 fa: {
  heading: 'مشخصات شخصی', intro: 'همهٔ فیلدها اختیاری‌اند. این اطلاعات فقط در حساب خودتان در دسترس است.',
  labels: ['نام', 'نام خانوادگی', 'تابعیت', 'کشور محل اقامت'],
  consent: 'این مشخصات در حساب من ذخیره شود', save: 'ذخیرهٔ مشخصات', retry: 'بارگذاری دوباره',
  loading: 'در حال بارگذاری مشخصات…', saving: 'در حال ذخیره…', saved: 'مشخصات ذخیره شد.',
  loadError: 'بارگذاری مشخصات انجام نشد. دوباره تلاش کنید.',
  saveError: 'ذخیرهٔ مشخصات تأیید نشد. دوباره تلاش کنید یا برای بررسی، بخش حساب را دوباره باز کنید.',
 },
 ps: {
  heading: 'شخصي معلومات', intro: 'ټولې خانې اختیاري دي. دا معلومات یوازې ستاسو په خپل حساب کې د لاسرسي وړ دي.',
  labels: ['نوم', 'تخلص', 'تابعیت', 'د اوسېدو هېواد'],
  consent: 'دا معلومات زما په حساب کې خوندي کړئ', save: 'معلومات خوندي کړئ', retry: 'بیا پورته کړئ',
  loading: 'معلومات پورته کېږي…', saving: 'خوندي کېږي…', saved: 'معلومات خوندي شول.',
  loadError: 'معلومات پورته نه شول. بیا هڅه وکړئ.',
  saveError: 'د معلوماتو خوندي کېدل تایید نه شول. بیا هڅه وکړئ یا د کتلو لپاره خپل حساب بېرته پرانیزئ.',
 },
};

export function mountPersonalDetails(root, {language, signIn}) {
 const t = copy[language] ?? copy.en;
 root.innerHTML = `<section class="dashboard-privacy dashboard-personal-details" aria-labelledby="personal-details-title">
  <h2 id="personal-details-title">${t.heading}</h2>
  <p>${t.intro}</p>
  <form>
   <fieldset disabled>
    <div class="personal-details-fields">
     ${fields.map((field, index) => `<label>${t.labels[index]}
      <input name="${field}" dir="auto" maxlength="120"${index === 0 ? ' autocomplete="given-name"' : index === 1 ? ' autocomplete="family-name"' : ''}>
     </label>`).join('')}
    </div>
    <label class="personal-details-consent"><input type="checkbox" required> ${t.consent}</label>
    <button class="dashboard-action" type="submit">${t.save}</button>
   </fieldset>
  </form>
  <div><button class="dashboard-action" type="button" hidden>${t.retry}</button></div>
  <p role="status"></p>
 </section>`;
 const form = root.querySelector('form');
 const fieldset = form.querySelector('fieldset');
 const consent = form.querySelector('[type=checkbox]');
 const retry = root.querySelector('[type=button]');
 const status = root.querySelector('[role=status]');
 let owner;
 let baseline;

 function apply(values) {
  baseline = values;
  for (const field of fields) form.elements.namedItem(field).value = values[field] ?? '';
 }

 async function request(account, options) {
  const token = await getInferenceToken();
  if (!root.isConnected || await awaitAccount() !== account) return;
  const values = await documentRequest('/api/profile/personal', {token, ...options});
  if (root.isConnected && await awaitAccount() === account) return values;
 }

 async function load() {
  retry.hidden = true;
  fieldset.disabled = true;
  status.textContent = t.loading;
  try {
   owner = await awaitAccount();
   if (!owner) {
    status.textContent = signIn || t.loadError;
    retry.hidden = false;
    return;
   }
   const values = await request(owner);
   if (!values) return;
   apply(values);
   fieldset.disabled = false;
   status.textContent = '';
  } catch {
   status.textContent = t.loadError;
   retry.hidden = false;
  }
 }
 retry.addEventListener('click', load);
 form.addEventListener('submit', async event => {
  event.preventDefault();
  if (fieldset.disabled || !consent.checked) return;
  const values = {};
  for (const field of fields) {
   const next = form.elements.namedItem(field).value.trim();
   if (next !== (baseline[field] ?? '')) values[field] = next || null;
  }
  if (Object.keys(values).length === 0) {
   consent.checked = false;
   status.textContent = '';
   return;
  }
  fieldset.disabled = true;
  status.textContent = t.saving;
  try {
   const saved = await request(owner, {method: 'PUT', body: {consent: true, values}});
   if (!saved) return;
   apply(saved);
   consent.checked = false;
   status.textContent = t.saved;
  } catch {
   status.textContent = t.saveError;
  } finally {
   if (root.isConnected && await awaitAccount() === owner) fieldset.disabled = false;
  }
 });
 void load();
}
