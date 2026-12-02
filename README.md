This is the MoreSo Tech [Next.js](https://nextjs.org) application.

## Discover Korea

The approved homepage includes a new invitation after the four-stop journey. `/discover-korea` contains two public, untimed challenges, phrase study cards, server-calculated XP, achievements and a digital passport. The student sidebar provides a return link. Existing sections, marketing copy, auth providers, scholarship applications, document review, courses and payments are retained.

Guests can explore immediately. A random HttpOnly/SameSite cookie connects a browser to its guest attempts for 30 days. After the existing Clerk signup/sign-in succeeds, an authenticated sync claims only unlinked guest attempts; best scores are merged with saved account results. Account export includes discovery data, and account deletion cascades to it. Saving is confirmed only by the API. No client-submitted XP is accepted. Replays can improve each activity's best result but cannot farm XP.

### Database and deployment

`drizzle/0006_discover_korea.sql` only adds `discover_attempts`, `discover_events`, `discover_rate_limits`, their indexes and profile foreign keys. It was applied successfully to the configured database on 2 December 2026. A different Vercel database needs `npm run db:migrate` before deploying this code. No new external services, dependencies or secrets are required. Existing `.env` values must remain server-side. No production site deployment was performed.

Production uses the normal public schema. `MORESOO_DISCOVER_SCHEMA` is a non-production-only, validated scratch-schema override for integration tests; it must not be configured on Vercel. Integration fixtures create and drop a uniquely named schema, substitute test identities and use actual PostgreSQL concurrency/constraints without modifying real applicant records. Local preview reused the pre-existing server on port 3000.

### Verification commands

```bash
npm run test:discover
npm run test:discover:integration
npm run lint
node node_modules/typescript/bin/tsc --noEmit
npm run build
```

The integration suite needs the existing `DATABASE_URL` and schema-creation privileges. It refuses `NODE_ENV=production`. The npm CLI scripts invoke installed Node entry points directly so Windows paths containing `&` work.

Public production routes were audited. Local browser QA exercised both challenges, correct/incorrect feedback, keyboard answers, results, refresh persistence, both stamps, achievements, signup routing/blank-form validation, homepage entry and 320/360/768/1440px layouts. Live email verification, SSO, protected staff/student pages, document review, payments and final application submission were not performed with a real account. Those require an authorized test session. Existing signup Terms/Privacy links still need owner-provided policy pages.

### Measurement and retention

No analytics SDK is installed. First-party `discover_events` records view/intention events separately from server-confirmed completions, achievements, signup and application outcomes. `scripts/discover-analytics.sql` provides funnel, activity-attribution and daily queries. Attribution uses the latest completed activity for application outcomes and measures assisted conversion, not causality. View/intent events are deduplicated by browser/activity/UTC day; successful outcome events have unique keys. Browser counts can include the same person on multiple devices. Events store pseudonymous browser keys, an optional account foreign key, activity IDs and timestamps; no names, email addresses, document contents or answer text.

An account signup is counted only when Clerk confirms that account creation happened after the experience/intent. A new application and submission are counted only after the real application record is written. Requests that fail, clicks on application CTAs, and reopening an existing application do not count as successful submissions.

Run retention maintenance from the checkout: `node --env-file=.env scripts/discover-maintenance.mjs` shows expired counts. With `--apply`, it deletes only unclaimed attempts older than 30 days, analytics older than 90 days and rate buckets older than one day. Account progress remains until account deletion. Arrange this command in the existing operations schedule if desired; no scheduled automation was created by this change.

Audit and design decisions are documented in `MORESOO_AUDIT.md` and `MORESOO_IMPLEMENTATION_PLAN.md`. Content references are embedded with the activities and feedback, including the National Institute of Korean Language, Seoul Metropolitan Government, Korea Tourism Organization and Study in Korea.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
