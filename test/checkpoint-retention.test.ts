import { test, expect } from "bun:test";
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { planCheckpointRetirement } from "../scripts/checkpoint-retention.mjs";
import { copyWithoutRetiredStates } from "../scripts/prune-code-checkpoints.mjs";
// @ts-expect-error managed vendored runtime module is JavaScript without declarations
import { decodeSessionState, encodeSessionState } from "../vendor/pi-code-tool-0.6.2/state-codec.js";

function state(id:string,parentId:string|null,offset:number,status="ok",cell?:string) {
  return {type:"message",id,parentId,message:{role:"toolResult",toolName:"code",details:{status,...(cell?{cell:{status:cell}}:{})}},ref:{offset,length:100}};
}
const compact=(id:string,parentId:string,firstKeptEntryId:string)=>({type:"compaction",id,parentId,firstKeptEntryId});
const plain=(id:string,parentId:string)=>({type:"message",id,parentId,message:{role:"user"}});
const ref=(e:any)=>e.ref;
test("keeps every state in retained suffix and last predecessor, not all compacted history",()=>{
  const plan=planCheckpointRetirement([state("a",null,1),state("b","a",102),plain("p","b"),state("c","p",203),compact("x","c","p"),state("d","x",304)],ref);
  expect(plan.retire.map(r=>r.id)).toEqual(["a"]);
  expect(plan.kept).toBe(3);
});
test("does not prune the only checkpoint before a successful compaction",()=>{
  const plan=planCheckpointRetirement([state("a",null,1),plain("p","a"),compact("x","p","p")],ref);
  expect(plan.kept).toBe(1);expect(plan.retire).toEqual([]);
});
test("preserves old branch and pending or paused cells",()=>{
  const plan=planCheckpointRetirement([state("a",null,1),state("b","a",102,"suspended"),state("c","b",203,"ok","running"),state("d","c",304),plain("p","d"),compact("x","p","p"),plain("other","a")],ref);
  expect(plan.retire).toEqual([]);expect(plan.branches).toBe(2);
});
test("invalid compaction boundary is conservative; broken graph rejects",()=>{
  expect(planCheckpointRetirement([state("a",null,1),compact("x","a","missing")],ref).retire).toEqual([]);
  expect(()=>planCheckpointRetirement([state("a","missing",1)],ref)).toThrow("Missing session parent");
  expect(()=>planCheckpointRetirement([state("a","b",1),state("b","a",102)],ref)).toThrow("Unreachable");
});
test("copy retirement preserves all non-checkpoint bytes and leaves original intact",()=>{
  const dir=mkdtempSync(join(tmpdir(),"pitty-retention-"));
  try{
    const source=join(dir,"s.jsonl"), target=join(dir,"copy.jsonl");
    const retired=JSON.stringify("old-state-ß".repeat(90000));
    const input=Buffer.from('{"id":"a","text":"😀","state":'+retired+'}\n{"id":"b","state":"current","text":"keep"}\n');
    const start=input.indexOf(Buffer.from(retired));
    writeFileSync(source,input);
    copyWithoutRetiredStates(source,target,[{offset:start,length:Buffer.byteLength(retired)}]);
    expect(readFileSync(source)).toEqual(input);
    const copy=readFileSync(target,"utf8");
    expect(copy).toBe(input.toString("utf8").replace(retired,JSON.stringify("pi-code-tool:pruned-v1:compacted")));
    expect(()=>copyWithoutRetiredStates(source,target,[])).toThrow();
    expect(()=>copyWithoutRetiredStates(source,join(dir,"bad"),[{offset:1,length:3}])).toThrow("quoted JSON");
    expect(existsSync(join(dir,"bad"))).toBe(false);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test("retired checkpoints explicitly block Python restoration; legacy codec remains readable",()=>{
  expect(()=>decodeSessionState("pi-code-tool:pruned-v1:compacted")).toThrow("retired after compaction");
  const old=JSON.stringify({version:3,checkpoint:"x".repeat(8000)});
  expect(decodeSessionState(encodeSessionState(old))).toBe(old);
});
