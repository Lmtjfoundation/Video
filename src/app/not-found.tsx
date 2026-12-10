"use client";

import Link from "next/link";
import { Compass } from "lucide-react";
import { buttonVariants, Card, Empty } from "@/components/ui";

/** Any address the app doesn't have: say so plainly and point back to the tools, instead of a bare "404". */
export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl py-10">
      <Card>
        <Empty
          icon={<Compass className="h-6 w-6" />}
          title="This page isn't here"
          body="The link may be old, or this tool may still be on its way. Everything you've made is safe in My Media."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/" className={buttonVariants({ variant: "primary" })}>Go home</Link>
              <Link href="/media" className={buttonVariants({ variant: "secondary" })}>My Media</Link>
            </div>
          }
        />
      </Card>
    </div>
  );
}
