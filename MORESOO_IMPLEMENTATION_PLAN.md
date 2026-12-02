# Discover Korea implementation plan

## Selected experience

Preserve the approved MoreSo Tech website and add `/discover-korea` with two polished activities:

1. **Culture essentials** — six questions moving from familiar cultural concepts to a useful study-preparation connection; immediate explanation and a primary-source link after each answer.
2. **Your first Korean words** — six phrase study cards (Hangul, pronunciation guide and English meaning), followed by recognition questions. No speech recognition or unverified audio.

No timer or registration gate. This is discovery, not a TOPIK test, admission assessment or qualification.

## User journey

Homepage invitation → public experience → choose activity → optional phrase preparation → six server-checked answers → result, stamp and contextual invitation → digital passport → create account to keep progress / explore actual scholarships.

Guests have a browser-bound passport for 30 days using a random HttpOnly cookie and server-stored attempts. This avoids accepting editable local XP or completion receipts. Account linking transfers only unclaimed attempts associated with that cookie; existing account attempts remain intact. Signed-out people on a shared device cannot read previously linked account progress.

## Components and modules

- `src/components/discover/entry.tsx`: server-rendered homepage invitation, no gameplay bundle imported by the homepage.
- `src/app/discover-korea/page.tsx`: public metadata and page shell.
- `src/components/discover/experience.tsx`: responsive activity selection, phrase preparation, answer/feedback/result states and retry handling.
- `src/components/discover/passport.tsx`: XP/levels, stamps, achievements and optional user-triggered text sharing/copying.
- `src/lib/discover/content.ts`: public activity descriptions and phrase cards.
- `src/lib/discover/questions.ts`: server-only answer keys, explanations, validated question IDs and primary-source references.
- `src/lib/discover/rules.ts`: pure scoring/progression logic and shared response types.
- `src/lib/discover/server.ts`: identity, rate limiting, persistence, safe answer progression, account claiming and first-party events.
- `/api/discover`: validated private progress/attempt operations; mutation origin and payload-size checks; safe errors.
- Existing auth welcome navigation: allowlisted Discover Korea return using a browser session marker; retain normal routing for other visitors and existing SSO callbacks.

## Data model

Use existing Neon/Drizzle/Clerk; no new service or dependency.

- `discover_attempts`: UUID, server-derived owner key, optional profile FK (cascade delete), activity/version, chosen answers, start/completion timestamps. The server derives points from saved answers; no client-provided XP.
- `discover_rate_limits`: hashed keys, window start and atomic request counts for session/IP/start throttling.
- `discover_events`: event name, pseudonymous visitor/owner keys, optional allowlisted activity, deduplication key and timestamp. No answer text, names, email or uploaded data. Keep the account export/deletion path consistent.

Completed attempts are the source of truth. XP is each activity's best result, summed: 10 per correct answer, 20 for completion and 20 for a perfect score (100 maximum per activity; 200 total). Replays improve a personal best but cannot farm XP. Levels at 0/60/130/200 XP. Achievements: first completion, first words completed, perfect score, both stamps, five completions. Digital stamps are activity achievements, not travel/immigration documents or course certificates.

## Security and integration

- Store guest identity only in an HttpOnly cookie; authorize every attempt lookup/update against the authenticated owner or current anonymous session.
- Question order progresses from introductory to stretch questions. Shuffle answer options server-side while preserving answer identity. Only send feedback/answer keys after a choice has been recorded.
- Compare-and-set the saved answer count to prevent changing an answer, skipping questions or double-writing on retries/parallel requests. Return the saved result for an identical retry; reject conflicting replays.
- Database rate limits survive serverless instance changes. Validate strict payloads with existing Zod; reject foreign/missing origins and oversized JSON bodies. Private responses are no-store.
- Link account progress through authenticated POST; preserve existing attempts, count unique completions and never accept an arbitrary profile ID.
- Keep existing application validation/uploads/review. Make start/submission idempotent under concurrent requests; report success only after database confirmation.

## Conversion and measurement

Completion and passport CTAs use `/sign-up`, `/sign-in` and `/dashboard/scholarships`. Saving routes back to the passport; application intent routes to actual scholarships. No fictional application form or “submitted” success screen.

Record first-party `experience_viewed`, `activity_started`, `quiz_answered`, `activity_completed`, `achievement_unlocked`, `passport_viewed`, `signup_started`, `signup_completed`, `application_started`, `application_submitted`. Client intention/view events are bounded and distinguished from server-confirmed outcomes. Deduplicate completion/achievement/conversion events. Document aggregation queries and retention/operations; do not install an analytics dashboard/service.

## Delivery order

1. Finish audit and plan before website changes (these files).
2. Add content, pure rules, additive schema/migration and secure API.
3. Build two activities and passport with the existing fonts/palette/layout/buttons.
4. Add the homepage/student entry points, safe auth return and confirmed application events.
5. Run typecheck/lint/build, scoring/security/integration tests and desktop/mobile/keyboard browser checks.
6. Refine observed failures, record verification and deployment instructions. Keep work in this checkout and the existing Vercel architecture; do not create a new hosted Site.

## Test and release criteria

- Pure tests: zero/partial/perfect scores, XP cap, levels, best-score merging, milestones, malformed input and answer-order validation.
- API tests: guest play and refresh, no answer-key leakage, same-answer retry, conflicting/parallel answers, cross-session denial, invalid activity/payload/origin, account merge/ownership and shared limits.
- Browser: homepage preservation; entry, both activities, explanations, results, passport, refresh persistence, auth CTA destinations; 360/768/1440 widths; keyboard focus and reduced motion.
- Production build with existing integrations; no secret leakage; migration generated and checked. Apply additive migration only to the configured environment when safe to identify; record whether it has been applied.
- Real auth/provider/application submission checks require an authorized test session. Do not create a real account, upload sensitive documents or submit an applicant record merely to claim end-to-end coverage.
- Final report lists changed files, verified behavior and remaining limits. No production deployment is part of this local implementation request.

