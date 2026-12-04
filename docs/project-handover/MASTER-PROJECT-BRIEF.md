# Pinkwhale Dive System — master project brief

**Product owner:** Pinkwhale Club  
**Repository:** https://github.com/klofikati/pinkwhale-dive-system  
**Related community website:** https://pinkwhaleclub.com  
**Product:** Independent, agency-neutral diving platform  
**Document purpose:** Consolidated product requirements and long-term direction  
**Prepared:** 4 December 2026

---

## 1. Vision

Pinkwhale Dive System is intended to become an international digital ecosystem for recreational divers, dive professionals and dive centres. It connects three groups:

1. **Divers:** personal identity, certifications, experience, logbooks, equipment, documents, photos and diving history.
2. **Dive professionals:** instructor/guide profiles, qualifications, responsibilities, schedules, students and operational records.
3. **Dive centres:** customer management, bookings, trips, courses, staff, equipment, paperwork, payments and day-to-day operations.

The ecosystem may later connect dive sites, marine life, standards, education and community knowledge.

It must be useful as a straightforward personal logbook and scalable into a professional multi-centre platform. Build useful foundations first; do not attempt a giant all-at-once rebuild.

### Product philosophy

- Independent of any single certification agency.
- Accurate, transparent and source-based.
- Divers retain ownership and control of personal records.
- Centres receive only authorised, purpose-limited access.
- Offline capability remains valuable.
- Software supports human decisions; it does not replace professional judgement, agency rules, law or responsibility in the water.
- Never present a prototype as a completed production system.

## 2. Relationship with Pinkwhale Club

Pinkwhale Club (PWC) is the wider community and brand. Pinkwhale Dive System is a distinct diving product and professional platform.

The agreed direction is:
- PWC may provide an entry point to the diver app, logbook and dive map.
- Pinkwhale Dive System also has its own dedicated product/deployment.
- The long-term goal is one underlying diver identity and one set of personal records, accessible from both entry points through secure identity and permissions.
- The professional dive-centre platform is a separate product experience.
- Never turn the PWC website into the dive-centre management system.
- Never deploy Dive System development over the live PWC website or its Cloudflare production project.

## 3. Non-negotiable product principles

### 3.1 Agency neutrality
Support multiple agencies without favouritism. Initial list:
PADI, SSI, SDI, TDI, ERDI, PFI, NAUI, CMAS, BSAC, NDL, RAID and Other/independent qualifications.

Support recreational, professional, technical, public-safety, freediving and other relevant qualification types. Preserve the original agency and exact qualification title. Do not invent equivalencies or silently rewrite one agency's qualification as another's.

### 3.2 Modular architecture
Keep clear module boundaries. Candidate modules:
- identity/accounts;
- diver profile;
- certifications/evidence;
- logbook;
- dive map/sites;
- marine life/species;
- dive-centre workspace;
- staff/instructors;
- bookings/courses/trips/manifests;
- equipment/inventory/maintenance;
- forms/documents/signatures;
- payments/operational bookkeeping;
- standards/exception records;
- knowledge base/community;
- notifications/communication.

Do not build an unnecessarily complex social network before the core workflows work.

### 3.3 Preserve working software and data
Before editing:
1. inspect the actual repository, branches and current deployed commit;
2. identify the latest valid baseline;
3. map existing data stores, schemas and dependencies;
4. record what works and what is untested;
5. branch safely;
6. implement small, reversible changes;
7. test existing functions after integration.

Never delete or silently overwrite dive logs, photos, map data, user records or browser databases. Never copy an older prototype over a newer module without comparing it.

### 3.4 Offline-first
Preserve local access and essential offline entry. The future system should support:
- previously downloaded records offline;
- offline logbook entries;
- sync when connectivity returns;
- unsynchronised-state indicators;
- conflict detection/resolution;
- interrupted-sync recovery.

Cloud sync extends local resilience; it must not destroy the local master copy.

### 3.5 Privacy and control
Google services must not be mandatory. Consider email/password, passkeys, MFA and device biometrics where appropriate. Medical and identity documents need stronger protection and re-authentication. Personal data is private by default. Sharing must be explicit, granular and purpose-limited. Never store passwords or sensitive medical information in insecure local storage.

## 4. Diver application

