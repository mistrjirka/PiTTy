/** Immutable per-session code checkpoints. Old inline JSONL is untouched.
 * Sidecars never point outside their owning log and no global blob GC is performed.
 */
import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { constants, closeSync, existsSync, fsyncSync, fstatSync, linkSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, statfsSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

export const STORAGE = "sidecar-v1";
export const MARKER = "pi-code-tool:sidecar-v1:";
const LIMIT = 128 * 1024 * 1024;
const MIN_BYTES = 16 * 1024;
const digest = value => createHash("sha256").update(value).digest("hex");
const stamp = stat => [stat.dev,stat.ino,stat.size,stat.mtimeNs,stat.ctimeNs].join(":");
const ref = value => typeof value==="string"&&value.startsWith(MARKER)&&/^[0-9a-f]{64}$/.test(value.slice(MARKER.length))?value.slice(MARKER.length):undefined;
export function canonicalSessionPath(path) {
  // A symlink alias must not get a second lease or a different namespace.
  if(existsSync(path))return realpathSync(path);
  mkdirSync(dirname(path),{recursive:true,mode:0o700});
  return join(realpathSync(dirname(path)),basename(path));
}
export function sidecarDirectory(path){return canonicalSessionPath(path)+".code-state";}
function syncDirectory(path){const fd=openSync(path,"r");try{fsyncSync(fd);}finally{closeSync(fd);}}
function dirFor(path) {
  const dir=sidecarDirectory(path);
  mkdirSync(dir,{recursive:true,mode:0o700});
  if(!lstatSync(dir).isDirectory())throw Error("Code checkpoint directory is not a directory");
  return dir;
}
function supported(dir) {
  if(process.platform!=="linux")return false;
  try {
    // Limit automatic deletion to known local filesystems. In particular do not
    // assume network, FUSE, or other unknown mounts have local flock semantics.
    return new Set([0xef53,0x9123683e,0x58465342,0x01021994,0x794c7630]).has(statfsSync(dir).type>>>0);
  }catch{return false;}
}
export function sidecarsAvailable(path) {
  // Select automatically at first persistence, where the actual log's parent
  // directory exists (including an explicitly chosen session file).
  // Keep the historical =0 escape hatch for inline-only compatibility tests.
  if(process.env.PITTY_CODE_CHECKPOINT_SIDECARS==="0" || !supported(dirname(path)))return false;
  const result=spawnSync("flock",["--version"],{stdio:"ignore",timeout:3000});
  return result.status===0 && !result.error;
}
function runFlock(fd) {
  // Child fd 3 duplicates the parent's open file description. The kernel
  // keeps flock held when the child exits, until the parent closes its fd.
  const result=spawnSync("flock",["-x","-n","-E","73","3"],{stdio:["ignore","ignore","ignore",fd],timeout:3000});
  if(result.status===73)throw Error("This code-checkpoint session is open in another process; close it first.");
  return result.status===0 && !result.error;
}
export class SessionCodeCheckpoints {
  constructor(file, allowInlineFallback=false) {
    this.file=canonicalSessionPath(file);
    this.dir=dirFor(file);
    this.fd=undefined;
    this.retirementEnabled=false;
    // Unproven lease: new snapshots stay inline, old references can still
    // be read. Mark the directory permanently unsafe for future retirement
    // when the filesystem / flock contract cannot be established.
    if(!supported(this.dir)){this.disable();return;}
    const fd=openSync(join(this.dir,".lease"),constants.O_CREAT|constants.O_RDWR|constants.O_NOFOLLOW,0o600);
    try {
      if(!runFlock(fd)){
        if(allowInlineFallback){this.disable();return;}
        throw Error("Unable to establish exclusive code-checkpoint lease; install util-linux flock to open this session.");
      }
      this.fd=fd;
      this.retirementEnabled=!existsSync(join(this.dir,".no-retire"));
    }finally{if(this.fd!==fd)closeSync(fd);}
  }
  disable() {
    this.retirementEnabled=false;
    try{writeFileSync(join(this.dir,".no-retire"),"Unproven exclusive lease; do not retire automatically.\n",{flag:"a",mode:0o600});syncDirectory(this.dir);}catch{}
  }
  close(){if(this.fd!==undefined){closeSync(this.fd);this.fd=undefined;}this.retirementEnabled=false;}
  store(value) {
    if(this.fd===undefined||typeof value!=="string"||value.length<MIN_BYTES||value.startsWith(MARKER)||value.startsWith("pi-code-tool:pruned-v1:"))return value;
    const hash=digest(value), target=join(this.dir,hash);
    if(existsSync(target)) {
      if(!lstatSync(target).isFile()||digest(readFileSync(target))!==hash)throw Error("Code checkpoint digest mismatch");
    } else {
      const temporary=join(this.dir,".tmp-"+randomUUID());
      const fd=openSync(temporary,"wx",0o600);
      try{writeFileSync(fd,value,"utf8");fsyncSync(fd);}finally{closeSync(fd);}
      try{linkSync(temporary,target);}finally{unlinkSync(temporary);}
      syncDirectory(this.dir);
    }
    return MARKER+hash;
  }
  read(value) {
    const hash=ref(value);
    if(!hash)throw Error("Invalid Python checkpoint reference");
    const file=join(this.dir,hash);
    if(!existsSync(file))throw Error("Python checkpoint is missing or was retired after compaction. Earlier messages remain available. Restore the matching code-state directory or use reset=true explicitly.");
    if(!lstatSync(file).isFile())throw Error("Invalid Python checkpoint file");
    const fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW);
    let data;
    try{data=readFileSync(fd,"utf8");}finally{closeSync(fd);}
    if(digest(data)!==hash)throw Error("Python checkpoint digest mismatch; restore the matching code-state directory or reset explicitly.");
    return data;
  }
  // The actual persisted log is authoritative, not the in-memory branch.
  // Never prune a file with a changed generation, malformed line or unknown
  // owner. Fsync the durable compaction entry before deleting any reference.
  retireAfterCompaction(entryId,expectedEntries) {
    if(!this.retirementEnabled||this.fd===undefined||existsSync(join(this.dir,".no-retire")))return 0;
    let fd;
    try {
      fd=openSync(this.file,"r+");
      const before=fstatSync(fd,{bigint:true});
      if(before.nlink!==1n||before.size>BigInt(LIMIT))return 0;
      const data=readFileSync(fd,"utf8");
      if(!data.endsWith("\n"))return 0;
      const entries=data.trimEnd().split("\n").map(line=>JSON.parse(line));
      if(entries[0]?.codeCheckpointStorage!==STORAGE||entries.at(-1)?.type!=="compaction"||entries.at(-1)?.id!==entryId)return 0;
      if(entries.length!==expectedEntries.length||entries.some((e,i)=>e.id!==expectedEntries[i].id||e.type!==expectedEntries[i].type||e.parentId!==expectedEntries[i].parentId))return 0;
      const byRef=new Map();
      for(const entry of entries){
        const hash=ref(entryState(entry)?.state);
        if(hash)byRef.set(entry.id,hash);
      }
      const result=planCheckpointRetirement(entries,e=>byRef.has(e.id)?{offset:0,length:0}:undefined);
      const retiredIds=new Set(result.retire.map(r=>r.id));
      const keepHashes=new Set([...byRef].filter(([id])=>!retiredIds.has(id)).map(([,h])=>h));
      const retireHashes=new Set([...byRef].filter(([id,h])=>retiredIds.has(id)&&!keepHashes.has(h)).map(([,h])=>h));
      fsyncSync(fd);
      syncDirectory(dirname(this.file));
      if(stamp(before)!==stamp(fstatSync(fd,{bigint:true}))||stamp(before)!==stamp(statSync(this.file,{bigint:true}))||existsSync(join(this.dir,".no-retire")))return 0;
      let retired=0;
      for(const hash of retireHashes){
        const file=join(this.dir,hash);
        if(existsSync(file)&&lstatSync(file).isFile()){unlinkSync(file);retired++;}
      }
      if(retired)syncDirectory(this.dir);
      return retired;
    } catch {return 0;} finally {if(fd!==undefined)closeSync(fd);}
  }
}
export function entryState(entry) {
  const result=entry.type==="tool_completion"?entry.result:entry.type==="message"&&entry.message?.role==="toolResult"?entry.message:undefined;
  return result&&(entry.type==="tool_completion"?entry.toolName:result.toolName)==="code"?result.details:undefined;
}
/** Native fork copies only referenced immutable blobs. Retired prior blobs
 * remain explicitly unavailable. No cross-session path references survive.
 */
