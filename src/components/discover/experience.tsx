"use client";

import Image from "next/image";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useRef, useState } from "react";
import { Award, BookOpen, Check, CheckCircle2, Clock3, Compass, GraduationCap, Landmark, LoaderCircle, RotateCcw, Stamp, X } from "lucide-react";
import { ACTIVITIES, PHRASES, QUESTION_COUNT, SOURCES, type ActivityId } from "@/lib/discover/content";
import { rememberDiscoverReturn, type DiscoverDestination } from "@/lib/discover/navigation";
import { type AttemptView, type DiscoverState } from "@/lib/discover/rules";
import { cn } from "@/lib/utils";
import { Passport } from "./passport";

async function request<T>(body?: Record<string, unknown>): Promise<T> {
  const response = await fetch("/api/discover", { method: body ? "POST" : "GET", credentials: "same-origin", cache: "no-store", headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "We could not load your passport. Please try again.");
  return result;
}

export function DiscoverExperience() {
  const { isLoaded, isSignedIn } = useAuth();
  const [state, setState] = useState<DiscoverState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"activities" | "learn" | "play" | "result">("activities");
  const [phrase, setPhrase] = useState(0);
  const [attempt, setAttempt] = useState<AttemptView | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [feedback, setFeedback] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const feedbackHeading = useRef<HTMLHeadingElement>(null);
  const interaction = useRef(false);
  const track = useCallback((name: string, activityId?: ActivityId) => {
    void fetch("/api/discover", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "event", name, activityId }), keepalive: true }).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setState(await request<DiscoverState>({ action: "sync" }));
      if (mode === "play" && attempt) {
        const result = await request<{ attempt: AttemptView }>({ action: "resume", attemptId: attempt.id });
        setAttempt(result.attempt); setFeedback(!!result.attempt.feedback); setSelected(null);
        if (result.attempt.result) setMode("result");
      }
    }
    catch (error) { setError(error instanceof Error ? error.message : "Your passport could not be loaded. Please try again."); }
    finally { setLoading(false); }
  }, [mode, attempt]);

  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;
    void request<DiscoverState>({ action: "sync" }).then((result) => {
      if (!cancelled) { setState(result); setError(""); track("experience_viewed"); }
    }).catch((error: unknown) => {
      if (!cancelled) setError(error instanceof Error ? error.message : "Your passport could not be loaded. Please try again.");
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [isLoaded, isSignedIn, track]);

  useEffect(() => {
    if (interaction.current) (feedback ? feedbackHeading.current : heading.current)?.focus();
  }, [mode, attempt?.answered, feedback, phrase]);

  useEffect(() => {
    const section = document.getElementById("passport");
    if (!section) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { track("passport_viewed"); observer.disconnect(); } }, { threshold: 0.2 });
    observer.observe(section);
    return () => observer.disconnect();
  }, [track]);

  async function begin(activityId: ActivityId) {
    setBusy(true); setError(""); interaction.current = true;
    try {
      const result = await request<{ attempt: AttemptView }>({ action: "start", activityId });
      setAttempt(result.attempt); setSelected(null); setFeedback(!!result.attempt.feedback); setMode("play");
    } catch (error) { setError(error instanceof Error ? error.message : "The challenge could not be started. Please try again."); }
    finally { setBusy(false); }
  }

  async function submit() {
    if (!attempt?.question || selected === null || busy) return;
    setBusy(true); setError("");
    try {
      const result = await request<{ attempt: AttemptView }>({ action: "answer", attemptId: attempt.id, index: attempt.question.index, choiceId: selected });
      setAttempt(result.attempt); setFeedback(true);
      if (result.attempt.result) {
        void request<DiscoverState>().then(setState).catch(() => setError("Your challenge is saved. The passport summary could not refresh; use Refresh passport below."));
      }
    } catch (error) { setError(error instanceof Error ? error.message : "Your answer could not be saved. Please try again."); }
    finally { setBusy(false); }
  }

  function next() {
    setFeedback(false); setSelected(null);
    if (attempt?.result) setMode("result");
  }

  function authIntent(destination: DiscoverDestination, type: "signup_started" | "signin_started") {
    rememberDiscoverReturn(destination);
    track(type, attempt?.activityId);
    if (destination === "/dashboard/scholarships") track("application_intent", attempt?.activityId);
  }

  const signedIn = state?.signedIn ?? !!isSignedIn;
  const scholarshipHref = signedIn ? "/dashboard/scholarships" : "/sign-up";
  const activeActivity = ACTIVITIES.find((activity) => activity.id === attempt?.activityId);
  const completed = state?.passport.activities.filter((activity) => activity.completions).length ?? 0;

  return (
    <div className="discover-experience min-h-screen bg-white text-[#0f1b2d]">
      <a href="#experiences" className="sr-only z-50 rounded-xl bg-white p-4 font-semibold focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to experiences</a>
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/95 backdrop-blur-lg">
        <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link href="/" aria-label="MoreSo Tech home" className="shrink-0"><Image src="/moresotech-logo.png" alt="MoreSo Tech" width={865} height={288} className="h-9 w-auto sm:h-10" /></Link>
          <nav aria-label="Discover Korea" className="flex flex-wrap items-center justify-end gap-1 sm:gap-3"><a href="#experiences" className="hidden rounded-full px-3 py-3 text-sm font-semibold text-slate-600 hover:text-brand-blue sm:inline-flex">Experiences</a><a href="#passport" className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold text-brand-blue"><Stamp aria-hidden className="size-4" /><span>My passport</span></a><Link href={signedIn ? "/" : "/sign-up"} onClick={() => { if (!signedIn) authIntent("/discover-korea#passport", "signup_started"); }} className="hidden min-h-11 items-center rounded-full bg-[#0f1b2d] px-5 py-2 text-sm font-bold text-white hover:bg-brand-blue md:inline-flex">{signedIn ? "My account" : "Create account"}</Link></nav>
        </div>
      </header>
      <main>
        <section className="relative overflow-hidden bg-[#f7f3ec]">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.2fr_0.8fr] lg:gap-16 lg:px-8">
            <div className="relative z-10">
              <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.16em] text-brand-blue"><Compass aria-hidden className="size-4" /> Discover Korea · With MoreSo Tech</p>
              <h1 className="mt-5 max-w-2xl font-heading text-[2.65rem] font-extrabold leading-[1.03] tracking-[-0.04em] sm:text-6xl lg:text-7xl">A new culture.<br />A few first words.<br /><span className="text-[#a64b08]">Your next chapter.</span></h1>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate-600">Big journeys start with small discoveries. Get to know Korea through two short challenges, and collect a little confidence along the way.</p>
              <a href="#experiences" className="discover-primary mt-7"><Compass aria-hidden className="size-5" /> Find your first experience</a>
              <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600"><span className="inline-flex items-center gap-1.5"><Check aria-hidden className="size-4 text-brand-blue" /> Free to explore</span><span className="inline-flex items-center gap-1.5"><Check aria-hidden className="size-4 text-brand-blue" /> No account needed</span><span className="inline-flex items-center gap-1.5"><Check aria-hidden className="size-4 text-brand-blue" /> At your own pace</span></p>
            </div>
            <div aria-hidden className="relative mx-auto flex aspect-square w-full max-w-sm items-center justify-center">
              <div className="absolute inset-3 rounded-full border border-[#0f1b2d]/10" /><div className="absolute inset-10 rounded-full border border-dashed border-[#0f1b2d]/15" />
              <div className="relative flex h-[82%] w-[72%] -rotate-6 flex-col items-center justify-center rounded-[24px] bg-[#0f1b2d] px-5 text-white shadow-[18px_24px_0_0_rgba(11,92,156,0.08)]">
                <span className="text-sm font-bold uppercase tracking-[0.22em] text-slate-300">MoreSo Tech</span><span lang="ko" className="mt-6 text-[4.5rem] font-bold leading-none text-brand-orange">한국</span><span className="mt-3 font-heading text-2xl font-bold tracking-tight">Korea awaits.</span><span className="mt-6 border-t border-white/20 pt-4 text-sm uppercase tracking-[0.2em]">A passport for curiosity</span>
              </div>
              <div className="absolute bottom-3 right-0 flex size-28 rotate-12 flex-col items-center justify-center rounded-full border-[3px] border-double border-[#a64b08] bg-[#f7f3ec] text-[#a64b08]"><Stamp className="size-6" /><span className="mt-1 text-sm font-bold">Let’s begin</span><span className="text-[0.65rem] uppercase tracking-wider">Harare · Seoul</span></div>
            </div>
          </div>
        </section>

        <section id="experiences" aria-labelledby="experience-title" className="scroll-mt-24 py-14 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-5"><div><p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-blue">A little discovery, a little possibility</p><h2 id="experience-title" className="mt-3 font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">Where will you begin?</h2></div><a href="#passport" className="flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-blue"><Stamp aria-hidden className="size-5" />{loading ? "Loading your passport…" : `${completed} of 2 stamps collected`}</a></div>
            {error && <div role="alert" className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-base leading-relaxed text-amber-950"><p>{error}</p><button type="button" onClick={() => void load()} disabled={loading} className="mt-3 min-h-11 rounded-full border border-amber-700 px-4 py-2 text-sm font-bold disabled:opacity-50">{loading ? "Refreshing…" : "Refresh passport"}</button></div>}

            {mode === "activities" && <div className="mt-8 grid gap-6 md:grid-cols-2">{ACTIVITIES.map((activity) => {
              const progress = state?.passport.activities.find((item) => item.id === activity.id);
              const pending = state?.active.some((item) => item.activityId === activity.id);
              const Icon = activity.id === "culture" ? Landmark : BookOpen;
              return <article key={activity.id} className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200 transition-shadow duration-200 hover:shadow-[0_14px_40px_-25px_rgba(15,27,45,0.35)] motion-reduce:transition-none"><div className={cn("relative flex min-h-44 items-center justify-between overflow-hidden px-7 py-8 sm:px-8", activity.id === "culture" ? "bg-[#0f1b2d] text-white" : "bg-brand-blue text-white")}><div className="relative z-10"><span className="text-sm font-semibold text-white/80">{activity.tag}</span><p lang="ko" className="mt-3 text-6xl font-bold leading-none">{activity.korean}</p></div><Icon aria-hidden className="relative z-10 size-16 text-white/50" strokeWidth={1} /><div aria-hidden className="absolute -right-8 -top-12 size-56 rounded-full border-[24px] border-white/5" />{!!progress?.completions && <span className="absolute bottom-3 right-4 flex items-center gap-1 rounded-full bg-white px-3 py-1 text-sm font-semibold text-[#0f1b2d]"><CheckCircle2 aria-hidden className="size-4" /> Stamp collected</span>}</div><div className="flex flex-1 flex-col p-6 sm:p-8"><p className="text-sm font-semibold text-brand-blue">{activity.label}</p><h3 className="mt-2 text-2xl font-bold tracking-tight">{activity.title}</h3><p className="mt-3 text-base leading-relaxed text-slate-600">{activity.description}</p><div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-500"><span className="inline-flex items-center gap-1.5"><Clock3 aria-hidden className="size-4" />{activity.duration}</span><span className="inline-flex items-center gap-1.5"><Award aria-hidden className="size-4" />Up to 100 XP</span></div><div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5"><button type="button" disabled={busy || loading} onClick={() => { interaction.current = true; setError(""); if (activity.id === "words" && !pending) { setPhrase(0); setMode("learn"); } else void begin(activity.id); }} className="discover-primary">{busy ? <LoaderCircle aria-hidden className="size-4 animate-spin motion-reduce:animate-none" /> : <Icon aria-hidden className="size-4" />}{pending ? "Continue challenge" : progress?.completions ? "Explore again" : activity.id === "words" ? "Learn the words" : "Try the challenge"}</button><span className="text-sm text-slate-500">{progress?.best !== null && progress?.best !== undefined ? `Personal best: ${progress.best}/${QUESTION_COUNT}` : `${QUESTION_COUNT} questions · no timer`}</span></div></div></article>;
            })}</div>}

            {mode === "learn" && <div className="mt-8 rounded-3xl border border-slate-200 p-5 sm:p-8"><div className="flex items-center justify-between gap-4"><p className="text-sm font-semibold text-brand-blue">First words · {phrase + 1} of {PHRASES.length}</p><button type="button" onClick={() => setMode("activities")} className="discover-close" aria-label="Back to experiences"><X aria-hidden className="size-5" /></button></div><div className="mx-auto max-w-2xl py-8 text-center sm:py-12"><p className="text-sm font-bold uppercase tracking-widest text-slate-500">A small phrase, a good beginning</p><h3 ref={heading} tabIndex={-1} lang="ko" className="mt-7 break-keep text-4xl font-bold leading-snug sm:text-6xl">{PHRASES[phrase].hangul}</h3><p className="mt-4 text-lg font-medium text-brand-blue">{PHRASES[phrase].pronunciation}</p><p className="mt-5 text-2xl font-bold">{PHRASES[phrase].meaning}</p><p className="mx-auto mt-3 max-w-md text-base leading-relaxed text-slate-600">{PHRASES[phrase].note}</p><p className="mt-5 text-sm text-slate-500">The pronunciation guide is a starting point, rather than an exact sound recording.</p></div><div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5"><button type="button" disabled={phrase === 0} onClick={() => setPhrase((value) => value - 1)} className="discover-secondary">Previous phrase</button>{phrase < PHRASES.length - 1 ? <button type="button" onClick={() => setPhrase((value) => value + 1)} className="discover-primary">Next phrase</button> : <button type="button" disabled={busy} onClick={() => void begin("words")} className="discover-primary">{busy ? "Starting…" : "Try the words challenge"}</button>}</div><p className="mt-5 text-sm text-slate-500">Learning reference: <a href={SOURCES.phrases.url} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-blue underline underline-offset-4">National Institute of Korean Language (PDF)</a></p></div>}

            {mode === "play" && attempt && <div className="mt-8 overflow-hidden rounded-3xl border border-slate-200"><div className="flex items-center justify-between gap-3 bg-[#0f1b2d] px-5 py-4 text-white sm:px-8"><p className="text-sm font-semibold">{activeActivity?.title}</p><button type="button" onClick={() => { setMode("activities"); void request<DiscoverState>().then(setState).catch(() => {}); }} className="discover-close text-white hover:bg-white/10" aria-label="Save and return to experiences"><X aria-hidden className="size-5" /></button></div><div className="p-5 sm:p-8"><div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500"><p>Question {(feedback ? attempt.feedback?.index ?? 0 : attempt.question?.index ?? 0) + 1} of {attempt.total}</p><span>{feedback ? "A little more discovered" : attempt.question?.difficulty}</span></div><div role="progressbar" aria-label="Challenge progress" aria-valuenow={attempt.answered} aria-valuemin={0} aria-valuemax={attempt.total} className="mt-3 flex gap-1.5">{Array.from({ length: attempt.total }, (_, index) => <span key={index} className={cn("h-1.5 flex-1 rounded-full", index < attempt.answered ? "bg-brand-blue" : "bg-slate-200")} />)}</div>
              {feedback && attempt.feedback ? <div className="py-7 sm:py-10"><div className={cn("rounded-2xl border p-5 sm:p-7", attempt.feedback.correct ? "border-emerald-200 bg-emerald-50" : "border-blue-200 bg-blue-50")}><p id="answer-outcome" className="flex items-center gap-2 text-sm font-bold text-brand-blue">{attempt.feedback.correct ? <CheckCircle2 aria-hidden className="size-5 text-emerald-700" /> : <BookOpen aria-hidden className="size-5" />}{attempt.feedback.correct ? "That’s right · 10 XP in this result" : "A new thing learned"}</p><h3 ref={feedbackHeading} tabIndex={-1} aria-describedby="answer-outcome answer-explanation" lang={/[가-힣]/.test(attempt.feedback.correctText) ? "ko" : undefined} className="mt-4 text-2xl font-bold leading-snug">{attempt.feedback.correctText}</h3><p id="answer-explanation" className="mt-3 text-base leading-relaxed text-slate-700">{attempt.feedback.explanation}</p><a href={attempt.feedback.source.url} target="_blank" rel="noopener noreferrer" className="mt-5 inline-block text-sm font-semibold text-brand-blue underline underline-offset-4">{attempt.feedback.source.title}</a></div><button type="button" onClick={next} className="discover-primary mt-6">{attempt.result ? "See my results" : "Next question"}</button></div> : attempt.question && <form onSubmit={(event) => { event.preventDefault(); void submit(); }} className="py-7 sm:py-10"><h3 ref={heading} tabIndex={-1} id="question-title" className="max-w-3xl text-2xl font-bold leading-snug sm:text-3xl">{attempt.question.prompt}</h3>{attempt.question.hangul && <p lang="ko" className="mt-5 text-4xl font-bold text-brand-blue">{attempt.question.hangul}</p>}<fieldset disabled={busy} aria-labelledby="question-title" className="mt-7 grid gap-3 sm:grid-cols-2"><legend className="sr-only">Choose one answer</legend>{attempt.question.options.map((option) => <label key={option.id} className={cn("relative flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-blue motion-reduce:transition-none", selected === option.id ? "border-brand-blue bg-brand-blue/5" : "border-slate-200 hover:border-brand-blue/50 hover:bg-slate-50", busy && "cursor-wait opacity-70")}><input type="radio" name="answer" value={option.id} checked={selected === option.id} onChange={() => setSelected(option.id)} className="size-5 shrink-0 accent-[#0b5c9c]" /><span lang={option.korean ? "ko" : undefined} className={cn("font-semibold leading-relaxed", option.korean ? "text-xl" : "text-base")}>{option.text}</span></label>)}</fieldset><div className="mt-7 flex flex-wrap items-center gap-4"><button type="submit" disabled={selected === null || busy} className="discover-primary">{busy && <LoaderCircle aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />}{busy ? "Checking your answer…" : "Check my answer"}</button><p className="text-sm text-slate-500">No rush. Every answer is a chance to learn.</p></div><p role="status" className="sr-only">{busy ? "Saving and checking your answer" : ""}</p></form>}
            </div></div>}

            {mode === "result" && attempt?.result && <div className="mt-8 grid overflow-hidden rounded-3xl border border-slate-200 md:grid-cols-[0.8fr_1.2fr]"><div className="flex flex-col items-center justify-center bg-[#0f1b2d] px-6 py-10 text-center text-white"><div className="flex size-32 -rotate-6 flex-col items-center justify-center rounded-full border-[3px] border-double border-brand-orange text-brand-orange"><Stamp aria-hidden className="size-8" /><span lang="ko" className="mt-1 text-2xl font-bold">{activeActivity?.korean}</span><span className="mt-1 text-xs font-bold uppercase tracking-widest">Collected</span></div><p className="mt-6 text-lg font-bold">{activeActivity?.stamp}</p><p className="mt-3 font-heading text-5xl font-extrabold text-brand-orange">{attempt.result.xp}<span className="ml-2 text-lg">XP</span></p><p className="mt-3 text-sm text-slate-300">{attempt.result.score} of {attempt.total} correct</p></div><div className="p-6 sm:p-10"><p className="text-sm font-bold uppercase tracking-widest text-brand-blue">Challenge complete</p><h3 ref={heading} tabIndex={-1} className="mt-4 text-3xl font-extrabold leading-tight">{attempt.result.score === attempt.total ? "A perfect little beginning." : "One step closer to Korea."}</h3><p className="mt-4 text-base leading-relaxed text-slate-600">{attempt.result.score === attempt.total ? "You got all six. Your perfect-score achievement is ready in your passport." : "You have collected a stamp and learned something new. Replay whenever you like to improve your personal best."}</p><p className="mt-3 text-sm leading-relaxed text-slate-500">This result is worth {attempt.result.xp} XP. Your passport keeps your best result for each activity; replaying does not add duplicate points.</p><a href="#passport" onClick={() => track("passport_viewed")} className="discover-secondary mt-6"><Stamp aria-hidden className="size-4" /> View my passport</a><div className="mt-7 border-t border-slate-200 pt-6"><p className="text-lg font-bold">Enjoyed exploring Korea?</p><p className="mt-2 text-base leading-relaxed text-slate-600">Take the next step with MoreSo Tech. Find open scholarships and see what you need to apply.</p><Link href={scholarshipHref} onClick={() => { if (!signedIn) authIntent("/dashboard/scholarships", "signup_started"); else track("application_intent", attempt.activityId); }} className="discover-primary mt-4"><GraduationCap aria-hidden className="size-5" />{signedIn ? "Explore scholarships" : "Start my scholarship journey"}</Link></div><button type="button" onClick={() => { setMode("activities"); setError(""); }} className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full px-1 text-sm font-semibold text-brand-blue"><RotateCcw aria-hidden className="size-4" /> Back to experiences</button></div></div>}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-6 text-sm text-slate-500"><p>10 XP per correct answer · 20 XP for finishing · 20 XP for a perfect score</p><p>Two activities. Up to 200 XP.</p></div>
          </div>
        </section>

        <Passport passport={state?.passport ?? null} signedIn={signedIn} saving={loading}>{signedIn ? <div className="rounded-2xl bg-brand-blue/5 p-5"><p className="text-base font-bold">Curiosity is a good start.</p><p className="mt-2 text-sm leading-relaxed text-slate-600">Find scholarships, check the requirements and prepare your next step.</p><Link href="/dashboard/scholarships" onClick={() => track("application_intent", attempt?.activityId)} className="discover-primary mt-4"><GraduationCap aria-hidden className="size-4" /> Explore scholarships</Link></div> : <div className="rounded-2xl bg-[#f7f3ec] p-5"><p className="text-base font-bold">Keep your discoveries with you.</p><p className="mt-2 text-sm leading-relaxed text-slate-600">Create a free account to keep this passport across devices and explore scholarship opportunities. Your existing account progress will be kept.</p><Link href="/sign-up" onClick={() => authIntent("/discover-korea#passport", "signup_started")} className="discover-primary mt-4">Create account &amp; keep my passport</Link><p className="mt-3 text-sm text-slate-600">Already have an account? <Link href="/sign-in" onClick={() => authIntent("/discover-korea#passport", "signin_started")} className="inline-block rounded px-1 py-2 font-bold text-brand-blue underline underline-offset-4">Sign in to keep it</Link></p></div>}</Passport>
      </main>
      <footer className="border-t border-slate-200 px-4 py-8 sm:px-6"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 text-sm text-slate-500"><p>© {new Date().getFullYear()} MoreSo Tech · From Harare to Seoul.</p><Link href="/" className="min-h-11 rounded-full py-3 font-semibold text-brand-blue">Back to MoreSo Tech</Link></div></footer>
    </div>
  );
}
