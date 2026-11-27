"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Camera } from "lucide-react";
import { compressImage } from "@/lib/client-image";

export function EvidenceUploader({ entryId }: { entryId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function upload(list: FileList | null) {
    if (!list?.length) return;
    setBusy(true);
    setErr(null);
    const fd = new FormData();
    for (const f of Array.from(list).slice(0, 5)) fd.append("file", await compressImage(f));
    const res = await fetch(`/api/logbook/${entryId}/evidence`, { method: "POST", body: fd });
    if (!res.ok) setErr((await res.json()).error);
    setBusy(false);
    router.refresh();
  }
  return (
    <div>
      <label className="btn-outline w-full cursor-pointer"><Camera size={18} /> {busy ? "Uploading..." : "Add photo / document"}<input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,application/pdf" capture="environment" multiple disabled={busy} onChange={(e) => upload(e.target.files)} /></label>
      {err && <p className="mt-1 text-xs font-semibold text-red-700" role="alert">{err}</p>}
    </div>
  );
}
