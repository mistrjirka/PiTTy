import { expect, test } from "bun:test";
import { createSignal } from "solid-js";
import { TranscriptRows } from "../src/ui/transcript-rows.tsx";
import { ConversationModel } from "../src/state/conversation.ts";
import type { ConversationItem } from "../src/types.ts";
import { mount } from "./render-helpers/mount.tsx";
import { useRenderTestEnv } from "./render-helpers/test-env.ts";

useRenderTestEnv();

test("live final answer unmounts completed trace, next turn stays open, and manual toggles persist", async () => {
	const m = new ConversationModel();
	const apply = (event: Record<string, unknown>) => m.apply(event);
	const [items, setItems] = createSignal<ConversationItem[]>([]);
	const [expanded, setExpanded] = createSignal(new Set<string>());
	const publish = () => setItems([...m.items]);
	const user = (text: string) => {
		const message = { role:"user", content:text, timestamp:Date.now() };
		apply({type:"message_start",message});
		apply({type:"message_end",message});
	};
	const answer = (text: string, stopReason: string) => {
		apply({type:"message_start",message:{role:"assistant",content:[]}});
		apply({type:"message_update",assistantMessageEvent:{type:"text_delta",delta:text}});
		apply({type:"message_end",message:{role:"assistant",content:[{type:"text",text}],stopReason}});
	};
	const tool = (id: string) => {
		apply({type:"tool_execution_start",toolCallId:id,toolName:"read",args:{}});
		apply({type:"tool_execution_end",toolCallId:id,toolName:"read",result:{content:[{type:"text",text:id}]},isError:false});
	};
	const startTurn = (n: number) => {
		apply({type:"agent_start"});
		user("request-"+n);
		answer("progress-"+n, "toolUse");
		tool("result-"+n);
		publish();
	};
	const final = (n: number) => {
		answer("final-"+n, "stop");
		apply({type:"agent_settled"});
		publish();
	};
	startTurn(1);
	const firstTool = m.items.find(i => i.kind === "tool")!.id;
	const setup = await mount(() => (
		<box width="100%" height="100%" flexDirection="column">
			<TranscriptRows visibleItems={items} spawnGroupByFirstId={() => new Map()}
				toolExpanded={id=>expanded().has(id)} toggleTool={id=>setExpanded(prev=>{
					const next=new Set(prev);
					if(next.has(id)) next.delete(id); else next.add(id);
					return next;
				})}
				inspectTarget={()=>{}} now={()=>0} renderItem={id=><text id={id}>{
					(() => { const i = items().find(i=>i.id===id); return i?.kind==="tool" ? i.output : i?.kind==="user" || i?.kind==="assistant" ? i.text : ""; })()
				}</text>}/>
		</box>
	), 100, 30);
	const flush = async () => { await setup.flush(); await setup.waitForVisualIdle({quietFrames:2,maxFrames:120}); };
	const frame = () => setup.captureCharFrame();
	const exists = (id: string) => setup.renderer.root.findDescendantById(id);
	expect(frame()).toContain("progress-1");
	expect(exists(firstTool)).toBeDefined();
	expect(frame()).not.toContain("Tool trace");
	final(1);
	await flush();
	const firstFinal = m.items.at(-1)!.id;
	const trace1 = "trace:"+firstFinal+":"+firstTool;
	expect(frame()).toContain("Tool trace · 1 tool call");
	expect(frame()).toContain("request-1");
	expect(frame()).toContain("final-1");
	expect(frame()).toContain("progress-1");
	expect(exists(firstTool)).toBeUndefined();
	startTurn(2);
	await flush();
	const secondTool = m.items.filter(i=>i.kind==="tool").at(-1)!.id;
	expect(exists(firstTool)).toBeUndefined();
	expect(exists(secondTool)).toBeDefined();
	expect(frame()).toContain("progress-2");
	const click = async (id: string) => {
		const header=exists(id+"-toggle")!;
		expect(header).toBeDefined();
		await setup.mockMouse.click(header.x+2,header.y);
		await flush();
	};
	await click(trace1);
	expect(exists(firstTool)).toBeDefined();
	expect(exists(secondTool)).toBeDefined();
	await click(trace1);
	expect(exists(firstTool)).toBeUndefined();
	final(2);
	await flush();
	const trace2 = "trace:"+m.items.at(-1)!.id+":"+secondTool;
	expect(exists(trace2)).toBeDefined();
	expect(exists(firstTool)).toBeUndefined();
	expect(exists(secondTool)).toBeUndefined();
	expect(frame()).toContain("final-2");
	await click(trace1);
	startTurn(3);
	await flush();
	expect(exists(firstTool)).toBeDefined();
	expect(exists(secondTool)).toBeUndefined();
	expect(frame()).toContain("progress-3");
});

