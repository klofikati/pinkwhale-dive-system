PINKWHALE CLUB — DIVER APP PHASE 1 / DEVELOPMENT V5
==================================================

WHAT THIS IS
------------
A separate development copy of the supplied Pinkwhale Club website. It retains
the website, existing dive logbook, dive map and dive-site data, and includes
the Diver Space prototype at /diver/. The homepage app menu links to the profile.

SOURCE AND SAFETY
-----------------
Source baseline: pinkwhaleclub_site_V52 - Copy.zip
Previous prototype: pwc-diver-app-phase1-cloudflare.zip
This package is for a NEW development deployment only. Do not overwrite the
production pinkwhaleclub.com deployment. Keep the original ZIP unchanged.

V5 CHANGES
----------
- Added a stable local Diver ID and version 2 profile schema metadata.
- Existing local profile data is normalised forward without discarding existing fields.
- New profiles persist their Diver ID immediately; legacy profiles are upgraded on load.
- Profile backups export schema version 2; legacy backups remain importable.
- Read-only logbook summary now includes first recorded dive and the number of individual dive records.
- Bumped the service-worker cache version for the V5 release.

V4 CHANGES
----------
- Added a read-only connection from the Diver Profile dashboard to the existing Pinkwhale logbook IndexedDB database.
- The profile checks that the database already exists before opening it, to avoid accidentally creating an empty/incomplete database.
- Reads only the logbook key-value record and displays total dives, underwater time, deepest logged dive and most recent dive.
- Does not write to, migrate, import, merge, or delete logbook records. Profile and logbook backups remain separate.
- Bumped the service-worker cache version so the development site can fetch the updated profile script.

PREVIOUS V2 CHANGES
----------
- Removed the ability for a diver to self-select “verified” on a certification.
  The available states are self-declared and evidence submitted / pending review.
  Authorised verification requires a future authenticated reviewer workflow.
- Backup import now validates the basic data shape and normalises collection
  fields before saving. Imported legacy “verified” labels are downgraded to
  self-declared because this local prototype cannot authenticate reviewers.
- Local storage save failures now show a warning instead of silently appearing
  successful. Backup download URL cleanup is delayed slightly for browser safety.
- Added a direct link from the profile dashboard to the existing dive logbook.
  This is navigation only: profile and logbook data are NOT integrated or synced.

CURRENT LIMITATIONS — IMPORTANT
-------------------------------
- No user accounts, authentication, cloud database, account recovery, or
  cross-device sync. Diver profile data is stored in this browser's localStorage.
- Existing logbook uses its own storage and remains separate. The profile now reads a small set of aggregate statistics from the logbook in read-only mode. Dive records are not imported into the Diver Profile, and no existing records are modified.
- Certification evidence is not uploaded or authenticated. “Pending” is a
  personal status only; it does not mean a centre has received the evidence.
- Privacy toggles are local preferences only. Nothing is actually shared.
- Documents are checklist metadata only. Do not enter medical information or
  store identity documents, medical forms, or sensitive certification images.
- No server-side security, centre access, permissions, audit logs, or encryption
  layer for user data has been implemented.

DEPLOYMENT
----------
Deploy to a separate Cloudflare development project, not production. The
previous README describes a Cloudflare Pages Direct Upload; confirm in the
Cloudflare dashboard whether the existing dev target is Pages or Workers before
choosing the deployment workflow.

TEST CHECKLIST
--------------
1. Open /, /diver/, /logbook/, and /divemap/ on the development domain.
2. Confirm the PWC-... Diver ID remains the same after refreshing /diver/.
3. Add a test profile, one certification, and one equipment item.
4. Confirm certification status cannot be set to verified by the diver.
5. Export a JSON backup and confirm `schemaVersion` is 2.
6. Clear only test profile data, then import the backup.
7. Try importing an invalid JSON file and confirm it is rejected safely.
8. Confirm the dashboard logbook link opens /logbook/.
9. Confirm existing production logbook data remains untouched on the production
   domain. Browser storage is origin-specific; a new dev domain starts separately.

NEXT DEVELOPMENT GATE
---------------------
Before connecting profile and logbook data, audit the original logbook's
IndexedDB/localStorage schemas, media storage, IDs, import/export paths and
service-worker behaviour. Design a versioned, reversible migration and test it
with copied sample data. Do not implement cloud sync or centre access until the
identity, consent, security, access-control and backup design is agreed.
