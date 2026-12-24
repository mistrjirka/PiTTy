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
    if(refs.has(e.id)&&(details?.status==="suspended"||["running","unknown"].includes(details?.cell?.status)))keep.add(e.id);
  }
  const retire=[...refs].filter(([id])=>!keep.has(id)).map(([id,ref])=>({id,...ref})).sort((a,b)=>a.offset-b.offset);
  const bytes=[...refs.values()].reduce((sum,r)=>sum+r.length,0);
  const retireBytes=retire.reduce((sum,r)=>sum+r.length,0);
  return {states:refs.size,kept:keep.size,branches:leaves.length,bytes,retireBytes,retire};
}
