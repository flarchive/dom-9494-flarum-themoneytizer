(function () {
  'use strict';
  var c=window.ncTmzConfig;
  if (!c || window.ncTmzStarted) return;
  window.ncTmzStarted=true;
  var allowed=false, started=false, reloading=false, lastChoice=null, epoch=0;
  var states=new Map(), queue=Promise.resolve(), mountObserver=null, mountTimer=null, retryTimer=null;
  // Flarum changes the trailing post number while scrolling a discussion.
  // Treat that as the same view, and ignore filters/query/hash changes.
  function routeKey(){
    var path=location.pathname.replace(/\/+$/,'')||'/';
    var discussion=path.match(/^(.*\/d\/)(\d+)(?:[-/]|$)/);
    return discussion?discussion[1]+discussion[2]:path;
  }
  var currentRoute=routeKey(), routeGeneration=0, navigationTimer=null, routeObserver=null;
  var navigation=['spa','document'].includes(c.navigation)?c.navigation:'safe';
  var wide=window.matchMedia('(min-width: 1024px)').matches;
  function eligible(t,ok) {
    if (!ok||!t||t.cmpStatus!=='loaded'||!['tcloaded','useractioncomplete'].includes(t.eventStatus)) return false;
    if (t.gdprApplies!==true||typeof t.tcString!=='string'||!t.tcString.trim()) return false;
    var p=t.purpose&&t.purpose.consents||{}, v=t.vendor&&t.vendor.consents||{}, disclosed=t.vendor&&t.vendor.disclosedVendors;
    // Coarse gate, not a substitute for vendor-specific decisions. Official tags must use the unchanged CMP signals.
    return [1,3,4].every(function(n){return p[n]===true;}) && Object.keys(v).some(function(k){return v[k]===true&&(!disclosed||disclosed[k]===true);});
  }
  function q(s){try{return document.querySelector(s);}catch(e){return null;}}
  function first(selectors,root){
    root=root||document;
    for(var i=0;i<selectors.length;i++){
      try{var nodes=root.querySelectorAll(selectors[i]);for(var j=0;j<nodes.length;j++){
        var n=nodes[j];if(n!==document.body&&n!==document.documentElement&&n.getClientRects().length&&n.getBoundingClientRect().width>0)return n;
      }}catch(e){}
    }return null;
  }
  function footer(){
    // querySelector on a comma-separated selector is document order, not priority.
    return first((c.footerSelector||'').split(',').concat(['#footer','.App-footer','footer[role="contentinfo"]','body > footer']));
  }
  function onCurrentPage(){return routeKey()===currentRoute&&!navigationTimer;}
  function isSidebar(ad){return ad.position==='sidebar'||ad.position==='sidebarBottom';}
  function isGlobal(ad){return ['auto','top','beforeFooter','afterFooter'].includes(ad.position);}
  function minWidth(ad){
    if(ad.kind!=='banner')return 0;
    if(ad.id===1||ad.id===28)return wide?728:320;
    if(ad.id===31)return wide?970:320;
    if(ad.id===2||ad.key==='large'||ad.key==='lower')return 300;
    return 0; // Variable-size native format; rely on available width.
  }
  function available(shell){
    var r=shell.getBoundingClientRect(), viewport=document.documentElement.clientWidth;
    return Math.max(0,Math.min(r.right,viewport)-Math.max(r.left,0));
  }
  function fits(st){var w=available(st.shell);return w>0&&w+1>=minWidth(st.ad);}
  function removeSlot(st){
    if(st.observer){st.observer.disconnect();st.observer=null;}
    if(st.shell){st.shell.remove();st.shell=null;}
    st.slot=null;
  }
  function url(id,part){return 'https://ads.themoneytizer.com/s/'+(part===0?'gen.js?type='+id:'requestform.js?siteId='+c.site+'&formatId='+id);}
  function duplicate(ad) {
    if(document.getElementById(c.site+'-'+ad.id))return true;
    return Array.from(document.scripts).some(function(s){
      try{var u=new URL(s.src,location.href);return u.hostname==='ads.themoneytizer.com'&&((u.pathname==='/s/gen.js'&&u.searchParams.get('type')===String(ad.id))||(u.pathname==='/s/requestform.js'&&u.searchParams.get('siteId')===c.site&&u.searchParams.get('formatId')===String(ad.id)));}catch(e){return false;}
    });
  }
  function place(slot,ad) {
    var target=null, mode='before';
    // During transitions the previous page can remain in the DOM while the next loads.
    var discussion=/(?:^|\/)d\/\d+$/.test(currentRoute);
    if(routeGeneration>0&&((discussion&&['belowHero','aboveList','belowList'].includes(ad.position))||(!discussion&&['afterFirstPost','discussionEnd'].includes(ad.position))))return false;
    switch(ad.position){
      case 'auto':document.body.appendChild(slot);return true;
      case 'top':target=q('#content, .App-content');if(!target){target=q('#app, #App');}break;
      case 'belowHero':
        target=first((c.heroSelector?[c.heroSelector]:[]).concat(['.IndexPage .WelcomeHero','.IndexPage .IndexPage-hero','.IndexPage .Hero','.WelcomeHero','.IndexPage > .Hero']));mode='after';
        if(!target){target=first(['.IndexPage .IndexPage-toolbar','.IndexPage .DiscussionList']);mode='before';}
        break;
      case 'aboveList':target=q('.IndexPage .DiscussionList');break;
      case 'belowList':target=q('.IndexPage .DiscussionList');mode='after';break;
      case 'sidebar':target=first(['.IndexPage-nav','.IndexPage .sideNav','.DiscussionPage-nav']);mode='prepend';break;
      case 'sidebarBottom':target=first(['.IndexPage-nav','.IndexPage .sideNav','.DiscussionPage-nav']);mode='append';break;
      case 'afterFirstPost':target=q('.DiscussionPage .PostStream-item[data-number="1"], .DiscussionPage .PostStream-item[data-index="0"]');mode='after';break;
      case 'discussionEnd':target=q('.DiscussionPage .PostStream');mode='after';break;
      case 'beforeFooter':case 'afterFooter':target=footer();mode=ad.position==='afterFooter'?'after':'before';break;
    }
    if(!target||!target.parentNode)return false;
    // A hidden sidebar is not an eligible position on this viewport.
    if(ad.position==='sidebar'||ad.position==='sidebarBottom'){
      if(!wide||target.getClientRects().length===0)return false;
    }
    if(mode==='prepend')target.insertBefore(slot,target.firstChild);
    else if(mode==='append')target.appendChild(slot);
    else if(mode==='after')target.parentNode.insertBefore(slot,target.nextSibling);
    else target.parentNode.insertBefore(slot,target);
    return true;
  }
  function addScript(slot,src,asynchronous) {
    return new Promise(function(resolve,reject){
      var s=document.createElement('script'), finished=false;
      var timeout=setTimeout(function(){if(!finished){finished=true;reject(new Error('timeout'));}},15000);
      function finish(ok){if(finished)return;finished=true;clearTimeout(timeout);if(ok)resolve();else reject(new Error('script error'));}
      s.async=asynchronous;s.onload=function(){finish(true);};s.onerror=function(){finish(false);};s.src=src;slot.appendChild(s);
    });
  }
  function railRule(){
    if(!c.railId||document.getElementById('nc-tmz-rail-style'))return;
    var s=document.createElement('style');s.id='nc-tmz-rail-style';
    s.textContent='@media(min-width:1024px){#'+c.railId+'{position:fixed;right:0;top:90px;z-index:99999999}}';document.head.appendChild(s);
  }
  function schedule(st) {
    if(!allowed||!onCurrentPage()||st.queued||st.attempted||!st.slot||!st.slot.isConnected)return;
    if(st.observer){st.observer.disconnect();st.observer=null;}
    st.queued=true;
    var token=epoch, generation=routeGeneration, slot=st.slot;
    queue=queue.then(async function(){
      if(st.slot!==slot)return;
      st.queued=false;
      if(!allowed||!onCurrentPage()||token!==epoch||generation!==routeGeneration||st.attempted||!slot.isConnected)return;
      if(st.ad.kind==='banner'&&!fits(st)){removeSlot(st);st.skippedRoute=routeGeneration;return;}
      if(duplicate(st.ad)){removeSlot(st);st.attempted=true;return;}
      st.attempted=true;st.lastAttempt=routeGeneration;started=true;
      var ad=st.ad;
      slot.id=c.site+'-'+ad.id;
      if(ad.id===16)slot.classList.add('outbrain-tm');
      if(ad.id===20)railRule();
      try{
        await addScript(slot,url(ad.id,0),ad.async);
        if(!allowed||token!==epoch||!slot.isConnected||st.slot!==slot||(!isGlobal(ad)&&generation!==routeGeneration))return;
        await addScript(slot,url(ad.id,1),ad.async);
      }catch(e){console.warn('[The Moneytizer Optimizer] Format '+ad.id+': loader failed');}

    }).catch(function(){/* isolate failures between formats */});
  }
  function mount(st) {
    if(st.attempted||st.queued||st.slot||st.skippedRoute===routeGeneration||!allowed||!onCurrentPage())return true;
    if(st.ad.device==='desktop'&&!wide||st.ad.device==='mobile'&&wide||isSidebar(st.ad)&&!wide)return true;
    if(duplicate(st.ad)){st.attempted=true;return true;}
    var ad=st.ad, slot=document.createElement('div'), shell=slot;
    slot.className='nc-tmz-slot'+(ad.kind==='auto'?' nc-tmz-auto':' nc-tmz-banner');
    slot.dataset.ncTmz=String(ad.id);
    if(ad.kind==='banner'){
      shell=document.createElement('div');shell.className='nc-tmz-shell';shell.dataset.ncTmzShell=String(ad.id);
      // Reserve on the outer element; keep the vendor ID on its own unmodified tag container.
      var height=wide?ad.desktop:ad.mobile;
      if(c.reserve&&height>0){shell.style.minHeight=height+'px';}
      else if(ad.lazy)shell.style.minHeight='1px';
      shell.appendChild(slot);
    }
    if(!place(shell,ad))return false;
    st.slot=slot;st.shell=shell;
    if(ad.kind==='banner'&&!fits(st)){console.info('[The Moneytizer Optimizer] Format '+ad.id+': insufficient slot width; skipped');removeSlot(st);st.skippedRoute=routeGeneration;return true;}
    if(ad.lazy&&'IntersectionObserver' in window){
      st.observer=new IntersectionObserver(function(entries){if(entries.some(function(e){return e.isIntersecting;})&&allowed)schedule(st);},{rootMargin:c.distance+'px 0px'});
      st.observer.observe(shell);
    }else schedule(st);
    return true;
  }
  function stopMount(){if(mountObserver){mountObserver.disconnect();mountObserver=null;}if(mountTimer){clearTimeout(mountTimer);mountTimer=null;}if(retryTimer){clearTimeout(retryTimer);retryTimer=null;}}
  function activate(){
    if(!allowed||!onCurrentPage())return;
    var pending=false;states.forEach(function(st){if(!mount(st))pending=true;});
    if(!pending){stopMount();return;}
    if(!mountObserver&&'MutationObserver' in window){
      mountObserver=new MutationObserver(function(){if(!retryTimer)retryTimer=setTimeout(function(){retryTimer=null;activate();},60);});
      mountObserver.observe(document.body,{childList:true,subtree:true});
      mountTimer=setTimeout(stopMount,12000);
    }
  }
  function isForumView(path){return /(?:^|\/)d\/\d+$/.test(path)||!/(?:^|\/)(?:u|settings|notifications|admin|logout|login)(?:\/|$)/.test(path);}
  function busy(){
    // Avoid reloading while a composer or modal is active; a reload could lose edits.
    if(document.activeElement&&document.activeElement.matches('textarea, input:not([type=button]):not([type=submit]), [contenteditable=true]'))return true;
    return Array.from(document.querySelectorAll('.Composer, .ModalManager .Modal, .Modal')).some(function(n){var r=n.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(n).visibility!=='hidden';});
  }
  function reconcile(){
    if(!allowed||!onCurrentPage())return;
    states.forEach(function(st){
      if(st.shell&&(!st.shell.isConnected||!st.slot||!st.slot.isConnected)){
        removeSlot(st);st.queued=false;
      }
      // In SPA mode only re-request a lost banner after a genuine new view.
      // Never rerun auto formats or a still connected slot, or retry a same-view failure.
      if(navigation==='spa'&&st.ad.kind==='banner'&&!st.shell&&st.attempted&&st.lastAttempt>=0&&st.lastAttempt<routeGeneration){st.attempted=false;}
      if(st.slot&&!st.attempted&&!st.queued&&!st.observer)schedule(st);
    });
    activate();
  }
  // Limit navigation-triggered reloads across full documents in this tab.
  // Consent-change reloads are separate and must never be throttled.
  var lastNavigationReload=0;
  function mayReloadNavigation(){
    var now=Date.now(), key='nc-tmz-navigation-reload', previous=lastNavigationReload;
    try{previous=Math.max(previous,Number(sessionStorage.getItem(key))||0);}catch(e){}
    if(now-previous<5000)return false;
    lastNavigationReload=now;
    try{sessionStorage.setItem(key,String(now));}catch(e){}
    return true;
  }
  function routeChanged(){
    if(!allowed||reloading)return;
    var next=routeKey();
    if(next===currentRoute)return;
    currentRoute=next;routeGeneration++;stopMount();
    states.forEach(function(st){
      // Drop pending route-specific lazy slots. Keep connected requested slots intact.
      if(!st.attempted&&st.shell){removeSlot(st);st.queued=false;}
    });
    if(navigationTimer)clearTimeout(navigationTimer);
    navigationTimer=setTimeout(function(){
      navigationTimer=null;
      if(!allowed||reloading||routeKey()!==currentRoute)return;
      if(navigation==='document'&&isForumView(currentRoute)&&!busy()&&mayReloadNavigation()){
        reloading=true;stop();location.reload();return;
      }
      reconcile();
    },200);
  }
  var reconcileTimer=null;
  function observeRoute(){
    routeChanged();
    if(!allowed||reloading||navigationTimer||reconcileTimer)return;
    // Only reconcile if an owned slot disappeared; ordinary ad DOM mutations are ignored.
    var lost=false;states.forEach(function(st){if(st.shell&&(!st.shell.isConnected||!st.slot||!st.slot.isConnected))lost=true;});
    if(lost)reconcileTimer=setTimeout(function(){reconcileTimer=null;reconcile();},60);
  }
  window.addEventListener('popstate',observeRoute);
  if('MutationObserver' in window&&document.body){routeObserver=new MutationObserver(observeRoute);routeObserver.observe(document.body,{childList:true,subtree:true});}
  function stop(){
    epoch++;stopMount();
    if(navigationTimer){clearTimeout(navigationTimer);navigationTimer=null;}
    if(reconcileTimer){clearTimeout(reconcileTimer);reconcileTimer=null;}
    states.forEach(function(st){removeSlot(st);st.queued=false;});
    var css=document.getElementById('nc-tmz-rail-style');if(css)css.remove();
  }
  function update(t,ok){
    if(reloading)return;
    if(ok&&t&&t.eventStatus==='cmpuishown')return;
    var valid=ok&&t&&['tcloaded','useractioncomplete'].includes(t.eventStatus);
    var changed=valid&&lastChoice!==null&&t.tcString!==lastChoice;
    if(valid)lastChoice=t.tcString||null;
    allowed=eligible(t,ok);
    // Third-party code cannot be reliably unloaded: reload on consent change after first request.
    if(started&&(!allowed||changed)){allowed=false;reloading=true;stop();location.reload();return;}
    if(!allowed){stop();return;}
    if(routeKey()!==currentRoute){currentRoute=routeKey();routeGeneration++;}
    reconcile();
  }
  c.ads.forEach(function(ad){states.set(ad.id,{ad:ad,attempted:false,lastAttempt:-1,skippedRoute:-1,queued:false,slot:null,shell:null,observer:null});});
  var tries=0;
  function connect(){if(typeof window.__tcfapi==='function'){try{window.__tcfapi('addEventListener',2,update);}catch(e){console.warn('[The Moneytizer Optimizer] CMP API unavailable');}}else if(++tries<120)setTimeout(connect,250);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',connect,{once:true});else connect();
})();
