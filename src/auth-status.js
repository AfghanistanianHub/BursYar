// Persistent account feedback shared by the account dialog and the dashboard.
// Outcomes are stored as codes, never as localized strings, so an account-panel
// remount or a language switch cannot lose the message that belongs to an
// action. Renderers localize the current state at draw time.
// fa/ps strings are UNREVIEWED pending fluent human review (see docs/TRANSLATION-REVIEW.json).
import {authCopy} from './auth-copy.js';
import {betaText} from './public-beta-copy.js';
import {rateLimitText} from './rate-limit-copy.js';
import {noticeBelongsToAccount,capabilityBelongsToAccount} from './auth-operation.js';
import {isolateLtr} from './ltr-isolate.js';

// Firebase Auth should answer well within this budget. The capability probe
// keeps the document client's longer cold-start budget (document-request.js), so
// a sleeping free-tier backend is never mistaken for an unenrolled account.
export const AUTH_ACTION_TIMEOUT_MS = 20000;
export const AUTH_SLOW_MS = 8000;

export const authStatusCopy = {
 en: {
  regionLabel: 'Account status',
  actions: {
   dismiss: 'Dismiss',
   resendVerification: 'Send the link again',
   checkVerification: 'I have verified it',
   checkEnrollment: 'Check pilot access',
   retryCapability: 'Try again',
   retryLink: 'Try linking Google again',
   signOut: 'Sign out'
  },
  checkingTitle: 'Checking this account',
  checkingPilot: 'Checking whether this account is enrolled in the pilot…',
  slowCheck: 'This is taking longer than usual. The service may be starting up. You can wait or try again.',
  sendingVerificationTitle: 'Sending the verification email',
  sendingVerification: 'Sending the verification email…',
  checkingVerificationTitle: 'Checking email verification',
  checkingVerification: 'Checking verification…',
  actionErrorTitle: 'That action did not finish',
  createdSentTitle: 'Your account was created',
  createdSentBody: email => `Verification email sent to ${isolateLtr(email)}. Open the link in the email, then select “I have verified it”. Email verification is required before private features turn on.`,
  createdProfileUpdateNote: 'Your optional display name was not saved. You can add it later in Account settings.',
  verificationOriginTitle: 'Verification email address is not authorized',
  verificationOriginBody: email => `The sign-in service rejected the email for this site address, so no link was sent to ${isolateLtr(email)}. Ask the project owner to add this site address to the authorized sign-in domains, then select “Send the link again”. Email verification is still required before private features turn on.`,
  createdEmailFailedTitle: 'Your account was created, but the verification email was not sent',
  createdEmailFailedBody: email => `We could not send the verification link to ${isolateLtr(email)}. Select “Send the link again” to retry. Email verification is required before private features turn on.`,
  signedInTitle: 'Sign-in successful',
  signedInBody: 'Pilot access is checked separately by the BursYar server.',
  linkedTitle: 'Google is now linked to your account',
  linkedBody: 'Pilot access is checked separately by the BursYar server.',
  linkedFailedTitle: 'Signed in, but Google was not linked',
  linkedFailedBody: 'You are signed in with your password, but Google was not linked to this account. Try again from Account settings, or use your password to sign in.',
  verificationRequiredTitle: 'Email verification required',
  verificationRequiredBody: email => `Open the verification link sent to ${isolateLtr(email)}, then select “I have verified it”. Private features stay off until the address is verified.`,
  verificationRequiredStatus: 'Email verification required. Open the link sent to your email, then select “I have verified it”.',
  emailVerifiedTitle: 'Account verified',
  emailVerifiedBody: email => `The email address ${isolateLtr(email)} is verified.`,
  verificationSentTitle: 'Verification email sent',
  verificationSentBody: email => `A new verification link is on its way to ${isolateLtr(email)}.`,
  verificationSendFailedTitle: 'Verification email delivery failed',
  verificationSendFailedBody: email => `The verification email to ${isolateLtr(email)} could not be sent. Select “Send the link again” to retry.`,
  verificationTooManyTitle: 'Please wait before requesting another verification email',
  verificationTooManyBody: email => `The verification service received too many requests for ${isolateLtr(email)}. Wait a few minutes before requesting another link. If an earlier email arrived, open its link and select “I have verified it”.`,
  enrolledTitle: 'Signed in and enrolled in the pilot',
  enrolledBody: 'The BursYar server confirmed this account is enrolled in the pilot.',
  notEnrolledTitle: 'This account is not enrolled in the pilot',
  notEnrolledBody: 'This account is not enrolled in the invitation-only pilot. Private storage, documents and AI stay off. Ask the person who invited you to enrol this exact address, then select “Check pilot access”.',
  notEnrolledActionBody: 'Private storage, documents and AI stay off. Ask the person who invited you to enrol this exact address, then select “Check pilot access”.',
  backendErrorTitle: 'Could not check pilot access',
  backendErrorBody: 'The BursYar server did not answer. Check your connection, then select “Try again”.',
  sessionExpiredTitle: 'Session could not be verified',
  sessionExpiredBody: 'The BursYar server did not accept this session. Sign in again.'
 },
 fa: {
  regionLabel: 'وضعیت حساب',
  actions: {
   dismiss: 'بستن',
   resendVerification: 'فرستادن دوبارهٔ پیوند',
   checkVerification: 'تأیید کرده‌ام',
   checkEnrollment: 'بررسی دوبارهٔ دسترسی آزمایشی',
   retryCapability: 'تلاش دوباره',
   retryLink: 'تلاش دوباره برای وصل کردن گوگل',
   signOut: 'خروج از حساب'
  },
  checkingTitle: 'بررسی این حساب',
  checkingPilot: 'در حال بررسی اینکه این حساب در برنامهٔ آزمایشی ثبت شده است یا نه…',
  slowCheck: 'این کار بیشتر از حد معمول طول کشیده است. ممکن است سرویس در حال راه‌اندازی باشد. می‌توانید صبر کنید یا دوباره تلاش کنید.',
  sendingVerificationTitle: 'فرستادن ایمیل تأیید',
  sendingVerification: 'در حال فرستادن ایمیل تأیید…',
  checkingVerificationTitle: 'بررسی تأیید ایمیل',
  checkingVerification: 'در حال بررسی تأیید…',
  actionErrorTitle: 'این کار کامل نشد',
  createdSentTitle: 'حساب شما ساخته شد',
  createdSentBody: email => `ایمیل تأیید به ${isolateLtr(email)} فرستاده شد. پیوند داخل ایمیل را باز کنید و سپس «تأیید کرده‌ام» را بزنید. تا نشانی ایمیل تأیید نشود، بخش‌های خصوصی روشن نمی‌شوند.`,
  createdProfileUpdateNote: 'نام نمایشی اختیاری شما ذخیره نشد. می‌توانید آن را بعداً در تنظیمات حساب بیفزایید.',
  verificationOriginTitle: 'نشانی ایمیل تأیید مجاز نیست',
  verificationOriginBody: email => `سرویس ورود ایمیل را برای این نشانی سایت نپذیرفت، بنابراین پیوندی به ${isolateLtr(email)} فرستاده نشد. از مسئول پروژه بخواهید این نشانی سایت را به دامنه‌های مجاز ورود بیفزاید و سپس «فرستادن دوبارهٔ پیوند» را بزنید. تا تأیید ایمیل، بخش‌های خصوصی روشن نمی‌شوند.`,
  createdEmailFailedTitle: 'حساب شما ساخته شد، اما ایمیل تأیید فرستاده نشد',
  createdEmailFailedBody: email => `نتوانستیم پیوند تأیید را به ${isolateLtr(email)} بفرستیم. برای تلاش دوباره «فرستادن دوبارهٔ پیوند» را بزنید. تا نشانی ایمیل تأیید نشود، بخش‌های خصوصی روشن نمی‌شوند.`,
  signedInTitle: 'ورود موفق بود',
  signedInBody: 'دسترسی به برنامهٔ آزمایشی جداگانه توسط سرور بورس‌یار بررسی می‌شود.',
  linkedTitle: 'گوگل اکنون به حساب شما وصل است',
  linkedBody: 'دسترسی به برنامهٔ آزمایشی جداگانه توسط سرور بورس‌یار بررسی می‌شود.',
  linkedFailedTitle: 'وارد شدید، اما گوگل وصل نشد',
  linkedFailedBody: 'با رمز عبور وارد شدید، اما گوگل به این حساب وصل نشد. دوباره از تنظیمات حساب تلاش کنید یا با رمز عبور وارد شوید.',
  verificationRequiredTitle: 'تأیید ایمیل لازم است',
  verificationRequiredBody: email => `پیوند تأییدی را که به ${isolateLtr(email)} فرستادیم باز کنید و سپس «تأیید کرده‌ام» را بزنید. تا تأیید نشانی، بخش‌های خصوصی خاموش می‌مانند.`,
  verificationRequiredStatus: 'تأیید ایمیل لازم است. پیوند فرستاده‌شده به ایمیل خود را باز کنید و سپس «تأیید کرده‌ام» را بزنید.',
  emailVerifiedTitle: 'حساب تأیید شد',
  emailVerifiedBody: email => `نشانی ایمیل ${isolateLtr(email)} تأیید شد.`,
  verificationSentTitle: 'ایمیل تأیید فرستاده شد',
  verificationSentBody: email => `پیوند تأیید تازه به ${isolateLtr(email)} در راه است.`,
  verificationSendFailedTitle: 'فرستادن ایمیل تأیید ناموفق بود',
  verificationSendFailedBody: email => `فرستادن ایمیل تأیید به ${isolateLtr(email)} ممکن نشد. برای تلاش دوباره «فرستادن دوبارهٔ پیوند» را بزنید.`,
  verificationTooManyTitle: 'پیش از درخواست دوبارهٔ ایمیل تأیید کمی صبر کنید',
  verificationTooManyBody: email => `سرویس تأیید درخواست‌های بیش از حد برای ${isolateLtr(email)} دریافت کرد. چند دقیقه صبر کنید و سپس پیوند تازه بخواهید. اگر ایمیل قبلی رسیده است، پیوند آن را باز کنید و «تأیید کرده‌ام» را بزنید.`,
  enrolledTitle: 'وارد شدید و در برنامهٔ آزمایشی ثبت شده‌اید',
  enrolledBody: 'سرور بورس‌یار تأیید کرد که این حساب در برنامهٔ آزمایشی ثبت شده است.',
  notEnrolledTitle: 'این حساب در برنامهٔ آزمایشی ثبت نشده است',
  notEnrolledBody: 'این حساب در برنامهٔ آزمایشی دعوتی ثبت نشده است. ذخیرهٔ خصوصی، اسناد و هوش مصنوعی خاموش می‌مانند. از کسی که شما را دعوت کرده بخواهید همین نشانی را ثبت کند و سپس «بررسی دوبارهٔ دسترسی آزمایشی» را بزنید.',
  notEnrolledActionBody: 'ذخیرهٔ خصوصی، اسناد و هوش مصنوعی خاموش می‌مانند. از کسی که شما را دعوت کرده بخواهید همین نشانی را ثبت کند و سپس «بررسی دوبارهٔ دسترسی آزمایشی» را بزنید.',
  backendErrorTitle: 'بررسی دسترسی آزمایشی ممکن نشد',
  backendErrorBody: 'سرور بورس‌یار پاسخ نداد. اتصال خود را بررسی کنید و سپس «تلاش دوباره» را بزنید.',
  sessionExpiredTitle: 'نشست تأیید نشد',
  sessionExpiredBody: 'سرور بورس‌یار این نشست را نپذیرفت. دوباره وارد شوید.'
 },
 ps: {
  regionLabel: 'د حساب حالت',
  actions: {
   dismiss: 'تړل',
   resendVerification: 'لینک بیا ولېږئ',
   checkVerification: 'ما تایید کړی',
   checkEnrollment: 'د ازمېښتي لاسرسي بیا کتنه',
   retryCapability: 'بیا هڅه وکړئ',
   retryLink: 'ګوګل بیا ونښلوئ',
   signOut: 'له حسابه وتل'
  },
  checkingTitle: 'دا حساب کتل کېږي',
  checkingPilot: 'کتل کېږي چې دا حساب په ازمېښتي پروګرام کې ثبت شوی که نه…',
  slowCheck: 'دا کار له معمول څخه ډېر وخت نیسي. ښايي خدمت د پیل په حال کې وي. کولای شئ انتظار وکړئ یا بیا هڅه وکړئ.',
  sendingVerificationTitle: 'د تایید برېښنالیک لېږل',
  sendingVerification: 'د تایید برېښنالیک لېږل کېږي…',
  checkingVerificationTitle: 'د برېښنالیک تایید کتل',
  checkingVerification: 'تایید کتل کېږي…',
  actionErrorTitle: 'دا کار بشپړ نه شو',
  createdSentTitle: 'ستاسو حساب جوړ شو',
  createdSentBody: email => `د تایید برېښنالیک ${isolateLtr(email)} ته ولېږل شو. په برېښنالیک کې لینک پرانیزئ او بیا «ما تایید کړی» وټاکئ. تر څو پته تایید شوې نه وي، شخصي برخې بندې پاتې کېږي.`,
  createdProfileUpdateNote: 'ستاسو اختیاري ښکاره نوم خوندي نه شو. کولای شئ وروسته یې د حساب په تنظیماتو کې ورزیات کړئ.',
  verificationOriginTitle: 'د تایید برېښنالیک پته نه ده مجازه',
  verificationOriginBody: email => `د ننوتلو خدمت دې سایټ پتې ته برېښنالیک ونه منلو، نو ${isolateLtr(email)} ته هیڅ لینک ونه لېږل شو. له پروژې مسؤل وغواړئ چې دا سایټ پته د ننوتلو مجازو ډومېنونو ته ورزیاته کړي، بیا «لینک بیا ولېږئ» وټاکئ. تر تایید پورې شخصي برخې بندې پاتې کېږي.`,
  createdEmailFailedTitle: 'ستاسو حساب جوړ شو، خو د تایید برېښنالیک ونه لېږل شو',
  createdEmailFailedBody: email => `د تایید لینک ${isolateLtr(email)} ته ونه لېږل شو. د بیا هڅې لپاره «لینک بیا ولېږئ» وټاکئ. تر څو پته تایید شوې نه وي، شخصي برخې بندې پاتې کېږي.`,
  signedInTitle: 'ننوتل بریالی شو',
  signedInBody: 'ازمېښتي لاسرسي بېله کتنې د بورس‌یار سرور کوي.',
  linkedTitle: 'ګوګل اوس ستاسو له حساب سره نښلول شوی',
  linkedBody: 'ازمېښتي لاسرسي بېله کتنې د بورس‌یار سرور کوي.',
  linkedFailedTitle: 'ننوتل شو، خو ګوګل ونه نښلول شو',
  linkedFailedBody: 'تاسو په پټنوم ننوتلي یاست، خو ګوګل له دې حساب سره ونه نښلول شو. بیا د حساب له تنظیماتو هڅه وکړئ، یا په پټنوم ننوځئ.',
  verificationRequiredTitle: 'د برېښنالیک تایید ته اړتیا ده',
  verificationRequiredBody: email => `هغه تاییدي لینک پرانیزئ چې ${isolateLtr(email)} ته مو لېږلی، بیا «ما تایید کړی» وټاکئ. تر څو پته تایید شوې نه وي، شخصي برخې بندې پاتې کېږي.`,
  verificationRequiredStatus: 'د برېښنالیک تایید ته اړتیا ده. خپل برېښنالیک ته لېږل شوی لینک پرانیزئ، بیا «ما تایید کړی» وټاکئ.',
  emailVerifiedTitle: 'حساب تایید شو',
  emailVerifiedBody: email => `برېښنالیک پته ${isolateLtr(email)} تایید شوه.`,
  verificationSentTitle: 'د تایید برېښنالیک ولېږل شو',
  verificationSentBody: email => `د تایید نوی لینک ${isolateLtr(email)} ته په لاره دی.`,
  verificationSendFailedTitle: 'د تایید برېښنالیک لېږل ناکام شو',
  verificationSendFailedBody: email => `د تایید برېښنالیک ${isolateLtr(email)} ته ونه لېږل شو. د بیا هڅې لپاره «لینک بیا ولېږئ» وټاکئ.`,
  verificationTooManyTitle: 'د بل تایید برېښنالیک غوښتنې دمخه لږ صبر وکړئ',
  verificationTooManyBody: email => `د تایید خدمت د ${isolateLtr(email)} لپاره ډېرې غوښتنې ترلاسه کړې. څو دقیقې صبر وکړئ، بیا بل لینک وغواړئ. که مخکینی برېښنالیک در رسېدلی وي، لینک یې پرانیزئ او «ما تایید کړی» وټاکئ.`,
  enrolledTitle: 'ننوتلی او په ازمېښتي پروګرام کې ثبت شوی',
  enrolledBody: 'د بورس‌یار سرور تایید کړ چې دا حساب په ازمېښتي پروګرام کې ثبت شوی دی.',
  notEnrolledTitle: 'دا حساب په ازمېښتي پروګرام کې نه دی ثبت شوی',
  notEnrolledBody: 'دا حساب په بلنې ازمېښتي پروګرام کې نه دی ثبت شوی. شخصي ساتنه، اسناد او مصنوعي ځیرکتیا بندې پاتې کېږي. له هغه چا وغواړئ چې تاسو یې بللي دي همدا پته ثبت کړي، بیا «د ازمېښتي لاسرسي بیا کتنه» وټاکئ.',
  notEnrolledActionBody: 'شخصي ساتنه، اسناد او مصنوعي ځیرکتیا بندې پاتې کېږي. له هغه چا وغواړئ چې تاسو یې بللي دي همدا پته ثبت کړئ، بیا «د ازمېښتي لاسرسي بیا کتنه» وټاکئ.',
  backendErrorTitle: 'ازمېښتي لاسرسی ونه کتل شو',
  backendErrorBody: 'د بورس‌یار سرور ځواب ورنه کړ. خپله اړیکه وګورئ، بیا «بیا هڅه وکړئ» وټاکئ.',
  sessionExpiredTitle: 'نشست تایید نه شو',
  sessionExpiredBody: 'د بورس‌یار سرور دا نشست ونه منلو. بیا ننوځئ.'
 }
};

