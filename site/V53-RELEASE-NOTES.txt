PINKWHALE V53 PHONE PREVIEW
===========================

Purpose
-------
A phone-friendly preview so the owner can explore the current diver app, logbook and dive map while the separate Pinkwhale Dive System is developed.

Open /v53/ for the preview launcher.
- /diver/ — diver profile and certification/profile prototype.
- /logbook/ — existing dive logbook.
- /divemap/ — existing dive map and photo album.

What is included
----------------
- Existing Pinkwhale Club static site files.
- Diver profile, role-first onboarding and local profile features from the current development branch.
- Profile photo and certification-card OCR prototype.
- Existing dive logbook and dive map.
- Centre operations and pricing prototypes are present in this development snapshot but are not a finished shared service. They will be separated into the independent Pinkwhale Dive System product.

Important limitations
---------------------
- No real account login, cloud sync or shared backend is connected.
- Data is stored locally in the browser/device. Different domains and devices do not share local browser storage.
- The profile backup currently does not include profile/certification image files.
- OCR uses browser-downloaded code and language data and is not certification verification.
- Health and insurance fields are prototype-only. Do not enter real medical, identity, payment or other sensitive information.
- No booking, payment processing, centre messaging or live quote delivery is active.
- Not a native Android APK. It is a web app/PWA preview that can be added to the phone's home screen.

Suggested phone test
--------------------
1. Open /v53/ in the preview environment.
2. Open Diver profile and create a TEST profile.
3. Try adding a sample certification card (do not use sensitive personal documents).
4. Open Dive logbook and create a TEST dive.
5. Open Dive map and explore sites.
6. Test the backup/export functions before clearing browser data.
7. Send feedback on layout, missing fields, confusing steps and anything that fails.

Release/deployment safety
-------------------------
This is a development snapshot only. It must be deployed to an isolated Cloudflare Worker preview / test hostname. Do not upload it over the Pinkwhale Club production site or bind it to pinkwhaleclub.com.
