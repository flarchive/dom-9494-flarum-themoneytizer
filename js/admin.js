(function () {
  'use strict';
  var id = 'nuovacaptur-themoneytizer';
  app.initializers.add(id, function () {
    var r = app.registry.for(id), priority=1000, group='general';
    function tr(key){return app.translator.trans(id+'.admin.'+key, {}, true);}
    function setting(key,type,extra) {
      r.registerSetting(Object.assign({setting:id+'.'+key,type:type,label:tr(key),help:tr(key+'_help'),containerClassName:'nc-tmz-field nc-tmz-group-'+group},extra||{}),priority--);
    }
    function select(key,options,def){setting(key,'select',{options:options,default:def});}
    function options(prefix,keys){var o={};keys.forEach(function(k){o[k]=tr(prefix+k);});return o;}
    setting('liveEnabled','boolean'); setting('site','text'); setting('cmpEnabled','boolean'); setting('cmp','textarea');
    setting('reserve','boolean'); setting('distance','number',{min:0,max:1000}); setting('footerSelector','text'); setting('heroSelector','text');
    select('navigation',options('navigation_',['safe','spa','document']),'safe');
    var formats=[{"key": "1", "custom": false, "kind": "banner", "position": "top", "device": "all"}, {"key": "2", "custom": false, "kind": "banner", "position": "sidebar", "device": "all"}, {"key": "31", "custom": false, "kind": "banner", "position": "top", "device": "all"}, {"key": "28", "custom": false, "kind": "banner", "position": "beforeFooter", "device": "all"}, {"key": "16", "custom": false, "kind": "banner", "position": "discussionEnd", "device": "all"}, {"key": "6", "custom": false, "kind": "auto", "position": "auto", "device": "all"}, {"key": "11", "custom": false, "kind": "auto", "position": "auto", "device": "all"}, {"key": "15", "custom": false, "kind": "auto", "position": "auto", "device": "all"}, {"key": "5", "custom": false, "kind": "auto", "position": "auto", "device": "desktop"}, {"key": "20", "custom": false, "kind": "auto", "position": "auto", "device": "desktop"}, {"key": "39", "custom": false, "kind": "auto", "position": "auto", "device": "all"}, {"key": "large", "custom": true, "kind": "banner", "position": "sidebar", "device": "all"}, {"key": "lower", "custom": true, "kind": "banner", "position": "beforeFooter", "device": "all"}, {"key": "skyrail", "custom": true, "kind": "auto", "position": "auto", "device": "desktop"}];
    var positions=options('pos_', ["top", "belowHero", "aboveList", "belowList", "sidebar", "sidebarBottom", "afterFirstPost", "discussionEnd", "beforeFooter", "afterFooter"]);
    // The menu is a native ExtensionPage setting callback. All fields are still
    // registered and rendered by Flarum, so switching sections never loses edits.
    r.registerSetting(function(){
      var page=this, active=page.ncTmzSection||'general';
      var items=[{key:'general',label:tr('menu_general')}].concat(formats.map(function(f){
        var name=id+'.ad'+f.key, stream=page.settings&&page.settings[name];
        var value=stream?stream():app.data.settings[name];
        return {key:f.key,label:tr('ad'+f.key),enabled:value===true||value==='1'||value===1};
      }));
      return m('div.nc-tmz-menu',{'data-active':active},[
        m('div.nc-tmz-menu-heading',tr('menu_title')+' — '+items.filter(function(item){return item.enabled;}).length+'/'+formats.length+' '+tr('menu_enabled_count')),
        m('p.helpText',tr('menu_help')),
        m('div.nc-tmz-menu-grid',items.map(function(item){
          return m('button.Button.nc-tmz-menu-button',{key:item.key,type:'button',class:active===item.key?'Button--primary':'', 'aria-pressed':active===item.key,onclick:function(){page.ncTmzSection=item.key;}},[
            m('span.nc-tmz-menu-label',item.label),item.key==='general'?null:m('span.nc-tmz-menu-state',{class:item.enabled?'is-on':'is-off'},tr(item.enabled?'menu_on':'menu_off'))
          ]);
        })),
        m('h3.nc-tmz-section-title',items.find(function(item){return item.key===active;}).label)
      ]);
    },2000,id+'.menu');
    formats.forEach(function(f){var k=f.key;group=k;setting('ad'+k,'boolean');if(k==='20')setting('railId','text');if(f.custom)setting('formatId'+k,'text');
      if(f.device!=='desktop')select('device'+k,options('device_',['all','desktop','mobile']),f.device);
      setting('async'+k,'boolean');
      if(f.kind==='banner'){select('position'+k,positions,f.position);setting('lazy'+k,'boolean');setting('desktop'+k,'number',{min:0,max:1200});setting('mobile'+k,'number',{min:0,max:1200});}
    });
  });
  module.exports = {};
})();
