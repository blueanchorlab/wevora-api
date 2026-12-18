# wevora-agent-sdk

Typed, dependency-free TypeScript client for the local [WeVora API](https://wevora.me/wevora-api/?utm_source=github&utm_medium=package&utm_campaign=sdk).

```ts
import { WevoraClient } from "wevora-agent-sdk";

const client = new WevoraClient({
  baseUrl: "http://127.0.0.1:5033",
  token: process.env.WEVORA_API_TOKEN,
});

const sessions = await client.listSessions({ limit: 20 });
```

`wevora-agent-sdk` only calls the loopback HTTP API; it does not read databases, extract keys, or send data to the cloud. See the repository root README for the full quickstart, API contract and security notes.

Apache-2.0. WeVora is a trademark of its respective owner.
