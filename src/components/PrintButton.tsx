"use client";
import { Printer } from "lucide-react";
export function PrintButton({ label = "Print / save as PDF" }: { label?: string }) {
  return <button type="button" className="btn-primary no-print" onClick={() => window.print()}><Printer size={16} /> {label}</button>;
}
