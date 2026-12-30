import { afterEach, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { foundersCatalog } from "../scripts/founders-catalog.mjs";
import { mergeFoundersPackages } from "../scripts/founders-state.mjs";
import { refreshInstalledFounders, packageReady } from "../scripts/founders-setup.mjs";

const roots: string[] = [];
afterEach(() => { for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true }); });
const background = () => foundersCatalog().filter(entry => entry.id === "background");
const pin = "npm:pi-bg-bash@0.8.0";
const unpinned = "npm:pi-bg-bash";
function fixture(source: string = unpinned, installedVersion = "0.9.1") {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pitty-background-pin-")); roots.push(root);
  const dir = path.join(root, "bg"); fs.mkdirSync(path.join(dir,"src"), {recursive:true});
  const settingsFile = path.join(root, "settings.json");
  const settings = { defaultModel: "custom", packages: [{ source, extensions: [], note: "preserve" }, "npm:unrelated"] };
  const writeVersion = (version: string) => fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({name:"pi-bg-bash",version}));
  fs.writeFileSync(path.join(dir,"src/index.ts"), ""); writeVersion(installedVersion);
  fs.writeFileSync(settingsFile, JSON.stringify(settings));
  const authFile = path.join(root,"auth.json"); fs.writeFileSync(authFile,"fixture only");
  const calls: string[] = []; let fail = false; let wrongVersion = false;
  const options = { agentDir:root,catalog:background(),log:()=>{}, packageManager:{
    getInstalledPath:()=>dir,
    install:async (source:string)=>{ calls.push(source); if(fail) throw new Error("fixture failed"); if(!wrongVersion) writeVersion(source===pin?"0.8.0":"0.9.1"); }
  }};
  return {settings,settingsFile,authFile,dir,calls,options, setFail:()=>{fail=true}, setWrong:()=>{wrongVersion=true}};
}
test("fresh setup selects the audited background release; preserves an explicit different pin",()=>{
  const fresh=mergeFoundersPackages({},background());
  expect(fresh.settings.packages).toEqual([pin]);
  const old=mergeFoundersPackages({packages:[{source:unpinned,extensions:[]}]},background());
  expect(old.settings.packages).toEqual([{source:pin,extensions:[]}]);
  const custom=mergeFoundersPackages({packages:["npm:pi-bg-bash@0.9.0"]},background());
  expect(custom.settings.packages).toEqual(["npm:pi-bg-bash@0.9.0"]);
  const f=fixture("npm:pi-bg-bash@0.9.0","0.9.0");
  expect(packageReady(custom.packages[0]!,f.dir)).toBe(true);
});
test("normal refresh replaces an unpinned incompatible background package with the audited pin",async()=>{
  const f=fixture();
  expect((await refreshInstalledFounders({...f.options,dryRun:true})).exitCode).toBe(0);
  expect(f.calls).toEqual([]);
  expect(JSON.parse(fs.readFileSync(f.settingsFile,"utf8"))).toEqual(f.settings);
  expect((await refreshInstalledFounders(f.options)).exitCode).toBe(0);
  expect(f.calls).toEqual([pin]);
  expect(JSON.parse(fs.readFileSync(f.settingsFile,"utf8"))).toEqual({...f.settings,packages:[{source:pin,extensions:[],note:"preserve"},"npm:unrelated"]});
  expect(fs.readFileSync(f.authFile,"utf8")).toBe("fixture only");
  expect((await refreshInstalledFounders(f.options)).exitCode).toBe(0);
  expect(f.calls).toEqual([pin]);
});
test("failed or unverified migration does not rewrite package settings",async()=>{
  for(const mode of ["fail","wrong"]){const f=fixture(); if(mode==="fail") f.setFail(); else f.setWrong();
    expect((await refreshInstalledFounders(f.options)).exitCode).toBe(1);
    expect(JSON.parse(fs.readFileSync(f.settingsFile,"utf8"))).toEqual(f.settings);
  }
});
test("refresh preserves an explicit different background pin and restores a mismatched managed cache",async()=>{
  const custom=fixture("npm:pi-bg-bash@0.9.0","0.9.0");
  expect((await refreshInstalledFounders(custom.options)).exitCode).toBe(0); expect(custom.calls).toEqual([]);
  expect(JSON.parse(fs.readFileSync(custom.settingsFile,"utf8"))).toEqual(custom.settings);
  const managed=fixture(pin); expect((await refreshInstalledFounders(managed.options)).exitCode).toBe(0);
  expect(managed.calls).toEqual([pin]); expect(JSON.parse(fs.readFileSync(managed.settingsFile,"utf8"))).toEqual(managed.settings);
});
test("missing configured background pin is reported, not silently skipped",async()=>{
  const f=fixture();
  const options={...f.options,packageManager:{...f.options.packageManager,getInstalledPath:()=>undefined}};
  expect((await refreshInstalledFounders(options)).exitCode).toBe(1);
  expect(f.calls).toEqual([]);
  expect(JSON.parse(fs.readFileSync(f.settingsFile,"utf8"))).toEqual(f.settings);
});
test("concurrent unrelated settings survive the pin migration; conflicting source changes are reported",async()=>{
  const f=fixture(); const install=f.options.packageManager.install;
  f.options.packageManager.install=async source=>{await install(source);fs.writeFileSync(f.settingsFile,JSON.stringify({...f.settings,defaultModel:"new choice"}));};
  expect((await refreshInstalledFounders(f.options)).exitCode).toBe(0);
  expect(JSON.parse(fs.readFileSync(f.settingsFile,"utf8")).defaultModel).toBe("new choice");
  const c=fixture();const other={...c.settings,packages:["npm:pi-bg-bash@0.9.0"]}; const install2=c.options.packageManager.install;
  c.options.packageManager.install=async source=>{await install2(source);fs.writeFileSync(c.settingsFile,JSON.stringify(other));};
  expect((await refreshInstalledFounders(c.options)).exitCode).toBe(1);
  expect(JSON.parse(fs.readFileSync(c.settingsFile,"utf8"))).toEqual(other);
});
