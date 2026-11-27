"use client";
import { useEffect, useState } from "react";
import { Feather, Type } from "lucide-react";

function setCookie(k: string, v: string) {
  document.cookie = `${k}=${v}; path=/; max-age=31536000; samesite=lax`;
}

/** Accessibility + low-data toggles (Spec section 4: low data, accessibility) */
export function Prefs() {
  const [lite, setLite] = useState(false);
  const [big, setBig] = useState(false);
  useEffect(() => {
    setLite(document.documentElement.classList.contains("lite"));
    setBig(document.documentElement.classList.contains("text-lg-mode"));
  }, []);
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => {
          const v = !lite;
          setLite(v);
          document.documentElement.classList.toggle("lite", v);
          setCookie("lite", v ? "1" : "0");
        }}
        className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold ${lite ? "bg-emerald-500 text-white" : "bg-navy-800 text-slate-200"}`}
        aria-pressed={lite}
        title="Lite mode: saves data, photos load only when you tap them"
      >
        <Feather size={14} aria-hidden /> Lite
      </button>
      <button
        type="button"
        onClick={() => {
          const v = !big;
          setBig(v);
          document.documentElement.classList.toggle("text-lg-mode", v);
          setCookie("bigtext", v ? "1" : "0");
        }}
        className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold ${big ? "bg-gold-500 text-navy-950" : "bg-navy-800 text-slate-200"}`}
        aria-pressed={big}
        title="Bigger text"
      >
        <Type size={14} aria-hidden /> A+
      </button>
    </div>
  );
}
