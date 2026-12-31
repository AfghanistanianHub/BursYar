// Why an AI reading failed, in words the student can act on.
//
// Every failure used to show one sentence ("Analysis unavailable"), whether
// the account was not approved, the server refused the request, the Vercel
// sign-in that protects the site had expired, or the server was still waking
// up. The student could not tell what to do and neither could support. Each
// message now names the next step, and a short reference (the HTTP status or
// the kind of failure) lets support read the matching server log line.
//
// fa/ps strings are UNREVIEWED pending fluent human review (see docs/TRANSLATION-REVIEW.json).

export const analysisFailureCopy = {
 en: {
  protection: 'Your access to this protected site has expired. Reload the page, sign in again if asked, and try once more.',
  starting: 'Starting the BursYar server. This can take up to a minute; please keep this page open.',
  waking: 'The BursYar server was starting up. Wait a minute and try again.',
  network: 'BursYar could not be reached. Check your connection, reload the page and try again.',
  notEnrolled: 'This account is not approved for the BursYar pilot yet, so it cannot ask for an AI reading.',
  refused: 'An AI reading is not allowed for this account right now. Check that the AI consent box above shows your consent, then try again.',
  invalid: 'The source text was not accepted. Fetch the source again, or paste between 30 and 12,000 characters of the official text.',
  tooLarge: 'The source text is too long. Paste only the eligibility section and try again.',
  provider: 'The AI service did not return a usable answer. Try again in a minute; if it repeats, use the offline assessment.',
  reference: 'Reference',
 },
 fa: {
  protection: 'دسترسی شما به این سایت محافظت‌شده تمام شده است. صفحه را دوباره بارگذاری کنید، اگر خواسته شد دوباره وارد شوید و یک بار دیگر تلاش کنید.',
  starting: 'سرور بورس‌یار در حال روشن شدن است. این کار تا یک دقیقه طول می‌کشد؛ لطفاً این صفحه را باز نگه دارید.',
  waking: 'سرور بورس‌یار در حال روشن شدن بود. یک دقیقه صبر کنید و دوباره تلاش کنید.',
  network: 'به بورس‌یار دسترسی پیدا نشد. اتصال اینترنت را بررسی کنید، صفحه را دوباره بارگذاری کنید و دوباره تلاش کنید.',
  notEnrolled: 'این حساب هنوز برای آزمایش بورس‌یار تأیید نشده است، پس نمی‌تواند خوانش هوش مصنوعی بخواهد.',
  refused: 'خوانش هوش مصنوعی فعلاً برای این حساب مجاز نیست. بررسی کنید که بخش رضایت هوش مصنوعی در بالا رضایت شما را نشان دهد، سپس دوباره تلاش کنید.',
  invalid: 'متن منبع پذیرفته نشد. منبع را دوباره بیاورید، یا بین ۳۰ تا ۱۲۰۰۰ حرف از متن رسمی را بچسپانید.',
  tooLarge: 'متن منبع خیلی طولانی است. فقط بخش شرایط واجد بودن را بچسپانید و دوباره تلاش کنید.',
  provider: 'سرویس هوش مصنوعی پاسخ قابل استفاده‌ای نداد. یک دقیقه بعد دوباره تلاش کنید؛ اگر تکرار شد، از بررسی آفلاین استفاده کنید.',
  reference: 'شمارهٔ پیگیری',
 },
 ps: {
  protection: 'دې خوندي سایټ ته ستاسو لاسرسی پای ته رسېدلی. پاڼه بیا پرانیزئ، که وغوښتل شول بیا ننوځئ او یو ځل بیا هڅه وکړئ.',
  starting: 'د بورس‌یار سرور پیلېږي. دا تر یوې دقیقې وخت نیسي؛ مهرباني وکړئ دا پاڼه پرانیستې وساتئ.',
  waking: 'د بورس‌یار سرور د پیل په حال کې و. یوه دقیقه صبر وکړئ او بیا هڅه وکړئ.',
  network: 'بورس‌یار ته لاسرسی ونه شو. خپل انټرنېټ وګورئ، پاڼه بیا پرانیزئ او بیا هڅه وکړئ.',
  notEnrolled: 'دا حساب لا د بورس‌یار آزمېښت لپاره نه دی تایید شوی، نو د مصنوعي ځیرکتیا لوستنه نشي غوښتلای.',
  refused: 'د مصنوعي ځیرکتیا لوستنه اوس د دې حساب لپاره اجازه نه لري. وګورئ چې پورته د رضایت برخه ستاسو رضایت ښيي، بیا هڅه وکړئ.',
  invalid: 'د سرچینې متن ونه منل شو. سرچینه بیا راوړئ، یا د رسمي متن له ۳۰ تر ۱۲۰۰۰ تورو پورې ولګوئ.',
  tooLarge: 'د سرچینې متن ډېر اوږد دی. یوازې د وړتوب برخه ولګوئ او بیا هڅه وکړئ.',
  provider: 'د مصنوعي ځیرکتیا خدمت د کارولو وړ ځواب ورنکړ. یوه دقیقه وروسته بیا هڅه وکړئ؛ که تکرار شو، آفلاین ارزونه وکاروئ.',
  reference: 'د تعقیب شمېره',
 },
};

// Reads a failed /api/analyze exchange. `response` is the fetch Response, or
// null when fetch itself threw (network error, blocked redirect, timeout).
// Returns {kind, reference}; kind 'legacy' keeps the analyzer's existing
// messages (401, 422, 429, 503 and unexplained failures).
export async function classifyAnalysisFailure(response, error) {
 if (!response) {
  if (error?.name === 'TimeoutError') return {kind: 'provider', reference: 'timeout'};
  return {kind: 'network', reference: 'network'};
 }
 // Vercel Deployment Protection answers an expired sign-in with a redirect to
 // its login page; with redirect:'manual' that arrives as an opaque redirect.
 if (response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400)) return {kind: 'protection', reference: 'protection'};
 const status = response.status;
 const json = /application\/json/i.test(response.headers?.get?.('content-type') ?? '');
 let body = null;
 if (json) { try { body = await response.json(); } catch { body = null; } }
 // An HTML page instead of BursYar's JSON comes from in front of the server:
 // Vercel's login page (401/403) or a host page while Render wakes up.
 if (!json) {
  if (status === 401 || status === 403) return {kind: 'protection', reference: String(status)};
  if (response.ok || status === 502 || status === 503 || status === 504) return {kind: 'waking', reference: String(status)};
 }
 if (status === 403) return {kind: body?.code === 'account_not_enrolled' || body?.code === 'not_enrolled' || body?.code === 'email_not_verified' ? 'notEnrolled' : 'refused', reference: '403'};
 if (status === 429 && (body?.code === 'rate_limited' || body?.code === 'busy')) return {kind: 'rateLimited', reference: '429'};
 if (status === 400) return {kind: 'invalid', reference: '400'};
 if (status === 413) return {kind: 'tooLarge', reference: '413'};
 if (status === 502 || status === 504) return {kind: 'provider', reference: String(status)};
 return {kind: 'legacy', reference: response.ok ? 'response' : String(status)};
}
