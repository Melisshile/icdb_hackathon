"use client";

import { useRouter } from "next/navigation";
import { LOCALE_LABEL, type Locale } from "@/i18n/messages";

const ORDER: Locale[] = ["en", "zu", "af"];

export function LanguageSwitcher({ locale }: { locale: Locale }) {
  const router = useRouter();
  function choose(next: Locale) {
    document.cookie = `cidb_lang=${next}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }
  return (
    <div role="group" aria-label="Language" className="flex gap-1">
      {ORDER.map((code) => (
        <button
          key={code}
          type="button"
          aria-pressed={locale === code}
          onClick={() => choose(code)}
          className={`rounded-lg px-2 py-1 text-xs font-bold ${locale === code ? "bg-gold-500 text-navy-950" : "bg-navy-800 text-slate-200"}`}
        >
          {LOCALE_LABEL[code]}
        </button>
      ))}
    </div>
  );
}
