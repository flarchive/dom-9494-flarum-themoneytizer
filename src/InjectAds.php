<?php
namespace NuovaCaptur\Moneytizer;

use Flarum\Frontend\Document;
use Flarum\Settings\SettingsRepositoryInterface;
use Psr\Http\Message\ServerRequestInterface;

final class InjectAds
{
    public function __construct(private SettingsRepositoryInterface $settings) {}

    public function __invoke(Document $document, ServerRequestInterface $request): void
    {
        $get = fn($key) => $this->settings->get('nuovacaptur-themoneytizer.'.$key);
        if ($get('cmpEnabled') === '1' && trim((string)$get('cmp')) !== '') {
            $document->head[] = (string)$get('cmp');
        }
        // New master switch: old beta test switches must never enable live delivery on upgrade.
        if ($get('liveEnabled') !== '1' || !preg_match('/^[1-9][0-9]{0,11}$/D', $site = (string)$get('site'))) return;
        $catalog = json_decode(file_get_contents(__DIR__.'/formats.json'), true, 512, JSON_THROW_ON_ERROR);
        $positions = ['top','belowHero','aboveList','belowList','sidebar','sidebarBottom','afterFirstPost','discussionEnd','beforeFooter','afterFooter'];
        $known = array_column(array_filter($catalog, fn($f) => $f['id'] !== null), 'id');
        $ads = []; $seen = [];
        foreach ($catalog as $f) {
            $k = $f['key'];
            if ($get('ad'.$k) !== '1') continue;
            $id = $f['id'];
            if ($id === null) {
                $raw = trim((string)$get('formatId'.$k));
                if (!preg_match('/^[1-9][0-9]{0,5}$/D', $raw)) continue;
                $id = (int)$raw;
                if (in_array($id, $known, true)) continue;
            }
            if (isset($seen[$id])) continue;
            $seen[$id] = true;
            $pos = (string)$get('position'.$k);
            $dev = (string)$get('device'.$k);
            $height = fn($key,$default) => max(0,min(1200,is_numeric($get($key)) ? (int)$get($key) : $default));
            // Fixed desktop formats cannot be forced on mobile.
            $device = $f['device'] === 'desktop' ? 'desktop' : (in_array($dev,['all','desktop','mobile'],true)?$dev:$f['device']);
            $ads[] = ['id'=>$id,'key'=>$k,'kind'=>$f['kind'],'position'=>$f['kind']==='auto'?'auto':(in_array($pos,$positions,true)?$pos:$f['position']),
                'device'=>$device,'async'=>$get('async'.$k)===null?$f['asyncDefault']:$get('async'.$k)==='1',
                'lazy'=>$f['kind']==='banner'&&$get('lazy'.$k)==='1','desktop'=>$height('desktop'.$k,$f['heightDesktop']),'mobile'=>$height('mobile'.$k,$f['heightMobile'])];
        }
        if (!$ads) return;
        $rail = trim((string)$get('railId'));
        if (!preg_match('/^[A-Za-z_][A-Za-z0-9_-]{0,79}$/D',$rail)) $rail='';
        $navigation = (string)$get('navigation');
        if (!in_array($navigation, ['safe','spa','document'], true)) $navigation = 'safe';
        $config = ['navigation'=>$navigation,'site'=>$site,'ads'=>$ads,'reserve'=>$get('reserve')==='1',
            'distance'=>max(0,min(1000,(int)$get('distance'))),'footerSelector'=>substr((string)$get('footerSelector'),0,500),'railId'=>$rail,'heroSelector'=>substr((string)$get('heroSelector'),0,500)];
        $document->head[] = '<style>.nc-tmz-shell{display:block;width:100%;max-width:100%;min-width:0;box-sizing:border-box;margin-inline:auto;text-align:center}.nc-tmz-slot{margin-inline:auto;text-align:center;box-sizing:border-box}.nc-tmz-banner{display:block;min-width:0}.nc-tmz-slot[hidden]{display:none!important}.nc-tmz-auto{margin:0;padding:0;min-height:0}</style>';
        $json = json_encode($config, JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT|JSON_THROW_ON_ERROR);
        $document->foot[] = '<script>window.ncTmzConfig='.$json.';</script><script>'.file_get_contents(__DIR__.'/../js/forum.js').'</script>';
    }
}
