"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6">
      <h1 className="text-2xl font-bold text-navy-900">This page could not finish loading</h1>
      <p className="mt-2 text-slate-600">The record was not changed. Try again, or go back to the home page.</p>
      <div className="mt-4 flex gap-2">
        <button type="button" className="btn-primary" onClick={() => reset()}>Try again</button>
        <a className="btn-outline" href="/">Home</a>
      </div>
    </main>
  );
}
