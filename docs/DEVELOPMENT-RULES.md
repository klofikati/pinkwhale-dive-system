# Development rules

Read before every change. These come from Ati and are not optional.

## Safety of the live site and of divers' data
1. **Do not overwrite production.** Production is Cloudflare Pages project `updated` (pinkwhaleclub.com). Every build goes to the test project `pwc-diver-dev` first. Production only on Ati's explicit go-ahead.
2. **Do not destroy or silently migrate existing logbook data.**
   - The databases `pinkwhale-logbook` (v1) and `pinkwhale-map` (v1) are never deleted, renamed, written to, or version-bumped by new code. The map page opens the logbook at version 1; a bump would break it.
   - Never call `indexedDB.open()` on them in a way that could create them. If a database does not exist, abort the upgrade.
   - Any data conversion is shown to the user, counted, confirmed, and keeps the original.
   - Take a safety copy and offer a backup file before the first write.
3. **Keep the app on https://pinkwhaleclub.com.** Browser data belongs to one exact address. A new domain, subdomain or www would show divers an empty logbook.
4. Old backup formats stay importable forever (`pinkwhale-logbook` v1, `pinkwhale-map` v1, profile backups).

## Building
5. **Keep offline functionality.** Update `sw.js` (cache version and file list) with every release.
6. **Mobile-first.** Test at 360, 390, 768 and 1280 px. No sideways scrolling. Light and dark mode.
7. **Modular, maintainable code.** Plain JavaScript modules, no framework and no build step unless agreed. One file per screen.
8. Use the site's own header, footer, app bar, colours (#D9073F, #F21D81, #040626, #11468C, #0487D9), dark mode and translate button.
9. **Work in small, testable milestones.** Each one is a pull request into `development`.

## Privacy
10. **Personal data is private by default.** Nothing leaves the device unless the diver chooses to share it. Sharing switches start OFF.
11. Medical data and documents need protection (passcode lock / encryption) and per-share consent.
12. Test pages carry `noindex`; `site/_headers` keeps `*.pages.dev` out of search engines.

## Honesty
13. **Do not invent certification standards or claim unverified qualifications.**
    - Divers cannot mark their own certifications as verified. Statuses: Self-declared, Evidence attached, Checked by a dive centre (Phase 3), Confirmed by the agency (only where an official check exists).
    - Any limit (depth, supervision, gas) shown to a diver must be sourced from the agency, with a link.

## Money
14. **Do not add expensive or paid external services without asking Ati.** Free tiers only until approved. Never store passwords or keys in the repository.

## Reporting (end of every milestone)
- What was built. Which files changed. What works. What is not implemented. What was tested. What Ati should test. How to roll back.
