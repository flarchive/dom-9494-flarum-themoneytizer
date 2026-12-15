# Changelog

## 1.0.0 — 2026-12-15

First public release of the conservative delivery path, based on RC5.

- Added a live count of enabled format switches in the admin menu.
- Marked SPA and Compatible navigation modes experimental; Safe remains the default.
- Added a five-second navigation reload cooldown, including across documents in the same tab where sessionStorage is available. Consent reloads remain immediate.
- Improved installation instructions, consent limitations and reporting guidance.
- Removed the fixed Composer version so releases can be resolved from Git tags.
- Kept the original network tags, CMP, format catalog, positioning and saved settings. No schema migration.
- Expanded local regression tests for the counter and reload limiter.

Known limitations: Safe may lose a positional banner on internal navigation; SPA restoration is not reliable on all themes; Compatible can interrupt navigation. Network-provided desktop creatives may overflow on mobile. Vendor-level consent enforcement and dynamic-tag authorization need network confirmation. Actual ad fill and performance vary.

## 1.0.0-RC5

Introduced the three navigation modes and route-aware loading.

## 1.0.0-RC4

Grouped settings into dedicated format menus; retained oversized creatives rather than deleting them.

## 1.0.0-RC3 / RC2 / RC1

Introduced width checks and placement fallbacks; fixed admin registration; introduced the universal format catalog and real delivery.
