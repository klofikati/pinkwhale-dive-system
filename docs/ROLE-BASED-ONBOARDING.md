# Role-first onboarding and workspace model

## First screen
Ask "Who are you?" with six choices: non-diver, aspiring diver, certified diver, dive professional, dive centre, diving association. A single account can hold several roles. Do not ask for details that are irrelevant to the selected role.

## Paths
- Non-diver: basic community profile OR try-dive path.
- Aspiring diver / try-dive: optionally choose a preferred association, with "let the dive centre choose" as the default. Centre assigns the actual programme when booking.
- Certified diver: proceed directly to the diver profile.
- Dive professional: personal diver profile plus a separate professional profile (credentials, renewal, verification, courses/experience, CV).
- Dive centre: short business setup, country/area, multiple associations/programmes and optional departments.
- Association: organisation profile with parent association and optional regional/national jurisdiction.

## Association model
Use a parent Association record and optional AssociationRegion child records. A regional office is not a second copy of the same agency. Standards may be global, regional or national only when an official source supports that scope. Preserve source, effective dates and verification status. Never infer that PADI Americas and PADI Southeast Asia are separate certification agencies.

## UX rules
- One primary choice at first launch.
- No long registration form.
- Optional details can be completed later.
- Add additional roles later without duplicate accounts.
- The selected role opens its own workspace; don't show the diver dashboard to centre or association users.
- Mobile-first, accessible controls and clear back navigation.

## Prototype boundary
This branch implements a local onboarding flow only. It does not create authenticated accounts or a live multi-user centre/association service. Centre and association screens are scaffolds; their shared backend, staff permissions and standards publishing need later implementation.
