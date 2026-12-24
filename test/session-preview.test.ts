import { expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readSessionPreview } from "../src/session-preview.ts";
import { filterSessionChoices, sessionActivity, sessionHeading } from "../src/sessions.ts";

async function preview(...rows: unknown[]) {
  const dir = await mkdtemp(join(tmpdir(), "pitty-preview-"));
  try {
    const file = join(dir, "test.jsonl");
    await writeFile(file, rows.map(row => typeof row === "string" ? row : JSON.stringify(row)).join("\n"));
    return await readSessionPreview(file);
  } finally { await rm(dir, {recursive: true, force: true}); }
}

const header = {type:"session", id:"01234567-rest"};
const assistant = {type:"message", message:{role:"assistant", model:"last-model", provider:"provider-a",
  timestamp:1700000000000, content:[{type:"thinking",thinking:"private"},{type:"text",text:"A new result"}]}};

test("distinguishes model used from a later selection and skips an incomplete append", async () => {
  const row = (await preview(header, {type:"session_info",name:"old title"},
    {type:"message", message:{role:"user",content:"Prompt\none"}}, assistant,
    {type:"message", message:{role:"toolResult",content:"skip",timestamp:1800000000000}},
    {type:"model_change",modelId:"next-model",provider:"provider-b"}, '{"type":"message"'))!;
  expect(sessionHeading(row)).toContain("last-model");
  expect(sessionActivity(row)).toContain("Selected next-model");
  expect(row.modified.getTime()).toBe(1700000000000);
  expect(row.preview).toBe("Prompt one");
  expect(row.messageCount).toBe(3);
  for (const key of ["LAST-model","provider-a","provider-b","next-model","old title","prompt one","01234567"])
    expect(filterSessionChoices([row],key)).toHaveLength(1);
  expect(filterSessionChoices([row],"private")).toHaveLength(0);
});

test("bounded preview skips huge records and never attributes old activity to a new turn",async()=>{
  const large={type:"message",message:{role:"toolResult",content:"x".repeat(4*1024*1024)}};
  const row=(await preview(header,assistant,large,{type:"session_info",name:"Latest title"},
    {...assistant,message:{...assistant.message,model:"second",content:[{type:"text",text:"New work"}]}}))!;
  expect(row.model).toBe("second");
  expect(row.preview).toBe("New work");
  expect(row.name).toBe("Latest title");
  expect(row.messageCount).toBeUndefined();
  expect(sessionActivity(row)).not.toContain("undefined");
  const unknown=await preview(header,assistant,large);
  expect(unknown?.model).toBe("");
  expect(await preview({type:"message"})).toBeUndefined();
});
