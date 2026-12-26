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
  account: 'Your account', google: 'Google account', noGoogle: 'Your Google account did not share a name.',
  accountName: 'Account name', noAccountName: 'This account has no display name yet.',
  accountNote: 'Your display name is only shown here. BursYar does not copy it into your personal details.',
  saved_name: 'Name in BursYar', noName: 'No name saved yet.', addName: 'Add your name', checking: 'Checking…', unknownName: 'Could not be checked.',
  googleNote: 'Your Google name is only shown here. BursYar does not copy it into your details.',
 },
 fa: {
  heading: 'مشخصات شخصی', intro: 'همهٔ فیلدها اختیاری‌اند. این اطلاعات فقط در حساب خودتان در دسترس است.',
  labels: ['نام', 'نام خانوادگی', 'تابعیت', 'کشور محل اقامت'],
  consent: 'این مشخصات در حساب من ذخیره شود', save: 'ذخیرهٔ مشخصات', retry: 'بارگذاری دوباره',
  loading: 'در حال بارگذاری مشخصات…', saving: 'در حال ذخیره…', saved: 'مشخصات ذخیره شد.',
  loadError: 'بارگذاری مشخصات انجام نشد. دوباره تلاش کنید.',
  saveError: 'ذخیرهٔ مشخصات تأیید نشد. دوباره تلاش کنید یا برای بررسی، بخش حساب را دوباره باز کنید.',
  account: 'حساب شما', google: 'حساب گوگل', noGoogle: 'حساب گوگل شما نامی ارائه نکرده است.',
  accountName: 'نام حساب', noAccountName: 'این حساب هنوز نام نمایشی ندارد.',
  accountNote: 'نام نمایشی شما فقط اینجا دیده می‌شود و در مشخصات شخصی شما کپی نمی‌شود.',
  saved_name: 'نام در بورس‌یار', noName: 'هنوز نامی ذخیره نشده است.', addName: 'نام خود را اضافه کنید', checking: 'در حال بررسی…', unknownName: 'بررسی نشد.',
  googleNote: 'نام گوگل شما فقط اینجا نمایش داده می‌شود و در مشخصات شما کپی نمی‌شود.',
 },
 ps: {
  heading: 'شخصي معلومات', intro: 'ټولې خانې اختیاري دي. دا معلومات یوازې ستاسو په خپل حساب کې د لاسرسي وړ دي.',
  labels: ['نوم', 'تخلص', 'تابعیت', 'د اوسېدو هېواد'],
  consent: 'دا معلومات زما په حساب کې خوندي کړئ', save: 'معلومات خوندي کړئ', retry: 'بیا پورته کړئ',
  loading: 'معلومات پورته کېږي…', saving: 'خوندي کېږي…', saved: 'معلومات خوندي شول.',
  loadError: 'معلومات پورته نه شول. بیا هڅه وکړئ.',
  saveError: 'د معلوماتو خوندي کېدل تایید نه شول. بیا هڅه وکړئ یا د کتلو لپاره خپل حساب بېرته پرانیزئ.',
  account: 'ستاسو حساب', google: 'د ګوګل حساب', noGoogle: 'ستاسو د ګوګل حساب نوم نه دی ورکړی.',
  accountName: 'د حساب نوم', noAccountName: 'دا حساب لا تر اوسه ښکاره نوم نه لري.',
  accountNote: 'ستاسو ښکاره نوم یوازې دلته ښکاري او ستاسو شخصي معلوماتو ته نه کاپي کېږي.',
  saved_name: 'په بورس‌یار کې نوم', noName: 'تر اوسه نوم نه دی ساتل شوی.', addName: 'خپل نوم زیات کړئ', checking: 'کتل کېږي…', unknownName: 'ونه کتل شو.',
  googleNote: 'ستاسو د ګوګل نوم یوازې دلته ښکاري او ستاسو معلوماتو ته نه کاپي کېږي.',
 },
};

export function mountPersonalDetails(root, {language, signIn, displayName = '', account = null}) {
 const t = copy[language] ?? copy.en;
 root.innerHTML = `<section class="dashboard-privacy dashboard-identity" aria-labelledby="account-identity-title">
  <h2 id="account-identity-title">${t.account}</h2>
  <dl>
   <div><dt data-account-name-label>${t.google}</dt><dd><bdi data-account-google></bdi></dd></div>
   <div><dt>${t.saved_name}</dt><dd><bdi data-account-name>${t.checking}</bdi> <button type="button" class="dashboard-text-link" data-account-add-name hidden>${t.addName}</button></dd></div>
  </dl>
  <p class="dashboard-note" data-account-note hidden>${t.googleNote}</p>
 </section>
 <section class="dashboard-privacy dashboard-personal-details" aria-labelledby="personal-details-title">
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
 const retry = root.querySelector('.dashboard-personal-details [type=button]');
 const status = root.querySelector('.dashboard-personal-details [role=status]');
 const savedName = root.querySelector('[data-account-name]');
 const addName = root.querySelector('[data-account-add-name]');
 // The provider name and the saved profile are two different records. Both are
 // named, so empty fields never look like a lost name. A password account is
 // not labelled as a Google account; mock sessions without provider data keep
 // the original Google copy.
 const providers = Array.isArray(account?.providers) ? account.providers : [];
 const showsGoogle = providers.length === 0 || providers.includes('google.com');
 root.querySelector('[data-account-name-label]').textContent = showsGoogle ? t.google : t.accountName;
 root.querySelector('[data-account-google]').textContent = displayName || (showsGoogle ? t.noGoogle : t.noAccountName);
 const accountNote = root.querySelector('[data-account-note]');
 accountNote.textContent = showsGoogle ? t.googleNote : t.accountNote;
 accountNote.hidden = !displayName;
 addName.addEventListener('click', () => form.elements.namedItem('givenName').focus());
 let owner;
 let baseline;

 function apply(values) {
  baseline = values;
  for (const field of fields) form.elements.namedItem(field).value = values[field] ?? '';
  const name = [values.givenName, values.familyName].filter(Boolean).join(' ');
  savedName.textContent = name || t.noName;
  addName.hidden = !!name;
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
   savedName.textContent = t.unknownName;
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
