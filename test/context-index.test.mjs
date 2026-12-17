import { test, expect } from "bun:test";
import {existsSync} from "node:fs";
const runtime = new URL("../fork-runtime/pi/dist/core/system-prompt.js", import.meta.url);
test.skipIf(!existsSync(runtime))("compact index preserves discovery, locations, visibility and project text", async () => {
  const { buildSystemPromptSections } = await import(runtime.href);
  const skills = Array.from({length:26},(_,i)=>({name:"task"+i,description:"Use for task "+i,filePath:"/example/skills/task"+i+"/SKILL.md"}));
  skills.push({name:"other",description:"Unusual path",filePath:"/different/other.md"});
  skills.push({name:"private",description:"secret",filePath:"/hidden",disableModelInvocation:true});
  const result=buildSystemPromptSections({cwd:"/example", skills,contextFiles:[{path:"/example/AGENTS.md",content:"project rules"}]});
  expect(result.project_context).toContain("project rules");
  expect(result.skills).toContain("R1=/example/skills");
  for(let i=0;i<26;i++) expect(result.skills).toContain("R1/task"+i+": Use for task "+i);
  expect(result.skills).toContain("/different/other.md");
  expect(result.skills).not.toContain("secret");
});
