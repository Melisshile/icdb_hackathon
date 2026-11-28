"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en-ZA">
      <body style={{ fontFamily: "Segoe UI, sans-serif", margin: 0, padding: "4rem 1.5rem", background: "#f1f5f9", color: "#0b1f3a" }}>
        <main>
          <h1>This page could not finish loading</h1>
          <p>The record was not changed.</p>
          <button type="button" onClick={() => reset()}>Try again</button>
        </main>
      </body>
    </html>
  );
}
