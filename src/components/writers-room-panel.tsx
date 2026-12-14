"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpenText, Copy, Download, Feather, Trash2 } from "lucide-react";
import { useApp } from "@/lib/store";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import { Badge, Button, Card, CardHeader, Field, Select, Textarea } from "@/components/ui";
import { allSrShots, lockedLook, shotPrompt, toMarkdown, totalSeconds, type ShowrunnerKind, type ShowrunnerPackage } from "@/lib/showrunner/doc";
import type { EpisodeAspect } from "@/lib/episode-studio/plan";
import { MatureVideoSwitch, useMatureVideoOn } from "@/components/mature-video-switch";

type Summary = { id: string; kind: ShowrunnerKind; title: string; logline: string; shots: number; seconds: number; aspect: string; mature?: boolean; createdAt: string };
type Info = { packages: Summary[]; lengths: { id: string; label: string; credits: { video: number; series: number } }[]; max: number };
export type WritersRoomAction = { label: string; icon?: React.ReactNode; run: (p: ShowrunnerPackage) => void | Promise<void> };

const TABS = ["Writers Room & Beat Sheet", "Character & Location Bible", "Script", "Shot-by-Shot Video Prompts"] as const;

/**
 * The Writers Room, inside a video or series tool: a basic idea in; the beat sheet, the character and location bible,
 * the script and a standalone, artifact-safe video prompt for every shot out. `actions` hand the package to the page
 * it sits on (fill Video Lab's idea, Series Studio's premise, or film it in Episode Studio).
 */