### 4.1 Identity and profile
A diver should have a stable globally unique Pinkwhale Diver ID that survives name, email, agency or centre changes. Avoid collision-prone device-only identifiers; use a central registry or a robust UUID/identity-linking design.

Potential profile fields, collected only when needed:
- profile photo;
- full/preferred name;
- optional date of birth/nationality;
- contact details;
- emergency contact;
- language;
- personal diving information;
- privacy settings.

### 4.2 Experience
Summarise actual logbook data: dive count, underwater time, last dive, maximum recorded depth, locations and activity types. The logbook is the source of truth. Do not let manually entered summaries silently override actual records.

### 4.3 Equipment
Track owned, normally used and rental-needed equipment; suit type/thickness; BCD; regulator; fins; mask; weighting preferences; measurements and other relevant kit. Later, centres can use this to prepare equipment.

### 4.4 Documents
Possible documents include certification cards, medical documents, insurance and training records. A checklist is not a secure document vault. A proper vault requires private storage, encryption, access controls, retention rules and secure retrieval. Medical records require stronger restrictions.

## 5. Certifications and qualifications

A diver can combine credentials from multiple agencies, for example PADI Open Water, SSI Advanced Adventurer, SDI Nitrox, TDI Advanced Nitrox and RAID specialties.

### Card capture workflow
1. Photograph/upload card front and back where applicable.
2. OCR/AI extracts candidate values.
3. Show extracted fields for diver correction.
4. Save with an honest status.

Candidate fields: diver name, agency, exact qualification, certification number, instructor name/number, issuing centre, date and other printed details.

### Verification states
Use distinct states such as:
- self-declared;
- evidence attached;
- OCR extracted;
- pending human review;
- checked by an authorised dive centre;
- confirmed by agency only when an official check exists;
- rejected;
- expired/restricted where that concept applies.

A card photo or OCR is not proof of authenticity. A diver cannot self-assign official verification. Record reviewer, time and evidence. A Pinkwhale record is not an agency-issued certification.

## 6. Digital logbook

The logbook is a core product feature and source of truth for recorded dives.

Potential fields:
- dive number/date/time/site/location/coordinates;
- dive type and purpose;
- entry/exit;
- duration, max/average depth;
- temperature, visibility, current, weather and conditions;
- gas mix, cylinder volume and starting/ending pressure;
- equipment/configuration/suit/weight;
- computer data where available;
- buddy, instructor/guide and centre;
- notes, signature/confirmation;
- multiple photos;
- marine-life sightings;
- training context.

Required capabilities:
- manual entry;
- imports from available PADI/SSI/SDI/other formats;
- future dive-computer and Bluetooth imports where supported;
- search/filter/statistics;
- photos and memories;
- signatures/confirmations;
- reliable export/backup/restore;
- provenance for imported records.

Do not imply imported data is independently verified. Support multiple photos per dive; see the separate active defect brief.

## 7. Dive map and sites

Preserve and extend the existing global dive-site dataset (earlier project documents report 694 sites in 101 countries; verify current dataset before relying on this count).

A site may include:
- name, coordinates, country and description;
- typical and maximum known depth;
- conditions, currents, visibility;
- entry type;
- wreck/cave/overhead information;
- penetration possibilities and hazards;
- marine life and recommended equipment;
- sources and last-reviewed date.

Separate three layers:
1. global site information;
2. local dive-centre information (hazards, access, routes, restrictions, local limits);
3. actual planned details for a specific dive.

One centre must not overwrite another centre's local knowledge. A site's maximum depth must never be treated as the planned depth for a particular group.

Divers should connect logbook dives to sites and keep visited sites, personal photos, reviews, sightings and favourites.

Centre listings must distinguish participating/verified centres from unverified listings.

## 8. Marine life and species identification

Long-term scope:
- species database for fish, nudibranchs, corals, invertebrates, marine mammals, sharks/rays and other organisms;
- photos, habitat/distribution and conservation information;
- sightings connected to site/date/dive;
- AI photo identification with likely matches, distinguishing features, meaningful uncertainty, similar species and user correction;
- original image preservation;
- clear labels for AI-suggested versus human-confirmed IDs.

Do not present uncertain AI identifications as scientific certainty. Protect sensitive species locations.

