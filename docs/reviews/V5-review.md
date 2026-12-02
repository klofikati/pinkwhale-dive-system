# Review of Development V5 (2 Dec 2026, by Claude)

Tested in Chromium with fake logbooks at 360, 390, 768 and 1280 px.

## Safe
- Only `diver/`, one homepage link and `sw.js` differ from `v52-production`. Logbook, map and data are untouched.
- Logbook connection is read-only, checks the database exists first, aborts any upgrade, closes the connection. A 40-dive test logbook was unchanged afterwards. No empty database is created on a fresh device.
- Statistics are correct: total dives incl. prior dives, hours, deepest dive with feet converted to metres, first and last dive.
- Divers cannot pick "Verified".

## Broken
1. **Phone layout:** page is about 980 px wide at 360/390 px (tab row does not wrap), so the whole screen scrolls sideways. 768 px also overflows. See `img/V5_phone_390px.png`.
2. Standalone design without the site's header, footer, app bar, dark mode or translate button.
3. No `noindex` on `/diver/` and no `_headers`, so the pages.dev test copy can be indexed by Google.
4. Backup download: anchor is not added to the page (unreliable on Firefox/Safari), no share sheet on phones, same file name every time.
5. Document and sharing switches write to localStorage without error handling.

## Against the rules / plan
1. localStorage only (about 5 MB, text only): no room for card photos, documents or medical data.
2. The earlier profile is converted to schema 2 in place under the old key, without keeping a copy (silent migration).
3. A profile record is written on the first visit even if the diver does nothing.
4. Sharing switches default to ON; the rule is private by default.
5. "Evidence submitted / pending review" is selectable, but no reviewer exists yet.
6. No safety copy, no map data, no logbook backup.
7. Diver ID is lost if browser data is cleared (acceptable for now, but must be in the backup and later linked to an account).

## Worth keeping
- The Diver ID concept (`PWC-` + UUID), stored in the profile and backups.
- The statistics maths in `readExistingLogbook()`.
- The screen structure: Overview, Personal, Certifications, Experience, Equipment, Documents, Privacy.
