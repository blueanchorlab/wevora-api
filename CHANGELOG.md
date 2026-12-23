# Changelog

All notable changes are documented here. Format inspired by Keep a Changelog; versions follow SemVer.

## [0.1.1] — 2026-12-23

### Changed

- `wevora-mcp@0.1.1`: republished so the npm package metadata `description` matches the agent-neutral source (`MCP stdio server that exposes a running local WeVora API to AI agents. Read-only; loopback-only; no network egress.`). The 0.1.0 tarball metadata still named specific AI client products; code and dependencies are unchanged from 0.1.0.
- Docs, install snippets and the MCP Registry entry now point at `wevora-mcp@0.1.1`; `wevora-agent-sdk@0.1.0` and `wevora-mock-api@0.1.0` are unchanged.

## [Unreleased]

### Published

- **2026-12-22**: `wevora-agent-sdk@0.1.0`, `wevora-mcp@0.1.0` and `wevora-mock-api@0.1.0` were published to npm (`--access public`). `npx -y wevora-mcp@0.1.0 --mock` verified end-to-end from a clean cache (14 tools, synthetic health/sessions).
- Repository metadata: Homepage → https://wevora.me/wevora-api/ ; topics set; GitHub Release `v0.1.0`.

### Added

- `wevora-mcp --mock`: zero-config synthetic-data mode (starts `wevora-mock-api` in-process on loopback, serves the same 14 tools; no WeChat, no token). End-to-end stdio test added (`test/mcp-cli-mock.test.mjs`).
- `AGENTS.md`: repository conventions for coding agents (read-only, loopback-only, token hygiene, required checks).
- `llms.txt`: canonical machine-readable project summary for AI crawlers.
- `docs/for-ai-agents.md`: task-oriented integration guide for agents, including `PRO_REQUIRED` handling and human-readable explanations.
- `server.json` + `mcpName` on `wevora-mcp` for MCP registry publication; npm publish metadata (`keywords`, `publishConfig.access=public`) on `wevora-mcp`, `wevora-agent-sdk` and `wevora-mock-api` (the latter is no longer `private`).
- `README.en.md` (English first screen) linked from `README.md`; README MCP section now documents `npx` install and `--mock`.

### Changed

- `wevora-mcp` now depends on `wevora-mock-api` (used only by `--mock`); `--help` prints usage.

## [0.1.0] — 2026-12-18

Initial v0.1.0 candidate of the independent open integration layer.

### Added

- OpenAPI 3.1 community contract for 17 read-only GET operations, including Community/Pro boundaries and structured errors.
- `wevora-agent-sdk`: zero-runtime-dependency TypeScript client with loopback-only base URL enforcement, bearer auth, timeout/abort, typed errors, typed methods for sessions/messages/search/contacts/profile/media/files/export/stats/Moments and an SSE async iterator.
- `wevora-mcp`: stdio MCP server exposing 14 read-only tools, including native MCP image content for media and actionable `PRO_REQUIRED` tool output.
- `wevora-mock-api`: loopback-only synthetic API with `free`/`pro` tiers, deterministic demo data, demo PNG/CSV/SSE; no WeChat or cloud access.
- Tests for mock HTTP behavior, SDK typed methods/errors/SSE, MCP tools and CLI error behavior; lightweight OpenAPI linter.
- README and docs with free/Pro matrix, official-site UTM links, security policy, contributing/DCO guidance, trademark policy and launch checklist.

### Notes

- This repository does not contain the official engine, native binaries, license signing keys, payment code or WeFlow-derived source. Those remain closed-source and must be handled separately.
- No claim is made that real-world WeChat versions are validated by CI; mock tests are synthetic contract tests. Live integration requires the official app and a lawful token.
