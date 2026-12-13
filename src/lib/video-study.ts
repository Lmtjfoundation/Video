/**
 * A video's format, read from Azure AI Video Indexer's insights: how long it runs, how often it cuts, how it hooks,
 * how close the camera sits, how fast people talk and when text comes on screen. "Make an episode in this format"
 * hands Episode Studio the format only, never the reference's characters, names, story, lines or branding.
 * Safe in the browser: no server imports.
 */

export interface StudyShot {
  start: number;
  end: number;
  /** Video Indexer's shot tags: Wide, Medium, CloseUp, ExtremeCloseUp, TwoShot, MultipleFaces, Indoor, Outdoor… */
  tags: string[];
  /** The shot's key frame (a Video Indexer thumbnail id). */
  thumb?: string;
}
export interface StudyLine {
  start: number;
  end: number;
  text: string;
  speaker?: number;
}
export interface VideoStudy {
  name: string;
  duration: number;
  width?: number;
  height?: number;
  language?: string;
  shots: StudyShot[];
  scenes: number;
  avgShot: number;
  minShot: number;
  maxShot: number;
  cutsPerMinute: number;
  /** How long the first shot holds, in seconds. */
  hook: number;
  /** Seconds until someone first speaks; null when nobody does. */
  firstLine: number | null;
  /** Share of shots at each size, 0 to 1. */
  shotSizes: { closeUp: number; medium: number; wide: number };
  speakers: number;
  wordsPerMinute: number | null;
  lines: StudyLine[];
  onScreenText: { text: string; start: number }[];
  /** On-screen text that reads like a series card ("Season 1, Episode 6", "Part 2"). */
  episodeCards: boolean;
  /** Category names (IAB / IPTC), never the names of people or shows. */
  topics: string[];
  keywords: string[];
  labels: string[];
  /** Sounds Video Indexer heard (laughter, crowd, gunshot, siren…), without silence. */
  sounds: string[];
  emotions: string[];
  sentiment: "positive" | "negative" | "neutral" | "mixed" | null;
}

/** "0:01:02.5000000" → 62.5 seconds. */
export function secs(t: unknown): number {
  if (typeof t === "number") return Number.isFinite(t) ? t : 0;
  if (typeof t !== "string" || !t.trim()) return 0;
  return t.trim().split(":").reduce((acc, part) => acc * 60 + (Number(part) || 0), 0);
}

const r1 = (n: number) => Math.round(n * 10) / 10;
/** Video Indexer's CamelCase names as words: "GunshotOrExplosion" → "Gunshot or explosion". */
export const plainName = (name: string) => {
  const w = name.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").trim().toLowerCase();
  return w.charAt(0).toUpperCase() + w.slice(1);
};
const uniq = (xs: string[]) => [...new Set(xs.map((x) => x.trim()).filter(Boolean))];
type Instances = { instances?: { start?: string; end?: string }[] };
const spans = (x: Instances | undefined) => (x?.instances ?? []).map((i) => ({ start: secs(i.start), end: secs(i.end) }));
const total = (x: Instances | undefined) => spans(x).reduce((s, i) => s + Math.max(0, i.end - i.start), 0);

/* Video Indexer's index JSON, as much of it as the study reads. */
type Shot = Instances & { tags?: string[]; keyFrames?: { instances?: { thumbnailId?: string }[] }[] };
type Insights = {
  duration?: string;
  sourceLanguage?: string;
  shots?: Shot[];
  scenes?: Instances[];
  transcript?: (Instances & { text?: string; speakerId?: number })[];
  speakers?: unknown[];
  ocr?: (Instances & { text?: string })[];
  topics?: { name?: string; iabName?: string; iptcName?: string; confidence?: number }[];
  keywords?: { text?: string; confidence?: number }[];
  labels?: (Instances & { name?: string })[];
  audioEffects?: (Instances & { type?: string })[];
  emotions?: (Instances & { type?: string })[];
  sentiments?: (Instances & { sentimentType?: string })[];
};
type Index = {
  name?: string;
  durationInSeconds?: number;
  videos?: { width?: number; height?: number; sourceLanguage?: string; insights?: Insights }[];
};

