/** Test the installed managed catalog and PiTTy model-picker RPC without model calls. */
import { expect, test } from "bun:test";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { PiRpcClient } from "../src/rpc/pi-rpc-client.ts";

const binary = process.env.PITTY_TEST_MANAGED_RUNTIME;
const managed = binary ? test : test.skip;

managed("OpenCode availability follows the current Go and Zen catalog, not obsolete bundled aliases", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "pitty-opencode-catalog-"));
  const runtime = path.dirname(path.dirname(binary!));
  const modelsDir = path.join(runtime, "node_modules/@earendil-works/pi-ai/dist/providers/data");
  const selections: Record<string, string[]> = {};
  const modelsStore: Record<string, unknown> = {};
  for (const provider of ["opencode-go", "opencode"]) {
    const bundled = JSON.parse(await readFile(path.join(modelsDir, provider+".json"), "utf8")) as Record<string, Record<string, Record<string, unknown>>>;
    const all = Object.entries(bundled).flatMap(([, group])=>Object.entries(group).filter(([id])=>id.startsWith("chat:")).map(([, model])=>model));
    const retained = all.find(m=>m.id==="minimax-m4") ?? all[0]!;
    const added = {...retained,id:"fixture-current-"+provider,name:"New fixture model",type:"chat"};
    const models=[{...retained,id:String(retained.id),type:"chat"},added];
    selections[provider]=models.map(m=>String(m.id)).sort();
    modelsStore[provider]={models,lastModified:Date.now(),checkedAt:Date.now()};
  }
  await writeFile(path.join(root,"models-store.json"),JSON.stringify(modelsStore));
  await writeFile(path.join(root,"settings.json"),JSON.stringify({packages:[],compaction:{enabled:false},retry:{enabled:false}}));
  const pi = new PiRpcClient({
    cwd:root,executable:binary!,
    args:["--no-session","--no-extensions","--no-skills","--no-prompt-templates","--no-tools"],
    env:{PI_CODING_AGENT_DIR:root,PI_OFFLINE:"1",OPENCODE_API_KEY:"fixture-offline-only"},
    requestTimeoutMs:25_000,
  });
  try {
    await pi.start();
    const available = await pi.getAvailableModels() as {provider:string;id:string}[];
    for(const provider of Object.keys(selections)){
      expect(available.filter(m=>m.provider===provider).map(m=>m.id).sort()).toEqual(selections[provider]!);
      const refreshed=await pi.refreshProviderModels(provider) as {provider:string;id:string}[];
      expect(refreshed.filter(m=>m.provider===provider).map(m=>m.id).sort()).toEqual(selections[provider]!);
    }
  }finally{await pi.stop();await rm(root,{recursive:true,force:true});}
},60_000);

managed("catalog selection keeps explicit old lookup, preserves custom IDs and falls back without a newer catalog", async () => {
  const {withRemoteCatalog}=await import(pathToFileURL(path.join(path.dirname(binary!),"core/remote-catalog-provider.js")).href);
  const old={provider:"opencode-go",id:"old-free",type:"chat"};
  const current={provider:"opencode-go",id:"current",type:"chat"};
  const custom={provider:"opencode-go",id:"my-custom",type:"chat"};
  const newModel={provider:"opencode-go",id:"new",type:"chat"};
  const base={id:"opencode-go",getModels:()=>[old,current],getAllModels:()=>[old,current]};
  const wrapper=withRemoteCatalog(base,undefined,1000);
  const refresh=async(models:unknown[],lastModified:number)=> wrapper.refreshModels({
    stored:{models,lastModified,checkedAt:2000},
    allowNetwork:false,signal:new AbortController().signal,
    publish:async({update}:{update?:()=>void})=>{update?.();return true;},
  });
  await refresh([current,newModel],2000);
  expect(wrapper.getModels().map((m:{id:string})=>m.id)).toContain("old-free"); // no silent model change on reopen
  expect(wrapper.filterModels([...wrapper.getModels(),custom]).map((m:{id:string})=>m.id).sort()).toEqual(["current","my-custom","new"]);
  await refresh([newModel],3000);
  expect(wrapper.filterModels(wrapper.getModels()).map((m:{id:string})=>m.id)).toEqual(["new"]);
  await refresh([newModel],500);
  expect(wrapper.filterModels(wrapper.getModels()).map((m:{id:string})=>m.id)).toEqual(["old-free","current"]);
  const other=withRemoteCatalog({...base,id:"other"},undefined,1000);
  expect(other.filterModels).toBeUndefined(); // additive provider semantics unchanged
},20_000);

managed("temporary catalog errors and empty responses do not resurrect retired aliases", async () => {
  const {withRemoteCatalog}=await import(pathToFileURL(path.join(path.dirname(binary!),"core/remote-catalog-provider.js")).href);
  const old={provider:"opencode-go",id:"old-free",type:"chat"};
  const current={provider:"opencode-go",id:"current",type:"chat"};
  let status=404;
  const server=Bun.serve({port:0,hostname:"127.0.0.1",fetch:()=>new Response("[]",{status,headers:{"last-modified":new Date(10000).toUTCString()}})});
  try {
    const wrapper=withRemoteCatalog({id:"opencode-go",getModels:()=>[old,current]},server.url.href,1000);
    for(const response of [404,200]){
      status=response;
      let persisted: {models:unknown[];lastModified:number}|undefined;
      const stored={models:[current],lastModified:2000,checkedAt:2000};
      await wrapper.refreshModels({
        stored,allowNetwork:true,force:true,signal:new AbortController().signal,
        publish:async({update,persist}:{update?:()=>void;persist?:typeof stored})=>{update?.();if(persist)persisted=persist;return true;},
      });
      expect(persisted?.models).toEqual([current]);
      expect(persisted?.lastModified).toBe(2000);
      expect(wrapper.filterModels(wrapper.getModels()).map((m:{id:string})=>m.id)).toEqual(["current"]);
    }
  }finally{server.stop(true);}
},20_000);
