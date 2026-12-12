import { expect, test } from "bun:test";
import { Renderable } from "@opentui/core";
import { createMemo, createSignal, For } from "solid-js";
import { testRender } from "@opentui/solid";
import { ConversationModel } from "../src/state/conversation.ts";
import type { AppSignals } from "../src/state/app-signals.ts";
import { createSessionProjections } from "../src/tabs/app-session-projections.ts";
import { createTabRuntime } from "../src/tabs/runtime.ts";
import { createAppTranscriptScroll } from "../src/tabs/app-transcript-scroll.ts";
import { initialMessageWindowStart, MAX_LIVE_MESSAGE_WINDOW } from "../src/ui/message-window.ts";
import { createMessageRenderer } from "../src/ui/message-renderer.tsx";
import { PromptComposer } from "../src/ui/prompt-composer.tsx";
import type { ConversationItem } from "../src/types.ts";

function row(i: number): ConversationItem {
  if (i % 3 === 0) return { kind: "assistant", id: "a"+i, text: "Read the code and verify the result. "+i, thinking: "", timestamp: i, status: "done" };
  return { kind: "tool", id: "t"+i, toolCallId: "call"+i, name: "read", args: { path: "src/file-"+i+".ts" }, output: "File content "+i+"\n"+"line of source code\n".repeat(12), timestamp: i, status: "done", isError: false };
}

function fixture(seedCount = 651) {
  const conversation = new ConversationModel(Array.from({ length: seedCount }, (_, i) => row(i)));
  const runtime = createTabRuntime({ id: "long", cwd: process.cwd(), conversation });
  const signals = {
    revision: createSignal(0),
    conversationRevision: createSignal(0),
    conversationStructureRevision: createSignal(0),
    pendingSteers: createSignal([]),
    messageWindowStart: createSignal(initialMessageWindowStart(conversation.items.length)),
    showJumpLatest: createSignal(false),
  } as unknown as AppSignals;
  const projections = createSessionProjections({ cwd: process.cwd(), signals, activeRuntime: () => runtime });
  const count = () => conversation.items.length - signals.messageWindowStart[0]();
  const append = (n: number) => {
    const start = conversation.items.length;
    for (let i = 0; i < n; i++) conversation.items.push(row(start+i));
    projections.conversationTouch("structure");
  };
  return { conversation, runtime, signals, projections, count, append };
}

test("ordinary structural updates keep the long-session live transcript bounded and do not discard history", () => {
  const f = fixture();
  for (let i = 0; i < 46; i++) f.append(100);
  expect(f.conversation.items.length).toBe(5251);
  expect(f.count()).toBeLessThanOrEqual(MAX_LIVE_MESSAGE_WINDOW);
  expect(f.conversation.items[0]?.id).toBe("a0");
  expect(f.conversation.items.at(-1)?.id).toBe(row(5250).id);
  f.signals.showJumpLatest[1](true);
  const oldStart = f.signals.messageWindowStart[0]();
  f.append(30);
  expect(f.signals.messageWindowStart[0]()).toBe(oldStart);
  const scroll = createAppTranscriptScroll({
    signals: f.signals, getScroll: () => undefined, getSubagentScroll: () => undefined,
    dimensions: () => ({width:100,height:30}), inspectSubagent: () => false,
    activeRuntime: () => f.runtime, activeTabId: () => f.runtime.id, isRuntimeActive: () => true,
  });
  scroll.scrollToBottom();
  expect(f.count()).toBeLessThanOrEqual(MAX_LIVE_MESSAGE_WINDOW);
  expect(f.signals.showJumpLatest[0]()).toBe(false);
});

test("loading older history is not undone by incoming RPC events", () => {
  const f = fixture();
  const original = f.signals.messageWindowStart[0]();
  const scroll = createAppTranscriptScroll({
    signals: f.signals, getScroll: () => undefined, getSubagentScroll: () => undefined,
    dimensions: () => ({width:100,height:30}), inspectSubagent: () => false,
    activeRuntime: () => f.runtime, activeTabId: () => f.runtime.id, isRuntimeActive: () => true,
  });
  scroll.loadOlderMessages();
  expect(f.signals.showJumpLatest[0]()).toBe(true);
  expect(f.signals.messageWindowStart[0]()).toBe(original - 100);
  f.append(200);
  expect(f.signals.messageWindowStart[0]()).toBe(original - 100);
  scroll.scrollToBottom();
  expect(f.count()).toBe(MAX_LIVE_MESSAGE_WINDOW);
});