## Delivery record — 2 December 2026

### Phases 1–2: audit and planning

Created the two requested reports before changing website source. Inspected public production pages and the repository's route map, design tokens, auth, application/document/payment boundaries and existing persistence. Selected two focused discovery activities tied to the real scholarship journey. Live protected pages and legal policy content remain outside the audit's available test session/content.

### Phase 3: design and implementation

Created `src/app/discover-korea/`, `src/components/discover/` (homepage entry, experience, passport), and `src/lib/discover/` (content, questions, rules, navigation, server processing). Added the homepage invitation and one student sidebar item. Existing homepage copy/sections/navigation remain intact. The route includes six culture questions, six study cards plus six phrase-recognition questions, immediate explanations with primary-source links, results, best-score XP, four levels, five achievements and two stamps. Sharing is explicitly user-triggered and uses only a summary, with a selectable-copy fallback.

### Phase 4: functional integration

Added `/api/discover`, authenticated account claiming, random HttpOnly guest identity, strict Zod payloads, bounded streaming request bodies, origin checks, persistent rate limits and atomic answer progression. Correct-answer keys stay server-only. Public choice order and IDs are remapped per attempt. Passport reads aggregate best results and counts in PostgreSQL rather than downloading every historical attempt.

Updated existing sign-in/sign-up completion and already-signed-in redirect handling to support only two allowlisted destinations. Return routing waits for confirmed account linking; failure returns to the passport for recovery. Existing SSO callbacks and regular role routing are retained. Added progress/history to account export; foreign keys preserve deletion behavior. Application starts now use the existing unique key safely under races; submission conditionally updates only editable states. Conversion events follow confirmed writes and analytics failure cannot change a successful result into an application failure.

Generated and applied `drizzle/0006_discover_korea.sql` to the configured database after verifying that all six previous migrations were applied. It creates only the three new feature tables, indexes and profile foreign keys. There are now seven tracked/applied migrations. No applicant/payment records were used for tests. No production site deployment was performed.

### Phase 5: verification

| Check | Result |
| --- | --- |
| `npm run test:discover` | 11 passed: scoring, capped replays, merge rules, progression, answer-key boundaries and safe confirmed auth return |
| `npm run test:discover:integration` | 12 passed (parent plus 11 cases): real PostgreSQL with mocked Clerk identities and isolated schema; ownership, replays/races, account merge, shared-device isolation, rate limits, real application action validation/concurrency and deletion cascade |
| `npm run lint` | Passed, no errors or warnings |
| `node node_modules/typescript/bin/tsc --noEmit` | Passed |
| `npm run build` | Passed; all existing routes compile, `/discover-korea` prerenders, API remains dynamic |
| Git whitespace validation | Passed |
| Browser activity flows | Culture 5/6 → 70 XP; Korean words 6/6 → 100 XP; combined passport 170 XP, two stamps, four achievements; persists after refresh |
| Browser navigation | Homepage invitation and preserved headings/sections; real signup destination; existing blank-form validation; no account was created |
| Responsive and keyboard | Inspected 320, 360, 768 and 1440px; no horizontal overflow in new experience; keyboard radio selection/submission and question/feedback focus work |
| Contrast/motion | Main CTA text 6.66:1; blue on cream 6.28:1; dark orange on cream 5.23:1; cream-background secondary copy darkened; reduced-motion CSS inspected, OS preference not emulated |
| Browser console | No errors observed in the new experience |
| Event verification | Two starts, two completions, twelve answers, four achievements and a signup intention; no false signup/application completion |
| Database fixtures/retention | Scratch schemas removed; maintenance dry run reports zero expired records; no retention deletion run |

The build retains an existing informational warning about a `package-lock.json` outside the Git checkout. It does not prevent successful compilation. Fixed the observed Windows `&` path problem by invoking installed CLIs directly in npm scripts; no dependency changes were needed.

### Phase 6: polish and operational handoff

Added visible keyboard focus, described/labelled answer feedback, Hangul language attributes, responsive touch controls, loading/retry/empty states, best-score explanations and a short progress/measurement notice. Existing brand fonts, navy/orange/blue/cream palette, pill CTAs and rounded cards are retained. No generated stock assets, fictional inventory or new analytics service was introduced.

Created `scripts/discover-analytics.sql` for funnel/attribution queries and `scripts/discover-maintenance.mjs` for explicit, dry-run-first retention maintenance. Updated `README.md` with commands, migration/deployment details, data handling and verification limits. The pre-existing local server is available at `http://localhost:3000/discover-korea`; it was reused, not stopped or replaced.

### Remaining release checks

- Exercise email verification and each configured SSO provider with an authorized test account. Backend linking/ownership and safe return logic were tested, but a real identity-provider round trip was not performed.
- Smoke-test the complete protected scholarship/document-review/submission journey and payments using approved test records/providers. Application actions and their concurrency/validation were exercised against isolated database tables, without sending a real application or payment.
- Supply genuine Terms/Privacy pages for the existing signup/footer links, which currently lead to `/`.
- Deploy the working tree through the existing Vercel workflow when requested. If its target database differs from this checkout's configured database, apply the additive migration there before deployment.
- Include the documented retention command in normal platform operations if desired. No new recurring automation was created.
