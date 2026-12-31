// Wording used only while the server reports public_beta. Closed-pilot wording
// stays where it was, untouched, so returning to the pilot needs no new build.
// fa/ps strings are UNREVIEWED pending fluent human review
// (see docs/mission34/TRANSLATION-REVIEW-MISSION34.json).
import {isPublicBeta} from './enrollment-mode.js';
export const publicBetaCopy={
 en:{
  registration:'BursYar is in open beta. Anyone can create an account. Private tools open after you verify your email address.',
  status:{
   checkEnrollment:'Check access again',
   checkingPilot:'Checking access for this account…',
   signedInBody:'Your sign-in was accepted. The BursYar server checks access separately.',
   linkedBody:'Sign-in successful. The BursYar server checks access separately.',
   enrolledTitle:'You are signed in',
   enrolledBody:'Your private tools are ready to use.',
   notEnrolledTitle:'This account cannot open private tools',
   notEnrolledBody:'BursYar accepts Google accounts and email accounts with a verified address. Sign out and use one of those, or select “Check access again”.',
   backendErrorTitle:'Could not check access'
  },
  dashboard:{
   accessUnverifiedBody:'Your sign-in worked, but your email address is not verified yet. Open the verification link sent to your email, then select “I have verified it”. Your private tools open after that.',
   accessNotEnrolledTitle:'This account cannot open private tools',
   accessNotEnrolledBody:'BursYar accepts Google accounts and email accounts with a verified address. Sign out and use one of those, or select “Check access again”.',
   accessCheckingTitle:'Checking access…',
   accessCheckingBody:'Waiting for the BursYar server to confirm access for this account. If it does not answer, check your connection and try again.',
   accessUnavailableTitle:'Access could not be confirmed',
   accessUnavailableBody:'The dashboard could not check access for this account. Check your connection, then try again.',
   accessAccountNote:'Private profile details, data download and deletion open after the server confirms access. Your sign-in and verification settings stay available here.',
   profileNotEnrolled:'This account cannot open private tools, so no profile is stored for it.'
  },
  signIn:{
   closedPilot:'This account cannot open private tools',
   notEnrolled:'BursYar accepts Google accounts and email accounts with a verified address. Sign in with one of those, then press “Check again”.'
  }
 },
 fa:{
  registration:'بورس‌یار در مرحلهٔ آزمایشی همگانی است. هر کس می‌تواند حساب بسازد. ابزارهای خصوصی پس از تأیید نشانی ایمیل باز می‌شوند.',
  status:{
   checkEnrollment:'بررسی دوبارهٔ دسترسی',
   checkingPilot:'در حال بررسی دسترسی این حساب…',
   signedInBody:'ورود شما پذیرفته شد. سرور بورس‌یار دسترسی را جداگانه بررسی می‌کند.',
   linkedBody:'ورود موفق بود. سرور بورس‌یار دسترسی را جداگانه بررسی می‌کند.',
   enrolledTitle:'وارد شده‌اید',
   enrolledBody:'ابزارهای خصوصی شما آمادهٔ استفاده است.',
   notEnrolledTitle:'این حساب نمی‌تواند ابزارهای خصوصی را باز کند',
   notEnrolledBody:'بورس‌یار حساب گوگل و حساب ایمیلی با نشانی تأییدشده را می‌پذیرد. خارج شوید و با یکی از آن‌ها وارد شوید، یا «بررسی دوبارهٔ دسترسی» را بزنید.',
   backendErrorTitle:'بررسی دسترسی ممکن نشد'
  },
  dashboard:{
   accessUnverifiedBody:'ورود شما موفق بود، اما نشانی ایمیل شما هنوز تأیید نشده است. پیوند تأییدی را که به ایمیل شما فرستاده شده باز کنید و سپس «تأیید کرده‌ام» را بزنید. پس از آن ابزارهای خصوصی باز می‌شوند.',
   accessNotEnrolledTitle:'این حساب نمی‌تواند ابزارهای خصوصی را باز کند',
   accessNotEnrolledBody:'بورس‌یار حساب گوگل و حساب ایمیلی با نشانی تأییدشده را می‌پذیرد. خارج شوید و با یکی از آن‌ها وارد شوید، یا «بررسی دوبارهٔ دسترسی» را بزنید.',
   accessCheckingTitle:'در حال بررسی دسترسی…',
   accessCheckingBody:'منتظر تأیید دسترسی این حساب از سرور بورس‌یار هستیم. اگر پاسخی نرسید، اتصال خود را بررسی کنید و دوباره تلاش کنید.',
   accessUnavailableTitle:'دسترسی تأیید نشد',
   accessUnavailableBody:'پیشخوان نتوانست دسترسی این حساب را بررسی کند. اتصال خود را بررسی کنید و دوباره تلاش کنید.',
   accessAccountNote:'جزئیات خصوصی پروفایل، دانلود و حذف داده‌ها پس از تأیید دسترسی از سوی سرور باز می‌شوند. تنظیمات ورود و تأیید ایمیل همین‌جا در دسترس است.',
   profileNotEnrolled:'این حساب نمی‌تواند ابزارهای خصوصی را باز کند، پس پروفایلی برای آن ذخیره نمی‌شود.'
  },
  signIn:{
   closedPilot:'این حساب نمی‌تواند ابزارهای خصوصی را باز کند',
   notEnrolled:'بورس‌یار حساب گوگل و حساب ایمیلی با نشانی تأییدشده را می‌پذیرد. با یکی از آن‌ها وارد شوید و سپس «بررسی دوباره» را بزنید.'
  }
 },
 ps:{
  registration:'بورس‌یار په پرانیستې ازمېښتي بڼه کې دی. هر څوک حساب جوړولی شي. شخصي وسیلې ستاسو د برېښنالیک پتې له تایید وروسته پرانیستل کېږي.',
  status:{
   checkEnrollment:'لاسرسی بیا وګورئ',
   checkingPilot:'د دې حساب لاسرسی کتل کېږي…',
   signedInBody:'ستاسو ننوتل ومنل شو. د بورس‌یار سرور لاسرسی بېل ګوري.',
   linkedBody:'ننوتل بریالی شو. د بورس‌یار سرور لاسرسی بېل ګوري.',
   enrolledTitle:'تاسو ننوتلي یاست',
   enrolledBody:'ستاسو شخصي وسیلې د کارولو لپاره چمتو دي.',
   notEnrolledTitle:'دا حساب شخصي وسیلې نشي پرانیستلای',
   notEnrolledBody:'بورس‌یار د ګوګل حساب او د تایید شوې پتې برېښنالیکي حساب مني. ووځئ او له یوه سره یې ننوځئ، یا «لاسرسی بیا وګورئ» وټاکئ.',
   backendErrorTitle:'لاسرسی ونه کتل شو'
  },
  dashboard:{
   accessUnverifiedBody:'ستاسو ننوتل بریالی شو، خو ستاسو د برېښنالیک پته لا نه ده تایید شوې. خپل برېښنالیک ته لېږل شوی د تایید لینک پرانیزئ، بیا «ما تایید کړی» وټاکئ. له هغې وروسته شخصي وسیلې پرانیستل کېږي.',
   accessNotEnrolledTitle:'دا حساب شخصي وسیلې نشي پرانیستلای',
   accessNotEnrolledBody:'بورس‌یار د ګوګل حساب او د تایید شوې پتې برېښنالیکي حساب مني. ووځئ او له یوه سره یې ننوځئ، یا «لاسرسی بیا وګورئ» وټاکئ.',
   accessCheckingTitle:'لاسرسی کتل کېږي…',
   accessCheckingBody:'د بورس‌یار سرور ته انتظار کوو چې د دې حساب لاسرسی تایید کړي. که ځواب ورنه کړي، خپله اړیکه وګورئ او بیا هڅه وکړئ.',
   accessUnavailableTitle:'لاسرسی تایید نه شو',
   accessUnavailableBody:'ډشبورډ د دې حساب لاسرسی ونه شو کتلای. خپله اړیکه وګورئ او بیا هڅه وکړئ.',
   accessAccountNote:'د پروفایل شخصي جزئیات، د معلوماتو ډاونلوډ او ړنګول هغه وخت پرانیستل کېږي چې سرور لاسرسی تایید کړي. د ننوتلو او تایید تنظیمات دلته شته.',
   profileNotEnrolled:'دا حساب شخصي وسیلې نشي پرانیستلای، نو هېڅ پروفایل ورته نه ساتل کېږي.'
  },
  signIn:{
   closedPilot:'دا حساب شخصي وسیلې نشي پرانیستلای',
   notEnrolled:'بورس‌یار د ګوګل حساب او د تایید شوې پتې برېښنالیکي حساب مني. له یوه سره یې ننوځئ، بیا «بیا کتنه» وټاکئ.'
  }
 }
};
// The beta text for a group, or an empty object while the pilot is closed.
export const betaText=(language,group)=>isPublicBeta()?(publicBetaCopy[language]??publicBetaCopy.en)[group]:undefined;
