"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button, PageHeader } from "@/components/ui";
import { useSimpleMenu } from "@/lib/easy-mode";
import { useApp } from "@/lib/store";
import { SECTIONS, grouped, simpleTools } from "@/lib/nav";

/** A section's hub: one card per tool, so every function is one tap from the sidebar. */
export function Hub({ section }: { section: string }) {
  const s = SECTIONS.find((x) => x.key === section)!;
  const { status } = useApp();
  const [simple] = useSimpleMenu(status?.me.user.role === "admin");
  const [all, setAll] = useState(false);
  const few = simpleTools(s.tools);
  const cut = simple && !all && few.length < s.tools.length;
  return (
    <>
      <PageHeader title={s.label} subtitle={s.blurb} />
      <div className="flex flex-col gap-7">
        {grouped(cut ? few : s.tools).map(({ group, tools }) => (
          <section key={group || "tools"} aria-label={group || s.label}>
            {group && <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.14em] text-white/55">{group}</h2>}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {tools.map(({ href, label, blurb, icon: Icon }) => (
                <Link key={href} href={href} className={`focus-ring glass group flex items-start gap-3 rounded-2xl p-4 transition-colors hover:bg-white/[0.06] ${group === "Start here" ? "ring-1 ring-mint-400/25" : ""}`}>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mint-400/[0.1] text-mint-300 ring-1 ring-mint-400/20">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-[15px] font-semibold text-white">
                      {label}
                      <ArrowRight className="h-4 w-4 text-white/50 transition-transform group-hover:translate-x-0.5 group-hover:text-mint-300" />
                    </span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-white/60">{blurb}</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ))}
        {cut && (
          <div className="flex flex-col items-start gap-2">
            <Button variant="secondary" size="lg" onClick={() => setAll(true)}>Show all {s.tools.length} tools</Button>
            <p className="text-[13px] text-white/50">These are the easiest tools. More are here when you are ready.</p>
          </div>
        )}
      </div>
    </>
  );
}
