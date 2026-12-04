# Collaboration and delivery protocol

## 1. Roles

### Project owner
- Makes product and priority decisions.
- Supplies real-world diving knowledge and actual agency source documents.
- Tests previews and gives feedback.
- Approves merges and production deployment.
- Approves paid services and material architecture changes.

### Claude — implementation lead
- Audits repository and branches.
- Implements agreed requirements.
- Writes/updates tests.
- Creates focused feature branches and pull requests.
- Reports exact commit, changed files, test results and limitations.
- Helps prepare isolated Cloudflare previews when authorised.

### ChatGPT — product/architecture/QA partner
- Clarifies requirements and edge cases.
- Designs data models and workflows.
- Reviews privacy, security and data integrity.
- Reviews code/results when actual repository access is available.
- Prepares implementation specifications and test plans.
- Helps reconcile Claude's implementation with the product requirements.

Both AI assistants must distinguish inspected facts from assumptions and must not pretend to have access to each other's private conversation context.

## 2. Standard workflow

1. Owner describes a problem or desired feature.
2. ChatGPT and owner clarify the outcome and acceptance criteria.
3. A bounded implementation specification is written.
4. Claude inspects the current code and reports its proposed files/data changes.
5. Claude implements on a dedicated branch, never directly on production.
6. Claude runs relevant automated tests and checks existing functionality.
7. Claude opens a pull request into `development` and provides the exact preview URL/commit if available.
8. ChatGPT reviews actual diffs, tests and reports where access permits.
9. Owner tests the preview.
10. Only after explicit approval may a PR be merged or production deployment be considered.

## 3. Branch and deployment rules

- Default integration branch is currently documented as `development`; verify before use.
- Use a focused branch per feature/milestone.
- Do not push directly to `main` or a production branch.
- Do not merge PRs without owner approval.
- Do not deploy development over production.
- Keep Pinkwhale Club website production separate from Pinkwhale Dive System preview/development.
- Record the exact commit SHA deployed to each preview.
- If Cloudflare setup differs from repository documentation, verify with the owner and update docs deliberately.
- Do not change DNS, domains or production Worker/Pages settings without explicit approval.

## 4. Required implementation report

Every milestone/PR should report:

- **Goal:** what user problem is solved.
- **Baseline:** branch and starting commit SHA.
- **Branch/PR:** exact names and URLs.
- **Changed files:** full paths and purpose.
- **Data model:** schema/storage changes, migrations and backward compatibility.
- **Tests:** exact commands/suites and pass/fail results.
- **Manual QA:** step-by-step owner test instructions.
- **Preview:** URL, deployed branch and exact commit SHA (or state that deployment is unverified).
- **Limitations:** what is not implemented and known risks.
- **Rollback:** how to revert safely.
- **Safety confirmation:** whether production, PWC site and existing user data were untouched.

Never report a test as passed unless it was actually run and its result observed. Distinguish automated tests from manual tests.

## 5. Working with owner constraints

- Keep owner actions minimal.
- Explain which platform is involved (GitHub or Cloudflare) and give exact click sequences when UI action is needed.
- Give one UI instruction at a time and wait for confirmation.
- Avoid asking for screenshots or repeated uploads where repository inspection or a short text description is enough.
- Explain technical concepts in plain language.
- Ask one focused question when essential information is missing.
- Do not deploy, merge, delete or overwrite without approval.

## 6. Security and data rules

- No secrets, passwords, API keys or private tokens in Git.
- No paid services without owner approval.
- Personal data private by default.
- Medical data/document access must be explicitly authorised and protected.
- Centre-to-centre and diver-to-diver access isolation must be tested.
- Demo records must be clearly fictional and isolated.
- Preserve legacy backup compatibility.
- Never silently swallow storage, upload, export, restore or sync errors.
- Keep an auditable history for consequential events.
- Do not claim agency verification, legal compliance or safety guarantees without evidence.

## 7. Documentation maintenance

The canonical project context lives in `docs/project-handover/` plus the existing `docs/` architecture/rules/milestone files. Keep them aligned.

When a requirement changes:
- record the decision and date;
- update acceptance criteria;
- note superseded decisions rather than silently deleting history;
- identify which code branch/commit implements it.

When a feature ships:
- update its status from planned to implemented/tested only after evidence;
- link the PR and tests;
- record deployment separately from merge status.
