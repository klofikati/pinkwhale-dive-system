# Photo Backup / Restore Bug — Investigation and Next Steps

## Purpose

Investigate and fix the issue where newer dive records transfer successfully in a JSON logbook backup, but photos added to those dives on one device do not appear after restoring the backup on another device.

This is a real data-preservation issue. Treat existing logbook data and photos as valuable user data.

## Observed behaviour reported by the owner

- The logbook currently appears to allow only one photo per dive.
- The owner exported a file named exactly `Pinkwhale logbook 2026.12.4.json`.
- The JSON file was downloaded locally and transferred device-to-device using Quick Share. It was not uploaded to Google Drive.
- Older dives and their photos transferred and restored successfully.
- Newer dives were created recently on a laptop and photos were added to those dives.
- After closing and reopening the same dive on the laptop, the newer photo was still visible. This suggests the local save path works at least in that session.
- After transferring the exported JSON to a phone and restoring it, the new dive records appeared, but the newer photos did not.
- The restore confirmation reported how many dives were registered, but did not report how many photos were imported, skipped, or failed.

These are user observations, not yet a confirmed root cause.

## Immediate instruction

Start with an audit of the CURRENT repository implementation and the exact branch/version being tested. Do not assume an older ZIP or historical code snapshot matches the current app. Do not overwrite current files with older prototypes.

Before changing code, report:
1. The current photo storage design and relevant files.
2. The full path from photo selection to local persistence and display.
3. The full export path, including how photo bytes are read and represented in JSON.
4. The full restore path, including how photo bytes are decoded and written.
5. The exact reason newer photos are missing, if established; otherwise list evidence and remaining hypotheses.
6. The smallest safe fix and tests required.

## Investigation checklist

Trace the complete lifecycle:

1. Photo input and validation.
2. Image resizing/compression, if any.
3. IndexedDB database and object-store schema.
4. Photo record key, dive ID relationship, and metadata.
5. Local photo write transaction and whether it is awaited/committed.
6. UI read/display path after reopening a dive.
7. Export query: which stores are read, which records are selected, and whether all reads finish before serialization.
8. Binary representation: Blob, File, ArrayBuffer, typed array, data URL, base64, or another format.
9. JSON serialization: confirm binary content is explicitly encoded; do not assume JSON.stringify preserves Blob/File bytes.
10. Download generation and error handling.
11. Restore parsing, validation, binary decoding, and IndexedDB writes.
12. Correct association between restored photos and dive IDs.
13. Any schema/version differences between older photo records and newer photo records.
14. Storage quota, transaction lifetime, async timing, filtering, key type mismatches, and errors that may be swallowed.
15. Service worker/cache interactions only if evidence indicates they are relevant.

Quick Share is only the transfer mechanism. First establish whether the exported JSON itself contains the newer photo payloads.

## Safety requirements

- Never clear the user's browser storage or IndexedDB.
- Never test by overwriting or deleting their only copy of real logbook data.
- Use synthetic test dives and test images in an isolated test database/profile.
- Preserve all existing dives, photos, IDs, and metadata.
- Do not silently skip corrupt, oversized, unsupported, or failed photo records.
- Make export/restore failures visible and actionable.
- Maintain backwards compatibility with existing backups, including older one-photo-per-dive backups.
- Do not deploy to production or touch the separate Pinkwhale Club website.

## Required product improvements

The current one-photo-per-dive limitation should be reviewed as part of the fix. The intended direction is multiple photos per dive, with:
- add multiple photos;
- preview photos;
- remove one selected photo without affecting others;
- preserve photo metadata and dive association;
- avoid replacing an existing photo when another is added.

Do not expand scope recklessly. First fix and prove reliable backup/restore for the currently supported format, then implement multi-photo support in a compatible way.

## Required export and restore feedback

Export should report:
- number of dives included;
- number of photos included;
- approximate backup size;
- any photos skipped or failed, with reasons.

Restore preview/confirmation should report:
- number of dives to import;
- number of photos to import;
- number of duplicates or existing records handled;
- any photos skipped or failed, with reasons.

Do not report success if photos failed silently.

## Regression tests

Add automated tests for a full round trip:
1. Create multiple synthetic dives.
2. Attach one or more image payloads to each dive.
3. Export the backup.
4. Inspect the exported structure and confirm image bytes/payloads are present.
5. Restore into a separate empty test database.
6. Verify dive count, photo count, exact dive-to-photo associations, and byte-for-byte image payload integrity.
7. Test legacy backup import.
8. Test malformed/missing photo payload handling and visible warnings.
9. Test duplicate restore behaviour without data loss.

If feasible, add a manual test checklist for laptop, Android phone, and tablet. Do not claim the issue is fixed until a real cross-device round trip is completed.

## Collaboration and delivery

- Work on a dedicated feature/fix branch, not directly on production or the default branch.
- Keep commits focused and explain each change.
- Run relevant existing tests plus new regression tests.
- Open a pull request with: root cause, changed files, migration/compatibility notes, test results, and any manual verification still needed.
- Do not merge or deploy without the owner's explicit approval.
- Ask the owner only for information that cannot be established from the repository or test environment.

## Historical note

An earlier inspection of a V53.6 ZIP suggested the intended design used a separate IndexedDB photo store and attempted to include photo records in JSON export, while the restore confirmation counted dives only. That ZIP is an older snapshot and is not authoritative for the current implementation. Verify current code before relying on this observation.
