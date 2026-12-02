# MoreSo Tech website audit

Audit date: 2 December 2026. Repository and production reviewed before website changes.

## Business and scope

MoreSo Tech helps students in Zimbabwe find South Korean scholarships, learn Korean / prepare for TOPIK, prepare documents and interviews, and track reviewed scholarship applications. The approved positioning is “From Harare to Seoul.” Discover Korea should introduce culture and useful language, then lead into the existing scholarship journey. It must not imply admission, funding, language proficiency or priority from a game score.

## Architecture

- Next.js 16.3.6 App Router; React 19.2.8; TypeScript; Tailwind CSS 4; existing shadcn / Base UI components; Lucide icons.
- Server pages and server actions use Drizzle ORM and Neon PostgreSQL over HTTP. Six existing migrations are tracked in `drizzle/`.
- Clerk owns identity, email verification and Google/Microsoft/LinkedIn SSO. App profiles own student/instructor/admin roles. `src/proxy.ts` protects dashboard, admin and teaching routes; server pages/actions also enforce roles and ownership.
- Vercel Blob stores private documents and course/hero images. Pesepay manages real payments and course activation. These integrations must remain intact.
- Landing data is queried from the same database. Published courses, scholarships and upcoming sessions are conditional, not hardcoded inventory.
- No analytics SDK or event collection service was found. No test runner is configured. Installed Next.js documentation requires current route-handler and server/client conventions.
- Repository was clean at audit start. Source inventory, routes, schema, library exports, application/authentication actions, upload/payment access boundaries, navigation and styling were reviewed; sensitive `.env` values were not printed.

## Existing page map

| Area | Routes |
| --- | --- |
| Public | `/`, `/sign-up`, `/sign-in`, `/forgot-password`, `/sso-callback`, `/verify/[code]` |
| Student | `/dashboard`, `/dashboard/scholarships`, `/dashboard/scholarships/[slug]`, `/dashboard/applications`, `/dashboard/applications/[id]`, `/dashboard/documents` |
| Learning and payments | `/dashboard/courses`, `/dashboard/courses/[slug]`, `/dashboard/courses/[slug]/lessons/[lessonId]`, `/dashboard/checkout/[slug]`, `/dashboard/certificates/[code]`, `/dashboard/payments`, `/dashboard/payments/[id]` |
| Student account | `/dashboard/notifications`, `/dashboard/profile`, `/dashboard/settings`, dashboard catch-all |
| Back office | `/admin`, scholarship list/new/edit, applicant list/detail, course list/new/detail/edit, webinar list/new/edit, payments, staff, profile, settings, admin catch-all |
| Teaching | `/teach`, course list/detail, webinar list/new/edit, profile |
| API | document upload/download, course cover upload/download, account export, site hero, webinar join, Pesepay result |

Homepage sections: hero, moving service ticker, conditional live numbers, four-stop journey, scholarships, conditional courses, Zimbabwe-specific support, testimonials, conditional sessions, final signup invitation, certificate verification/footer. Existing section names and copy are approved and should remain.

## Production inspection

Visited `https://moresootech.vercel.app/` in the browser and inspected the rendered homepage, signup, sign-in, password recovery, invalid certificate verification and the scholarship authentication redirect. Examined desktop at 1440 × 900 and the default narrow viewport. Public signup offers names/email/password/email verification and SSO. Scholarship access correctly redirects signed-out visitors to sign-in. There was one published course and no visible open scholarship at inspection time; do not invent inventory.

Authenticated student, instructor and administrative pages cannot be inspected live without an authorized test session. Their routes and source were reviewed. No real account, payment, application, document upload or password reset was submitted during this audit.

## Design system

