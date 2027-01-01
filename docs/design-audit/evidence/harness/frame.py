import sys,json,time
eng=sys.argv[1];src=open('engines.py').read().split("for i,lang in enumerate")[0]
sys.argv=['x',eng,sys.argv[2]];exec(src)
def main():
  res=[];lang=['en','fa','ps'][int(sys.argv[2])];d.get(O+'/x');d.execute_script("localStorage.setItem('bursyar-language',arguments[0])",lang);d.set_window_size(1000,900);d.set_script_timeout(30)
  for w in (320,390):
    for n,(h,s) in R.items():
      r=dict(browser=eng,lang=lang,width=w,name=n)
      try:
        d.get(O+'/licenses/none');d.execute_script("document.body.innerHTML='';document.body.style.margin=0;const f=document.createElement('iframe');f.id='F';f.style.cssText='border:0;height:844px;width:'+arguments[0]+'px';f.src=arguments[1];document.body.append(f)",w,'/?v='+n+str(w)+h)
        d.switch_to.frame(d.find_element(By.ID,'F'));ready(s);d.execute_async_script("document.fonts.ready.then(()=>setTimeout(arguments[0],250))");r['actual']=d.execute_script('return innerWidth');r.update(d.execute_script('return ('+probe+')()'))
        d.switch_to.default_content();d.save_screenshot(f'shots/f{eng}-{n}-{lang}-{w}.png')
      except Exception as e:r['error']=str(e)[:200];d.switch_to.default_content()
      res.append(r)
  json.dump(res,open(f'out/frame-{eng}-{lang}.json','w'),ensure_ascii=False)
  print(eng,lang,len(res),[(r['name'],r['width'],r.get('actual'),r.get('overflow'),r.get('off'),r.get('t24'),r.get('error')) for r in res if r.get('error') or r.get('overflow') or r.get('off') or r.get('t24') or r['actual']!=r['width']])
try:main()
finally:d.quit()
