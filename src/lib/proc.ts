import "server-only";
import { spawn } from "child_process";

/** Runs a command (ffmpeg, ffprobe…) and resolves with its output; rejects with the tail of stderr on failure. */
export function runCmd(cmd: string, args: string[], timeoutMs = 10 * 60_000): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    let timedOut = false;
    const t = setTimeout(() => {
      timedOut = true;
      p.kill("SIGKILL");
    }, timeoutMs);
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err = (err + d).slice(-4000)));
    p.on("error", (e) => {
      clearTimeout(t);
      reject(e);
    });
    p.on("close", (code, signal) => {
      clearTimeout(t);
      if (code === 0) return resolve(out);
      const why = timedOut ? "timed out" : signal ? `killed by ${signal}` : `exit ${code}`;
      reject(new Error(`${cmd} failed (${why}): ${err.slice(-600)}`));
    });
  });
}

export async function ffmpegAvailable() {
  try {
    await runCmd("ffmpeg", ["-hide_banner", "-version"], 15_000);
    return true;
  } catch {
    return false;
  }
}

export async function mediaDuration(file: string) {
  const out = await runCmd("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file], 30_000);
  return Number(out.trim()) || 0;
}
