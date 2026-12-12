"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clapperboard, Film, ScanSearch, Trash2, Upload } from "lucide-react";
import { useApp } from "@/lib/store";
import { api } from "@/lib/client";
import { Badge, Button, Card, CardHeader, Empty, Field, PageHeader, Select, Textarea } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { VideoStudy } from "@/lib/video-study";

type Study = {
  id: string;
  name: string;
  state: string;
  progress?: string;
  credits: number;
  refunded?: boolean;
  error?: string;
  createdAt: string;
  study?: VideoStudy;
  brief?: string;
  length?: string;
  aspect?: string;
};
type Data = {
  ready: boolean;
  creditsPerMinute: number;
  maxMinutes: number;
  videos: { id: string; name: string; durationSec: number | null }[];
  studies: Study[];
};

const finished = (s: Study) => s.state === "Processed" || s.state === "Failed";
const t = (x: number) => (x >= 60 ? `${Math.floor(x / 60)}:${String(Math.round(x % 60)).padStart(2, "0")}` : `${Math.round(x * 10) / 10}s`);
const pct = (x: number) => `${Math.round(x * 100)}%`;

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-white/[0.04] px-3 py-2.5 ring-1 ring-inset ring-white/[0.06]">
      <p className="text-[11px] uppercase tracking-wide text-white/55">{label}</p>
      <p className="mt-0.5 text-base font-semibold tabular-nums text-white">{value}</p>
    </div>
  );
}

function Chips({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-white/50">{title}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((x) => (
          <Badge key={x}>{x}</Badge>
        ))}
      </div>
    </div>
  );
}

