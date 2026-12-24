/** Synthetic tests using the actual managed SessionManager and codec, no provider calls. */
import { test, expect } from "bun:test";
import { mkdtempSync, writeFileSync, readFileSync, appendFileSync, rmSync, existsSync, symlinkSync, statfsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
// @ts-expect-error vendored JavaScript runtime
import { decodeSessionState } from "../vendor/pi-code-tool-0.6.2/state-codec.js";

const runtime = process.env.PITTY_TEST_MANAGED_RUNTIME;
const managedTest = runtime && process.platform==="linux" ? test : test.skip;
const managerModule = () => pathToFileURL(join(dirname(runtime!), "core", "session-manager.js")).href;
const state = (name:string) => JSON.stringify({ fixture: name+":"+name.repeat(18000) });
function result(value:string, name:string, detail:Record<string,unknown>={}) {
  return { role:"toolResult", toolCallId:name, toolName:"code", content:[{type:"text",text:name}],
    details:{state:value,status:"ok",calls:[],...detail}, isError:false,timestamp:2 };
}

async function fixture(fn:(SessionManager:any, folder:string)=>Promise<void>|void) {
  // Test on the workspace filesystem if /tmp is not a supported local type.
  const folder=mkdtempSync(join(tmpdir(),"pitty-code-sidecar-"));
  const old=process.env.PITTY_CODE_CHECKPOINT_SIDECARS;
  delete process.env.PITTY_CODE_CHECKPOINT_SIDECARS;
  try{
    if(!new Set([0xef53,0x9123683e,0x58465342,0x01021994,0x794c7630]).has(statfsSync(folder).type>>>0))
      throw Error("Tests need a supported local filesystem");
    const {SessionManager}=await import(managerModule());
    await fn(SessionManager,folder);
  }finally{
    if(old===undefined)delete process.env.PITTY_CODE_CHECKPOINT_SIDECARS;else process.env.PITTY_CODE_CHECKPOINT_SIDECARS=old;
    rmSync(folder,{recursive:true,force:true});
  }
}

managedTest("immutable snapshots, failed append, durable compaction, reopen and native fork", async()=>fixture((SessionManager,folder)=>{
  const session=SessionManager.create(folder,folder);
  let fork: any, reopened: any;
  try {
    session.appendMessage({role:"user",content:"start",timestamp:1});
    const a=result(state("a"),"a"), b=result(state("b"),"b"), c=result(state("c"),"c");
    session.appendMessage(a);session.appendMessage(b);
    const cut=session.appendMessage({role:"user",content:"retained",timestamp:1});
    const leaf=session.appendMessage(c);
    const file=session.getSessionFile();
    const marker=a.details.state;
    expect(marker).toStartWith("pi-code-tool:sidecar-v1:");
    expect(readFileSync(file,"utf8")).not.toContain("a".repeat(100));
    expect(session.readCodeCheckpoint(marker)).toBe(state("a"));
    expect(decodeSessionState(c.details.state,(v:string)=>session.readCodeCheckpoint(v))).toBe(state("c"));
    const persist=session._persist;
    session._persist=()=>{throw Error("synthetic append failure");};
    expect(()=>session.appendCompaction("summary",cut,100)).toThrow("synthetic append failure");
    expect(session.readCodeCheckpoint(marker)).toBe(state("a"));
    session._persist=persist;
    const compact=session.appendCompaction("summary",cut,100);
    expect(()=>session.readCodeCheckpoint(marker)).toThrow("missing or was retired");
    expect(session.readCodeCheckpoint(b.details.state)).toBe(state("b"));
    expect(session.readCodeCheckpoint(c.details.state)).toBe(state("c"));
    const forkFile=session.createBranchedSession(compact);
    expect(forkFile).not.toBe(file);
    expect(session.readCodeCheckpoint(c.details.state)).toBe(state("c"));
    reopened=SessionManager.open(file);
    expect(reopened.readCodeCheckpoint(c.details.state)).toBe(state("c"));
    expect(reopened.getEntry(leaf).message.details.state).toBe(c.details.state);
    expect(()=>reopened.readCodeCheckpoint(marker)).toThrow("missing or was retired");
    session.closeCodeCheckpointStore();
    fork=SessionManager.open(forkFile);
    expect(fork.readCodeCheckpoint(c.details.state)).toBe(state("c"));
    expect(()=>decodeSessionState(c.details.state)).toThrow("compatible managed runtime");
  } finally {session.closeCodeCheckpointStore();reopened?.closeCodeCheckpointStore();fork?.closeCodeCheckpointStore();}
}));

managedTest("an independent process cannot open the same log, independent sessions in one project work",async()=>fixture((SessionManager,folder)=>{
  const first=SessionManager.create(folder,folder), second=SessionManager.create(folder,folder);
  try{
    for(const s of [first,second])s.appendMessage({role:"user",content:"begin",timestamp:1});
    const path=first.getSessionFile();
    expect(second.getSessionFile()).not.toBe(path);
    expect(()=>SessionManager.open(path)).toThrow("open in another process");
    const alias=join(folder,"alias.jsonl");symlinkSync(path,alias);
    expect(()=>SessionManager.open(alias)).toThrow("open in another process");
    const script=`import {SessionManager} from ${JSON.stringify(managerModule())};try{SessionManager.open(process.argv[1]);process.exitCode=42}catch(e){console.error(e.message);process.exitCode=73}`;
    const child=spawnSync("node",["--input-type=module","-e",script,path],{encoding:"utf8"});
    expect(child.status).toBe(73);expect(child.stderr).toContain("open in another process");
    first.closeCodeCheckpointStore();
    const next=spawnSync("node",["--input-type=module","-e",script,path],{encoding:"utf8"});
    expect(next.status).toBe(42);
  }finally{first.closeCodeCheckpointStore();second.closeCodeCheckpointStore();}
}));

managedTest("alternate branches, pins, suspended and detached completion checkpoints survive",async()=>fixture((SessionManager,folder)=>{
  const session=SessionManager.create(folder,folder);
  try{
    session.appendMessage({role:"user",content:"begin",timestamp:1});
    const a=result(state("a"),"a"), b=result(state("b"),"b",{status:"suspended"}), c=result(state("c"),"c",{cell:{id:"pending",status:"running"},status:"running"});
    const old=session.appendMessage(a);session.appendLabelChange(old,"pin");
    session.appendMessage(b);session.appendMessage(c);
    const completed={...result(state("d"),"c"),details:{state:state("d"),status:"ok",calls:[],cell:{id:"pending",status:"complete"}}};
    session.appendToolCompletion("c",completed);
    const cut=session.appendMessage({role:"user",content:"cut",timestamp:1});
    const end=session.appendMessage(result(state("e"),"e"));
    session.branch(old);session.appendMessage({role:"user",content:"other leaf",timestamp:1});
    session.branch(end);session.appendCompaction("summary",cut,100);
    for(const [item,letter] of [[a,"a"],[b,"b"],[c,"c"],[completed,"d"]] as const)
      expect(session.readCodeCheckpoint(item.details.state)).toBe(state(letter));
  }finally{session.closeCodeCheckpointStore();}
}));

managedTest("old inline logs stay inline; unexpected external write prevents automatic retirement",async()=>fixture((SessionManager,folder)=>{
  const file=join(folder,"legacy.jsonl");
  writeFileSync(file,JSON.stringify({type:"session",version:3,id:"legacy",timestamp:new Date().toISOString(),cwd:folder})+"\n");
  const legacy=SessionManager.open(file), session=SessionManager.create(folder,folder);
  try{
    legacy.appendMessage({role:"user",content:"start",timestamp:1});
    legacy.appendMessage(result(state("legacy"),"legacy"));
    expect(readFileSync(file,"utf8")).toContain("legacy".repeat(100));
    expect(existsSync(file+".code-state")).toBe(false);
    session.appendMessage({role:"user",content:"start",timestamp:1});
    const a=result(state("a"),"a");
    session.appendMessage(a);session.appendMessage(result(state("b"),"b"));
    const cut=session.appendMessage({role:"user",content:"cut",timestamp:1});
    // Simulate an uncooperative writer appending a valid separate leaf without
    // changing the current in-memory tree. The pruner must refuse changed logs.
    appendFileSync(session.getSessionFile(),JSON.stringify({type:"session_info",id:"external",parentId:cut,timestamp:new Date().toISOString(),name:"untracked"})+"\n");
    session.appendCompaction("summary",cut,100);
    expect(session.readCodeCheckpoint(a.details.state)).toBe(state("a"));
  }finally{legacy.closeCodeCheckpointStore();session.closeCodeCheckpointStore();}
}));


managedTest("a new Linux session defaults to sidecars and missing flock falls back to inline",async()=>fixture((SessionManager,folder)=>{
  const session=SessionManager.create(folder,folder);
  try {
    expect(existsSync(session.getSessionFile())).toBe(false);
    expect(existsSync(session.getSessionFile()+".code-state")).toBe(false);
    session.appendMessage({role:"user",content:"start",timestamp:1});
    expect(JSON.parse(readFileSync(session.getSessionFile(),"utf8").split("\n")[0]!).codeCheckpointStorage).toBe("sidecar-v1");
  } finally {session.closeCodeCheckpointStore();}
  const empty=join(folder,"explicit-empty.jsonl");
  writeFileSync(empty,"");
  const explicit=SessionManager.open(empty);
  try{
    explicit.appendMessage({role:"user",content:"start",timestamp:1});
    const message=result(state("explicit"),"explicit");
    explicit.appendMessage(message);
    expect(explicit.readCodeCheckpoint(message.details.state)).toBe(state("explicit"));
  }finally{explicit.closeCodeCheckpointStore();}
  const script=`import fs from 'node:fs'; import {SessionManager} from ${JSON.stringify(managerModule())};const s=SessionManager.create(process.argv[1],process.argv[1]);s.appendMessage({role:"user",content:"start",timestamp:1});s.appendMessage({role:"toolResult",toolName:"code",toolCallId:"a",content:[{type:"text",text:"a"}],details:{state:"x".repeat(20000),status:"ok"},timestamp:2});const p=s.getSessionFile(); if(fs.existsSync(p+".code-state")||JSON.parse(fs.readFileSync(p,"utf8").split("\\n")[0]).codeCheckpointStorage||!fs.readFileSync(p,"utf8").includes("x".repeat(100)))process.exitCode=2`;
  const node=spawnSync("node",["-p","process.execPath"],{encoding:"utf8"}).stdout.trim();
  const child=spawnSync(node,["--input-type=module","-e",script,folder],{env:{...process.env,PATH:join(folder,"no-flock")},encoding:"utf8"});
  expect(child.status,child.stderr).toBe(0);
}));