// Keep one copy of a sentence/phrase when a transient notice and a blocked
// account explanation share wording. Normalised text is compared, but the
// visible strings keep their original order and punctuation.
function joinDistinct(...items) {
 const seen = new Set();
 const kept = [];
 for (const item of items) {
  const text = String(item ?? '').trim();
  if (!text) continue;
  const sentences = text.split(/(?<=[.!?؟۔])\s+/u);
  const unique = sentences.filter(sentence => {
   const key = sentence.toLowerCase().replace(/[\s\u200c\u200f\u2066-\u2069]+/g, ' ').trim();
   if (seen.has(key)) return false;
   seen.add(key);
   return true;
  });
  const joined = unique.join(' ').trim();
  if (joined) kept.push(joined);
 }
 return kept.join(' ');
}

// Closed-pilot wording, with the public-beta wording laid over it only while the
// server reports that mode.
function statusCopy(language) {
 const copy = authStatusCopy[language] ?? authStatusCopy.en;
 const beta = betaText(language, 'status');
 if (!beta) return copy;
 const {checkEnrollment, ...rest} = beta;
 return {...copy, ...rest, actions: {...copy.actions, checkEnrollment}};
}

let state = {notice: null, capability: null, busy: null, actionMessage: null, slow: false};
let cooldownTimer = null;
const listeners = new Set();

