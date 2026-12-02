# Demo Dive Centre: simplified notification workflow (2 Dec 2026)

## Product direction
- The dive centre selects its training association(s). Real standards documents and versioned sources are a later standards-data step.
- A potential issue is displayed as one short, plain-language note.
- The diver, instructor and dive centre each record **Okay** or **Not okay**, independently.
- Responses are saved with the pre-dive record, including participant identity and timestamp.
- A No does not stop another participant responding. The app never approves, prohibits or automatically disqualifies a dive.
- There is no separate after-dive report. The diver uses the existing Logbook and Dive Map for the dive, photos and sightings.

## Demo limitation
The demo currently compares planned depth with the sample depth saved on the fictional diver profile. It is not connected to PADI, SSI or any other agency standards, and must not be used as a real standards determination. Association selection, standards upload, source/version management and production data integration remain future work.

## Changes in this revision
- Removed the post-dive outcome form and staff-only outcome recording.
- Removed suggestion text, inactivity heuristics, site-experience heuristics and other non-source-based demo checks.
- Kept the three independent Okay/Not okay responses.
- Kept one saved notification note and timestamp for each affected diver and plan version.
- Kept plan-version history and response identity/timestamps.
- Added links to the existing Logbook and Dive Map instead of duplicating post-dive reporting.
- Kept the demo isolated in its own localStorage key; it does not touch the live logbook, map or Diver Profile.

## Validation
The updated `tests/run_dc.cjs` covers the new notification and three-response flow, checks that the after-dive form is absent, verifies logbook/profile isolation, and retains responsive-layout and offline checks. The test suite has been updated but was not executed in this session; run `node tests/run_dc.cjs` and `node tests/run_v6.cjs` before merging.

## Production requirements
The acting-as selector is demo-only, not authentication. Browser localStorage is demo storage, not a secure or immutable production audit trail. Production requires real accounts, server-side persistence, authorization and appropriate audit/retention controls.