## 9. Dive-centre platform

Build for multiple independent centres from the beginning. The first demonstration should use a clearly labelled, isolated Demo Dive Centre with fictional test data. No confirmed live participating centres should be assumed.

### Centre dashboard
Show relevant daily bookings, trips, courses, arrivals, paperwork, equipment needs, payments, tasks and operational warnings without overwhelming staff.

### Customers
Manage contact details, Diver ID (if available), authorised certification/experience details, last dive, equipment sizes, documents, booking/payment history and operational notes. Sensitive medical data must be purpose-limited and authorised. A centre does not own the diver's account.

### QR onboarding
A centre QR/join code can connect a customer to the centre, initiate onboarding/booking, request specific information, collect forms and show trip details. Use secure, limited-purpose, preferably expiring tokens. QR scanning must not grant blanket profile/logbook access.

### Bookings, courses and activities
Support configurable fun dives, try dives, Open Water, Advanced, Adventure Diver, specialties, freediving, technical/wreck, snorkelling, private trips and boat trips. A booking connects customer, activity, date/time, staff, equipment, forms and payment. Packages, prices, schedules and inclusions are centre-configurable; do not hardcode one local business's package as universal.

### Try-dive workflow
Customer registration/temporary onboarding → forms → staff review → equipment preparation → instructor assignment → trip details → actual dive record → customer chooses whether to retain personal profile/logbook history.

### Courses and trips
Support course schedules, students, instructors, training progress, required paperwork and outcomes. Do not issue an agency certification unless an authorised agency integration/process exists. Trips should connect boat, manifest, customers, staff, site, planned dive, equipment, checklists and actual outcome.

### Staff and permissions
Potential roles: owner, manager, receptionist, instructor, guide, captain, equipment technician/staff and finance. Apply least privilege:
- reception: bookings and arrival data;
- instructor: relevant students/trips;
- equipment: allocation/maintenance;
- manager: operations;
- owner: centre-level business/financial overview.

## 10. Equipment, forms and business operations

### Equipment/inventory
Track unique ID, serial, brand/model, size, purchase details, condition, location, allocation/rental status, service/inspection history, next service and retirement. Include consumables and stock where relevant.

### Forms/documents
Support liability/release, medical declarations, parental consent, course forms, registration, checklists and centre-specific forms. Record signer, time, form version and review state. Legal validity of electronic signatures varies by jurisdiction; do not assume a checkbox or typed name is universally sufficient.

### Payments and operational bookkeeping
Record deposits, balances, refunds, discounts, packages, receipts, payment methods and references. Never store raw card data; use established payment providers later. Track income/expenses, suppliers, staff payments/commissions, equipment costs, cash flow and basic profit/loss summaries. Do not market the first version as certified accounting/tax software. Tax/VAT/invoicing rules vary by country.

## 11. Standards comparison and dive exception records

The application must not become an automated diving police system. It should transparently record warnings, source information, acknowledgements and decisions.

Compare relevant diver qualifications and available standards against the actual planned dive/activity:
- planned depth, not the site's maximum depth;
- activity type;
- wreck penetration/overhead environment;
- gas/equipment requirements;
- local centre information;
- applicable official agency standards and local law where available.

Do not invent standards or qualification equivalencies. Version every standards source with agency, qualification, rule, source document/URL, effective date, version, jurisdiction, review date/status and interpretation notes. Separate official agency standards, law/local requirements, centre policies and Pinkwhale recommendations.

### Independent three-party response model
When a potential discrepancy is detected:
1. show what the discrepancy is and why;
2. show relevant source(s) where available;
3. allow diver, instructor and centre management to respond independently;
4. record Agree, Disagree or No response with identity, role, timestamp, plan and warning;
5. preserve all responses and missing responses;
6. if the plan changes, append a new event and recalculate; never overwrite prior history.

No party's refusal prevents another party from recording their response. No acknowledgement can erase another. The system must not block a booking, trip, manifest, dive or actual outcome solely because of a discrepancy or missing/negative response. It must not assign legal fault or imply an acknowledgement is a waiver, official qualification or legal protection.

## 12. Knowledge base and communications

