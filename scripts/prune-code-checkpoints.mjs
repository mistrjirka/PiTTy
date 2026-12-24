#!/usr/bin/env node
// Offline copy-only utility. A successful compaction is the retention boundary;
// don't rewrite an open log or modify the original. Consult the managed index
// to skip multi-GiB Python state strings without deserializing them.
import {openSync, fstatSync, readSync, writeSync, closeSync, unlinkSync, statSync, fsyncSync, existsSync} from "node:fs";
import {resolve,join} from "node:path";
import {pathToFileURL} from "node:url";
import {homedir} from "node:os";
import {planCheckpointRetirement} from "./checkpoint-retention.mjs";
const marker=Buffer.from(JSON.stringify("pi-code-tool:pruned-v1:compacted"));
const gen=s=>[s.dev,s.ino,s.size,s.mtimeNs,s.ctimeNs].join(":");

export function copyWithoutRetiredStates(source, target, ranges, expectedGeneration){
  if(resolve(source)===resolve(target))throw Error("Output must be a new file");
  let src=openSync(source,"r"), dst;
  let success=false;
  try{
    const before=fstatSync(src,{bigint:true});
    if(expectedGeneration&&gen(before)!==expectedGeneration)throw Error("Source changed before copy");
    const size=Number(before.size);
    if(!Number.isSafeInteger(size))throw Error("Unsupported file size");
    let end=0;
    for(const range of ranges){
      const {offset,length}=range;
      if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(length)||offset<end||length<2||offset+length>size)throw Error("Invalid checkpoint range");
      const quote=Buffer.alloc(1);
      if(readSync(src,quote,0,1,offset)!==1||quote[0]!==34||readSync(src,quote,0,1,offset+length-1)!==1||quote[0]!==34)throw Error("Checkpoint range is not a quoted JSON value");
      end=offset+length;
    }
    dst=openSync(target,"wx",0o600);
    const buffer=Buffer.allocUnsafe(1024*1024);
    let at=0;
    function writeAll(data){for(let pos=0;pos<data.length;){const n=writeSync(dst,data,pos,data.length-pos);if(!n)throw Error("Short write");pos+=n;}}
    function copyUntil(stop){while(at<stop){const n=readSync(src,buffer,0,Math.min(buffer.length,stop-at),at);if(!n)throw Error("Source truncated while copying");writeAll(buffer.subarray(0,n));at+=n;}}
    for(const {offset,length} of ranges){copyUntil(offset);writeAll(marker);at+=length;}
    copyUntil(size);
    if(gen(fstatSync(src,{bigint:true}))!==gen(before)||gen(statSync(source,{bigint:true}))!==gen(before))throw Error("Source changed while copying");
    fsyncSync(dst);success=true;
  }finally{
    closeSync(src);
    if(dst!==undefined){closeSync(dst);if(!success)unlinkSync(target);}
  }
}

async function main(){
  const argv=process.argv.slice(2);
  if(!argv.length||argv.includes("--help")){console.log("Usage: node scripts/prune-code-checkpoints.mjs INPUT [--output NEW_FILE] [--runtime-root ROOT]\nWithout --output, only plans retirement. Original history remains untouched. Requires current managed byte-range index.");return;}
  const input=resolve(argv[0]);
  let output, runtime=process.env.PITTY_MANAGED_RUNTIME_ROOT||join(homedir(),".local/share/pitty/fork-runtime");
  for(let i=1;i<argv.length;i+=2){if(!argv[i+1])throw Error("Missing argument value");if(argv[i]==="--output")output=resolve(argv[i+1]);else if(argv[i]==="--runtime-root")runtime=resolve(argv[i+1]);else throw Error("Unknown argument "+argv[i]);}
  const {loadIndexedEntries,deferredStateForDetails}=await import(pathToFileURL(join(runtime,"pi/dist/core/session-lazy-state.js")).href);
  const details=e=>e.type==="message"&&e.message?.role==="toolResult"&&e.message?.toolName==="code"?e.message.details:e.type==="tool_completion"&&e.toolName==="code"?e.result?.details:undefined;
  const fd=openSync(input,"r");
  let before,plan;
  try{
    before=fstatSync(fd,{bigint:true});
    const entries=loadIndexedEntries(input,fd,before);
    if(!entries)throw Error("No valid managed index; safely refusing to scan or alter this session.");
    plan=planCheckpointRetirement(entries,e=>deferredStateForDetails(details(e)));
  }finally{closeSync(fd);}
  const {retire,...summary}=plan;
  console.log(JSON.stringify({...summary,retired:retire.length,mode:output?"copy":"dry-run"},null,2));
  if(output){
    if(existsSync(output))throw Error("Output already exists");
    copyWithoutRetiredStates(input,output,retire,gen(before));
    console.log("Created a separate pruned copy; original unchanged.");
  }
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)main().catch(e=>{console.error(e.message);process.exitCode=1;});
