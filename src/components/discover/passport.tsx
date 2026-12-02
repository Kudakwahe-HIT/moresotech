"use client";

import { useState } from "react";
import { Award, BookOpen, Check, Landmark, LockKeyhole, Share2, Stamp } from "lucide-react";
import { ACTIVITIES, MAX_XP } from "@/lib/discover/content";
import { ACHIEVEMENTS, type Passport as PassportData } from "@/lib/discover/rules";
import { cn } from "@/lib/utils";

export function Passport({ passport, signedIn, saving, children }: { passport: PassportData | null; signedIn: boolean; saving: boolean; children: React.ReactNode }) {
  const [shareStatus, setShareStatus] = useState("");
  const [shareFallback, setShareFallback] = useState("");
  async function share() {
    if (!passport) return;
    const text = `My Discover Korea passport: ${passport.xp} XP, ${passport.activities.filter((activity) => activity.completions).length} of 2 stamps. Explore Korean culture and first words with MoreSo Tech.`;
    const url = `${window.location.origin}/discover-korea`;
    try {
      if (navigator.share) { await navigator.share({ title: "My Discover Korea passport", text, url }); setShareStatus("Passport shared."); }
      else { await navigator.clipboard.writeText(`${text}\n${url}`); setShareStatus("Passport summary copied."); }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setShareFallback(`${text}\n${url}`);
      setShareStatus("Select and copy your passport summary below.");
    }
  }
  return (
    <section id="passport" aria-labelledby="passport-title" className="scroll-mt-28 bg-[#f7f3ec] py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div><p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-blue">Every small step counts</p><h2 id="passport-title" className="mt-3 font-heading text-3xl font-extrabold tracking-tight text-[#0f1b2d] sm:text-4xl">Your Korea passport</h2><p className="mt-3 max-w-xl text-base leading-relaxed text-slate-600">A collection of what you discover. A reminder of where you could go.</p></div>
          <button type="button" onClick={share} disabled={!passport?.completions || saving} className="discover-secondary"><Share2 aria-hidden className="size-4" /> Share my progress</button>
        </div>
        {shareStatus && <p role="status" className="mt-4 text-sm font-medium text-brand-blue">{shareStatus}</p>}
        {shareFallback && <label className="mt-3 block text-sm font-semibold text-slate-700">Passport summary<textarea readOnly value={shareFallback} onFocus={(event) => event.currentTarget.select()} className="mt-2 min-h-28 w-full rounded-xl border border-slate-300 bg-white p-3 font-normal" /></label>}
        <div className="mt-8 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="overflow-hidden rounded-3xl bg-[#0f1b2d] text-white shadow-[0_20px_50px_-35px_rgba(15,27,45,0.6)]">
            <div className="flex items-center justify-between border-b border-white/15 px-6 py-5 sm:px-8"><span className="text-sm font-bold uppercase tracking-[0.16em]">MoreSo Tech · Discover Korea</span><Stamp aria-hidden className="size-6 shrink-0 text-brand-orange" /></div>
            <div className="p-6 sm:p-8">
              <p className="text-sm text-slate-300">{saving ? "Updating your passport…" : signedIn ? "Account passport · saved across devices" : "Guest passport · this browser, for 30 days"}</p>
              <p className="mt-4 font-heading text-2xl font-bold">{passport?.level ?? "Your journey is waiting"}</p>
              <p className="mt-3 flex items-baseline gap-2"><span className="font-heading text-5xl font-extrabold tabular-nums text-brand-orange">{passport ? passport.xp : "—"}</span><span className="text-sm text-slate-300">of {MAX_XP} XP</span></p>
              <div role="progressbar" aria-label="Progress to next explorer level" aria-valuenow={passport?.levelProgress ?? 0} aria-valuemin={0} aria-valuemax={100} className="mt-5 h-2 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-brand-orange transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${passport?.levelProgress ?? 0}%` }} /></div>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">{!passport ? "Play a challenge to begin collecting stamps." : passport.nextLevelXp ? `${passport.nextLevelXp - passport.xp} XP to ${passport.nextLevel}.` : "Both activities mastered. Your curiosity can keep going."}</p>
              <div className="mt-8 grid grid-cols-2 gap-4 border-t border-white/15 pt-7">
                {ACTIVITIES.map((activity) => {
                  const earned = !!passport?.activities.find((item) => item.id === activity.id)?.completions;
                  const Icon = activity.id === "culture" ? Landmark : BookOpen;
                  return <div key={activity.id} className="text-center"><div className={cn("mx-auto flex aspect-square w-full max-w-32 flex-col items-center justify-center rounded-full border-[3px] border-double", earned ? "border-brand-orange text-brand-orange" : "border-slate-500 text-slate-400")}><Icon aria-hidden className="size-7" /><span lang="ko" className="mt-1 text-2xl font-bold">{activity.korean}</span><span className="mt-1 text-xs font-bold uppercase tracking-wider">{earned ? "Collected" : "To discover"}</span></div><p className="mt-3 text-sm font-semibold">{activity.stamp}</p><span className="sr-only">{earned ? "Stamp earned" : "Stamp not yet earned"}</span></div>;
                })}
              </div>
              <p className="mt-7 border-t border-white/15 pt-4 text-sm text-slate-300">Best scores count. Replays can improve your XP.</p>
            </div>
          </div>
          <div className="flex flex-col rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="flex items-center gap-2"><Award aria-hidden className="size-5 text-brand-blue" /><h3 className="text-xl font-bold text-[#0f1b2d]">Small wins, worth keeping</h3></div>
            <p className="mt-2 text-sm text-slate-500">{passport?.achievements.length ?? 0} of {ACHIEVEMENTS.length} achievements · {passport?.completions ?? 0} challenges completed</p>
            <ul className="mt-5 divide-y divide-slate-100">
              {ACHIEVEMENTS.map((achievement) => {
                const earned = passport?.achievements.includes(achievement.id);
                return <li key={achievement.id} className="flex items-center gap-3 py-3"><span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", earned ? "bg-brand-blue/10 text-brand-blue" : "bg-slate-100 text-slate-500")}>{earned ? <Check aria-hidden className="size-5" /> : <LockKeyhole aria-hidden className="size-4" />}</span><div><p className="text-sm font-bold text-[#0f1b2d]">{achievement.title}<span className="sr-only">{earned ? ", unlocked" : ", locked"}</span></p><p className="mt-0.5 text-sm leading-relaxed text-slate-500">{achievement.description}</p></div></li>;
              })}
            </ul>
            <div className="mt-auto pt-6">{children}</div>
          </div>
        </div>
        <p className="mt-6 text-sm leading-relaxed text-slate-600">Your passport celebrates exploration. Stamps and XP are digital keepsakes and do not count as a qualification or scholarship application.</p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">MoreSo Tech stores your challenge progress and activity milestones to understand and improve this experience.</p>
      </div>
    </section>
  );
}
