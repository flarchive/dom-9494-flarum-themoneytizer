# The Moneytizer Optimizer — 1.0.0

Unofficial universal extension for Flarum 2.x and PHP 8.3+. MIT. Not affiliated with or endorsed by The Moneytizer. No extra production dependencies or migrations. No test switches, placeholders, manual TCF IDs or publisher-specific credentials in the production interface. Site ID is the numeric site identifier from Moneybox, not the seller ID in ads.txt. Use your own approved domain and official CMP configuration.

## Requirements and status

- Flarum 2.x (the RC5 predecessor was exercised on Flarum 2.0.2 by its publisher); PHP 8.3 or later in the 8.x series.
- Approved Moneybox website, authorized formats, official CMP, up-to-date ads.txt.
- Safe navigation is the supported default. SPA and Compatible are experimental.
- This is an independent integration, not an official The Moneytizer plugin. Before enabling live delivery, confirm with The Moneytizer that dynamic tags are supported and enforce individual vendor consent choices. The extension's gate is not a vendor-level consent check.

## Installation / upgrade

Back up forum files and database. Disable advertising during upgrades, keep exactly one CMP active, and retain earlier extension directories for rollback. Once this repository is tagged and listed on Packagist:

```sh
composer require nuovacaptur/flarum-themoneytizer:^1.0
php flarum cache:clear
```

For the local ZIP distribution, extract into `~/extensions` (folder `flarum-themoneytizer-1.0.0`). The public composer.json deliberately has no version field; the local path repository supplies the version explicitly. From the forum root at `~/public_html`:

```sh
cd ~/public_html
composer config repositories.nc-tmz '{"type":"path","url":"../extensions/flarum-themoneytizer-1.0.0","options":{"versions":{"nuovacaptur/flarum-themoneytizer":"1.0.0"},"symlink":false}}'
composer require nuovacaptur/flarum-themoneytizer:1.0.0 --dry-run
composer require nuovacaptur/flarum-themoneytizer:1.0.0
php flarum cache:clear
composer show nuovacaptur/flarum-themoneytizer
```

On an existing forum all RC5 settings are preserved, including the saved master switch and navigation mode. On new installations the master switch and every ad format default OFF; navigation defaults to Safe. Enable the extension in Flarum admin. Enter your Site ID, configure one official CMP, choose approved formats and positions, and save. Remove duplicate original ad tags before enabling live delivery. Keep ads.txt updated separately.

## Administration

The General/CMP section and 14 format sections use native Flarum settings. Switching menus retains unsaved edits. The heading counts enabled format switches, not actual delivered ads. The Site ID and CMP code are supplied by each administrator, not embedded in this package. The optional right rail ID and custom selectors are theme/publisher-specific. The extension adds no iframe, and does not resize or remove oversized creatives after loading.

## Internal navigation

- **Safe (recommended/default):** each format is requested at most once per full document. Newly available positions can be loaded on later routes. A banner destroyed by a Flarum redraw may remain absent until a full page load.
- **SPA (experimental, network approval required):** on a genuine new route, a lost positional banner may be requested again after consent and layout checks. Connected slots remain intact. Automatic formats are never re-requested within the same document. No periodic refresh or same-route retries. This mode did not consistently restore the top banner on the publisher's RC5 installation. Only enable with network approval and after validating the integration.
- **Compatible (experimental):** reloads the document on detected forum-route changes after consent, except when an active editor/modal is detected or a navigation-triggered reload was made in the preceding five seconds. The limiter uses sessionStorage where available, with an in-document fallback. It reduces rapid reloads but cannot guarantee seamless navigation or preservation of all drafts. The user may experience interruptions; prefer Safe. Consent-related reloads are separate and are not throttled.

Route detection is DOM-based; changes in post number, query and hash do not trigger navigation reloads. No-fill and third-party state cannot be reliably detected. The network's Smart Refresh is untouched. The public publisher guide prohibits duplicate tags on a page; it does not establish approval for this SPA integration.

References: https://us.themoneytizer.com/publisherguide and https://us.themoneytizer.com/faq/smart-ad-refresh .

## Formats

| Format | ID | Placement | Nominal size (desktop) |
| --- | --- | --- | --- |
| Top leaderboard | 1 | Selectable | 728x90 |
| Top rectangle | 2 | Selectable | 300x250 |
| Billboard | 31 | Selectable | 970x250 |
| Bottom leaderboard | 28 | Selectable | 728x90 |
| Recommended content | 16 | Selectable, outbrain-tm class | Variable |
| Footer / Slide-in | 6 | Network controlled | 728x90 / 300x250 |
| In-text | 11 | Network controlled | Variable |
| Interstitial | 15 | Network controlled | Variable |
| Skin | 5 | Network controlled, desktop only | Variable |
| Double megaskyscraper | 20 | Network controlled, desktop only | 2 x 120x600 |
| POP | 39 | Network controlled | Intrusive redirect |
| Large rectangle | User-supplied ID | Selectable | 300x600 |
| Bottom rectangle | User-supplied ID | Selectable | 300x250 |
| Double Skyrail | User-supplied ID | Network controlled, desktop only | 2 x 120x600 |

