import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { currentUser } from "@clerk/nextjs/server";
import { and, desc, eq, gte, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getProfile } from "@/lib/auth";
import { discoverAttempts, discoverEvents, discoverRateLimits, type Profile } from "@/db/schema";
import { CONTENT_VERSION, QUESTION_COUNT, type ActivityId } from "./content";
import { attemptView, canonicalChoice, gradeAnswers, questionsFor } from "./questions";
import { passportFromActivityStats, isActivityId, validAnswerPosition, type DiscoverState } from "./rules";

const COOKIE = "moresoo_discover";
const MONTH = 30 * 24 * 60 * 60;
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
export class DiscoverError extends Error {
  constructor(message: string, public status = 400, public retryAfter?: number) { super(message); }
}
export type Identity = { visitorKey: string; ownerKey: string; profile: Profile | null };

export async function identity(): Promise<Identity> {
  const jar = await cookies();
  let visitor = jar.get(COOKIE)?.value;
  if (!visitor || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(visitor)) {
    visitor = randomUUID();
    jar.set(COOKIE, visitor, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: MONTH });
  }
  const visitorKey = hash(`guest:${visitor}`);
  const profile = await getProfile();
  return { visitorKey, ownerKey: profile ? hash(`account:${profile.id}`) : visitorKey, profile };
}

/** An atomic, shared limiter, rather than an in-memory counter on one Vercel instance. */
export async function limit(key: string, max: number, seconds: number) {
  const expired = sql`${discoverRateLimits.windowStartedAt} <= now() - ${seconds} * interval '1 second'`;
  const [bucket] = await db.insert(discoverRateLimits).values({ key }).onConflictDoUpdate({
    target: discoverRateLimits.key,
    set: {
      requests: sql`case when ${expired} then 1 else least(${discoverRateLimits.requests} + 1, ${max + 1}) end`,
      windowStartedAt: sql`case when ${expired} then now() else ${discoverRateLimits.windowStartedAt} end`,
    },
  }).returning();
  if (bucket.requests > max) throw new DiscoverError("A few too many requests. Please take a short break and try again.", 429, Math.max(1, seconds - Math.floor((Date.now() - bucket.windowStartedAt.getTime()) / 1000)));
}

export async function rateRequest(who: Identity) {
  await limit(`requests:${who.ownerKey}`, 120, 600);
  // Vercel sets the forwarding chain. Do not trust arbitrary local proxy headers.
  if (process.env.VERCEL === "1") {
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim().slice(0, 100);
    if (ip) await limit(`network:${hash(ip)}`, 1200, 600);
  }
}

export async function event(who: Identity, name: string, activityId?: ActivityId, dedupeKey?: string) {
  try {
    await db.insert(discoverEvents).values({ name, visitorKey: who.visitorKey, profileId: who.profile?.id, activityId, dedupeKey }).onConflictDoNothing();
  } catch {
    // Measurement must never turn a confirmed application/score into a displayed failure.
    console.error("Discover Korea event could not be recorded");
  }
}

export async function passportFor(who: Identity) {
  const rows = await db.select({ activityId: discoverAttempts.activityId, best: sql<number>`max(${discoverAttempts.score})::int`, completions: sql<number>`count(*)::int` }).from(discoverAttempts)
    .where(and(eq(discoverAttempts.ownerKey, who.ownerKey), isNotNull(discoverAttempts.completedAt))).groupBy(discoverAttempts.activityId);
  return passportFromActivityStats(rows);
}

export async function stateFor(who: Identity): Promise<DiscoverState> {
  const [passport, pending] = await Promise.all([
    passportFor(who),
    db.select().from(discoverAttempts).where(and(eq(discoverAttempts.ownerKey, who.ownerKey), isNull(discoverAttempts.completedAt), eq(discoverAttempts.version, CONTENT_VERSION), gte(discoverAttempts.startedAt, new Date(Date.now() - 86400000)))).orderBy(desc(discoverAttempts.startedAt)).limit(20),
  ]);
  const latest = [...new Map(pending.filter((row) => isActivityId(row.activityId)).reverse().map((row) => [row.activityId, row])).values()];
  return { passport, active: latest.map(attemptView), signedIn: !!who.profile, accountLinked: !!who.profile };
}

/** Claims only this browser's unclaimed attempts; existing account attempts are never replaced. */
export async function claim(who: Identity) {
  if (!who.profile) return;
  const imported = await db.update(discoverAttempts).set({ ownerKey: who.ownerKey, profileId: who.profile.id })
    .where(and(eq(discoverAttempts.ownerKey, who.visitorKey), isNull(discoverAttempts.profileId), gte(discoverAttempts.startedAt, new Date(Date.now() - MONTH * 1000)))).returning({ startedAt: discoverAttempts.startedAt });
  await db.update(discoverEvents).set({ profileId: who.profile.id }).where(and(eq(discoverEvents.visitorKey, who.visitorKey), isNull(discoverEvents.profileId)));
  const [signupIntent] = await db.select({ createdAt: discoverEvents.createdAt }).from(discoverEvents).where(and(eq(discoverEvents.visitorKey, who.visitorKey), eq(discoverEvents.name, "signup_started"), gte(discoverEvents.createdAt, new Date(Date.now() - MONTH * 1000)))).orderBy(desc(discoverEvents.createdAt)).limit(1);
  if (imported.length || signupIntent) {
    const user = await currentUser();
    const startTime = signupIntent?.createdAt.getTime() ?? Math.min(...imported.map((row) => row.startedAt.getTime()));
    if (user && user.createdAt >= startTime && user.createdAt <= Date.now()) await event(who, "signup_completed", undefined, `signup:${who.profile.id}`);
  }
}

