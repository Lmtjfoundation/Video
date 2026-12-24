"use client";
import Link from "next/link";
import { TriangleAlert, ArrowRight, Bot, CalendarDays, CircleDollarSign, Clapperboard, Link2, MessageSquare, PenLine, Power, Rocket, Send, ShieldCheck, Sparkles } from "lucide-react";
import { CINEMATIC } from "@/lib/product";
import { useApp } from "@/lib/store";
import { fmtDateTime, timeAgo } from "@/lib/client";
import { Badge, Button, Card, CardHeader, Empty, PageHeader, PlatformChip, ScoreRing, Stat, Switch } from "@/components/ui";
import { cn, usd } from "@/lib/utils";
import { PLATFORM_SPECS } from "@/lib/platforms/specs";
import { StarterButton } from "@/components/starter-button";

export default function Dashboard() {
  const { status, updateSettings } = useApp();

  if (!status) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="glass h-32 animate-pulse" />
        ))}
      </div>
    );
  }

  const { settings, stats, env, upcoming, logs, credentials, me, llmHealth, readyForYou = [], readyForYouCount = 0 } = status;
  const isAdmin = me.user.role === "admin";
  const aiDown = isAdmin && llmHealth && !llmHealth.ok ? llmHealth : null;
  const connected = credentials.filter((c) => c.connected).length;
  const setup = isAdmin
    ? [
        { ok: env.llm && (!aiDown || !!aiDown.covered), label: "AI writing", hint: aiDown ? (aiDown.covered ? "Claude needs attention, Gemini is covering — see the alert above" : "Not working — see the alert above") : "Admin → App settings → Integrations", href: "/admin?tab=settings" },
        { ok: env.encryption, label: "Encryption key", hint: "ENCRYPTION_KEY on the server — run npm run gen:key" },
        { ok: env.appUrl, label: "Public app URL", hint: "APP_URL — needed for linking and uploads" },
        { ok: env.cron, label: "Scheduler", hint: "INTERNAL_SCHEDULER=1 or CRON_SECRET + a cron caller" },
        { ok: env.stripe, label: "Payments", hint: "Admin → App settings → Connect Stripe", href: "/admin?tab=settings" },
      ]
    : [
        { ok: connected > 0, label: "Link a social account", hint: "Open Platforms", href: "/platforms" },
        { ok: stats.scheduled + stats.inReview > 0, label: "Plan your first posts", hint: "Open Calendar, then tap Fill my week", href: "/calendar" },
      ];
  const setupDone = setup.every((s) => s.ok);

  return (
    <>
      <PageHeader
        title="Home"
        subtitle="See what is going on, and start something new."
        actions={
          <>
            <Link href="/calendar">
              <Button variant="secondary"><CalendarDays className="h-4 w-4" /> Calendar</Button>
            </Link>
            <Link href="/studio">
              <Button variant="primary"><Sparkles className="h-4 w-4" /> Make something</Button>
            </Link>
          </>
        }
      />

      <QuickStart />

      {readyForYouCount > 0 && (
        <Card className="mb-6 overflow-hidden border-gold-400/25 p-0">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-gold-400/[0.08] via-transparent to-blue-500/[0.07]" />
          <div className="relative grid grid-cols-1 gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <PlatformChip platform="facebook" />
                <p className="text-sm font-semibold text-white">
                  {readyForYouCount === 1 ? "1 post is ready for your Facebook profile" : `${readyForYouCount} posts are ready for your Facebook profile`}
                </p>
              </div>
              <ul className="mt-2 grid grid-cols-1 min-w-0 gap-1">
                {readyForYou.slice(0, 3).map((r) => (
                  <li key={r.id} className="min-w-0">
                    <Link href={`/post/${r.id}`} className="flex min-w-0 items-center gap-2 text-[13px] text-white/65 hover:text-white">
                      <span className="shrink-0 text-xs">{r.kind === "video" ? "🎬" : r.kind === "media" ? "📎" : "📝"}</span>
                      <span className="min-w-0 truncate">{r.hook}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <Link href={`/post/${readyForYou[0]?.id}`}>
              <Button variant="gold" size="lg" className="w-full sm:w-auto">Post now <ArrowRight className="h-4 w-4" /></Button>
            </Link>
          </div>
        </Card>
      )}

      {/* Control panel */}
      <Card className={cn("mb-6 overflow-hidden", settings.killSwitch && "border-red-400/30")}>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-mint-400/[0.06] via-transparent to-violet-500/[0.06]" />
        <div className="relative grid grid-cols-1 gap-5 p-5 md:grid-cols-[1fr_auto] md:items-center">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Toggle
              icon={<Rocket className="h-4 w-4" />}
              title="Post for me"
              desc="Vueio posts your planned posts on time"
              checked={settings.autopilot}
              onChange={(v) => updateSettings({ autopilot: v })}
              disabled={settings.killSwitch}
            />
            <Toggle
              icon={<Bot className="h-4 w-4" />}
              title="Answer comments for me"
              desc={settings.requireReplyApproval ? "Vueio writes replies, you approve them" : "Vueio replies by itself"}
              checked={settings.autoReply}
              onChange={(v) => updateSettings({ autoReply: v })}
              disabled={settings.killSwitch}
            />
            <Toggle
              icon={<ShieldCheck className="h-4 w-4" />}
              title="Check replies first"
              desc="You approve each reply before it is sent"
              checked={settings.requireReplyApproval}
              onChange={(v) => updateSettings({ requireReplyApproval: v })}
            />
          </div>
          <Button
            variant={settings.killSwitch ? "primary" : "danger"}
            size="lg"
            onClick={() => updateSettings({ killSwitch: !settings.killSwitch })}
            className="md:min-w-[190px]"
          >
            <Power className="h-4 w-4" /> {settings.killSwitch ? "Start again" : "Stop everything"}
          </Button>
        </div>
      </Card>

      {aiDown && (
        <Card className={cn("mb-6 p-5", aiDown.covered ? "border-gold-400/30" : "border-red-400/30")}>
          <div className="flex items-start gap-3">
            <TriangleAlert className={cn("mt-0.5 h-5 w-5 shrink-0", aiDown.covered ? "text-gold-300" : "text-red-300")} />
            <div className="min-w-0">
              <p className={cn("text-sm font-semibold", aiDown.covered ? "text-gold-200" : "text-red-200")}>
                {aiDown.covered
                  ? "Claude can't write right now — Gemini is covering, so subscribers can still generate"
                  : "Claude can't write right now — AI writing is paused for you and every subscriber"}
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-white/70">{aiDown.message}</p>
              <p className="mt-1 text-[11px] text-white/50">Since {new Date(aiDown.at).toLocaleString()}. This clears by itself after the next successful Claude request or Test.</p>
              <Link href="/admin?tab=settings" className="mt-2 inline-block text-[13px] text-mint-300 hover:underline">Open Integrations → Claude →</Link>
            </div>
          </div>
        </Card>
      )}

      {!setupDone && (
        <Card className="mb-6 border-gold-400/20 p-5">
          <div className="mb-3 flex items-center gap-2 text-gold-300">
            <TriangleAlert className="h-4 w-4" />
            <span className="text-sm font-semibold">Get set up</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {setup.map((s) => (
              <div key={s.label} className={cn("rounded-xl p-3 ring-1", s.ok ? "bg-mint-400/[0.05] ring-mint-400/20" : "bg-white/[0.02] ring-white/10")}>
                <div className="flex items-center gap-2 text-[13px] font-medium text-white">
                  <span className={cn("h-1.5 w-1.5 rounded-full", s.ok ? "bg-mint-400" : "bg-white/30")} /> {s.label}
                </div>
                {!s.ok &&
                  ("href" in s && s.href ? (
                    <Link href={s.href} className="mt-1 block text-[11px] text-mint-300 hover:underline">{s.hint} →</Link>
                  ) : (
                    <p className="mt-1 text-[11px] text-white/50">{s.hint}</p>
                  ))}
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Planned posts" value={stats.scheduled} sub={`${stats.drafts} drafts · ${stats.copyReady} ready to copy`} icon={<CalendarDays className="h-4 w-4" />} accent="violet" />
        <Stat label="Posted today" value={stats.publishedToday} sub={stats.failed ? `${stats.failed} need your help` : "No problems"} icon={<Send className="h-4 w-4" />} accent={stats.failed ? "red" : "mint"} />
        <Stat
          label="Money you might make · next 7 days"
          value={<span className="text-gradient">{usd(stats.weekRevenueLow)}–{usd(stats.weekRevenueHigh)}</span>}
          sub={`A guess from your settings · money score ${stats.avgMoneyScore}`}
          icon={<CircleDollarSign className="h-4 w-4" />}
          accent="gold"
        />
        <Stat
          label="Replies to check"
          value={stats.pendingReplies}
          sub={`waiting for you · ${stats.repliesSent} sent${stats.escalated ? ` · ${stats.escalated} need you` : ""}`}
          icon={<MessageSquare className="h-4 w-4" />}
        />
      </div>

      <Card className="mb-6 grid grid-cols-1 gap-4 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-center">
        <UsageBar label={`Credits used · ${me.plan.name} plan`} used={Math.max(0, Math.max(me.plan.credits, me.creditsLeft) - me.creditsLeft)} total={Math.max(me.plan.credits, me.creditsLeft)} />
        <UsageBar label="Posts this month" used={me.user.usage.posts} total={me.plan.postsPerMonth} />
        <Link href="/plans"><Button size="sm" variant={me.creditsLeft < me.plan.credits * 0.15 ? "gold" : "secondary"}>{me.plan.id === "unlimited" ? "Plan & billing" : "Upgrade"}</Button></Link>
      </Card>
      {(stats.inReview > 0 || stats.rejected > 0) && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <span className="text-white/75">{stats.inReview > 0 && <><b className="text-gold-300">{stats.inReview}</b> post{stats.inReview > 1 ? "s" : ""} waiting for admin approval. </>}{stats.rejected > 0 && <><b className="text-red-300">{stats.rejected}</b> sent back with notes.</>}</span>
          <Link href="/studio"><Button size="sm">Review in Content Studio</Button></Link>
        </Card>
      )}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Coming up next"
            subtitle="The next posts Vueio will send"
            icon={<CalendarDays className="h-4 w-4" />}
            action={<Link href="/calendar" className="text-xs text-mint-300 hover:underline">Calendar</Link>}
          />
          {upcoming.length ? (
            <ul className="divide-y divide-white/[0.05]">
              {upcoming.map((p) => (
                <li key={p.id} className="flex items-center gap-4 px-5 py-3.5">
                  <ScoreRing score={p.moneyScore} size={38} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white">{p.hook}</p>
                    <p className="mt-0.5 text-xs text-white/50">{fmtDateTime(p.scheduledAt, settings.timezone)}</p>
                  </div>
                  <PlatformChip platform={p.platform} />
                </li>
              ))}
            </ul>
          ) : (
            <Empty
              icon={<CalendarDays className="h-6 w-6" />}
              title="No posts planned yet"
              body="Tap Open calendar, then Fill my week. Vueio writes your posts and plans when they go out."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Link href="/calendar"><Button variant="primary">Open calendar <ArrowRight className="h-4 w-4" /></Button></Link>
                  <StarterButton size="md" label="See ready-made posts" goTo="/studio" />
                </div>
              }
            />
          )}
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="What Vueio did" subtitle="The latest things done for you" icon={<Bot className="h-4 w-4" />} action={<Link href="/logs" className="text-xs text-mint-300 hover:underline">All logs</Link>} />
          {logs.length ? (
            <ul className="max-h-[420px] divide-y divide-white/[0.05] overflow-auto">
              {logs.map((l) => (
                <li key={l.id} className="flex gap-3 px-5 py-3">
                  <span className={cn("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", l.level === "error" ? "bg-red-400" : l.level === "warn" ? "bg-gold-400" : "bg-mint-400")} />
                  <div className="min-w-0">
                    <p className="text-[13px] leading-snug text-white/80">{l.message}</p>
                    <p className="mt-0.5 text-[11px] text-white/50">
                      {l.platform ? `${PLATFORM_SPECS[l.platform].name} · ` : ""}
                      {l.kind} · {timeAgo(l.at)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Nothing yet" body="Make your first post and you will see it here." />
          )}
        </Card>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-white/50">
        <Badge tone={env.storage === "supabase" ? "mint" : "neutral"}>Storage: {env.storage}</Badge>
        <Badge tone={connected ? "mint" : "neutral"}>{connected} account{connected === 1 ? "" : "s"} connected</Badge>
        <Badge>{settings.postsPerDay} posts/day/platform</Badge>
        <Badge>{settings.timezone}</Badge>
      </div>
    </>
  );
}

/** Four big buttons for the things most people come to do, in plain words. */
function QuickStart() {
  const items = [
    { href: CINEMATIC ? "/video" : "/studio", icon: Clapperboard, title: "Make a video", body: "Type what happens. Vueio makes it." },
    { href: "/studio", icon: PenLine, title: "Write a post", body: "Posts and captions for your apps." },
    { href: "/calendar", icon: CalendarDays, title: "Post every day for me", body: "Plan a whole week in one tap." },
    { href: "/platforms", icon: Link2, title: "Link my apps", body: "Facebook, TikTok, YouTube and more." },
  ];
  return (
    <section aria-label="What do you want to do?" className="mb-6">
      <h2 className="mb-3 text-[17px] font-semibold text-white">What do you want to do?</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {items.map(({ href, icon: Icon, title, body }) => (
          <Link key={title} href={href} className="focus-ring glass group flex items-center gap-4 rounded-2xl p-4 ring-1 ring-mint-400/20 transition-colors hover:bg-white/[0.06]">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-mint-400/[0.12] text-mint-300 ring-1 ring-mint-400/25">
              <Icon className="h-6 w-6" />
            </span>
            <span className="min-w-0">
              <span className="block text-[16px] font-semibold text-white">{title}</span>
              <span className="block text-[13.5px] leading-snug text-white/60">{body}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function Toggle({ icon, title, desc, checked, onChange, disabled }: { icon: React.ReactNode; title: string; desc: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl bg-white/[0.03] p-3.5 ring-1 ring-white/[0.06]">
      <div className="flex gap-3">
        <span className={cn("mt-0.5", checked ? "text-mint-300" : "text-white/50")}>{icon}</span>
        <div>
          <p className="text-[13.5px] font-medium text-white">{title}</p>
          <p className="mt-0.5 text-[12px] text-white/50">{desc}</p>
        </div>
      </div>
      <Switch checked={checked} onChange={onChange} disabled={disabled} label={title} />
    </div>
  );
}

function UsageBar({ label, used, total }: { label: string; used: number; total: number | null }) {
  const pct = total ? Math.min(100, (used / total) * 100) : 3;
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-white/60">{label}</span>
        <span className="tabular-nums text-white">{used.toLocaleString()} / {total === null ? "Unlimited" : total.toLocaleString()}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.06]">
        <div className={cn("h-full rounded-full", pct > 85 ? "bg-gold-400" : "bg-gradient-to-r from-mint-400 to-gold-400")} style={{ width: `${Math.max(2, pct)}%` }} />
      </div>
    </div>
  );
}
