"use client";
import { LogOut } from "lucide-react";

export function LogoutButton({ className = "" }: { className?: string }) {
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        window.location.href = "/";
      }}
    >
      <LogOut size={16} aria-hidden /> Sign out
    </button>
  );
}
