# Dive System data model — V6.1

Status: proposed shared model for review. This document defines data boundaries and matching behaviour; it does not claim that any agency standards have been fully researched or verified.

## Design principles

1. **The centre's operating framework and the diver's issuing qualification are separate facts.** Never rewrite one as the other.
2. **No assumed equivalency.** Different agency qualification names are not interchangeable unless a specific, sourced recognition/equivalency record supports that conclusion.
3. **Explain, record, leave the decision to people.** The app identifies and explains potential discrepancies. It does not automatically approve, block, disqualify, or grant permission.
4. **Unknown means unknown.** Missing, outdated, or unverified standards must be shown as unknown / needs checking, never filled with guessed values.
5. **Every standards statement is traceable.** Store the source, edition, section/page, verification date and status with each rule.
6. **Keep disciplines distinct.** Recreational scuba, technical diving, public safety diving and freediving are separate programme domains, even when published by the same training organisation.
7. **Protect existing data.** The legacy `pinkwhale-logbook` v1 and `pinkwhale-map` v1 databases remain untouched. New records belong in the new application stores.

## Core entities

### 1. DiveCentre

Represents the operating business.

- `id`
- `name`
- `country`, `region`
- `primaryAssociationId` — the centre's default operating framework
- `associationIds[]` — all associations/programmes the centre actively works with
- `centrePolicies[]` — locally defined operating limits or requirements, each with author, effective date and explanation
- `insuranceConditions[]` — recorded separately from agency standards
- `status`, `createdAt`, `updatedAt`

A centre may work with multiple agencies. The primary association is a default, not a claim that every diver visiting the centre holds that agency's certification.

### 2. Association and Programme

An association is the issuing/training organisation. A programme identifies a distinct discipline or pathway.

- `Association`: `id`, `name`, `acronym`, `officialWebsite`
- `Programme`: `id`, `associationId`, `name`, `discipline`

Suggested discipline values: `recreational_scuba`, `technical_scuba`, `public_safety_diving`, `freediving`, `adaptive_diving`, `snorkelling`, `other`.

Do not infer that programmes with similar names or levels share identical requirements.

### 3. StandardsRule

One independently maintainable factual requirement. Avoid a single large text block for an entire certification.

- `id`
- `associationId`
- `programmeId`
- `appliesTo`: certification, course, specialty, leadership level, dive operation, or centre operation
- `category`: depth, age, junior_restriction, prerequisite, experience, supervision, buddy, ratio, environment, equipment, gas, decompression, training_condition, or other
- `scope`: training, certified_diving, guided_diving, leadership, centre_operation, or general
- `value`: structured value and unit where possible (for example a numeric depth in metres); preserve the source's exact conditions
- `conditions`: structured qualifiers such as age band, environment, supervision, course stage or experience
- `summary`: concise plain-language explanation, not a reproduction of manual text
- `source`: `manualTitle`, `edition`, `section`, `page`, `url`
- `verifiedAt`, `verificationStatus`: unverified, verified, superseded, or needs_review
- `effectiveFrom`, `effectiveTo`
- `supersedesRuleId`, `notes`

A training instructor-to-student ratio must not be applied to an ordinary guided recreational dive unless the source explicitly says it applies there.

### 4. DiverQualification

The diver's actual qualification as issued by an agency.

- `id`, `diverId`
- `issuingAssociationId`, `programmeId`
- `qualificationName`, `levelCode`
- `issuedAt`, `issuerCentre`, `instructorName` (where known)
- `evidenceIds[]`
- `verificationStatus`: self_declared, evidence_available, reviewed, verified, or needs_clarification
- `verifiedBy`, `verifiedAt`
- `sourceRuleIds[]` — sourced privileges/restrictions used to describe this qualification
- `notes`

The qualification record retains the issuing agency and original title. Do not silently convert it into the centre's agency level.

### 5. DiverHealthProfile and DiverInsurance

These records belong to the diver, not to an individual dive centre.

**DiverHealthProfile** (minimal initial scope):
- `diverId`
- `hasAllergies`: yes/no
- `allergies[]`: selected common categories plus optional diver-entered detail
- `doctorAdvisedRestrictions`: optional short self-reported note relevant to diving
- `updatedAt`, `lastConfirmedAt`
- `sharingGrants[]`: explicit centre/booking-scoped permissions, category, purpose, grantedAt, expiresAt and revokedAt

The initial UI must stay short: ask whether the diver has allergies; only show common choices and an optional note when the answer is yes. A future medical screening questionnaire and physician evaluation are separate records and must not be inferred from this short profile. A self-reported restriction is not a diagnosis or medical clearance. The app must never independently declare a diver fit to dive.

**DiverInsurance**:
- `diverId`
- `status`: yes, no, or unknown
- `type`: diving accident, travel, health, combined, or other
- `provider`, `expiry` (optional)
- `updatedAt`
- sharing is a separate, explicit permission

Centres receive only the relevant information for a booking and only through an active permission. Food-related allergy alerts go to relevant food-service staff; dive restrictions go to assigned dive operations/instructors. Do not expose a full medical profile to all staff by default.

### 5. RecognitionRecord

Optional, explicit mapping where one association recognises a qualification from another association for a defined purpose.

- `id`
- `issuingAssociationId`, `receivingAssociationId`
- `sourceQualificationId` or source qualification descriptor
- `recognisedAs` (if the source explicitly defines this)
- `purpose`: course_entry, leadership_recognition, activity_recognition, or other
- `conditions`
- `source`, `verifiedAt`, `verificationStatus`, `effectiveFrom`, `effectiveTo`

