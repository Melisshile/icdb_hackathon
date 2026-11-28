import Link from "next/link";
import { Logo } from "@/components/Logo";

export const metadata = { title: "Privacy notice" };

export default function PrivacyPage() {
  return (
    <div className="min-h-dvh bg-slate-100">
      <header className="bg-navy-900 px-4 py-3">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <Link href="/"><Logo /></Link>
          <Link href="/register" className="text-sm font-semibold text-gold-400">Register</Link>
        </div>
      </header>
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-6">
        <h1 className="text-2xl font-bold text-navy-900">Privacy notice</h1>
        <p className="text-sm text-slate-700">
          Team MHILE (Tshwane University of Technology), led by Hilaire Ntibashima, runs this learner record for the cidb LMS Innovation Hackathon. cidb is the responsible party for a production system. This notice says what this site stores today.
        </p>
        <section className="card space-y-2 p-4 text-sm text-slate-700">
          <h2 className="font-bold text-navy-900">What we keep</h2>
          <p>Your name, phone or email, trade, province, logbook hours, photos you upload, and the partners you allow. A South African ID number, if you give one, is stored only as a one-way code and the last four digits.</p>
          <p>We do not guess gender from an ID number. If you leave gender blank, it stays blank.</p>
        </section>
        <section className="card space-y-2 p-4 text-sm text-slate-700">
          <h2 className="font-bold text-navy-900">Who sees it</h2>
          <p>Your mentor sees your logbook. A contractor sees learners placed on their contracts. A partner sees you only after you switch sharing on. You can withdraw that later, and the withdrawal is recorded.</p>
        </section>
        <section className="card space-y-2 p-4 text-sm text-slate-700">
          <h2 className="font-bold text-navy-900">Where it is kept</h2>
          <p>The database is hosted by the project&apos;s Vercel and Prisma account. Until that database is in South Africa, or a cross-border agreement is in place, do not load a real cohort onto this site. The hackathon sample people are fictional.</p>
        </section>
        <section className="card space-y-2 p-4 text-sm text-slate-700">
          <h2 className="font-bold text-navy-900">Your choices</h2>
          <p>You can download your profile from My profile. To ask for a correction or deletion, sign in and use Request deletion on that page. The request is written to the audit trail. It does not erase the row by itself, because training records may have to be kept for the BUILD programme.</p>
          <p>A complaint can go to the Information Regulator (inforeg@justice.gov.za). For this hackathon build, write to the team leader, Hilaire Ntibashima, through the Tshwane University of Technology.</p>
        </section>
        <p className="text-sm">
          <Link href="/register" className="font-semibold text-navy-900 underline">Back to registration</Link>
        </p>
      </main>
    </div>
  );
}
