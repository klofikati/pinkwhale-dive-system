# V7 diver profile foundation

Status: prototype implementation on `feature/diver-profile-basics-i18n`. This is not a production medical-record system or shared centre backend.

## Product rules

- Keep registration short. Ask for allergies with a simple Yes/No first; reveal common allergy choices and an optional "other" note only when Yes is selected.
- Medical information belongs to the diver's personal profile.
- Diving insurance is a simple status plus optional type, provider and expiry.
- Sharing is opt-in. Health/allergy and insurance sharing are separate permissions from basic profile sharing.
- The prototype stores data in browser localStorage. It is not encrypted, has no account authentication and does not transmit data to a centre. Do not enter real sensitive medical information or insurance policy numbers until secure backend storage and access controls exist.
- Voice entry uses browser SpeechRecognition when available. Support varies by browser; some implementations send audio to a browser vendor's service. The user must review the transcription before saving. Typed entry remains available.
- Language preference is stored independently of the user's spoken languages. The first UI language selector is a preference scaffold; this preview remains English until reviewed translations are published.
- The legacy logbook and dive-map stores remain read-only and unchanged.

## Planned language rollout

Initial targets: English, German, French, Portuguese, Simplified Chinese, Russian, Arabic, Indonesian and Malay. Additional candidates: Spanish, Thai, Japanese, Korean, Vietnamese, Italian, Dutch, Turkish, Polish, Hungarian and others.

Use locale dictionaries with English fallback. Do not send medical, allergy, insurance or private conversation content to a third-party translation service by default. Translate interface strings separately from user-generated content. Human review is required for safety-critical wording.

## Next implementation stages

1. Run browser and regression tests; confirm mobile layout and backup import/export.
2. Add reviewed locale dictionaries and right-to-left layout support for Arabic.
3. Build authenticated backend profiles, centre connections and granular per-booking sharing.
4. Route allergy alerts only to relevant authorised staff; route dive restrictions to assigned dive operations/instructors.
5. Add trip-specific flight timing and dive scheduling checks based on sourced guidance, never a hard-coded universal interval.
6. Add instructor professional profiles and course/activity history.
