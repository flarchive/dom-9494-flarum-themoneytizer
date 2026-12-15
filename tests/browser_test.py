"""Local Chromium integration tests with mocked script insertion and reload. No real ads."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
import os
root=Path(__file__).parent.parent
code=(root/'js'/'forum.js').read_text()
import re
css=re.search(r'<style>(.*?)</style>',(root/'src'/'InjectAds.php').read_text()).group(1)
valid={'cmpStatus':'loaded','eventStatus':'tcloaded','gdprApplies':True,'tcString':'mock-accept','purpose':{'consents':{'1':True,'3':True,'4':True}},'vendor':{'consents':{'42':True},'disclosedVendors':{'42':True}}}
denied={**valid,'tcString':'mock-deny','eventStatus':'useractioncomplete','purpose':{'consents':{}}}
def ad(n,pos='beforeFooter',kind='banner',device='all',lazy=False,asynchronous=True):
 return dict(id=n,position=pos,kind=kind,device=device,lazy=lazy,desktop=90,mobile=100,**{'async':asynchronous})
html='''<!doctype html><html><head><style>body{margin:0}.space{height:2500px}.sideNav{width:300px}</style></head><body><div id="app"><main id="content"><section class="IndexPage"><div class="WelcomeHero">Hero</div><nav class="sideNav">nav</nav><div class="DiscussionList">List</div></section><div class="DiscussionPage"><div class="PostStream"><article class="PostStream-item" data-number="1">First post</article><article class="PostStream-item" data-number="2">Second post</article></div></div><div class="space"></div></main></div><footer id="footer">Footer</footer></body></html>'''
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None),headless=True,args=['--no-sandbox'])
 def fixture(ads,width=1280,extra_html='',navigation='safe',route=False):
  ctx=browser.new_context(viewport={'width':width,'height':720});page=ctx.new_page();calls=[];errors=[]
  page.on('pageerror',lambda e: errors.append(str(e)))
  page.set_content(html.replace('</head>','<style>'+css+'</style></head>').replace('</body>',extra_html+'</body>'))
  page.evaluate("""() => {
    window.mockUrls=[];window.mockReloads=0;
    window.__tcfapi=(cmd,v,cb)=>window.emitConsent=cb;
    const append=Node.prototype.appendChild;
    Node.prototype.appendChild=function(n){
      if(n.tagName==='SCRIPT' && n.src.startsWith('https://ads.themoneytizer.com/')){
        window.mockUrls.push(n.src);n.type='application/x-test';
        const result=append.call(this,n);setTimeout(()=>{window.mockScriptLoads=(window.mockScriptLoads||0)+1;n.onload();},0);return result;
      }
      return append.call(this,n);
    };
  }""")
  page.evaluate('(c)=>window.ncTmzConfig=c',dict(navigation=navigation,site='12345',ads=ads,reserve=True,distance=100,footerSelector='#footer, body',railId='myRail'))
  if route: page.evaluate("window.mockPath='/'")
  page.add_script_tag(content=code.replace('location.reload();','window.mockReloads++;').replace('location.pathname','(window.mockPath || location.pathname)'))
  return ctx,page,calls,errors
 def emit(p,c=valid):p.evaluate('(c)=>window.emitConsent(c,true)',c)
 def wait_calls(p,calls,n):
  p.wait_for_function('(n)=>(window.mockScriptLoads||0)>=n',arg=n,timeout=5000);calls[:]=p.evaluate('window.mockUrls');assert len(calls)==n,(n,calls)
 ctx,p,calls,errors=fixture([ad(28),ad(1,'aboveList'),ad(2,'afterFirstPost'),ad(6,'auto','auto',asynchronous=False),ad(16,'discussionEnd'),ad(20,'auto','auto','desktop')]);p.wait_for_timeout(100);assert not p.evaluate('window.mockUrls');emit(p,denied);p.wait_for_timeout(100);assert not p.evaluate('window.mockUrls');emit(p);wait_calls(p,calls,12)
 assert p.locator('#footer').evaluate('(e)=>e.previousElementSibling.firstElementChild.id')=='12345-28'
 assert p.locator('.DiscussionList').evaluate('(e)=>e.previousElementSibling.firstElementChild.id')=='12345-1'
 assert p.locator('[data-number="1"]').evaluate('(e)=>e.nextElementSibling.firstElementChild.id')=='12345-2'
 assert p.locator('[id="12345-16"]').evaluate('(e)=>e.classList.contains("outbrain-tm")')
 assert p.locator('[id="12345-6"] script').first.evaluate('(e)=>e.async') is False
 assert p.locator('#nc-tmz-rail-style').count()==1
 assert p.locator('[data-nc-tmz-shell="28"]').evaluate('(e)=>getComputedStyle(e).minHeight')=='90px'
 for i in range(0,len(calls),2):assert 'gen.js' in calls[i] and 'requestform.js' in calls[i+1]
 emit(p);p.wait_for_timeout(100);assert len(p.evaluate('window.mockUrls'))==12;assert not errors,errors
 # revoke -> reload requested; DOM cleared, no new requests.
 emit(p,denied);assert p.evaluate('window.mockReloads')==1
 assert len(p.evaluate('window.mockUrls'))==12;ctx.close()
 ctx,p,calls,errors=fixture([ad(28,lazy=True),ad(20,'auto','auto','desktop')],width=390);emit(p);p.wait_for_timeout(200);assert not p.evaluate('window.mockUrls');assert p.locator('[data-nc-tmz-shell="28"]').evaluate('(e)=>getComputedStyle(e).minHeight')=='100px';p.locator('#footer').scroll_into_view_if_needed();wait_calls(p,calls,2);assert p.locator('[id="12345-20"]').count()==0;assert not errors;ctx.close()
 ctx,p,calls,errors=fixture([ad(28)],extra_html='<div id="12345-28"></div>');emit(p);p.wait_for_timeout(100);assert not p.evaluate('window.mockUrls');assert p.locator('[id="12345-28"]').count()==1;ctx.close()
 ctx,p,calls,errors=fixture([ad(28)]);emit(p,{**valid,'vendor':{'consents':{'42':False}}});p.wait_for_timeout(100);assert not p.evaluate('window.mockUrls');emit(p,{**valid,'gdprApplies':False});p.wait_for_timeout(100);assert not p.evaluate('window.mockUrls');ctx.close()
 ctx,p,calls,errors=fixture([ad(28)]);p.locator('#footer').evaluate('(e)=>e.remove()');emit(p);p.wait_for_timeout(100);assert not p.evaluate('window.mockUrls');p.evaluate('document.body.insertAdjacentHTML("beforeend",\'<footer id="footer">Late footer</footer>\')');wait_calls(p,calls,2);ctx.close()
 ctx,p,calls,errors=fixture([ad(n,'beforeFooter' if n in [1,2,28,31,16] else 'auto','banner' if n in [1,2,28,31,16] else 'auto') for n in [1,2,31,28,16,6,11,15,5,20,39]])
 emit(p);wait_calls(p,calls,22);assert not errors,errors
 for n in [1,2,31,28,16,6,11,15,5,20,39]:
  assert f'https://ads.themoneytizer.com/s/gen.js?type={n}' in calls
  assert f'https://ads.themoneytizer.com/s/requestform.js?siteId=12345&formatId={n}' in calls
 ctx.close()
 # Realistic mobile slots: native 320px fits, desktop 728px returned on mobile is left untouched (provider issue).
 ctx,p,calls,errors=fixture([ad(1,'belowHero')],width=390)
 p.locator('.WelcomeHero').evaluate('''(e)=>{e.className="NovaHero";e.insertAdjacentHTML("afterend",'<div class="IndexPage-toolbar">Toolbar</div>')}''')
 emit(p);wait_calls(p,calls,2)
 assert p.locator('.IndexPage-toolbar').evaluate('(e)=>e.previousElementSibling.firstElementChild.id')=='12345-1'
 p.locator('[id="12345-1"]').evaluate('''(e)=>e.insertAdjacentHTML("beforeend",'<iframe title="mock mobile" style="width:320px;height:100px;border:0"></iframe>')''')
 p.wait_for_timeout(250);assert p.locator('[id="12345-1"] iframe').count()==1
 assert p.locator('[id="12345-1"] iframe').evaluate('(e)=>{let b=e.getBoundingClientRect();return b.left>=0 && b.right<=document.documentElement.clientWidth}')
 p.locator('[id="12345-1"] iframe').evaluate('(e)=>e.style.width="728px"')
 p.wait_for_timeout(650);assert p.locator('[id="12345-1"] iframe').count()==1;assert len(p.evaluate('window.mockUrls'))==2
 assert p.locator('[data-nc-tmz-shell="1"]').count()==1
 assert p.locator('[data-nc-tmz-shell="1"]').evaluate('(e)=>e.getBoundingClientRect().height')>=100
 assert p.locator('[id="12345-1"] iframe').evaluate('(e)=>e.getBoundingClientRect().width')==728
 assert not errors,errors;ctx.close()
 # Prevent requests in a narrow desktop sidebar and in the mobile rearranged sidebar.
 for width,side in [(1280,220),(390,390)]:
  ctx,p,calls,errors=fixture([ad(2,'sidebar')],width=width)
  p.locator('.sideNav').evaluate('(e,w)=>e.style.width=w+"px"',side)
  emit(p);p.wait_for_timeout(250);assert not p.evaluate('window.mockUrls');assert not p.locator('[data-nc-tmz-shell="2"]').count();assert not errors;ctx.close()
 ctx,p,calls,errors=fixture([ad(2,'sidebar')],width=1280);emit(p);wait_calls(p,calls,2);assert p.locator('.sideNav [id="12345-2"]').count()==1;ctx.close()
 # An undersized mobile container must not send requests or leave blank reservation.
 ctx,p,calls,errors=fixture([ad(1,'aboveList')],width=310);emit(p);p.wait_for_timeout(250)
 assert not p.evaluate('window.mockUrls');assert not p.locator('[data-nc-tmz-shell="1"]').count();ctx.close()
 # The network may briefly create a desktop-sized frame before switching to mobile.
 ctx,p,calls,errors=fixture([ad(28)],width=390);emit(p);wait_calls(p,calls,2)
 p.locator('[id="12345-28"]').evaluate("""(e)=>{let f=document.createElement('iframe');f.style.cssText='width:728px;height:100px;border:0';e.appendChild(f);setTimeout(()=>f.style.width='320px',100)}""")
 p.wait_for_timeout(550);assert p.locator('[id="12345-28"] iframe').count()==1;assert len(p.evaluate('window.mockUrls'))==2;assert not errors;ctx.close()
 ctx,p,calls,errors=fixture([ad(1,'belowHero')],width=440)
 p.locator('.WelcomeHero').evaluate('(e)=>e.className="MyCustomHero"')
 p.evaluate('window.ncTmzConfig.heroSelector=".MyCustomHero"');emit(p);wait_calls(p,calls,2)
 assert p.locator('.MyCustomHero').evaluate('(e)=>e.nextElementSibling.firstElementChild.id')=='12345-1'
 ctx.close()
 # Route fixtures replace only the Mithril-managed content; stable global footer stays connected.
 def nav(p,path,body):
  p.evaluate("""([path,body])=>{window.mockPath=path.split('?')[0];document.querySelector('#content').innerHTML=body;}""",[path,body])
 home='<section class="IndexPage"><div class="WelcomeHero">Hero</div><div class="DiscussionList">List</div></section>'
 disc='<div class="DiscussionPage"><div class="PostStream"><article class="PostStream-item" data-number="1">Post</article></div></div>'
 for mode in ['safe','spa']:
  ctx,p,calls,errors=fixture([ad(1,'aboveList'),ad(28),ad(6,'auto','auto'),ad(2,'afterFirstPost')],navigation=mode,route=True)
  p.locator('#content').evaluate('(e,h)=>e.innerHTML=h',home);emit(p);wait_calls(p,calls,6)
  nav(p,'/d/123-topic',disc);wait_calls(p,calls,8)
  assert p.locator('[id="12345-2"]').count()==1 and p.locator('[id="12345-1"]').count()==0
  p.evaluate("window.mockPath='/d/123-topic/9';document.querySelector('.PostStream').appendChild(document.createElement('span'))")
  p.wait_for_timeout(350);assert len(p.evaluate('window.mockUrls'))==8
  nav(p,'/',home);p.wait_for_timeout(500)
  expected=10 if mode=='spa' else 8
  assert len(p.evaluate('window.mockUrls'))==expected
  assert p.locator('[id="12345-1"]').count()==(1 if mode=='spa' else 0)
  assert p.locator('[id="12345-28"]').count()==1 and p.locator('[id="12345-6"]').count()==1
  # Repeated redraws of the same view cannot reload the tag.
  p.evaluate("document.querySelector('.DiscussionList').appendChild(document.createElement('span'))");emit(p);p.wait_for_timeout(250)
  assert len(p.evaluate('window.mockUrls'))==expected
  if mode=='spa':
   p.locator('[data-nc-tmz-shell="1"]').evaluate('(e)=>e.remove()');p.wait_for_timeout(250);assert len(p.evaluate('window.mockUrls'))==expected
  emit(p,denied);assert p.evaluate('window.mockReloads')==1;assert not errors,errors;ctx.close()
 # Consent is never granted implicitly on a route change.
 ctx,p,calls,errors=fixture([ad(1,'aboveList')],navigation='spa',route=True);emit(p,denied);nav(p,'/d/123-topic',disc);nav(p,'/',home);p.wait_for_timeout(350);assert not p.evaluate('window.mockUrls');ctx.close()
 # Document compatibility mode triggers one reload on a new view, not on queries or post anchors.
 ctx,p,calls,errors=fixture([ad(28)],navigation='document',route=True);emit(p);wait_calls(p,calls,2)
 nav(p,'/?sort=latest',home);p.wait_for_timeout(300);assert p.evaluate('window.mockReloads')==0
 nav(p,'/d/123-topic',disc);p.wait_for_timeout(350);assert p.evaluate('window.mockReloads')==1;assert len(p.evaluate('window.mockUrls'))==2;ctx.close()
 ctx,p,calls,errors=fixture([ad(28)],navigation='document',route=True);emit(p);wait_calls(p,calls,2)
 p.evaluate("document.body.insertAdjacentHTML('beforeend','<div class=Composer>Draft</div>')");nav(p,'/d/123-topic',disc);p.wait_for_timeout(350);assert p.evaluate('window.mockReloads')==0;ctx.close()
 # A recent navigation reload in this tab suppresses another, not a consent reload.
 ctx,p,calls,errors=fixture([ad(28)],navigation='document',route=True)
 p.evaluate("Object.defineProperty(window,'sessionStorage',{value:{getItem:()=>String(Date.now()),setItem:()=>{}}})")
 emit(p);wait_calls(p,calls,2);nav(p,'/d/123-topic',disc);p.wait_for_timeout(350);assert p.evaluate('window.mockReloads')==0
 emit(p,denied);assert p.evaluate('window.mockReloads')==1;ctx.close()
 # A pending lazy slot must not be requested after leaving the view.
 ctx,p,calls,errors=fixture([ad(1,'aboveList',lazy=True)],navigation='spa',route=True)
 p.locator('.IndexPage').evaluate('(e)=>e.style.marginTop="3000px"');emit(p);p.wait_for_timeout(150);assert not p.evaluate('window.mockUrls')
 nav(p,'/d/123-topic',disc);p.wait_for_timeout(350);assert not p.evaluate('window.mockUrls')
 nav(p,'/',home);wait_calls(p,calls,2);assert not errors;ctx.close()
 # The menu uses sibling selectors rather than a custom settings form. Check actual CSS in Chromium.
 menu_css=(root/'less/admin.less').read_text();menu_css=re.sub(r'^//.*$', '',menu_css,flags=re.M)
 ctx=browser.new_context(viewport={'width':390,'height':720});p=ctx.new_page()
 p.set_content('<style>'+menu_css+'</style><form><div class="nc-tmz-menu" data-active="general"></div><div class="nc-tmz-field nc-tmz-group-general">CMP</div><div class="nc-tmz-field nc-tmz-group-1"><input value="90"></div><div class="nc-tmz-field nc-tmz-group-28">Banner 28</div><button>Save</button></form>')
 assert p.locator('.nc-tmz-group-general').is_visible() and not p.locator('.nc-tmz-group-1').is_visible()
 p.locator('.nc-tmz-menu').evaluate('(e)=>e.dataset.active="1"');assert p.locator('.nc-tmz-group-1').is_visible();p.locator('input').fill('100')
 p.locator('.nc-tmz-menu').evaluate('(e)=>e.dataset.active="28"');assert p.locator('.nc-tmz-group-28').is_visible() and not p.locator('.nc-tmz-group-1').is_visible();assert p.locator('button').is_visible()
 p.locator('.nc-tmz-menu').evaluate('(e)=>e.dataset.active="1"');assert p.locator('input').input_value()=='100'
 ctx.close();browser.close()
 print('PASS: real Chromium, mocked network: responsive sizing, narrow sidebar, oversized creative retained, hero fallback, footer body guard, consent denial/grant/revocation, ordered scripts, all 11 known formats, placements, duplicate protection, desktop/mobile, lazy loading, delayed DOM, SPA routes, same-view redraw, consent and compatibility reload, no real ads')
