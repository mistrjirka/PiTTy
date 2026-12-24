import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { readSessionPreview } from "./session-preview.ts";
import { SessionManager, type SessionInfo } from "@earendil-works/pi-coding-agent";

export type SessionChoice = {
  path: string;
  id: string;
  name: string;
  modified: Date;
  messageCount?: number;
  model?: string;
  provider?: string;
  selected?: string;
  selectedProvider?: string;
  preview?: string;
  firstMessage: string;
};

export type SessionDiscoveryProgress = {
  loaded: number;
  total: number;
};

export type SessionDiscoveryState =
  | { kind: "loading"; progress?: SessionDiscoveryProgress }
  | { kind: "success"; choices: SessionChoice[] }
  | { kind: "empty"; choices: [] }
  | { kind: "error"; error: string };

export function mapSessionInfo(info: SessionInfo): SessionChoice {
  return {
    path: info.path,
    id: info.id,
    name: info.name?.trim() || info.firstMessage.trim().slice(0, 80) || "Unnamed session",
    modified: info.modified,
    messageCount: info.messageCount,
    firstMessage: info.firstMessage,
  };
}

export function prepareSessionChoices(infos: (SessionInfo | SessionChoice)[], activePath?: string): SessionChoice[] {
  return infos
    .filter((info) => info.path !== activePath)
    .map(info => "allMessagesText" in info ? mapSessionInfo(info) : info)
    .sort((a, b) => b.modified.getTime() - a.modified.getTime());
}

export function filterSessionChoices(choices: SessionChoice[], query: string): SessionChoice[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return choices;
  const terms = normalized.split(/\s+/);
  // A mention of another agent in the prompt must not outrank that agent's session.
  // Stable sorting preserves recency within each group.
  return choices.flatMap(choice => {
    const identity = [choice.id, choice.model, choice.provider].join(" ").toLowerCase();
    const label = [choice.name, choice.selected, choice.selectedProvider].join(" ").toLowerCase();
    const body = [choice.firstMessage, choice.preview].join(" ").toLowerCase();
    let rank = 0;
    for (const term of terms) {
      if (identity.includes(term)) continue;
      if (label.includes(term)) rank += 1;
      else if (body.includes(term)) rank += 2;
      else return [];
    }
    return [{ choice, rank }];
  }).sort((a, b) => a.rank - b.rank).map(match => match.choice);
}

export async function discoverSessions(cwd: string, activePath?: string, onProgress?: (loaded: number, total: number) => void): Promise<SessionChoice[]> {
  const dir = SessionManager.create(cwd).getSessionDir();
  const files = (await readdir(dir, { withFileTypes: true }))
    .filter(entry => entry.isFile() && entry.name.endsWith(".jsonl"))
    .map(entry => join(dir, entry.name))
    .filter(path => path !== activePath);
  const choices: SessionChoice[] = [];
  for (let i = 0; i < files.length; i += 4) {
    const batch = await Promise.all(files.slice(i, i + 4).map(async path => {
      // Ignore an unreadable or concurrently removed file without losing its siblings.
      try { return await readSessionPreview(path); } catch { return undefined; }
    }));
    for (const choice of batch) if (choice) choices.push(choice);
    onProgress?.(Math.min(i + 4, files.length), files.length);
  }
  return prepareSessionChoices(choices);
}

export function sessionHeading(choice: SessionChoice): string {
  const model = choice.model || (choice.selected ? "Selected " + choice.selected : "");
  return [model, choice.name].filter(Boolean).join("  ·  ");
}

export function sessionActivity(choice: SessionChoice): string {
  const d = choice.modified;
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
    " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  const switched = choice.selected && choice.model && choice.selected !== choice.model;
  return [stamp, choice.id.slice(0, 8), switched ? "Selected " + choice.selected : "",
    choice.preview && choice.preview !== choice.name ? choice.preview : "",
    choice.messageCount == null ? "" : choice.messageCount + " messages",
  ].filter(Boolean).join(" · ");
}
