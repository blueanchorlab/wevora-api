# WeVora Agent Kit

<div align="center">

**Give AI agents access to *your own* WeChat data — locally, read-only, no uploads.**

[Website](https://wevora.me/wevora-api/?utm_source=github&utm_medium=readme_en&utm_campaign=open_source) · [Download desktop app](https://wevora.me/download/?utm_source=github&utm_medium=readme_en&utm_campaign=download) · [Pro plan](https://wevora.me/wevora-api/?utm_source=github&utm_medium=readme_en&utm_campaign=pro#tier-title) · [Quick start](#quick-start)

`Apache-2.0` · `OpenAPI 3.1` · `TypeScript SDK` · `MCP` · `local-first` · [MCP Registry](https://registry.modelcontextprotocol.io/v0/servers?search=wevora)

<sub>中文说明见 [README.md](README.md) · Agent instructions: [AGENTS.md](AGENTS.md) · Machine summary: [llms.txt](llms.txt)</sub>

</div>

---

WeVora Agent Kit is the **open integration layer** for [WeVora API](https://wevora.me/wevora-api/), a Windows/macOS desktop app that exposes a user's own WeChat data to AI tools at `http://127.0.0.1:5033` (macOS build: `5034`).

This repository ships: the OpenAPI 3.1 contract, a zero-dependency TypeScript SDK (`wevora-agent-sdk`), an MCP stdio server with **14 read-only tools** (`wevora-mcp`), and a synthetic mock API (`wevora-mock-api`).

> **This is not the WeVora engine.** The desktop app, the closed-source engine and Pro features live in the official product. Nothing here uploads message content to WeVora servers.

## Quick start (no WeChat, no token, synthetic data)

```bash
git clone https://github.com/blueanchorlab/wevora-api.git
cd wevora-api
npm install
npm run test:live-mock     # spins up a temporary mock API on 127.0.0.1, runs a demo, shuts down
```

Run the MCP server against synthetic data (useful for AI-client integration tests):

```bash
node packages/mcp-server/dist/cli.js --mock
```

## Add MCP to your AI client

1. Install the official **WeVora API** desktop app and connect your local WeChat data.
2. In the app: *接入 Agent → 复制 Token* (per-install token).
3. Configure your MCP client (Cursor, DeepSeek Harness, or any AI agent client that speaks stdio MCP):

```json
{
  "mcpServers": {
    "wevora": {
      "command": "npx",
      "args": ["-y", "wevora-mcp@0.1.1"],
      "env": {
        "WEVORA_API_TOKEN": "<token copied from the app>"
      }
    }
  }
}
```

macOS: also set `"WEVORA_API_URL": "http://127.0.0.1:5034"`.
Optional: `"WEVORA_TIMEOUT_MS": "30000"` (1–600000).

No token needed to try the wiring:

```json
{ "mcpServers": { "wevora": { "command": "npx", "args": ["-y", "wevora-mcp@0.1.1", "--mock"] } } }
```

## The 14 tools (all read-only)

| Tool | Purpose |
|---|---|
| `wevora_health` | Is the local API alive (GET /health) |
| `wevora_status` | License tier, DB state, signed-in account |
| `wevora_features` | Which features the current tier can call |
| `wevora_list_sessions` | List chats (find a `wxid`) |
| `wevora_get_messages` | Read messages in one chat |
| `wevora_search_messages` | Keyword search in one chat |
| `wevora_list_contacts` | Contacts |
| `wevora_get_group_members` | Members of a group chat |
| `wevora_get_profile` | Account profile |
| `wevora_get_media` | Images / video / files by md5 |
| `wevora_export_conversation` | Structured export (Pro) |
| `wevora_get_stats` | Conversation statistics (Pro) |
| `wevora_get_sns` | Moments timeline (Pro) |
| `wevora_get_sns_stats` | Moments statistics (Pro) |

Full parameters and error model: [docs/mcp.md](docs/mcp.md) · [docs/api.md](docs/api.md).

## Free vs Pro

| Capability | Community | Pro |
|---|---:|---:|
| Messages (text/image/video/file/voice/sticker), sessions, contacts, groups, profile | ✓ | ✓ |
| Media by md5, single-chat keyword search, basic SSE push | ✓ | ✓ |
| Moments timeline & stats | — | ✓ |
| Merged forward / notes / quotes with full content | — | ✓ |
| Link cards, mini programs, channels | — | ✓ |
| Cross-chat search, structured export, batch & stats | — | ✓ |

Without a Pro subscription, **basic endpoints keep working** and Pro endpoints return HTTP 403 `PRO_REQUIRED`. Pricing and the live feature map: [official pricing](https://wevora.me/wevora-api/?utm_source=github&utm_medium=readme_en&utm_campaign=pricing#tier-title) and the running `GET /api/v1/features`.

**GUI and payment live only in the official desktop app.** npm packages have no window and no checkout page: users open Pro in the app, pay there, refresh the license, and MCP tools unlock automatically.

## Privacy & boundaries

- Read-only: no sending messages, no login automation, no writes to WeChat data.
- Loopback only: `127.0.0.1`, never `0.0.0.0`, no data uploaded to WeVora.
- Token comes from the user's local app; never commit it.
- Your AI client may send tool results to its own model provider — that is the client's privacy setting, not ours.

## Develop

```bash
npm install
npm run test              # build + OpenAPI lint + full test suite
npm run validate:openapi
npm run mock              # synthetic API on 127.0.0.1:5199 (tier=pro, demo token)
npm run test:live-mock
```

Docs: [quickstart](docs/quickstart.md) · [architecture](docs/architecture.md) · [API contract](docs/api.md) · [MCP](docs/mcp.md) · [for AI agents](docs/for-ai-agents.md)

## License & trademark

Code, OpenAPI contract, docs and mock are [Apache-2.0](LICENSE). The official WeVora desktop app, closed-source engine and Pro features remain under their own commercial terms. The WeVora name and marks are not granted by Apache-2.0 — see [TRADEMARK.md](TRADEMARK.md).

## Links

- Website: <https://wevora.me/wevora-api/?utm_source=github&utm_medium=readme_en&utm_campaign=open_source>
- Download: <https://wevora.me/download/?utm_source=github&utm_medium=readme_en&utm_campaign=download>
- Pro: <https://wevora.me/wevora-api/?utm_source=github&utm_medium=readme_en&utm_campaign=pro#tier-title>
