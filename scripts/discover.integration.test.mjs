import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "node:path";
import { drizzle } from "drizzle-orm/neon-http";
import { NextRequest } from "next/server.js";
import { loader, root } from "./discover-test-loader.mjs";
import { createTestDatabase } from "./discover-test-database.mjs";

test("Discover Korea database and API integration (isolated schema)", { timeout: 180000 }, async (t) => {
  const fixture = await createTestDatabase();
  const previousSchema = process.env.MORESOO_DISCOVER_SCHEMA;
  process.env.MORESOO_DISCOVER_SCHEMA = fixture.schema;
  let profile = null;
  let user = null;
  let jar = new Map();
  const load = loader({
    mocks: {
      "@/lib/db": { db: drizzle(fixture.sql) },
      "@/lib/auth": { getProfile: async () => profile },
      "@clerk/nextjs/server": { currentUser: async () => user },
      "next/headers": { cookies: async () => ({ get: (key) => jar.has(key) ? { value: jar.get(key) } : undefined, set: (key, value) => jar.set(key, value) }), headers: async () => new Headers() },
    },
    transforms: { [resolve(root, "src/db/schema.ts")]: (source) => source.replaceAll("pgTable(", `pgSchema("${fixture.schema}").table(`) },
  });
  const server = load("@/lib/discover/server");
  const route = load("@/app/api/discover/route");
  const questions = load("@/lib/discover/questions");
  const post = (body, origin = "http://localhost:3100") => route.POST(new NextRequest("http://localhost:3100/api/discover", { method: "POST", headers: { "Origin": origin, "Content-Type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) }));
  let guest, first, originalJar, account;
  const complete = async (who, attempt, correct = true) => {
    for (let index = attempt.answered; index < 6; index++) {
      const view = questions.questionView(attempt.activityId, attempt.id, index);
      const choice = view.options.find((option) => (questions.canonicalChoice(attempt.activityId, attempt.id, index, option.id) === "0") === correct);
      attempt = await server.answer(who, attempt.id, index, choice.id);
    }
    return attempt;
  };
  try {
    await t.test("new guest identity is server-derived and has an empty passport", async () => {
      guest = await server.identity(); originalJar = jar;
      assert.equal(guest.ownerKey, guest.visitorKey);
      assert.equal(guest.ownerKey.length, 64);
      assert.equal((await server.stateFor(guest)).passport.xp, 0);
    });
    await t.test("origin, malformed JSON, oversized bodies and invented scores are rejected", async () => {
      assert.equal((await post({ action: "start", activityId: "culture" }, "https://foreign.example")).status, 403);
      assert.equal((await post("{broken")).status, 400);
      assert.equal((await post("x".repeat(4097))).status, 413);
      assert.equal((await post({ action: "start", activityId: "culture", xp: 999 })).status, 400);
      assert.equal((await post({ action: "start", activityId: "invented" })).status, 400);
      assert.equal((await post({ action: "answer", attemptId: "not-a-uuid", index: 0, choiceId: "0" })).status, 400);
      assert.equal((await post({ action: "event", name: "application_submitted" })).status, 400);
    });
    await t.test("a guest starts without signing up and refresh resumes the same attempt", async () => {
      first = await server.start(guest, "culture");
      assert.equal(first.feedback, null);
      assert.equal((await server.start(guest, "culture")).id, first.id);
      assert.equal((await server.stateFor(guest)).active[0].id, first.id);
    });
    await t.test("cross-session access, question skipping and conflicting replays fail", async () => {
      jar = new Map(); const stranger = await server.identity(); jar = originalJar;
      await assert.rejects(server.answer(stranger, first.id, 0, "0"), (error) => error.status === 404);
      await assert.rejects(server.answer(guest, first.id, 2, "0"), (error) => error.status === 409);
      const chosen = first.question.options[0].id;
      const saved = await server.answer(guest, first.id, 0, chosen);
      assert.equal(saved.answered, 1);
      assert.equal((await server.answer(guest, first.id, 0, chosen)).answered, 1);
      await assert.rejects(server.answer(guest, first.id, 0, chosen === "0" ? "1" : "0"), (error) => error.status === 409);
      first = saved;
    });
    await t.test("parallel conflicting answers save exactly one choice", async () => {
      const outcomes = await Promise.allSettled([server.answer(guest, first.id, 1, "0"), server.answer(guest, first.id, 1, "1")]);
      assert.equal(outcomes.filter((result) => result.status === "fulfilled").length, 1);
      assert.equal(outcomes.filter((result) => result.status === "rejected").length, 1);
      first = outcomes.find((result) => result.status === "fulfilled").value;
      assert.equal(first.answered, 2);
    });
    await t.test("completion is persistent and final-answer retries do not duplicate events", async () => {
      first = await complete(guest, first);
      assert.ok(first.result);
      const correctLast = questions.questionView("culture", first.id, 5).options.find((option) => questions.canonicalChoice("culture", first.id, 5, option.id) === "0").id;
      await server.answer(guest, first.id, 5, correctLast);
      const [count] = await fixture.sql.query(`select count(*)::int as count from ${fixture.quoted}.discover_events where dedupe_key=$1`, [`complete:${first.id}`]);
      assert.equal(count.count, 1);
      assert.equal((await server.stateFor(guest)).passport.completions, 1);
    });
    await t.test("claiming merges with an existing account best instead of overwriting it", async () => {
      profile = { id: "test-account", email: "test@example.invalid", firstName: null, lastName: null, imageUrl: null, role: "student", createdAt: new Date(), updatedAt: new Date() };
      await fixture.sql.query(`insert into ${fixture.quoted}.profiles(id,email) values($1,$2)`, [profile.id, profile.email]);
      account = await server.identity();
      const existing = await complete(account, await server.start(account, "culture"));
      assert.equal(existing.result.xp, 100);
      const words = await complete(guest, await server.start(guest, "words"));
      assert.equal(words.result.score, 6);
      user = { createdAt: Date.now() };
      await Promise.all([server.claim(account), server.claim(account)]);
      const state = await server.stateFor(account);
      assert.equal(state.passport.xp, 200);
      assert.equal(state.passport.completions, 3);
      assert.equal(state.passport.activities[0].best, 6);
      assert.equal(state.active.length, 0);
      assert.equal((await server.stateFor(guest)).passport.completions, 0);
      const [signups] = await fixture.sql.query(`select count(*)::int as count from ${fixture.quoted}.discover_events where name='signup_completed'`);
      assert.equal(signups.count, 1);
    });
    await t.test("another account on the same browser cannot claim linked progress", async () => {
      profile = { ...profile, id: "second-account", email: "second@example.invalid" };
      await fixture.sql.query(`insert into ${fixture.quoted}.profiles(id,email) values($1,$2)`, [profile.id, profile.email]);
      const second = await server.identity();
      await server.claim(second);
      assert.equal((await server.stateFor(second)).passport.xp, 0);
      assert.equal((await server.stateFor(account)).passport.xp, 200);
      profile = null;
      assert.equal((await server.stateFor(await server.identity())).passport.xp, 0);
    });
    await t.test("shared database rate limits survive identity objects and concurrent calls", async () => {
      const outcomes = await Promise.allSettled(Array.from({ length: 6 }, () => server.limit("test-atomic-limit", 3, 600)));
      assert.equal(outcomes.filter((result) => result.status === "fulfilled").length, 3);
      const rejected = outcomes.filter((result) => result.status === "rejected");
      assert.equal(rejected.length, 3);
      assert.ok(rejected.every((result) => result.reason.status === 429 && result.reason.retryAfter > 0));
    });
    await t.test("real application actions validate documents and handle parallel starts/submissions once", async () => {
      for (const table of ["scholarships", "applications", "application_documents", "application_events"]) {
        // LIKE copies column definitions/defaults/unique indexes, never applicant data.
        await fixture.sql.query(`create table ${fixture.quoted}."${table}" (like public."${table}" including defaults including constraints including indexes)`);
      }
      const conversions = [];
      const actionLoad = loader({
        mocks: {
          "@/lib/db": { db: drizzle(fixture.sql) },
          "@/lib/auth": { assertRole: async () => account.profile },
          "next/cache": { revalidatePath: () => {} },
          "next/navigation": { redirect: (path) => { const error = new Error("Test redirect"); error.destination = path; throw error; } },
          "@vercel/blob": { head: async () => { throw new Error("No Blob uploads in this test"); } },
          "@/lib/discover/server": { applicationConversion: async (_profile, name, id) => conversions.push({ name, id }) },
          "@/lib/applications": {
            isUuid: (value) => /^[\da-f-]{36}$/i.test(value),
            logEvent: async (id, actor, type, message) => fixture.sql.query(`insert into ${fixture.quoted}.application_events(application_id,actor_id,type,message) values($1,$2,$3,$4)`, [id, actor, type, message]),
          },
        },
        transforms: { [resolve(root, "src/db/schema.ts")]: (source) => source.replaceAll("pgTable(", `pgSchema("${fixture.schema}").table(`) },
      });
      const actions = actionLoad("@/app/dashboard/applications/actions");
      const [scholarship] = await fixture.sql.query(`insert into ${fixture.quoted}.scholarships(slug,title,provider,level,funding_type,summary,status,required_documents) values('test-only','Test-only scholarship','Test fixture','undergraduate','full','Isolated test record','published',ARRAY['Transcript']) returning id`);
      const starts = await Promise.allSettled([actions.startApplication(scholarship.id), actions.startApplication(scholarship.id)]);
      assert.ok(starts.every((result) => result.status === "rejected" && result.reason.destination?.startsWith("/dashboard/applications/")));
      assert.equal(starts[0].reason.destination, starts[1].reason.destination);
      const [application] = await fixture.sql.query(`select * from ${fixture.quoted}.applications where scholarship_id=$1`, [scholarship.id]);
      assert.equal(conversions.filter((event) => event.name === "application_started").length, 1);
      const blocked = await actions.submitApplication(application.id);
      assert.match(blocked.error, /Every document must be verified/);
      await fixture.sql.query(`insert into ${fixture.quoted}.application_documents(application_id,requirement,kind,blob_pathname,file_name,content_type,size_bytes,status) values($1,'Transcript','document','test-only/transcript.pdf','transcript.pdf','application/pdf',100,'verified')`, [application.id]);
      const submissions = await Promise.all([actions.submitApplication(application.id), actions.submitApplication(application.id)]);
      assert.equal(submissions.filter((result) => !result.error).length, 1);
      assert.equal(submissions.filter((result) => result.error).length, 1);
      assert.equal(conversions.filter((event) => event.name === "application_submitted").length, 1);
      const [saved] = await fixture.sql.query(`select status, submitted_at from ${fixture.quoted}.applications where id=$1`, [application.id]);
      assert.equal(saved.status, "submitted");
      assert.ok(saved.submitted_at);
      const [timeline] = await fixture.sql.query(`select count(*)::int as count from ${fixture.quoted}.application_events where application_id=$1 and type='submitted'`, [application.id]);
      assert.equal(timeline.count, 1);
    });
    await t.test("GET is private/no-store and account deletion cascades through discovery data", async () => {
      const response = await route.GET();
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), "private, no-store");
      await fixture.sql.query(`delete from ${fixture.quoted}.profiles where id=$1`, ["test-account"]);
      const [remaining] = await fixture.sql.query(`select count(*)::int as count from ${fixture.quoted}.discover_attempts where profile_id=$1`, ["test-account"]);
      assert.equal(remaining.count, 0);
    });
  } finally {
    if (previousSchema === undefined) delete process.env.MORESOO_DISCOVER_SCHEMA; else process.env.MORESOO_DISCOVER_SCHEMA = previousSchema;
    await fixture.cleanup();
  }
});
