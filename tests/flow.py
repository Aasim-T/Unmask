import os
from playwright.sync_api import sync_playwright
from pathlib import Path
Path('shots').mkdir(exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(**({'executable_path':os.environ['CHROMIUM_PATH']} if 'CHROMIUM_PATH' in os.environ else {}),args=['--no-sandbox'])
 t=b.new_page(viewport={'width':1080,'height':840})
 errors=[];requests=[]
 t.on('pageerror',lambda ex: errors.append(str(ex)))
 t.on('request',lambda req:requests.append(req.url))
 t.set_default_timeout(1800)
 t.goto((Path(__file__).resolve().parents[1]/'Unmask.html').as_uri()); t.locator('[data-g=compare]').click()
 t.context.set_offline(True)
 def c(*actions):
  for a in actions:
   try:t.locator(f'[data-a="{a}"]').click()
   except:print(errors,t.locator('body').inner_text(),a);raise
 def check(*keys):
  text=t.locator('body').inner_text()
  for key in keys:assert key in text,(text,key)
 def screen(name):t.screenshot(path='shots/'+name+'.png',full_page=True)
 def dotCounts():return t.eval_on_selector_all('svg.dots','a=>a.map(el=>el.querySelectorAll("circle").length)')
 def clear():c('clear','wipe');check('Start with free choice')
 screen('open6')
 c('free','pickB','send','pickB','send','begin','pickA','space')
 check('Selected A');assert dotCounts()==[4,6]
 screen('main6')
 c('help','back','view','one','lookB');assert dotCounts()==[6]
 c('view','explore','dot','dot','prev','repeat','pause');check('Paused');c('resume');check('Selected A')
 c('view','both','skip','back','finish','cancel','undo','pickB','send','finish','yes','pref1','show')
 check('1 answered · 0 skipped · 7 unanswered','1 correct','1 with format changes','Free choice. No layout comparison.','Answer help · 1')
 c('aid01','aid01','again');assert dotCounts()==[3,6];check('Usual space')
 c('pickA','send');check('1 answered');c('clear','cancelClear');clear()
 print('PASS practice, change, assistance, explore, pause, cancel, summary, follow-up, clear')
 c('compare','begin','pickA','leave','skip','yesSkip','next','finish','yes','pref3','changePref','pref2','show')
 check('0 answered · 1 skipped · 7 unanswered','Free choice. No layout comparison.')
 c('again','once1','finish','yes');check('Chosen for next time · Either');clear()
 c('free','finish','yes','pref3','show')
 check('No submitted answers to score','0 answered · 0 skipped · 8 unanswered')
 c('again','once0','pickB','send')
 check('Chosen for next time · Decide later');clear()
 c('compare','begin','pickA','space','pickB','send','next','skip','finish','yes','pref1','show')
 check('1 answered · 1 skipped · 6 unanswered','1 with format changes','Too few matched questions')
 clear()
 print('PASS opt-out, explicit skip, deferred preference, one-time choice')
 c('compare','begin')
 for side in 'BBAABBBA':c('pick'+side,'send','next')
 c('pref0','show');check('4 of 4 eligible pairs.','8 answered');c('aid01');check('3 of 4 eligible pairs.','Too few matched')
 c('aid01');check('4 of 4 eligible pairs.');clear()
 print('PASS complete deck, assistance suppresses totals, revocation restores')
 for w in (320,768,1280):
  t.set_viewport_size({'width':w,'height':850})
  for a in ('','compare','begin','pickA','space','view','explore','help','back','finish','yes','pref0','show','clear','wipe'):
   if a:c(a)
   assert t.evaluate('document.documentElement.scrollWidth <= innerWidth'),(w,a)
 print('PASS three widths')
 t.locator('[data-val=switch]').click()
 t.select_option('#speed','1500')
 c('free')
 t.clock.install()
 t.keyboard.down('Space');t.keyboard.down('Space')
 t.clock.fast_forward(2000)
 assert t.locator('.scan').get_attribute('data-a')=='pickA'
 t.keyboard.up('Space');t.clock.fast_forward(1550)
 assert t.locator('.scan').get_attribute('data-a')=='pickB'
 t.keyboard.press('Space');check('Selected B')
 t.keyboard.press('Escape');check('Paused');t.keyboard.press('Space');check('Selected B')
 t.evaluate("window.dispatchEvent(new Event('blur'))");check('Paused')
 t.keyboard.press('Space');check('Selected B')
 t.reload(); t.locator('[data-g=compare]').click()
 assert not errors,errors
 assert not [x for x in requests if not x.startswith('file:')],requests
 print('PASS Space start, hold, scan and selection, escape, blur, resume, local offline reload, no external requests or page errors')
 t.locator('[data-val=switch]').click()
 c('free')
 t.keyboard.press('Space')
 def choose(*actions):
  for a in actions:
   for k in range(32):
    target=t.locator('.scan')
    if target.count() and target.get_attribute('data-a')==a:break
    t.clock.fast_forward(3030)
   else:raise Exception((a,t.locator('body').inner_text()))
   t.keyboard.press('Space')
 choose('pickA','undo','pickB','send','begin','pickA','space','help','back','pause')
 t.keyboard.press('Space');check('Selected A')
 choose('pickB','send','next','skip','finish','yes','pref1','show');check('1 answered · 1 skipped · 6 unanswered')
 choose('again','pickA','send','clear','wipe');check('Start with free choice')
 assert not errors,errors
 print('PASS simulated switch route from practice through follow-up and clear')
 b.close()