- Brand blue `#0b5c9c`, dark blue `#084a7f`, orange `#f58220`, dark orange `#e0700f`; structural navy `#0f1b2d`, white, cream `#f7f3ec`, slate body/metadata text.
- Inter for body; Montserrat for headings through `next/font/google`. Bold, tightly tracked large headlines; small uppercase eyebrows; restrained Hangul labels with English context.
- Content widths `max-w-7xl` / `max-w-6xl`; page padding 16/24/32px; generous 96–128px section spacing; responsive one/two/three-column grids.
- Pill CTAs and rounded 24–28px cards; subtle rings, orange shadows and navy panels. Photographs are owner-provided local student/graduate imagery; their alt text describes the actual photos.
- Existing motion uses CSS hero entrances, Framer Motion reveal/stagger/parallax, a ticker and testimonial marquee; reduced-motion accommodations exist. New interactions should use short, optional transitions, not depend on motion to reveal essential content.
- Landing navigation is sticky; desktop links show at `xl`, with a native dialog menu below. Existing branding and marketing copy should remain unchanged.

## Real application journey and limitations

1. Create/verify a Clerk account or sign in. A database profile is created/synchronized on first authenticated use.
2. Browse published scholarships under `/dashboard/scholarships`; select a scholarship and choose the real start action.
3. The server validates role, scholarship publication/deadline and an existing application. A unique profile/scholarship constraint exists. It snapshots required documents/certificates into a draft.
4. Upload private files against the snapshot. Ownership, file existence/path, type and size are checked server-side. Reviewers verify or request revisions.
5. Submission is permitted only when every requirement is verified; the server changes the record and writes the application timeline. The platform tracks assessment rather than promising external university admission.

Limitations found before changes:

- The custom email/SSO welcome actions currently return to `/`; the homepage then sends signed-in users to their role area. A Discover Korea return must be explicit and restricted to an internal destination.
- Signup Terms/Privacy and auth footer legal/help links point to `/`. Legal policy content needs owner-supplied copy; it should not be fabricated in this enhancement.
- The start action checks for an existing application before insertion, but concurrent starts may still hit the unique constraint. Submission also needs a conditional update to prevent duplicate successful events during parallel requests.
- There is no gamification persistence or event funnel yet. New storage must be additive and must preserve account export/deletion behavior.
- End-to-end email verification, SSO, document review/submission and payments require an authorized test account and suitable test data/provider configuration.

## Enhancement opportunity

Add a lightweight server-rendered homepage invitation after the four-stop journey and a dedicated public `/discover-korea` route. Offer two short, untimed activities: Korean culture and useful first phrases. Guests can start immediately. The passport should show best-score XP, two collectible stamps, levels, achievements and honest browser/account saving status. A completion invitation links to the real scholarship list through existing auth. A student sidebar link provides a way back. No modal marketing prompts or changes to approved sections are needed.

## Technical risks and controls

- Scores cannot originate from local storage or a client XP field. Store attempts and chosen answers on the server; accept only the current question and use atomic compare-and-set updates. Replaying a request must not award XP twice.
- Persist rate limits in PostgreSQL so Vercel instances share limits. Check mutation origins, bound request size and validate all payloads.
- Anonymous identity should be a random HttpOnly, SameSite cookie. Never accept a profile ID or visitor identity from the request body. Merge only unclaimed guest attempts into the authenticated profile; aggregate existing and imported best scores.
- Additive database migration must be applied before enabling account persistence. Do not silently use mock progress if database access fails.
- Analytics must be small, first-party and free of names, emails, answer text and application documents. Success events must follow confirmed server operations; analytics failure must not break an application.
- New code needs mobile/keyboard/reduced-motion checks, loading/retry/empty states and private no-store progress responses.
- Baseline `npm run lint` failed on Windows because the existing executable shim mishandles the `&` in the checkout path. Invoke installed CLIs with `node` directly and fix scripts if confirmed; do not replace the toolchain.

## Audit verification

Production public routes and auth boundary were observed; source and migration inventory completed. No website source was changed during the audit phase. Authenticated business flows remain a documented verification limit.
