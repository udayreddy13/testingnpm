import test from "node:test";
import assert from "node:assert/strict";
import { backoffDelay, retry } from "../src/index.js";

test("exponential delay is capped",()=> {
  assert.equal(backoffDelay(4,{baseMs:100,maxMs:500,jitter:"none"}),500);
  assert.equal(backoffDelay(10000,{baseMs:0}),0);
});
test("jitter uses injected randomness",()=>assert.equal(backoffDelay(2,{baseMs:100,random:()=>0.5}),100));
test("invalid options fail before operation",async()=>{
  assert.throws(()=>backoffDelay(0),RangeError);
  await assert.rejects(retry(()=>assert.fail("called"),{attempts:0}),RangeError);
});
test("retries transient failures and reports attempts",async()=>{
  const seen=[], delays=[];
  const value=await retry(({attempt})=>{
    seen.push(attempt);
    if(attempt<3)throw new Error("temporary");
    return "ok";
  },{baseMs:10,jitter:"none",sleep:async ms=>delays.push(ms)});
  assert.equal(value,"ok");
  assert.deepEqual(seen,[1,2,3]);
  assert.deepEqual(delays,[10,20]);
});
test("permanent failure preserves the original error",async()=>{
  const error=new Error("permanent");
  await assert.rejects(retry(()=>{throw error;},{shouldRetry:()=>false,sleep:async()=>assert.fail("slept")}),x=>x===error);
});
test("attempt budget is enforced",async()=>{
  let calls=0;const error=new Error("failed");
  await assert.rejects(retry(()=>{calls++;throw error;},{attempts:2,sleep:async()=>{}}),x=>x===error);
  assert.equal(calls,2);
});
test("pre-aborted operations are not started",async()=>{
  const controller=new AbortController();controller.abort();
  await assert.rejects(retry(()=>assert.fail("called"),{signal:controller.signal}),{name:"AbortError"});
});
test("abort interrupts default backoff",async()=>{
  const controller=new AbortController();let calls=0;
  const promise=retry(()=>{calls++;throw new Error("temporary");},{signal:controller.signal,baseMs:10000,jitter:"none"});
  setImmediate(()=>controller.abort());
  await assert.rejects(promise,{name:"AbortError"});
  assert.equal(calls,1);
});
test("default timer resolves and retries",async()=>{
  let calls=0;
  assert.equal(await retry(()=>{if(++calls===1)throw Error("temporary");return 42;},{baseMs:1,jitter:"none"}),42);
});
