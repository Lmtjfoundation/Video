"use client";
import { PageHeader } from "@/components/ui";
import { MotionWorkspace } from "@/components/motion-workspace";

/** Motion Studio: motion transfer and motion control with many reference slots. The workspace is shared with Vueio Video. */
export default function MotionStudioPage() {
  return (
    <>
      <PageHeader title="Motion Studio" subtitle="Motion transfer and motion control: your characters perform the moves from your reference clips. Fill as many slots as you need; Vueio films every shot and cuts them together in order." />
      <MotionWorkspace />
    </>
  );
}
