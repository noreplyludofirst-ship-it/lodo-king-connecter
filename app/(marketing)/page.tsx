import { Camera, Flag, ShieldCheck, Swords, Trophy, Users } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { site } from "@/lib/site";

const steps = [
  { title: "Create or join", text: "Start a 2-player match and share its match ID, or join a friend's match with theirs." },
  { title: "Play in the official app", text: "Both players see each other's game names here, then play the game in the official app." },
  { title: "Submit the result", text: "One player reports who won and uploads a screenshot of the final screen." },
  { title: "Verified and recorded", text: "The result is checked, the opponent can report a problem, and the match goes into both players' history." },
];
const features = [
  { icon: Swords, title: "Simple 2-player matches", text: "Unique match IDs, two player slots and a clear status at every step." },
  { icon: Camera, title: "Results with proof", text: "Screenshot and optional video evidence attached to every result." },
  { icon: ShieldCheck, title: "Checked, not just trusted", text: "Automatic checks flag unclear or mismatched evidence for human review." },
  { icon: Flag, title: "Fair disputes", text: "An opponent can report an incorrect result, and an admin makes the final call." },
  { icon: Trophy, title: "History and rankings", text: "Wins, losses and win rate counted from finalised results only." },
  { icon: Users, title: "Managed by admins", text: "A full admin panel for players, matches, evidence and disputes." },
];

export default function HomePage() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pt-24">
        <div className="max-w-3xl animate-rise">
          <p className="inline-flex items-center gap-2 rounded-full border border-ink-600 bg-ink-800 px-3 py-1 text-xs font-semibold text-mist-300"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-token-green" />2-player match management</p>
          <h1 className="mt-5 text-4xl font-bold leading-tight sm:text-6xl">Create paid matches. <span className="text-brand-300">Settle every result.</span></h1>
          <p className="mt-5 max-w-2xl text-base text-mist-300 sm:text-lg">{site.name} keeps track of who played whom and who won. You play the game in the official app; we handle the match, the proof and the record.</p>
          <div className="mt-8 flex flex-wrap gap-3"><ButtonLink href="/register" size="lg">Create account</ButtonLink><ButtonLink href="/login" size="lg" variant="secondary">Sign in</ButtonLink><ButtonLink href="/rules" size="lg" variant="ghost">Read the rules</ButtonLink></div>
        </div>
      </section>

      <section aria-labelledby="how" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h2 id="how" className="text-2xl font-bold sm:text-3xl">How it works</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li key={step.title}><Card className="h-full p-5"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600/20 font-display text-sm font-bold text-brand-300">{index + 1}</span><h3 className="mt-4 text-base font-semibold">{step.title}</h3><p className="mt-1.5 text-sm text-mist-400">{step.text}</p></Card></li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="features" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h2 id="features" className="text-2xl font-bold sm:text-3xl">Built for fair play</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => (
            <li key={title}><Card className="h-full p-5"><Icon aria-hidden className="h-6 w-6 text-brand-300" /><h3 className="mt-4 text-base font-semibold">{title}</h3><p className="mt-1.5 text-sm text-mist-400">{text}</p></Card></li>
          ))}
        </ul>
      </section>
    </>
  );
}
