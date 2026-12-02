# Retry Kit

A zero-dependency Node.js utility for retrying transient failures in async jobs with bounded exponential backoff, optional full jitter and AbortSignal cancellation. Originally hosted in the `testingnpm` repository.

## Install from source

Requires Node.js 20 or newer. This project has not yet been published to npm.

```sh
git clone https://github.com/udayreddy13/testingnpm.git
cd testingnpm
npm test
npm pack
```

Install the generated tarball in your own project using `npm install /path/to/udayreddy13-retry-kit-0.1.0.tgz`.

## Example

```js
import { retry } from "@udayreddy13/retry-kit";

const data = await retry(async ({ signal }) => {
  const response = await fetch("https://example.com/api", { signal });
  if (!response.ok) {
    throw Object.assign(new Error("HTTP " + response.status), { status: response.status });
  }
  return response.json();
}, {
  attempts: 4,
  baseMs: 250,
  maxMs: 4000,
  shouldRetry: error => error.status === 429 || error.status >= 500,
});
```

## API

- `retry(operation, options)`: invokes an operation with a one-based attempt number and optional signal. Defaults to three total attempts, not three additional retries. Returns the successful result or throws the last failure.
- `backoffDelay(attempt, options)`: calculates a delay in integer milliseconds. Default base: 250, cap: 10000, factor: 2, jitter: full. Use `jitter: "none"` for deterministic delays.
- `shouldRetry(error, { attempt, signal })`: optional sync or async predicate; defaults to retrying all errors. Supply a predicate in production.
- `signal`: optional AbortSignal. Cancels waiting and prevents further attempts; running operations must themselves honor the signal.
- `sleep(ms, signal)` and `random()`: optional injection points for deterministic tests.

Retry only safe/idempotent operations or use an idempotency key. This library does not enforce per-attempt timeouts or parse Retry-After headers. Avoid retrying authentication and validation errors.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Run `npm test` before proposing a change.

MIT licensed. No usage or adoption metrics are claimed.
