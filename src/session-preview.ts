import { open, type FileHandle } from "node:fs/promises";
import type { SessionChoice } from "./sessions.ts";

// Sessions with image and tool output can reach tens of GiB. Never load a
// complete large history just to choose one. Drop split records at both edges.
const headBytes = 256 * 1024;
const tailBytes = 2 * 1024 * 1024;

async function readRange(file: FileHandle, start: number, length: number) {
  const buffer = Buffer.allocUnsafe(length);
  let used = 0;
  while (used < length) {
    const { bytesRead } = await file.read(buffer, used, length - used, start + used);
    if (!bytesRead) break;
    used += bytesRead;
  }
  return buffer.toString("utf8", 0, used);
}

function clean(value: unknown): string {
  return typeof value === "string" ? value.replace(/[\x00-\x1f\x7f-\x9f\s]+/g, " ").trim() : "";
}

function text(content: unknown): string {
  if (!Array.isArray(content)) return clean(content);
  return content.filter(b => b?.type === "text").map(b => clean(b.text)).join(" ").trim();
}

function parse(line: string) {
  try { return JSON.parse(line); } catch { return undefined; }
}

export async function readSessionPreview(path: string): Promise<SessionChoice | undefined> {
  const file = await open(path, "r");
  try {
    const { size, mtime } = await file.stat();
    const sampled = size > headBytes + tailBytes;
    const head = await readRange(file, 0, sampled ? headBytes : size);
    const lines = head.split("\n");
    if (sampled) lines.pop();
    const header = parse(lines.shift() ?? "");
    if (header?.type !== "session" || typeof header.id !== "string" || !header.id) return;
    let title = "", firstMessage = "", selected = "", selectedProvider = "";
    let model = "", provider = "", prompt = "", answer = "";
    let activity = 0, count = 0;
    function consume(records: string[]) {
      for (const line of records) {
        const entry = parse(line);
        if (entry?.type === "session_info") title = clean(entry.name);
        if (entry?.type === "model_change") {
          selected = clean(entry.modelId);
          selectedProvider = clean(entry.provider);
        }
        if (entry?.type !== "message") continue;
        count++;
        const msg = entry.message;
        if (msg?.role !== "assistant" && msg?.role !== "user") continue;
        const ms = typeof msg.timestamp === "number" ? msg.timestamp : Date.parse(entry.timestamp);
        if (Number.isFinite(ms) && ms > activity && ms <= 8.64e15) activity = ms;
        if (msg.role === "user") {
          const value = text(msg.content);
          if (value) {
            firstMessage ||= value;
            prompt = value.slice(0, 180);
          }
        } else {
          // A model change without an assistant turn is not the model that did the work.
          model = clean(msg.model);
          provider = clean(msg.provider);
          selected = selectedProvider = "";
          const value = text(msg.content);
          if (value) answer = value.slice(0, 180);
        }
      }
    }
    consume(lines);
    if (sampled) {
      // The middle can contain model switches. Never present head activity as recent.
      activity = 0;
      model = provider = selected = selectedProvider = prompt = answer = "";
      const tail = await readRange(file, size - tailBytes, tailBytes);
      consume(tail.split("\n").slice(1));
    }
    return {
      path, id: header.id, name: title || firstMessage.slice(0, 80) || "Unnamed session",
      modified: activity ? new Date(activity) : mtime,
      firstMessage, model, provider, selected, selectedProvider, preview: prompt || answer,
      ...(sampled ? {} : { messageCount: count }),
    };
  } finally {
    await file.close();
  }
}
