# wevora-mcp

Local MCP stdio bridge for a running [WeVora API](https://wevora.me/wevora-api/?utm_source=github&utm_medium=package&utm_campaign=mcp). It exposes read-only tools for sessions, messages, search, contacts, profiles, media, export, statistics and Moments. Tool calls are forwarded to `http://127.0.0.1:5033/api/v1` using a bearer token from the environment.

```jsonc
{
  "mcpServers": {
    "wevora": {
      "command": "npx",
      "args": ["-y", "wevora-mcp"],
      "env": {
        "WEVORA_API_TOKEN": "<your local WeVora API token>"
      }
    }
  }
}
```

Optional: set `WEVORA_API_URL` (default `http://127.0.0.1:5033`) and `WEVORA_TIMEOUT_MS`. Only loopback URLs are accepted. Free tools work without a subscription; Pro tools return a clear `PRO_REQUIRED` message when the entitlement is not active. The bridge has no database access, no key extraction code, no default telemetry and no write tools.

Apache-2.0. WeVora is a trademark of its respective owner.
