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
          <p>The database is hosted in the United States on the project&apos;s Vercel and Prisma account. A new registration is stored there only after you agree. That agreement is the cross-border basis under POPIA section 72(1)(b), and it is written to the audit trail. The aim is still to move the database to South Africa. Set DATA_REGION to af-south-1 once that move is done. The hackathon sample people are fictional. This is not an official cidb production system.</p>
          <p>A photo or document stays in the database until a private storage bucket is configured. After that, new files are stored in the bucket and the database keeps only a check code and the file key.</p>
        </section>
        <section className="card space-y-2 p-4 text-sm text-slate-700">
          <h2 className="font-bold text-navy-900">Your choices</h2>
          <p>You can download your profile from My profile. Correct my record saves a change immediately. Erase my identity removes your name, contact details, ID code and uploaded files, withdraws sharing, and signs you out. Verified hours stay against the learner number so a contract&apos;s count is not rewritten. The erasure is written to the audit trail without your name.</p>
          <p>A complaint can go to the Information Regulator (inforeg@justice.gov.za). For this hackathon build, write to the team leader, Hilaire Ntibashima, through the Tshwane University of Technology.</p>
        </section>
        <p className="text-sm">
          <Link href="/register" className="font-semibold text-navy-900 underline">Back to registration</Link>
        </p>
      </main>
    </div>
  );
}