/** The format of a video Video Indexer has finished with. */
export function studyFrom(raw: unknown): VideoStudy {
  const index = (raw ?? {}) as Index;
  const v = index.videos?.[0] ?? {};
  const ins: Insights = v.insights ?? {};
  const shots: StudyShot[] = (ins.shots ?? [])
    .flatMap((s) => spans(s).map((sp) => ({ ...sp, tags: (s.tags ?? []).filter((t) => typeof t === "string"), thumb: s.keyFrames?.[0]?.instances?.[0]?.thumbnailId })))
    .filter((s) => s.end > s.start)
    .sort((a, b) => a.start - b.start);
  const duration = r1(index.durationInSeconds || secs(ins.duration) || shots.at(-1)?.end || 0);
  const lengths = shots.map((s) => s.end - s.start);
  const lines: StudyLine[] = (ins.transcript ?? [])
    .flatMap((t) => spans(t).map((sp) => ({ ...sp, text: (t.text ?? "").trim(), ...(typeof t.speakerId === "number" ? { speaker: t.speakerId } : {}) })))
    .filter((l) => l.text)
    .sort((a, b) => a.start - b.start);
  const words = lines.reduce((n, l) => n + l.text.split(/\s+/).filter(Boolean).length, 0);
  const sized = (...want: string[]) => (shots.length ? Math.round((100 * shots.filter((s) => s.tags.some((t) => want.includes(t))).length) / shots.length) / 100 : 0);
  const onScreenText = (ins.ocr ?? [])
    .map((o) => ({ text: (o.text ?? "").trim(), start: r1(spans(o)[0]?.start ?? 0) }))
    .filter((o, i, all) => o.text && all.findIndex((x) => x.text.toLowerCase() === o.text.toLowerCase()) === i)
    .sort((a, b) => a.start - b.start)
    .slice(0, 30);
  // The sentiment that runs longest; positive and negative close together read as mixed.
  const feel = new Map<string, number>();
  for (const s of ins.sentiments ?? []) feel.set((s.sentimentType ?? "").toLowerCase(), (feel.get((s.sentimentType ?? "").toLowerCase()) ?? 0) + total(s));
  const [pos, neg, neu] = [feel.get("positive") ?? 0, feel.get("negative") ?? 0, feel.get("neutral") ?? 0];
  const sentiment: VideoStudy["sentiment"] =
    pos + neg + neu === 0 ? null : pos > 0 && neg > 0 && Math.min(pos, neg) / Math.max(pos, neg) > 0.6 ? "mixed" : pos >= neg && pos > 0 ? "positive" : neg > 0 ? "negative" : "neutral";
  const speakerIds = new Set(lines.map((l) => l.speaker).filter((s) => s !== undefined));
  return {
    name: index.name ?? "",
    duration,
    ...(typeof v.width === "number" && typeof v.height === "number" ? { width: v.width, height: v.height } : {}),
    ...(v.sourceLanguage || ins.sourceLanguage ? { language: v.sourceLanguage || ins.sourceLanguage } : {}),
    shots,
    scenes: (ins.scenes ?? []).length,
    avgShot: lengths.length ? r1(lengths.reduce((a, b) => a + b, 0) / lengths.length) : 0,
    minShot: lengths.length ? r1(Math.min(...lengths)) : 0,
    maxShot: lengths.length ? r1(Math.max(...lengths)) : 0,
    cutsPerMinute: duration > 0 && shots.length > 1 ? r1((shots.length - 1) / (duration / 60)) : 0,
    hook: r1(lengths[0] ?? 0),
    firstLine: lines.length ? r1(lines[0].start) : null,
    shotSizes: { closeUp: sized("CloseUp", "ExtremeCloseUp"), medium: sized("Medium", "MediumCloseUp"), wide: sized("Wide", "ExtremeWide") },
    speakers: Math.max((ins.speakers ?? []).length, speakerIds.size),
    wordsPerMinute: words && duration > 0 ? Math.round(words / (duration / 60)) : null,
    lines,
    onScreenText,
    episodeCards: onScreenText.some((o) => /\b(season|episode|ep\.?\s*\d+|part\s+\d+|chapter\s+\d+)\b/i.test(o.text)),
    topics: uniq((ins.topics ?? []).filter((t) => t.iabName || t.iptcName).sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0)).map((t) => (t.iabName || t.iptcName || "").split("/").pop() ?? "")).slice(0, 8),
    keywords: uniq((ins.keywords ?? []).sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0)).map((k) => k.text ?? "")).slice(0, 12),
    labels: uniq((ins.labels ?? []).sort((a, b) => spans(b).length - spans(a).length).map((l) => l.name ?? "")).slice(0, 12),
    sounds: uniq((ins.audioEffects ?? []).map((a) => a.type ?? "").filter((t) => t && !/^silence$/i.test(t)).map(plainName)),
    emotions: uniq((ins.emotions ?? []).sort((a, b) => total(b) - total(a)).map((e) => e.type ?? "").filter(Boolean).map(plainName)),
    sentiment,
  };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

