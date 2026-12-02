import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { answer, claim, DiscoverError, event, identity, rateRequest, resume, start, stateFor } from "@/lib/discover/server";

export const runtime = "nodejs";
const activity = z.enum(["culture", "words"]);
const payload = z.discriminatedUnion("action", [
  z.object({ action: z.literal("sync") }).strict(),
  z.object({ action: z.literal("start"), activityId: activity }).strict(),
  z.object({ action: z.literal("resume"), attemptId: z.uuid() }).strict(),
  z.object({ action: z.literal("answer"), attemptId: z.uuid(), index: z.number().int().min(0).max(5), choiceId: z.enum(["0", "1", "2", "3"]) }).strict(),
  z.object({ action: z.literal("event"), name: z.enum(["experience_viewed", "passport_viewed", "signup_started", "signin_started", "application_intent"]), activityId: activity.optional() }).strict(),
]);

function json(value: unknown, status = 200, retryAfter?: number) {
  return NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store", "Vary": "Cookie", ...(retryAfter ? { "Retry-After": String(retryAfter) } : {}) } });
}

function failed(error: unknown) {
  if (error instanceof DiscoverError) return json({ error: error.message }, error.status, error.retryAfter);
  console.error("Discover Korea request failed", error instanceof Error ? error.name : "Unknown error");
  return json({ error: "Your passport is temporarily unavailable. Please try again. Your saved answers have not been replaced." }, 503);
}

export async function GET() {
  try {
    const who = await identity();
    await rateRequest(who);
    return json(await stateFor(who));
  } catch (error) { return failed(error); }
}

async function readBody(request: NextRequest) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new DiscoverError("Please send a JSON request.", 415);
  if (Number(request.headers.get("content-length")) > 4096) throw new DiscoverError("That request is too large.", 413);
  const reader = request.body?.getReader();
  if (!reader) throw new DiscoverError("A request is required.");
  let size = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 4096) { await reader.cancel(); throw new DiscoverError("That request is too large.", 413); }
    chunks.push(value);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new DiscoverError("That request could not be read."); }
}

export async function POST(request: NextRequest) {
  try {
    if (request.headers.get("origin") !== new URL(request.url).origin) throw new DiscoverError("Please continue from the MoreSo Tech website.", 403);
    const parsed = payload.safeParse(await readBody(request));
    if (!parsed.success) throw new DiscoverError("Please check that challenge request and try again.");
    const who = await identity();
    await rateRequest(who);
    const data = parsed.data;
    if (data.action === "sync") {
      await claim(who);
      return json(await stateFor(who));
    }
    if (data.action === "event") {
      // One event per type/activity/browser/UTC day; these are intentions, not confirmed outcomes.
      await event(who, data.name, data.activityId, `view:${who.visitorKey}:${data.name}:${data.activityId ?? "all"}:${new Date().toISOString().slice(0, 10)}`);
      return json({ ok: true });
    }
    if (data.action === "start") return json({ attempt: await start(who, data.activityId) });
    if (data.action === "resume") return json({ attempt: await resume(who, data.attemptId) });
    return json({ attempt: await answer(who, data.attemptId, data.index, data.choiceId) });
  } catch (error) { return failed(error); }
}