export async function start(who: Identity, activityId: ActivityId) {
  const [existing] = await db.select().from(discoverAttempts).where(and(eq(discoverAttempts.ownerKey, who.ownerKey), eq(discoverAttempts.activityId, activityId), eq(discoverAttempts.version, CONTENT_VERSION), isNull(discoverAttempts.completedAt), gte(discoverAttempts.startedAt, new Date(Date.now() - 86400000)))).orderBy(desc(discoverAttempts.startedAt)).limit(1);
  if (existing) return attemptView(existing);
  await limit(`starts:${who.ownerKey}`, 12, 3600);
  const [row] = await db.insert(discoverAttempts).values({ ownerKey: who.ownerKey, profileId: who.profile?.id, activityId, version: CONTENT_VERSION }).returning();
  await event(who, "activity_started", activityId, `start:${row.id}`);
  return attemptView(row);
}

async function ownAttempt(who: Identity, id: string) {
  const [row] = await db.select().from(discoverAttempts).where(and(eq(discoverAttempts.id, id), eq(discoverAttempts.ownerKey, who.ownerKey))).limit(1);
  if (!row || !isActivityId(row.activityId)) throw new DiscoverError("This challenge is not available in your passport.", 404);
  if (row.version !== CONTENT_VERSION) throw new DiscoverError("This challenge has been updated. Please start a new one.", 409);
  return row;
}

export async function resume(who: Identity, id: string) {
  return attemptView(await ownAttempt(who, id));
}

export async function answer(who: Identity, id: string, index: number, choiceId: string) {
  const row = await ownAttempt(who, id);
  const activityId = row.activityId as ActivityId;
  const canonical = canonicalChoice(activityId, id, index, choiceId);
  if (row.answers[index] !== undefined) {
    if (row.answers[index] === canonical) return attemptView(row);
    throw new DiscoverError("That answer has already been saved. Refresh to continue your challenge.", 409);
  }
  if (Date.now() - row.startedAt.getTime() > 86400000) throw new DiscoverError("This challenge has expired. Start a new one whenever you are ready.", 410);
  if (!validAnswerPosition(row.version, row.answers.length, index) || !questionsFor(activityId)[index]?.options[Number(choiceId)]) throw new DiscoverError("Please answer the current question.", 409);
  const answers = [...row.answers, canonical!];
  const completed = answers.length === QUESTION_COUNT;
  const before = completed ? await passportFor(who) : null;
  const [saved] = await db.update(discoverAttempts).set({ answers, score: gradeAnswers(activityId, answers), completedAt: completed ? new Date() : null })
    .where(and(eq(discoverAttempts.id, id), eq(discoverAttempts.ownerKey, who.ownerKey), sql`${discoverAttempts.answers} = ${JSON.stringify(row.answers)}::jsonb`)).returning();
  if (!saved) {
    const current = await ownAttempt(who, id);
    if (current.answers[index] === canonical) return attemptView(current);
    throw new DiscoverError("An answer was already saved in another tab. Refresh to continue.", 409);
  }
  await event(who, "quiz_answered", activityId, `answer:${id}:${index}`);
  if (completed) {
    await event(who, "activity_completed", activityId, `complete:${id}`);
    const after = await passportFor(who);
    for (const achievement of after.achievements.filter((item) => !before!.achievements.includes(item))) await event(who, "achievement_unlocked", activityId, `achievement:${who.ownerKey}:${achievement}`);
  }
  return attemptView(saved);
}

/** Called only after a real application database write has succeeded. */
export async function applicationConversion(profile: Profile, name: "application_started" | "application_submitted", applicationId: string) {
  try {
    const visitor = (await cookies()).get(COOKIE)?.value;
    if (!visitor) return;
    const visitorKey = hash(`guest:${visitor}`);
    const [source] = await db.select({ activityId: discoverAttempts.activityId }).from(discoverAttempts).where(and(eq(discoverAttempts.profileId, profile.id), isNotNull(discoverAttempts.completedAt))).orderBy(desc(discoverAttempts.completedAt)).limit(1);
    if (!source || !isActivityId(source.activityId)) return;
    await event({ visitorKey, ownerKey: hash(`account:${profile.id}`), profile }, name, source.activityId, `${name}:${applicationId}`);
  } catch { console.error("Discover Korea application event could not be recorded"); }
}
