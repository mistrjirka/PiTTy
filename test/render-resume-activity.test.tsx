import { expect, test } from "bun:test";
import { SessionSelector } from "../src/ui/session-selector.tsx";
import { mount } from "./render-helpers/mount.tsx";
import { useRenderTestEnv } from "./render-helpers/test-env.ts";
useRenderTestEnv();

test("same-title sessions can be selected by last model in a narrow terminal", async () => {
  const a = {name:"Same title", model:"model-one", firstMessage:"Join model-two on the team", id:"12345678-more", path:"/a",
    modified:new Date(2026,1,1,4,44), preview:"Recent work"};
  const b = {...a, model:"model-two", id:"87654321-more", path:"/b"};
  let selected="";
  const setup=await mount(() => <SessionSelector state={{kind:"success",choices:[a,b]}}
    onSelect={item=>{selected=item.path;}} onCancel={()=>{}}/>,72,24);
  const frame=setup.captureCharFrame();
  expect(frame).toContain("model-one");
  expect(frame).toContain("model-two");
  expect(frame).toContain("04:44");
  expect(frame).toContain("87654321");
  expect(frame).toContain("Recent work");
  await setup.mockInput.typeText("model-two");
  await setup.flush();
  setup.mockInput.pressEnter();
  await setup.flush();
  expect(selected).toBe("/b");
});