No recognition record means no assumed equivalency. A centre can request human review without changing the diver's underlying qualification.

### 6. ProgrammeEligibilityRule

Defines who may enrol in or participate in a course/programme, separately from what a certified diver may do.

- `id`, `associationId`, `programmeId`
- `minimumAge`, `maximumAge` (when stated)
- `prerequisiteQualificationIds[]` or explicit prerequisite descriptors
- `minimumLoggedDives`, `minimumExperience` (when stated)
- `requiredSpecialties[]`
- `supervisionConditions`, `environmentConditions`
- `sourceRuleIds[]`
- `verificationStatus`

Course eligibility is a suggestion, not an enrolment approval. The centre checks the original current standard and the person's circumstances.

### 7. DivePlan and OperatingConditions

A planned activity is evaluated against several independent layers.

- `DivePlan`: `id`, `centreId`, `siteId`, `plannedDepthM`, `activityType`, `environment`, `overhead/penetration`, `gasPlan`, `decompressionPlan`, `plannedAt`, `participants[]`
- `OperatingConditions`: `localLaw`, `siteRestrictions`, `weather/seaConditions`, `centrePolicyIds[]`, `insuranceConditionIds[]`, `effectiveAt`

Site maximum depth is not a diver qualification limit. A site's depth range must not be used as a substitute for the diver's qualification privileges or the planned depth.

### 8. PotentialDiscrepancy

An explainable finding from comparing the plan and the relevant records.

- `id`, `divePlanId`, `diverId`
- `type`: diver_qualification, centre_standard, programme_eligibility, local_law, insurance, site_condition, missing_evidence, or unknown_standard
- `severity`: information, review, or urgent_review
- `title`: use neutral language such as "Potential standards discrepancy"
- `explanation`
- `comparedFacts[]`
- `sourceRuleIds[]`
- `createdAt`, `ruleSetVersion`
- `status`: open, acknowledged, discussed, or resolved_with_note

A finding is not a verdict. Do not label a person "unqualified" based only on a cross-agency name comparison.

### 9. DecisionRecord and AuditEvent

Diver, instructor and centre representative each record their own response independently.

- `DecisionRecord`: `id`, `divePlanId`, `discrepancyIds[]`, `actorId`, `actorRole` (diver, instructor, centre), `response` (okay, not_okay, or needs_discussion), `note`, `recordedAt`
- `AuditEvent`: `id`, `divePlanId`, `actorId`, `action`, `before`, `after`, `recordedAt`

Responses are independent: one person's "not okay" does not prevent the others from recording their own response. The app preserves the original finding and all responses; it does not erase earlier records when a plan is edited. In the local demo, identity is a fictional role/person; real multi-person identity and shared audit storage require a later backend.

## Matching sequence

1. Load the dive centre's selected association(s), primary framework, current centre policies and relevant operational standards.
2. Load the diver's actual qualification(s), issuing associations, evidence and verification status.
3. Retrieve only rules relevant to the specific planned activity and scope.
4. Compare the planned depth/activity/environment with the diver's sourced privileges.
5. Separately compare the activity with the centre's selected operating framework, local law, site conditions, insurance conditions and centre policies.
6. Check course eligibility only when a course is being considered.
7. Show each potential discrepancy with the facts compared and the source. If a rule is missing, stale or not verified, say so explicitly.
8. Let the diver, instructor and centre record their own responses. No automatic approval, blocking or permission is produced.

### Example: PADI diver at an SDI centre

- The diver's qualification remains the exact PADI qualification shown on their evidence.
- The centre's selected SDI framework is used for the centre's relevant operating requirements.
- The diver's privileges are taken from verified PADI rules and any explicit SDI recognition record that applies to the activity.
- The app does not relabel the diver as SDI-certified or assume PADI/SDI levels are equivalent.
- Any difference or missing recognition is shown as a potential discrepancy for people to discuss and record.

### Example: BSAC diver at a PADI centre

- Preserve the diver's actual BSAC qualification and sourced privileges.
- Apply the PADI centre's relevant operating requirements to the centre's operation.
- Do not automatically downgrade the diver to a PADI Open Water level because the names differ.
- Flag missing or uncertain cross-agency recognition for review.

## Data quality and safety rules

- Store depths internally in metres; convert for display only.
- Never infer a numeric depth from free-text site data without a reviewed migration.
- Never treat training ratios as guided-dive ratios by default.
- Never use a centre's association as the diver's issuing association.
- Never use an unverified card OCR result as a verified qualification.
- Never overwrite a source rule silently. Create a new version and mark the previous one superseded.
- Do not store full copyrighted manuals or large copied passages in the repository. Store concise factual summaries and source provenance; retain source PDFs privately where permitted.
- Minimise personal data. Health and insurance records are diver-owned and require separate, explicit, purpose-limited sharing permissions and stronger security than ordinary profile fields. The V7 browser prototype is unencrypted and must not be used for real sensitive medical information or insurance policy numbers.

## V6 implementation boundary

This is a schema and behaviour contract, not a claim that the standards database is populated. The first implementation should use clearly labelled sample/test fixtures only. Production rules must be added one at a time after the relevant official source, edition, section and page have been checked. The existing logbook and dive map remain the source of truth for recorded dives and photos.
