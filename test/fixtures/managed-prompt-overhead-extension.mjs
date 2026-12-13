/** Offline native provider that records prompt text, declarations and real tool results. */
import { appendFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createAssistantMessageEventStream, getCurrentSystemPrompt, getCurrentTools } from "@earendil-works/pi-ai";
import { Type } from "typebox";

const directory = process.env.PITTY_PROMPT_FIXTURE_DIR;
if (!directory) throw new Error("PITTY_PROMPT_FIXTURE_DIR is required.");

const model = {
  id: "fixture", name: "Offline prompt fixture", api: "pitty-prompt-fixture-api",
  provider: "pitty-prompt-fixture", baseUrl: "https://fixture.invalid",
  reasoning: false, input: ["text"], contextWindow: 200_000, maxTokens: 1000,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
};

export default function (pi) {
  let requests = 0;
  pi.registerTool({
    name: "prompt_probe", label: "Prompt probe", description: "Return the supplied value for an offline integration check.",
    promptSnippet: "PROMPT_PROBE_DUPLICATE_SNIPPET",
    promptGuidelines: ["PROMPT_PROBE_REQUIRED_GUIDANCE"],
    parameters: Type.Object({ value: Type.String({ description: "The value to return unchanged." }) }),
    async execute(_id, args) {
      writeFileSync(path.join(directory, "probe-executed"), args.value);
      return { content: [{ type: "text", text: "PROMPT_PROBE_EXECUTED: " + args.value }], details: {} };
    },
  });
  pi.on("before_agent_start", (event) => {
    if (process.env.PITTY_PROMPT_EXPLICIT_SECTION === "1") {
      event.systemPromptOptions.sections.tools = "EXPLICIT_CUSTOM_TOOLS_SECTION";
    }
    if (process.env.PITTY_PROMPT_FORCE === "1") {
      event.systemPromptOptions.forceSystemPrompt = "FORCED_PROMPT_MARKER";
    }
  });

  function stream(model, context) {
    const result = createAssistantMessageEventStream();
    const first = ++requests === 1;
    const message = {
      role: "assistant", api: model.api, provider: model.provider, model: model.id,
      content: first ? [
        { type: "toolCall", id: "prompt-read", name: "read", arguments: { path: "input.txt" } },
        { type: "toolCall", id: "prompt-probe", name: "prompt_probe", arguments: { value: "native argument survived" } },
      ] : [{ type: "text", text: "Prompt fixture completed." }],
      stopReason: first ? "toolUse" : "stop", timestamp: Date.now(),
      usage: { input: 1, output: 1, cacheRead: 0, cacheWrite: 0, totalTokens: 2,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } },
    };
    queueMicrotask(() => {
      appendFileSync(path.join(directory, "requests.jsonl"), JSON.stringify({
        prompt: getCurrentSystemPrompt(context.messages),
        tools: getCurrentTools(context.messages),
        results: context.messages.filter((entry) => entry.role === "toolResult"),
      }) + "\n");
      result.push({ type: "start", partial: { ...message, content: [] } });
      result.push({ type: "done", reason: message.stopReason, message });
      result.end(message);
    });
    return result;
  }

  pi.registerProvider({
    id: model.provider, name: "Offline prompt fixture", baseUrl: model.baseUrl,
    auth: { apiKey: {
      name: "Synthetic local fixture",
      check: async () => ({ type: "api_key", source: "fixture" }),
      resolve: async () => ({ auth: { apiKey: "fixture-never-sent" }, source: "fixture" }),
    } },
    getModels: () => [model],
    refreshModels: async () => {},
    filterModels: (models) => models,
    stream, streamSimple: stream,
  });
}
