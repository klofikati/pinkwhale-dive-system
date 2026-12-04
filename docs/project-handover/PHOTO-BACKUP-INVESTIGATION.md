# Logbook photos, multiple images and cross-device backup

**Priority:** High — data integrity and user trust  
**Reported:** 4 December 2026  
**Affected workflow:** Logbook export/import between devices  
**Backup filename reported:** `Pinkwhale logbook 2026.12.4.json`

## 1. Owner-reported behaviour

The owner described this sequence:

1. Older dives and their photos transferred successfully in an earlier device-to-device restore.
2. Newer dives were logged on a laptop.
3. Photos were added to those dives on the laptop.
4. The owner reopened a newer dive after saving; the photo was still visible. This confirms the photo remains visible locally after reopening, but does not prove it was serialized into the backup.
5. The logbook backup JSON was downloaded to a device's Downloads folder.
6. The file was transferred between phone and laptop/tablet using Quick Share. Google Drive was not used.
7. Dive details for the newer dives appeared after restore on the other device, but the newer photos did not.
8. The restore confirmation reported only how many new dives were registered. It did not report a photo count.
9. The owner also found that only one photo can currently be attached to a dive.

Do not blame Quick Share without evidence. If the JSON file does not contain photo payloads, the loss occurs before transfer. If it does contain valid payloads, investigate restore, storage and display.

## 2. Earlier V53.6 snapshot findings — not necessarily current code

The owner supplied `pinkwhale-v53.6-site.zip`. During the previous conversation, inspection of that snapshot suggested:
- logbook dive data and photos were stored separately;
- the logbook export was intended to collect photos and place them in the JSON backup;
- restore was intended to write photo records back and link them to dive IDs;
- the restore confirmation counted new dives but did not show the number of photos;
- the interface appeared to support only one photo per dive;
- a possible silent error path around photo storage was identified as a lead.

**Critical:** V53.6 is an older ZIP snapshot. Do not copy it over the current repository or assume it matches the current `development`, V53.9 or newer feature branches. Inspect the actual current code first. The supplied ZIP may not be present in GitHub.

## 3. Existing documented legacy storage (verify against source)

The existing `docs/ARCHITECTURE.md` on `development` (dated 2 Dec 2026) documents:
- IndexedDB database `pinkwhale-logbook`, version 1;
- object store `kv`, key `db`, containing settings and dives;
- object store `photos`, documented as one JPEG data URL per dive ID;
- backup format `{format:"pinkwhale-logbook", version:1, exported, settings, dives, photos}`;
- restore modes Merge (newer `updated` wins) or Replace.

The existing development rules explicitly protect the legacy `pinkwhale-logbook` and `pinkwhale-map` databases. Do not delete, rename, write to, version-bump or silently migrate these legacy databases. Do not create an empty replacement database if it does not exist. Preserve old backup import compatibility.

## 4. Required end-to-end investigation

Trace the entire lifecycle using the current source code, not assumptions:

1. file input and accepted file types;
2. image validation, resizing/compression and error handling;
3. IndexedDB write and transaction completion;
4. actual object store schema and key format;
5. dive ID type/normalisation and photo-to-dive association;
6. photo read/display after reopening a dive;
7. export query and whether it awaits all photo reads;
8. binary serialization into JSON;
9. downloaded file content and size;
10. restore parser and schema/version handling;
11. IndexedDB restore writes and transaction completion;
12. display on receiving device after restore.

Specific risks to check:
- A Blob/File/ArrayBuffer may not survive ordinary `JSON.stringify` as intended. Confirm whether actual image bytes are encoded (for example base64/data URL) and decoded during restore.
- New and legacy photo records may use different key names, field names, types or associations.
- Export may be selecting only legacy key shapes or a single record per dive.
- Asynchronous reads may not complete before export serialization.
- Restore may ignore `photos`, skip unsupported values or write records under the wrong key.
- IndexedDB transactions may fail, abort or be treated as successful too early.
- Storage quota or image-size/type limits may cause failures.
- Silent catch blocks may hide errors.
- A photo can remain visible in a live view even if the backup export does not include its bytes.

Do not assert the root cause until reproduced and confirmed.

## 5. Required product behaviour

### Multiple photos per dive
- Allow multiple photos on each dive.
- Show a thumbnail gallery/previews.
- Add photos without replacing existing ones.
- View/open each photo.
- Remove one selected photo without deleting others.
- Preserve the association to the correct dive.
- Retain available metadata (filename, MIME type, size, capture date); metadata must not be required for successful storage.
- Validate type/size and display clear, actionable errors.
- Work on mobile, tablet and desktop.
- Remain usable offline.

### Export
Before download, the app must:
- collect all dive records;
- collect all photos for those dives;
- include the actual image bytes in a portable format;
- verify the number of dive records and photo files included;
- report total backup size;
- report any skipped or failed images;
- fail visibly rather than silently producing an incomplete backup.

### Restore
Before committing a restore, show:
- number of dives;
- number of photos;
- backup format/version;
- whether photo payloads are present and valid;
- any compatibility warnings.

After restore, report:
- dives added/updated;
- photos restored;
- photos skipped/failed and why.

Never say a photo was restored merely because a filename/reference was imported. Verify the stored image bytes and correct dive association.

### Backward compatibility
- Existing v1 logbook backups must remain importable.
- Older backups containing one photo per dive must restore.
- Do not break map backups or profile backups.
- If a new backup format/version is required, keep old formats readable and document the format migration.

## 6. Data safety

- Do not clear browser storage, IndexedDB, localStorage or service-worker caches on either of the owner's devices.
- Do not test destructive restore/replace on the owner's only copy.
- Use synthetic test records or a copied backup in an isolated browser profile.
- Preserve originals and make a safety export before any migration.
- Do not alter legacy database names or versions contrary to `docs/DEVELOPMENT-RULES.md`.
- A migration must be explicit, counted, user-confirmed, reversible where feasible and retain the original data.
- Do not overwrite production.

## 7. Acceptance tests

A fix is not complete until all of these pass:

1. Create a test dive and attach at least three different images.
2. Close/reopen the dive; all three images appear.
3. Export a logbook backup; preview reports correct dive and photo counts.
4. Inspect the exported payload and verify actual image bytes are present.
5. Restore into a clean isolated test database/profile; all images appear on the correct dive.
6. Verify the bytes/content of restored images, not just the number of photo records.
7. Export on laptop and restore on phone; repeat in the opposite direction where practical.
8. Repeat with an older backup containing legacy one-photo records.
9. Test Merge and Replace using test data, confirming no unrelated records/photos are lost.
10. Simulate invalid/oversized image and storage/export failure; app must show a clear error and must not report a complete backup.
11. Test offline operation.
12. Confirm map album/full photos and profile/certification images are not accidentally broken by logbook changes.

## 8. Implementation approach

1. Audit current source and existing tests.
2. Reproduce on synthetic data with the same browser/device classes.
3. Write down current schema and compatibility rules.
4. Agree on a safe multi-photo storage model.
5. Implement with backward-compatible reading of old records.
6. Implement robust export/restore and visible counts.
7. Add automated regression tests and manual test steps.
8. Run the existing application regression suite.
9. Deliver in a dedicated feature branch and PR to `development`.
10. Do not deploy to production. Owner tests the preview first.

## 9. Definition of done

A diver can attach multiple images to a dive, close and reopen the dive, export a backup, transfer the file by any ordinary file-transfer method, restore it on another supported device, and see all images attached to the correct dive. The app reports exact dive/photo counts and surfaces any failure. Existing records and older backup formats remain intact.
