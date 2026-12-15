const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root,'js/admin.js'),'utf8');
const catalog = JSON.parse(fs.readFileSync(path.join(root,'src/formats.json'),'utf8'));
const php = fs.readFileSync(path.join(root,'extend.php'),'utf8');
const defaults = new Set([...php.matchAll(/^\s*'([^']+)'\s*=>/gm)].map(m=>m[1]));
const prefix = 'nuovacaptur-themoneytizer.';
for(const lang of ['it','en']){
  const yaml=fs.readFileSync(path.join(root,'locale',lang+'.yml'),'utf8');
  const labels=Object.fromEntries([...yaml.matchAll(/^    (\w+): (.*)$/gm)].map(m=>[m[1],m[2]]));
  const settings=new Map(); let menu;
  const app={data:{settings:{[prefix+'ad1']:'1'}},initializers:{add(id,fn){assert.equal(id,prefix.slice(0,-1));fn();}},registry:{for(){return {registerSetting(cfg){if(typeof cfg==='function'){menu=cfg;return;}assert(!settings.has(cfg.setting));settings.set(cfg.setting,cfg);}};}},translator:{trans(key,args,plain){assert.equal(plain,true,'explicit plain-text translation');const k=key.replace(prefix+'admin.','');assert(k in labels,'missing '+k);assert(!/[<>]/.test(labels[k]),'unsafe raw angle bracket: '+k);return labels[k];}}};
  const m=(tag,attrs,children)=>({tag,attrs,children});
  vm.runInNewContext(source,{app,m,module:{exports:{}}});
  assert.equal(typeof menu,'function');
  const page={settings:{}};let view=menu.call(page);
  assert.equal(view.attrs['data-active'],'general');
  assert(view.children[0].attrs.includes('1/14')); 
  const buttons=view.children[2].attrs;assert.equal(buttons.length,15);
  for(const button of buttons){button.attrs.onclick();view=menu.call(page);assert.equal(view.attrs['data-active'],button.attrs.key);}
  page.settings[prefix+'ad1']=()=> '0';view=menu.call(page);
  assert.equal(view.children[2].attrs[1].children[1].attrs.class,'is-off');
  assert(view.children[0].attrs.includes('0/14'));
  const expected=['liveEnabled','site','cmpEnabled','cmp','reserve','distance','footerSelector','heroSelector','railId','navigation'];
  for(const f of catalog){const k=f.key;expected.push('ad'+k,'async'+k);if(f.id===null)expected.push('formatId'+k);if(f.device!=='desktop')expected.push('device'+k);if(f.kind==='banner')expected.push('position'+k,'lazy'+k,'desktop'+k,'mobile'+k);}
  assert.equal(settings.size,expected.length);
  for(const k of expected){assert(defaults.has(k),'missing PHP default '+k);assert(settings.has(prefix+k),'missing field '+k);const group=settings.get(prefix+k).containerClassName;assert(group.includes('nc-tmz-group-'));}
  for(const [key,cfg] of settings){if(cfg.type==='select'){assert.equal(typeof cfg.options[cfg.default],'string',key);assert.equal(Object.keys(cfg.options).length,key.includes('.device')||key.endsWith('.navigation')?3:10);}}
  for(const f of catalog){assert.equal(settings.get(prefix+'ad'+f.key).containerClassName,'nc-tmz-field nc-tmz-group-'+f.key);}
  console.log('PASS menu navigation and '+lang+': '+settings.size+' unique settings; '+catalog.length+' format switches and all select options');
}