export function WritersRoomPanel({ defaultKind, seed, actions = [], className }: { defaultKind: ShowrunnerKind; seed?: string; actions?: WritersRoomAction[]; className?: string }) {
  const { toast, refresh } = useApp();
  const [info, setInfo] = useState<Info | null>(null);
  const [prompt, setPrompt] = useState("");
  const [kind, setKind] = useState<ShowrunnerKind>(defaultKind);
  const [length, setLength] = useState("short");
  const [aspect, setAspect] = useState<EpisodeAspect>("9:16");
  const [pkg, setPkg] = useState<ShowrunnerPackage | null>(null);
  const [tab, setTab] = useState(0);
  const [busy, setBusy] = useState<"" | "write" | "open" | string>("");
  const [mature, setMature] = useState(false);
  const matureOn = useMatureVideoOn();

  const load = useCallback(() => api<Info>("/api/showrunner").then(setInfo).catch((e) => toast((e as Error).message, "error")), [toast]);
  useEffect(() => {
    load();
  }, [load]);
  const credits = useMemo(() => info?.lengths.find((l) => l.id === length)?.credits[kind] ?? 0, [info, length, kind]);
  const md = useMemo(() => (pkg ? toMarkdown(pkg) : ""), [pkg]);

  async function write() {
    setBusy("write");
    try {
      const r = await api<{ package: ShowrunnerPackage }>("/api/showrunner", { body: { action: "write", prompt: prompt.trim() || seed?.trim() || "", kind, length, aspect, ...(matureOn && mature ? { mature: true } : {}) } });
      setPkg(r.package);
      setTab(0);
      toast(`“${r.package.title}” is written: ${allSrShots(r.package).length} shots.`, "success");
      await Promise.all([load(), refresh()]);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy("");
    }
  }
  async function open(id: string) {
    setBusy("open");
    try {
      setPkg((await api<{ package: ShowrunnerPackage }>(`/api/showrunner?id=${encodeURIComponent(id)}`)).package);
      setTab(0);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy("");
    }
  }
  async function remove(id: string) {
    try {
      await api("/api/showrunner", { body: { action: "delete", id } });
      if (pkg?.id === id) setPkg(null);
      await load();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }
  const copy = (text: string, what: string) => {
    void navigator.clipboard.writeText(text).then(
      () => toast(`${what} copied`, "success"),
      () => toast("Copy didn't work in this browser. Use Download instead.", "error"),
    );
  };
  function download() {
    if (!pkg) return;
    const url = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${pkg.title.replace(/[\\/:*?"<>|]/g, "").slice(0, 60) || "writers-room"}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  const ready = (prompt.trim() || seed?.trim() || "").length >= 8;
  return (
    <Card className={className}>
      <CardHeader
        title="Writers Room"
        icon={<Feather className="h-4 w-4" />}
        subtitle="A basic idea in. Out: the beat sheet, a character and location bible, the full script, and a clean video prompt for every 3–6 second shot. Titles and captions stay out of the video, for post."
      />
      <div className="space-y-4 p-5">
        <Field label="Idea" hint={seed && !prompt.trim() ? "Empty: the idea above is used." : "A line is enough. Who, where, what goes wrong."}>
          <Textarea rows={3} maxLength={4000} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={seed?.trim() || "e.g. A brass band drummer in New Orleans finds a lost dog at the parade and has one night to get it home."} aria-label="Writers Room idea" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Make">
            <Select value={kind} onChange={(e) => setKind(e.target.value as ShowrunnerKind)}>
              <option value="video">One video</option>
              <option value="series">A series (pilot written in full)</option>
            </Select>
          </Field>
          <Field label="Length">
            <Select value={length} onChange={(e) => setLength(e.target.value)}>
              {(info?.lengths ?? []).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Frame">
            <Select value={aspect} onChange={(e) => setAspect(e.target.value as EpisodeAspect)}>
              <option value="9:16">Vertical 9:16</option>
              <option value="16:9">Widescreen 16:9</option>
              <option value="2.39:1">Theater · cinema 2.39:1</option>
            </Select>
          </Field>
        </div>
        <MatureVideoSwitch checked={mature} onChange={setMature} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-white/55">{credits ? `${credits} credits` : ""}</p>
          <Button variant="primary" loading={busy === "write"} disabled={!ready || !!busy} onClick={write}>
            <Feather className="h-4 w-4" /> Write it
          </Button>
        </div>

        {!!info?.packages.length && (
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-white/55">Written before</p>
            <div className="flex flex-wrap gap-2">
              {info.packages.slice(0, 12).map((s) => (
                <span key={s.id} className={cn("inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs", pkg?.id === s.id ? "border-mint-300/60 bg-mint-300/10 text-white" : "border-white/10 text-white/75")}>
                  <button type="button" className="hover:text-white" onClick={() => open(s.id)} disabled={!!busy} title={s.logline}>
                    {s.title} · {s.shots} shots{s.kind === "series" ? " · series" : ""}{s.mature ? " · 18+" : ""}
                  </button>
                  <button type="button" className="text-white/55 hover:text-red-300" onClick={() => remove(s.id)} aria-label={`Delete ${s.title}`}>
                    <Trash2 className="h-3 w-3" aria-hidden />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

        {pkg && (
          <div className="space-y-4 rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-lg font-semibold text-white">{pkg.title}</h3>
                <p className="text-sm text-white/75">{pkg.logline}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge tone="sky">{pkg.kind === "series" ? "Series" : "Video"}</Badge>
                  <Badge>{allSrShots(pkg).length} shots</Badge>
                  <Badge>about {Math.round(totalSeconds(pkg))} s</Badge>
                  <Badge>{pkg.aspect}</Badge>
                  {pkg.mature && <Badge tone="red">18+</Badge>}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {actions.map((a) => (
                  <Button key={a.label} size="sm" variant="primary" loading={busy === a.label} disabled={!!busy} onClick={async () => {
                    setBusy(a.label);
                    try {
                      await a.run(pkg);
                    } finally {
                      setBusy("");
                    }
                  }}>
                    {a.icon} {a.label}
                  </Button>
                ))}
                <Button size="sm" onClick={() => copy(md, "The whole package")}>
                  <Copy className="h-3.5 w-3.5" /> Copy all
                </Button>
                <Button size="sm" onClick={download}>
                  <Download className="h-3.5 w-3.5" /> Download
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Writers Room sections">
              {TABS.map((t, i) => (
                <button key={t} type="button" role="tab" aria-selected={tab === i} onClick={() => setTab(i)} className={cn("rounded-lg px-3 py-1.5 text-xs font-medium", tab === i ? "bg-white/10 text-white" : "text-white/65 hover:text-white")}>
                  {i + 1} · {t}
                </button>
              ))}
            </div>

            {tab === 0 && <WritersRoom pkg={pkg} />}
            {tab === 1 && <Bible pkg={pkg} />}
            {tab === 2 && <Script pkg={pkg} />}
            {tab === 3 && (
              <div className="space-y-3">
                {pkg.scenes.flatMap((s) =>
                  s.shots.map((sh) => {
                    const text = shotPrompt(pkg, s, sh);
                    return (
                      <div key={sh.id} className="rounded-lg border border-white/10 p-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-white">
                            {sh.id} <span className="font-normal text-white/60">· Scene {s.number} · {sh.seconds} s · {sh.framing} · {sh.camera}</span>
                          </p>
                          <Button size="sm" onClick={() => copy(text, `Prompt ${sh.id}`)}>
                            <Copy className="h-3.5 w-3.5" /> Copy
                          </Button>
                        </div>
                        <pre className="whitespace-pre-wrap break-words text-[12.5px] leading-relaxed text-white/80">{text}</pre>
                      </div>
                    );
                  }),
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

const Row = ({ k, v }: { k: string; v?: string }) =>
  v ? (
    <p className="text-sm text-white/80">
      <span className="font-medium text-white">{k}:</span> {v}
    </p>
  ) : null;

function WritersRoom({ pkg }: { pkg: ShowrunnerPackage }) {
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Row k="Genre / tone" v={[pkg.genre, pkg.tone].filter(Boolean).join(" · ")} />
        <Row k="Visual aesthetic" v={pkg.aesthetic} />
        <Row k="Colour palette" v={pkg.palette} />
        <Row k="Lighting" v={pkg.lighting} />
        <Row k="Pacing" v={pkg.pacing} />
        <Row k="Score" v={pkg.music} />
      </div>
      {pkg.series && (
        <div className="space-y-1.5 rounded-lg border border-white/10 p-3">
          <Row k="Series" v={pkg.series.name} />
          <Row k="Premise" v={pkg.series.premise} />
          <Row k="Season arc" v={pkg.series.seasonArc} />
          <ol className="mt-1 space-y-1 text-sm text-white/80">
            {pkg.series.episodes.map((e) => (
              <li key={e.n}>
                <span className="font-medium text-white">
                  {e.n}. {e.title}:
                </span>{" "}
                {e.logline}
              </li>
            ))}
          </ol>
        </div>
      )}
      <div className="space-y-3">
        <p className="text-xs font-medium uppercase tracking-wide text-white/55">Beat sheet</p>
        {pkg.scenes.map((s) => (
          <div key={s.number}>
            <p className="text-sm font-semibold text-white">
              {s.number}. {s.beat} <span className="font-normal text-white/60">· {s.heading}</span>
            </p>
            {s.purpose && <p className="text-xs text-white/65">{s.purpose}</p>}
            <ul className="mt-1 space-y-0.5 text-[13px] text-white/80">
              {s.shots.map((sh) => (
                <li key={sh.id}>
                  <span className="text-white/60">
                    {sh.id} · {sh.seconds} s · {sh.framing} · {sh.camera}:
                  </span>{" "}
                  {sh.action}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function Bible({ pkg }: { pkg: ShowrunnerPackage }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        {pkg.characters.map((c) => (
          <div key={c.key} className="rounded-lg border border-white/10 p-3">
            <p className="font-semibold text-white">
              {c.name} <span className="text-xs font-normal text-white/60">{c.key}{c.say ? ` · say “${c.say}”` : ""}</span>
            </p>
            {c.role && <p className="mb-1.5 text-xs text-white/65">{c.role}</p>}
            <div className="space-y-1">
              <Row k="Age range" v={c.age} />
              <Row k="Face" v={c.face} />
              <Row k="Hair / style" v={c.hair} />
              <Row k="Build" v={c.build} />
              <Row k="Wardrobe" v={c.wardrobe} />
              <Row k="Signature props" v={c.props} />
              <Row k="Personality" v={c.demeanor} />
              <Row k="Voice" v={c.voice.replace(/^en-US-|Neural$/g, "")} />
            </div>
            <p className="mt-2 rounded-md bg-white/[0.04] p-2 text-xs text-white/75">
              <span className="font-medium text-white">Locked in every shot:</span> {lockedLook(c)}
            </p>
          </div>
        ))}
      </div>
      <div>
        <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-white/55">Locations</p>
        <div className="space-y-1.5">
          {pkg.locations.map((l) => (
            <p key={l.key} className="text-sm text-white/80">
              <span className="font-medium text-white">{l.name}</span>
              {l.say ? <span className="text-white/60"> (say “{l.say}”)</span> : null}: {l.description}. <span className="text-white/65">Lighting: {l.lighting}</span>
            </p>
          ))}
        </div>
      </div>
      {!!pkg.pronunciations.length && (
        <div>
          <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-white/55">Pronunciation guide (the voices use it)</p>
          <p className="text-sm text-white/80">{pkg.pronunciations.map((p) => `${p.word}: ${p.say}`).join(" · ")}</p>
        </div>
      )}
    </div>
  );
}

function Script({ pkg }: { pkg: ShowrunnerPackage }) {
  const name = (k: string) => (k === "VO" ? "NARRATOR (V.O.)" : k);
  return (
    <div className="space-y-5">
      <p className="flex items-center gap-1.5 text-xs text-white/60">
        <BookOpenText className="h-3.5 w-3.5" aria-hidden /> Titles, name tags and captions are post-production notes: they are added after filming, never rendered in the video.
      </p>
      {pkg.scenes.map((s) => (
        <div key={s.number} className="space-y-2">
          {s.card && <p className="text-xs font-semibold uppercase tracking-wide text-gold-300">Title card (post): {s.card.title}{s.card.sub ? ` / ${s.card.sub}` : ""}</p>}
          <p className="font-mono text-sm font-semibold text-white">
            SCENE {s.number} · {s.heading}
          </p>
          {s.summary && <p className="text-sm text-white/75">{s.summary}</p>}
          {s.shots.map((sh) => (
            <div key={sh.id} className="border-l border-white/10 pl-3">
              <p className="text-sm text-white/85">
                <span className="font-semibold text-white">{sh.id}</span> <span className="text-white/60">({sh.seconds} s, {sh.framing})</span> {sh.action}
              </p>
              {sh.line && (
                <p className="mt-1 text-sm text-white">
                  <span className="font-semibold">{name(sh.line.speaker)}</span>
                  {sh.line.style || sh.line.delivery ? <span className="text-white/60"> ({[sh.line.style, sh.line.delivery].filter(Boolean).join(", ")})</span> : null}: “{sh.line.text}”
                </p>
              )}
              {(sh.post || sh.fx?.length || sh.transition || sh.sfx) && (
                <p className="mt-1 text-xs text-white/60">
                  POST: {[sh.post ? `super “${sh.post.title}${sh.post.sub ? ` / ${sh.post.sub}` : ""}”` : "", sh.fx?.length ? `effects ${sh.fx.join(", ")}` : "", sh.transition ? `transition in: ${sh.transition}` : "", sh.sfx ? `sound: ${sh.sfx}` : ""].filter(Boolean).join(" · ")}
                </p>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
