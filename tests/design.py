from playwright.sync_api import sync_playwright
from pathlib import Path
import re,os
root=Path(__file__).resolve().parents[1]
def ratio(a,b):
 def lum(x):
  c=[int(x[i:i+2],16)/255 for i in (1,3,5)]
  return sum(x*y for x,y in zip([.2126,.7152,.0722],[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in c]))
 a,b=sorted([lum(a),lum(b)])
 return (b+.05)/(a+.05)
palettes=0
for theme in (root/'src/styles/tokens.css').read_text().split('}'):
 d=dict(re.findall(r'--(\w+):\s*(#[a-f0-9]+);',theme))
 if not d: continue
 palettes+=1
 print(d['paper'],end=' ')
 for a,b in [('ink','surface'),('muted','paper'),('brand','on'),('brand','tint'),('brand','art'),('focus','surface'),('edge','surface'),('danger','surface')]:
  v=ratio(d[a],d[b])
  print(a,b,round(v,2),end=' / ')
  assert v>=(3 if a in ('focus','edge') else 4.5)
 print()
assert palettes==2
with sync_playwright() as pw:
 b=pw.chromium.launch(**({'executable_path':os.environ['CHROMIUM_PATH']} if 'CHROMIUM_PATH' in os.environ else {}),args=['--no-sandbox'])
 t=b.new_page(viewport={'width':1280,'height':900},reduced_motion='reduce')
 errors=[]
 t.on('pageerror',lambda ex: errors.append(str(ex)))
 t.set_default_timeout(2300)
 t.goto((root/'Unmask.html').as_uri()); t.locator('[data-g=compare]').click()
 t.evaluate('document.fonts.ready')
 t.context.set_offline(True)
 def c(a):t.locator('[data-a="'+a+'"]').click()
 def screen(name):
  t.mouse.move(0,0);t.screenshot(path='shots/'+name+'.png',full_page=True)
 def bounds():
  return t.eval_on_selector_all('button:visible,select:visible','els=>els.map(e=>[e.textContent,e.offsetWidth,e.offsetHeight]).filter(([k,w,h])=>w<48||h<48)')
 def check(stage):
  assert t.evaluate('document.documentElement.scrollWidth<=innerWidth'), (w,stage)
  assert not bounds(), (w,stage,bounds())
  assert t.evaluate("[...document.querySelectorAll('button')].every(e=>getComputedStyle(e).transitionDuration==='0s')")
 Path('shots').mkdir(exist_ok=True)
 screen('start')
 t.locator('#quiet').click()
 assert t.locator('.meadow').is_hidden()
 t.locator('#quiet').click()
 t.locator('[data-val=keyboard]').focus()
 t.keyboard.press('Enter')
 t.keyboard.press('Tab')
 assert t.evaluate("document.activeElement.dataset.val==='switch' && getComputedStyle(document.activeElement).outlineWidth==='4px'")
 for _ in range(3):t.keyboard.press('Tab')
 assert t.evaluate("document.activeElement.dataset.a==='free'")
 t.keyboard.press('Enter')
 t.keyboard.press('Tab');t.keyboard.press('Enter')
 assert t.locator('.status').inner_text().startswith('Selected A')
 t.keyboard.press('Escape');t.keyboard.press('Tab');t.keyboard.press('Enter')
 assert 'Selected A' in t.locator('.status').inner_text()
 print('PASS keyboard setup, focus, select, pause, resume, hide art')
 t.reload(); t.locator('[data-g=compare]').click()
 for w in (1280,1024,820,640,390,320):
  t.set_viewport_size({'width':w,'height':900})
  if w==1280:
   for a in ("compare","begin","pickA","space","pickB","send","next","skip","finish","yes","pref1","show"):c(a)
   screen("teacher");c("clear");c("wipe")
  if w in (390,820,320):screen('phone'+str(w))
  check('setup')
  c('compare');check('practice');c('begin');check('question')
  if w==1280:screen('question')
  c('pickA')
  box=lambda:t.eval_on_selector_all('.group button,.tools button','e=>e.map(b=>[b.offsetTop,b.offsetLeft,b.offsetWidth,b.offsetHeight])')
  old=box()
  c('space')
  assert old==box(), (w,old,box())
  check('spacing')
  if w==1280:screen('selected')
  if w==390:screen('phoneQ')
  t.locator('#theme').click()
  assert t.locator('html').get_attribute('data-theme')=='dark'
  if w==1280:screen('dark')
  t.emulate_media(forced_colors='active')
  assert t.evaluate("getComputedStyle(document.querySelector('.dots')).fill!==getComputedStyle(document.querySelector('.group')).backgroundColor")
  if w==1280:screen('forced')
  t.emulate_media(forced_colors='none')
  for a in ('view','explore','help','back','pause','resume','view','both','pickB','send','next','skip','finish','yes','pref1','show','aid01','again','pickB','send','clear','wipe'):
   c(a);check(a)
   if w==1280 and a in ('show','help','yes'):screen(a)
   if w==390 and a=='show':screen('reviewphone')
  assert t.locator('html').get_attribute('data-theme')=='light'
 assert not errors,errors
 print('PASS viewport, target, draft layout stability, reduced motion, dark and emulated forced colours')
 b.close()