Later scope includes agency profiles/standards, sourced updates, education, equipment knowledge, dive planning, marine life, technical/wreck/freediving resources and community knowledge. Personalised updates may show which records/activities are affected by a standards change.

Notifications may cover bookings, schedule changes, paperwork, equipment, course progress, dive-plan updates, discrepancies, responses and payments. Keep them relevant and permission-based; avoid exposing sensitive data in previews.

## 13. Technical direction

Current development environment is Cloudflare Workers/Cloudflare tooling, but the exact active deployment architecture must be verified. Candidate services, subject to cost/security review:
- Workers for APIs, authentication/authorisation, validation, business logic and integrations;
- D1 for relational records;
- R2 for images/documents/attachments;
- Durable Objects for justified real-time coordination;
- Queues for OCR, notifications, imports and background sync.

These are proposed components, not claims that they are already implemented. Evaluate cost, complexity, privacy, portability and reliability before adopting them.

Keep diver-owned data separate from centre-owned operational records. Every centre-owned record must be scoped to the correct centre. Demo data must be isolated from real customer, staff, booking and payment data.

## 14. User experience and design

- Modern, polished marine visual language; move away from an 8-bit/game-like appearance.
- Mobile-first, responsive on Android, iPhone, tablets and desktop.
- Large touch targets, fast data entry, accessible contrast and clear navigation.
- Simple warnings/statuses; avoid overloaded screens and unnecessary forms.
- Clear offline/unsynchronised indicators.
- Optional personal branding; default Pinkwhale identity remains good.
- Personal diver, centre and instructor identities are distinct. A centre's branding must never overwrite the diver's personal app/logbook identity.

## 15. Roadmap and commercial direction

Recommended sequence:
0. Repository/architecture/storage/deployment audit and safety baseline.
1. Diver foundation: identity, profile, certifications/evidence, verification, logbook integration and safe backup.
2. Logbook/map: preserve data, multiple photos, site connections, visits and global/local site model.
3. Demo Dive Centre: roles, customers, QR, bookings, courses, trips, manifests, forms, equipment and exception records.
4. Operations: inventory, maintenance, payments, income/expenses and reports.
5. Marine life: species, sightings and AI suggestions.
6. Standards/knowledge: actual source documents, versioned standards and education.
7. Integrations: agencies where available, dive computers/Bluetooth, payments, languages and regional requirements.

The owner wants a convincing Demo Dive Centre developed alongside the diver foundation so it can be shown to real centres. Data integrity and preservation of existing functionality take priority over new features.

Potential revenue: free basic diver account, premium diver features, centre subscription, extra staff accounts/storage and integrations. Do not overcomplicate monetisation before the core product works. Keep the product affordable for small independent operators.

## 16. Absolute non-negotiables

1. Agency neutrality.
2. Never invent standards or equivalencies.
3. Never treat an uploaded card/OCR as proof of authenticity.
4. Never destroy or silently overwrite logbook records, photos, sites or user data.
5. Never replace newer working modules with older prototypes without comparison and migration plan.
6. Never expose private diver data to a centre without permission.
7. Never make Google services mandatory.
8. Never deploy development over production or the separate PWC website.
9. Never mix demo and real customer/business data.
10. Never treat site maximum depth as the planned dive depth.
11. Never make the software an automated diving enforcement authority.
12. Never block recording a booking/trip/dive/outcome solely due to a discrepancy or missing/negative acknowledgement.
13. Never allow one party's response to erase another's.
14. Never automatically assign legal fault.
15. Preserve important decisions and changes in an audit history.
16. Distinguish official standards, local/legal requirements, centre policy and Pinkwhale recommendations.
17. Never describe unfinished prototypes as completed products.
18. Keep the system practical, affordable, mobile-friendly and offline-capable.
19. Build for multiple centres, beginning with one isolated demo centre.
20. Ask before destructive changes, migrations, merges or production deployment.

## 17. Definition of success

A diver has one identity and reliable personal diving history. An instructor can manage relevant students, qualifications and trips. A centre can manage customers, staff, equipment, schedules, paperwork and business operations. Sites and marine life connect people and places. Standards information is source-based and transparent. The software records what people enter and decide without pretending to control human behaviour or determine legal responsibility.

Build trust through accuracy, privacy, data portability and reliability. Expand internationally when the foundations are solid.
