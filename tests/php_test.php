<?php
namespace Flarum\Frontend { class Document { public array $head=[]; public array $foot=[]; } }
namespace Psr\Http\Message { interface ServerRequestInterface {} }
namespace Flarum\Settings { interface SettingsRepositoryInterface { public function get($key, $default=null); } }
namespace {
require __DIR__.'/../src/InjectAds.php';
class FakeSettings implements \Flarum\Settings\SettingsRepositoryInterface {
    public function __construct(private array $values) {}
    public function get($key,$default=null) {return $this->values[str_replace('nuovacaptur-themoneytizer.','',$key)]??$default;}
}
class FakeRequest implements \Psr\Http\Message\ServerRequestInterface {}
function check($value,$msg) {if (!$value) throw new \RuntimeException($msg);}
function inject($settings) {
    $doc=new \Flarum\Frontend\Document();
    (new \NuovaCaptur\Moneytizer\InjectAds(new FakeSettings($settings)))($doc,new FakeRequest());
    return $doc;
}
function config($doc) {
    $foot=implode('', $doc->foot);
    check(preg_match('/window\.ncTmzConfig=(.*?);<\/script>/s',$foot,$m)===1,'missing config');
    return json_decode($m[1],true,512,JSON_THROW_ON_ERROR);
}
$base=['cmpEnabled'=>'1','cmp'=>'<script>window.cmp=true;</script>','site'=>'12345','ad28'=>'1','enabled'=>'1','dry'=>'1'];
$d=inject($base);check(count($d->head)===1,'CMP must remain even with live disabled');check(!$d->foot,'beta flags must not enable live');
$base['liveEnabled']='1';$d=inject($base);$c=config($d);check($c['site']==='12345','site');check($c['navigation']==='safe','safe default');check(config(inject(array_replace($base,['navigation'=>'spa'])))['navigation']==='spa','spa opt-in');check(config(inject(array_replace($base,['navigation'=>'bad'])))['navigation']==='safe','invalid navigation');check($c['ads'][0]['id']===28,'format');check($c['ads'][0]['position']==='beforeFooter','default position');
$d=inject(array_replace($base,['site'=>'123<script>']));check(!$d->foot,'invalid site');
$all=$base;foreach([1,2,31,28,16,6,11,15,5,20,39] as $n)$all['ad'.$n]='1';
$all=array_replace($all,['adlarge'=>'1','formatIdlarge'=>'999','adlower'=>'1','formatIdlower'=>'999','adskyrail'=>'1','formatIdskyrail'=>'28','device20'=>'mobile','desktop28'=>'99999','mobile28'=>'-10','railId'=>'foo</style>','position28'=>'invalid']);
$c=config(inject($all));check(count($c['ads'])===12,'all 11 formats plus one custom, duplicate custom skipped');
$ads=array_column($c['ads'],null,'id');check($ads[20]['device']==='desktop','desktop only');check($ads[28]['desktop']===1200&&$ads[28]['mobile']===0,'bounds');check($c['railId']==='','rail sanitized');check($ads[999]['position']==='sidebar','custom slot');check($ads[28]['position']==='beforeFooter','invalid pos fallback');
check(str_contains(implode('',inject($all)->foot),'window.ncTmzConfig='),'payload');
echo "PASS: PHP injection, CMP, upgrade safety, all 11 known formats, custom ID/duplicates, validation and bounds\n";
}
