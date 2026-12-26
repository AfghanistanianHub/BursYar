// The server refused a request because too many arrived in a short time. The
// request was not carried out, so the student can safely repeat it.
// fa/ps strings are UNREVIEWED pending fluent human review
// (see docs/mission34/TRANSLATION-REVIEW-MISSION34.json).
export const rateLimitCopy={
 en:'Too many requests arrived in a short time, so this one was not carried out. Your saved information is unchanged. Wait a few seconds, then try again.',
 fa:'در زمان کوتاه درخواست‌های زیادی رسید، پس این درخواست انجام نشد. معلومات ذخیره‌شدهٔ شما تغییری نکرده است. چند ثانیه صبر کنید و دوباره تلاش کنید.',
 ps:'په لنډ وخت کې ډېرې غوښتنې راغلې، نو دا غوښتنه ترسره نه شوه. ستاسو ساتل شوي معلومات نه دي بدل شوي. څو ثانیې انتظار وکړئ او بیا هڅه وکړئ.'
};
export const rateLimitText=language=>rateLimitCopy[language]??rateLimitCopy.en;
