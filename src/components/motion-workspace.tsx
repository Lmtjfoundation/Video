"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Clapperboard,
  Film,
  ImagePlus,
  Lightbulb,
  LoaderCircle,
  MapPin,
  Music,
  Palette,
  Pause,
  PersonStanding,
  Play,
  Plus,
  Replace,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TriangleAlert,
  Upload,
  Users,
  Volume2,
  VolumeX,
  Wand2,
  type LucideIcon,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { api } from "@/lib/client";
import { jobStarted } from "@/lib/jobs-client";
import { cn } from "@/lib/utils";
import { Badge, Button, Card, CardHeader, Field, Input, Select, Switch, Textarea } from "@/components/ui";
import { useMedia } from "@/components/voice-tools";
import {
  CAMERA_LABEL,
  CAMERA_MOVES,
  cleanMotionRequest,
  clipBounds,
  ENGINE_DIRECTOR_PICTURES,
  ENGINE_LABEL,
  ENGINE_SECONDS,
  engineOf,
  engineOn,
  FAST_SECONDS,
  MOTION_LIMITS,
  MOTION_RATES,
  planMotion,
  type CameraMove,
  type MotionEngineId,
  type MotionFrame,
  type MotionQuality,
  type MotionWorkflow,
  type Orientation,
  type TransferEngine,
} from "@/lib/motion-plan";

/**
 * Motion Studio: motion transfer and motion control with many reference slots. Characters (pictures), motion clips
 * (trimmed in the page), and for the Director also settings, looks, a camera clip and a soundtrack. The price on the
 * button comes from the same plan the server charges by (src/lib/motion-plan.ts).
 */

type Lite = { id: string; name: string; kind: "image" | "video" | "audio"; url: string; createdAt: string };
type Kind = Lite["kind"];
type Info = { engine: boolean; engineSwap?: boolean; cloud: boolean; fast?: boolean; setup?: string };
type Slot = { key: string; mediaId: string };
type CharUi = Slot & { name: string };
type PicUi = Slot;
/** A clip and the part of it to use. `duration` is 0 while the page reads it and -1 when the browser can't. */
type TrimUi = { mediaId: string; start: number; length: number; duration: number };
type ClipUi = Slot & TrimUi & { who: string; note: string };
type Bounds = { min: number; max: number };

let seq = 0;
const newKey = () => `slot${++seq}`;
const floorTenth = (n: number) => Math.floor(n * 10 + 1e-6) / 10;
const secs = (n: number) => `${(Math.round(n * 10) / 10).toFixed(1)} s`;
const ACCEPT: Record<Kind, string> = { image: "image/jpeg,image/png,image/webp", video: "video/mp4,video/quicktime,video/webm", audio: "audio/*" };
const KIND_WORD: Record<Kind, string> = { image: "pictures", video: "videos", audio: "audio files" };

const blankChar = (id = ""): CharUi => ({ key: newKey(), mediaId: id, name: "" });
const putChar = (s: CharUi, id: string): CharUi => ({ ...s, mediaId: id });
const blankClip = (id = ""): ClipUi => ({ key: newKey(), mediaId: id, start: 0, length: 0, duration: 0, who: "", note: "" });
const putClip = (s: ClipUi, id: string): ClipUi => ({ ...s, mediaId: id, start: 0, length: 0, duration: 0 });
const blankPic = (id = ""): PicUi => ({ key: newKey(), mediaId: id });
const putPic = (s: PicUi, id: string): PicUi => ({ ...s, mediaId: id });

/** Holds a trim inside the clip and the engine's limits; a new clip starts at `dflt` seconds (or all of it). */
function fitTrim<T extends TrimUi>(c: T, b: Bounds, dflt = b.max): T {
  if (!c.mediaId || c.duration === 0) return c;
  // The browser couldn't read the clip: a short default the person can lengthen (the server keeps it inside the clip).
  if (c.duration < 0) return { ...c, length: Math.min(b.max, Math.max(b.min, c.length || Math.min(dflt, 5))) };
  const d = floorTenth(c.duration);
  const length = floorTenth(Math.min(b.max, d, Math.max(c.length || Math.min(dflt, b.max), Math.min(b.min, d))));
  const start = floorTenth(Math.min(Math.max(0, c.start), Math.max(0, d - length)));
  return { ...c, start, length };
}

/** Puts ids into slot `into` first, then into empty slots, then into new slots up to `max`. */
function place<T extends Slot>(list: T[], ids: string[], max: number, into: string | undefined, put: (s: T, id: string) => T, make: (id: string) => T): T[] {
  const next = [...list];
  const queue = [...ids];
  const at = into ? next.findIndex((s) => s.key === into) : -1;
  if (at >= 0 && queue.length) next[at] = put(next[at], queue.shift()!);
  for (let i = 0; i < next.length && queue.length; i++) if (!next[i].mediaId) next[i] = put(next[i], queue.shift()!);
  while (queue.length && next.length < max) next.push(make(queue.shift()!));
  return next;
}

/** A list of reference slots. `fill` returns how many ids didn't fit. */
function useSlots<T extends Slot>(initial: () => T[], make: (id: string) => T, put: (s: T, id: string) => T) {
  const [list, setList] = useState<T[]>(initial);
  const ref = useRef(list);
  ref.current = list;
  const fill = useCallback(
    (ids: string[], max: number, into?: string) => {
      const free = max - ref.current.filter((s) => s.mediaId && s.key !== into).length;
      const take = ids.slice(0, Math.max(0, free));
      if (take.length) setList((l) => place(l, take, max, into, put, make));
      return ids.length - take.length;
    },
    [make, put],
  );
  const patch = useCallback((key: string, f: (s: T) => T) => setList((l) => l.map((s) => (s.key === key ? f(s) : s))), []);
  const remove = useCallback((key: string) => setList((l) => l.filter((s) => s.key !== key)), []);
  const move = useCallback(
    (key: string, by: -1 | 1) =>
      setList((l) => {
        const i = l.findIndex((s) => s.key === key);
        const j = i + by;
        if (i < 0 || j < 0 || j >= l.length) return l;
        const next = [...l];
        [next[i], next[j]] = [next[j], next[i]];
        return next;
      }),
    [],
  );
  const add = useCallback(() => setList((l) => [...l, make("")]), [make]);
  return { list, setList, fill, patch, remove, move, add };
}

export const WORKFLOWS: { id: MotionWorkflow; name: string; text: string; Icon: LucideIcon }[] = [
  { id: "transfer", name: "Motion transfer", text: "Your characters perform the moves from your clips, one new shot per clip.", Icon: PersonStanding },
  { id: "swap", name: "Character swap", text: "Each clip keeps its scene, camera and moves; the person in it becomes your character.", Icon: Replace },
  { id: "director", name: "Director", text: "One new shot from all your references at once: cast, moves, places, look, camera and sound.", Icon: Clapperboard },
];

