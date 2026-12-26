import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";

const execute = promisify(execFile);
const desktopKeys = new Set(["DISPLAY", "WAYLAND_DISPLAY", "XDG_CURRENT_DESKTOP", "XDG_SESSION_TYPE", "KDE_SESSION_VERSION"]);

// A persistent Herdr server may have started before Plasma or from an SSH client.
// Only supply display settings to the child, never replace Pi's environment.
export async function loginDesktop(env = process.env): Promise<NodeJS.ProcessEnv> {
  if (process.platform !== "linux" || env.DISPLAY || env.WAYLAND_DISPLAY ||
      env.TERM_PROGRAM !== "herdr" || !env.XDG_RUNTIME_DIR) return env;
  try {
    const { stdout } = await execute("systemctl", ["--user", "show-environment"], { timeout: 2000 });
    const child = { ...env };
    for (const line of stdout.split("\n")) {
      const match = /^([A-Z_]+)=([\w./:+-]+)$/.exec(line);
      if (match && desktopKeys.has(match[1]!)) child[match[1]!] = match[2]!;
    }
    return child;
  } catch { return env; }
}

export function desktopAction(command: string, args: string[], env: NodeJS.ProcessEnv, input?: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env, shell: false, stdio: [input ? "pipe" : "ignore", "ignore", "ignore"] });
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("Desktop action timed out"));
    }, 10000);
    const finish = (ok: boolean) => {
      clearTimeout(timer);
      if (ok) resolve();
      else reject(new Error("Desktop action failed"));
    };
    child.once("error", () => finish(false));
    child.once("exit", code => finish(code === 0 || (command === "explorer.exe" && code === 1)));
    if (input && child.stdin) {
      child.stdin.once("error", () => finish(false));
      child.stdin.end(input);
    }
  });
}

export async function copyDesktopLink(url: string, terminalCopy: (text: string) => boolean): Promise<string> {
  const env = await loginDesktop();
  const commands: [string, string[], string?][] = [];
  if (process.platform === "darwin") commands.push(["pbcopy", [], url]);
  if (process.platform === "win32") commands.push(["clip.exe", [], url]);
  if (env.WAYLAND_DISPLAY) commands.push(["wl-copy", [], url]);
  if (env.XDG_CURRENT_DESKTOP?.split(":").includes("KDE")) {
    commands.push(["qdbus6", ["org.kde.klipper", "/klipper", "org.kde.klipper.klipper.setClipboardContents", url]]);
  }
  if (env.DISPLAY) commands.push(["xclip", ["-selection", "clipboard"], url], ["xsel", ["--clipboard", "--input"], url]);
  for (const [command, args, input] of commands) {
    try {
      await desktopAction(command, args, env, input);
      return "Sign-in link copied.";
    } catch { /* Try the next installed clipboard tool. */ }
  }
  if (terminalCopy(url)) return "Sent to terminal clipboard. Check paste.";
  throw new Error("Clipboard unavailable");
}
