"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clapperboard, ImagePlus, Images, Plus, Send, Sparkles, Trash2, Type, Upload, Volume2 } from "lucide-react";
import { useApp } from "@/lib/store";
import { api } from "@/lib/client";
import { jobStarted } from "@/lib/jobs-client";
import { cn } from "@/lib/utils";
import { Badge, Button, Card, CardHeader, Empty, Field, Input, PageHeader, Select, Switch, Textarea } from "@/components/ui";
import { MotionWorkspace, WORKFLOWS } from "@/components/motion-workspace";
import type { MotionWorkflow } from "@/lib/motion-plan";
import { MediaSelect, useMedia } from "@/components/voice-tools";

type Aspect = "16:9" | "9:16" | "1:1";
type Clip = { id: string; name: string; createdAt: string; size: number; url: string };
type Info = {
  ready: boolean;
  pictures: boolean;
  aspects: Aspect[];
  seconds: { min: number; max: number; default: number };
  credits: { second: number; soundSecond: number; picture: number };
  refs?: { max: number };
  videos: Clip[];
};

type Mode = "words" | MotionWorkflow;
type Role = "character" | "place" | "look";
type Ref = { key: string; mediaId: string; role: Role; note: string };
const ROLES: [Role, string][] = [["character", "Character"], ["place", "Setting"], ["look", "Look"]];
const ROLE_HINT: Record<Role, string> = { character: "Name, e.g. Mama Lou", place: "e.g. the front porch", look: "e.g. warm film grain" };
let refSeq = 0;
const blankRef = (mediaId = "", role: Role = "character"): Ref => ({ key: `ref${++refSeq}`, mediaId, role, note: "" });
/** Motion modes are labelled for this page: the Director is the one that controls moves and camera from your clips. */
const MOTION_TAB: Record<MotionWorkflow, string> = { transfer: "Motion transfer", swap: "Character swap", director: "Motion control" };

const SHAPES: { id: Aspect; label: string; hint: string }[] = [
  { id: "16:9", label: "Landscape", hint: "YouTube, TV" },
  { id: "9:16", label: "Vertical", hint: "TikTok, Reels, Shorts" },
  { id: "1:1", label: "Square", hint: "Feed posts" },
];

const IDEAS = [
  "A street chef flips shrimp in a flaming pan under neon lights, steam rising. Slow push in. She grins at the camera and says \"Order up!\"",
  "Golden hour on a Louisiana bayou: a tow truck rolls down a dirt road, dust drifting through the light. Wide drone shot slowly tilting down.",
  "A grandmother laughs while braiding her granddaughter's hair on a front porch, wind chimes moving. Handheld close-up, warm afternoon light.",
];

/**
 * Vueio Video: describe a shot, or start from a picture, and Vueio films it, with natural motion, camera work and (if
 * wanted) sound and speech. The clip lands in My Media; when it's ready this page opens it there.
 */