The last three only load after an exact numeric format ID from an approved generated tag is entered. No IDs are guessed. A known ID cannot be repeated by custom formats. For format 20, if Moneybox provides a CSS rule with a publisher-specific right rail element ID, enter only the ID without `#` in the optional right rail setting. The CSS rule is then installed when that format loads; no publisher-specific ID is built in. Automatic formats are not moved into post/hero slots. Skin and automatic formats may need parser-inserted tags or network-specific integrations and must be validated individually. POP and Interstitial can be disruptive; they are not recommended defaults.

## Consent and limitations

The integrated CMP is the administrator's original official code in the real document head. A valid TCF consent event, GDPR applies, purposes 1, 3 and 4, and at least one consented vendor (disclosed if the CMP reports disclosure) are required before the extension inserts any ad script. Unknown/missing CMP, refusal and non-GDPR contexts fail closed. This coarse filter does NOT prove a legal basis for any specific vendor. The official network tags must read the real TCF signals and enforce each vendor's actual permitted purposes and bases, including partial consent. The network's public guidance says ads are consent-dependent, but dynamic insertion and per-vendor enforcement have not been independently confirmed. Verify those before general public deployment; this package is not a GDPR compliance certification. No custom TC strings, fake consent, pre-consent loaders or publisher credentials are generated. Revocation/change after scripts start removes the extension slots and requests a full reload; previously executed third-party code cannot be reliably unloaded. No repeat SPA requests in Safe mode; optional SPA mode allows a new route-specific request only under the conditions above. No refresh on resize. The network's own Smart Refresh is untouched.

## Positions and performance

One connected container per approved format; in Safe mode at most one request per format per full document. Standard banners can be placed at page top, below welcome hero, above/below discussion list, sidebar top/bottom, after first post, end of currently rendered discussion, or before/after footer. These selectors are DOM-based and theme-dependent. The extension skips a missing target (with a short bounded wait for route rendering), except for the documented welcome-hero fallback. Internal DOM slots may be removed by Flarum on SPA redraw/navigation; subsequent delivery depends on the navigation mode described above. For dynamic loading, the two original scripts are inserted in order, and format requests are serialized to reduce races. The Async switch changes the DOM script async property, not parser-insertion semantics. Automatic formats default Async OFF on fresh install; this does not restore original synchronous HTML semantics. Lazy loading applies only to selectable banner slots. No iframe is created by the extension. Height reservation happens after consent; actual responsive sizes are network-dependent. No guarantee of zero CLS, ad fill or higher revenue.

## Rollback

Disable advertising; restore original tags (without duplicate CMP). To downgrade, point Composer to the preserved RC5 directory with the corresponding repository version override, require 1.0.0-RC5, clear cache, and check its saved switches before re-enabling ads. This extension does not alter ads.txt, config.php, vendor packages, or database schema.

## Verification

Local PHP lint, JavaScript syntax, translation coverage, PHP injection test with Flarum stubs and Chromium DOM tests with simulated CMP/script loading/reload. Browser environment disallows live requests; tests do not generate impressions or prove actual vendor scripts work. The final 1.0.0 package has not been installed in a real Flarum instance by the author; its RC5 predecessor was tested by the publisher. Route tests simulate pathname changes and replacement of page DOM in Chromium; they do not execute the actual Flarum router or Safari. The real network and document reload are mocked. The admin menu is tested using a mocked Flarum registry and real Chromium CSS fixtures, not a live Flarum admin. All 11 known IDs and several placements have been exercised in the mocked browser. Real Moneytizer fill, theme selectors, vendor-level consent and SPA behavior must still be verified. No claim of official integration.

Sources: publisher-provided Moneybox formats/tags; https://us.themoneytizer.com/publisherguide ; https://us.themoneytizer.com/faq/what-is-a-cmp-consent-banner ; https://support.inmobi.com/choice/other-resources/basic-implementation ; https://docs.flarum.org/extend/admin/ ; https://github.com/flarum/framework/tree/v2.0.2/framework/core/js/src/admin .

## Development and verification commands

From the repository root, with PHP, Node.js, Python and Chromium installed:

```sh
php -l extend.php
php -l src/InjectAds.php
php tests/php_test.php
node --check js/admin.js
node --check js/forum.js
node tests/admin_test.cjs
python -m pip install -r tests/requirements.txt
python -m playwright install chromium
python tests/browser_test.py
```

Set CHROMIUM_PATH to use a specific Chromium executable. Tests intercept all ad script insertion; no live advertising is requested. See SECURITY.md and CHANGELOG.md.