// Mission 52B (M52-05): short-lived success confirmations must not stay pinned
// after the student moves to another page. Verification, enrolment, cooldown and
// error states stay because they still need an action or a decision.
const TRANSIENT_SUCCESS_KINDS = new Set(['signedIn', 'linked', 'emailVerified']);
export const TRANSIENT_SUCCESS_NOTICES = Object.freeze([...TRANSIENT_SUCCESS_KINDS]);
const isDashboardHash = hash => hash === '#dashboard' || String(hash).startsWith('#dashboard/');
export function navigationClearsTransientNotice(previousHash, nextHash) {
 const previous = String(previousHash ?? ''), next = String(nextHash ?? '');
 if (previous === next || !next) return false;
 // The automatic landing on the dashboard immediately after sign-in is the
 // first destination, not a later navigation away from a success banner.
 if ((previous === '' || previous === '#top') && next === '#dashboard') return false;
 return true;
}
export function clearTransientAuthNotice() {
 if (!TRANSIENT_SUCCESS_KINDS.has(state.notice?.kind)) return false;
 clearCooldownTimer();
 state = {...state, notice: null};
 emit();
 return true;
}
// Browser-only listener: Node unit tests import this module without a window.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
 let previousHash = String(window.location?.hash ?? '');
 window.addEventListener('hashchange', () => {
  const nextHash = String(window.location?.hash ?? '');
  if (navigationClearsTransientNotice(previousHash, nextHash)) clearTransientAuthNotice();
  previousHash = nextHash;
 });
}

