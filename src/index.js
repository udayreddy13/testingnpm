/** Zero-dependency retry helpers for Node.js. */
export function backoffDelay(attempt, options = {}) {
  const {baseMs=250,maxMs=10000,factor=2,jitter="full",random=Math.random}=options;
  if(!Number.isSafeInteger(attempt)||attempt<1)throw new RangeError("attempt must be a positive safe integer");
  if(!Number.isFinite(baseMs)||baseMs<0||!Number.isFinite(maxMs)||maxMs<baseMs||maxMs>2147483647||!Number.isFinite(factor)||factor<1)throw new RangeError("invalid backoff settings");
  if(jitter!=="none"&&jitter!=="full")throw new RangeError("jitter must be none or full");
  const cap=baseMs===0?0:Math.min(maxMs,baseMs*Math.pow(factor,attempt-1));
  if(jitter==="none")return Math.floor(cap);
  const r=random();
  if(!Number.isFinite(r)||r<0||r>=1)throw new RangeError("random must return a value in [0,1)");
  return Math.floor(cap*r);
}

function wait(ms, signal) {
  return new Promise((resolve,reject)=>{
    if(signal?.aborted){reject(signal.reason);return;}
    const cleanup=()=>signal?.removeEventListener("abort",abort);
    const abort=()=>{clearTimeout(timer);cleanup();reject(signal.reason);};
    const timer=setTimeout(()=>{cleanup();resolve();},ms);
    signal?.addEventListener("abort",abort,{once:true});
  });
}

export async function retry(operation, options = {}) {
  const {attempts=3,shouldRetry=()=>true,signal,sleep=wait,...backoff}=options;
  if(typeof operation!=="function"||typeof shouldRetry!=="function"||typeof sleep!=="function")throw new TypeError("operation, shouldRetry and sleep must be functions");
  if(!Number.isSafeInteger(attempts)||attempts<1)throw new RangeError("attempts must be a positive safe integer");
  // Validate options without consuming the caller's random source.
  backoffDelay(1,{...backoff,random:()=>0});
  for(let attempt=1;attempt<=attempts;attempt++){
    signal?.throwIfAborted();
    try{
      const result=await operation({attempt,signal});
      signal?.throwIfAborted();
      return result;
    }catch(error){
      signal?.throwIfAborted();
      if(attempt===attempts||!(await shouldRetry(error,{attempt,signal})))throw error;
      signal?.throwIfAborted();
      await sleep(backoffDelay(attempt,backoff),signal);
    }
  }
}