test("assigning fork entry IDs replaces only changed rows", () => {
  const model = new ConversationModel([
    { kind:"user", id:"u", text:"one", timestamp:1, optimistic:false },
    { kind:"user", id:"v", text:"two", timestamp:2, optimistic:false, entryId:"old" },
  ]);
  const [u,v] = model.items;
  expect(model.assignEntryIds(["new","old"])).toBe(true);
  expect(model.items[0]).not.toBe(u);
  expect(model.items[1]).toBe(v);
  expect(model.assignEntryIds(["new","old"])).toBe(false);
  expect(model.assignEntryIds([undefined,"old"])).toBe(true);
  expect(model.items[0]).toEqual(u!);
});

test("long-session headless UI workload", async () => {
  const f = fixture();
  const baseline = Renderable.renderablesByNumber.size;
  let editor: import("@opentui/core").TextareaRenderable | undefined;
  let reads = 0;
  let setNow!: (v:number)=>void;
  const setup = await testRender(() => {
    const visible = createMemo(() => {
      f.signals.conversationRevision[0]();
      return f.conversation.items.slice(f.signals.messageWindowStart[0]());
    });
    const [now, updateNow] = createSignal(Date.now());
    setNow = updateNow;
    const owned = new Map();
    const render = createMessageRenderer({
      visibleItems: () => { reads++; return visible(); }, activeRuntime: () => f.runtime,
      lastCompactionCompletion: () => undefined,
      compactionSummaryExpanded: () => false, setCompactionSummaryExpanded: v => typeof v === "function" ? v(false) : v,
      viewportHeight: () => 30, ownedVisibleSubagentTargets: () => owned,
      thinkingIsExpanded: () => false, toggleThinkingItem() {}, toolExpanded: () => false, toggleTool() {},
      diffExpanded: () => false, toggleDiff() {}, streaming: () => true, forkAt: async () => {},
      inspectSubagentTarget() {}, clockNow: now,
    });
    return <box width="100%" height="100%" flexDirection="column">
      <scrollbox flexGrow={1} minHeight={1} stickyScroll stickyStart="bottom" viewportCulling>
        <For each={visible().map(x => x.id)}>{id => render(id)}</For>
      </scrollbox>
      <PromptComposer streaming={() => true} focused={() => true} placeholder={() => null}
        onEditor={e=>{editor=e}} onPaste={()=>{}} onKeyDown={()=>{}} onMouseDown={()=>{}}
        onContentChange={()=>{}} onCursorChange={()=>{}} onSubmit={()=>{}}/>
    </box>;
  }, {width:120,height:32});
  try {
    await setup.flush();
    const growthStart = performance.now();
    // 12 groups model successive tool/assistant results without a user submit.
    for(let i=0;i<12;i++){
      f.append(75);
      await setup.flush();
    }
    const growthMs = performance.now()-growthStart;
    reads=0;
    const updates:number[]=[];
    for(let i=0;i<20;i++){
      const before=performance.now();
      const last=f.conversation.items.at(-1)!;
      if(last.kind==="assistant") f.conversation.items[f.conversation.items.length-1]={...last,text:last.text+" x"};
      else if(last.kind==="tool") f.conversation.items[f.conversation.items.length-1]={...last,output:last.output+" x"};
      f.projections.conversationTouch("stream");
      await setup.flush();
      updates.push(performance.now()-before);
    }
    const updateReads=reads;
    const typing:number[]=[];
    for(let i=0;i<10;i++){
      const before=performance.now();
      await setup.mockInput.typeText("x");
      setNow(Date.now());
      await setup.flush();
      typing.push(performance.now()-before);
    }
    const p=(xs:number[],q:number)=>Number([...xs].sort((a,b)=>a-b)[Math.ceil(xs.length*q)-1]!.toFixed(2));
    console.log("LIVE_WINDOW_BENCH "+JSON.stringify({
      total:f.conversation.items.length, mounted:f.count(), renderables:Renderable.renderablesByNumber.size-baseline,
      growthMs:Math.round(growthMs), updateMedianMs:p(updates,.5), updateP95Ms:p(updates,.95),
      typingMedianMs:p(typing,.5), typingP95Ms:p(typing,.95), updateReads,
    }));
    expect(editor?.plainText).toBe("xxxxxxxxxx");
    expect(f.count()).toBeLessThanOrEqual(MAX_LIVE_MESSAGE_WINDOW);
  } finally {setup.renderer.destroy();}
}, 90_000);