function clearCooldownTimer() {
 if (cooldownTimer) { clearTimeout(cooldownTimer); cooldownTimer = null; }
}
// Re-emit when a rate-limit cooldown ends so the resend action returns without
// a reload, polling or a blocking wait. One bounded timer, never a retry loop.
function scheduleCooldown(entry) {
 clearCooldownTimer();
 const retryAt = Number(entry?.retryAfter);
 if (!Number.isFinite(retryAt) || retryAt <= Date.now()) return;
 const delay = Math.min(Math.max(0, retryAt - Date.now() + 10), 2_147_483_647);
 cooldownTimer = setTimeout(() => {
  cooldownTimer = null;
  // A clock adjustment can make the timer fire while the cooldown is still
  // active; re-arm once instead of leaving the resend action withheld forever.
  if (Number(entry?.retryAfter) > Date.now()) { scheduleCooldown(entry); return; }
  emit();
 }, delay);
}

function emit() {
 for (const listener of [...listeners]) {
  try { listener(state); } catch { /* a detached view must not break the status */ }
 }
}

export function authState() { return state; }
export function subscribeAuthStatus(listener) {
 if (typeof listener !== 'function') return () => {};
 listeners.add(listener);
 return () => listeners.delete(listener);
}
export function setAuthNotice(notice) {
 clearCooldownTimer();
 state = {...state, notice: notice ? {...notice} : null, actionMessage: null};
 scheduleCooldown(notice);
 emit();
}
export function clearAuthNotice() { setAuthNotice(null); }
export function setAuthCapability(capability) {
 state = {...state, capability: capability ? {...capability} : null};
 emit();
}
export function setAuthBusy(busy) {
 if (state.busy === busy) return;
 state = {...state, busy};
 emit();
}
export function setAuthActionMessage(message) {
 clearCooldownTimer();
 state = {...state, actionMessage: message ? {...message} : null};
 scheduleCooldown(message);
 emit();
}
export function setAuthSlow(slow) {
 if (state.slow === slow) return;
 state = {...state, slow};
 emit();
}
export function resetAuthStatus() {
 clearCooldownTimer();
 state = {notice: null, capability: null, busy: null, actionMessage: null, slow: false};
 emit();
}