export default function VueioVideo() {
  const { toast, refresh } = useApp();
  const router = useRouter();
  const { items: media, reload: reloadMedia } = useMedia();
  const [info, setInfo] = useState<Info | null>(null);
  const [prompt, setPrompt] = useState("");
  const [aspect, setAspect] = useState<Aspect>("9:16");
  const [seconds, setSeconds] = useState(5);
  const [sound, setSound] = useState(true);
  const [startId, setStartId] = useState("");
  const [endId, setEndId] = useState("");
  const [avoid, setAvoid] = useState("");
  const [mode, setMode] = useState<Mode>("words");
  const [refs, setRefs] = useState<Ref[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [filming, setFilming] = useState<string | null>(null);
  const filmingRef = useRef<string | null>(null);

  const load = useCallback(() => api<Info>("/api/vueio-video").then(setInfo).catch((e) => toast((e as Error).message, "error")), [toast]);
  useEffect(() => {
    load();
  }, [load]);

  // /video?mode=transfer|swap|director opens a motion mode directly.
  useEffect(() => {
    const m = new URLSearchParams(window.location.search).get("mode");
    if (m === "transfer" || m === "swap" || m === "director") setMode(m);
  }, []);
  const pickMode = (m: Mode) => {
    setMode(m);
    const url = new URL(window.location.href);
    if (m === "words") url.searchParams.delete("mode");
    else url.searchParams.set("mode", m);
    window.history.replaceState(null, "", url);
  };

  // When the clip this page started is ready, go straight to it in My Media.
  useEffect(() => {
    const done = (e: Event) => {
      const d = (e as CustomEvent<{ id: string; status: string; href?: string }>).detail;
      if (!d || d.id !== filmingRef.current) return void load();
      filmingRef.current = null;
      setFilming(null);
      if (d.status === "done" && d.href) router.push(d.href);
      else load();
    };
    window.addEventListener("ghostpost:job-done", done);
    return () => window.removeEventListener("ghostpost:job-done", done);
  }, [load, router]);

  const maxRefs = info?.refs?.max ?? 6;
  const usedRefs = refs.filter((r) => r.mediaId);
  const refsOff = !!startId;
  const cost = !info ? null : seconds * (sound ? info.credits.soundSecond : info.credits.second) + (startId ? 0 : info.credits.picture);
  const canPaint = !!info?.pictures;

  async function upload(file: File | undefined, set: (id: string) => void) {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("files", file);
      const res = await fetch("/api/media", { method: "POST", body: fd });
      const data = (await res.json()) as { saved?: { id: string }[]; errors?: string[]; error?: string };
      if (!res.ok || !data.saved?.length) throw new Error(data.error ?? data.errors?.[0] ?? "Upload failed");
      await reloadMedia();
      set(data.saved[0].id);
      toast("Picture added", "success");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setUploading(false);
    }
  }

  /** Uploads several pictures at once into the reference slots: empty slots first, then new ones up to the limit. */
  async function addRefs(files: File[], into?: string) {
    const pics = files.filter((f) => f.type.startsWith("image/"));
    if (files.length > pics.length) toast(`Skipped ${files.length - pics.length} file${files.length - pics.length === 1 ? "" : "s"}: reference slots take pictures.`, "error");
    if (!pics.length) return;
    setUploading(true);
    try {
      const fd = new FormData();
      pics.slice(0, 20).forEach((f) => fd.append("files", f));
      const res = await fetch("/api/media", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { saved?: { id: string; kind: string }[]; errors?: string[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? `Upload failed (${res.status})`);
      data.errors?.forEach((e) => toast(e, "error"));
      const ids = (data.saved ?? []).filter((m) => m.kind === "image").map((m) => m.id);
      if (!ids.length) return;
      await reloadMedia();
      let left = 0;
      setRefs((list) => {
        const next = [...list];
        const queue = [...ids];
        const at = into ? next.findIndex((r) => r.key === into) : -1;
        if (at >= 0) next[at] = { ...next[at], mediaId: queue.shift()! };
        for (let i = 0; i < next.length && queue.length; i++) if (!next[i].mediaId) next[i] = { ...next[i], mediaId: queue.shift()! };
        while (queue.length && next.length < maxRefs) next.push(blankRef(queue.shift()!));
        left = queue.length;
        return next;
      });
      toast(`${ids.length - left} reference picture${ids.length - left === 1 ? "" : "s"} added`, "success");
      if (left) toast(`Reference slots hold up to ${maxRefs}. The other ${left} ${left === 1 ? "picture is" : "pictures are"} in My Media.`, "info");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setUploading(false);
    }
  }
  const patchRef = (key: string, p: Partial<Ref>) => setRefs((l) => l.map((r) => (r.key === key ? { ...r, ...p } : r)));

  async function make() {
    setBusy(true);
    try {
      const r = await api<{ job: { id: string }; credits: number }>("/api/vueio-video", { method: "POST", body: { prompt, aspect, seconds, sound, startMediaId: startId || undefined, endMediaId: endId || undefined, avoid: avoid || undefined, refs: !startId && usedRefs.length ? usedRefs.map(({ mediaId, role, note }) => ({ mediaId, role, note })) : undefined } });
      filmingRef.current = r.job.id;
      setFilming(r.job.id);
      jobStarted();
      refresh();
      toast(`Filming started (${r.credits} credits). You'll be taken to your video when it's ready.`, "success");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function postIt(id: string) {
    try {
      const r = await api<{ href: string }>("/api/media/post", { method: "POST", body: { id } });
      router.push(r.href);
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  const notReady = info && !info.ready;
  return (
    <>
      <PageHeader title="Vueio Video" subtitle="Type what happens, start from your own pictures, or have your characters perform the moves from your own clips. Vueio films it with natural motion and real camera work, with sound and speech if you want them." />
      <div role="tablist" aria-label="How to make the video" className="mb-6 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {([["words", "From words & pictures", "Describe it, with up to " + maxRefs + " reference pictures for your cast, setting and look.", Type] as const, ...WORKFLOWS.map((w) => [w.id, MOTION_TAB[w.id], w.text, w.Icon] as const)]).map(([id, name, text, Icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mode === id}
            onClick={() => pickMode(id)}
            className={cn("flex items-start gap-3 rounded-2xl border p-3 text-left transition", mode === id ? "border-mint-400/70 bg-mint-400/[0.08] shadow-glow" : "border-white/10 bg-white/[0.03] hover:border-white/20")}
          >
            <div className={cn("rounded-xl p-2", mode === id ? "bg-mint-400 text-ink-950" : "bg-white/[0.06] text-mint-300")}>
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white">{name}</div>
              <div className="mt-0.5 hidden text-[11px] leading-relaxed text-white/55 sm:block">{text}</div>
            </div>
          </button>
        ))}
      </div>

      {/* Kept mounted so switching tabs never loses uploaded clips or settings. */}
      <div className={cn(mode === "words" && "hidden")}>
        <MotionWorkspace workflow={mode === "words" ? "transfer" : mode} onWorkflow={pickMode} picker={false} />
      </div>

      <div className={cn("grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]", mode !== "words" && "hidden")}>
        <Card>
          <CardHeader title="New video" subtitle="3 to 15 seconds in full HD. It lands in My Media, ready to post." icon={<Clapperboard className="h-4 w-4" />} action={<Badge tone="mint">Vueio</Badge>} />
          <div className="grid grid-cols-1 gap-5 p-5">
            {notReady && <div className="rounded-xl border border-gold-300/30 bg-gold-300/10 p-3 text-xs text-white/75">Vueio Video isn&apos;t switched on yet. The admin finishes setting it up in Admin → App settings → Integrations.</div>}
            <Field label="What happens" hint="Say who's in it, what they do, how the camera moves and the mood. With sound on, put spoken lines in quotes.">
              <Textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={2500} rows={5} placeholder={IDEAS[0]} />
            </Field>
            <div className="flex flex-wrap gap-2">
              {IDEAS.map((idea) => (
                <button key={idea} type="button" onClick={() => setPrompt(idea)} className="focus-ring rounded-full bg-white/[0.04] px-3 py-1.5 text-left text-[12px] text-white/70 ring-1 ring-white/10 hover:text-white">
                  <Sparkles className="mr-1 inline h-3 w-3 text-mint-300" />
                  {idea.split(/[.:]/)[0]}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Start from a picture" hint={startId ? "The video starts on this picture." : canPaint ? "Optional: without one, Vueio paints the opening frame from your words." : "Choose or upload a picture to start from."}>
                <div className="flex gap-2">
                  <MediaSelect items={media} kinds={["image"]} value={startId} onChange={setStartId} empty={canPaint ? "Vueio paints it" : "No pictures yet"} />
                  <label className="focus-ring inline-flex h-10 shrink-0 cursor-pointer items-center rounded-xl px-3 text-white/70 ring-1 ring-white/15 hover:text-white" title="Upload a picture">
                    <Upload className="h-4 w-4" />
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={(e) => { void upload(e.target.files?.[0], setStartId); e.target.value = ""; }} />
                  </label>
                </div>
              </Field>
              <Field label="End on a picture" hint="Optional: the video moves toward this picture.">
                <MediaSelect items={media} kinds={["image"]} value={endId} onChange={setEndId} empty="No pictures yet" />
              </Field>
            </div>

            <div
              className={cn("rounded-xl p-3 ring-1 transition-colors", dragging ? "bg-mint-400/[0.08] ring-mint-400/50" : "bg-white/[0.02] ring-white/10", refsOff && "opacity-60")}
              onDragOver={(e) => { if (refsOff) return; e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); if (!refsOff) void addRefs(Array.from(e.dataTransfer.files)); }}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white">Reference pictures <span className="text-white/50">{usedRefs.length}/{maxRefs}</span></div>
                  <p className="mt-0.5 text-xs text-white/55">
                    {refsOff
                      ? "Your starting picture opens the clip, so references aren't used. Clear it to paint the opening frame from your references."
                      : "Optional: your characters, the setting and the look. Vueio paints the opening frame from them, then films it. Drop several pictures at once."}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <label className={cn("focus-ring inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs text-white/75 ring-1 ring-white/15 hover:text-white", (refsOff || uploading || usedRefs.length >= maxRefs) && "pointer-events-none opacity-50")}>
                    <Upload className="h-3.5 w-3.5" /> Upload pictures
                    <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={refsOff || uploading || usedRefs.length >= maxRefs} onChange={(e) => { void addRefs(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
                  </label>
                  <Button variant="secondary" size="sm" disabled={refsOff || refs.length >= maxRefs} onClick={() => setRefs((l) => [...l, blankRef("", l.some((r) => r.role === "character") ? "place" : "character")])}>
                    <Plus className="h-3.5 w-3.5" /> Add slot
                  </Button>
                </div>
              </div>
              {refs.length > 0 && (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {refs.map((r, i) => {
                    const pic = media.find((m) => m.id === r.mediaId);
                    return (
                      <div key={r.key} className="flex gap-3 rounded-xl bg-ink-950/60 p-2.5 ring-1 ring-white/10">
                        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-white/[0.04] ring-1 ring-white/10">
                          {pic ? <img src={pic.url} alt={`Reference ${i + 1}`} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-white/50"><ImagePlus className="h-5 w-5" /></div>}
                        </div>
                        <div className="grid min-w-0 flex-1 gap-1.5">
                          <div className="flex items-center gap-1.5">
                            <span className="min-w-0 flex-1 text-xs font-semibold text-white/70">Reference {i + 1}</span>
                            <label className="focus-ring inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-white/60 ring-1 ring-white/15 hover:text-white" title="Upload into this slot">
                              <Upload className="h-3.5 w-3.5" />
                              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={refsOff || uploading} onChange={(e) => { void addRefs(Array.from(e.target.files ?? []), r.key); e.target.value = ""; }} />
                            </label>
                            <button type="button" onClick={() => setRefs((l) => l.filter((x) => x.key !== r.key))} className="focus-ring inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/50 ring-1 ring-white/15 hover:text-rose-300" aria-label={`Remove reference ${i + 1}`}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <Select value={r.role} onChange={(e) => patchRef(r.key, { role: e.target.value as Role })} disabled={refsOff} aria-label={`Reference ${i + 1} is a`}>
                            {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                          </Select>
                          <MediaSelect items={media} kinds={["image"]} value={r.mediaId} onChange={(id) => patchRef(r.key, { mediaId: id })} empty="Pick from My Media" />
                          <Input value={r.note} onChange={(e) => patchRef(r.key, { note: e.target.value })} maxLength={80} placeholder={ROLE_HINT[r.role]} disabled={refsOff} className="h-8 text-xs" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <Field label="Shape">
              <div className="grid grid-cols-3 gap-2">
                {SHAPES.map((s) => (
                  <button key={s.id} type="button" onClick={() => setAspect(s.id)} className={cn("focus-ring rounded-xl px-3 py-2.5 text-left ring-1 transition-colors", aspect === s.id ? "bg-mint-400/15 text-white ring-mint-400/40" : "bg-white/[0.03] text-white/70 ring-white/10 hover:text-white")}>
                    <span className="block text-sm font-medium">{s.label} <span className="text-white/60">{s.id}</span></span>
                    <span className="block text-[11px] text-white/50">{s.hint}</span>
                  </button>
                ))}
              </div>
            </Field>

            <Field label={`Length: ${seconds} seconds`}>
              <input type="range" min={info?.seconds.min ?? 3} max={info?.seconds.max ?? 15} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} className="mt-2 w-full accent-mint-400" aria-label="Length in seconds" />
            </Field>

            <div className="flex items-start gap-3 rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/10">
              <Switch checked={sound} onChange={setSound} label="Sound and speech" />
              <span className="text-sm">
                <span className="flex items-center gap-1.5 font-medium text-white"><Volume2 className="h-3.5 w-3.5 text-mint-300" /> Sound and speech</span>
                <span className="mt-0.5 block text-xs text-white/55">Natural sound for the scene, and voices that say any lines in quotes, in sync. Turn off for a silent clip to put your own voiceover or music on.</span>
              </span>
            </div>

            <Field label="Keep out (optional)" hint="Things you don't want in the shot.">
              <Input value={avoid} onChange={(e) => setAvoid(e.target.value)} maxLength={400} placeholder="e.g. crowds, cars, smoke" />
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-white/55">{cost === null ? "…" : `${cost} credits`} · usually 3–7 minutes · credits come back if it can&apos;t be made</p>
              <Button variant="primary" size="lg" loading={busy} disabled={!info?.ready || !!filming || prompt.trim().length < 8 || (!startId && !canPaint)} onClick={make}>
                <Clapperboard className="h-4 w-4" /> Make video
              </Button>
            </div>
            {filming && (
              <div className="rounded-xl border border-mint-400/25 bg-mint-400/[0.06] p-3 text-sm text-white/80">
                Filming now. You can keep working or leave this page: the jobs tray shows progress, and you&apos;ll be taken to your video in My Media when it&apos;s ready.
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Your videos" subtitle="Newest first. Every one is also in My Media." icon={<Images className="h-4 w-4" />} action={<Link href="/media" className="shrink-0 whitespace-nowrap text-xs text-mint-300 hover:underline">My Media →</Link>} />
          {info?.videos.length ? (
            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {info.videos.map((v) => (
                <div key={v.id} className="overflow-hidden rounded-xl bg-ink-950 ring-1 ring-white/10">
                  <video src={`${v.url}#t=0.1`} controls playsInline preload="metadata" className="aspect-video w-full bg-black object-contain" />
                  <div className="flex items-center gap-2 p-2">
                    <span className="min-w-0 flex-1 truncate text-[11px] text-white/50">{new Date(v.createdAt).toLocaleString()}</span>
                    <Link href={`/media?play=${v.id}`} className="rounded-lg px-2 py-1 text-[11px] text-white/70 ring-1 ring-white/15 hover:text-white">Open</Link>
                    <button type="button" onClick={() => postIt(v.id)} className="inline-flex items-center gap-1 rounded-lg bg-mint-400/15 px-2 py-1 text-[11px] font-semibold text-mint-200 hover:bg-mint-400/25">
                      <Send className="h-3 w-3" /> Post it
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Empty icon={<ImagePlus className="h-6 w-6" />} title="No videos yet" body="Your first video shows up here and in My Media as soon as it's filmed." />
          )}
        </Card>
      </div>
    </>
  );
}
