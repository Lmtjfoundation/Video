"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clapperboard, ImagePlus, Images, Send, Sparkles, Upload, Volume2 } from "lucide-react";
import { useApp } from "@/lib/store";
import { api } from "@/lib/client";
import { jobStarted } from "@/lib/jobs-client";
import { cn } from "@/lib/utils";
import { Badge, Button, Card, CardHeader, Empty, Field, Input, PageHeader, Switch, Textarea } from "@/components/ui";
import { MediaSelect, useMedia } from "@/components/voice-tools";

type Aspect = "16:9" | "9:16" | "1:1";
type Clip = { id: string; name: string; createdAt: string; size: number; url: string };
type Info = {
  ready: boolean;
  pictures: boolean;
  aspects: Aspect[];
  seconds: { min: number; max: number; default: number };
  credits: { second: number; soundSecond: number; picture: number };
  videos: Clip[];
};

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
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [filming, setFilming] = useState<string | null>(null);
  const filmingRef = useRef<string | null>(null);

  const load = useCallback(() => api<Info>("/api/vueio-video").then(setInfo).catch((e) => toast((e as Error).message, "error")), [toast]);
  useEffect(() => {
    load();
  }, [load]);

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

  async function make() {
    setBusy(true);
    try {
      const r = await api<{ job: { id: string }; credits: number }>("/api/vueio-video", { method: "POST", body: { prompt, aspect, seconds, sound, startMediaId: startId || undefined, endMediaId: endId || undefined, avoid: avoid || undefined } });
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
      <PageHeader title="Vueio Video" subtitle="Type what happens, or start from your own picture. Vueio films it with natural motion and real camera work, with sound and speech if you want them." />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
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
