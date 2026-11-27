export function Logo({ light = true }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gold-500 text-sm font-black text-navy-950">cidb</span>
      <span className="leading-tight">
        <span className={`block text-sm font-bold ${light ? "text-white" : "text-navy-900"}`}>Learner Management System</span>
        <span className={`block text-[11px] ${light ? "text-slate-300" : "text-slate-500"}`}>BUILD Passport - Development through Partnership</span>
      </span>
    </span>
  );
}
