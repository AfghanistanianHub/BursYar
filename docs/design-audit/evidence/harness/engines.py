import sys,json,time,re
from selenium import webdriver
from selenium.webdriver.common.by import By
eng,shard=sys.argv[1],int(sys.argv[2]);S='SCRATCH'
src=open(S+'/audit/lib.mjs').read();probe=src[src.index('export const probe=')+len('export const probe='):].rstrip().rstrip(';')
if eng=='firefox':
  o=webdriver.FirefoxOptions();o.binary_location=S+'/ff/env/bin/FirefoxApp/firefox';o.add_argument('-headless');o.set_preference('ui.prefersReducedMotion',1);o.set_capability('proxy',{'proxyType':'direct'})
  d=webdriver.Firefox(options=o,service=webdriver.FirefoxService(S+'/ff/env/bin/geckodriver',log_output=S+f'/audit/out/gecko{shard}.log'))
else:
  o=webdriver.WebKitGTKOptions();o.binary_location='/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser';o.add_argument('--automation');o.set_capability('browserName','MiniBrowser')
  d=webdriver.WebKitGTK(options=o,service=webdriver.WebKitGTKService('/usr/bin/WebKitWebDriver'))
O='http://127.0.0.1:4300';R={'home':('','#bx-hero-title'),'find':('#/find','#research-search'),'check':('#/check','#source-url'),'prepare':('#/prepare','#document-upload-form'),'privacy':('#/privacy','#legal-title'),'terms':('#/terms','#legal-title')}
res=[];print(d.capabilities['browserName'],d.capabilities['browserVersion'],flush=True)
FRAME=eng=='webkit' or True
def ready(sel,t=20):
  e=time.time()+t
  while time.time()<e:
    if d.execute_script("const e=document.querySelector(arguments[0]);return !!e&&e.getBoundingClientRect().height>0",sel):return True
    time.sleep(.1)
  raise Exception('not ready '+sel)
for i,lang in enumerate(['en','fa','ps']):
  if i%3!=shard:continue
  d.get(O+'/x');d.execute_script("localStorage.setItem('bursyar-language',arguments[0])",lang)
  for w in (390,768,1440):
    for _ in range(3):
      d.set_window_size(w,900);time.sleep(.2);iw=d.execute_script('return innerWidth')
      if iw!=w:d.set_window_size(w+(w-iw),900);time.sleep(.2)
      iw=d.execute_script('return innerWidth')
    for n,(h,s) in R.items():
      r=dict(browser=eng,version=d.capabilities['browserVersion'],mode='out',lang=lang,width=w,actual=iw,name=n)
      try:
        d.get(O+'/?v='+n+str(w)+h);ready(s);d.execute_async_script("document.fonts.ready.then(()=>setTimeout(arguments[0],200))")
        r.update(d.execute_script('return ('+probe+')()'))
        r['lang_ok']=d.execute_script('return document.documentElement.lang')==lang
        d.save_screenshot(f'shots/{eng}-{n}-{lang}-{w}.png')
        if n=='find' and w==1440:
          r['focus']=d.execute_script("const e=document.querySelector('#research-search');e.focus();const s=getComputedStyle(e);return [s.outlineStyle,s.boxShadow,s.borderColor]")
        if n=='home' and w==390:
          d.find_element(By.CSS_SELECTOR,'.bx-menu>summary').click();r['menu']=d.execute_script("return document.querySelector('.bx-menu').open&&document.querySelector('.bx-menu-panel').getBoundingClientRect().height>50")
          d.get(O+'/?v=dlg');ready(s);d.find_element(By.CSS_SELECTOR,'.account>summary').click();time.sleep(.5)
          r['dialog']=d.execute_script("const x=document.querySelector('.account-dialog');const b=x.getBoundingClientRect();return [x.open,Math.round(b.left),Math.round(b.right),Math.round(b.bottom),innerHeight]")
      except Exception as e:r['error']=str(e)[:300]
      r['errors']=[];res.append(r)
d.quit();json.dump(res,open(f'out/{eng}-{shard}.json','w'));print(eng,shard,len(res),[x['error'] for x in res if 'error' in x][:3],[x.get('actual') for x in res[::6]])
