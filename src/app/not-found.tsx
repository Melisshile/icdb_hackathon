import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6">
      <h1 className="text-2xl font-bold text-navy-900">That page is not here</h1>
      <p className="mt-2 text-slate-600">The address may be old, or the record is not available to you.</p>
      <Link href="/" className="btn-primary mt-4 w-fit">Home</Link>
    </main>
  );
}