// Bound an operation that has no AbortSignal (Firebase Auth SDK calls). A late
// success still reaches the UI through onAuthChange; a timeout only ends the
// visible wait so the student can retry instead of watching a frozen button.
export function withTimeout(promise, timeoutMs = AUTH_ACTION_TIMEOUT_MS, code = 'timeout') {
 let timer;
 const timeout = new Promise((_, reject) => {
  const ms = Number.isFinite(timeoutMs) && timeoutMs >= 1 ? timeoutMs : AUTH_ACTION_TIMEOUT_MS;
  timer = setTimeout(() => reject(Object.assign(Error('Request timed out'), {code, retryable: true})), ms);
 });
 return Promise.race([Promise.resolve(promise), timeout]).finally(() => clearTimeout(timer));
}

// Unverified password accounts can never be enrolled, even before the probe
// answers. Every other state comes from the server's capability answer.
export function capabilityOutcome(capability, account) {
 if (!capabilityBelongsToAccount(capability, account)) return 'checking';
 if (account?.usesPassword && account?.emailVerified === false) return 'unverified';
 switch (capability?.state) {
  case 'enrolled': return 'enrolled';
  case 'not_enrolled': return 'not_enrolled';
  case 'unverified': return 'unverified';
  case 'session_expired': return 'session_expired';
  case 'error': return 'error';
  case 'checking': return 'checking';
  default: return 'checking';
 }
}

