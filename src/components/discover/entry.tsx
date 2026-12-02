import Link from "next/link";
import { BookOpen, Compass, Landmark, Stamp } from "lucide-react";

/** Deliberately server-rendered: gameplay stays off the homepage bundle. */
export function DiscoverEntry() {
  return (
    <section id="discover-korea" aria-labelledby="discover-invitation" className="scroll-mt-28 border-y border-slate-200/70 bg-white py-20 sm:py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:gap-20 lg:px-8">
        <div>
          <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.16em] text-brand-blue"><Compass aria-hidden className="size-4" /> Discover Korea</p>
          <h2 id="discover-invitation" className="mt-4 max-w-xl font-heading text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] text-[#0f1b2d] sm:text-5xl">Your next chapter.<br /><span className="text-[#a64b08]">A little closer.</span></h2>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-slate-600">Meet the culture. Try your first Korean words. Collect a stamp for every challenge, and see where your curiosity takes you.</p>
          <Link href="/discover-korea" className="mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#0f1b2d] px-6 py-3 text-base font-bold text-white transition hover:bg-brand-blue focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-blue"><Compass aria-hidden className="size-5" /> Start exploring</Link>
          <p className="mt-3 text-sm text-slate-500">Free to explore. No account needed.</p>
        </div>
        <div aria-hidden className="relative mx-auto w-full max-w-md rounded-[28px] border border-slate-200 bg-[#f7f3ec] p-6 shadow-[0_20px_60px_-40px_rgba(15,27,45,0.3)] sm:p-8">
          <div className="flex items-center justify-between border-b border-[#0f1b2d]/15 pb-5"><span className="text-sm font-bold uppercase tracking-[0.16em] text-[#0f1b2d]">A passport for your curiosity</span><Stamp className="size-6 shrink-0 text-brand-blue" /></div>
          <div className="flex justify-center gap-5 py-9">
            <div className="flex size-28 -rotate-6 flex-col items-center justify-center rounded-full border-[3px] border-double border-brand-blue text-brand-blue sm:size-32"><Landmark className="size-7" /><span lang="ko" className="mt-1 text-2xl font-bold">문화</span><span className="mt-1 text-xs font-bold uppercase tracking-widest">Culture</span></div>
            <div className="flex size-28 rotate-6 flex-col items-center justify-center rounded-full border-[3px] border-double border-[#a64b08] text-[#a64b08] sm:size-32"><BookOpen className="size-7" /><span lang="ko" className="mt-1 text-2xl font-bold">안녕</span><span className="mt-1 text-xs font-bold uppercase tracking-widest">First words</span></div>
          </div>
          <div className="flex items-center justify-between border-t border-[#0f1b2d]/15 pt-5 text-sm text-slate-600"><span>Two experiences. One beginning.</span><span className="font-bold text-[#0f1b2d]">Harare · Seoul</span></div>
        </div>
      </div>
    </section>
  );
}