/**
 * The reference's format as a brief for Episode Studio's writer: rhythm, hook, shot sizes, pacing and cards, nothing
 * that belongs to the reference itself (no transcript, on-screen words, keywords or names).
 */
export function formatBrief(s: VideoStudy): string {
  const out = [
    "FORMAT TO FOLLOW (from a reference video: copy its format only, never its characters, names, story, lines, music or branding):",
    `- Length: about ${Math.round(s.duration)} seconds.`,
  ];
  if (s.shots.length > 1) out.push(`- Rhythm: ${s.shots.length} shots, ${s.avgShot}s each on average (shortest ${s.minShot}s, longest ${s.maxShot}s), about ${Math.round(s.cutsPerMinute)} cuts a minute.`);
  if (s.hook) out.push(`- Hook: the first shot holds ${s.hook}s${s.firstLine !== null ? `; the first line is spoken at ${s.firstLine}s` : "; nobody speaks in the opening"}.`);
  const sizes = s.shotSizes;
  const mix = [[sizes.closeUp, "close-ups"], [sizes.medium, "medium shots"], [sizes.wide, "wide shots"]].filter(([n]) => (n as number) > 0).map(([n, what]) => `${pct(n as number)} ${what}`);
  if (mix.length) out.push(`- Shot sizes: ${mix.join(", ")}.`);
  if (s.lines.length) out.push(`- Dialogue: ${s.speakers || 1} speaker${s.speakers === 1 ? "" : "s"}, about ${s.wordsPerMinute ?? 0} words a minute, ${s.lines.length} lines in all.`);
  if (s.onScreenText.length) out.push(`- On-screen text: ${s.onScreenText.length} moment${s.onScreenText.length === 1 ? "" : "s"} of text on screen${s.episodeCards ? ", including series title cards (season and episode)" : ""}.`);
  if (s.sounds.length) out.push(`- Sound: ${s.sounds.slice(0, 6).join(", ").toLowerCase()}.`);
  const tone = [s.sentiment && s.sentiment !== "neutral" ? `${s.sentiment} overall` : "", ...s.emotions.slice(0, 3).map((e) => e.toLowerCase())].filter(Boolean);
  if (tone.length) out.push(`- Tone: ${tone.join(", ")}.`);
  if (s.topics.length) out.push(`- Genre and subject hints: ${s.topics.slice(0, 5).join(", ")}.`);
  return out.join("\n");
}

/** The Episode Studio length closest to the reference. */
export const episodeLengthFor = (duration: number): "teaser" | "short" | "episode" => (duration <= 45 ? "teaser" : duration <= 105 ? "short" : "episode");
/** Portrait references become vertical episodes; everything else widescreen. */
export const episodeAspectFor = (s: Pick<VideoStudy, "width" | "height">): "9:16" | "16:9" => (s.width && s.height && s.width >= s.height ? "16:9" : "9:16");