test("collapsing a completed 100-call trace destroys its native message cards", async () => {
	const { Renderable } = await import("@opentui/core");
	const { MessageView } = await import("../src/ui/message.tsx");
	const rows: ConversationItem[] = [
		{kind:"user",id:"request",text:"do work",timestamp:1,optimistic:false},
		...Array.from({length:100},(_,i):ConversationItem=>({
			kind:"tool",id:"tool-"+i,toolCallId:"call-"+i,name:"read",
			args:{path:"file-"+i+".ts"},output:"line of code\n".repeat(12),
			timestamp:i+2,status:"done",isError:false,
		})),
	];
	const [items,setItems] = createSignal(rows);
	const baseline=Renderable.renderablesByNumber.size;
	const setup = await mount(() => (
		<scrollbox width="100%" height="100%" scrollY stickyScroll stickyStart="bottom">
			<TranscriptRows visibleItems={items} spawnGroupByFirstId={()=>new Map()}
				toolExpanded={()=>false} toggleTool={()=>{}} inspectTarget={()=>{}}
				now={()=>0} renderItem={id=>{
					const row=items().find(i=>i.id===id)!;
					return <MessageView item={row} showThinking thinkingExpanded={false} toolExpanded={false}/>;
				}}/>
		</scrollbox>
	), 100, 30);
	const expandedObjects=Renderable.renderablesByNumber.size-baseline;
	setItems([...rows,{kind:"assistant",id:"final",text:"Finished.",thinking:"",timestamp:150,status:"done",stopReason:"stop"}]);
	await setup.flush();
	await setup.waitForVisualIdle({quietFrames:2,maxFrames:120});
	const foldedObjects=Renderable.renderablesByNumber.size-baseline;
	console.log("TURN_TRACE_OBJECTS "+JSON.stringify({expanded:expandedObjects,folded:foldedObjects}));
	expect(setup.renderer.root.findDescendantById("tool-99")).toBeUndefined();
	expect(setup.captureCharFrame()).toContain("100 tool calls");
	expect(setup.captureCharFrame()).toContain("Finished.");
	expect(foldedObjects).toBeLessThan(expandedObjects/4);
});


test("a new user folds finished tools without a final and later answers preserve manual expansion", async () => {
	const rows: ConversationItem[] = [
		{ kind: "user", id: "first-user", text: "FIRST_USER", timestamp: 1, optimistic: false },
		{ kind: "assistant", id: "plan", text: "VISIBLE_PLAN", thinking: "", timestamp: 2, status: "done", stopReason: "toolUse" },
		{ kind: "tool", id: "finished-tool", toolCallId: "finished", name: "read", args: {}, output: "FINISHED_OUTPUT", timestamp: 3, status: "done", isError: false },
		{ kind: "assistant", id: "progress", text: "VISIBLE_PROGRESS", thinking: "", timestamp: 4, status: "done", stopReason: "toolUse" },
		{ kind: "tool", id: "running-tool", toolCallId: "running", name: "bash", args: {}, output: "RUNNING_OUTPUT", timestamp: 5, status: "streaming", isError: false },
	];
	const [items, setItems] = createSignal(rows);
	const [expanded, setExpanded] = createSignal(new Set<string>());
	const setup = await mount(() => (
		<box width="100%" height="100%" flexDirection="column">
			<TranscriptRows visibleItems={items} spawnGroupByFirstId={() => new Map()}
				toolExpanded={id => expanded().has(id)} toggleTool={id => setExpanded(previous => {
					const next = new Set(previous);
					if (next.has(id)) next.delete(id); else next.add(id);
					return next;
				})}
				inspectTarget={() => {}} now={() => 0} renderItem={id => <text id={id}>{
					(() => { const item = items().find(row => row.id === id); return item?.kind === "tool" ? item.output : item?.kind === "user" || item?.kind === "assistant" ? item.text : ""; })()
				}</text>} />
		</box>
	), 100, 25);
	const flush = async () => { await setup.flush(); await setup.waitForVisualIdle({ quietFrames: 2, maxFrames: 120 }); };
	const exists = (id: string) => setup.renderer.root.findDescendantById(id);
	expect(exists("finished-tool")).toBeDefined();
	setItems([...rows, { kind: "user", id: "next-user", text: "NEXT_USER", timestamp: 6, optimistic: true }]);
	await flush();
	const traceId = "trace:next-user:finished-tool";
	const header = exists(traceId + "-toggle")!;
	expect(header).toBeDefined();
	expect(exists("finished-tool")).toBeUndefined();
	expect(exists("running-tool")).toBeDefined();
	for (const text of ["FIRST_USER", "VISIBLE_PLAN", "VISIBLE_PROGRESS", "NEXT_USER", "RUNNING_OUTPUT"])
		expect(setup.captureCharFrame()).toContain(text);
	await setup.mockMouse.click(header.x + 2, header.y);
	await flush();
	const expandedTool = exists("finished-tool");
	expect(expandedTool).toBeDefined();
	setItems([...items(), { kind: "assistant", id: "later-final", text: "LATER_FINAL", thinking: "", timestamp: 7, status: "done", stopReason: "stop" }]);
	await flush();
	expect(exists(traceId + "-toggle")).toBe(header);
	expect(exists("finished-tool")).toBe(expandedTool);
	expect(exists("running-tool")).toBeDefined();
	expect(setup.captureCharFrame()).toContain("LATER_FINAL");
	await setup.mockMouse.click(header.x + 2, header.y);
	await flush();
	expect(exists("finished-tool")).toBeUndefined();
	expect(exists("running-tool")).toBeDefined();
});
