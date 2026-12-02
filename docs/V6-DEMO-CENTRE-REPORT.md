# V6 Demo Dive Centre: milestone report (2 Dec 2026)

## Base and result
- Base: branch `development` at commit `8370005` (latest V6/M1 state, all M1 fixes included).
- Result: branch `V6-demo-centre` at commit `aa6d2c1` (two commits on top of the base: `caf7482` first build, `aa6d2c1` Ati's correction).
- Not merged into `development` or `main`. Waiting for ChatGPT's review.

## What was built
- A new `/dive-centre/` page in the normal site design (header, footer, app bar). It has five sections: Trips, Divers, Sites, Rules and Demo data.
- The "Acting as" switcher lets you try each person (instructors, manager, divers). It is for the demo only; a real system would use sign-in.
- **Dive Standards Exception & Acknowledgement Record** (Ati's correction, 2 Dec). Pinkwhale documents; it never blocks a dive.
  1. The system detects differences between the plan and the diver's records, checking the **planned** depth (never the site maximum), training, recent activity, and whether the site suits the diver's experience.
  2. The diver sees each one with **Why** (the reason) and a **Suggestion** (for example, a course or a shallower plan). The notification time is recorded.
  3. The diver, the lead instructor and dive centre management each answer **Yes or No, independently and in any order**. A No never stops another person from answering.
  4. Answers keep the person's id, name, role and time. They are never overwritten or hidden. Missing answers stay visible ("No response yet · notified ...").
  5. Staff record **what actually happened** (dived as planned, dived with a changed plan, did not dive, or other, with a note), even without all answers. The answers at that moment are saved with it.
  6. The original discrepancy text and every answer and outcome stay in the trip history for good.
  7. It never changes a diver's certification, and it says so on every record: "This record does not change the diver's certification and is not a qualification."
- Each person gets a simple **notification** box ("🔔 2 waiting for your answer") when they are selected in "Acting as".
- **Plan changes** create a new plan version. Earlier discrepancies, answers and outcomes stay in the permanent history, which is never wiped.
- **Sample data** is fictional people and fictional sites (Coral Garden, Marisol Freighter Wreck, Blue Drop Wall). There is no Phi Phi.
- **Isolation:**
  - Data is stored only under the browser key `pwc_demo_centre_v1`.
  - The page never opens any IndexedDB database.
  - No payments, no messages, no real customers.
  - No popups: resets and removals are confirmed inline on the page.
  - The page has noindex, so search engines don't list it.

## Every changed file (base 8370005 → caf7482)
| File | Change |
|---|---|
| site/dive-centre/index.html | new (generated from body.html) |
| site/dive-centre/body.html | new |
| site/dive-centre/centre.js | new (page) |
| site/dive-centre/centre.css | new |
| site/dive-centre/rules.js | new (discrepancy checks + record rules, pure functions) |
| site/dive-centre/store.js | new (demo data storage) |
| site/index.html | one line: "Demo Dive Centre" link in the app menu |
| site/sw.js | version pwc-20261202-v6c2, dive-centre files cached for offline |
| site/V6-RELEASE-NOTES.txt | notes added |
| wrangler.jsonc | new: Worker settings for the dev build (assets only, no routes, no custom domain) |
| tools/build_page.py | new: wraps a page body in the site template |
| tests/run_dc.cjs | new: Dive Centre tests |

The `/diver/` folder, logbook, dive map and database structures are untouched.

## Tests
- `node tests/run_dc.cjs`: **101 passed, 0 failed**.
  - 24 rule unit tests: nothing is ever blocked; answers are independent and can come in any order; answers are never overwritten; identities are checked; missing answers and disagreements are shown.
  - The full workflow in the browser:
    - Management says Yes, then the instructor says No, then the diver says Yes, and all three are recorded and shown.
    - A forced overwrite is rejected.
    - Outcomes can be recorded with or without all answers.
    - Divers can't record outcomes.
    - A plan change keeps the history.
    - Certification data never changes.
  - Isolation: the logbook and Diver Profile data are byte-for-byte unchanged, and no IndexedDB is used.
  - Layout at 360, 390, 768 and 1280 px.
  - Offline: the centre, logbook, map and Diver Profile all open.
- `node tests/run_v6.cjs` (existing Diver Profile, logbook, map and offline suite): **39 passed, 0 failed**.
- Wrangler 4.170 dry run of wrangler.jsonc: valid.

## Development deployment
- The Cloudflare Workers builds for commits caf7482 and aa6d2c1 both **failed**. The build log is only visible in your Cloudflare dashboard: https://dash.cloudflare.com/3cce62000d45231c5a46431cad2f26cb/workers/services/view/pinkwhale-dive-system/production/builds/b652b1ee-b079-40e3-b0ec-c3ef3fb2d802
- The settings file itself is valid (wrangler dry run passes), so the cause is probably in the Worker's Build settings, such as the deploy command, the root directory, or non-production branch builds being off. I can't see those settings.
- So there is **no dev URL yet**. Production (Pages project "updated", pinkwhaleclub.com) was not touched.

## What Ati should test (once the dev URL works)
1. Open /dive-centre/ and the Morning wreck dive trip. Alex should show Why and a Suggestion.
2. Act as Lina (manager) and answer Yes.
3. Act as Marta (instructor) and answer No.
4. Act as Alex and answer Yes. All three answers should show, with names and times.
5. Open "What actually happened" and record an outcome.
6. Change the plan. Everyone should be asked again, and the history should keep everything.
7. Check that your logbook, map and My Diver Profile are unchanged.

## Rollback
- Nothing is merged. To drop this work, delete the branch `V6-demo-centre` or reset it to `8370005`. To keep only the first version, reset it to `caf7482`.
- `development`, `main` and the baseline branches are unchanged.