/**
 * Turn the shared state into localized copy and actions.
 * @returns null when signed out (or nothing to show for a settled enrolled account),
 *   otherwise {kind, tone, title, body, statusText, actions, busy, dismissible}.
 */
export function describeAuthOutcome(current, language, account) {
 if (!account) return null;
 const copy = statusCopy(language);
 const t = authCopy[language] ?? authCopy.en;
 // A late response from the previous account must not paint on this one.
 const notice = noticeBelongsToAccount(current?.notice, account) ? current.notice : null;
 const actionMessage = noticeBelongsToAccount(current?.actionMessage, account) ? current.actionMessage : null;
 const busy = current?.busy ?? null;
 const outcome = capabilityOutcome(current?.capability, account);
 const email = notice?.email || account.email || '';
 const slow = current?.slow === true;
 const busyVerification = busy === 'verificationSend' || busy === 'verificationCheck';
 const retryPending = entry => {
  const retryAt = Number(entry?.retryAfter);
  return Number.isFinite(retryAt) ? retryAt > Date.now() : null;
 };
 const noticeReason = notice?.reason;
 const noticeFailure = notice?.kind === 'createdEmailFailed' || notice?.kind === 'verificationSendFailed';
 const noticeOrigin = noticeFailure && noticeReason === 'emailOriginNotAuthorized';
 const noticeCooling = noticeFailure && ((noticeReason === 'tooMany' && (retryPending(notice) ?? true)) || (noticeOrigin && retryPending(notice) === true));
 // A successful send also has a resend cooldown. While it runs, hide the
 // resend action instead of inviting a request Firebase will reject.
 const noticeSentCooldown = (notice?.kind === 'createdSent' || notice?.kind === 'verificationSent') && retryPending(notice) === true;
 const actionKey = actionMessage?.key;
 const actionCooling = (actionKey === 'tooMany' && (retryPending(actionMessage) ?? true)) || (actionKey === 'emailOriginNotAuthorized' && retryPending(actionMessage) === true);

 function noticeParts() {
  switch (notice?.kind) {
   case 'createdSent':
    return {title: copy.createdSentTitle, body: `${copy.createdSentBody(email)}${notice?.profileUpdateFailed === true ? ` ${copy.createdProfileUpdateNote}` : ''}`, status: t.created, tone: 'success'};
   case 'createdEmailFailed':
    if (noticeOrigin) return {title: copy.verificationOriginTitle, body: copy.verificationOriginBody(email), status: t.emailOriginNotAuthorized, tone: 'warning'};
    if (noticeCooling) return {title: copy.createdEmailFailedTitle, body: copy.verificationTooManyBody(email), status: t.tooMany, tone: 'warning'};
    return {title: copy.createdEmailFailedTitle, body: copy.createdEmailFailedBody(email), status: t.createdEmailFailed, tone: 'warning'};
   case 'verificationSent':
    return {title: copy.verificationSentTitle, body: copy.verificationSentBody(email), status: t.verifySent, tone: 'success'};
   case 'verificationSendFailed':
    if (noticeOrigin) return {title: copy.verificationOriginTitle, body: copy.verificationOriginBody(email), status: t.emailOriginNotAuthorized, tone: 'warning'};
    if (noticeCooling) return {title: copy.verificationTooManyTitle, body: copy.verificationTooManyBody(email), status: t.tooMany, tone: 'warning'};
    return {title: copy.verificationSendFailedTitle, body: copy.verificationSendFailedBody(email), status: t.verifySendFailed, tone: 'error'};
   case 'signedIn':
    return {title: copy.signedInTitle, body: copy.signedInBody, status: t.signedIn, tone: 'info'};
   case 'linked':
    return {title: copy.linkedTitle, body: copy.linkedBody, status: t.linked, tone: 'info'};
   case 'linkedFailed': {
    const reasonText = notice?.reason === 'credentialInUse' ? ` ${t.credentialInUse}` : '';
    return {title: copy.linkedFailedTitle, body: `${copy.linkedFailedBody}${reasonText}`, status: t.linkFailed, tone: 'warning', actions: notice?.linkRetryable === true ? ['retryLink', 'dismiss'] : ['dismiss']};
   }
   case 'emailVerified':
    return {title: copy.emailVerifiedTitle, body: copy.emailVerifiedBody(email), status: t.nowVerified, tone: 'success'};
   default:
    return null;
  }
}
 const parts = noticeParts();
 const noticeActions = Array.isArray(parts?.actions) ? parts.actions : [];
 const cooldown = noticeCooling || actionCooling || noticeSentCooldown;

 // Unverified password account: verification is always the next step.
 if (outcome === 'unverified') {
  let view;
  if (!parts) {
   view = {kind: 'unverified', tone: 'warning', title: copy.verificationRequiredTitle, body: copy.verificationRequiredBody(email), statusText: copy.verificationRequiredStatus};
  } else {
   const body = notice?.kind === 'createdSent' || notice?.kind === 'createdEmailFailed' || notice?.kind === 'verificationSent' || notice?.kind === 'verificationSendFailed'
    ? parts.body
    : `${parts.body} ${copy.verificationRequiredBody(email)}`;
   view = {kind: 'unverified', tone: parts.tone, title: parts.title, body, statusText: parts.status};
  }
  // During a rate-limit cooldown the resend action is withheld so the banner
  // never invites an immediate retry Firebase will reject.
  view.actions = [...(cooldown ? ['checkVerification'] : ['resendVerification', 'checkVerification']), ...noticeActions];
  view.dismissible = false;
  return finish(view);
 }

 // Verified (or Google) accounts: the server decides pilot access.
 const checkLine = slow ? copy.slowCheck : copy.checkingPilot;
 if (outcome === 'checking') {
  if (!parts) {
   const view = {kind: 'checking', tone: 'info', title: copy.checkingTitle, body: checkLine, statusText: copy.checkingTitle, actions: slow ? ['retryCapability', 'signOut'] : [], dismissible: false};
   return finish({...view, busy: busy === 'capability' || !busy});
  }
  const view = {kind: 'checking', tone: parts.tone, title: parts.title, body: `${parts.body} ${checkLine}`, statusText: parts.status, actions: [...(slow ? ['retryCapability', 'signOut'] : []), ...noticeActions], dismissible: false};
  return finish({...view, busy: busy === 'capability' || !busy});
 }
 if (outcome === 'enrolled') {
  if (!parts) {
   if (!actionMessage?.key) return null;
   const message = t[actionMessage.key] ?? copy.actions.retryCapability;
   return finish({kind: 'action', tone: 'error', title: copy.actionErrorTitle, body: message, statusText: message, actions: ['dismiss'], dismissible: true});
  }
  const warning = parts.tone === 'warning' || parts.tone === 'error';
  return finish({kind: 'enrolled', tone: warning ? parts.tone : 'success', title: parts.title, body: `${parts.body} ${copy.enrolledBody}`, statusText: parts.status, actions: ['dismiss', ...noticeActions.filter(action => action !== 'dismiss')], dismissible: true});
 }
 if (outcome === 'not_enrolled') {
  // Keep the notice that explains why the student is here plus one denial
  // explanation. Do not repeat the sign-in success sentence or the denial
  // title inside the body; the action to recheck pilot access stays visible.
  const denial = parts ? copy.notEnrolledBody : copy.notEnrolledActionBody;
  const body = parts ? joinDistinct(parts.body, denial) : denial;
  const view = parts
   ? {kind: 'not_enrolled', tone: 'warning', title: parts.title, body, statusText: parts.status}
   : {kind: 'not_enrolled', tone: 'warning', title: copy.notEnrolledTitle, body, statusText: copy.notEnrolledTitle};
  view.actions = ['checkEnrollment', 'signOut', ...noticeActions];
  view.dismissible = false;
  return finish(view);
 }
 if (outcome === 'session_expired') {
  const view = parts
   ? {kind: 'session_expired', tone: 'error', title: parts.title, body: joinDistinct(parts.body, copy.sessionExpiredBody), statusText: parts.status}
   : {kind: 'session_expired', tone: 'error', title: copy.sessionExpiredTitle, body: copy.sessionExpiredBody, statusText: copy.sessionExpiredTitle};
  view.actions = ['retryCapability', 'signOut', ...noticeActions];
  view.dismissible = false;
  return finish(view);
 }
 // Backend or network failure while checking pilot access.
 {
  const backendErrorBody = current?.capability?.reason === 'rate_limited' ? rateLimitText(language) : copy.backendErrorBody;
  const view = parts
   ? {kind: 'error', tone: 'error', title: parts.title, body: `${parts.body} ${backendErrorBody}`, statusText: parts.status}
   : {kind: 'error', tone: 'error', title: copy.backendErrorTitle, body: backendErrorBody, statusText: copy.backendErrorTitle};
  view.actions = ['retryCapability', 'signOut', ...noticeActions];
  view.dismissible = false;
  return finish(view);
 }

 function finish(view) {
  if (!view) return null;
  const messageKey = actionMessage?.key;
  if (busy === 'verificationSend') {
   return {...view, busy: true, tone: 'info', title: copy.sendingVerificationTitle, body: copy.sendingVerification, statusText: copy.sendingVerification};
  }
  if (busy === 'verificationCheck') {
   return {...view, busy: true, tone: 'info', title: copy.checkingVerificationTitle, body: copy.checkingVerification, statusText: copy.checkingVerification};
  }
  if (messageKey) {
   const message = t[messageKey] ?? copy.actions.retryCapability;
   // A verification check can itself be rate-limited; show the same cooldown
   // guidance and withhold resend instead of offering an immediate retry.
   if (messageKey === 'tooMany') {
    const base = view.kind === 'unverified' ? view : {...view, kind: 'unverified'};
    if (actionCooling) {
     return {...base, busy: false, tone: 'warning', title: copy.verificationTooManyTitle, body: copy.verificationTooManyBody(email), statusText: message, actions: ['checkVerification'], dismissible: false};
    }
    return {...base, busy: false, tone: 'error', title: copy.verificationRequiredTitle, body: `${copy.verificationRequiredBody(email)} ${message}`, statusText: message, actions: [...(cooldown ? ['checkVerification'] : ['resendVerification', 'checkVerification']), ...noticeActions], dismissible: false};
   }
   if (messageKey === 'emailOriginNotAuthorized') {
    const base = view.kind === 'unverified' ? view : {...view, kind: 'unverified'};
    if (actionCooling) {
     return {...base, busy: false, tone: 'warning', title: copy.verificationOriginTitle, body: copy.verificationOriginBody(email), statusText: message, actions: ['checkVerification'], dismissible: false};
    }
    return {...base, busy: false, tone: 'error', title: copy.verificationOriginTitle, body: `${copy.verificationOriginBody(email)} ${message}`, statusText: message, actions: [...(cooldown ? ['checkVerification'] : ['resendVerification', 'checkVerification']), ...noticeActions], dismissible: false};
   }
   if (messageKey === 'stillUnverified') {
    const base = view.kind === 'unverified' ? view : {...view, kind: 'unverified'};
    const actions = [...(cooldown ? ['checkVerification'] : ['resendVerification', 'checkVerification']), ...noticeActions];
    // A successful send cooldown hides the resend action, but a verification
    // check that still fails is not a rate-limit error: keep the required-step
    // title and guidance instead of claiming too many requests.
    const throttled = noticeCooling || actionCooling;
    const bodyText = throttled ? copy.verificationTooManyBody(email) : copy.verificationRequiredBody(email);
    return {...base, busy: false, tone: 'warning', title: throttled ? copy.verificationTooManyTitle : copy.verificationRequiredTitle, body: `${bodyText} ${message}`, statusText: message, actions};
   }
   return {...view, busy: false, tone: 'error', body: `${view.body} ${message}`, statusText: message};
  }
  return {...view, busy: busy === 'capability' || (view.busy === true && busy === null && outcome === 'checking')};
 }
}

export function actionLabel(language, action) {
 const copy = statusCopy(language);
 return copy.actions[action] ?? action;
}