export function copyCheckpointSidecars(source,destination,entries) {
  const src=sidecarDirectory(source), dst=dirFor(destination);
  for(const hash of new Set(entries.map(e=>ref(entryState(e)?.state)).filter(Boolean))) {
    const from=join(src,hash),to=join(dst,hash);
    if(!existsSync(from))continue;
    if(!lstatSync(from).isFile())throw Error("Invalid code checkpoint source");
    try{linkSync(from,to);}catch(error){
      if(error.code==="ENOENT")continue; // explicit missing marker in fork
      if(error.code!=="EXDEV")throw error;
      const data=readFileSync(from);
      if(digest(data)!==hash)throw Error("Code checkpoint digest mismatch during fork");
      const fd=openSync(to,"wx",0o600);
      try{writeFileSync(fd,data);fsyncSync(fd);}finally{closeSync(fd);}
    }
  }
  syncDirectory(dst);
}

// Plan retirement of code-tool restore points, without reading checkpoint values.
// All leaves matter, not just the most recently appended branch.
export function planCheckpointRetirement(entries, referenceForEntry) {
  const nodes=entries.filter(e=>e.type!=="session"&&typeof e.id==="string");
  const byId=new Map(nodes.map(e=>[e.id,e]));
  if(byId.size!==nodes.length) throw Error("Duplicate session entry IDs");
  for(const entry of nodes) if(entry.parentId!=null&&!byId.has(entry.parentId)) throw Error("Missing session parent");
  const parents=new Set(nodes.map(e=>e.parentId).filter(Boolean));
  const leaves=nodes.filter(e=>!parents.has(e.id));
  const refs=new Map();
  for(const e of nodes){const ref=referenceForEntry(e);if(ref)refs.set(e.id,ref);}
  const keep=new Set(), visited=new Set();
  for(const leaf of leaves){
    const branch=[], seen=new Set();
    for(let e=leaf;e;e=byId.get(e.parentId)){
      if(seen.has(e.id)) throw Error("Cyclic session branch");
      seen.add(e.id);visited.add(e.id);branch.push(e);
    }
    branch.reverse();
    const compact=branch.findLastIndex(e=>e.type==="compaction");
    const cut=compact<0?-1:branch.findIndex(e=>e.id===branch[compact].firstKeptEntryId);
    if(cut<0||cut>=compact){
      // Missing/invalid boundary: conservative, keep all states of that branch.
      for(const e of branch) if(refs.has(e.id))keep.add(e.id);
      continue;
    }
    for(const e of branch.slice(cut))if(refs.has(e.id))keep.add(e.id);
    // The state that predates the retained suffix is necessary if no code
    // happened after compaction, and for branching anywhere within the suffix.
    const predecessor=branch.slice(0,cut).findLast(e=>refs.has(e.id));
    if(predecessor)keep.add(predecessor.id);
    const latest=branch.findLast(e=>refs.has(e.id));
    if(latest)keep.add(latest.id);
  }
  if(visited.size!==nodes.length)throw Error("Unreachable or cyclic session nodes");
  for(const e of nodes){
    const details=e.type==="message"?e.message?.details:e.type==="tool_completion"?e.result?.details:undefined;
    if(refs.has(e.id)&&(["suspended","running","unknown"].includes(details?.status)||["running","unknown"].includes(details?.cell?.status)))keep.add(e.id);
  }
  for(const entry of nodes){
    if(entry.type!=="label"||!entry.label||!byId.has(entry.targetId))continue;
    for(let e=byId.get(entry.targetId);e;e=byId.get(e.parentId)){
      if(refs.has(e.id))keep.add(e.id);
    }
  }
  const retire=[...refs].filter(([id])=>!keep.has(id)).map(([id,ref])=>({id,...ref})).sort((a,b)=>a.offset-b.offset);
  const bytes=[...refs.values()].reduce((sum,r)=>sum+r.length,0);
  const retireBytes=retire.reduce((sum,r)=>sum+r.length,0);
  return {states:refs.size,kept:keep.size,branches:leaves.length,bytes,retireBytes,retire};
}
