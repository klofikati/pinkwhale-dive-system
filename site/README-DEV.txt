PINKWHALE DIVE SYSTEM - DEVELOPMENT BUILD M1 (2 Dec 2026)
=========================================================
TEST ONLY. Upload to the Cloudflare Pages test project (pwc-diver-dev), NOT to "updated".
Baseline: pinkwhaleclub_site_V52 (identical to live pinkwhaleclub.com on 1 Dec 2026).

Changed or added compared with V52:
  diver/                    new Diver App (My Diver Space), noindex
  index.html                one link "My Diver Space" in the homepage app menu
  sw.js                     cache version pwc-20261202-m1, caches the Diver App files
  _headers                  noindex on *.pages.dev test addresses only
  README-DEV.txt            this file
Not touched: logbook/, divemap/, data/, style.css and every other page.

Test: open /diver/ on the test address.