const ENGINES: { id: TransferEngine | "auto"; text: string }[] = [
  { id: "auto", text: "Motion Pro when it's switched on, then Motion Fast, then Vueio Engine." },
  { id: "pro", text: "The most faithful: body, hands and expressions follow the clip. 3–30 s a clip, 720p or 1080p." },
  { id: "animate", text: "Brings your picture to life with the clip's moves, in the picture's own setting. 2–30 s a clip, 480p or 720p." },
  { id: "fast", text: `Ready in seconds: your character dances with the clip's style and rhythm, not every pose. 2–${FAST_SECONDS} s a clip, 768p or 1080p.` },
  { id: "engine", text: "Vueio's own engine: up to 5 s a clip, filmed at 480p and upscaled to HD." },
];

/** Character swap and Director film in the cloud when it's switched on, or on Vueio's own engine. */
const OWN_ENGINE_TEXT: Record<Exclude<MotionWorkflow, "transfer">, { auto: string; engine: string }> = {
  swap: {
    auto: "Vueio Swap when it's switched on: replaces the person in each clip with your character, matching the clip's light. 2–30 s a clip, 480p or 720p. Otherwise Vueio Engine.",
    engine: `Vueio's own engine: the person in each clip becomes your character; the scene, camera and moves stay. Up to ${ENGINE_SECONDS} s a clip, filmed at 480p and upscaled to HD.`,
  },
  director: {
    auto: "Vueio Director when it's switched on: one new shot of 4–30 s at 720p from every reference, each cited by number in its brief. Otherwise Vueio Engine.",
    engine: `Vueio's own engine: one shot of up to ${ENGINE_SECONDS} s that follows your first motion clip, with up to ${ENGINE_DIRECTOR_PICTURES} of your pictures. Filmed at 480p and upscaled to HD.`,
  },
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const QUALITY: Partial<Record<MotionEngineId, [MotionQuality, string][]>> = {
  pro: [["standard", "Standard · 720p"], ["high", "Pro · 1080p"]],
  fast: [["standard", "768p"], ["high", "1080p"]],
  animate: [["standard", "480p"], ["high", "720p"]],
  swap: [["standard", "480p"], ["high", "720p"]],
};

const FRAMES: [MotionFrame, string][] = [["auto", "Auto"], ["9:16", "9:16"], ["16:9", "16:9"], ["1:1", "1:1"]];

function rateText(e: MotionEngineId) {
  if (e === "engine") return `${MOTION_RATES.engine} credits a second`;
  if (e === "pro") return `${MOTION_RATES.pro.standard}–${MOTION_RATES.pro.high} credits a second`;
  if (e === "fast") return `${MOTION_RATES.fast.standard}–${MOTION_RATES.fast.high} credits a second`;
  if (e === "animate" || e === "swap") return `${MOTION_RATES.animate.standard}–${MOTION_RATES.animate.high} credits a second`;
  return `${MOTION_RATES.director} credits a second`;
}

// ---------- Small building blocks ----------

function Group({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2">
        <span className="text-[13px] font-medium text-white/80">{label}</span>
        {hint && <span className="text-[11px] text-white/50">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="grid gap-1 rounded-xl bg-white/[0.04] p-1 ring-1 ring-white/10" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map(([v, l]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={cn("rounded-lg px-2 py-1.5 text-xs font-medium transition", value === v ? "bg-mint-400 text-ink-950" : "text-white/65 hover:bg-white/[0.06]")}>
          {l}
        </button>
      ))}
    </div>
  );
}

function ToggleRow({ title, text, checked, onChange, disabled }: { title: string; text?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="text-[13px] font-medium text-white/80">{title}</div>
        {text && <div className="mt-0.5 text-[11px] leading-relaxed text-white/50">{text}</div>}
      </div>
      <Switch checked={checked} onChange={onChange} label={title} disabled={disabled} />
    </div>
  );
}

function Range({ label, value, min, max, step = 0.1, onChange, disabled, show }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; disabled?: boolean; show: string }) {
  return (
    <label className="grid grid-cols-[72px_minmax(0,1fr)_48px] items-center gap-2 text-xs text-white/60">
      <span className="whitespace-nowrap">{label}</span>
      <input type="range" min={min} max={Math.max(min, max)} step={step} value={value} disabled={disabled || max <= min} onChange={(e) => onChange(Number(e.target.value))} className="h-1.5 w-full cursor-pointer accent-mint-400 disabled:cursor-default disabled:opacity-40" />
      <span className="text-right tabular-nums text-white/85">{show}</span>
    </label>
  );
}

/** Drop files on it, or call `pick()` to open the file chooser. */
function DropArea({ kind, multiple, onFiles, className, children }: { kind: Kind; multiple?: boolean; onFiles: (files: File[]) => void; className?: string; children: (pick: () => void) => ReactNode }) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setOver(false);
        const files = Array.from(e.dataTransfer.files);
        if (files.length) onFiles(files);
      }}
      className={cn("transition", className, over && "ring-2 ring-mint-400/70")}
    >
      {children(() => input.current?.click())}
      <input
        ref={input}
        type="file"
        hidden
        accept={ACCEPT[kind]}
        multiple={multiple}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </div>
  );
}

function UploadButton({ kind, onFiles, busy, label = "Upload" }: { kind: Kind; onFiles: (files: File[]) => void; busy?: boolean; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button size="sm" loading={busy} onClick={() => input.current?.click()}>
        {!busy && <Upload className="h-3.5 w-3.5" />} {label}
      </Button>
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept={ACCEPT[kind]}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </>
  );
}

function LibrarySelect({ library, kind, value, onChange, compact }: { library: Lite[]; kind: Kind; value: string; onChange: (id: string) => void; compact?: boolean }) {
  const list = library.filter((m) => m.kind === kind);
  // Narrow slots get shorter wording so it isn't cut off.
  const empty = compact ? `No ${KIND_WORD[kind]} yet` : `No ${KIND_WORD[kind]} in your Media Library yet`;
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Pick from your Media Library">
      <option value="">{list.length ? (compact ? "From your library…" : "Pick from your Media Library…") : empty}</option>
      {list.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
        </option>
      ))}
    </Select>
  );
}

function EmptyMedia({ kind, onPick, uploading, tall }: { kind: Kind; onPick: () => void; uploading?: boolean; tall?: boolean }) {
  const Icon = kind === "image" ? ImagePlus : kind === "video" ? Film : Music;
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={uploading}
      className={cn(
        "grid w-full place-items-center content-center gap-1.5 rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-3 text-center text-white/55 transition hover:border-mint-400/50 hover:text-white/75",
        tall ? "aspect-[3/4]" : "aspect-video",
      )}
    >
      {uploading ? <LoaderCircle className="h-5 w-5 animate-spin text-mint-300" /> : <Icon className="h-5 w-5" />}
      <span className="text-[11px] leading-tight">{uploading ? "Uploading…" : "Drop here or tap to upload"}</span>
    </button>
  );
}

