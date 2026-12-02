import { neon } from "@neondatabase/serverless";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
const sql = neon(process.env.DATABASE_URL);
const [counts] = await sql`
  select
    (select count(*)::int from discover_attempts where profile_id is null and started_at < now() - interval '30 days') as expired_guest_attempts,
    (select count(*)::int from discover_events where created_at < now() - interval '90 days') as expired_events,
    (select count(*)::int from discover_rate_limits where window_started_at < now() - interval '1 day') as expired_rate_buckets
`;
console.log(counts);
if (!process.argv.includes("--apply")) {
  console.log("Dry run. Pass --apply to remove only these expired Discover Korea records.");
} else {
  await sql.transaction([
    sql`delete from discover_attempts where profile_id is null and started_at < now() - interval '30 days'`,
    sql`delete from discover_events where created_at < now() - interval '90 days'`,
    sql`delete from discover_rate_limits where window_started_at < now() - interval '1 day'`,
  ]);
  console.log("Expired Discover Korea records removed. Account progress and applicant records were not deleted.");
}
