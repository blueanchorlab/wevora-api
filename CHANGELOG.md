# Changelog

All notable changes are documented here. Format inspired by Keep a Changelog; versions follow SemVer.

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