function SlotTools({ onUp, onDown, onRemove, label }: { onUp?: () => void; onDown?: () => void; onRemove?: () => void; label: string }) {
  const btn = "grid h-7 w-7 place-items-center rounded-lg text-white/55 transition hover:bg-white/[0.07] hover:text-white disabled:opacity-25";
  return (
    <div className="flex shrink-0 items-center">
      {onUp !== undefined && (
        <button type="button" className={btn} onClick={onUp} aria-label={`Move ${label} up`}>
          <ArrowUp className="h-3.5 w-3.5" />
        </button>
      )}
      {onDown !== undefined && (
        <button type="button" className={btn} onClick={onDown} aria-label={`Move ${label} down`}>
          <ArrowDown className="h-3.5 w-3.5" />
        </button>
      )}
      {onRemove && (
        <button type="button" className={cn(btn, "hover:text-red-300")} onClick={onRemove} aria-label={`Remove ${label}`}>
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

/** A picture slot: thumbnail (tap to replace), library picker and anything else the slot needs. */
function PictureSlot({ title, item, library, value, uploading, onPick, onFiles, onRemove, children }: { title: string; item?: Lite; library: Lite[]; value: string; uploading?: boolean; onPick: (id: string) => void; onFiles: (files: File[]) => void; onRemove?: () => void; children?: ReactNode }) {
  return (
    <DropArea kind="image" multiple onFiles={onFiles} className="rounded-2xl border border-white/10 bg-white/[0.02] p-3">
      {(pick) => (
        <div className="grid grid-cols-[84px_minmax(0,1fr)] gap-3">
          {item ? (
            <button type="button" onClick={pick} className="group relative aspect-[3/4] overflow-hidden rounded-xl bg-ink-900 ring-1 ring-white/10" aria-label={`Replace the picture for ${title}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.url} alt="" className="h-full w-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 bg-black/60 py-1 text-[10px] text-white/85 opacity-0 transition group-hover:opacity-100">{uploading ? "Uploading…" : "Replace"}</span>
            </button>
          ) : (
            <EmptyMedia kind="image" tall onPick={pick} uploading={uploading} />
          )}
          <div className="grid min-w-0 content-start gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium text-white">{title}</span>
              <SlotTools onRemove={onRemove} label={title} />
            </div>
            <LibrarySelect library={library} kind="image" value={value} onChange={onPick} compact />
            {children}
          </div>
        </div>
      )}
    </DropArea>
  );
}

/** Plays only the trimmed part of a clip, on a loop. */
function TrimPreview({ url, start, length, onDuration }: { url: string; start: number; length: number; onDuration: (d: number) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [pos, setPos] = useState(0);
  const loaded = useRef(false);
  const end = start + length;
  useEffect(() => {
    const v = video.current;
    if (v && v.readyState >= 1 && (v.currentTime < start || v.currentTime > end)) v.currentTime = start;
  }, [start, end]);
  // Some phone browsers don't read a clip until it's played: after 8 s the trim works without its length.
  const report = useRef(onDuration);
  report.current = onDuration;
  useEffect(() => {
    loaded.current = false;
    const t = setTimeout(() => {
      if (!loaded.current) report.current(-1);
    }, 8000);
    return () => clearTimeout(t);
  }, [url]);
  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) {
      if (v.currentTime < start || v.currentTime >= end) v.currentTime = start;
      void v.play().catch(() => {});
    } else v.pause();
  };
  const chip = "grid h-7 w-7 place-items-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/25";
  return (
    <div className="relative overflow-hidden rounded-xl bg-black ring-1 ring-white/10">
      <video
        ref={video}
        src={url}
        muted={muted}
        playsInline
        preload="metadata"
        onClick={toggle}
        className="aspect-video w-full cursor-pointer object-contain"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          loaded.current = true;
          onDuration(Number.isFinite(d) && d > 0 ? d : -1);
          e.currentTarget.currentTime = start;
        }}
        onError={() => onDuration(-1)}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          if (length > 0 && (v.currentTime >= end - 0.03 || v.currentTime < start - 0.3)) v.currentTime = start;
          setPos(Math.max(0, v.currentTime - start));
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-black/80 to-transparent px-2 pb-2 pt-6">
        <button type="button" onClick={toggle} className={cn(chip, "pointer-events-auto")} aria-label={playing ? "Pause" : "Play the trimmed part"}>
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
        <button type="button" onClick={() => setMuted(!muted)} className={cn(chip, "pointer-events-auto")} aria-label={muted ? "Sound on" : "Sound off"}>
          {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
        </button>
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/15">
          <div className="h-full rounded-full bg-mint-300" style={{ width: `${length > 0 ? Math.min(100, (pos / length) * 100) : 0}%` }} />
        </div>
        <span className="text-[10px] tabular-nums text-white/85">{secs(length)}</span>
      </div>
    </div>
  );
}

/** A clip slot: preview of the trimmed part, where it starts and how long it runs, plus `children` (who, note). */
function ClipSlot({ title, clip, item, library, bounds, credits, uploading, onPick, onFiles, onTrim, onDuration, onRemove, onUp, onDown, children }: {
  title: string;
  clip: TrimUi;
  item?: Lite;
  library: Lite[];
  bounds: Bounds;
  credits?: number;
  uploading?: boolean;
  onPick: (id: string) => void;
  onFiles: (files: File[]) => void;
  onTrim: (t: { start?: number; length?: number }) => void;
  onDuration: (d: number) => void;
  onRemove?: () => void;
  onUp?: () => void;
  onDown?: () => void;
  children?: ReactNode;
}) {
  const d = clip.duration;
  const known = d > 0;
  const left = known ? floorTenth(d - clip.start) : bounds.max;
  const lenMin = known ? Math.min(bounds.min, left) : bounds.min;
  const lenMax = known ? Math.max(lenMin, floorTenth(Math.min(bounds.max, left))) : bounds.max;
  const startMax = known ? Math.max(0, floorTenth(d - Math.min(bounds.min, d))) : 600;
  return (
    <DropArea kind="video" multiple onFiles={onFiles} className="rounded-2xl border border-white/10 bg-white/[0.02] p-3">
      {(pick) => (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,250px)_minmax(0,1fr)]">
          <div className="min-w-0">{item ? <TrimPreview url={item.url} start={clip.start} length={clip.length} onDuration={onDuration} /> : <EmptyMedia kind="video" onPick={pick} uploading={uploading} />}</div>
          <div className="grid min-w-0 content-start gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate text-sm font-medium text-white">{title}</span>
                {credits !== undefined && <Badge tone="gold">{credits} credits</Badge>}
                {item && uploading && <LoaderCircle className="h-3.5 w-3.5 animate-spin text-mint-300" />}
              </div>
              <SlotTools onUp={onUp} onDown={onDown} onRemove={onRemove} label={title} />
            </div>
            <div className="flex gap-2">
              <div className="min-w-0 flex-1">
                <LibrarySelect library={library} kind="video" value={clip.mediaId} onChange={onPick} />
              </div>
              {item && (
                <Button size="icon" onClick={pick} aria-label={`Replace the clip for ${title}`}>
                  <Upload className="h-4 w-4" />
                </Button>
              )}
            </div>
            {item && d === 0 && (
              <p className="flex items-center gap-2 text-xs text-white/50">
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> Reading the clip…
              </p>
            )}
            {item && d !== 0 && (
              <div className="grid gap-2 rounded-xl bg-white/[0.03] p-2.5 ring-1 ring-white/[0.06]">
                <Range label="Starts at" value={clip.start} min={0} max={startMax} onChange={(v) => onTrim({ start: v })} show={secs(clip.start)} />
                <Range label="Length" value={clip.length} min={lenMin} max={lenMax} onChange={(v) => onTrim({ length: v })} show={secs(clip.length)} />
                {known ? (
                  <div className="relative h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
                    <div className="absolute inset-y-0 rounded-full bg-gradient-to-r from-mint-300 to-mint-500" style={{ left: `${(clip.start / d) * 100}%`, width: `${Math.min(100, (clip.length / d) * 100)}%` }} />
                  </div>
                ) : (
                  <p className="text-[11px] text-gold-200/85">This browser can&apos;t preview this clip. Vueio still films it and keeps the trim inside the clip.</p>
                )}
                {known && <p className="text-[11px] text-white/55">Clip is {secs(d)}; this engine films {bounds.min}–{bounds.max} s of it.</p>}
              </div>
            )}
            {children}
          </div>
        </div>
      )}
    </DropArea>
  );
}

function Latest({ items }: { items: Lite[] }) {
  const list = items.filter((m) => m.kind === "video" && m.name.startsWith("motion-")).slice(0, 4);
  if (!list.length) return null;
  return (
    <Card>
      <CardHeader title="Latest" subtitle="Also in your Media Library." icon={<Film className="h-4 w-4" />} />
      <div className="grid grid-cols-1 gap-3 p-4">
        {list.map((m) => (
          <div key={m.id} className="grid grid-cols-1 gap-1">
            <div className="truncate text-xs text-white/60">{m.name}</div>
            <video src={m.url} controls playsInline preload="metadata" className="max-h-96 w-full rounded-lg bg-black" />
          </div>
        ))}
      </div>
    </Card>
  );
}

// ---------- The page ----------

/**
 * The Motion Studio workspace, shared by /motion-studio and the motion modes of Vueio Video. Pass `workflow` and
 * `onWorkflow` to control the workflow from outside; `picker={false}` hides its own workflow cards.
 */
export function MotionWorkspace({ workflow: outer, onWorkflow, picker = true }: { workflow?: MotionWorkflow; onWorkflow?: (w: MotionWorkflow) => void; picker?: boolean } = {}) {
  const { toast, refresh } = useApp();
  const { items, reload } = useMedia();
  const [fresh, setFresh] = useState<Lite[]>([]);
  // Files just uploaded are usable at once, before the library list reloads.
  const library = useMemo(() => {
    const seen = new Set(items.map((m) => m.id));
    return [...fresh.filter((m) => !seen.has(m.id)), ...items];
  }, [items, fresh]);
  const byId = useMemo(() => new Map(library.map((m) => [m.id, m] as const)), [library]);

  const [info, setInfo] = useState<Info | null>(null);
  const [own, setOwn] = useState<MotionWorkflow>(outer ?? "transfer");
  const workflow = outer ?? own;
  const setWorkflow = (w: MotionWorkflow) => (onWorkflow ? onWorkflow(w) : setOwn(w));
  const [engine, setEngine] = useState<TransferEngine | "auto">("auto");
  const chars = useSlots<CharUi>(() => [blankChar()], blankChar, putChar);
  const clips = useSlots<ClipUi>(() => [blankClip()], blankClip, putClip);
  const places = useSlots<PicUi>(() => [blankPic()], blankPic, putPic);
  const styles = useSlots<PicUi>(() => [blankPic()], blankPic, putPic);
  const [cam, setCam] = useState<TrimUi>({ mediaId: "", start: 0, length: 0, duration: 0 });
  const [soundtrack, setSoundtrack] = useState("");
  const [direction, setDirection] = useState("");
  const [orientation, setOrientation] = useState<Orientation>("clip");
  const [quality, setQuality] = useState<MotionQuality>("high");
  const [keepSound, setKeepSound] = useState(true);
  const [frame, setFrame] = useState<MotionFrame>("auto");
  const [join, setJoin] = useState(true);
  const [seconds, setSeconds] = useState(8);
  const [nativeSound, setNativeSound] = useState(false);
  const [camera, setCamera] = useState<CameraMove>("follow");
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<Record<string, number>>({});

  useEffect(() => {
    api<Info>("/api/motion-studio")
      .then(setInfo)
      .catch((e) => toast((e as Error).message, "error"));
  }, [toast]);

  const avail = useMemo(() => ({ engine: !!info?.engine, engineSwap: !!info?.engineSwap, cloud: !!info?.cloud, fast: !!info?.fast }), [info]);
  const engineId = engineOf({ workflow, engine }, avail);
  const bounds = clipBounds(engineId, orientation);
  const camBounds = clipBounds("director", orientation);
  const director = workflow === "director";
  // A Director shot on Vueio Engine follows the first motion clip (up to 5 s) and up to three pictures.
  const ownDirector = director && engineId === "engine";
  const cloudDirector = director && !ownDirector;
  const dfltLength = cloudDirector ? 10 : bounds.max;

  // Trims follow the engine's limits when the engine or the workflow changes.
  useEffect(() => {
    clips.setList((l) => l.map((c) => fitTrim(c, { min: bounds.min, max: bounds.max }, dfltLength)));
  }, [bounds.min, bounds.max, dfltLength, clips.setList]);

  const filledChars = chars.list.filter((c) => c.mediaId);
  const filledClips = clips.list.filter((c) => c.mediaId);
  const charKeys = filledChars.map((c) => c.key).join(",");
  const whoKeys = clips.list.map((c) => c.who).join(",");
  // Every clip has a performer: the first character until another is chosen.
  useEffect(() => {
    const keys = charKeys ? charKeys.split(",") : [];
    if (!keys.length) return;
    clips.setList((l) => (l.some((c) => !keys.includes(c.who)) ? l.map((c) => (keys.includes(c.who) ? c : { ...c, who: keys[0] })) : l));
  }, [charKeys, whoKeys, clips.setList]);

  const charLabel = (key: string) => {
    const i = filledChars.findIndex((c) => c.key === key);
    return i < 0 ? "" : filledChars[i].name.trim() || `Character ${i + 1}`;
  };

  const raw = {
    workflow,
    engine,
    characters: filledChars.map((c) => ({ mediaId: c.mediaId, name: c.name })),
    clips: filledClips.map((c) => ({ mediaId: c.mediaId, start: c.start, length: c.length, character: filledChars.findIndex((x) => x.key === c.who), note: c.note })),
    places: places.list.filter((p) => p.mediaId).map((p) => p.mediaId),
    styles: styles.list.filter((p) => p.mediaId).map((p) => p.mediaId),
    cameraClip: director && cam.mediaId ? { mediaId: cam.mediaId, start: cam.start, length: cam.length } : undefined,
    camera,
    soundtrack: soundtrack || undefined,
    direction,
    orientation,
    quality,
    keepSound,
    frame,
    join,
    seconds,
    nativeSound,
  };
  const req = cleanMotionRequest(raw);
  const plan = planMotion(req, avail);

  const maxClips = MOTION_LIMITS.clips[workflow];
  const reading = filledClips.some((c) => c.duration === 0) || (director && !!cam.mediaId && cam.duration === 0);
  const problems: string[] = [];
  if (filledClips.length > maxClips) problems.push(`${WORKFLOWS.find((w) => w.id === workflow)!.name} takes up to ${maxClips} clips. Remove ${filledClips.length - maxClips}.`);
  problems.push(...plan.problems);
  const refSeconds = director ? req.clips.reduce((s, c) => s + c.length, 0) + (req.cameraClip?.length ?? 0) : 0;
  const words = engineId === "pro" || engineId === "fast" || engineId === "engine" || director;
  const makesCut = !director && ((filledClips.length > 1 && join) || !!soundtrack);
  const canFilm = !!info && !reading && !problems.length && rights && !busy;

  // ---------- Uploads ----------

  const upload = useCallback(
    async (files: File[], kind: Kind, tag: string): Promise<Lite[]> => {
      const fit = files.filter((f) => f.type.startsWith(`${kind}/`));
      const skipped = files.length - fit.length;
      if (skipped) toast(`Skipped ${skipped} file${skipped === 1 ? "" : "s"}: this slot takes ${KIND_WORD[kind]}.`, "error");
      if (!fit.length) return [];
      setUploading((u) => ({ ...u, [tag]: (u[tag] ?? 0) + 1 }));
      try {
        const fd = new FormData();
        fit.slice(0, 20).forEach((f) => fd.append("files", f));
        const res = await fetch("/api/media", { method: "POST", body: fd });
        const data = (await res.json().catch(() => ({}))) as { saved?: Lite[]; errors?: string[]; error?: string };
        if (!res.ok) throw new Error(data.error ?? `Upload failed (${res.status})`);
        data.errors?.forEach((e) => toast(e, "error"));
        const saved = (data.saved ?? []).filter((m) => m.kind === kind);
        if (saved.length) {
          setFresh((f) => [...saved, ...f]);
          void reload();
        }
        return saved;
      } catch (e) {
        toast((e as Error).message, "error");
        return [];
      } finally {
        setUploading((u) => {
          const next = { ...u };
          const n = (next[tag] ?? 1) - 1;
          if (n > 0) next[tag] = n;
          else delete next[tag];
          return next;
        });
      }
    },
    [toast, reload],
  );

  /** Uploads into a slot (or the section): the first file goes to `into`, the rest fill other slots. */
  const addTo = async (slots: { fill: (ids: string[], max: number, into?: string) => number }, kind: Kind, files: File[], max: number, what: string, into?: string) => {
    const saved = await upload(files, kind, into ?? what);
    if (!saved.length) return;
    const left = slots.fill(
      saved.map((m) => m.id),
      max,
      into,
    );
    if (left) toast(`${what} hold${what.endsWith("s") ? "" : "s"} up to ${max}. The other ${left} ${left === 1 ? "file is" : "files are"} in your Media Library.`, "info");
  };

  const pickInto = <T extends Slot>(slots: { patch: (key: string, f: (s: T) => T) => void }, put: (s: T, id: string) => T, key: string, id: string) => slots.patch(key, (s) => (id ? put(s, id) : { ...s, mediaId: "" }));

  const setClipDuration = (key: string, d: number) =>
    clips.patch(key, (c) => (c.duration > 0 && d < 0 ? c : fitTrim({ ...c, duration: d }, bounds, dfltLength)));
  const trimClip = (key: string, t: { start?: number; length?: number }) =>
    clips.patch(key, (c) => {
      const start = t.start ?? c.start;
      const length = t.length ?? c.length;
      if (c.duration > 0) return { ...c, start, length: floorTenth(Math.min(length, c.duration - start)) };
      return { ...c, start, length };
    });

  // ---------- Filming ----------

  const film = async () => {
    setBusy(true);
    try {
      const r = await api<{ credits: number; engine: string }>("/api/motion-studio", { body: { ...raw, rights: true } });
      jobStarted();
      toast(`Filming on ${r.engine} (${r.credits} credits). The tray shows each step; the videos land in your Media Library.`, "success");
      refresh();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const qualities = QUALITY[engineId];
  const filledIndex = (list: Slot[], key: string) => list.filter((s) => s.mediaId).findIndex((s) => s.key === key);

  return (
    <>
      {picker && <div className="mb-6 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {WORKFLOWS.map(({ id, name, text, Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={workflow === id}
            onClick={() => setWorkflow(id)}
            className={cn("flex items-start gap-3 rounded-2xl border p-4 text-left transition", workflow === id ? "border-mint-400/70 bg-mint-400/[0.08] shadow-glow" : "border-white/10 bg-white/[0.03] hover:border-white/20")}
          >
            <div className={cn("rounded-xl p-2", workflow === id ? "bg-mint-400 text-ink-950" : "bg-white/[0.06] text-mint-300")}>
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white">{name}</div>
              <div className="mt-0.5 text-xs leading-relaxed text-white/55">{text}</div>
            </div>
          </button>
        ))}
      </div>}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="grid min-w-0 content-start gap-6">
          {/* Characters */}
          <Card>
            <CardHeader
              icon={<Users className="h-4 w-4" />}
              title="Characters"
              subtitle={`Who ${workflow === "swap" ? "the people in your clips become" : "performs"}: up to ${MOTION_LIMITS.characters}. One character per picture, clear and well lit; head to toe works best.`}
              action={<UploadButton kind="image" busy={!!uploading.Characters} onFiles={(f) => addTo(chars, "image", f, MOTION_LIMITS.characters, "Characters")} />}
            />
            <DropArea kind="image" multiple onFiles={(f) => addTo(chars, "image", f, MOTION_LIMITS.characters, "Characters")} className="rounded-b-2xl">
              {() => (
                <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2">
                  {chars.list.map((c) => {
                    const n = filledIndex(chars.list, c.key);
                    const title = c.mediaId ? c.name.trim() || `Character ${n + 1}` : "New character";
                    return (
                      <PictureSlot
                        key={c.key}
                        title={title}
                        item={byId.get(c.mediaId)}
                        library={library}
                        value={c.mediaId}
                        uploading={!!uploading[c.key]}
                        onPick={(id) => pickInto(chars, putChar, c.key, id)}
                        onFiles={(f) => addTo(chars, "image", f, MOTION_LIMITS.characters, "Characters", c.key)}
                        onRemove={chars.list.length > 1 ? () => chars.remove(c.key) : c.mediaId ? () => chars.patch(c.key, (s) => ({ ...s, mediaId: "", name: "" })) : undefined}
                      >
                        <Input value={c.name} maxLength={MOTION_LIMITS.name} placeholder="Name, e.g. Mia" aria-label={`Name for ${title}`} onChange={(e) => chars.patch(c.key, (s) => ({ ...s, name: e.target.value }))} />
                      </PictureSlot>
                    );
                  })}
                  {chars.list.length < MOTION_LIMITS.characters && (
                    <button type="button" onClick={chars.add} className="flex min-h-[124px] items-center justify-center gap-2 rounded-2xl border border-dashed border-white/12 text-sm text-white/50 transition hover:border-mint-400/50 hover:text-white/80">
                      <Plus className="h-4 w-4" /> Add a character slot
                    </button>
                  )}
                </div>
              )}
            </DropArea>
          </Card>

          {/* Motion clips */}
          <Card>
            <CardHeader
              icon={<Film className="h-4 w-4" />}
              title="Motion clips"
              subtitle={
                workflow === "swap"
                  ? `Up to ${maxClips} clips. The person in each one becomes the character you choose; scene, camera and moves stay.`
                  : ownDirector
                    ? `${ENGINE_LABEL.engine} follows the moves of the first clip, up to ${ENGINE_SECONDS} s; trim it to the moment you want. The cloud Director takes up to ${maxClips} clips.`
                    : director
                      ? `Up to ${maxClips} clips whose moves the shot uses, ${MOTION_LIMITS.directorReferenceSeconds} s in all. Upload several at once; trim each to the moment you want.`
                    : `Up to ${maxClips} clips, one new shot each, cut together in this order. One person in frame and a steady camera work best.`
              }
              action={<UploadButton kind="video" busy={!!uploading["Motion clips"]} onFiles={(f) => addTo(clips, "video", f, maxClips, "Motion clips")} />}
            />
            <DropArea kind="video" multiple onFiles={(f) => addTo(clips, "video", f, maxClips, "Motion clips")} className="rounded-b-2xl">
              {() => (
                <div className="grid grid-cols-1 gap-3 p-4">
                  {clips.list.map((c, i) => {
                    const n = filledIndex(clips.list, c.key);
                    const title = c.mediaId ? `Clip ${n + 1}` : "New clip";
                    const shot = !director && n >= 0 ? plan.shots[n] : undefined;
                    return (
                      <ClipSlot
                        key={c.key}
                        title={title}
                        clip={c}
                        item={byId.get(c.mediaId)}
                        library={library}
                        bounds={bounds}
                        credits={shot?.credits}
                        uploading={!!uploading[c.key]}
                        onPick={(id) => pickInto(clips, putClip, c.key, id)}
                        onFiles={(f) => addTo(clips, "video", f, maxClips, "Motion clips", c.key)}
                        onTrim={(t) => trimClip(c.key, t)}
                        onDuration={(d) => setClipDuration(c.key, d)}
                        onRemove={clips.list.length > 1 ? () => clips.remove(c.key) : c.mediaId ? () => clips.patch(c.key, (s) => ({ ...s, mediaId: "", start: 0, length: 0, duration: 0, note: "" })) : undefined}
                        onUp={clips.list.length > 1 && i > 0 ? () => clips.move(c.key, -1) : undefined}
                        onDown={clips.list.length > 1 && i < clips.list.length - 1 ? () => clips.move(c.key, 1) : undefined}
                      >
                        {c.mediaId && filledChars.length > 1 && (
                          <Field label={workflow === "swap" ? "Becomes" : "Performed by"}>
                            <Select value={filledChars.some((x) => x.key === c.who) ? c.who : ""} onChange={(e) => clips.patch(c.key, (s) => ({ ...s, who: e.target.value }))}>
                              {!filledChars.some((x) => x.key === c.who) && <option value="">Choose…</option>}
                              {filledChars.map((x) => (
                                <option key={x.key} value={x.key}>
                                  {charLabel(x.key)}
                                </option>
                              ))}
                            </Select>
                          </Field>
                        )}
                        {c.mediaId && filledChars.length === 1 && (
                          <p className="text-xs text-white/55">
                            {workflow === "swap" ? "Becomes" : "Performed by"} <span className="font-medium text-white/85">{charLabel(filledChars[0].key)}</span>
                          </p>
                        )}
                        {c.mediaId && words && (
                          <Input value={c.note} maxLength={MOTION_LIMITS.note} placeholder={director ? "What happens with this move (optional)" : "Note for this shot (optional), e.g. big smile"} aria-label={`Note for ${title}`} onChange={(e) => clips.patch(c.key, (s) => ({ ...s, note: e.target.value }))} />
                        )}
                      </ClipSlot>
                    );
                  })}
                  {clips.list.length < maxClips && (
                    <button type="button" onClick={clips.add} className="flex min-h-[64px] items-center justify-center gap-2 rounded-2xl border border-dashed border-white/12 text-sm text-white/50 transition hover:border-mint-400/50 hover:text-white/80">
                      <Plus className="h-4 w-4" /> Add a clip slot
                    </button>
                  )}
                  {cloudDirector && (
                    <div className="grid gap-1.5">
                      <div className="flex justify-between text-[11px] text-white/55">
                        <span>Reference clips in all</span>
                        <span className={cn("tabular-nums", refSeconds > MOTION_LIMITS.directorReferenceSeconds + 0.05 ? "text-red-300" : "text-white/75")}>
                          {secs(refSeconds)} of {MOTION_LIMITS.directorReferenceSeconds} s
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div className={cn("h-full rounded-full", refSeconds > MOTION_LIMITS.directorReferenceSeconds + 0.05 ? "bg-red-400" : "bg-mint-400")} style={{ width: `${Math.min(100, (refSeconds / MOTION_LIMITS.directorReferenceSeconds) * 100)}%` }} />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </DropArea>
          </Card>

          {/* Director: settings, looks and the camera clip */}
          {director && (
            <>
              {(
                [
                  [places, "Settings", MapPin, `Where it happens: up to ${MOTION_LIMITS.places} pictures of the place.`, MOTION_LIMITS.places],
                  [styles, "Looks", Palette, `Up to ${MOTION_LIMITS.styles} pictures whose colour, light and style the shot should match.`, MOTION_LIMITS.styles],
                ] as const
              ).map(([slots, what, Icon, text, max]) => (
                <Card key={what}>
                  <CardHeader icon={<Icon className="h-4 w-4" />} title={what} subtitle={`${text} Optional.${ownDirector && what === "Looks" ? ` ${ENGINE_LABEL.engine} leaves these out; describe the look in the direction instead.` : ""}`} action={<UploadButton kind="image" busy={!!uploading[what]} onFiles={(f) => addTo(slots, "image", f, max, what)} />} />
                  <DropArea kind="image" multiple onFiles={(f) => addTo(slots, "image", f, max, what)} className="rounded-b-2xl">
                    {() => (
                      <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2">
                        {slots.list.map((p) => {
                          const n = filledIndex(slots.list, p.key);
                          const title = p.mediaId ? `${what === "Settings" ? "Setting" : "Look"} ${n + 1}` : `New ${what === "Settings" ? "setting" : "look"}`;
                          return (
                            <PictureSlot
                              key={p.key}
                              title={title}
                              item={byId.get(p.mediaId)}
                              library={library}
                              value={p.mediaId}
                              uploading={!!uploading[p.key]}
                              onPick={(id) => pickInto(slots, putPic, p.key, id)}
                              onFiles={(f) => addTo(slots, "image", f, max, what, p.key)}
                              onRemove={slots.list.length > 1 ? () => slots.remove(p.key) : p.mediaId ? () => slots.patch(p.key, (s) => ({ ...s, mediaId: "" })) : undefined}
                            />
                          );
                        })}
                        {slots.list.length < max && (
                          <button type="button" onClick={slots.add} className="flex min-h-[124px] items-center justify-center gap-2 rounded-2xl border border-dashed border-white/12 text-sm text-white/50 transition hover:border-mint-400/50 hover:text-white/80">
                            <Plus className="h-4 w-4" /> Add a slot
                          </button>
                        )}
                      </div>
                    )}
                  </DropArea>
                </Card>
              ))}

              <Card>
                <CardHeader
                  icon={<Camera className="h-4 w-4" />}
                  title="Camera clip"
                  subtitle={
                    ownDirector
                      ? `Optional, for the cloud Director: a clip whose camera movement the shot copies. ${ENGINE_LABEL.engine} keeps the motion clip's own camera.`
                      : "Optional: a clip whose camera movement the shot copies (a push in, an orbit, a drone rise). Without one, pick a camera move on the right."
                  }
                />
                <div className="p-4">
                  <ClipSlot
                    title={cam.mediaId ? "Camera clip" : "No camera clip"}
                    clip={cam}
                    item={byId.get(cam.mediaId)}
                    library={library}
                    bounds={camBounds}
                    uploading={!!uploading.camera}
                    onPick={(id) => setCam({ mediaId: id, start: 0, length: 0, duration: 0 })}
                    onFiles={async (f) => {
                      const [m] = await upload(f.slice(0, 1), "video", "camera");
                      if (m) setCam({ mediaId: m.id, start: 0, length: 0, duration: 0 });
                    }}
                    onTrim={(t) =>
                      setCam((c) => {
                        const start = t.start ?? c.start;
                        const length = t.length ?? c.length;
                        return { ...c, start, length: c.duration > 0 ? floorTenth(Math.min(length, c.duration - start)) : length };
                      })
                    }
                    onDuration={(d) => setCam((c) => (c.duration > 0 && d < 0 ? c : fitTrim({ ...c, duration: d }, camBounds, 8)))}
                    onRemove={cam.mediaId ? () => setCam({ mediaId: "", start: 0, length: 0, duration: 0 }) : undefined}
                  />
                </div>
              </Card>
            </>
          )}

          {/* Soundtrack */}
          <Card>
            <CardHeader
              icon={<Music className="h-4 w-4" />}
              title="Soundtrack"
              subtitle={
                director
                  ? nativeSound && cloudDirector
                    ? "Optional. With Vueio's own sound on, the soundtrack guides the shot's timing and sound."
                    : "Optional. Plays under the finished shot, faded out at the end."
                  : "Optional. Plays under the video with every shot cut together, in place of the clips' own sound. Each clip is also saved on its own."
              }
              action={
                <UploadButton
                  kind="audio"
                  busy={!!uploading.soundtrack}
                  label="Upload"
                  onFiles={async (f) => {
                    const [m] = await upload(f.slice(0, 1), "audio", "soundtrack");
                    if (m) setSoundtrack(m.id);
                  }}
                />
              }
            />
            <div className="grid gap-3 p-4">
              <div className="flex gap-2">
                <div className="min-w-0 flex-1">
                  <LibrarySelect library={library} kind="audio" value={soundtrack} onChange={setSoundtrack} />
                </div>
                {soundtrack && (
                  <Button size="icon" variant="ghost" onClick={() => setSoundtrack("")} aria-label="Remove the soundtrack">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
              {byId.get(soundtrack) && <audio src={byId.get(soundtrack)!.url} controls preload="metadata" className="w-full" />}
            </div>
          </Card>
        </div>

        {/* Right column: engine, controls and the price */}
        <div className="grid min-w-0 content-start gap-6">
          {info?.setup && (
            <div className="flex gap-2.5 rounded-2xl border border-gold-300/30 bg-gold-300/10 p-4 text-xs leading-relaxed text-white/80">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" />
              <div>
                <div className="mb-1 font-semibold text-gold-200">Only admins see this</div>
                {info.setup}
              </div>
            </div>
          )}

          <Card>
            <CardHeader icon={<Sparkles className="h-4 w-4" />} title="Engine" subtitle={workflow === "transfer" ? "Who films the motion transfer." : workflow === "swap" ? "Who films the character swap." : "Who films the Director shot."} />
            <div className="grid gap-2 p-4">
              {workflow === "transfer" ? (
                ENGINES.map((e) => {
                  const id = e.id === "auto" ? engineOf({ workflow: "transfer", engine: "auto" }, avail) : e.id;
                  const on = engineOn(id, avail);
                  return (
                    <button key={e.id} type="button" aria-pressed={engine === e.id} onClick={() => setEngine(e.id)} className={cn("rounded-xl border p-3 text-left transition", engine === e.id ? "border-mint-400 bg-mint-400/10" : "border-white/10 bg-white/[0.03] hover:border-white/20")}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white">{e.id === "auto" ? `Auto · ${ENGINE_LABEL[id]}` : ENGINE_LABEL[e.id]}</span>
                        {info && <Badge tone={on ? "mint" : "neutral"}>{on ? "Ready" : "Not on yet"}</Badge>}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-white/55">{e.text}</p>
                      <p className="mt-1.5 text-[11px] font-medium text-gold-200/90">{rateText(id)}</p>
                    </button>
                  );
                })
              ) : (
                (["auto", "engine"] as const).map((choice) => {
                  const id = choice === "auto" ? engineOf({ workflow, engine: "auto" }, avail) : "engine";
                  const on = id === "engine" ? avail.engine && avail.engineSwap : avail.cloud;
                  const picked = choice === "engine" ? engine === "engine" : engine !== "engine";
                  return (
                    <button key={choice} type="button" aria-pressed={picked} onClick={() => setEngine(choice)} className={cn("rounded-xl border p-3 text-left transition", picked ? "border-mint-400 bg-mint-400/10" : "border-white/10 bg-white/[0.03] hover:border-white/20")}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white">{choice === "auto" ? `Auto · ${ENGINE_LABEL[id]}` : ENGINE_LABEL.engine}</span>
                        {info && <Badge tone={on ? "mint" : "neutral"}>{on ? "Ready" : "Not on yet"}</Badge>}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-white/55">{OWN_ENGINE_TEXT[workflow][choice]}</p>
                      <p className="mt-1.5 text-[11px] font-medium text-gold-200/90">{rateText(id)}</p>
                    </button>
                  );
                })
              )}
            </div>
          </Card>

          <Card>
            <CardHeader icon={<SlidersHorizontal className="h-4 w-4" />} title="Motion control" subtitle="How the shots are filmed and finished." />
            <div className="grid gap-4 p-4">
              {qualities && (
                <Group label="Quality">
                  <Segmented value={quality} options={qualities} onChange={setQuality} />
                </Group>
              )}
              {engineId === "pro" && (
                <Group label="Character faces" hint="sets how long a clip can be">
                  <Segmented
                    value={orientation}
                    options={[
                      ["clip", "Like the clip · ≤30 s"],
                      ["picture", "Like the picture · ≤10 s"],
                    ]}
                    onChange={setOrientation}
                  />
                </Group>
              )}
              {(engineId === "pro" || engineId === "fast" || (cloudDirector && !cam.mediaId)) && (
                <Field label="Camera">
                  <Select value={camera} onChange={(e) => setCamera(e.target.value as CameraMove)}>
                    {CAMERA_MOVES.map((m) => (
                      <option key={m} value={m}>
                        {m === "follow" && director ? "Vueio chooses" : CAMERA_LABEL[m]}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
              {ownDirector && (
                <Group label="Shot length" hint={`follows the first motion clip, up to ${ENGINE_SECONDS} s`}>
                  <p className="text-sm tabular-nums text-white/85">{plan.seconds > 0 ? secs(plan.seconds) : "Add a motion clip"}</p>
                </Group>
              )}
              {cloudDirector && (
                <Range label="Shot length" value={seconds} min={MOTION_LIMITS.directorSeconds.min} max={MOTION_LIMITS.directorSeconds.max} step={1} onChange={setSeconds} show={`${seconds} s`} />
              )}
              <Group label="Frame" hint={frame === "auto" ? (cloudDirector ? "Vueio picks the shape" : ownDirector ? "the shot keeps the clip's shape" : "each shot keeps its shape") : "every shot in this shape"}>
                <Segmented value={frame} options={FRAMES} onChange={setFrame} />
              </Group>
              {cloudDirector ? (
                <ToggleRow title="Vueio's own sound" text="Effects, ambience and music made with the shot." checked={nativeSound} onChange={setNativeSound} />
              ) : ownDirector ? (
                <ToggleRow title="Keep the clip's sound" text={soundtrack ? "Your soundtrack plays under the shot instead." : "Music and voices from the motion clip stay under the shot."} checked={keepSound && !soundtrack} onChange={setKeepSound} disabled={!!soundtrack} />
              ) : (
                <ToggleRow title="Keep the clips' sound" text="Music and voices from each clip stay under its shot." checked={keepSound} onChange={setKeepSound} />
              )}
              {!director && filledClips.length > 1 && (
                <ToggleRow title="Cut them together" text={soundtrack ? "Always on with a soundtrack." : "Also save one video with every shot in slot order."} checked={join || !!soundtrack} onChange={setJoin} disabled={!!soundtrack} />
              )}
              {words ? (
                <Field label="Direction" hint={`${direction.length}/${MOTION_LIMITS.direction}`}>
                  <Textarea
                    rows={director ? 6 : 3}
                    value={direction}
                    maxLength={MOTION_LIMITS.direction}
                    onChange={(e) => setDirection(e.target.value)}
                    placeholder={
                      director
                        ? "e.g. Mia and Theo dance a slow tango through a rainy neon street at night, cinematic and romantic. Call characters by the names you gave them."
                        : "Optional, e.g. on a rooftop at golden hour, warm light, wind in the hair"
                    }
                  />
                </Field>
              ) : (
                <p className="text-[11px] leading-relaxed text-white/55">{ENGINE_LABEL[engineId]} follows your pictures and clips; it takes no written direction.</p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader icon={<Wand2 className="h-4 w-4" />} title="Your shoot" subtitle={info ? `On ${ENGINE_LABEL[plan.engine]}` : "Checking which engines are on…"} />
            <div className="grid gap-3 p-4">
              {director ? (
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-white/70">
                    {ownDirector
                      ? `One shot from ${plural(Math.min(ENGINE_DIRECTOR_PICTURES, req.characters.length + req.places.length), "picture")} and the first motion clip`
                      : `One shot from ${plural(req.characters.length + req.places.length + req.styles.length, "picture")} and ${plural(req.clips.length + (req.cameraClip ? 1 : 0), "clip")}`}
                  </span>
                  <span className="shrink-0 tabular-nums text-white/85">{ownDirector ? secs(plan.seconds) : `${seconds} s`}</span>
                </div>
              ) : plan.shots.length ? (
                <ul className="grid gap-1.5">
                  {plan.shots.map((s, i) => (
                    <li key={i} className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate text-white/70">
                        Clip {i + 1}
                        {req.characters[s.clip.character] ? ` · ${req.characters[s.clip.character].name || `Character ${s.clip.character + 1}`}` : ""}
                      </span>
                      <span className="shrink-0 tabular-nums text-white/60">{secs(s.seconds)}</span>
                      <span className="w-20 shrink-0 text-right tabular-nums text-white/85">{s.credits} credits</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-white/50">Add characters and clips to see the price.</p>
              )}
              {makesCut && <p className="text-xs text-white/50">Plus one video with {filledClips.length > 1 ? "every shot cut together" : "the soundtrack under the shot"}, at no extra cost.</p>}
              <div className="flex items-baseline justify-between border-t border-white/[0.06] pt-3">
                <span className="text-sm text-white/70">Total</span>
                <span className="text-lg font-semibold tabular-nums text-white">{plan.credits} credits</span>
              </div>
              {info && !reading && problems.length > 0 && (
                <ul className="grid gap-1.5 rounded-xl border border-gold-300/25 bg-gold-300/[0.07] p-3 text-xs leading-relaxed text-white/80">
                  {problems.map((p) => (
                    <li key={p} className="flex gap-2">
                      <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-300" />
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              )}
              {info && !reading && plan.notes.length > 0 && (
                <ul className="grid gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs leading-relaxed text-white/70">
                  {plan.notes.map((n) => (
                    <li key={n} className="flex gap-2">
                      <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-300" />
                      <span>{n}</span>
                    </li>
                  ))}
                </ul>
              )}
              {reading && (
                <p className="flex items-center gap-2 text-xs text-white/50">
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> Reading your clips…
                </p>
              )}
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs leading-relaxed text-white/70">
                <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-mint-400" />
                <span>I own these pictures, clips and sounds, or have permission from everyone in them.</span>
              </label>
              <Button variant="primary" size="lg" loading={busy} disabled={!canFilm} onClick={film}>
                {!busy && <Wand2 className="h-4 w-4" />} Film it · {plan.credits} credits
              </Button>
              <p className="text-[11px] leading-relaxed text-white/55">Credits are taken when filming starts. A clip that can&apos;t be filmed gives its credits back, and one that comes out shorter gives back the difference.</p>
            </div>
          </Card>

          <Latest items={library} />
        </div>
      </div>
    </>
  );
}