function StudyCard({ s, onDelete, onMake }: { s: Study; onDelete: () => void; onMake: (idea: string) => void }) {
  const [idea, setIdea] = useState("");
  const [lines, setLines] = useState(false);
  // Key frames that didn't load (Video Indexer unreachable, or the video deleted there) show as plain tiles.
  const [missing, setMissing] = useState<Set<string>>(() => new Set());
  const v = s.study;
  // Key frames keep the reference's own shape: tall for a phone video, wide for a widescreen one.
  const frame = v?.width && v.height && v.width >= v.height ? "aspect-video w-40" : "aspect-[9/16] w-24";
  return (
    <Card>
      <CardHeader
        title={s.name}
        icon={<Film className="h-4 w-4" />}
        subtitle={new Date(s.createdAt).toLocaleString()}
        action={
          <div className="flex items-center gap-2">
            {s.state === "Processed" ? <Badge tone="mint">Studied</Badge> : s.state === "Failed" ? <Badge tone="red">Failed{s.refunded ? " · credits back" : ""}</Badge> : <Badge tone="sky">Studying{s.progress ? ` ${s.progress}` : "…"}</Badge>}
            {finished(s) && (
              <Button size="sm" variant="ghost" onClick={onDelete} aria-label="Delete this study">
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        }
      />
      <div className="space-y-5 p-5">
        {s.state === "Failed" && <p className="text-sm text-red-300">{s.error}</p>}
        {!finished(s) && <p className="text-sm text-white/55">Video Indexer is watching it: shots, scenes, speech, on-screen text and sound. A one-minute video usually takes a few minutes.</p>}
        {v && (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Length" value={t(v.duration)} />
              <Stat label="Shots" value={v.shots.length} />
              <Stat label="Average shot" value={t(v.avgShot)} />
              <Stat label="Cuts a minute" value={Math.round(v.cutsPerMinute)} />
              <Stat label="Hook (first shot)" value={t(v.hook)} />
              <Stat label="First line" value={v.firstLine === null ? "None" : t(v.firstLine)} />
              <Stat label="Words a minute" value={v.wordsPerMinute ?? "—"} />
              <Stat label="Speakers" value={v.speakers} />
            </div>
            <div>
              <p className="mb-1.5 text-xs font-medium text-white/50">Shot sizes</p>
              <div className="flex h-2.5 overflow-hidden rounded-full bg-white/[0.06]" role="img" aria-label={`${pct(v.shotSizes.closeUp)} close-ups, ${pct(v.shotSizes.medium)} medium, ${pct(v.shotSizes.wide)} wide`}>
                <div className="bg-mint-400" style={{ width: pct(v.shotSizes.closeUp) }} />
                <div className="bg-sky-400" style={{ width: pct(v.shotSizes.medium) }} />
                <div className="bg-violet-400" style={{ width: pct(v.shotSizes.wide) }} />
              </div>
              <p className="mt-1.5 text-xs text-white/50">
                <span className="text-mint-300">{pct(v.shotSizes.closeUp)} close-ups</span> · <span className="text-sky-300">{pct(v.shotSizes.medium)} medium</span> · <span className="text-violet-300">{pct(v.shotSizes.wide)} wide</span>
              </p>
            </div>
            {v.shots.some((x) => x.thumb) && (
              <div>
                <p className="mb-1.5 text-xs font-medium text-white/50">Shot by shot · when it starts · how long it holds</p>
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {v.shots.slice(0, 40).map((x, i) => (
                    <figure key={`${x.start}-${i}`} className={cn("shrink-0", frame.split(" ")[1])} title={`Shot ${i + 1}: starts at ${t(x.start)}, holds ${t(x.end - x.start)}`}>
                      {x.thumb && !missing.has(x.thumb) ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`/api/video-indexer/thumb?id=${encodeURIComponent(s.id)}&t=${encodeURIComponent(x.thumb)}`}
                          alt={`Shot ${i + 1}`}
                          loading="lazy"
                          onError={() => setMissing((m) => new Set(m).add(x.thumb as string))}
                          className={cn("rounded-lg bg-white/[0.04] object-cover", frame)}
                        />
                      ) : (
                        <div className={cn("rounded-lg bg-white/[0.04]", frame)} />
                      )}
                      <figcaption className="mt-1 text-[11px] tabular-nums text-white/55">
                        {t(x.start)} · {t(x.end - x.start)}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Chips title="Sounds" items={v.sounds} />
              <Chips title="Emotions" items={v.emotions} />
              <Chips title="Topics" items={v.topics} />
              <Chips title="Keywords" items={v.keywords} />
            </div>
            {v.onScreenText.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-medium text-white/50">On-screen text{v.episodeCards ? " · uses season and episode cards" : ""}</p>
                <ul className="space-y-1 text-sm text-white/70">
                  {v.onScreenText.slice(0, 8).map((o) => (
                    <li key={o.text}>
                      <span className="mr-2 tabular-nums text-white/55">{t(o.start)}</span>
                      {o.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {v.lines.length > 0 && (
              <div>
                <button type="button" className="text-xs font-medium text-white/50 underline-offset-4 hover:text-white hover:underline" onClick={() => setLines((x) => !x)}>
                  {lines ? "Hide" : "Show"} the transcript ({v.lines.length} lines)
                </button>
                {lines && (
                  <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto pr-2 text-sm text-white/70">
                    {v.lines.map((l, i) => (
                      <li key={i}>
                        <span className="mr-2 tabular-nums text-white/55">{t(l.start)}</span>
                        {l.text}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {s.brief && (
              <div className="space-y-3 rounded-xl bg-white/[0.03] p-4 ring-1 ring-inset ring-white/[0.06]">
                <p className="text-sm font-medium text-white">Make an original episode in this format</p>
                <pre className="whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-white/65">{s.brief}</pre>
                <Field label="Your story" hint="Who, where and what goes wrong. Leave it empty and the writer invents one.">
                  <Textarea rows={3} maxLength={1500} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="Four friends try to win back their grandmother's food truck before Labor Day." />
                </Field>
                <Button variant="primary" onClick={() => onMake(idea)}>
                  <Clapperboard className="h-4 w-4" /> Open in Episode Studio
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </Card>
  );
}

export default function StudyPage() {
  const toast = useApp((s) => s.toast);
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [mediaId, setMediaId] = useState("");
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const polling = useRef(false);

  const load = useCallback(async () => {
    try {
      const d = await api<Data>("/api/video-indexer");
      setData(d);
      setMediaId((m) => m || d.videos[0]?.id || "");
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }, [toast]);
  useEffect(() => {
    void load();
  }, [load]);

  // Studies in progress: ask Video Indexer every 10 seconds until they're done.
  useEffect(() => {
    const open = data?.studies.filter((s) => !finished(s)) ?? [];
    if (!open.length) return;
    const timer = setInterval(async () => {
      if (polling.current) return;
      polling.current = true;
      try {
        const fresh = await Promise.all(open.map((s) => api<{ study: Study }>(`/api/video-indexer?id=${encodeURIComponent(s.id)}`).then((r) => r.study, () => s)));
        setData((d) => (d ? { ...d, studies: d.studies.map((s) => fresh.find((f) => f.id === s.id) ?? s) } : d));
      } finally {
        polling.current = false;
      }
    }, 10_000);
    return () => clearInterval(timer);
  }, [data?.studies]);

  const chosen = data?.videos.find((v) => v.id === mediaId);
  const minutes = chosen?.durationSec ? Math.max(1, Math.ceil(chosen.durationSec / 60)) : 1;

  async function start() {
    setBusy(true);
    try {
      const r = await api<{ study: Study }>("/api/video-indexer", { body: { action: "start", mediaId, rights } });
      setData((d) => (d ? { ...d, studies: [r.study, ...d.studies] } : d));
      toast("Video Indexer is studying it. This page updates by itself.", "success");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    try {
      await api("/api/video-indexer", { body: { action: "delete", id } });
      setData((d) => (d ? { ...d, studies: d.studies.filter((s) => s.id !== id) } : d));
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  function make(s: Study, idea: string) {
    const prompt = [idea.trim(), s.brief ?? ""].filter(Boolean).join("\n\n").slice(0, 4000);
    router.push(`/episodes?${new URLSearchParams({ prompt, ...(s.length ? { length: s.length } : {}), ...(s.aspect ? { aspect: s.aspect } : {}) })}`);
  }

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Study a Video" subtitle="Azure AI Video Indexer studies how a video is made: its rhythm, hook, shot sizes and pacing. Then Episode Studio makes an original episode the same way." />
      {data && !data.ready && (
        <Card className="mb-5">
          <div className="p-5 text-sm text-white/70">
            <p className="font-medium text-white">Video Indexer isn&apos;t connected yet.</p>
            <p className="mt-1">The app&apos;s owner adds an Azure AI Video Indexer account in Admin → Integrations, and studies open up here.</p>
          </div>
        </Card>
      )}
      <Card className="mb-6">
        <CardHeader title="Study a video" icon={<ScanSearch className="h-4 w-4" />} subtitle="Use your own videos, or ones you have permission to use. Vueio takes the format only, never the story, characters, words or music." />
        <div className="space-y-4 p-5">
          {data && data.videos.length === 0 ? (
            <Empty
              icon={<Upload className="h-5 w-5" />}
              title="No videos in your Media Library yet"
              body="Upload the video you want studied to My Media first."
              action={
                <Link href="/media">
                  <Button variant="primary">Open My Media</Button>
                </Link>
              }
            />
          ) : (
            <>
              <Field label="Video" hint={<Link href="/media" className="underline underline-offset-4">Upload another in My Media</Link>}>
                <Select value={mediaId} onChange={(e) => setMediaId(e.target.value)} disabled={!data}>
                  {(data?.videos ?? []).map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                      {v.durationSec ? ` · ${t(v.durationSec)}` : ""}
                    </option>
                  ))}
                </Select>
              </Field>
              <label className="flex items-start gap-2.5 text-sm text-white/70">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-mint-400" checked={rights} onChange={(e) => setRights(e.target.checked)} />
                <span>I own this video or have permission to use it.</span>
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary" loading={busy} disabled={!data?.ready || !mediaId || !rights} onClick={start}>
                  <ScanSearch className="h-4 w-4" /> Study this video
                </Button>
                <p className="text-xs text-white/55">
                  {data ? `${data.creditsPerMinute} credits for each started minute (this one: ${data.creditsPerMinute * minutes}), up to ${data.maxMinutes} minutes. Credits come back if it fails.` : ""}
                </p>
              </div>
            </>
          )}
        </div>
      </Card>
      <div className="space-y-5">
        {(data?.studies ?? []).map((s) => (
          <StudyCard key={s.id} s={s} onDelete={() => remove(s.id)} onMake={(idea) => make(s, idea)} />
        ))}
      </div>
    </div>
  );
}
