"use client";
import { Switch } from "@/components/ui";
import { useApp } from "@/lib/store";

/** Whether this member turned on Mature (18+) videos in Settings (src/lib/mature-video.ts). */
export const useMatureVideoOn = () => !!useApp().status?.settings.matureVideo;

/**
 * The per-video Mature (18+) switch in Episode Studio and the Writers Room. Shown only to a member who turned on
 * Mature (18+) videos in Settings after confirming they're 18 or older; the server checks the same setting.
 */
export function MatureVideoSwitch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  if (!useMatureVideoOn()) return null;
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-red-400/20 bg-red-500/[0.05] p-3.5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-white">Mature (18+)</p>
        <p className="text-xs text-white/60">
          Romance the way a TV drama or R-rated comedy shows it: dating, flirting, kissing, a couple under the covers, sex jokes. No nudity and no sex on
          screen, adults only. Mature videos are never posted automatically.
        </p>
      </div>
      <Switch checked={checked} onChange={onChange} label="Mature (18+) video" tone="red" />
    </div>
  );
}
